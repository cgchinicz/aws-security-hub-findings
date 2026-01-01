"""
End-to-end integration tests for the complete security findings workflow.
Tests the complete workflow from session start to resolution with multiple concurrent users.
"""

import json
import pytest
import boto3
import time
from datetime import datetime, timezone
from moto import mock_aws
from unittest.mock import patch, MagicMock
from lambda_function import lambda_handler
from workflow_tracker import WorkflowTracker
from security_hub_processor import SecurityHubProcessor


@mock_aws
class TestEndToEndIntegration:
    """End-to-end integration tests for security findings workflow."""
    
    def setup_method(self, method):
        """Set up test environment before each test."""
        # Create mock DynamoDB table
        self.dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
        
        # Create workflow tracker table
        self.table = self.dynamodb.create_table(
            TableName='workflow_tracker',
            KeySchema=[
                {'AttributeName': 'finding_id', 'KeyType': 'HASH'}
            ],
            AttributeDefinitions=[
                {'AttributeName': 'finding_id', 'AttributeType': 'S'}
            ],
            BillingMode='PAY_PER_REQUEST'
        )
        
        # Initialize workflow tracker
        self.workflow_tracker = WorkflowTracker('workflow_tracker')
        
        # Mock Security Hub processor
        self.mock_processor = MagicMock(spec=SecurityHubProcessor)
        
        # Sample finding data
        self.sample_finding = {
            'Id': 'arn:aws:securityhub:us-east-1:123456789012:security-control/S3.13/finding/f64d5ee8-6f7a-48e8-9b59-12a750361def',
            'Title': 'S3 bucket encryption not enabled',
            'Severity': {'Label': 'HIGH'},
            'WorkflowState': 'NEW',
            'Compliance': {'Status': 'FAILED'}
        }
        
        self.sample_findings_response = {
            'findings': [self.sample_finding],
            'total': 1
        }
    
    def test_complete_workflow_single_user(self):
        """Test complete workflow from session start to resolution for a single user."""
        finding_id = 'f64d5ee8-6f7a-48e8-9b59-12a750361def'
        analyst_email = 'analyst1@company.com'
        timestamp = datetime.now(timezone.utc).isoformat()
        
        # Mock Security Hub processor methods
        self.mock_processor.get_findings.return_value = self.sample_findings_response
        self.mock_processor.enrich_findings_with_sessions.return_value = self.sample_findings_response
        self.mock_processor.update_workflow_status.return_value = {'success': True}
        
        with patch('lambda_function.SecurityHubProcessor', return_value=self.mock_processor):
            with patch.dict('os.environ', {'WORKFLOW_TRACKER_TABLE': 'workflow_tracker'}):
                
                # Step 1: Start session
                start_event = {
                    'httpMethod': 'POST',
                    'path': f'/findings/{finding_id}/session/start',
                    'body': json.dumps({
                        'analystEmail': analyst_email,
                        'timestamp': timestamp
                    })
                }
                
                start_response = lambda_handler(start_event, {})
                
                # Verify session start response
                assert start_response['statusCode'] == 201
                start_body = json.loads(start_response['body'])
                assert start_body['success'] is True
                assert start_body['findingId'] == finding_id
                
                # Step 2: Verify session is active in findings list
                findings_event = {
                    'httpMethod': 'GET',
                    'path': '/findings',
                    'queryStringParameters': {}
                }
                
                # Mock enriched findings with session data
                enriched_findings = {
                    'findings': [{
                        **self.sample_finding,
                        'activeSession': {
                            'analystEmail': analyst_email,
                            'openedAt': timestamp
                        }
                    }],
                    'total': 1
                }
                self.mock_processor.enrich_findings_with_sessions.return_value = enriched_findings
                
                findings_response = lambda_handler(findings_event, {})
                
                # Verify findings response includes session data
                assert findings_response['statusCode'] == 200
                findings_body = json.loads(findings_response['body'])
                assert 'activeSession' in findings_body['findings'][0]
                assert findings_body['findings'][0]['activeSession']['analystEmail'] == analyst_email
                
                # Step 3: End session with resolution
                resolution_timestamp = datetime.now(timezone.utc).isoformat()
                end_event = {
                    'httpMethod': 'POST',
                    'path': f'/findings/{finding_id}/session/end',
                    'body': json.dumps({
                        'resolverEmail': analyst_email,
                        'timestamp': resolution_timestamp,
                        'status': 'RESOLVED'
                    })
                }
                
                end_response = lambda_handler(end_event, {})
                
                # Verify session end response
                assert end_response['statusCode'] == 200
                end_body = json.loads(end_response['body'])
                assert end_body['success'] is True
                assert end_body['status'] == 'RESOLVED'
                
                # Step 4: Verify audit trail is preserved
                audit_trail = self.workflow_tracker.get_audit_trail(finding_id)
                assert audit_trail is not None
                assert audit_trail['opener_email'] == analyst_email
                assert audit_trail['resolver_email'] == analyst_email
                assert audit_trail['is_resolved'] is True
                
                # Step 5: Verify session is no longer active
                active_sessions = self.workflow_tracker.get_active_sessions()
                assert finding_id not in active_sessions
    
    def test_multiple_concurrent_users(self):
        """Test workflow with multiple concurrent users on different findings."""
        finding_ids = [
            'f64d5ee8-6f7a-48e8-9b59-12a750361def',
            'a12b3c4d-5e6f-7890-abcd-ef1234567890',
            'z98y7x6w-5v4u-3t2s-1r0q-ponmlkjihgfe'
        ]
        
        analysts = [
            'analyst1@company.com',
            'analyst2@company.com', 
            'analyst3@company.com'
        ]
        
        timestamp = datetime.now(timezone.utc).isoformat()
        
        # Mock multiple findings
        multiple_findings = {
            'findings': [
                {**self.sample_finding, 'Id': f'arn:aws:securityhub:us-east-1:123456789012:security-control/S3.13/finding/{fid}'}
                for fid in finding_ids
            ],
            'total': len(finding_ids)
        }
        
        self.mock_processor.get_findings.return_value = multiple_findings
        self.mock_processor.enrich_findings_with_sessions.return_value = multiple_findings
        self.mock_processor.update_workflow_status.return_value = {'success': True}
        
        with patch('lambda_function.SecurityHubProcessor', return_value=self.mock_processor):
            with patch.dict('os.environ', {'WORKFLOW_TRACKER_TABLE': 'workflow_tracker'}):
                
                # Step 1: Start sessions for all users concurrently
                for i, (finding_id, analyst) in enumerate(zip(finding_ids, analysts)):
                    start_event = {
                        'httpMethod': 'POST',
                        'path': f'/findings/{finding_id}/session/start',
                        'body': json.dumps({
                            'analystEmail': analyst,
                            'timestamp': timestamp
                        })
                    }
                    
                    response = lambda_handler(start_event, {})
                    assert response['statusCode'] == 201
                
                # Step 2: Verify all sessions are active
                active_sessions = self.workflow_tracker.get_active_sessions()
                assert len(active_sessions) == 3
                
                for finding_id, analyst in zip(finding_ids, analysts):
                    assert finding_id in active_sessions
                    assert active_sessions[finding_id]['analystEmail'] == analyst
                
                # Step 3: Resolve findings one by one
                resolution_timestamp = datetime.now(timezone.utc).isoformat()
                
                for i, (finding_id, analyst) in enumerate(zip(finding_ids, analysts)):
                    status = 'RESOLVED' if i % 2 == 0 else 'SUPPRESSED'
                    
                    end_event = {
                        'httpMethod': 'POST',
                        'path': f'/findings/{finding_id}/session/end',
                        'body': json.dumps({
                            'resolverEmail': analyst,
                            'timestamp': resolution_timestamp,
                            'status': status
                        })
                    }
                    
                    response = lambda_handler(end_event, {})
                    assert response['statusCode'] == 200
                
                # Step 4: Verify all sessions are resolved
                active_sessions = self.workflow_tracker.get_active_sessions()
                assert len(active_sessions) == 0
                
                # Step 5: Verify audit trails for all findings
                for finding_id, analyst in zip(finding_ids, analysts):
                    audit_trail = self.workflow_tracker.get_audit_trail(finding_id)
                    assert audit_trail is not None
                    assert audit_trail['opener_email'] == analyst
                    assert audit_trail['resolver_email'] == analyst
                    assert audit_trail['is_resolved'] is True
    
    def test_workflow_status_update_integration(self):
        """Test integration with existing workflow status update functionality."""
        finding_id = 'f64d5ee8-6f7a-48e8-9b59-12a750361def'
        analyst_email = 'analyst1@company.com'
        timestamp = datetime.now(timezone.utc).isoformat()
        
        self.mock_processor.update_workflow_status.return_value = {'success': True}
        
        with patch('lambda_function.SecurityHubProcessor', return_value=self.mock_processor):
            with patch.dict('os.environ', {'WORKFLOW_TRACKER_TABLE': 'workflow_tracker'}):
                
                # Step 1: Start session
                start_event = {
                    'httpMethod': 'POST',
                    'path': f'/findings/{finding_id}/session/start',
                    'body': json.dumps({
                        'analystEmail': analyst_email,
                        'timestamp': timestamp
                    })
                }
                
                start_response = lambda_handler(start_event, {})
                assert start_response['statusCode'] == 201
                
                # Step 2: Update workflow status (existing functionality)
                update_event = {
                    'httpMethod': 'PUT',
                    'path': '/findings',
                    'body': json.dumps({
                        'findingId': f'arn:aws:securityhub:us-east-1:123456789012:security-control/S3.13/finding/{finding_id}',
                        'workflowStatus': 'RESOLVED',
                        'resolverEmail': analyst_email
                    })
                }
                
                update_response = lambda_handler(update_event, {})
                assert update_response['statusCode'] == 200
                
                # Step 3: Verify audit trail is preserved even without explicit session end
                audit_trail = self.workflow_tracker.get_audit_trail(finding_id)
                assert audit_trail is not None
                assert audit_trail['opener_email'] == analyst_email
                assert audit_trail['resolver_email'] == analyst_email
                assert audit_trail['is_resolved'] is True
    
    def test_error_handling_and_graceful_degradation(self):
        """Test error handling and graceful degradation when DynamoDB fails."""
        finding_id = 'f64d5ee8-6f7a-48e8-9b59-12a750361def'
        
        # Mock findings response
        self.mock_processor.get_findings.return_value = self.sample_findings_response
        
        with patch('lambda_function.SecurityHubProcessor', return_value=self.mock_processor):
            with patch.dict('os.environ', {'WORKFLOW_TRACKER_TABLE': 'workflow_tracker'}):
                
                # Mock DynamoDB failure for enrichment
                with patch.object(self.mock_processor, 'enrich_findings_with_sessions', side_effect=Exception("DynamoDB error")):
                    
                    # Request findings - should gracefully degrade
                    findings_event = {
                        'httpMethod': 'GET',
                        'path': '/findings',
                        'queryStringParameters': {}
                    }
                    
                    response = lambda_handler(findings_event, {})
                    
                    # Should still return findings without session data
                    assert response['statusCode'] == 200
                    body = json.loads(response['body'])
                    assert 'findings' in body
                    assert len(body['findings']) > 0
                    # Should not have activeSession data due to error
                    assert 'activeSession' not in body['findings'][0]
    
    def test_existing_functionality_preservation(self):
        """Test that existing functionality remains intact."""
        # Mock existing functionality
        self.mock_processor.get_findings.return_value = self.sample_findings_response
        self.mock_processor.update_workflow_status.return_value = {'success': True}
        
        with patch('lambda_function.SecurityHubProcessor', return_value=self.mock_processor):
            with patch.dict('os.environ', {'WORKFLOW_TRACKER_TABLE': 'workflow_tracker'}):
                
                # Test existing GET /findings endpoint
                findings_event = {
                    'httpMethod': 'GET',
                    'path': '/findings',
                    'queryStringParameters': {'severity': 'HIGH'}
                }
                
                response = lambda_handler(findings_event, {})
                assert response['statusCode'] == 200
                
                # Verify processor was called with query parameters
                self.mock_processor.get_findings.assert_called_with({'severity': 'HIGH'})
                
                # Test existing PUT /findings endpoint
                update_event = {
                    'httpMethod': 'PUT',
                    'path': '/findings',
                    'body': json.dumps({
                        'findingId': 'test-finding-id',
                        'workflowStatus': 'RESOLVED'
                    })
                }
                
                response = lambda_handler(update_event, {})
                assert response['statusCode'] == 200
                
                # Verify processor was called correctly
                self.mock_processor.update_workflow_status.assert_called_with('test-finding-id', 'RESOLVED')
                
                # Test CORS handling
                cors_event = {
                    'httpMethod': 'OPTIONS',
                    'path': '/findings'
                }
                
                response = lambda_handler(cors_event, {})
                assert response['statusCode'] == 200
                assert 'Access-Control-Allow-Origin' in response['headers']
    
    def test_performance_with_200_findings(self):
        """Test performance with up to 200 findings as specified in requirements."""
        # Create 200 mock findings
        findings_list = []
        for i in range(200):
            finding = {
                **self.sample_finding,
                'Id': f'arn:aws:securityhub:us-east-1:123456789012:security-control/S3.13/finding/finding-{i:03d}'
            }
            findings_list.append(finding)
        
        large_findings_response = {
            'findings': findings_list,
            'total': 200
        }
        
        # Create some active sessions
        active_sessions = {}
        for i in range(0, 50, 5):  # Every 5th finding has an active session
            finding_id = f'finding-{i:03d}'
            active_sessions[finding_id] = {
                'analystEmail': f'analyst{i}@company.com',
                'openedAt': datetime.now(timezone.utc).isoformat()
            }
        
        # Mock enriched response
        enriched_findings = {
            'findings': [],
            'total': 200
        }
        
        for finding in findings_list:
            finding_id = finding['Id'].split('/')[-1]
            enriched_finding = finding.copy()
            if finding_id in active_sessions:
                enriched_finding['activeSession'] = active_sessions[finding_id]
            enriched_findings['findings'].append(enriched_finding)
        
        self.mock_processor.get_findings.return_value = large_findings_response
        self.mock_processor.enrich_findings_with_sessions.return_value = enriched_findings
        
        with patch('lambda_function.SecurityHubProcessor', return_value=self.mock_processor):
            with patch.dict('os.environ', {'WORKFLOW_TRACKER_TABLE': 'workflow_tracker'}):
                
                # Measure response time
                start_time = time.time()
                
                findings_event = {
                    'httpMethod': 'GET',
                    'path': '/findings',
                    'queryStringParameters': {}
                }
                
                response = lambda_handler(findings_event, {})
                
                end_time = time.time()
                response_time = end_time - start_time
                
                # Verify response
                assert response['statusCode'] == 200
                body = json.loads(response['body'])
                assert len(body['findings']) == 200
                
                # Count findings with active sessions
                active_count = sum(1 for f in body['findings'] if 'activeSession' in f)
                assert active_count == 10  # Every 5th finding from 0 to 45
                
                # Performance assertion - should complete within reasonable time
                # This is a basic check; in real scenarios you'd have more specific SLAs
                assert response_time < 5.0, f"Response took {response_time:.2f} seconds, which exceeds 5 second threshold"
                
                print(f"Performance test completed in {response_time:.3f} seconds for 200 findings")


if __name__ == '__main__':
    pytest.main([__file__, '-v'])