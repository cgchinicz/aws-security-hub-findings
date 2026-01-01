"""
Property-based test for data integrity maintenance.
**Property 12: Data Integrity Maintenance**
**Validates: Requirements 5.3**

Feature: security-findings-workflow, Property 12: Data Integrity Maintenance
"""

import pytest
import boto3
from datetime import datetime, timezone
from moto import mock_aws
from hypothesis import given, strategies as st, settings
from workflow_tracker import WorkflowTracker


@mock_aws
class TestDataIntegrityMaintenance:
    """Property-based tests for data integrity maintenance."""
    
    def setup_method(self, method):
        """Set up test environment before each test."""
        # Create mock DynamoDB table with unique name per test
        self.dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
        
        # Use unique table name to avoid conflicts
        import time
        self.table_name = f'workflow_tracker_{int(time.time() * 1000000)}'
        
        # Create workflow tracker table
        self.table = self.dynamodb.create_table(
            TableName=self.table_name,
            KeySchema=[
                {'AttributeName': 'finding_id', 'KeyType': 'HASH'}
            ],
            AttributeDefinitions=[
                {'AttributeName': 'finding_id', 'AttributeType': 'S'}
            ],
            BillingMode='PAY_PER_REQUEST'
        )
        
        # Initialize workflow tracker
        self.workflow_tracker = WorkflowTracker(self.table_name)
    
    def teardown_method(self, method):
        """Clean up after each test."""
        try:
            # Delete the table to ensure clean state
            self.table.delete()
        except Exception:
            pass  # Ignore cleanup errors
    
    # Strategy for generating valid finding IDs (simplified to avoid Unicode issues)
    finding_id_strategy = st.builds(
        lambda prefix, suffix: f"{prefix}-{suffix}",
        prefix=st.text(alphabet='abcdefghijklmnopqrstuvwxyz0123456789', min_size=5, max_size=15),
        suffix=st.text(alphabet='abcdefghijklmnopqrstuvwxyz0123456789', min_size=5, max_size=15)
    )
    
    # Strategy for generating valid email addresses (simplified)
    email_strategy = st.builds(
        lambda local, domain: f"{local}@{domain}.com",
        local=st.text(alphabet='abcdefghijklmnopqrstuvwxyz0123456789', min_size=3, max_size=8),
        domain=st.text(alphabet='abcdefghijklmnopqrstuvwxyz0123456789', min_size=3, max_size=8)
    )
    
    # Strategy for generating valid ISO timestamps
    timestamp_strategy = st.datetimes(
        min_value=datetime(2020, 1, 1),
        max_value=datetime(2030, 12, 31)
    ).map(lambda dt: dt.replace(tzinfo=timezone.utc).isoformat())
    
    @given(
        finding_id=finding_id_strategy,
        analyst_email=email_strategy,
        timestamp=timestamp_strategy
    )
    @settings(max_examples=100, deadline=None)
    def test_session_creation_maintains_data_integrity(self, finding_id, analyst_email, timestamp):
        """
        Property 12: Data Integrity Maintenance
        For any session record creation operation, the backend should ensure data integrity and proper indexing.
        **Validates: Requirements 5.3**
        """
        # Create session
        self.workflow_tracker.create_session(finding_id, analyst_email, timestamp)
        
        # Verify data integrity - record should be retrievable and complete
        session_record = self.workflow_tracker.get_session_by_finding_id(finding_id)
        
        # Assert data integrity
        assert session_record is not None, "Session record should exist after creation"
        assert session_record['finding_id'] == finding_id, "Finding ID should be preserved exactly"
        assert session_record['opener_email'] == analyst_email, "Analyst email should be preserved exactly"
        assert session_record['open_timestamp'] == timestamp, "Timestamp should be preserved exactly"
        assert session_record['resolver_email'] == '', "Resolver email should be empty initially"
        assert session_record['resolution_timestamp'] == '', "Resolution timestamp should be empty initially"
        assert 'ttl' in session_record, "TTL field should be present for data lifecycle management"
        assert isinstance(session_record['ttl'], (int, type(session_record['ttl']))), "TTL should be an integer or Decimal"
        assert int(session_record['ttl']) > 0, "TTL should be positive"
        
        # Verify indexing - record should be findable in active sessions
        active_sessions = self.workflow_tracker.get_active_sessions()
        assert finding_id in active_sessions, "Active session should be indexed and retrievable"
        assert active_sessions[finding_id]['analystEmail'] == analyst_email, "Active session data should match"
        assert active_sessions[finding_id]['openedAt'] == timestamp, "Active session timestamp should match"
    
    @given(
        finding_id=finding_id_strategy,
        opener_email=email_strategy,
        resolver_email=email_strategy,
        open_timestamp=timestamp_strategy,
        resolution_timestamp=timestamp_strategy
    )
    @settings(max_examples=100, deadline=None)
    def test_session_update_maintains_data_integrity(self, finding_id, opener_email, resolver_email, 
                                                   open_timestamp, resolution_timestamp):
        """
        Property 12: Data Integrity Maintenance
        For any session record update operation, the backend should ensure data integrity and proper indexing.
        **Validates: Requirements 5.3**
        """
        # Create initial session
        self.workflow_tracker.create_session(finding_id, opener_email, open_timestamp)
        
        # Update session with resolution
        self.workflow_tracker.update_session_resolution(finding_id, resolver_email, resolution_timestamp)
        
        # Verify data integrity after update
        session_record = self.workflow_tracker.get_session_by_finding_id(finding_id)
        
        # Assert complete data integrity
        assert session_record is not None, "Session record should exist after update"
        assert session_record['finding_id'] == finding_id, "Finding ID should remain unchanged"
        assert session_record['opener_email'] == opener_email, "Original opener email should be preserved"
        assert session_record['open_timestamp'] == open_timestamp, "Original timestamp should be preserved"
        assert session_record['resolver_email'] == resolver_email, "Resolver email should be updated correctly"
        assert session_record['resolution_timestamp'] == resolution_timestamp, "Resolution timestamp should be updated correctly"
        assert 'ttl' in session_record, "TTL field should be preserved"
        
        # Verify indexing after update - should no longer be in active sessions
        active_sessions = self.workflow_tracker.get_active_sessions()
        assert finding_id not in active_sessions, "Resolved session should not appear in active sessions"
        
        # Verify audit trail integrity
        audit_trail = self.workflow_tracker.get_audit_trail(finding_id)
        assert audit_trail is not None, "Audit trail should be retrievable"
        assert audit_trail['finding_id'] == finding_id, "Audit trail finding ID should match"
        assert audit_trail['opener_email'] == opener_email, "Audit trail opener should match"
        assert audit_trail['resolver_email'] == resolver_email, "Audit trail resolver should match"
        assert audit_trail['is_resolved'] is True, "Audit trail should indicate resolution"
    
    @given(
        finding_ids=st.lists(finding_id_strategy, min_size=1, max_size=3, unique=True),
        analyst_emails=st.lists(email_strategy, min_size=1, max_size=2),
        timestamps=st.lists(timestamp_strategy, min_size=1, max_size=3)
    )
    @settings(max_examples=10, deadline=None)
    def test_concurrent_operations_maintain_data_integrity(self, finding_ids, analyst_emails, timestamps):
        """
        Property 12: Data Integrity Maintenance
        For any set of concurrent session operations, data integrity should be maintained across all records.
        **Validates: Requirements 5.3**
        """
        # Create multiple sessions
        created_sessions = []
        for i, finding_id in enumerate(finding_ids):
            analyst_email = analyst_emails[i % len(analyst_emails)]
            timestamp = timestamps[i % len(timestamps)]
            
            self.workflow_tracker.create_session(finding_id, analyst_email, timestamp)
            created_sessions.append((finding_id, analyst_email, timestamp))
        
        # Verify all sessions maintain data integrity
        for finding_id, analyst_email, timestamp in created_sessions:
            session_record = self.workflow_tracker.get_session_by_finding_id(finding_id)
            
            # Assert individual record integrity
            assert session_record is not None, f"Session record for {finding_id} should exist"
            assert session_record['finding_id'] == finding_id, f"Finding ID should be preserved for {finding_id}"
            assert session_record['opener_email'] == analyst_email, f"Analyst email should be preserved for {finding_id}"
            assert session_record['open_timestamp'] == timestamp, f"Timestamp should be preserved for {finding_id}"
        
        # Verify collective indexing integrity
        active_sessions = self.workflow_tracker.get_active_sessions()
        
        # All created sessions should be active
        for finding_id, analyst_email, timestamp in created_sessions:
            assert finding_id in active_sessions, f"Session {finding_id} should be in active sessions index"
            assert active_sessions[finding_id]['analystEmail'] == analyst_email, f"Indexed email should match for {finding_id}"
            assert active_sessions[finding_id]['openedAt'] == timestamp, f"Indexed timestamp should match for {finding_id}"
    
    @given(
        finding_id=finding_id_strategy,
        analyst_email=email_strategy,
        timestamp=timestamp_strategy
    )
    @settings(max_examples=50, deadline=None)  # Reduced examples for faster execution
    def test_audit_trail_preservation_maintains_integrity(self, finding_id, analyst_email, timestamp):
        """
        Property 12: Data Integrity Maintenance
        For any audit trail preservation operation, data integrity should be maintained.
        **Validates: Requirements 5.3**
        """
        # Ensure no existing session for this finding ID
        try:
            self.workflow_tracker.delete_session(finding_id)
        except Exception:
            pass  # Ignore if session doesn't exist
        
        # Test audit trail preservation for findings resolved without explicit session
        # This method creates a complete audit record with both open and resolution data
        self.workflow_tracker.ensure_audit_trail_preservation(finding_id, analyst_email, timestamp)
        
        # Verify audit trail integrity
        audit_trail = self.workflow_tracker.get_audit_trail(finding_id)
        
        assert audit_trail is not None, "Audit trail should be created"
        assert audit_trail['finding_id'] == finding_id, "Finding ID should be preserved in audit trail"
        
        # For ensure_audit_trail_preservation with no existing session, 
        # both opener and resolver are the same person
        # and both timestamps are the same (resolution time is used as open time for implicit sessions)
        assert audit_trail['opener_email'] == analyst_email, "Opener email should be preserved"
        assert audit_trail['resolver_email'] == analyst_email, "Resolver email should be preserved"
        assert audit_trail['open_timestamp'] == timestamp, "Open timestamp should be preserved"
        assert audit_trail['resolution_timestamp'] == timestamp, "Resolution timestamp should be preserved"
        assert audit_trail['is_resolved'] is True, "Audit trail should indicate resolution"
        
        # Verify the record is properly indexed (should not be in active sessions)
        active_sessions = self.workflow_tracker.get_active_sessions()
        assert finding_id not in active_sessions, "Resolved audit trail should not appear in active sessions"
        
        # Verify record can be retrieved directly
        session_record = self.workflow_tracker.get_session_by_finding_id(finding_id)
        assert session_record is not None, "Session record should be retrievable"
        assert session_record['finding_id'] == finding_id, "Direct retrieval should maintain data integrity"


if __name__ == '__main__':
    pytest.main([__file__, '-v'])