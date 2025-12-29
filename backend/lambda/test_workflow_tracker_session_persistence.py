#!/usr/bin/env python3
"""
Property-based tests for session data persistence in WorkflowTracker.
Feature: security-findings-workflow, Property 2: Session Data Persistence
Validates: Requirements 1.2
"""

import pytest
from hypothesis import given, strategies as st, settings, assume
from moto import mock_aws
import boto3
from workflow_tracker import WorkflowTracker
from datetime import datetime, timezone
from botocore.exceptions import ClientError


class TestSessionDataPersistence:
    """Test session data persistence properties for WorkflowTracker."""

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
        self.tracker = WorkflowTracker(table_name=self.table_name)

    @mock_aws
    @given(
        finding_id=st.text(min_size=10, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),
        analyst_email=st.text(min_size=5, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_@'),
        timestamp=st.text(min_size=10, max_size=30, alphabet='0123456789T:Z-+.')
    )
    @settings(max_examples=100, deadline=None)
    def test_session_creation_persistence(self, finding_id, analyst_email, timestamp):
        """
        **Feature: security-findings-workflow, Property 2: Session Data Persistence**
        For any valid session tracking data received by the backend, it should be successfully stored in the Workflow_Tracker table.
        """
        self._setup_dynamodb_table()
        
        # Ensure email has @ symbol for basic validation
        if '@' not in analyst_email:
            analyst_email = analyst_email[:len(analyst_email)//2] + '@' + analyst_email[len(analyst_email)//2:]
        
        # Ensure finding_id is reasonable length and format
        assume(len(finding_id) >= 10)
        assume(len(analyst_email) >= 5)
        assume('@' in analyst_email)
        
        # Create session
        self.tracker.create_session(finding_id, analyst_email, timestamp)
        
        # Property: Session should be retrievable after creation
        retrieved_session = self.tracker.get_session_by_finding_id(finding_id)
        
        # Property: Retrieved session should not be None
        assert retrieved_session is not None
        
        # Property: Retrieved session should contain all required fields
        assert 'finding_id' in retrieved_session
        assert 'opener_email' in retrieved_session
        assert 'open_timestamp' in retrieved_session
        assert 'resolver_email' in retrieved_session
        assert 'resolution_timestamp' in retrieved_session
        assert 'ttl' in retrieved_session
        
        # Property: Retrieved data should match input data
        assert retrieved_session['finding_id'] == finding_id
        assert retrieved_session['opener_email'] == analyst_email
        assert retrieved_session['open_timestamp'] == timestamp
        
        # Property: Resolution fields should be empty for new sessions
        assert retrieved_session['resolver_email'] == ''
        assert retrieved_session['resolution_timestamp'] == ''
        
        # Property: TTL should be set (positive number - DynamoDB returns Decimal)
        assert isinstance(retrieved_session['ttl'], (int, float)) or hasattr(retrieved_session['ttl'], '__int__')
        assert int(retrieved_session['ttl']) > 0

    @mock_aws
    @given(
        finding_id=st.text(min_size=10, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),
        opener_email=st.text(min_size=5, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_@'),
        resolver_email=st.text(min_size=5, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_@'),
        open_timestamp=st.text(min_size=10, max_size=30, alphabet='0123456789T:Z-+.'),
        resolution_timestamp=st.text(min_size=10, max_size=30, alphabet='0123456789T:Z-+.')
    )
    @settings(max_examples=100)
    def test_session_resolution_persistence(self, finding_id, opener_email, resolver_email, open_timestamp, resolution_timestamp):
        """
        **Feature: security-findings-workflow, Property 2: Session Data Persistence**
        For any session resolution data, it should be successfully persisted as an update to existing session.
        """
        self._setup_dynamodb_table()
        
        # Ensure emails have @ symbol for basic validation
        if '@' not in opener_email:
            opener_email = opener_email[:len(opener_email)//2] + '@' + opener_email[len(opener_email)//2:]
        if '@' not in resolver_email:
            resolver_email = resolver_email[:len(resolver_email)//2] + '@' + resolver_email[len(resolver_email)//2:]
        
        # Ensure reasonable inputs
        assume(len(finding_id) >= 10)
        assume('@' in opener_email and '@' in resolver_email)
        
        # First create a session
        self.tracker.create_session(finding_id, opener_email, open_timestamp)
        
        # Then update it with resolution
        self.tracker.update_session_resolution(finding_id, resolver_email, resolution_timestamp)
        
        # Property: Updated session should be retrievable
        retrieved_session = self.tracker.get_session_by_finding_id(finding_id)
        
        # Property: Retrieved session should not be None
        assert retrieved_session is not None
        
        # Property: Original data should be preserved
        assert retrieved_session['finding_id'] == finding_id
        assert retrieved_session['opener_email'] == opener_email
        assert retrieved_session['open_timestamp'] == open_timestamp
        
        # Property: Resolution data should be updated
        assert retrieved_session['resolver_email'] == resolver_email
        assert retrieved_session['resolution_timestamp'] == resolution_timestamp

    @mock_aws
    @given(
        sessions=st.lists(
            st.tuples(
                st.text(min_size=10, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),  # finding_id
                st.text(min_size=5, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_@'),   # analyst_email
                st.text(min_size=10, max_size=30, alphabet='0123456789T:Z-+.')  # timestamp
            ),
            min_size=1,
            max_size=10,
            unique_by=lambda x: x[0]  # Unique by finding_id
        )
    )
    @settings(max_examples=100)
    def test_multiple_sessions_persistence(self, sessions):
        """
        **Feature: security-findings-workflow, Property 2: Session Data Persistence**
        For any collection of session data, all sessions should be independently persisted and retrievable.
        """
        self._setup_dynamodb_table()
        
        created_sessions = []
        
        # Create all sessions
        for finding_id, analyst_email, timestamp in sessions:
            # Ensure email has @ symbol
            if '@' not in analyst_email:
                analyst_email = analyst_email[:len(analyst_email)//2] + '@' + analyst_email[len(analyst_email)//2:]
            
            # Skip if inputs are too short
            if len(finding_id) < 10 or len(analyst_email) < 5:
                continue
                
            self.tracker.create_session(finding_id, analyst_email, timestamp)
            created_sessions.append((finding_id, analyst_email, timestamp))
        
        # Property: All created sessions should be retrievable
        for finding_id, analyst_email, timestamp in created_sessions:
            retrieved_session = self.tracker.get_session_by_finding_id(finding_id)
            
            # Property: Each session should exist
            assert retrieved_session is not None
            
            # Property: Each session should have correct data
            assert retrieved_session['finding_id'] == finding_id
            assert retrieved_session['opener_email'] == analyst_email
            assert retrieved_session['open_timestamp'] == timestamp

    @mock_aws
    @given(
        finding_id=st.text(min_size=10, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),
        analyst_email=st.text(min_size=5, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_@'),
        timestamp=st.text(min_size=10, max_size=30, alphabet='0123456789T:Z-+.')
    )
    @settings(max_examples=100)
    def test_active_sessions_retrieval(self, finding_id, analyst_email, timestamp):
        """
        **Feature: security-findings-workflow, Property 2: Session Data Persistence**
        For any active session (without resolution), it should appear in active sessions query.
        """
        self._setup_dynamodb_table()
        
        # Ensure email has @ symbol
        if '@' not in analyst_email:
            analyst_email = analyst_email[:len(analyst_email)//2] + '@' + analyst_email[len(analyst_email)//2:]
        
        # Ensure reasonable inputs
        assume(len(finding_id) >= 10)
        assume(len(analyst_email) >= 5)
        assume('@' in analyst_email)
        
        # Create session (without resolution)
        self.tracker.create_session(finding_id, analyst_email, timestamp)
        
        # Property: Session should appear in active sessions
        active_sessions = self.tracker.get_active_sessions()
        
        # Property: Active sessions should be a dictionary
        assert isinstance(active_sessions, dict)
        
        # Property: Our session should be in active sessions
        assert finding_id in active_sessions
        
        # Property: Active session data should match
        session_data = active_sessions[finding_id]
        assert session_data['analystEmail'] == analyst_email
        assert session_data['openedAt'] == timestamp

    @mock_aws
    def test_invalid_input_handling(self):
        """
        **Feature: security-findings-workflow, Property 2: Session Data Persistence**
        Invalid inputs should raise appropriate errors without corrupting data.
        """
        self._setup_dynamodb_table()
        
        # Test invalid finding_id
        with pytest.raises(ValueError):
            self.tracker.create_session('', 'test@example.com', '2024-01-01T00:00:00Z')
        
        with pytest.raises(ValueError):
            self.tracker.create_session(None, 'test@example.com', '2024-01-01T00:00:00Z')
        
        # Test invalid analyst_email
        with pytest.raises(ValueError):
            self.tracker.create_session('test-finding-123', '', '2024-01-01T00:00:00Z')
        
        with pytest.raises(ValueError):
            self.tracker.create_session('test-finding-123', 'invalid-email', '2024-01-01T00:00:00Z')
        
        # Test invalid timestamp
        with pytest.raises(ValueError):
            self.tracker.create_session('test-finding-123', 'test@example.com', '')
        
        with pytest.raises(ValueError):
            self.tracker.create_session('test-finding-123', 'test@example.com', None)

    @mock_aws
    def test_session_overwrite_behavior(self):
        """
        **Feature: security-findings-workflow, Property 2: Session Data Persistence**
        Creating a session with the same finding_id should overwrite the previous session.
        """
        self._setup_dynamodb_table()
        
        finding_id = 'test-finding-overwrite'
        first_email = 'first@example.com'
        second_email = 'second@example.com'
        first_timestamp = '2024-01-01T10:00:00Z'
        second_timestamp = '2024-01-01T11:00:00Z'
        
        # Create first session
        self.tracker.create_session(finding_id, first_email, first_timestamp)
        
        # Create second session with same finding_id
        self.tracker.create_session(finding_id, second_email, second_timestamp)
        
        # Property: Only the second session should exist
        retrieved_session = self.tracker.get_session_by_finding_id(finding_id)
        
        assert retrieved_session is not None
        assert retrieved_session['opener_email'] == second_email
        assert retrieved_session['open_timestamp'] == second_timestamp

    @mock_aws
    def test_nonexistent_session_retrieval(self):
        """
        **Feature: security-findings-workflow, Property 2: Session Data Persistence**
        Retrieving a non-existent session should return None without errors.
        """
        self._setup_dynamodb_table()
        
        # Property: Non-existent session should return None
        result = self.tracker.get_session_by_finding_id('non-existent-finding')
        assert result is None
        
        # Property: Active sessions should be empty when no sessions exist
        active_sessions = self.tracker.get_active_sessions()
        assert isinstance(active_sessions, dict)
        assert len(active_sessions) == 0


if __name__ == "__main__":
    pytest.main([__file__, "-v"])