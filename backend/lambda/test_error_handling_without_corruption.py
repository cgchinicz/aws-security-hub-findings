"""
Property-based tests for error handling without corruption functionality.
**Feature: security-findings-workflow, Property 13: Error Handling Without Corruption**
**Validates: Requirements 5.4**
"""

import pytest
from hypothesis import given, strategies as st, assume, settings
from unittest.mock import Mock, MagicMock, patch
from security_hub_processor import SecurityHubProcessor
from workflow_tracker import WorkflowTracker
from botocore.exceptions import ClientError
import json


# Test data generators
@st.composite
def generate_findings_response(draw):
    """Generate a valid findings response dictionary."""
    findings_count = draw(st.integers(min_value=1, max_value=5))
    findings = []
    
    for i in range(findings_count):
        finding = {
            'Id': f'finding-{i}-{draw(st.integers(min_value=1000, max_value=9999))}',
            'Title': draw(st.text(min_size=1, max_size=100)),
            'Severity': {
                'Label': draw(st.sampled_from(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])),
                'Normalized': draw(st.integers(min_value=0, max_value=100))
            },
            'WorkflowStatus': draw(st.sampled_from(['NEW', 'NOTIFIED', 'SUPPRESSED', 'RESOLVED'])),
            'RecordState': draw(st.sampled_from(['ACTIVE', 'ARCHIVED'])),
            'Region': draw(st.text(min_size=1, max_size=20)),
            'AccountId': draw(st.text(min_size=12, max_size=12, alphabet=st.characters(min_codepoint=48, max_codepoint=57))),
            'Product': draw(st.text(min_size=1, max_size=50)),
            'Resource': draw(st.text(min_size=1, max_size=100)),
            'ComplianceStatus': draw(st.sampled_from(['PASSED', 'FAILED', 'WARNING', 'NOT_AVAILABLE'])),
            'UpdatedAt': '2024-12-29T10:30:00Z',
            'CreatedAt': '2024-12-29T09:00:00Z',
            'Description': draw(st.text(min_size=0, max_size=500))
        }
        findings.append(finding)
    
    return {
        'findings': findings,
        'count': len(findings),
        'totalCount': len(findings),
        'hasMore': draw(st.booleans()),
        'timestamp': '2024-12-29T10:30:00Z',
        'requestId': draw(st.text(min_size=10, max_size=50))
    }


