#!/usr/bin/env python3
"""
Property-based tests for ARN parsing in WorkflowTracker.
Feature: security-findings-workflow, Property 3: Finding ID Extraction
Validates: Requirements 1.3
"""

import pytest
from hypothesis import given, strategies as st, settings, assume, HealthCheck
from workflow_tracker import WorkflowTracker
import re


class TestARNParsing:
    """Test ARN parsing properties for WorkflowTracker."""

    def setup_method(self):
        """Set up test fixtures."""
        self.tracker = WorkflowTracker()

    @given(
        region=st.sampled_from(['us-east-1', 'us-west-2', 'eu-west-1', 'ap-southeast-1']),
        account_id=st.text(min_size=12, max_size=12, alphabet='0123456789'),
        control_id=st.text(min_size=3, max_size=20, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-'),
        finding_id=st.text(min_size=10, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_')
    )
    @settings(max_examples=100, suppress_health_check=[HealthCheck.filter_too_much])
    def test_security_control_arn_parsing(self, region, account_id, control_id, finding_id):
        """
        **Feature: security-findings-workflow, Property 3: Finding ID Extraction**
        For any valid Security Hub security-control ARN, the finding ID should be correctly extracted.
        """
        # Ensure finding_id has at least one dash for realistic format
        if '-' not in finding_id:
            finding_id = finding_id[:5] + '-' + finding_id[5:]
        
        # Construct security-control ARN format
        arn = f"arn:aws:securityhub:{region}:{account_id}:security-control/{control_id}/finding/{finding_id}"
        
        # Extract finding ID
        extracted_id = self.tracker.extract_finding_id(arn)
        
        # Property: Extracted ID should match the original finding ID
        assert extracted_id == finding_id
        
        # Property: Extracted ID should be non-empty string
        assert isinstance(extracted_id, str)
        assert len(extracted_id) > 0

    @given(
        region=st.sampled_from(['us-east-1', 'us-west-2', 'eu-west-1']),
        account_id=st.text(min_size=12, max_size=12, alphabet='0123456789'),
        product_name=st.sampled_from(['aws/guardduty', 'aws/inspector', 'aws/config', 'aws/macie']),
        finding_id=st.text(min_size=15, max_size=60, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_')
    )
    @settings(max_examples=100)
    def test_subscription_arn_parsing(self, region, account_id, product_name, finding_id):
        """
        **Feature: security-findings-workflow, Property 3: Finding ID Extraction**
        For any valid Security Hub subscription ARN, the finding ID should be correctly extracted.
        """
        # Construct subscription ARN format
        arn = f"arn:aws:securityhub:{region}:{account_id}:subscription/{product_name}/{finding_id}"
        
        # Extract finding ID
        extracted_id = self.tracker.extract_finding_id(arn)
        
        # Property: Extracted ID should match the original finding ID
        assert extracted_id == finding_id
        
        # Property: Extracted ID should be non-empty string
        assert isinstance(extracted_id, str)
        assert len(extracted_id) > 0

    @given(
        uuid_part1=st.text(min_size=8, max_size=8, alphabet='0123456789abcdef'),
        uuid_part2=st.text(min_size=4, max_size=4, alphabet='0123456789abcdef'),
        uuid_part3=st.text(min_size=4, max_size=4, alphabet='0123456789abcdef'),
        uuid_part4=st.text(min_size=4, max_size=4, alphabet='0123456789abcdef'),
        uuid_part5=st.text(min_size=12, max_size=20, alphabet='0123456789abcdef')
    )
    @settings(max_examples=100)
    def test_uuid_pattern_extraction(self, uuid_part1, uuid_part2, uuid_part3, uuid_part4, uuid_part5):
        """
        **Feature: security-findings-workflow, Property 3: Finding ID Extraction**
        For any ARN containing a UUID-like pattern, the UUID should be correctly extracted as finding ID.
        """
        # Construct UUID-like finding ID
        uuid_finding_id = f"{uuid_part1}-{uuid_part2}-{uuid_part3}-{uuid_part4}-{uuid_part5}"
        
        # Construct ARN with UUID pattern
        arn = f"arn:aws:securityhub:us-east-1:123456789012:some/path/to/{uuid_finding_id}/extra"
        
        # Extract finding ID
        extracted_id = self.tracker.extract_finding_id(arn)
        
        # Property: Extracted ID should match the UUID pattern
        assert extracted_id == uuid_finding_id
        
        # Property: Extracted ID should follow UUID format
        uuid_pattern = r'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12,20}$'
        assert re.match(uuid_pattern, extracted_id, re.IGNORECASE)

    @given(
        finding_id=st.text(min_size=15, max_size=50, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_')
    )
    @settings(max_examples=100)
    def test_direct_finding_id_passthrough(self, finding_id):
        """
        **Feature: security-findings-workflow, Property 3: Finding ID Extraction**
        For any string that is already a finding ID (not an ARN), it should be returned as-is.
        """
        # Ensure it doesn't start with 'arn:' and has reasonable characteristics
        assume(not finding_id.startswith('arn:'))
        
        # Ensure it has dashes, underscores, or is long enough to be accepted
        assume('-' in finding_id or '_' in finding_id or len(finding_id) > 15)
        
        # Extract finding ID (should pass through unchanged)
        extracted_id = self.tracker.extract_finding_id(finding_id)
        
        # Property: Extracted ID should match the input exactly
        assert extracted_id == finding_id
        
        # Property: Should handle non-ARN strings correctly
        assert isinstance(extracted_id, str)
        assert len(extracted_id) > 0

    @given(
        invalid_arn=st.one_of(
            st.just(''),
            st.just('not-an-arn'),
            st.just('arn:aws:securityhub:'),
            st.just('arn:aws:securityhub:us-east-1:123456789012:'),
            st.just('arn:aws:securityhub:us-east-1:123456789012:invalid/format'),
            st.text(min_size=1, max_size=10, alphabet='0123456789').filter(lambda x: len(x) <= 10)
        )
    )
    @settings(max_examples=100)
    def test_invalid_arn_handling(self, invalid_arn):
        """
        **Feature: security-findings-workflow, Property 3: Finding ID Extraction**
        For any invalid ARN format, appropriate errors should be raised.
        """
        # Property: Invalid ARNs should raise ValueError
        with pytest.raises(ValueError):
            self.tracker.extract_finding_id(invalid_arn)

    def test_real_world_arn_examples(self):
        """
        **Feature: security-findings-workflow, Property 3: Finding ID Extraction**
        Real-world ARN examples should be parsed correctly.
        """
        # Test cases based on actual Security Hub ARN formats
        test_cases = [
            {
                'arn': 'arn:aws:securityhub:us-east-1:641484007123:security-control/S3.13/finding/f64d5ee8-6f7a-48e8-9b59-12a750361def',
                'expected': 'f64d5ee8-6f7a-48e8-9b59-12a750361def'
            },
            {
                'arn': 'arn:aws:securityhub:us-west-2:123456789012:subscription/aws/guardduty/12345678-abcd-1234-efgh-123456789012',
                'expected': '12345678-abcd-1234-efgh-123456789012'
            },
            {
                'arn': 'arn:aws:securityhub:eu-west-1:987654321098:security-control/EC2.1/finding/a1b2c3d4-e5f6-7890-abcd-ef1234567890abc',
                'expected': 'a1b2c3d4-e5f6-7890-abcd-ef1234567890abc'
            }
        ]
        
        for test_case in test_cases:
            extracted_id = self.tracker.extract_finding_id(test_case['arn'])
            
            # Property: Should extract the expected finding ID
            assert extracted_id == test_case['expected']
            
            # Property: Extracted ID should be valid format
            assert isinstance(extracted_id, str)
            assert len(extracted_id) > 10
            assert '-' in extracted_id

    @given(
        arn_prefix=st.just('arn:aws:securityhub:us-east-1:123456789012:'),
        path_segments=st.lists(
            st.text(min_size=3, max_size=15, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-'),
            min_size=2,
            max_size=5
        ),
        finding_id=st.text(min_size=20, max_size=40, alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_')
    )
    @settings(max_examples=100, suppress_health_check=[HealthCheck.filter_too_much])
    def test_complex_arn_path_parsing(self, arn_prefix, path_segments, finding_id):
        """
        **Feature: security-findings-workflow, Property 3: Finding ID Extraction**
        For any complex ARN path structure, the finding ID should be extracted from the last segment.
        """
        # Ensure finding_id has at least one dash for realistic format
        if '-' not in finding_id:
            finding_id = finding_id[:10] + '-' + finding_id[10:]
        
        # Construct complex ARN with multiple path segments
        path = '/'.join(path_segments)
        arn = f"{arn_prefix}{path}/{finding_id}"
        
        # Extract finding ID
        extracted_id = self.tracker.extract_finding_id(arn)
        
        # Property: Should extract the finding ID from the last segment
        assert extracted_id == finding_id
        
        # Property: Should handle complex paths correctly
        assert isinstance(extracted_id, str)
        assert len(extracted_id) > 0

    def test_edge_case_handling(self):
        """
        **Feature: security-findings-workflow, Property 3: Finding ID Extraction**
        Edge cases should be handled appropriately.
        """
        # Test None input
        with pytest.raises(ValueError):
            self.tracker.extract_finding_id(None)
        
        # Test non-string input
        with pytest.raises(ValueError):
            self.tracker.extract_finding_id(123)
        
        # Test empty string
        with pytest.raises(ValueError):
            self.tracker.extract_finding_id('')
        
        # Test whitespace-only string
        with pytest.raises(ValueError):
            self.tracker.extract_finding_id('   ')


if __name__ == "__main__":
    pytest.main([__file__, "-v"])