"""
Property-based tests for active session queries functionality.
**Feature: security-findings-workflow, Property 10: Active Session Queries**
**Validates: Requirements 4.3**
"""

import pytest
from hypothesis import given, strategies as st, assume, settings
from unittest.mock import Mock, MagicMock, patch
import boto3
from moto import mock_aws
from workflow_tracker import WorkflowTracker
from datetime import datetime, timezone


# Test data generators
@st.composite
def generate_session_record(draw):
    """Generate a valid session record."""
    finding_id = draw(st.text(min_size=10, max_size=100, alphabet=st.characters(min_codepoint=32, max_codepoint=126)))
    assume(finding_id.strip())  # Ensure non-empty after stripping
    
    analyst_email = draw(st.emails())
    timestamp = '2024-12-29T10:30:00Z'
    
    # Randomly decide if this session is active (no resolution) or resolved
    is_active = draw(st.booleans())
    
    record = {
        'finding_id': finding_id,
        'opener_email': analyst_email,
        'open_timestamp': timestamp,
        'ttl': int((datetime.now(timezone.utc).timestamp()) + (30 * 24 * 60 * 60))
    }
    
    if not is_active:
        # Add resolution data for resolved sessions
        record['resolver_email'] = draw(st.emails())
        record['resolution_timestamp'] = '2024-12-29T11:30:00Z'
    else:
        # Active sessions have empty resolution fields
        record['resolver_email'] = ''
        record['resolution_timestamp'] = ''
    
    return record, is_active


@st.composite
def generate_session_records_list(draw):
    """Generate a list of session records with known active/resolved status."""
    num_records = draw(st.integers(min_value=0, max_value=10))
    records = []
    active_finding_ids = set()
    used_finding_ids = set()
    
    for i in range(num_records):
        # Generate unique finding IDs to avoid DynamoDB overwrites
        base_finding_id = f"finding-{i}-{draw(st.integers(min_value=1000, max_value=9999))}"
        
        # Ensure uniqueness
        while base_finding_id in used_finding_ids:
            base_finding_id = f"finding-{i}-{draw(st.integers(min_value=1000, max_value=9999))}"
        
        used_finding_ids.add(base_finding_id)
        
        analyst_email = draw(st.emails())
        timestamp = '2024-12-29T10:30:00Z'
        
        # Randomly decide if this session is active (no resolution) or resolved
        is_active = draw(st.booleans())
        
        record = {
            'finding_id': base_finding_id,
            'opener_email': analyst_email,
            'open_timestamp': timestamp,
            'ttl': int((datetime.now(timezone.utc).timestamp()) + (30 * 24 * 60 * 60))
        }
        
        if not is_active:
            # Add resolution data for resolved sessions
            record['resolver_email'] = draw(st.emails())
            record['resolution_timestamp'] = '2024-12-29T11:30:00Z'
        else:
            # Active sessions have empty resolution fields
            record['resolver_email'] = ''
            record['resolution_timestamp'] = ''
            active_finding_ids.add(base_finding_id)
        
        records.append(record)
    
    return records, active_finding_ids


