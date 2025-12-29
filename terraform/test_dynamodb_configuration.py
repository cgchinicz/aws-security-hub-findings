#!/usr/bin/env python3
"""
Unit tests for DynamoDB Workflow Tracker table configuration.
Tests table schema definition, indexing, and configuration.
"""

import boto3
import json
import subprocess
import sys
import os
from typing import Dict, List, Optional
import pytest
from botocore.exceptions import ClientError


class DynamoDBConfigurationTests:
    """Test suite for verifying DynamoDB Workflow Tracker table configuration."""
    
    def __init__(self):
        """Initialize AWS clients and test configuration."""
        self.dynamodb = boto3.client('dynamodb', region_name='us-east-1')
        
        # Get project configuration
        self.project_name = "security-hub-findings"
        self.environment = "prod"
        
        # Get table name from Terraform output
        self.table_name = self._get_terraform_output('workflow_tracker_table_name')
        self.table_arn = self._get_terraform_output('workflow_tracker_table_arn')
        
    def _get_terraform_output(self, output_name: str) -> Optional[str]:
        """Get Terraform output value."""
        try:
            result = subprocess.run(
                ['terraform', 'output', '-raw', output_name],
                cwd='.',
                capture_output=True,
                text=True,
                check=True
            )
            return result.stdout.strip()
        except subprocess.CalledProcessError:
            return None
    
    def test_table_exists_and_active(self):
        """Test that the DynamoDB table exists and is in ACTIVE state."""
        assert self.table_name is not None, "Table name not found in Terraform outputs"
        
        try:
            response = self.dynamodb.describe_table(TableName=self.table_name)
            table_status = response['Table']['TableStatus']
            
            assert table_status == 'ACTIVE', \
                f"Table status is {table_status}, expected ACTIVE"
            
            print(f"✅ Table {self.table_name} exists and is ACTIVE")
            
        except ClientError as e:
            if e.response['Error']['Code'] == 'ResourceNotFoundException':
                assert False, f"Table {self.table_name} does not exist"
            else:
                raise
    
    def test_table_naming_convention(self):
        """Test that table follows the expected naming convention."""
        expected_name = f"{self.project_name}-{self.environment}-workflow-tracker"
        
        assert self.table_name == expected_name, \
            f"Table name is {self.table_name}, expected {expected_name}"
        
        print(f"✅ Table name follows naming convention: {self.table_name}")
    
    def test_table_key_schema(self):
        """Test that table has correct key schema with finding_id as hash key."""
        response = self.dynamodb.describe_table(TableName=self.table_name)
        key_schema = response['Table']['KeySchema']
        
        # Should have exactly one key (hash key only, no range key)
        assert len(key_schema) == 1, \
            f"Expected 1 key in schema, found {len(key_schema)}"
        
        # Check hash key
        hash_key = key_schema[0]
        assert hash_key['KeyType'] == 'HASH', \
            f"Key type is {hash_key['KeyType']}, expected HASH"
        assert hash_key['AttributeName'] == 'finding_id', \
            f"Hash key attribute is {hash_key['AttributeName']}, expected finding_id"
        
        print("✅ Table key schema is correctly configured with finding_id as hash key")
    
    def test_table_attribute_definitions(self):
        """Test that table has correct attribute definitions."""
        response = self.dynamodb.describe_table(TableName=self.table_name)
        attributes = response['Table']['AttributeDefinitions']
        
        # Convert to dict for easier checking
        attr_dict = {attr['AttributeName']: attr['AttributeType'] for attr in attributes}
        
        # Check required attributes
        assert 'finding_id' in attr_dict, "finding_id attribute not defined"
        assert attr_dict['finding_id'] == 'S', \
            f"finding_id type is {attr_dict['finding_id']}, expected S (String)"
        
        assert 'opener_email' in attr_dict, "opener_email attribute not defined"
        assert attr_dict['opener_email'] == 'S', \
            f"opener_email type is {attr_dict['opener_email']}, expected S (String)"
        
        assert 'resolver_email' in attr_dict, "resolver_email attribute not defined"
        assert attr_dict['resolver_email'] == 'S', \
            f"resolver_email type is {attr_dict['resolver_email']}, expected S (String)"
        
        print("✅ Table attribute definitions are correct")
    
    def test_global_secondary_indexes(self):
        """Test that table has correct Global Secondary Index configurations."""
        response = self.dynamodb.describe_table(TableName=self.table_name)
        gsi_list = response['Table'].get('GlobalSecondaryIndexes', [])
        
        # Should have exactly two GSIs
        assert len(gsi_list) == 2, \
            f"Expected 2 Global Secondary Indexes, found {len(gsi_list)}"
        
        # Convert to dict for easier checking
        gsi_dict = {gsi['IndexName']: gsi for gsi in gsi_list}
        
        # Check analyst-email-index GSI
        assert 'analyst-email-index' in gsi_dict, "analyst-email-index GSI not found"
        opener_gsi = gsi_dict['analyst-email-index']
        
        opener_key_schema = opener_gsi['KeySchema']
        assert len(opener_key_schema) == 1, \
            f"Expected 1 key in opener GSI schema, found {len(opener_key_schema)}"
        
        opener_hash_key = opener_key_schema[0]
        assert opener_hash_key['KeyType'] == 'HASH', \
            f"Opener GSI key type is {opener_hash_key['KeyType']}, expected HASH"
        assert opener_hash_key['AttributeName'] == 'opener_email', \
            f"Opener GSI hash key attribute is {opener_hash_key['AttributeName']}, expected opener_email"
        
        assert opener_gsi['IndexStatus'] == 'ACTIVE', \
            f"Opener GSI status is {opener_gsi['IndexStatus']}, expected ACTIVE"
        
        # Check resolver-email-index GSI
        assert 'resolver-email-index' in gsi_dict, "resolver-email-index GSI not found"
        resolver_gsi = gsi_dict['resolver-email-index']
        
        resolver_key_schema = resolver_gsi['KeySchema']
        assert len(resolver_key_schema) == 1, \
            f"Expected 1 key in resolver GSI schema, found {len(resolver_key_schema)}"
        
        resolver_hash_key = resolver_key_schema[0]
        assert resolver_hash_key['KeyType'] == 'HASH', \
            f"Resolver GSI key type is {resolver_hash_key['KeyType']}, expected HASH"
        assert resolver_hash_key['AttributeName'] == 'resolver_email', \
            f"Resolver GSI hash key attribute is {resolver_hash_key['AttributeName']}, expected resolver_email"
        
        assert resolver_gsi['IndexStatus'] == 'ACTIVE', \
            f"Resolver GSI status is {resolver_gsi['IndexStatus']}, expected ACTIVE"
        
        print("✅ Both Global Secondary Indexes are correctly configured")
    
    def test_billing_mode(self):
        """Test that table uses PAY_PER_REQUEST billing mode."""
        response = self.dynamodb.describe_table(TableName=self.table_name)
        billing_mode = response['Table']['BillingModeSummary']['BillingMode']
        
        assert billing_mode == 'PAY_PER_REQUEST', \
            f"Billing mode is {billing_mode}, expected PAY_PER_REQUEST"
        
        print("✅ Table uses PAY_PER_REQUEST billing mode")
    
    def test_ttl_configuration(self):
        """Test that table has TTL (Time To Live) enabled."""
        try:
            response = self.dynamodb.describe_time_to_live(TableName=self.table_name)
            ttl_description = response['TimeToLiveDescription']
            
            assert ttl_description['TimeToLiveStatus'] == 'ENABLED', \
                f"TTL status is {ttl_description['TimeToLiveStatus']}, expected ENABLED"
            
            assert ttl_description['AttributeName'] == 'ttl', \
                f"TTL attribute is {ttl_description['AttributeName']}, expected ttl"
            
            print("✅ TTL is correctly configured with 'ttl' attribute")
            
        except ClientError as e:
            if e.response['Error']['Code'] == 'ResourceNotFoundException':
                assert False, "TTL configuration not found"
            else:
                raise
    
    def test_table_tags(self):
        """Test that table has correct tags applied."""
        response = self.dynamodb.list_tags_of_resource(ResourceArn=self.table_arn)
        tags = {tag['Key']: tag['Value'] for tag in response['Tags']}
        
        # Check required tags
        expected_tags = {
            'Name': f"{self.project_name}-{self.environment}-workflow-tracker",
            'Purpose': 'Security findings workflow tracking',
            'Component': 'DynamoDB',
            'Project': 'security-hub-findings',
            'Environment': self.environment,
            'ManagedBy': 'terraform'
        }
        
        for key, expected_value in expected_tags.items():
            assert key in tags, f"Tag '{key}' not found"
            assert tags[key] == expected_value, \
                f"Tag '{key}' value is '{tags[key]}', expected '{expected_value}'"
        
        print("✅ Table tags are correctly configured")
    
    def test_table_arn_format(self):
        """Test that table ARN follows expected format."""
        assert self.table_arn is not None, "Table ARN not found in Terraform outputs"
        
        # ARN format: arn:aws:dynamodb:region:account:table/table-name
        arn_parts = self.table_arn.split(':')
        
        assert len(arn_parts) >= 6, f"Invalid ARN format: {self.table_arn}"
        assert arn_parts[0] == 'arn', f"ARN should start with 'arn', got {arn_parts[0]}"
        assert arn_parts[1] == 'aws', f"ARN should have 'aws' as second part, got {arn_parts[1]}"
        assert arn_parts[2] == 'dynamodb', f"ARN should have 'dynamodb' as service, got {arn_parts[2]}"
        assert arn_parts[3] == 'us-east-1', f"ARN should have 'us-east-1' as region, got {arn_parts[3]}"
        
        # Extract table name from ARN
        table_name_from_arn = arn_parts[5].split('/')[1]
        assert table_name_from_arn == self.table_name, \
            f"Table name in ARN ({table_name_from_arn}) doesn't match expected ({self.table_name})"
        
        print(f"✅ Table ARN format is correct: {self.table_arn}")
    
    def test_table_can_perform_basic_operations(self):
        """Test that table supports basic DynamoDB operations."""
        # Test item structure that will be used by the application
        test_item = {
            'finding_id': {'S': 'test-finding-id-12345'},
            'opener_email': {'S': 'opener@example.com'},
            'open_timestamp': {'S': '2024-12-29T10:30:00Z'},
            'resolver_email': {'S': 'resolver@example.com'},
            'resolution_timestamp': {'S': '2024-12-29T11:45:00Z'},
            'ttl': {'N': str(int(1735574700))}  # Future timestamp for TTL
        }
        
        try:
            # Test PutItem
            self.dynamodb.put_item(
                TableName=self.table_name,
                Item=test_item
            )
            
            # Test GetItem
            response = self.dynamodb.get_item(
                TableName=self.table_name,
                Key={'finding_id': {'S': 'test-finding-id-12345'}}
            )
            
            assert 'Item' in response, "Item not found after putting it"
            
            # Test Query on opener GSI
            response = self.dynamodb.query(
                TableName=self.table_name,
                IndexName='analyst-email-index',
                KeyConditionExpression='opener_email = :email',
                ExpressionAttributeValues={
                    ':email': {'S': 'opener@example.com'}
                }
            )
            
            assert response['Count'] >= 1, "Query on opener GSI returned no results"
            
            # Test Query on resolver GSI
            response = self.dynamodb.query(
                TableName=self.table_name,
                IndexName='resolver-email-index',
                KeyConditionExpression='resolver_email = :email',
                ExpressionAttributeValues={
                    ':email': {'S': 'resolver@example.com'}
                }
            )
            
            assert response['Count'] >= 1, "Query on resolver GSI returned no results"
            
            # Clean up test item
            self.dynamodb.delete_item(
                TableName=self.table_name,
                Key={'finding_id': {'S': 'test-finding-id-12345'}}
            )
            
            print("✅ Table supports all required DynamoDB operations")
            
        except ClientError as e:
            assert False, f"Basic DynamoDB operations failed: {e}"
    
    def run_all_tests(self):
        """Run all DynamoDB configuration tests."""
        print("🧪 Running DynamoDB Workflow Tracker table configuration tests...")
        print("=" * 70)
        
        tests = [
            self.test_table_exists_and_active,
            self.test_table_naming_convention,
            self.test_table_key_schema,
            self.test_table_attribute_definitions,
            self.test_global_secondary_indexes,
            self.test_billing_mode,
            self.test_ttl_configuration,
            self.test_table_tags,
            self.test_table_arn_format,
            self.test_table_can_perform_basic_operations,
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
        
        print("\n" + "=" * 70)
        print(f"📊 Test Results: {passed} passed, {failed} failed")
        
        if failed > 0:
            print("❌ Some tests failed. DynamoDB table configuration may be incorrect.")
            return False
        else:
            print("✅ All tests passed. DynamoDB table is correctly configured!")
            return True


def main():
    """Main test runner."""
    if len(sys.argv) > 1 and sys.argv[1] == '--help':
        print("DynamoDB Workflow Tracker Configuration Tests")
        print("Usage: python test_dynamodb_configuration.py")
        print("\nThis script verifies that the DynamoDB Workflow Tracker table")
        print("is correctly configured with proper schema, indexing, and settings.")
        return
    
    # Change to terraform directory if not already there
    if not os.path.exists('terraform.tfvars'):
        if os.path.exists('terraform/terraform.tfvars'):
            os.chdir('terraform')
        else:
            print("❌ Could not find terraform directory. Run from project root or terraform directory.")
            sys.exit(1)
    
    tests = DynamoDBConfigurationTests()
    success = tests.run_all_tests()
    
    sys.exit(0 if success else 1)


if __name__ == '__main__':
    main()