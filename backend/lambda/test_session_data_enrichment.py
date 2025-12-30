"""
Property-based tests for session data enrichment functionality.
**Feature: security-findings-workflow, Property 5: Session Data Enrichment**
**Validates: Requirements 2.1**
"""

import pytest
from hypothesis import given, strategies as st, assume, settings
from unittest.mock import Mock, MagicMock
from security_hub_processor import SecurityHubProcessor
from workflow_tracker import WorkflowTracker


# Test data generators
@st.composite
def generate_finding(draw):
    """Generate a valid finding dictionary."""
    finding_id = draw(st.text(min_size=10, max_size=100, alphabet=st.characters(min_codepoint=32, max_codepoint=126)))
    assume(finding_id.strip())  # Ensure non-empty after stripping
    
    return {
        'Id': finding_id,
        'Title': draw(st.text(min_size=1, max_size=200)),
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


@st.composite
def generate_findings_response(draw):
    """Generate a valid findings response dictionary."""
    findings_count = draw(st.integers(min_value=0, max_value=10))
    findings = draw(st.lists(generate_finding(), min_size=findings_count, max_size=findings_count))
    
    return {
        'findings': findings,
        'count': len(findings),
        'totalCount': len(findings),
        'hasMore': draw(st.booleans()),
        'timestamp': '2024-12-29T10:30:00Z',
        'requestId': draw(st.text(min_size=10, max_size=50))
    }


@st.composite
def generate_active_sessions(draw, finding_ids):
    """Generate active sessions dictionary for given finding IDs."""
    sessions = {}
    
    # Randomly select some finding IDs to have active sessions
    for finding_id in finding_ids:
        if draw(st.booleans()):  # Randomly decide if this finding has an active session
            sessions[finding_id] = {
                'analystEmail': draw(st.emails()),
                'openedAt': '2024-12-29T10:30:00Z'
            }
    
    return sessions


class TestSessionDataEnrichment:
    """Property-based tests for session data enrichment."""
    
    @given(generate_findings_response())
    @settings(deadline=None, max_examples=100)
    def test_session_data_enrichment_property(self, findings_response):
        """
        Property 5: Session Data Enrichment
        For any findings request processed by the backend, active session information 
        should be included with each finding that has an active session.
        **Validates: Requirements 2.1**
        """
        # Setup
        processor = SecurityHubProcessor()
        mock_workflow_tracker = Mock(spec=WorkflowTracker)
        
        # Extract finding IDs from the response
        finding_ids = []
        for finding in findings_response.get('findings', []):
            finding_id = finding.get('Id', '')
            if finding_id:
                finding_ids.append(finding_id)
        
        # Generate active sessions for some of the findings
        active_sessions = {}
        for finding_id in finding_ids:
            # Use a deterministic approach based on finding_id hash to ensure consistency
            if hash(finding_id) % 3 == 0:  # Roughly 1/3 of findings will have active sessions
                active_sessions[finding_id] = {
                    'analystEmail': f'analyst{hash(finding_id) % 100}@company.com',
                    'openedAt': '2024-12-29T10:30:00Z'
                }
        
        # Mock the workflow tracker methods
        mock_workflow_tracker.get_active_sessions.return_value = active_sessions
        mock_workflow_tracker.extract_finding_id.side_effect = lambda x: x  # Return as-is for simplicity
        
        # Execute the enrichment
        enriched_response = processor.enrich_findings_with_sessions(findings_response, mock_workflow_tracker)
        
        # Verify the property: active session information should be included with each finding
        assert 'findings' in enriched_response
        
        for finding in enriched_response['findings']:
            finding_id = finding.get('Id', '')
            
            if finding_id in active_sessions:
                # Finding should have active session data
                assert 'activeSession' in finding
                assert finding['activeSession'] is not None
                assert 'analystEmail' in finding['activeSession']
                assert 'openedAt' in finding['activeSession']
                assert finding['activeSession']['analystEmail'] == active_sessions[finding_id]['analystEmail']
                assert finding['activeSession']['openedAt'] == active_sessions[finding_id]['openedAt']
            else:
                # Finding should have activeSession set to None
                assert 'activeSession' in finding
                assert finding['activeSession'] is None
        
        # Verify that the original response structure is preserved
        assert enriched_response['count'] == findings_response['count']
        assert enriched_response['totalCount'] == findings_response['totalCount']
        assert enriched_response['hasMore'] == findings_response['hasMore']
        assert enriched_response['timestamp'] == findings_response['timestamp']
        assert enriched_response['requestId'] == findings_response['requestId']
    
    def test_session_data_enrichment_with_workflow_tracker_failure(self):
        """
        Test that enrichment gracefully handles workflow tracker failures.
        """
        processor = SecurityHubProcessor()
        mock_workflow_tracker = Mock(spec=WorkflowTracker)
        
        # Create a simple findings response
        findings_response = {
            'findings': [
                {'Id': 'test-finding-1', 'Title': 'Test Finding 1'},
                {'Id': 'test-finding-2', 'Title': 'Test Finding 2'}
            ],
            'count': 2,
            'totalCount': 2,
            'hasMore': False,
            'timestamp': '2024-12-29T10:30:00Z',
            'requestId': 'test-request-123'
        }
        
        # Mock workflow tracker to raise an exception
        mock_workflow_tracker.get_active_sessions.side_effect = Exception("DynamoDB connection failed")
        
        # Execute the enrichment
        enriched_response = processor.enrich_findings_with_sessions(findings_response, mock_workflow_tracker)
        
        # Should return the original response when enrichment fails
        assert enriched_response == findings_response
    
    def test_session_data_enrichment_with_extract_finding_id_failure(self):
        """
        Test that enrichment handles individual finding ID extraction failures gracefully.
        """
        processor = SecurityHubProcessor()
        mock_workflow_tracker = Mock(spec=WorkflowTracker)
        
        # Create a findings response
        findings_response = {
            'findings': [
                {'Id': 'valid-finding-1', 'Title': 'Valid Finding 1'},
                {'Id': 'invalid-finding-2', 'Title': 'Invalid Finding 2'}
            ],
            'count': 2,
            'totalCount': 2,
            'hasMore': False,
            'timestamp': '2024-12-29T10:30:00Z',
            'requestId': 'test-request-123'
        }
        
        # Mock active sessions
        active_sessions = {
            'valid-finding-1': {
                'analystEmail': 'analyst1@company.com',
                'openedAt': '2024-12-29T10:30:00Z'
            }
        }
        
        mock_workflow_tracker.get_active_sessions.return_value = active_sessions
        
        # Mock extract_finding_id to fail for the second finding
        def mock_extract_finding_id(finding_id):
            if finding_id == 'invalid-finding-2':
                raise ValueError("Invalid ARN format")
            return finding_id
        
        mock_workflow_tracker.extract_finding_id.side_effect = mock_extract_finding_id
        
        # Execute the enrichment
        enriched_response = processor.enrich_findings_with_sessions(findings_response, mock_workflow_tracker)
        
        # Verify that valid finding gets session data and invalid finding gets None
        assert len(enriched_response['findings']) == 2
        
        valid_finding = enriched_response['findings'][0]
        assert valid_finding['activeSession'] is not None
        assert valid_finding['activeSession']['analystEmail'] == 'analyst1@company.com'
        
        invalid_finding = enriched_response['findings'][1]
        assert invalid_finding['activeSession'] is None


if __name__ == '__main__':
    pytest.main([__file__, '-v'])