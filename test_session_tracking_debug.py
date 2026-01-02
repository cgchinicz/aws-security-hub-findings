#!/usr/bin/env python3
"""
Test script to debug session tracking finding ID consistency issues.
This reproduces the exact problem described in the user's issue.
"""

import sys
import os
sys.path.append('backend/lambda')

from workflow_tracker import WorkflowTracker
import json

def test_finding_id_consistency():
    """Test that finding ID extraction is consistent between session start and workflow update."""
    
    # Initialize workflow tracker
    tracker = WorkflowTracker('test-table')
    
    # Test finding ARN from the user's debug logs
    test_arn = "arn:aws:securityhub:il-central-1:381492112996:security-control/EC2.182/finding/f7d43128-5721-4883-ba59-22d37621dbdc"
    
    print("🔍 TESTING FINDING ID EXTRACTION CONSISTENCY")
    print("=" * 60)
    
    # Test 1: Extract finding ID as done in session start endpoint
    print(f"Original ARN: {test_arn}")
    
    # Simulate session start path parsing
    path = f"/findings/{test_arn}/session/start"
    print(f"Session start path: {path}")
    
    # Parse path like in session start endpoint
    path_parts = path.split('/')
    session_start_index = -1
    for i, part in enumerate(path_parts):
        if part == 'session' and i + 1 < len(path_parts) and path_parts[i + 1] == 'start':
            session_start_index = i
            break
    
    if session_start_index > 2:
        finding_id_parts = path_parts[2:session_start_index]
        reconstructed_finding_id = '/'.join(finding_id_parts)
        print(f"Reconstructed from path: '{reconstructed_finding_id}'")
        
        # Extract finding ID using workflow tracker method
        extracted_session_start = tracker.extract_finding_id(reconstructed_finding_id)
        print(f"Extracted for session start: '{extracted_session_start}'")
    
    # Test 2: Extract finding ID as done in workflow status update
    print("\n" + "-" * 40)
    print("Workflow status update extraction:")
    
    # This would come from the PUT /findings request body
    workflow_finding_id = test_arn  # This is what comes in the request body
    print(f"Workflow finding ID from body: '{workflow_finding_id}'")
    
    extracted_workflow = tracker.extract_finding_id(workflow_finding_id)
    print(f"Extracted for workflow update: '{extracted_workflow}'")
    
    # Test 3: Compare results
    print("\n" + "=" * 60)
    print("COMPARISON RESULTS:")
    print(f"Session start extracted: '{extracted_session_start}'")
    print(f"Workflow update extracted: '{extracted_workflow}'")
    print(f"Are they equal? {extracted_session_start == extracted_workflow}")
    
    if extracted_session_start != extracted_workflow:
        print("❌ INCONSISTENCY DETECTED!")
        print("This explains why session records are not found during workflow updates.")
    else:
        print("✅ Finding IDs are consistent")
    
    return extracted_session_start, extracted_workflow

if __name__ == "__main__":
    test_finding_id_consistency()