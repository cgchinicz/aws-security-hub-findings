"""
Performance tests for security findings workflow.
Ensures session tracking doesn't impact existing performance.
Tests with up to 200 findings as specified in Requirements 2.3.
"""

import json
import pytest
import boto3
import time
import statistics
from datetime import datetime, timezone
from moto import mock_aws
from unittest.mock import patch, MagicMock
from lambda_function import lambda_handler
from workflow_tracker import WorkflowTracker
from security_hub_processor import SecurityHubProcessor


@mock_aws
class TestPerformance:
    """Performance tests for security findings workflow."""
    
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
    
    def generate_findings(self, count):
        """Generate mock findings for testing."""
        findings = []
        for i in range(count):
            finding = {
                'Id': f'arn:aws:securityhub:us-east-1:123456789012:security-control/S3.13/finding/finding-{i:03d}',
                'Title': f'Security finding {i}',
                'Severity': {'Label': 'HIGH' if i % 2 == 0 else 'CRITICAL'},
                'WorkflowState': 'NEW',
                'Compliance': {'Status': 'FAILED'},
                'CreatedAt': datetime.now(timezone.utc).isoformat(),
                'UpdatedAt': datetime.now(timezone.utc).isoformat()
            }
            findings.append(finding)
        return findings
    
    def create_active_sessions(self, finding_count, session_percentage=0.25):
        """Create active sessions for a percentage of findings."""
        session_count = int(finding_count * session_percentage)
        active_sessions = {}
        
        for i in range(0, session_count * 4, 4):  # Every 4th finding has a session
            if i < finding_count:
                finding_id = f'finding-{i:03d}'
                analyst_email = f'analyst{i % 10}@company.com'
                timestamp = datetime.now(timezone.utc).isoformat()
                
                # Create session in DynamoDB
                self.workflow_tracker.create_session(finding_id, analyst_email, timestamp)
                
                active_sessions[finding_id] = {
                    'analystEmail': analyst_email,
                    'openedAt': timestamp
                }
        
        return active_sessions
    
    def test_findings_retrieval_performance_without_sessions(self):
        """Test baseline performance of findings retrieval without session tracking."""
        # Generate 200 findings
        findings = self.generate_findings(200)
        findings_response = {'findings': findings, 'total': 200}
        
        # Mock processor to return findings without session enrichment
        self.mock_processor.get_findings.return_value = findings_response
        
        with patch('lambda_function.SecurityHubProcessor', return_value=self.mock_processor):
            with patch.dict('os.environ', {'WORKFLOW_TRACKER_TABLE': 'workflow_tracker'}):
                
                # Measure baseline performance (multiple runs for accuracy)
                response_times = []
                
                for _ in range(5):
                    start_time = time.time()
                    
                    event = {
                        'httpMethod': 'GET',
                        'path': '/findings',
                        'queryStringParameters': {}
                    }
                    
                    # Mock enrichment to return original findings (no session data)
                    self.mock_processor.enrich_findings_with_sessions.return_value = findings_response
                    
                    response = lambda_handler(event, {})
                    
                    end_time = time.time()
                    response_time = end_time - start_time
                    response_times.append(response_time)
                    
                    # Verify response
                    assert response['statusCode'] == 200
                    body = json.loads(response['body'])
                    assert len(body['findings']) == 200
                
                # Calculate baseline statistics
                avg_baseline = statistics.mean(response_times)
                max_baseline = max(response_times)
                
                print(f"Baseline performance (no sessions): avg={avg_baseline:.3f}s, max={max_baseline:.3f}s")
                
                # Baseline should be reasonable
                assert avg_baseline < 2.0, f"Baseline average response time {avg_baseline:.3f}s exceeds 2s threshold"
                assert max_baseline < 3.0, f"Baseline max response time {max_baseline:.3f}s exceeds 3s threshold"
                
                return avg_baseline, max_baseline
    
    def test_findings_retrieval_performance_with_sessions(self):
        """Test performance of findings retrieval with session tracking enabled."""
        # Generate 200 findings
        findings = self.generate_findings(200)
        findings_response = {'findings': findings, 'total': 200}
        
        # Create active sessions for 25% of findings (50 sessions)
        active_sessions = self.create_active_sessions(200, 0.25)
        
        # Create enriched findings response with session data
        enriched_findings = []
        for finding in findings:
            finding_id = finding['Id'].split('/')[-1]
            enriched_finding = finding.copy()
            if finding_id in active_sessions:
                enriched_finding['activeSession'] = active_sessions[finding_id]
            enriched_findings.append(enriched_finding)
        
        enriched_response = {'findings': enriched_findings, 'total': 200}
        
        # Mock processor
        self.mock_processor.get_findings.return_value = findings_response
        self.mock_processor.enrich_findings_with_sessions.return_value = enriched_response
        
        with patch('lambda_function.SecurityHubProcessor', return_value=self.mock_processor):
            with patch.dict('os.environ', {'WORKFLOW_TRACKER_TABLE': 'workflow_tracker'}):
                
                # Measure performance with session tracking (multiple runs for accuracy)
                response_times = []
                
                for _ in range(5):
                    start_time = time.time()
                    
                    event = {
                        'httpMethod': 'GET',
                        'path': '/findings',
                        'queryStringParameters': {}
                    }
                    
                    response = lambda_handler(event, {})
                    
                    end_time = time.time()
                    response_time = end_time - start_time
                    response_times.append(response_time)
                    
                    # Verify response includes session data
                    assert response['statusCode'] == 200
                    body = json.loads(response['body'])
                    assert len(body['findings']) == 200
                    
                    # Count findings with active sessions
                    session_count = sum(1 for f in body['findings'] if 'activeSession' in f)
                    assert session_count == len(active_sessions), f"Expected {len(active_sessions)} sessions, got {session_count}"
                
                # Calculate session tracking statistics
                avg_with_sessions = statistics.mean(response_times)
                max_with_sessions = max(response_times)
                
                print(f"Performance with sessions: avg={avg_with_sessions:.3f}s, max={max_with_sessions:.3f}s")
                print(f"Active sessions: {len(active_sessions)}")
                
                # Performance should still be reasonable with session tracking
                assert avg_with_sessions < 3.0, f"Average response time with sessions {avg_with_sessions:.3f}s exceeds 3s threshold"
                assert max_with_sessions < 5.0, f"Max response time with sessions {max_with_sessions:.3f}s exceeds 5s threshold"
                
                return avg_with_sessions, max_with_sessions
    
    def test_session_tracking_performance_impact(self):
        """Test that session tracking doesn't significantly impact performance."""
        # Run baseline test
        baseline_avg, baseline_max = self.test_findings_retrieval_performance_without_sessions()
        
        # Run session tracking test
        sessions_avg, sessions_max = self.test_findings_retrieval_performance_with_sessions()
        
        # Calculate performance impact
        avg_impact = ((sessions_avg - baseline_avg) / baseline_avg) * 100
        max_impact = ((sessions_max - baseline_max) / baseline_max) * 100
        
        print(f"Performance impact: avg={avg_impact:.1f}%, max={max_impact:.1f}%")
        
        # Session tracking should not significantly impact performance
        # Allow up to 50% performance degradation as acceptable for the added functionality
        assert avg_impact < 50.0, f"Average performance impact {avg_impact:.1f}% exceeds 50% threshold"
        assert max_impact < 100.0, f"Max performance impact {max_impact:.1f}% exceeds 100% threshold"
        
        # Log results for analysis
        print(f"Baseline: avg={baseline_avg:.3f}s, max={baseline_max:.3f}s")
        print(f"With sessions: avg={sessions_avg:.3f}s, max={sessions_max:.3f}s")
        print(f"Impact: avg=+{avg_impact:.1f}%, max=+{max_impact:.1f}%")
    
    def test_session_operations_performance(self):
        """Test performance of individual session operations."""
        finding_id = 'test-finding-performance'
        analyst_email = 'analyst@company.com'
        timestamp = datetime.now(timezone.utc).isoformat()
        
        with patch.dict('os.environ', {'WORKFLOW_TRACKER_TABLE': 'workflow_tracker'}):
            
            # Test session start performance
            start_times = []
            for _ in range(10):
                # Use unique finding ID for each iteration
                unique_finding_id = f"{finding_id}-{_}"
                
                start_event = {
                    'httpMethod': 'POST',
                    'path': f'/findings/{unique_finding_id}/session/start',
                    'body': json.dumps({
                        'analystEmail': analyst_email,
                        'timestamp': timestamp
                    })
                }
                
                start_time = time.time()
                response = lambda_handler(start_event, {})
                end_time = time.time()
                
                start_times.append(end_time - start_time)
                assert response['statusCode'] == 201
            
            avg_start_time = statistics.mean(start_times)
            max_start_time = max(start_times)
            
            print(f"Session start performance: avg={avg_start_time:.3f}s, max={max_start_time:.3f}s")
            
            # Session start should be fast
            assert avg_start_time < 0.5, f"Average session start time {avg_start_time:.3f}s exceeds 0.5s threshold"
            assert max_start_time < 1.0, f"Max session start time {max_start_time:.3f}s exceeds 1s threshold"
            
            # Test session end performance
            end_times = []
            for i in range(10):
                unique_finding_id = f"{finding_id}-{i}"
                
                end_event = {
                    'httpMethod': 'POST',
                    'path': f'/findings/{unique_finding_id}/session/end',
                    'body': json.dumps({
                        'resolverEmail': analyst_email,
                        'timestamp': timestamp,
                        'status': 'RESOLVED'
                    })
                }
                
                start_time = time.time()
                response = lambda_handler(end_event, {})
                end_time = time.time()
                
                end_times.append(end_time - start_time)
                assert response['statusCode'] == 200
            
            avg_end_time = statistics.mean(end_times)
            max_end_time = max(end_times)
            
            print(f"Session end performance: avg={avg_end_time:.3f}s, max={max_end_time:.3f}s")
            
            # Session end should be fast
            assert avg_end_time < 0.5, f"Average session end time {avg_end_time:.3f}s exceeds 0.5s threshold"
            assert max_end_time < 1.0, f"Max session end time {max_end_time:.3f}s exceeds 1s threshold"
    
    def test_concurrent_session_performance(self):
        """Test performance with multiple concurrent session operations."""
        import threading
        import queue
        
        # Test concurrent session creation
        results_queue = queue.Queue()
        
        def create_session_worker(worker_id):
            """Worker function for concurrent session creation."""
            finding_id = f'concurrent-finding-{worker_id}'
            analyst_email = f'analyst{worker_id}@company.com'
            timestamp = datetime.now(timezone.utc).isoformat()
            
            start_time = time.time()
            
            try:
                self.workflow_tracker.create_session(finding_id, analyst_email, timestamp)
                end_time = time.time()
                results_queue.put(('success', end_time - start_time))
            except Exception as e:
                end_time = time.time()
                results_queue.put(('error', end_time - start_time, str(e)))
        
        # Create 20 concurrent sessions
        threads = []
        start_time = time.time()
        
        for i in range(20):
            thread = threading.Thread(target=create_session_worker, args=(i,))
            threads.append(thread)
            thread.start()
        
        # Wait for all threads to complete
        for thread in threads:
            thread.join()
        
        total_time = time.time() - start_time
        
        # Collect results
        success_count = 0
        error_count = 0
        operation_times = []
        
        while not results_queue.empty():
            result = results_queue.get()
            if result[0] == 'success':
                success_count += 1
                operation_times.append(result[1])
            else:
                error_count += 1
                print(f"Concurrent operation error: {result[2]}")
        
        print(f"Concurrent sessions: {success_count} success, {error_count} errors in {total_time:.3f}s")
        
        if operation_times:
            avg_operation_time = statistics.mean(operation_times)
            max_operation_time = max(operation_times)
            print(f"Individual operation times: avg={avg_operation_time:.3f}s, max={max_operation_time:.3f}s")
        
        # Most operations should succeed
        assert success_count >= 18, f"Only {success_count}/20 concurrent operations succeeded"
        
        # Total time should be reasonable for concurrent operations
        assert total_time < 10.0, f"Concurrent operations took {total_time:.3f}s, exceeds 10s threshold"
        
        # Verify all successful sessions are retrievable
        active_sessions = self.workflow_tracker.get_active_sessions()
        assert len(active_sessions) >= success_count - 2, f"Expected at least {success_count-2} active sessions, got {len(active_sessions)}"
    
    def test_large_dataset_query_performance(self):
        """Test query performance with large number of session records."""
        # Create 500 session records (mix of active and resolved)
        print("Creating 500 session records for performance testing...")
        
        for i in range(500):
            finding_id = f'perf-finding-{i:03d}'
            analyst_email = f'analyst{i % 50}@company.com'
            timestamp = datetime.now(timezone.utc).isoformat()
            
            # Create session
            self.workflow_tracker.create_session(finding_id, analyst_email, timestamp)
            
            # Resolve every other session
            if i % 2 == 0:
                resolver_email = f'resolver{i % 25}@company.com'
                resolution_timestamp = datetime.now(timezone.utc).isoformat()
                self.workflow_tracker.update_session_resolution(finding_id, resolver_email, resolution_timestamp)
        
        print("Testing query performance with 500 records...")
        
        # Test active sessions query performance
        query_times = []
        for _ in range(10):
            start_time = time.time()
            active_sessions = self.workflow_tracker.get_active_sessions()
            end_time = time.time()
            
            query_times.append(end_time - start_time)
        
        avg_query_time = statistics.mean(query_times)
        max_query_time = max(query_times)
        
        print(f"Active sessions query: avg={avg_query_time:.3f}s, max={max_query_time:.3f}s")
        print(f"Active sessions found: {len(active_sessions)}")
        
        # Query performance should be reasonable even with large dataset
        assert avg_query_time < 2.0, f"Average query time {avg_query_time:.3f}s exceeds 2s threshold"
        assert max_query_time < 5.0, f"Max query time {max_query_time:.3f}s exceeds 5s threshold"
        
        # Should find approximately 250 active sessions (half of 500)
        expected_active = 250
        tolerance = 10  # Allow some variance
        assert abs(len(active_sessions) - expected_active) <= tolerance, \
            f"Expected ~{expected_active} active sessions, got {len(active_sessions)}"


if __name__ == '__main__':
    pytest.main([__file__, '-v', '-s'])