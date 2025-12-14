#!/usr/bin/env python3
"""
Test script to decode and validate JWT tokens from the Angular app
"""

import jwt
import json
import sys
from datetime import datetime

def decode_jwt(token):
    """Decode JWT token without verification to inspect contents"""
    try:
        # Decode without verification to see the payload
        decoded = jwt.decode(token, options={"verify_signature": False})
        print("JWT Payload:")
        print(json.dumps(decoded, indent=2, default=str))
        
        # Check expiration
        if 'exp' in decoded:
            exp_time = datetime.fromtimestamp(decoded['exp'])
            now = datetime.now()
            print(f"\nToken expires at: {exp_time}")
            print(f"Current time: {now}")
            print(f"Token expired: {exp_time < now}")
        
        # Check issuer
        if 'iss' in decoded:
            print(f"\nIssuer: {decoded['iss']}")
            
        # Check audience
        if 'aud' in decoded:
            print(f"Audience: {decoded['aud']}")
            
        return decoded
        
    except Exception as e:
        print(f"Error decoding JWT: {e}")
        return None

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python test_jwt.py <jwt_token>")
        print("\nTo get the JWT token:")
        print("1. Open browser dev tools (F12)")
        print("2. Go to Application/Storage tab")
        print("3. Look for 'security_hub_tokens' in Session Storage")
        print("4. Copy the 'access_token' value")
        sys.exit(1)
    
    token = sys.argv[1]
    decode_jwt(token)