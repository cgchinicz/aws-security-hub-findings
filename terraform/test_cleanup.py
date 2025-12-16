"""
Pytest-based infrastructure cleanup tests.
Requirements: 3.1, 3.2, 3.3, 3.4, 3.5
"""

import boto3
import pytest
import subprocess
from botocore.exceptions import ClientError


@pytest.fixture
def aws_clients():
    """Fixture providing AWS clients."""
    return {
        'apigateway': boto3.client('apigateway', region_name='us-east-1'),
        'lambda': boto3.client('lambda', region_name='us-east-1'),
        'logs': boto3.client('logs', region_name='us-east-1'),
    }


@pytest.fixture
def project_config():
    """Fixture providing project configuration."""
    return {
        'project_name': 'security-hub-findings',
        'environment': 'prod'
    }


@pytest.fixture
def api_gateway_id():
    """Fixture providing API Gateway ID from Terraform output."""
    try:
        result = subprocess.run(
            ['terraform', 'output', '-raw', 'api_gateway_id'],
            capture_output=True,
            text=True,
            check=True
        )
        return result.stdout.strip()
    except subprocess.CalledProcessError:
        pytest.skip("Could not get API Gateway ID from Terraform output")


def test_cognito_config_resource_removed(aws_clients, api_gateway_id):
    """Test that /cognito-config API Gateway resource is removed."""
    client = aws_clients['apigateway']
    
    try:
        response = client.get_resources(restApiId=api_gateway_id)
        resources = response.get('items', [])
        
        cognito_config_resources = [
            r for r in resources 
            if r.get('pathPart') == 'cognito-config'
        ]
        
        assert len(cognito_config_resources) == 0, \
            f"Found {len(cognito_config_resources)} cognito-config resources"
            
    except ClientError as e:
        if e.response['Error']['Code'] != 'NotFoundException':
            raise


def test_cognito_config_lambda_removed(aws_clients, project_config):
    """Test that cognito config Lambda function is removed."""
    client = aws_clients['lambda']
    function_name = f"{project_config['project_name']}-cognito-config-function"
    
    with pytest.raises(ClientError) as exc_info:
        client.get_function(FunctionName=function_name)
    
    assert exc_info.value.response['Error']['Code'] == 'ResourceNotFoundException'


def test_cognito_config_logs_removed(aws_clients, project_config):
    """Test that cognito config CloudWatch log group is removed."""
    client = aws_clients['logs']
    log_group_name = f"/aws/lambda/{project_config['project_name']}-cognito-config-function"
    
    response = client.describe_log_groups(logGroupNamePrefix=log_group_name)
    matching_groups = [
        lg for lg in response.get('logGroups', [])
        if lg['logGroupName'] == log_group_name
    ]
    
    assert len(matching_groups) == 0, f"Found {len(matching_groups)} matching log groups"


def test_api_keys_removed(aws_clients):
    """Test that API keys for cognito config are removed."""
    client = aws_clients['apigateway']
    
    try:
        response = client.get_api_keys()
        api_keys = response.get('items', [])
        
        cognito_config_keys = [
            key for key in api_keys
            if 'cognito-config' in key.get('name', '').lower() or
               'sechub' in key.get('name', '').lower()
        ]
        
        assert len(cognito_config_keys) == 0, \
            f"Found {len(cognito_config_keys)} cognito config API keys"
            
    except ClientError:
        # API keys might not be accessible, which is fine
        pass


def test_usage_plans_removed(aws_clients):
    """Test that usage plans for cognito config are removed."""
    client = aws_clients['apigateway']
    
    try:
        response = client.get_usage_plans()
        usage_plans = response.get('items', [])
        
        cognito_config_plans = [
            plan for plan in usage_plans
            if 'cognito-config' in plan.get('name', '').lower() or
               'sechub' in plan.get('name', '').lower()
        ]
        
        assert len(cognito_config_plans) == 0, \
            f"Found {len(cognito_config_plans)} cognito config usage plans"
            
    except ClientError:
        # Usage plans might not be accessible, which is fine
        pass


def test_main_infrastructure_intact(aws_clients, api_gateway_id, project_config):
    """Test that main infrastructure remains intact after cleanup."""
    # Test API Gateway findings resource still exists
    api_client = aws_clients['apigateway']
    
    try:
        response = api_client.get_resources(restApiId=api_gateway_id)
        resources = response.get('items', [])
        
        findings_resources = [
            r for r in resources 
            if r.get('pathPart') == 'findings'
        ]
        
        assert len(findings_resources) == 1, \
            f"Expected 1 findings resource, found {len(findings_resources)}"
            
    except ClientError as e:
        if e.response['Error']['Code'] == 'NotFoundException':
            pytest.fail("API Gateway was completely removed")
        else:
            raise
    
    # Test main Lambda function still exists
    lambda_client = aws_clients['lambda']
    main_function_name = f"{project_config['project_name']}-security-hub-function"
    
    try:
        lambda_client.get_function(FunctionName=main_function_name)
    except ClientError as e:
        if e.response['Error']['Code'] == 'ResourceNotFoundException':
            pytest.fail(f"Main Lambda function {main_function_name} was incorrectly removed")
        else:
            raise


if __name__ == '__main__':
    pytest.main([__file__, '-v'])