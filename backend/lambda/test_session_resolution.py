"""
Property-based tests for session resolution.
Tests Property 7: Resolution Data Transmission
Tests Property 8: Session Resolution Updates
**Validates: Requirements 3.1, 3.2, 3.3**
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


class TestSessionResolution:
    """Test session resolution properties."""
    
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
        finding_id=st.text(min_size=15, max_size=50).filter(lambda x: '/' not in x and x.strip() and '-' in x),
        resolver_email=st.emails(),
        timestamp=st.datetimes(
            min_value=datetime(2020, 1, 1),
            max_value=datetime(2030, 12, 31)
        ).map(lambda dt: dt.replace(tzinfo=timezone.utc).isoformat()),
        status=st.sampled_from(['RESOLVED', 'SUPPRESSED'])
    )
    @settings(max_examples=10, deadline=None)
    def test_resolution_data_transmission_property(self, finding_id, resolver_email, timestamp, status):
        """
        Property 7: Resolution Data Transmission
        For any finding status change to "RESOLVED" or "SUPPRESSED", the frontend should send 
        resolution data including timestamp and resolver email to the backend
        **Feature: security-findings-workflow, Property 7: Resolution Data Transmission**
        **Validates: Requirements 3.1, 3.2**
        """
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        # First create a session to resolve
        opener_email = "opener@test.com"
        open_timestamp = "2024-01-01T10:00:00+00:00"
        self.workflow_tracker.create_session(finding_id, opener_email, open_timestamp)
        
        # Arrange: Create a session end request event
        event = {
            'httpMethod': 'POST',
            'path': f'/findings/{finding_id}/session/end',
            'body': json.dumps({
                'resolverEmail': resolver_email,
                'timestamp': timestamp,
                'status': status
            }),
            'headers': {
                'Content-Type': 'application/json'
            }
        }
        
        context = {}
        
        # Act: Call the Lambda handler
        response = lambda_handler(event, context)
        
        # Assert: Verify the response indicates successful transmission
        assert response['statusCode'] == 200
        
        response_body = json.loads(response['body'])
        assert response_body['success'] is True
        assert 'findingId' in response_body
        assert response_body['status'] == status
        
        # Verify that the session was updated in DynamoDB with resolution data
        extracted_finding_id = response_body['findingId']
        session_record = self.workflow_tracker.get_session_by_finding_id(extracted_finding_id)
        
        assert session_record is not None
        assert session_record['resolver_email'] == resolver_email
        assert session_record['resolution_timestamp'] == timestamp
        
        # Verify that exactly the required resolution data is present
        assert session_record['finding_id'] == extracted_finding_id
        assert session_record['opener_email'] == opener_email  # Original opener preserved
        assert session_record['open_timestamp'] == open_timestamp  # Original timestamp preserved
    
    @mock_aws
    @given(
        finding_id=st.text(min_size=15, max_size=50).filter(lambda x: '/' not in x and x.strip() and '-' in x),
        resolver_email=st.emails(),
        timestamp=st.datetimes(
            min_value=datetime(2020, 1, 1),
            max_value=datetime(2030, 12, 31)
        ).map(lambda dt: dt.replace(tzinfo=timezone.utc).isoformat()),
        status=st.sampled_from(['RESOLVED', 'SUPPRESSED'])
    )
    @settings(max_examples=10, deadline=None)
    def test_session_resolution_updates_property(self, finding_id, resolver_email, timestamp, status):
        """
        Property 8: Session Resolution Updates
        For any resolution data received by the backend, the existing session record should be 
        updated with resolution timestamp and resolver email
        **Feature: security-findings-workflow, Property 8: Session Resolution Updates**
        **Validates: Requirements 3.3**
        """
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        # First create a session to resolve
        opener_email = "opener@test.com"
        open_timestamp = "2024-01-01T10:00:00+00:00"
        self.workflow_tracker.create_session(finding_id, opener_email, open_timestamp)
        
        # Verify session exists and is active (no resolution data)
        session_before = self.workflow_tracker.get_session_by_finding_id(finding_id)
        assert session_before is not None
        assert session_before['resolver_email'] == ''
        assert session_before['resolution_timestamp'] == ''
        
        # Act: Update session resolution
        self.workflow_tracker.update_session_resolution(finding_id, resolver_email, timestamp)
        
        # Assert: Verify the existing session record was updated
        session_after = self.workflow_tracker.get_session_by_finding_id(finding_id)
        
        assert session_after is not None
        
        # Property: Resolution data should be updated
        assert session_after['resolver_email'] == resolver_email
        assert session_after['resolution_timestamp'] == timestamp
        
        # Property: Original session data should be preserved
        assert session_after['finding_id'] == finding_id
        assert session_after['opener_email'] == opener_email
        assert session_after['open_timestamp'] == open_timestamp
        
        # Property: The same record should be updated (not a new record created)
        assert session_after['finding_id'] == session_before['finding_id']
    
    @mock_aws
    @given(
        finding_id=st.text(min_size=15, max_size=50).filter(lambda x: '/' not in x and x.strip() and '-' in x)
    )
    @settings(max_examples=5, deadline=None)
    def test_missing_resolver_email_rejected(self, finding_id):
        """Test that requests missing resolver email are rejected."""
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        event = {
            'httpMethod': 'POST',
            'path': f'/findings/{finding_id}/session/end',
            'body': json.dumps({
                'timestamp': datetime.now(timezone.utc).isoformat(),
                'status': 'RESOLVED'
            }),
            'headers': {
                'Content-Type': 'application/json'
            }
        }
        
        context = {}
        response = lambda_handler(event, context)
        
        assert response['statusCode'] == 400
        response_body = json.loads(response['body'])
        assert 'resolverEmail is required' in response_body['message']
    
    @mock_aws
    @given(
        finding_id=st.text(min_size=15, max_size=50).filter(lambda x: '/' not in x and x.strip() and '-' in x),
        resolver_email=st.emails()
    )
    @settings(max_examples=5, deadline=None)
    def test_missing_timestamp_rejected(self, finding_id, resolver_email):
        """Test that requests missing timestamp are rejected."""
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        event = {
            'httpMethod': 'POST',
            'path': f'/findings/{finding_id}/session/end',
            'body': json.dumps({
                'resolverEmail': resolver_email,
                'status': 'RESOLVED'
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
    @given(
        finding_id=st.text(min_size=15, max_size=50).filter(lambda x: '/' not in x and x.strip() and '-' in x),
        resolver_email=st.emails()
    )
    @settings(max_examples=5, deadline=None)
    def test_invalid_status_rejected(self, finding_id, resolver_email):
        """Test that requests with invalid status are rejected."""
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        event = {
            'httpMethod': 'POST',
            'path': f'/findings/{finding_id}/session/end',
            'body': json.dumps({
                'resolverEmail': resolver_email,
                'timestamp': datetime.now(timezone.utc).isoformat(),
                'status': 'INVALID_STATUS'
            }),
            'headers': {
                'Content-Type': 'application/json'
            }
        }
        
        context = {}
        response = lambda_handler(event, context)
        
        assert response['statusCode'] == 400
        response_body = json.loads(response['body'])
        assert 'status is required and must be RESOLVED or SUPPRESSED' in response_body['message']
    
    @mock_aws
    def test_invalid_json_rejected(self):
        """Test that invalid JSON is rejected."""
        # Setup DynamoDB table
        self._setup_dynamodb_table()
        
        event = {
            'httpMethod': 'POST',
            'path': '/findings/test-finding-id-123/session/end',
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