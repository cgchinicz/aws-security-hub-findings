#!/usr/bin/env python3
"""
Test script to debug the complete session tracking workflow.
This simulates the exact sequence: session start -> workflow update -> session lookup
"""

import sys
import os
sys.path.append('backend/lambda')

from workflow_tracker import WorkflowTracker
import json
from datetime import datetime, timezone

def test_complete_workflow():
    """Test the complete session tracking workflow to identify the issue."""
    
    print("🔍 TESTING COMPLETE SESSION TRACKING WORKFLOW")
    print("=" * 60)
    
    # Test data from user's debug logs
    test_arn = "arn:aws:securityhub:il-central-1:381492112996:security-control/EC2.182/finding/f7d43128-5721-4883-ba59-22d37621dbdc"
    opener_email = "claudio@chinicz.com"
    resolver_email = "user1@chinicz.com"
    
    # Initialize workflow tracker (using actual table name from environment)
    table_name = "security-hub-findings-prod-workflow-tracker"
    tracker = WorkflowTracker(table_name)
    
    # Step 1: Extract finding ID (as done in session start)
    extracted_finding_id = tracker.extract_finding_id(test_arn)
    print(f"Extracted finding ID: '{extracted_finding_id}'")
    
    # Step 2: Check if session already exists
    print(f"\nStep 2: Checking for existing session...")
    try:
        existing_session = tracker.get_session_by_finding_id(extracted_finding_id)
        print(f"Existing session: {existing_session}")
        
        if existing_session:
            print("⚠️  Session already exists! This might be the issue.")
            print(f"Opener: {existing_session.get('opener_email')}")
            print(f"Resolver: {existing_session.get('resolver_email')}")
            print(f"Open timestamp: {existing_session.get('open_timestamp')}")
            print(f"Resolution timestamp: {existing_session.get('resolution_timestamp')}")
            
            # Clean up for testing
            print("Deleting existing session for clean test...")
            tracker.delete_session(extracted_finding_id)
            print("Session deleted.")
    except Exception as e:
        print(f"Error checking existing session: {e}")
    
    # Step 3: Create new session (simulate session start)
    print(f"\nStep 3: Creating new session...")
    open_timestamp = datetime.now(timezone.utc).isoformat()
    
    try:
        tracker.create_session(extracted_finding_id, opener_email, open_timestamp)
        print(f"✅ Session created successfully")
        print(f"Finding ID: '{extracted_finding_id}'")
        print(f"Opener: {opener_email}")
        print(f"Timestamp: {open_timestamp}")
    except Exception as e:
        print(f"❌ Error creating session: {e}")
        return
    
    # Step 4: Verify session was created
    print(f"\nStep 4: Verifying session creation...")
    try:
        created_session = tracker.get_session_by_finding_id(extracted_finding_id)
        print(f"Retrieved session: {created_session}")
        
        if created_session:
            print("✅ Session found after creation")
        else:
            print("❌ Session NOT found after creation - this is the problem!")
            return
    except Exception as e:
        print(f"❌ Error retrieving session: {e}")
        return
    
    # Step 5: Simulate workflow status update (ensure_audit_trail_preservation)
    print(f"\nStep 5: Simulating workflow status update...")
    resolution_timestamp = datetime.now(timezone.utc).isoformat()
    
    try:
        # This is what happens when workflow status is updated to RESOLVED
        tracker.ensure_audit_trail_preservation(extracted_finding_id, resolver_email, resolution_timestamp)
        print(f"✅ Audit trail preservation completed")
    except Exception as e:
        print(f"❌ Error in audit trail preservation: {e}")
        return
    
    # Step 6: Verify final state
    print(f"\nStep 6: Verifying final session state...")
    try:
        final_session = tracker.get_session_by_finding_id(extracted_finding_id)
        print(f"Final session: {final_session}")
        
        if final_session:
            print("📊 FINAL SESSION STATE:")
            print(f"  Opener email: {final_session.get('opener_email')}")
            print(f"  Resolver email: {final_session.get('resolver_email')}")
            print(f"  Open timestamp: {final_session.get('open_timestamp')}")
            print(f"  Resolution timestamp: {final_session.get('resolution_timestamp')}")
            
            # Check for issues
            if final_session.get('opener_email') == resolver_email:
                print("❌ ISSUE: Opener email was overwritten with resolver email!")
            
            if final_session.get('open_timestamp') == final_session.get('resolution_timestamp'):
                print("❌ ISSUE: Open and resolution timestamps are the same!")
                
            if final_session.get('opener_email') != opener_email:
                print(f"❌ ISSUE: Expected opener '{opener_email}', got '{final_session.get('opener_email')}'")
                
            if final_session.get('resolver_email') != resolver_email:
                print(f"❌ ISSUE: Expected resolver '{resolver_email}', got '{final_session.get('resolver_email')}'")
        else:
            print("❌ Session NOT found after workflow update!")
    except Exception as e:
        print(f"❌ Error retrieving final session: {e}")
    
    # Cleanup
    print(f"\nCleaning up test session...")
    try:
        tracker.delete_session(extracted_finding_id)
        print("✅ Test session deleted")
    except Exception as e:
        print(f"Error cleaning up: {e}")

if __name__ == "__main__":
    test_complete_workflow()