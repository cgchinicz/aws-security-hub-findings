#!/usr/bin/env python3
"""
Test script to check for potential race conditions in session tracking.
This will help identify if multiple operations are happening simultaneously.
"""

import sys
import os
sys.path.append('backend/lambda')

import boto3
from workflow_tracker import WorkflowTracker
import json
from datetime import datetime, timezone

def test_race_conditions():
    """Test potential race conditions that could cause the issue."""
    
    print("🔍 TESTING POTENTIAL RACE CONDITIONS")
    print("=" * 60)
    
    # Test data
    test_arn = "arn:aws:securityhub:il-central-1:381492112996:security-control/EC2.182/finding/race-test"
    claudio_email = "claudio@chinicz.com"
    user1_email = "user1@chinicz.com"
    
    # Initialize workflow tracker
    table_name = "security-hub-findings-prod-workflow-tracker"
    tracker = WorkflowTracker(table_name)
    
    # Extract finding ID
    extracted_finding_id = tracker.extract_finding_id(test_arn)
    print(f"Testing with finding ID: '{extracted_finding_id}'")
    
    # Clean up any existing session
    try:
        tracker.delete_session(extracted_finding_id)
    except:
        pass
    
    print(f"\n=== SCENARIO 1: Double session creation ===")
    # This could happen if the frontend makes multiple session start calls
    
    try:
        # First session creation (Claudio)
        timestamp1 = datetime.now(timezone.utc).isoformat()
        tracker.create_session(extracted_finding_id, claudio_email, timestamp1)
        print(f"✅ First session created by Claudio")
        
        # Check state
        session1 = tracker.get_session_by_finding_id(extracted_finding_id)
        print(f"After first creation - Opener: {session1.get('opener_email')}")
        
        # Second session creation (User1) - this would overwrite the first
        timestamp2 = datetime.now(timezone.utc).isoformat()
        tracker.create_session(extracted_finding_id, user1_email, timestamp2)
        print(f"✅ Second session created by User1 (overwrites first)")
        
        # Check final state
        session2 = tracker.get_session_by_finding_id(extracted_finding_id)
        print(f"After second creation - Opener: {session2.get('opener_email')}")
        
        if session2.get('opener_email') != claudio_email:
            print(f"❌ RACE CONDITION FOUND: Opener changed from {claudio_email} to {session2.get('opener_email')}")
        
    except Exception as e:
        print(f"❌ Error in scenario 1: {e}")
    
    # Clean up
    try:
        tracker.delete_session(extracted_finding_id)
    except:
        pass
    
    print(f"\n=== SCENARIO 2: Session creation after workflow update ===")
    # This could happen if session start is called after workflow status is already updated
    
    try:
        # First: User1 updates workflow status (no existing session)
        timestamp1 = datetime.now(timezone.utc).isoformat()
        tracker.ensure_audit_trail_preservation(extracted_finding_id, user1_email, timestamp1)
        print(f"✅ Workflow status updated by User1 (no existing session)")
        
        # Check if any session was created
        session_after_workflow = tracker.get_session_by_finding_id(extracted_finding_id)
        if session_after_workflow:
            print(f"Session exists after workflow update: {session_after_workflow}")
        else:
            print("No session created by workflow update (correct)")
        
        # Then: Claudio tries to start a session (but finding is already resolved)
        timestamp2 = datetime.now(timezone.utc).isoformat()
        tracker.create_session(extracted_finding_id, claudio_email, timestamp2)
        print(f"✅ Session created by Claudio after workflow update")
        
        # Check final state
        final_session = tracker.get_session_by_finding_id(extracted_finding_id)
        print(f"Final session - Opener: {final_session.get('opener_email')}, Resolver: {final_session.get('resolver_email')}")
        
    except Exception as e:
        print(f"❌ Error in scenario 2: {e}")
    
    # Clean up
    try:
        tracker.delete_session(extracted_finding_id)
    except:
        pass
    
    print(f"\n=== SCENARIO 3: Rapid session start + workflow update ===")
    # This simulates very rapid operations
    
    try:
        # Claudio starts session
        timestamp1 = datetime.now(timezone.utc).isoformat()
        tracker.create_session(extracted_finding_id, claudio_email, timestamp1)
        print(f"✅ Session created by Claudio")
        
        # Immediately: User1 updates workflow status
        timestamp2 = datetime.now(timezone.utc).isoformat()
        tracker.ensure_audit_trail_preservation(extracted_finding_id, user1_email, timestamp2)
        print(f"✅ Workflow updated by User1")
        
        # Check final state
        final_session = tracker.get_session_by_finding_id(extracted_finding_id)
        if final_session:
            opener = final_session.get('opener_email')
            resolver = final_session.get('resolver_email')
            open_ts = final_session.get('open_timestamp')
            res_ts = final_session.get('resolution_timestamp')
            
            print(f"Final state:")
            print(f"  Opener: {opener}")
            print(f"  Resolver: {resolver}")
            print(f"  Open timestamp: {open_ts}")
            print(f"  Resolution timestamp: {res_ts}")
            
            if opener != claudio_email:
                print(f"❌ ISSUE: Opener should be {claudio_email}, got {opener}")
            if resolver != user1_email:
                print(f"❌ ISSUE: Resolver should be {user1_email}, got {resolver}")
            if opener == resolver:
                print(f"❌ ISSUE: Opener and resolver are the same")
            if open_ts == res_ts:
                print(f"❌ ISSUE: Timestamps are identical")
        
    except Exception as e:
        print(f"❌ Error in scenario 3: {e}")
    
    # Clean up
    try:
        tracker.delete_session(extracted_finding_id)
    except:
        pass
    
    print(f"\n" + "=" * 60)
    print("ANALYSIS:")
    print("If none of these scenarios reproduce the issue, then the problem")
    print("might be in:")
    print("1. Frontend making multiple API calls")
    print("2. API Gateway or Lambda concurrency issues")
    print("3. DynamoDB eventual consistency")
    print("4. Some other code path not covered in these tests")

if __name__ == "__main__":
    test_race_conditions()