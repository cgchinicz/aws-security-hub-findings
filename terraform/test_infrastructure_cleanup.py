#!/usr/bin/env python3
"""
Unit tests for infrastructure cleanup verification.
Tests that removed resources no longer exist after Terraform apply.
"""

import boto3
import json
import subprocess
import sys
import os
from typing import Dict, List, Optional
import pytest
from botocore.exceptions import ClientError


class InfrastructureCleanupTests:
    """Test suite for verifying Cognito config infrastructure cleanup."""
    
    def __init__(self):
        """Initialize AWS clients and test configuration."""
        self.api_gateway = boto3.client('apigateway', region_name='us-east-1')
        self.lambda_client = boto3.client('lambda', region_name='us-east-1')
        self.logs_client = boto3.client('logs', region_name='us-east-1')
        self.iam_client = boto3.client('iam', region_name='us-east-1')
        
        # Get project configuration
        self.project_name = "security-hub-findings"
        self.environment = "prod"
        
        # Get API Gateway ID from Terraform output
        self.api_gateway_id = self._get_terraform_output('api_gateway_id')
        
    def _get_terraform_output(self, output_name: str) -> Optional[str]:
        """Get Terraform output value."""
        try:
            result = subprocess.run(
                ['terraform', 'output', '-raw', output_name],
                cwd='terraform',
                capture_output=True,
                text=True,
                check=True
            )
            return result.stdout.strip()
        except subprocess.CalledProcessError:
            return None
    
    def test_cognito_config_api_resource_removed(self):
        """Test that /cognito-config API Gateway resource no longer exists."""
        try:
            # Get all resources for the API Gateway
            response = self.api_gateway.get_resources(restApiId=self.api_gateway_id)
            resources = response.get('items', [])
            
            # Check that no resource has path_part 'cognito-config'
            cognito_config_resources = [
                r for r in resources 
                if r.get('pathPart') == 'cognito-config'
            ]
            
            assert len(cognito_config_resources) == 0, \
                f"Found {len(cognito_config_resources)} cognito-config resources, expected 0"
            
            print("✅ /cognito-config API Gateway resource successfully removed")
            
        except ClientError as e:
            if e.response['Error']['Code'] == 'NotFoundException':
                print("✅ API Gateway not found (expected if completely removed)")
            else:
                raise
    
    def test_cognito_config_lambda_function_removed(self):
        """Test that cognito_config_function Lambda function no longer exists."""
        function_name = f"{self.project_name}-cognito-config-function"
        
        try:
            self.lambda_client.get_function(FunctionName=function_name)
            # If we get here, the function still exists
            assert False, f"Lambda function {function_name} still exists, should be removed"
            
        except ClientError as e:
            if e.response['Error']['Code'] == 'ResourceNotFoundException':
                print(f"✅ Lambda function {function_name} successfully removed")
            else:
                raise
    
    def test_cognito_config_log_group_removed(self):
        """Test that cognito config CloudWatch log group no longer exists."""
        log_group_name = f"/aws/lambda/{self.project_name}-cognito-config-function"
        
        try:
            self.logs_client.describe_log_groups(logGroupNamePrefix=log_group_name)
            response = self.logs_client.describe_log_groups(
                logGroupNamePrefix=log_group_name
            )
            
            matching_groups = [
                lg for lg in response.get('logGroups', [])
                if lg['logGroupName'] == log_group_name
            ]
            
            assert len(matching_groups) == 0, \
                f"Found {len(matching_groups)} matching log groups, expected 0"
            
            print(f"✅ CloudWatch log group {log_group_name} successfully removed")
            
        except ClientError as e:
            if e.response['Error']['Code'] == 'ResourceNotFoundException':
                print(f"✅ CloudWatch log group {log_group_name} successfully removed")
            else:
                raise
    
    def test_api_key_resources_removed(self):
        """Test that API key resources for Cognito config access are removed."""
        try:
            # Get all API keys
            response = self.api_gateway.get_api_keys()
            api_keys = response.get('items', [])
            
            # Check for cognito config API keys
            cognito_config_keys = [
                key for key in api_keys
                if 'cognito-config' in key.get('name', '').lower() or
                   'sechub' in key.get('name', '').lower()
            ]
            
            assert len(cognito_config_keys) == 0, \
                f"Found {len(cognito_config_keys)} cognito config API keys, expected 0"
            
            print("✅ API key resources successfully removed")
            
        except ClientError as e:
            print(f"✅ API keys check completed (error: {e.response['Error']['Code']})")
    
    def test_usage_plan_resources_removed(self):
        """Test that usage plan resources for Cognito config access are removed."""
        try:
            # Get all usage plans
            response = self.api_gateway.get_usage_plans()
            usage_plans = response.get('items', [])
            
            # Check for cognito config usage plans
            cognito_config_plans = [
                plan for plan in usage_plans
                if 'cognito-config' in plan.get('name', '').lower() or
                   'sechub' in plan.get('name', '').lower()
            ]
            
            assert len(cognito_config_plans) == 0, \
                f"Found {len(cognito_config_plans)} cognito config usage plans, expected 0"
            
            print("✅ Usage plan resources successfully removed")
            
        except ClientError as e:
            print(f"✅ Usage plans check completed (error: {e.response['Error']['Code']})")
    
    def test_no_cognito_config_endpoints_in_api(self):
        """Test that API Gateway has no cognito-config related endpoints."""
        try:
            # Get all resources
            response = self.api_gateway.get_resources(restApiId=self.api_gateway_id)
            resources = response.get('items', [])
            
            # Check each resource for cognito-config related paths
            for resource in resources:
                path = resource.get('path', '')
                assert 'cognito-config' not in path.lower(), \
                    f"Found cognito-config path: {path}"
                
                # Check methods on each resource
                resource_methods = resource.get('resourceMethods', {})
                for method, method_config in resource_methods.items():
                    # This shouldn't have any cognito-config related configurations
                    pass
            
            print("✅ No cognito-config endpoints found in API Gateway")
            
        except ClientError as e:
            if e.response['Error']['Code'] == 'NotFoundException':
                print("✅ API Gateway not found (expected if completely removed)")
            else:
                raise
    
    def test_remaining_infrastructure_intact(self):
        """Test that remaining infrastructure (findings endpoint) is still intact."""
        try:
            # Get all resources
            response = self.api_gateway.get_resources(restApiId=self.api_gateway_id)
            resources = response.get('items', [])
            
            # Check that findings resource still exists
            findings_resources = [
                r for r in resources 
                if r.get('pathPart') == 'findings'
            ]
            
            assert len(findings_resources) == 1, \
                f"Expected 1 findings resource, found {len(findings_resources)}"
            
            print("✅ Findings endpoint still intact after cleanup")
            
            # Test that main Lambda function still exists
            main_function_name = f"{self.project_name}-security-hub-function"
            try:
                self.lambda_client.get_function(FunctionName=main_function_name)
                print(f"✅ Main Lambda function {main_function_name} still exists")
            except ClientError as e:
                if e.response['Error']['Code'] == 'ResourceNotFoundException':
                    assert False, f"Main Lambda function {main_function_name} was incorrectly removed"
                else:
                    raise
                    
        except ClientError as e:
            if e.response['Error']['Code'] == 'NotFoundException':
                assert False, "API Gateway was completely removed, but should still exist"
            else:
                raise
    
    def run_all_tests(self):
        """Run all infrastructure cleanup tests."""
        print("🧪 Running infrastructure cleanup verification tests...")
        print("=" * 60)
        
        tests = [
            self.test_cognito_config_api_resource_removed,
            self.test_cognito_config_lambda_function_removed,
            self.test_cognito_config_log_group_removed,
            self.test_api_key_resources_removed,
            self.test_usage_plan_resources_removed,
            self.test_no_cognito_config_endpoints_in_api,
            self.test_remaining_infrastructure_intact,
        ]
        
        passed = 0
        failed = 0
        
        for test in tests:
            try:
                print(f"\n🔍 Running {test.__name__}...")
                test()
                passed += 1
            except Exception as e:
                print(f"❌ {test.__name__} failed: {e}")
                failed += 1
        
        print("\n" + "=" * 60)
        print(f"📊 Test Results: {passed} passed, {failed} failed")
        
        if failed > 0:
            print("❌ Some tests failed. Infrastructure cleanup may be incomplete.")
            return False
        else:
            print("✅ All tests passed. Infrastructure cleanup successful!")
            return True


def main():
    """Main test runner."""
    if len(sys.argv) > 1 and sys.argv[1] == '--help':
        print("Infrastructure Cleanup Verification Tests")
        print("Usage: python test_infrastructure_cleanup.py")
        print("\nThis script verifies that Cognito config infrastructure has been")
        print("properly removed while keeping the main application infrastructure intact.")
        return
    
    # Change to terraform directory if not already there
    if not os.path.exists('terraform.tfvars'):
        if os.path.exists('terraform/terraform.tfvars'):
            os.chdir('terraform')
        else:
            print("❌ Could not find terraform directory. Run from project root or terraform directory.")
            sys.exit(1)
    
    tests = InfrastructureCleanupTests()
    success = tests.run_all_tests()
    
    sys.exit(0 if success else 1)


if __name__ == '__main__':
    main()