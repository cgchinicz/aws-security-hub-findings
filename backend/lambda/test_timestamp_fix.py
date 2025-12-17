#!/usr/bin/env python3
"""
Test script to verify timestamp formatting fix
"""

import sys
import os
sys.path.append(os.path.dirname(__file__))

from security_hub_processor import SecurityHubProcessor

def test_timestamp_formatting():
    """Test the timestamp formatting with problematic timestamps from the logs."""
    processor = SecurityHubProcessor()
    
    # Test cases from the actual error logs
    test_timestamps = [
        '2025-12-11T07:26:56.274263538Z',
        '2025-12-04T08:55:19.927978363Z', 
        '2025-11-30T09:50:00.846285577Z',
        '2025-11-19T19:20:54.516360972Z',
        '2025-09-29T13:13:35.838327325Z',
        # Additional test cases
        '2025-12-17T12:00:00.123456Z',  # Normal microseconds
        '2025-12-17T12:00:00Z',         # No fractional seconds
        '2025-12-17T12:00:00.123456+00:00',  # With timezone
        None,  # None value
        '',    # Empty string
    ]
    
    print("Testing timestamp formatting fix:")
    print("=" * 50)
    
    for timestamp in test_timestamps:
        try:
            result = processor._format_timestamp(timestamp)
            print(f"✅ {timestamp} -> {result}")
        except Exception as e:
            print(f"❌ {timestamp} -> ERROR: {e}")
    
    print("\nAll tests completed!")

if __name__ == "__main__":
    test_timestamp_formatting()