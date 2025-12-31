"""
Property-based tests for audit trail preservation.
Tests Property 9: Audit Trail Preservation
**Validates: Requirements 3.4**
"""

import pytest
import json
import os
from hypothesis import given, strategies as st, settings
from workflow_tracker import WorkflowTracker
import boto3
from moto import mock_aws
from datetime import datetime, timezone


class TestAuditTrailPreservation:
    """Test audit trail preservation properties."""
    
    def _setup_dynamodb_table(self):
        """Set up test DynamoDB table."""
        # Create test table
        self.table_name = 'test_workflow_tracker'
        dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
        
        # Delete table if it exists
        try:
            existing_table = dynamodb.Table(self.table_name)
            existing_table.delete()
            existing_table.wait_until_not_exists()
        except Exception:
            # Table doesn't exist, which is fine
            pass
        
        # Create fresh table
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
        
        return table

    @mock_aws
    @given(
        finding_id=st.text(min_size=15, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),
        opener_email_base=st.text(min_size=8, max_size=20, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'),
        resolver_email_base=st.text(min_size=8, max_size=20, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'),
        open_timestamp=st.text(min_size=15, max_size=25, alphabet='0123456789T:Z-+.'),
        resolution_timestamp=st.text(min_size=15, max_size=25, alphabet='0123456789T:Z-+.')
    )
    @settings(max_examples=50, deadline=None)
    def test_audit_trail_preservation_for_resolved_findings(self, finding_id, opener_email_base, resolver_email_base, open_timestamp, resolution_timestamp):
        """
        **Feature: security-findings-workflow, Property 9: Audit Trail Preservation**
        For any resolved finding, the complete audit trail should be preserved in the Workflow_Tracker table.
        """
        self._setup_dynamodb_table()
        
        # Create valid email formats
        opener_email = opener_email_base + '@company.com'
        resolver_email = resolver_email_base + '@company.com'
        
        # Initialize tracker
        tracker = WorkflowTracker(table_name=self.table_name)
        
        # Create initial session
        tracker.create_session(finding_id, opener_email, open_timestamp)
        
        # Resolve the session
        tracker.update_session_resolution(finding_id, resolver_email, resolution_timestamp)
        
        # Property: Complete audit trail should be preserved
        audit_trail = tracker.get_audit_trail(finding_id)
        
        # Property: Audit trail should exist for resolved finding
        assert audit_trail is not None, "Audit trail should exist for resolved finding"
        
        # Property: All required audit trail fields should be present
        required_fields = ['finding_id', 'opener_email', 'open_timestamp', 'resolver_email', 'resolution_timestamp']
        for field in required_fields:
            assert field in audit_trail, f"Required audit trail field '{field}' should be present"
            assert audit_trail[field] is not None, f"Required audit trail field '{field}' should not be None"
        
        # Property: Audit trail should contain original session data
        assert audit_trail['finding_id'] == finding_id, "Audit trail should preserve finding ID"
        assert audit_trail['opener_email'] == opener_email, "Audit trail should preserve opener email"
        assert audit_trail['open_timestamp'] == open_timestamp, "Audit trail should preserve open timestamp"
        
        # Property: Audit trail should contain resolution data
        assert audit_trail['resolver_email'] == resolver_email, "Audit trail should preserve resolver email"
        assert audit_trail['resolution_timestamp'] == resolution_timestamp, "Audit trail should preserve resolution timestamp"
        
        # Property: Resolved finding should be marked as resolved
        assert audit_trail['is_resolved'] == True, "Resolved finding should be marked as resolved in audit trail"

    @mock_aws
    @given(
        finding_id=st.text(min_size=15, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),
        resolver_email_base=st.text(min_size=8, max_size=20, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'),
        resolution_timestamp=st.text(min_size=15, max_size=25, alphabet='0123456789T:Z-+.')
    )
    @settings(max_examples=50, deadline=None)
    def test_audit_trail_preservation_without_explicit_session(self, finding_id, resolver_email_base, resolution_timestamp):
        """
        **Feature: security-findings-workflow, Property 9: Audit Trail Preservation**
        For any resolved finding without explicit session tracking, audit trail should still be preserved.
        """
        self._setup_dynamodb_table()
        
        # Create valid email format
        resolver_email = resolver_email_base + '@company.com'
        
        # Initialize tracker
        tracker = WorkflowTracker(table_name=self.table_name)
        
        # Ensure audit trail preservation for finding resolved without explicit session
        tracker.ensure_audit_trail_preservation(finding_id, resolver_email, resolution_timestamp)
        
        # Property: Audit trail should be created even without explicit session
        audit_trail = tracker.get_audit_trail(finding_id)
        
        # Property: Audit trail should exist
        assert audit_trail is not None, "Audit trail should be created for finding resolved without explicit session"
        
        # Property: All required fields should be present
        required_fields = ['finding_id', 'opener_email', 'open_timestamp', 'resolver_email', 'resolution_timestamp']
        for field in required_fields:
            assert field in audit_trail, f"Required audit trail field '{field}' should be present"
            assert audit_trail[field] is not None, f"Required audit trail field '{field}' should not be None"
        
        # Property: For findings without explicit session, opener should be same as resolver
        assert audit_trail['opener_email'] == resolver_email, f"For findings without explicit session, opener should be same as resolver. Expected: {resolver_email}, Got: {audit_trail['opener_email']}"
        assert audit_trail['open_timestamp'] == resolution_timestamp, f"For findings without explicit session, open time should be same as resolution time. Expected: {resolution_timestamp}, Got: {audit_trail['open_timestamp']}"
        
        # Property: Resolution data should be preserved
        assert audit_trail['resolver_email'] == resolver_email, "Audit trail should preserve resolver email"
        assert audit_trail['resolution_timestamp'] == resolution_timestamp, "Audit trail should preserve resolution timestamp"
        
        # Property: Finding should be marked as resolved
        assert audit_trail['is_resolved'] == True, "Finding should be marked as resolved in audit trail"

    @mock_aws
    @given(
        finding_id=st.text(min_size=15, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'),
        opener_email_base=st.text(min_size=8, max_size=20, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'),
        open_timestamp=st.text(min_size=15, max_size=25, alphabet='0123456789T:Z-+.')
    )
    @settings(max_examples=50, deadline=None)
    def test_audit_trail_preservation_for_active_sessions(self, finding_id, opener_email_base, open_timestamp):
        """
        **Feature: security-findings-workflow, Property 9: Audit Trail Preservation**
        For any active session, audit trail should be preserved even before resolution.
        """
        self._setup_dynamodb_table()
        
        # Create valid email format
        opener_email = opener_email_base + '@company.com'
        
        # Initialize tracker
        tracker = WorkflowTracker(table_name=self.table_name)
        
        # Create session (not yet resolved)
        tracker.create_session(finding_id, opener_email, open_timestamp)
        
        # Property: Audit trail should exist for active session
        audit_trail = tracker.get_audit_trail(finding_id)
        
        # Property: Audit trail should exist
        assert audit_trail is not None, "Audit trail should exist for active session"
        
        # Property: Session data should be preserved
        assert audit_trail['finding_id'] == finding_id, "Audit trail should preserve finding ID"
        assert audit_trail['opener_email'] == opener_email, "Audit trail should preserve opener email"
        assert audit_trail['open_timestamp'] == open_timestamp, "Audit trail should preserve open timestamp"
        
        # Property: Active session should not be marked as resolved
        assert audit_trail['is_resolved'] == False, "Active session should not be marked as resolved"
        
        # Property: Resolution fields should be empty for active sessions
        assert audit_trail['resolver_email'] == '', "Active session should have empty resolver email"
        assert audit_trail['resolution_timestamp'] == '', "Active session should have empty resolution timestamp"

    @mock_aws
    def test_audit_trail_data_retention_policy(self):
        """
        **Feature: security-findings-workflow, Property 9: Audit Trail Preservation**
        Audit trail records should have appropriate TTL for data retention.
        """
        self._setup_dynamodb_table()
        
        # Initialize tracker
        tracker = WorkflowTracker(table_name=self.table_name)
        
        # Test data
        finding_id = 'test-finding-123'
        opener_email = 'opener@company.com'
        resolver_email = 'resolver@company.com'
        open_timestamp = '2024-12-29T10:00:00Z'
        resolution_timestamp = '2024-12-29T11:00:00Z'
        
        # Create and resolve session
        tracker.create_session(finding_id, opener_email, open_timestamp)
        tracker.update_session_resolution(finding_id, resolver_email, resolution_timestamp)
        
        # Get the raw session record to check TTL
        session_record = tracker.get_session_by_finding_id(finding_id)
        
        # Property: TTL should be set for data retention
        assert 'ttl' in session_record, "Audit trail record should have TTL for data retention"
        
        # Property: TTL should be a positive number (future timestamp)
        ttl_value = session_record['ttl']
        current_timestamp = int(datetime.now(timezone.utc).timestamp())
        
        # Convert to int if it's a Decimal (DynamoDB returns Decimals)
        if hasattr(ttl_value, '__int__'):
            ttl_value = int(ttl_value)
        
        assert isinstance(ttl_value, (int, float)), "TTL should be numeric"
        assert ttl_value > current_timestamp, "TTL should be in the future for data retention"
        
        # Property: TTL should be reasonable (not too far in future, not too soon)
        # 30 days = 30 * 24 * 60 * 60 = 2,592,000 seconds
        expected_ttl_range = (25 * 24 * 60 * 60, 35 * 24 * 60 * 60)  # 25-35 days
        ttl_diff = ttl_value - current_timestamp
        
        assert expected_ttl_range[0] <= ttl_diff <= expected_ttl_range[1], \
            f"TTL should be approximately 30 days from now, got {ttl_diff} seconds"