class TestErrorHandlingWithoutCorruption:
    """Property-based tests for error handling without corruption."""
    
    @given(generate_findings_response())
    @settings(deadline=None, max_examples=100)
    def test_error_handling_without_corruption_property(self, findings_response):
        """
        Property 13: Error Handling Without Corruption
        For any system failure scenario, the backend should handle errors gracefully 
        without corrupting existing data.
        **Validates: Requirements 5.4**
        """
        processor = SecurityHubProcessor()
        mock_workflow_tracker = Mock(spec=WorkflowTracker)
        
        # Test scenario 1: DynamoDB connection failure
        mock_workflow_tracker.get_active_sessions.side_effect = ClientError(
            error_response={
                'Error': {
                    'Code': 'ResourceNotFoundException',
                    'Message': 'Requested resource not found'
                }
            },
            operation_name='Scan'
        )
        
        # Execute enrichment with DynamoDB failure
        result = processor.enrich_findings_with_sessions(findings_response, mock_workflow_tracker)
        
        # Property: Original data should be preserved without corruption
        assert result == findings_response  # Should return original response unchanged
        assert 'findings' in result
        assert len(result['findings']) == len(findings_response['findings'])
        
        # Verify all original fields are preserved
        for i, finding in enumerate(result['findings']):
            original_finding = findings_response['findings'][i]
            for key, value in original_finding.items():
                assert finding[key] == value
        
        # Test scenario 2: Workflow tracker method failure
        mock_workflow_tracker.get_active_sessions.side_effect = Exception("Network timeout")
        
        result2 = processor.enrich_findings_with_sessions(findings_response, mock_workflow_tracker)
        
        # Property: Should still return original data without corruption
        assert result2 == findings_response
        
        # Test scenario 3: Individual finding ID extraction failure
        mock_workflow_tracker.get_active_sessions.side_effect = None
        mock_workflow_tracker.get_active_sessions.return_value = {
            'some-finding-id': {
                'analystEmail': 'analyst@company.com',
                'openedAt': '2024-12-29T10:30:00Z'
            }
        }
        
        # Mock extract_finding_id to fail for some findings
        def mock_extract_finding_id(finding_id):
            # Fail for findings with even indices
            if hash(finding_id) % 2 == 0:
                raise ValueError("Invalid ARN format")
            return finding_id
        
        mock_workflow_tracker.extract_finding_id.side_effect = mock_extract_finding_id
        
        result3 = processor.enrich_findings_with_sessions(findings_response, mock_workflow_tracker)
        
        # Property: Original data should be preserved, failed findings should have activeSession = None
        assert 'findings' in result3
        assert len(result3['findings']) == len(findings_response['findings'])
        
        for i, finding in enumerate(result3['findings']):
            original_finding = findings_response['findings'][i]
            
            # All original fields should be preserved
            for key, value in original_finding.items():
                assert finding[key] == value
            
            # activeSession should be added (either with data or None)
            assert 'activeSession' in finding
            
            # For findings that failed extraction, activeSession should be None
            if hash(finding['Id']) % 2 == 0:
                assert finding['activeSession'] is None
    
    def test_lambda_function_error_handling_graceful_degradation(self):
        """
        Test that the Lambda function handles workflow tracker failures gracefully.
        """
        from lambda_function import lambda_handler
        
        # Mock event for GET /findings
        event = {
            'httpMethod': 'GET',
            'path': '/findings',
            'queryStringParameters': {}
        }
        
        context = Mock()
        
        # Mock SecurityHubProcessor to return valid findings
        mock_findings_response = {
            'findings': [
                {
                    'Id': 'test-finding-1',
                    'Title': 'Test Finding 1',
                    'Severity': {'Label': 'HIGH', 'Normalized': 70},
                    'WorkflowStatus': 'NEW'
                }
            ],
            'count': 1,
            'totalCount': 1,
            'hasMore': False,
            'timestamp': '2024-12-29T10:30:00Z',
            'requestId': 'test-request-123'
        }
        
        with patch('lambda_function.SecurityHubProcessor') as mock_processor_class:
            with patch('lambda_function.WorkflowTracker') as mock_tracker_class:
                # Setup mocks
                mock_processor = Mock()
                mock_processor.get_findings.return_value = mock_findings_response
                
                # Mock enrichment to fail
                mock_processor.enrich_findings_with_sessions.side_effect = Exception("DynamoDB connection failed")
                
                mock_processor_class.return_value = mock_processor
                
                mock_tracker = Mock()
                mock_tracker_class.return_value = mock_tracker
                
                # Execute lambda handler
                response = lambda_handler(event, context)
                
                # Should return 200 with original findings data (graceful degradation)
                assert response['statusCode'] == 200
                
                response_body = json.loads(response['body'])
                assert 'findings' in response_body
                assert len(response_body['findings']) == 1
                assert response_body['findings'][0]['Id'] == 'test-finding-1'
    
    def test_workflow_tracker_individual_method_failures(self):
        """
        Test that individual WorkflowTracker method failures don't corrupt the system.
        """
        processor = SecurityHubProcessor()
        
        # Create a findings response
        findings_response = {
            'findings': [
                {'Id': 'finding-1', 'Title': 'Finding 1'},
                {'Id': 'finding-2', 'Title': 'Finding 2'}
            ],
            'count': 2,
            'totalCount': 2,
            'hasMore': False,
            'timestamp': '2024-12-29T10:30:00Z',
            'requestId': 'test-request'
        }
        
        # Test get_active_sessions failure
        mock_workflow_tracker = Mock(spec=WorkflowTracker)
        mock_workflow_tracker.get_active_sessions.side_effect = ClientError(
            error_response={
                'Error': {
                    'Code': 'ThrottlingException',
                    'Message': 'Rate exceeded'
                }
            },
            operation_name='Scan'
        )
        
        result = processor.enrich_findings_with_sessions(findings_response, mock_workflow_tracker)
        
        # Should return original data unchanged
        assert result == findings_response
        
        # Test extract_finding_id failure for all findings
        mock_workflow_tracker.get_active_sessions.side_effect = None
        mock_workflow_tracker.get_active_sessions.return_value = {}
        mock_workflow_tracker.extract_finding_id.side_effect = ValueError("Invalid ARN")
        
        result2 = processor.enrich_findings_with_sessions(findings_response, mock_workflow_tracker)
        
        # Should preserve original data and add activeSession = None
        assert len(result2['findings']) == 2
        for finding in result2['findings']:
            assert 'activeSession' in finding
            assert finding['activeSession'] is None
            # Original fields should be preserved
            assert 'Id' in finding
            assert 'Title' in finding
    
    @given(st.text(min_size=1, max_size=100))
    @settings(deadline=None, max_examples=50)
    def test_extract_finding_id_error_handling(self, invalid_arn):
        """
        Test that extract_finding_id handles invalid ARNs gracefully.
        """
        workflow_tracker = WorkflowTracker()
        
        # Test with various invalid ARN formats
        try:
            result = workflow_tracker.extract_finding_id(invalid_arn)
            # If it succeeds, result should be a string
            assert isinstance(result, str)
            assert len(result) > 0
        except ValueError as e:
            # If it fails, it should raise ValueError with descriptive message
            assert "Invalid ARN format" in str(e) or "Could not extract finding ID" in str(e)
        except Exception as e:
            # Should not raise other types of exceptions
            pytest.fail(f"Unexpected exception type: {type(e).__name__}: {str(e)}")


if __name__ == '__main__':
    pytest.main([__file__, '-v'])