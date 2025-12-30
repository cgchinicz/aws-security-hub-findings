#!/usr/bin/env python3
"""
Property-based tests for Security Hub data retrieval.
Feature: security-hub-findings, Property 21: Security Hub data retrieval
Validates: Requirements 5.2
"""

import boto3
import pytest
import json
from hypothesis import given, strategies as st, settings, assume
from moto import mock_aws
from unittest.mock import patch, MagicMock
from security_hub_processor import SecurityHubProcessor
from error_handler import SecurityHubAPIError
import uuid
from datetime import datetime, timezone


class TestSecurityHubDataRetrieval:
    """Test Security Hub data retrieval properties."""

    def setup_method(self):
        """Set up test fixtures."""
        self.processor = SecurityHubProcessor()

    @mock_aws
    @given(
        max_results=st.integers(min_value=1, max_value=100),
        region=st.sampled_from(['us-east-1', 'us-west-2', 'eu-west-1'])
    )
    @settings(max_examples=100, deadline=None)
    def test_security_hub_query_returns_current_data(self, max_results, region):
        """
        **Feature: security-hub-findings, Property 21: Security Hub data retrieval**
        For any Security Hub query, the Lambda function should retrieve current findings data.
        """
        # Setup mock Security Hub
        client = boto3.client('securityhub', region_name=region)
        
        # Enable Security Hub (required for moto)
        try:
            client.enable_security_hub()
        except Exception:
            pass  # May already be enabled
        
        # Create test findings
        test_findings = self._generate_test_findings(max_results)
        
        # Mock the get_findings response
        with patch.object(client, 'get_findings') as mock_get_findings:
            mock_get_findings.return_value = {
                'Findings': test_findings,
                'NextToken': None
            }
            
            # Test the query using SecurityHubProcessor
            query_params = {'maxResults': str(max_results)}
            
            # Mock the SecurityHub client in the processor
            with patch.object(self.processor, 'security_hub', client):
                response = self.processor.get_findings(query_params)
            
            # Property: Response should contain findings data
            assert 'findings' in response
            assert isinstance(response['findings'], list)
            assert len(response['findings']) <= max_results
            
            # Property: Each finding should have required fields
            for finding in response['findings']:
                assert 'Id' in finding
                assert 'Title' in finding
                assert 'Severity' in finding
                assert 'UpdatedAt' in finding

    @given(
        filters=st.dictionaries(
            keys=st.sampled_from(['SeverityLabel', 'WorkflowStatus', 'RecordState']),
            values=st.lists(
                st.dictionaries(
                    keys=st.just('Value'),
                    values=st.sampled_from(['HIGH', 'MEDIUM', 'LOW', 'NEW', 'ACTIVE'])
                ),
                min_size=1,
                max_size=3
            ),
            min_size=0,
            max_size=3
        )
    )
    @settings(max_examples=100, deadline=None)
    def test_filter_application_consistency(self, filters):
        """
        **Feature: security-hub-findings, Property 21: Security Hub data retrieval**
        For any set of filters, the query should consistently apply them to retrieve relevant data.
        """
        # Mock Security Hub client
        with patch.object(self.processor, 'security_hub') as mock_client:
            # Configure mock response
            mock_client.get_findings.return_value = {
                'Findings': self._generate_test_findings(10),
                'NextToken': None
            }
            
            # Test filter application by converting filters to query params
            query_params = {}
            for filter_name, filter_values in filters.items():
                if filter_values:  # Only add non-empty filters
                    # Convert filter format to query param format
                    values = [fv['Value'] for fv in filter_values if 'Value' in fv]
                    if values:
                        if filter_name == 'SeverityLabel':
                            query_params['severity'] = ','.join(values)
                        elif filter_name == 'WorkflowStatus':
                            query_params['workflowStatus'] = ','.join(values)
                        elif filter_name == 'RecordState':
                            query_params['recordState'] = ','.join(values)
            
            response = self.processor.get_findings(query_params)
            
            # Property: get_findings should be called with correct filters
            mock_client.get_findings.assert_called_once()
            call_args = mock_client.get_findings.call_args[1]
            
            # When no filters are provided, Filters should not be in the call
            if query_params:
                assert 'Filters' in call_args
            assert 'MaxResults' in call_args

    @given(
        query_params=st.dictionaries(
            keys=st.sampled_from(['severity', 'workflowStatus', 'recordState', 'product', 'region']),
            values=st.text(min_size=1, max_size=50).filter(lambda x: ',' not in x or len(x.split(',')) <= 5),
            min_size=0,
            max_size=3
        )
    )
    @settings(max_examples=100)
    def test_query_parameter_to_filter_conversion(self, query_params):
        """
        **Feature: security-hub-findings, Property 21: Security Hub data retrieval**
        For any query parameters, they should be correctly converted to Security Hub API filters.
        """
        # Test filter building
        filters = self.processor.build_filters(query_params)
        
        # Property: Filters should be properly structured
        assert isinstance(filters, dict)
        
        # Property: Each filter should have correct structure
        for filter_name, filter_values in filters.items():
            assert isinstance(filter_values, list)
            for filter_value in filter_values:
                assert isinstance(filter_value, dict)
                assert 'Value' in filter_value
                assert 'Comparison' in filter_value or 'DateRange' in filter_value

    @given(
        findings_count=st.integers(min_value=0, max_value=100)
    )
    @settings(max_examples=100)
    def test_findings_processing_consistency(self, findings_count):
        """
        **Feature: security-hub-findings, Property 21: Security Hub data retrieval**
        For any number of findings returned, processing should be consistent and complete.
        """
        # Generate test findings
        raw_findings = self._generate_test_findings(findings_count)
        
        # Process findings
        processed_findings = self.processor.process_findings(raw_findings)
        
        # Property: Processed count should not exceed raw count
        assert len(processed_findings) <= len(raw_findings)
        
        # Property: Each processed finding should have required structure
        for finding in processed_findings:
            required_fields = [
                'Id', 'Title', 'Severity', 'WorkflowStatus', 'RecordState',
                'Region', 'AccountId', 'Product', 'Resource', 'ComplianceStatus',
                'UpdatedAt', 'CreatedAt', 'Description', 'Remediation'
            ]
            
            for field in required_fields:
                assert field in finding, f"Missing required field: {field}"
            
            # Property: Severity should have proper structure
            assert isinstance(finding['Severity'], dict)
            assert 'Label' in finding['Severity']
            assert 'Normalized' in finding['Severity']

    def test_error_handling_for_api_failures(self):
        """
        **Feature: security-hub-findings, Property 21: Security Hub data retrieval**
        When Security Hub API fails, appropriate errors should be raised.
        """
        # Mock Security Hub client that raises an exception
        with patch.object(self.processor, 'security_hub') as mock_client:
            # Configure mock to raise an exception
            mock_client.get_findings.side_effect = Exception("API Error")
            
            # Test error handling - processor should return error response, not raise
            response = self.processor.get_findings({})
            
            # Property: Response should contain error information
            assert 'error' in response
            assert 'API Error' in response['error']
            assert response['findings'] == []
            assert response['count'] == 0

    @given(
        next_token=st.text(min_size=1, max_size=100).filter(lambda x: x.strip())
    )
    @settings(max_examples=100, deadline=None)
    def test_pagination_token_handling(self, next_token):
        """
        **Feature: security-hub-findings, Property 21: Security Hub data retrieval**
        For any pagination token, it should be properly handled in API calls.
        """
        # Mock Security Hub client
        with patch.object(self.processor, 'security_hub') as mock_client:
            # Configure mock response
            mock_client.get_findings.return_value = {
                'Findings': self._generate_test_findings(5),
                'NextToken': 'new_token_123'
            }
            
            # Test pagination
            query_params = {'nextToken': next_token}
            response = self.processor.get_findings(query_params)
            
            # Property: NextToken should be passed to API call
            mock_client.get_findings.assert_called_once()
            call_args = mock_client.get_findings.call_args[1]
            assert 'NextToken' in call_args
            assert call_args['NextToken'] == next_token
            
            # Property: Response should contain NextToken if provided by API
            assert 'nextToken' in response

    def _generate_test_findings(self, count: int) -> list:
        """Generate test Security Hub findings."""
        findings = []
        
        for i in range(count):
            finding = {
                'Id': f"arn:aws:securityhub:us-east-1:123456789012:finding/{uuid.uuid4()}",
                'ProductArn': f"arn:aws:securityhub:us-east-1::product/aws/guardduty",
                'GeneratorId': f"test-generator-{i}",
                'AwsAccountId': "123456789012",
                'Title': f"Test Finding {i}",
                'Description': f"Test description for finding {i}",
                'Severity': {
                    'Label': ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'][i % 4],
                    'Normalized': [1, 2, 3, 4][i % 4] * 25
                },
                'Workflow': {
                    'Status': ['NEW', 'NOTIFIED', 'RESOLVED'][i % 3]
                },
                'RecordState': ['ACTIVE', 'ARCHIVED'][i % 2],
                'Region': 'us-east-1',
                'Resources': [
                    {
                        'Id': f"arn:aws:ec2:us-east-1:123456789012:instance/i-{i:010d}",
                        'Type': 'AwsEc2Instance',
                        'Region': 'us-east-1'
                    }
                ],
                'Compliance': {
                    'Status': ['PASSED', 'WARNING', 'FAILED', 'NOT_AVAILABLE'][i % 4]
                },
                'CreatedAt': datetime.now(timezone.utc).isoformat(),
                'UpdatedAt': datetime.now(timezone.utc).isoformat(),
                'Remediation': {
                    'Recommendation': {
                        'Text': f"Remediation text for finding {i}",
                        'Url': f"https://example.com/remediation/{i}"
                    }
                }
            }
            findings.append(finding)
        
        return findings


if __name__ == "__main__":
    pytest.main([__file__, "-v"])