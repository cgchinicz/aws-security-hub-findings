#!/usr/bin/env python3
"""
Test script for workflow status update functionality.
This script tests the SecurityHubProcessor.update_workflow_status method.
"""

import json
import sys
from unittest.mock import Mock, patch
from security_hub_processor import SecurityHubProcessor

def test_update_workflow_status():
    """Test the update_workflow_status method with mocked AWS calls."""
    
    print("Testing SecurityHubProcessor.update_workflow_status...")
    
    # Initialize processor
    processor = SecurityHubProcessor()
    
    # Test data
    test_finding_id = "arn:aws:securityhub:us-east-1:123456789012:subscription/aws-foundational-security-standard/v/1.0.0/S3.1/finding/12345678-1234-1234-1234-123456789012"
    test_status = "RESOLVED"
    
    # Mock the Security Hub client
    with patch.object(processor, 'security_hub') as mock_client:
        # Mock successful response
        mock_client.batch_update_findings.return_value = {
            'ProcessedFindings': [
                {
                    'Id': test_finding_id,
                    'ProductArn': 'arn:aws:securityhub:us-east-1::product/aws/securityhub'
                }
            ],
            'UnprocessedFindings': []
        }
        
        # Test successful update
        result = processor.update_workflow_status(test_finding_id, test_status)
        
        print(f"Result: {json.dumps(result, indent=2)}")
        
        # Verify the result
        assert result['success'] == True
        assert result['newStatus'] == test_status
        assert result['findingId'] == test_finding_id
        
        # Verify the API was called correctly
        mock_client.batch_update_findings.assert_called_once()
        call_args = mock_client.batch_update_findings.call_args[1]
        
        assert len(call_args['FindingIdentifiers']) == 1
        assert call_args['FindingIdentifiers'][0]['Id'] == test_finding_id
        assert call_args['Workflow']['Status'] == test_status
        
        print("✅ Test passed: Successful workflow status update")
    
    # Test invalid status
    result = processor.update_workflow_status(test_finding_id, "INVALID_STATUS")
    assert result['success'] == False
    assert 'Invalid workflow status' in result['error']
    print("✅ Test passed: Invalid status validation")
    
    # Test empty finding ID
    result = processor.update_workflow_status("", test_status)
    assert result['success'] == False
    assert 'Finding ID is required' in result['error']
    print("✅ Test passed: Empty finding ID validation")
    
    print("\n🎉 All tests passed!")

def test_product_arn_extraction():
    """Test the _extract_product_arn_from_finding_id method."""
    
    print("\nTesting product ARN extraction...")
    
    processor = SecurityHubProcessor()
    
    # Test cases
    test_cases = [
        {
            'finding_id': 'arn:aws:securityhub:us-east-1:123456789012:subscription/aws-foundational-security-standard/v/1.0.0/S3.1/finding/12345678-1234-1234-1234-123456789012',
            'expected_product': 'arn:aws:securityhub:us-east-1:123456789012:product/aws-foundational-security-standard'
        },
        {
            'finding_id': 'arn:aws:securityhub:us-west-2:987654321098:subscription/aws-config/v/1.0.0/CONFIG_RULE/finding/abcdef12-3456-7890-abcd-ef1234567890',
            'expected_product': 'arn:aws:securityhub:us-west-2:987654321098:product/aws-config'
        }
    ]
    
    for i, test_case in enumerate(test_cases):
        result = processor._extract_product_arn_from_finding_id(test_case['finding_id'])
        print(f"Test case {i+1}:")
        print(f"  Finding ID: {test_case['finding_id']}")
        print(f"  Expected: {test_case['expected_product']}")
        print(f"  Got: {result}")
        
        assert result == test_case['expected_product'], f"Test case {i+1} failed"
        print(f"  ✅ Passed")
    
    print("\n🎉 Product ARN extraction tests passed!")

if __name__ == '__main__':
    try:
        test_update_workflow_status()
        test_product_arn_extraction()
        print("\n🚀 All tests completed successfully!")
    except Exception as e:
        print(f"\n❌ Test failed: {str(e)}")
        sys.exit(1)