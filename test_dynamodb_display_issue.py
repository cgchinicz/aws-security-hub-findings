#!/usr/bin/env python3
"""
Test script to debug the DynamoDB display issue.
This will help identify why the opener and resolver emails are showing incorrectly.
"""

import sys
import os
sys.path.append('backend/lambda')

import boto3
from workflow_tracker import WorkflowTracker
import json
from datetime import datetime, timezone

def test_dynamodb_display():
    """Test DynamoDB data retrieval to identify display issues."""
    
    print("🔍 TESTING DYNAMODB DISPLAY ISSUE")
    print("=" * 60)
    
    # Test data
    test_arn = "arn:aws:securityhub:il-central-1:381492112996:security-control/EC2.182/finding/f7d43128-5721-4883-ba59-22d37621dbdc"
    opener_email = "claudio@chinicz.com"
    resolver_email = "user1@chinicz.com"
    
    # Initialize workflow tracker
    table_name = "security-hub-findings-prod-workflow-tracker"
    tracker = WorkflowTracker(table_name)
    
    # Also get direct DynamoDB client
    dynamodb = boto3.client('dynamodb')
    
    # Extract finding ID
    extracted_finding_id = tracker.extract_finding_id(test_arn)
    print(f"Testing with finding ID: '{extracted_finding_id}'")
    
    # Clean up any existing session
    try:
        tracker.delete_session(extracted_finding_id)
        print("Cleaned up any existing session")
    except:
        pass
    
    # Step 1: Create session
    print(f"\nStep 1: Creating session...")
    open_timestamp = datetime.now(timezone.utc).isoformat()
    tracker.create_session(extracted_finding_id, opener_email, open_timestamp)
    print(f"Session created with opener: {opener_email}")
    
    # Step 2: Query table directly using DynamoDB client
    print(f"\nStep 2: Querying table directly...")
    try:
        response = dynamodb.get_item(
            TableName=table_name,
            Key={'finding_id': {'S': extracted_finding_id}}
        )
        
        if 'Item' in response:
            item = response['Item']
            print("Direct table query result:")
            print(f"  finding_id: {item.get('finding_id', {}).get('S', 'NOT_FOUND')}")
            print(f"  opener_email: {item.get('opener_email', {}).get('S', 'NOT_FOUND')}")
            print(f"  resolver_email: {item.get('resolver_email', {}).get('S', 'NOT_FOUND')}")
            print(f"  open_timestamp: {item.get('open_timestamp', {}).get('S', 'NOT_FOUND')}")
            print(f"  resolution_timestamp: {item.get('resolution_timestamp', {}).get('S', 'NOT_FOUND')}")
        else:
            print("❌ Item not found in direct query")
    except Exception as e:
        print(f"❌ Error in direct query: {e}")
    
    # Step 3: Try querying the analyst-email-index GSI
    print(f"\nStep 3: Querying analyst-email-index GSI...")
    try:
        response = dynamodb.query(
            TableName=table_name,
            IndexName='analyst-email-index',
            KeyConditionExpression='opener_email = :email',
            ExpressionAttributeValues={':email': {'S': opener_email}}
        )
        
        items = response.get('Items', [])
        print(f"Found {len(items)} items in analyst-email-index")
        
        for i, item in enumerate(items):
            print(f"  Item {i+1}:")
            print(f"    finding_id: {item.get('finding_id', {}).get('S', 'NOT_FOUND')}")
            print(f"    opener_email: {item.get('opener_email', {}).get('S', 'NOT_FOUND')}")
            print(f"    resolver_email: {item.get('resolver_email', {}).get('S', 'NOT_FOUND')}")
            print(f"    open_timestamp: {item.get('open_timestamp', {}).get('S', 'NOT_FOUND')}")
            print(f"    resolution_timestamp: {item.get('resolution_timestamp', {}).get('S', 'NOT_FOUND')}")
    except Exception as e:
        print(f"❌ Error querying analyst-email-index: {e}")
    
    # Step 4: Update session with resolver
    print(f"\nStep 4: Updating session with resolver...")
    resolution_timestamp = datetime.now(timezone.utc).isoformat()
    tracker.update_session_resolution(extracted_finding_id, resolver_email, resolution_timestamp)
    print(f"Session updated with resolver: {resolver_email}")
    
    # Step 5: Query table directly again
    print(f"\nStep 5: Querying table directly after resolution...")
    try:
        response = dynamodb.get_item(
            TableName=table_name,
            Key={'finding_id': {'S': extracted_finding_id}}
        )
        
        if 'Item' in response:
            item = response['Item']
            print("Direct table query result after resolution:")
            print(f"  finding_id: {item.get('finding_id', {}).get('S', 'NOT_FOUND')}")
            print(f"  opener_email: {item.get('opener_email', {}).get('S', 'NOT_FOUND')}")
            print(f"  resolver_email: {item.get('resolver_email', {}).get('S', 'NOT_FOUND')}")
            print(f"  open_timestamp: {item.get('open_timestamp', {}).get('S', 'NOT_FOUND')}")
            print(f"  resolution_timestamp: {item.get('resolution_timestamp', {}).get('S', 'NOT_FOUND')}")
        else:
            print("❌ Item not found in direct query after resolution")
    except Exception as e:
        print(f"❌ Error in direct query after resolution: {e}")
    
    # Step 6: Try querying the resolver-email-index GSI
    print(f"\nStep 6: Querying resolver-email-index GSI...")
    try:
        response = dynamodb.query(
            TableName=table_name,
            IndexName='resolver-email-index',
            KeyConditionExpression='resolver_email = :email',
            ExpressionAttributeValues={':email': {'S': resolver_email}}
        )
        
        items = response.get('Items', [])
        print(f"Found {len(items)} items in resolver-email-index")
        
        for i, item in enumerate(items):
            print(f"  Item {i+1}:")
            print(f"    finding_id: {item.get('finding_id', {}).get('S', 'NOT_FOUND')}")
            print(f"    opener_email: {item.get('opener_email', {}).get('S', 'NOT_FOUND')}")
            print(f"    resolver_email: {item.get('resolver_email', {}).get('S', 'NOT_FOUND')}")
            print(f"    open_timestamp: {item.get('open_timestamp', {}).get('S', 'NOT_FOUND')}")
            print(f"    resolution_timestamp: {item.get('resolution_timestamp', {}).get('S', 'NOT_FOUND')}")
    except Exception as e:
        print(f"❌ Error querying resolver-email-index: {e}")
    
    # Step 7: Scan the entire table to see all records
    print(f"\nStep 7: Scanning entire table...")
    try:
        response = dynamodb.scan(TableName=table_name, Limit=10)
        items = response.get('Items', [])
        print(f"Found {len(items)} items in table scan")
        
        for i, item in enumerate(items):
            finding_id = item.get('finding_id', {}).get('S', 'NOT_FOUND')
            opener = item.get('opener_email', {}).get('S', 'NOT_FOUND')
            resolver = item.get('resolver_email', {}).get('S', 'NOT_FOUND')
            open_ts = item.get('open_timestamp', {}).get('S', 'NOT_FOUND')
            res_ts = item.get('resolution_timestamp', {}).get('S', 'NOT_FOUND')
            
            print(f"  Item {i+1}: {finding_id[:20]}... | Opener: {opener} | Resolver: {resolver}")
            
            # Check for the issue described in the screenshot
            if opener == resolver and opener != 'NOT_FOUND':
                print(f"    ⚠️  ISSUE FOUND: Opener and resolver are the same: {opener}")
            
            if open_ts == res_ts and open_ts != 'NOT_FOUND' and res_ts != 'NOT_FOUND':
                print(f"    ⚠️  ISSUE FOUND: Open and resolution timestamps are the same: {open_ts}")
    except Exception as e:
        print(f"❌ Error scanning table: {e}")
    
    # Cleanup
    print(f"\nCleaning up...")
    try:
        tracker.delete_session(extracted_finding_id)
        print("✅ Test session deleted")
    except Exception as e:
        print(f"Error cleaning up: {e}")

if __name__ == "__main__":
    test_dynamodb_display()