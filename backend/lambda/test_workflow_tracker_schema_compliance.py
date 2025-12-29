#!/usr/bin/env python3
"""
Property-based tests for data schema compliance in WorkflowTracker.
Feature: security-findings-workflow, Property 11: Data Schema Compliance
Validates: Requirements 5.1
"""

import pytest
from hypothesis import given, strategies as st, settings, assume
from moto import mock_aws
import boto3
from workflow_tracker import WorkflowTracker
from datetime import datetime, timezone
from botocore.exceptions import ClientError


class TestDataSchemaCompliance:
    """Test data schema compliance properties for WorkflowTracker."""

    def _setup_dynamodb_table(self):
        """Set up test DynamoDB table."""
        # Create test table
        self.table_name = 'test_workflow_tracker_schema'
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
    def test_session_record_schema_compliance(self, finding_id, analyst_email, timestamp):
        """
        **Feature: security-findings-workflow, Property 11: Data Schema Compliance**
        For any session record stored in Workflow_Tracker, it should contain all required fields: finding ID, opener email, open timestamp, resolver email, and resolution timestamp.
        """
        self._setup_dynamodb_table()
        
        # Ensure email has @ symbol for basic validation
        if '@' not in analyst_email:
            analyst_email = analyst_email[:max(1, len(analyst_email)//2)] + '@' + analyst_email[max(1, len(analyst_email)//2):]
        
        # Ensure reasonable inputs
        assume(len(finding_id) >= 10)
        assume(len(analyst_email) >= 5)
        assume('@' in analyst_email)
        
        # Create session
        self.tracker.create_session(finding_id, analyst_email, timestamp)
        
        # Retrieve session to check schema compliance
        retrieved_session = self.tracker.get_session_by_finding_id(finding_id)
        
        # Property: Session record should not be None
        assert retrieved_session is not None
        
        # Property: All required schema fields should be present
        required_fields = [
            'finding_id',
            'opener_email', 
            'open_timestamp',
            'resolver_email',
            'resolution_timestamp'
        ]
        
        for field in required_fields:
            assert field in retrieved_session, f"Required field '{field}' missing from session record"
        
        # Property: All required fields should have correct data types
        assert isinstance(retrieved_session['finding_id'], str), "finding_id should be string"
        assert isinstance(retrieved_session['opener_email'], str), "opener_email should be string"
        assert isinstance(retrieved_session['open_timestamp'], str), "open_timestamp should be string"
        assert isinstance(retrieved_session['resolver_email'], str), "resolver_email should be string"
        assert isinstance(retrieved_session['resolution_timestamp'], str), "resolution_timestamp should be string"
        
        # Property: Required fields should not be None
        assert retrieved_session['finding_id'] is not None
        assert retrieved_session['opener_email'] is not None
        assert retrieved_session['open_timestamp'] is not None
        # Note: resolver_email and resolution_timestamp can be empty strings but not None
        assert retrieved_session['resolver_email'] is not None
        assert retrieved_session['resolution_timestamp'] is not None
        
        # Property: TTL field should be present and numeric
        assert 'ttl' in retrieved_session, "TTL field should be present"
        ttl_value = retrieved_session['ttl']
        assert isinstance(ttl_value, (int, float)) or hasattr(ttl_value, '__int__'), "TTL should be numeric"

    @mock_aws
    @given(
        finding_id=st.text(min_size=10, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),
        opener_email=st.text(min_size=5, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_@'),
        resolver_email=st.text(min_size=5, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_@'),
        open_timestamp=st.text(min_size=10, max_size=30, alphabet='0123456789T:Z-+.'),
        resolution_timestamp=st.text(min_size=10, max_size=30, alphabet='0123456789T:Z-+.')
    )
    @settings(max_examples=100, deadline=None)
    def test_resolved_session_schema_compliance(self, finding_id, opener_email, resolver_email, open_timestamp, resolution_timestamp):
        """
        **Feature: security-findings-workflow, Property 11: Data Schema Compliance**
        For any resolved session record, all schema fields should be populated with appropriate data types.
        """
        self._setup_dynamodb_table()
        
        # Ensure emails have @ symbol for basic validation
        if '@' not in opener_email:
            opener_email = opener_email[:max(1, len(opener_email)//2)] + '@' + opener_email[max(1, len(opener_email)//2):]
        if '@' not in resolver_email:
            resolver_email = resolver_email[:max(1, len(resolver_email)//2)] + '@' + resolver_email[max(1, len(resolver_email)//2):]
        
        # Ensure reasonable inputs
        assume(len(finding_id) >= 10)
        assume('@' in opener_email and '@' in resolver_email)
        
        # Create and resolve session
        self.tracker.create_session(finding_id, opener_email, open_timestamp)
        self.tracker.update_session_resolution(finding_id, resolver_email, resolution_timestamp)
        
        # Retrieve resolved session
        retrieved_session = self.tracker.get_session_by_finding_id(finding_id)
        
        # Property: Session record should not be None
        assert retrieved_session is not None
        
        # Property: All required schema fields should be present and populated
        required_fields = {
            'finding_id': finding_id,
            'opener_email': opener_email,
            'open_timestamp': open_timestamp,
            'resolver_email': resolver_email,
            'resolution_timestamp': resolution_timestamp
        }
        
        for field, expected_value in required_fields.items():
            assert field in retrieved_session, f"Required field '{field}' missing from resolved session record"
            assert retrieved_session[field] == expected_value, f"Field '{field}' has incorrect value"
            assert isinstance(retrieved_session[field], str), f"Field '{field}' should be string type"
            assert len(retrieved_session[field]) > 0, f"Field '{field}' should not be empty in resolved session"

    @mock_aws
    @given(
        sessions=st.lists(
            st.tuples(
                st.text(min_size=10, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),  # finding_id
                st.text(min_size=5, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_@'),   # analyst_email
                st.text(min_size=10, max_size=30, alphabet='0123456789T:Z-+.')  # timestamp
            ),
            min_size=1,
            max_size=5,
            unique_by=lambda x: x[0]  # Unique by finding_id
        )
    )
    @settings(max_examples=100, deadline=None)
    def test_multiple_sessions_schema_consistency(self, sessions):
        """
        **Feature: security-findings-workflow, Property 11: Data Schema Compliance**
        For any collection of session records, all should maintain consistent schema compliance.
        """
        self._setup_dynamodb_table()
        
        created_sessions = []
        
        # Create all sessions
        for finding_id, analyst_email, timestamp in sessions:
            # Ensure email has @ symbol
            if '@' not in analyst_email:
                analyst_email = analyst_email[:max(1, len(analyst_email)//2)] + '@' + analyst_email[max(1, len(analyst_email)//2):]
            
            # Skip if inputs are too short
            if len(finding_id) < 10 or len(analyst_email) < 5:
                continue
                
            self.tracker.create_session(finding_id, analyst_email, timestamp)
            created_sessions.append((finding_id, analyst_email, timestamp))
        
        # Property: All sessions should maintain schema compliance
        for finding_id, analyst_email, timestamp in created_sessions:
            retrieved_session = self.tracker.get_session_by_finding_id(finding_id)
            
            # Property: Each session should exist and be schema compliant
            assert retrieved_session is not None
            
            # Property: Required fields should be present
            required_fields = ['finding_id', 'opener_email', 'open_timestamp', 'resolver_email', 'resolution_timestamp', 'ttl']
            for field in required_fields:
                assert field in retrieved_session, f"Field '{field}' missing in session {finding_id}"
            
            # Property: Data types should be consistent
            assert isinstance(retrieved_session['finding_id'], str)
            assert isinstance(retrieved_session['opener_email'], str)
            assert isinstance(retrieved_session['open_timestamp'], str)
            assert isinstance(retrieved_session['resolver_email'], str)
            assert isinstance(retrieved_session['resolution_timestamp'], str)

    @mock_aws
    @given(
        finding_id=st.text(min_size=10, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),
        analyst_email=st.text(min_size=5, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_@'),
        timestamp=st.text(min_size=10, max_size=30, alphabet='0123456789T:Z-+.')
    )
    @settings(max_examples=100, deadline=None)
    def test_active_sessions_schema_compliance(self, finding_id, analyst_email, timestamp):
        """
        **Feature: security-findings-workflow, Property 11: Data Schema Compliance**
        For any active session returned by get_active_sessions, it should have the correct schema format.
        """
        self._setup_dynamodb_table()
        
        # Ensure email has @ symbol
        if '@' not in analyst_email:
            analyst_email = analyst_email[:max(1, len(analyst_email)//2)] + '@' + analyst_email[max(1, len(analyst_email)//2):]
        
        # Ensure reasonable inputs
        assume(len(finding_id) >= 10)
        assume(len(analyst_email) >= 5)
        assume('@' in analyst_email)
        
        # Create active session (without resolution)
        self.tracker.create_session(finding_id, analyst_email, timestamp)
        
        # Get active sessions
        active_sessions = self.tracker.get_active_sessions()
        
        # Property: Active sessions should be a dictionary
        assert isinstance(active_sessions, dict)
        
        # Property: Our session should be in active sessions with correct schema
        assert finding_id in active_sessions
        
        session_data = active_sessions[finding_id]
        
        # Property: Active session data should have required fields
        required_active_fields = ['analystEmail', 'openedAt']
        for field in required_active_fields:
            assert field in session_data, f"Active session missing required field: {field}"
        
        # Property: Active session fields should have correct types and values
        assert isinstance(session_data['analystEmail'], str)
        assert isinstance(session_data['openedAt'], str)
        assert session_data['analystEmail'] == analyst_email
        assert session_data['openedAt'] == timestamp
        
        # Property: Active session fields should not be empty
        assert len(session_data['analystEmail']) > 0
        assert len(session_data['openedAt']) > 0

    @mock_aws
    def test_schema_field_constraints(self):
        """
        **Feature: security-findings-workflow, Property 11: Data Schema Compliance**
        Schema fields should enforce appropriate constraints and validation.
        """
        self._setup_dynamodb_table()
        
        # Test valid session creation
        valid_finding_id = 'test-finding-12345'
        valid_email = 'analyst@example.com'
        valid_timestamp = '2024-01-01T10:00:00Z'
        
        # Property: Valid inputs should create compliant record
        self.tracker.create_session(valid_finding_id, valid_email, valid_timestamp)
        session = self.tracker.get_session_by_finding_id(valid_finding_id)
        
        assert session is not None
        assert session['finding_id'] == valid_finding_id
        assert session['opener_email'] == valid_email
        assert session['open_timestamp'] == valid_timestamp
        
        # Property: Email validation should be enforced
        with pytest.raises(ValueError, match="valid email"):
            self.tracker.create_session('test-finding-email', 'invalid-email', valid_timestamp)
        
        # Property: Empty fields should be rejected
        with pytest.raises(ValueError):
            self.tracker.create_session('', valid_email, valid_timestamp)
        
        with pytest.raises(ValueError):
            self.tracker.create_session(valid_finding_id, '', valid_timestamp)
        
        with pytest.raises(ValueError):
            self.tracker.create_session(valid_finding_id, valid_email, '')

    @mock_aws
    def test_schema_evolution_compatibility(self):
        """
        **Feature: security-findings-workflow, Property 11: Data Schema Compliance**
        Schema should be compatible with future evolution and maintain backward compatibility.
        """
        self._setup_dynamodb_table()
        
        # Create session with current schema
        finding_id = 'test-schema-evolution'
        email = 'test@example.com'
        timestamp = '2024-01-01T10:00:00Z'
        
        self.tracker.create_session(finding_id, email, timestamp)
        
        # Property: Current schema should have all expected fields
        session = self.tracker.get_session_by_finding_id(finding_id)
        
        # Core schema fields that should always be present
        core_fields = ['finding_id', 'opener_email', 'open_timestamp', 'resolver_email', 'resolution_timestamp']
        
        for field in core_fields:
            assert field in session, f"Core schema field '{field}' missing"
        
        # Property: Schema should support optional fields (like TTL)
        optional_fields = ['ttl']
        for field in optional_fields:
            # Optional fields may or may not be present, but if present should be valid
            if field in session:
                assert session[field] is not None, f"Optional field '{field}' should not be None if present"

    @mock_aws
    def test_data_integrity_constraints(self):
        """
        **Feature: security-findings-workflow, Property 11: Data Schema Compliance**
        Data integrity constraints should be maintained across all operations.
        """
        self._setup_dynamodb_table()
        
        finding_id = 'test-integrity-constraints'
        opener_email = 'opener@example.com'
        resolver_email = 'resolver@example.com'
        open_timestamp = '2024-01-01T10:00:00Z'
        resolution_timestamp = '2024-01-01T11:00:00Z'
        
        # Create and resolve session
        self.tracker.create_session(finding_id, opener_email, open_timestamp)
        self.tracker.update_session_resolution(finding_id, resolver_email, resolution_timestamp)
        
        session = self.tracker.get_session_by_finding_id(finding_id)
        
        # Property: Data integrity should be maintained
        assert session['finding_id'] == finding_id
        assert session['opener_email'] == opener_email
        assert session['resolver_email'] == resolver_email
        assert session['open_timestamp'] == open_timestamp
        assert session['resolution_timestamp'] == resolution_timestamp
        
        # Property: No data corruption should occur
        assert len(session['finding_id']) > 0
        assert '@' in session['opener_email']
        assert '@' in session['resolver_email']
        assert len(session['open_timestamp']) > 0
        assert len(session['resolution_timestamp']) > 0


if __name__ == "__main__":
    pytest.main([__file__, "-v"])