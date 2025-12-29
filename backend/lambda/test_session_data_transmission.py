"""
Property-based tests for session data transmission.
Tests Property 1: Session Data Transmission
**Validates: Requirements 1.1**
"""

import pytest
import json
import os
from hypothesis import given, strategies as st, settings
from lambda_function import lambda_handler
from workflow_tracker import WorkflowTracker
import boto3
from moto import mock_aws
from datetime import datetime, timezone


class TestSessionDataTransmission:
    """Test session data transmission property."""
    
    def _setup_dynamodb_table(self):
        """Set up test DynamoDB table."""
        # Create test table
        self.table_name = 'test_workflow_tracker'
        dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
        
        try:
            # Try to create table
            table = dynamodb.create_table(
                TableName=self.table_name,
                KeySchema=[
                    {
                        'AttributeName': 'finding_id',
                        'KeyType': 'HASH'
                    }
                ],
                AttributeDefinitions=[
                    {
                        'AttributeName': 'finding_id',
                        'AttributeType': 'S'
                    }
                ],
                BillingMode='PAY_PER_REQUEST'
            )
            
            # Wait for table to be created
            table.wait_until_exists()
        except Exception:
            # Table might already exist, just get reference to it
            table = dynamodb.Table(self.table_name)
        
        # Initialize tracker with test table
        self.workflow_tracker = WorkflowTracker(table_name=self.table_name)
        
        # Set environment variable for Lambda function
        os.environ['WORKFLOW_TRACKER_TABLE'] = self.table_name
    
    @mock_aws
    @given(
        finding_id=st.text(min_size=15, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyz0123456789-').filter(lambda x: '-' in x and x.count('-') >= 2),
        analyst_email=st.emails(),
        timestamp=st.datetimes(
            min_value=datetime(2020, 1, 1),
            max_value=datetime(2030, 12, 31)
        ).map(lambda dt: dt.replace(tzinfo=timezone.utc).isoformat())
    )
    @settings(max_examples=5, deadline=None)
    def test_session_data_transmission_property(self, finding_id, analyst_email, timestamp):
        """
        Property 1: Session Data Transmission
        For any finding detail opening event, the frontend should send exactly three pieces of data:
        finding ID, current timestamp, and analyst email to the backend
        **Feature: security-findings-workflow, Property 1: Session Data Transmission**
        **Validates: Requirements 1.1**
        """
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        # Arrange: Create a session start request event
        event = {
            'httpMethod': 'POST',
            'path': f'/findings/{finding_id}/session/start',
            'body': json.dumps({
                'analystEmail': analyst_email,
                'timestamp': timestamp
            }),
            'headers': {
                'Content-Type': 'application/json'
            }
        }
        
        context = {}
        
        # Act: Call the Lambda handler
        response = lambda_handler(event, context)
        
        # Assert: Verify the response indicates successful transmission
        assert response['statusCode'] == 201
        
        response_body = json.loads(response['body'])
        assert response_body['success'] is True
        assert 'findingId' in response_body
        
        # Verify that the session was created in DynamoDB with all three pieces of data
        extracted_finding_id = response_body['findingId']
        session_record = self.workflow_tracker.get_session_by_finding_id(extracted_finding_id)
        
        assert session_record is not None
        assert session_record['finding_id'] == extracted_finding_id
        assert session_record['opener_email'] == analyst_email
        assert session_record['open_timestamp'] == timestamp
        
        # Verify that exactly these three pieces of data are present (plus system fields)
        required_fields = {'finding_id', 'opener_email', 'open_timestamp'}
        system_fields = {'resolver_email', 'resolution_timestamp', 'ttl'}
        expected_fields = required_fields | system_fields
        
        actual_fields = set(session_record.keys())
        assert required_fields.issubset(actual_fields), f"Missing required fields: {required_fields - actual_fields}"
        
        # Verify no extra unexpected fields (allow system fields)
        unexpected_fields = actual_fields - expected_fields
        assert len(unexpected_fields) == 0, f"Unexpected fields found: {unexpected_fields}"
    
    @mock_aws
    @given(
        finding_id=st.text(min_size=15, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyz0123456789-').filter(lambda x: '-' in x and x.count('-') >= 2)
    )
    @settings(max_examples=3, deadline=None)
    def test_missing_analyst_email_rejected(self, finding_id):
        """Test that requests missing analyst email are rejected."""
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        event = {
            'httpMethod': 'POST',
            'path': f'/findings/{finding_id}/session/start',
            'body': json.dumps({
                'timestamp': datetime.now(timezone.utc).isoformat()
            }),
            'headers': {
                'Content-Type': 'application/json'
            }
        }
        
        context = {}
        response = lambda_handler(event, context)
        
        assert response['statusCode'] == 400
        response_body = json.loads(response['body'])
        assert 'analystEmail is required' in response_body['message']
    
    @mock_aws
    @given(
        finding_id=st.text(min_size=15, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyz0123456789-').filter(lambda x: '-' in x and x.count('-') >= 2),
        analyst_email=st.emails()
    )
    @settings(max_examples=3, deadline=None)
    def test_missing_timestamp_rejected(self, finding_id, analyst_email):
        """Test that requests missing timestamp are rejected."""
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        event = {
            'httpMethod': 'POST',
            'path': f'/findings/{finding_id}/session/start',
            'body': json.dumps({
                'analystEmail': analyst_email
            }),
            'headers': {
                'Content-Type': 'application/json'
            }
        }
        
        context = {}
        response = lambda_handler(event, context)
        
        assert response['statusCode'] == 400
        response_body = json.loads(response['body'])
        assert 'timestamp is required' in response_body['message']
    
    @mock_aws
    def test_invalid_json_rejected(self):
        """Test that invalid JSON is rejected."""
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        event = {
            'httpMethod': 'POST',
            'path': '/findings/test-finding-id-with-dashes/session/start',
            'body': 'invalid json',
            'headers': {
                'Content-Type': 'application/json'
            }
        }
        
        context = {}
        response = lambda_handler(event, context)
        
        assert response['statusCode'] == 400
        response_body = json.loads(response['body'])
        assert 'Invalid JSON' in response_body['message']