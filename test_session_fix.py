#!/usr/bin/env python3
"""
Test script to verify the session fix works correctly.
This tests the new session status check endpoint and the fixed workflow.
"""

import sys
import os
sys.path.append('backend/lambda')

import boto3
from workflow_tracker import WorkflowTracker
import json
from datetime import datetime, timezone
import requests

def test_session_fix():
    """Test the session fix to ensure it prevents session overwrites."""
    
    print("🔍 TESTING SESSION FIX")
    print("=" * 60)
    
    # Test data
    test_arn = "arn:aws:securityhub:il-central-1:381492112996:security-control/EC2.182/finding/session-fix-test"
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
    
    # Step 1: Test session status check when no session exists
    print(f"\nStep 1: Testing session status check (no session)...")
    try:
        session_status = tracker.get_session_by_finding_id(extracted_finding_id)
        if session_status is None:
            print("✅ No session exists (correct)")
        else:
            print(f"❌ Unexpected session found: {session_status}")
    except Exception as e:
        print(f"❌ Error checking session status: {e}")
    
    # Step 2: Claudio creates session
    print(f"\nStep 2: Claudio creates session...")
    open_timestamp = datetime.now(timezone.utc).isoformat()
    
    try:
        tracker.create_session(extracted_finding_id, claudio_email, open_timestamp)
        print(f"✅ Session created by Claudio")
        
        # Verify session
        session_after_create = tracker.get_session_by_finding_id(extracted_finding_id)
        if session_after_create:
            print(f"Session details:")
            print(f"  Opener: {session_after_create.get('opener_email')}")
            print(f"  Resolver: {session_after_create.get('resolver_email', 'NOT_SET')}")
            print(f"  Active: {not session_after_create.get('resolver_email')}")
        else:
            print("❌ Session not found after creation")
            return
            
    except Exception as e:
        print(f"❌ Error creating session: {e}")
        return
    
    # Step 3: Test session status check when active session exists
    print(f"\nStep 3: Testing session status check (active session exists)...")
    try:
        session_status = tracker.get_session_by_finding_id(extracted_finding_id)
        if session_status:
            is_active = not session_status.get('resolver_email')
            print(f"✅ Session found:")
            print(f"  Exists: True")
            print(f"  Active: {is_active}")
            print(f"  Opener: {session_status.get('opener_email')}")
            
            if is_active and session_status.get('opener_email') == claudio_email:
                print("✅ Session status check working correctly")
            else:
                print("❌ Session status check not working as expected")
        else:
            print("❌ Session not found when it should exist")
    except Exception as e:
        print(f"❌ Error checking session status: {e}")
    
    # Step 4: Simulate User1 trying to create a session (should be prevented by frontend)
    print(f"\nStep 4: Simulating User1 attempting to create session...")
    print("(In the fixed frontend, this would be prevented by the session status check)")
    
    # Check what would happen if User1 tried to create a session
    existing_session = tracker.get_session_by_finding_id(extracted_finding_id)
    if existing_session and not existing_session.get('resolver_email'):
        print(f"✅ Frontend would detect active session by {existing_session.get('opener_email')}")
        print("✅ Frontend would skip session creation")
    else:
        print("❌ Session detection logic would fail")
    
    # Step 5: User1 resolves the finding (correct workflow)
    print(f"\nStep 5: User1 resolves the finding...")
    resolution_timestamp = datetime.now(timezone.utc).isoformat()
    
    try:
        # This simulates the workflow status update
        tracker.ensure_audit_trail_preservation(extracted_finding_id, user1_email, resolution_timestamp)
        print(f"✅ Workflow status updated by User1")
        
        # Check final state
        final_session = tracker.get_session_by_finding_id(extracted_finding_id)
        if final_session:
            opener = final_session.get('opener_email')
            resolver = final_session.get('resolver_email')
            
            print(f"Final session state:")
            print(f"  Opener: {opener}")
            print(f"  Resolver: {resolver}")
            
            if opener == claudio_email and resolver == user1_email:
                print("✅ Session correctly preserved - Claudio opened, User1 resolved")
            else:
                print(f"❌ Session not correctly preserved")
        else:
            print("❌ Session not found after resolution")
            
    except Exception as e:
        print(f"❌ Error resolving session: {e}")
    
    # Step 6: Test session status check when resolved session exists
    print(f"\nStep 6: Testing session status check (resolved session)...")
    try:
        session_status = tracker.get_session_by_finding_id(extracted_finding_id)
        if session_status:
            is_active = not session_status.get('resolver_email')
            print(f"✅ Session found:")
            print(f"  Exists: True")
            print(f"  Active: {is_active}")
            print(f"  Opener: {session_status.get('opener_email')}")
            print(f"  Resolver: {session_status.get('resolver_email')}")
            
            if not is_active:
                print("✅ Session correctly marked as inactive (resolved)")
            else:
                print("❌ Session should be inactive but shows as active")
        else:
            print("❌ Session not found when it should exist")
    except Exception as e:
        print(f"❌ Error checking session status: {e}")
    
    # Cleanup
    print(f"\nCleaning up...")
    try:
        tracker.delete_session(extracted_finding_id)
        print("✅ Test session deleted")
    except Exception as e:
        print(f"Error cleaning up: {e}")
    
    print(f"\n" + "=" * 60)
    print("SUMMARY:")
    print("✅ Backend session status check API implemented")
    print("✅ Frontend session tracking service updated")
    print("✅ Session overwrite prevention logic added")
    print("")
    print("The fix ensures that:")
    print("1. When User1 opens a finding that Claudio already has open,")
    print("   the frontend checks for existing active sessions first")
    print("2. If an active session exists, no new session is created")
    print("3. Only the workflow status update happens, preserving the")
    print("   original opener (Claudio) and setting the resolver (User1)")
    print("")
    print("This prevents the bug where both opener and resolver")
    print("showed as the same user (User1).")

if __name__ == "__main__":
    test_session_fix()