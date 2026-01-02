#!/usr/bin/env python3
"""
Test script to debug session creation issues.
This will help identify why sessions are being created with the wrong opener_email.
"""

import sys
import os
sys.path.append('backend/lambda')

import boto3
from workflow_tracker import WorkflowTracker
import json
from datetime import datetime, timezone

def test_session_creation_scenarios():
    """Test different session creation scenarios to identify the issue."""
    
    print("🔍 TESTING SESSION CREATION SCENARIOS")
    print("=" * 60)
    
    # Initialize workflow tracker
    table_name = "security-hub-findings-prod-workflow-tracker"
    tracker = WorkflowTracker(table_name)
    
    # Test scenarios based on the problematic records
    test_cases = [
        {
            'name': 'Scenario 1: Claudio opens, User1 resolves (correct)',
            'finding_id': 'test-scenario-1',
            'opener': 'claudio@chinicz.com',
            'resolver': 'user1@chinicz.com'
        },
        {
            'name': 'Scenario 2: User1 opens, User1 resolves (problematic)',
            'finding_id': 'test-scenario-2', 
            'opener': 'user1@chinicz.com',
            'resolver': 'user1@chinicz.com'
        },
        {
            'name': 'Scenario 3: User1 opens, then workflow status updated by User1',
            'finding_id': 'test-scenario-3',
            'opener': 'user1@chinicz.com',
            'resolver': 'user1@chinicz.com'
        }
    ]
    
    for scenario in test_cases:
        print(f"\n{scenario['name']}")
        print("-" * 50)
        
        finding_id = scenario['finding_id']
        opener = scenario['opener']
        resolver = scenario['resolver']
        
        # Clean up any existing session
        try:
            tracker.delete_session(finding_id)
        except:
            pass
        
        # Step 1: Create session
        print(f"Creating session with opener: {opener}")
        open_timestamp = datetime.now(timezone.utc).isoformat()
        
        try:
            tracker.create_session(finding_id, opener, open_timestamp)
            print(f"✅ Session created")
        except Exception as e:
            print(f"❌ Error creating session: {e}")
            continue
        
        # Step 2: Check session after creation
        session = tracker.get_session_by_finding_id(finding_id)
        if session:
            print(f"After creation - Opener: {session.get('opener_email')}")
        else:
            print("❌ Session not found after creation")
            continue
        
        # Step 3: Resolve session
        print(f"Resolving session with resolver: {resolver}")
        resolution_timestamp = datetime.now(timezone.utc).isoformat()
        
        try:
            if scenario['name'].endswith('workflow status updated by User1'):
                # Simulate workflow status update path
                tracker.ensure_audit_trail_preservation(finding_id, resolver, resolution_timestamp)
            else:
                # Direct session resolution
                tracker.update_session_resolution(finding_id, resolver, resolution_timestamp)
            print(f"✅ Session resolved")
        except Exception as e:
            print(f"❌ Error resolving session: {e}")
            continue
        
        # Step 4: Check final state
        final_session = tracker.get_session_by_finding_id(finding_id)
        if final_session:
            opener_final = final_session.get('opener_email')
            resolver_final = final_session.get('resolver_email')
            open_ts = final_session.get('open_timestamp')
            res_ts = final_session.get('resolution_timestamp')
            
            print(f"Final state:")
            print(f"  Opener: {opener_final}")
            print(f"  Resolver: {resolver_final}")
            print(f"  Open timestamp: {open_ts}")
            print(f"  Resolution timestamp: {res_ts}")
            
            # Check for issues
            if opener_final != opener:
                print(f"❌ ISSUE: Opener changed from {opener} to {opener_final}")
            
            if resolver_final != resolver:
                print(f"❌ ISSUE: Resolver should be {resolver}, got {resolver_final}")
            
            if opener_final == resolver_final and opener != resolver:
                print(f"❌ ISSUE: Opener and resolver are the same but shouldn't be")
            
            if open_ts == res_ts:
                print(f"❌ ISSUE: Open and resolution timestamps are identical")
            
            if opener_final == resolver_final and opener == resolver:
                print(f"ℹ️  Note: Same user opened and resolved (this might be expected)")
        else:
            print("❌ Session not found after resolution")
        
        # Clean up
        try:
            tracker.delete_session(finding_id)
        except:
            pass
    
    print(f"\n" + "=" * 60)
    print("ANALYSIS:")
    print("If the issue is that sessions are being created with user1@chinicz.com")
    print("as the opener when they should have claudio@chinicz.com, then the")
    print("problem is in the session start API call - the wrong email is being")
    print("passed as analystEmail in the request body.")
    print("")
    print("Check the frontend code or API calls to ensure the correct user")
    print("email is being sent when starting a session.")

if __name__ == "__main__":
    test_session_creation_scenarios()