class TestActiveSessionQueries:
    """Property-based tests for active session queries."""
    
    @mock_aws
    @given(generate_session_records_list())
    @settings(deadline=None, max_examples=100)
    def test_active_session_queries_property(self, session_data):
        """
        Property 10: Active Session Queries
        For any findings request, the backend should query the Workflow_Tracker table 
        for active sessions (records without resolution timestamp).
        **Validates: Requirements 4.3**
        """
        session_records, expected_active_finding_ids = session_data
        
        # Setup DynamoDB table with unique name
        dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
        table_name = f'test_workflow_tracker_{hash(str(session_records)) % 1000000}'
        
        # Create table
        table = dynamodb.create_table(
            TableName=table_name,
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
        
        # Populate table with test data
        for record in session_records:
            table.put_item(Item=record)
        
        # Initialize WorkflowTracker
        workflow_tracker = WorkflowTracker(table_name=table_name)
        
        # Execute the query for active sessions
        active_sessions = workflow_tracker.get_active_sessions()
        
        # Verify the property: only active sessions (without resolution timestamp) should be returned
        actual_active_finding_ids = set(active_sessions.keys())
        
        # The returned active sessions should exactly match the expected active sessions
        assert actual_active_finding_ids == expected_active_finding_ids
        
        # Verify that each returned session has the correct structure and data
        for finding_id, session_data in active_sessions.items():
            assert 'analystEmail' in session_data
            assert 'openedAt' in session_data
            assert session_data['analystEmail']  # Should not be empty
            assert session_data['openedAt']  # Should not be empty
            
            # Find the corresponding record in our test data
            matching_record = None
            for record in session_records:
                if record['finding_id'] == finding_id:
                    matching_record = record
                    break
            
            assert matching_record is not None
            assert session_data['analystEmail'] == matching_record['opener_email']
            assert session_data['openedAt'] == matching_record['open_timestamp']
            
            # Verify this record is indeed active (no resolution timestamp or empty resolution timestamp)
            resolution_timestamp = matching_record.get('resolution_timestamp', '')
            assert resolution_timestamp == '' or resolution_timestamp is None
    
    @mock_aws
    def test_active_session_queries_with_empty_table(self):
        """
        Test that active session queries work correctly with an empty table.
        """
        # Setup empty DynamoDB table
        dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
        table_name = f'test_workflow_tracker_empty_{hash("empty") % 1000000}'
        
        # Create table
        table = dynamodb.create_table(
            TableName=table_name,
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
        
        # Initialize WorkflowTracker
        workflow_tracker = WorkflowTracker(table_name=table_name)
        
        # Execute the query for active sessions
        active_sessions = workflow_tracker.get_active_sessions()
        
        # Should return empty dictionary
        assert active_sessions == {}
    
    @mock_aws
    def test_active_session_queries_with_only_resolved_sessions(self):
        """
        Test that active session queries return empty when all sessions are resolved.
        """
        # Setup DynamoDB table
        dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
        table_name = f'test_workflow_tracker_resolved_{hash("resolved") % 1000000}'
        
        # Create table
        table = dynamodb.create_table(
            TableName=table_name,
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
        
        # Add only resolved sessions
        resolved_sessions = [
            {
                'finding_id': 'resolved-finding-1',
                'opener_email': 'analyst1@company.com',
                'open_timestamp': '2024-12-29T10:30:00Z',
                'resolver_email': 'analyst1@company.com',
                'resolution_timestamp': '2024-12-29T11:30:00Z',
                'ttl': int((datetime.now(timezone.utc).timestamp()) + (30 * 24 * 60 * 60))
            },
            {
                'finding_id': 'resolved-finding-2',
                'opener_email': 'analyst2@company.com',
                'open_timestamp': '2024-12-29T09:30:00Z',
                'resolver_email': 'analyst3@company.com',
                'resolution_timestamp': '2024-12-29T10:45:00Z',
                'ttl': int((datetime.now(timezone.utc).timestamp()) + (30 * 24 * 60 * 60))
            }
        ]
        
        for record in resolved_sessions:
            table.put_item(Item=record)
        
        # Initialize WorkflowTracker
        workflow_tracker = WorkflowTracker(table_name=table_name)
        
        # Execute the query for active sessions
        active_sessions = workflow_tracker.get_active_sessions()
        
        # Should return empty dictionary since all sessions are resolved
        assert active_sessions == {}
    
    @mock_aws
    def test_active_session_queries_with_mixed_sessions(self):
        """
        Test that active session queries correctly filter active vs resolved sessions.
        """
        # Setup DynamoDB table
        dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
        table_name = f'test_workflow_tracker_mixed_{hash("mixed") % 1000000}'
        
        # Create table
        table = dynamodb.create_table(
            TableName=table_name,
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
        
        # Add mixed sessions (active and resolved)
        mixed_sessions = [
            # Active sessions
            {
                'finding_id': 'active-finding-1',
                'opener_email': 'analyst1@company.com',
                'open_timestamp': '2024-12-29T10:30:00Z',
                'resolver_email': '',
                'resolution_timestamp': '',
                'ttl': int((datetime.now(timezone.utc).timestamp()) + (30 * 24 * 60 * 60))
            },
            {
                'finding_id': 'active-finding-2',
                'opener_email': 'analyst2@company.com',
                'open_timestamp': '2024-12-29T11:00:00Z',
                'resolver_email': '',
                'resolution_timestamp': '',
                'ttl': int((datetime.now(timezone.utc).timestamp()) + (30 * 24 * 60 * 60))
            },
            # Resolved sessions
            {
                'finding_id': 'resolved-finding-1',
                'opener_email': 'analyst3@company.com',
                'open_timestamp': '2024-12-29T09:30:00Z',
                'resolver_email': 'analyst3@company.com',
                'resolution_timestamp': '2024-12-29T10:45:00Z',
                'ttl': int((datetime.now(timezone.utc).timestamp()) + (30 * 24 * 60 * 60))
            }
        ]
        
        for record in mixed_sessions:
            table.put_item(Item=record)
        
        # Initialize WorkflowTracker
        workflow_tracker = WorkflowTracker(table_name=table_name)
        
        # Execute the query for active sessions
        active_sessions = workflow_tracker.get_active_sessions()
        
        # Should return only the active sessions
        expected_active_finding_ids = {'active-finding-1', 'active-finding-2'}
        actual_active_finding_ids = set(active_sessions.keys())
        
        assert actual_active_finding_ids == expected_active_finding_ids
        
        # Verify the session data
        assert active_sessions['active-finding-1']['analystEmail'] == 'analyst1@company.com'
        assert active_sessions['active-finding-1']['openedAt'] == '2024-12-29T10:30:00Z'
        
        assert active_sessions['active-finding-2']['analystEmail'] == 'analyst2@company.com'
        assert active_sessions['active-finding-2']['openedAt'] == '2024-12-29T11:00:00Z'


if __name__ == '__main__':
    pytest.main([__file__, '-v'])