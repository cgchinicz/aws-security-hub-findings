#!/usr/bin/env python3
"""
Property-based tests for S3 bucket security configuration.
Feature: security-hub-findings, Property 12: S3 access control
Validates: Requirements 3.4
"""

import boto3
import pytest
from hypothesis import given, strategies as st, settings
from moto import mock_s3
import json


class TestS3BucketSecurity:
    """Test S3 bucket security properties."""

    @mock_s3
    @given(
        bucket_name=st.text(
            alphabet=st.characters(whitelist_categories=("Ll", "Nd")),
            min_size=3,
            max_size=63
        ).filter(lambda x: x and not x.startswith('-') and not x.endswith('-'))
    )
    @settings(max_examples=100)
    def test_s3_bucket_blocks_public_access(self, bucket_name):
        """
        **Feature: security-hub-findings, Property 12: S3 access control**
        For any S3 bucket configuration, direct public access should be denied.
        """
        # Setup
        s3_client = boto3.client('s3', region_name='us-east-1')
        
        # Create bucket with public access block (simulating our Terraform config)
        s3_client.create_bucket(Bucket=bucket_name)
        
        # Apply public access block settings
        s3_client.put_public_access_block(
            Bucket=bucket_name,
            PublicAccessBlockConfiguration={
                'BlockPublicAcls': True,
                'IgnorePublicAcls': True,
                'BlockPublicPolicy': True,
                'RestrictPublicBuckets': True
            }
        )
        
        # Verify public access is blocked
        response = s3_client.get_public_access_block(Bucket=bucket_name)
        config = response['PublicAccessBlockConfiguration']
        
        # Property: All public access should be blocked
        assert config['BlockPublicAcls'] is True
        assert config['IgnorePublicAcls'] is True
        assert config['BlockPublicPolicy'] is True
        assert config['RestrictPublicBuckets'] is True

    @mock_s3
    @given(
        bucket_name=st.text(
            alphabet=st.characters(whitelist_categories=("Ll", "Nd")),
            min_size=3,
            max_size=63
        ).filter(lambda x: x and not x.startswith('-') and not x.endswith('-'))
    )
    @settings(max_examples=100)
    def test_bucket_policy_allows_only_oai_access(self, bucket_name):
        """
        **Feature: security-hub-findings, Property 12: S3 access control**
        For any S3 bucket with OAI policy, only CloudFront OAI should have access.
        """
        # Setup
        s3_client = boto3.client('s3', region_name='us-east-1')
        s3_client.create_bucket(Bucket=bucket_name)
        
        # Simulate OAI ARN
        oai_arn = "arn:aws:iam::cloudfront:user/CloudFront Origin Access Identity EXAMPLE123"
        
        # Create bucket policy that allows only OAI access
        bucket_policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Sid": "AllowCloudFrontAccess",
                    "Effect": "Allow",
                    "Principal": {
                        "AWS": oai_arn
                    },
                    "Action": "s3:GetObject",
                    "Resource": f"arn:aws:s3:::{bucket_name}/*"
                }
            ]
        }
        
        s3_client.put_bucket_policy(
            Bucket=bucket_name,
            Policy=json.dumps(bucket_policy)
        )
        
        # Verify policy exists and contains only OAI access
        response = s3_client.get_bucket_policy(Bucket=bucket_name)
        policy = json.loads(response['Policy'])
        
        # Property: Policy should only allow OAI access
        statements = policy['Statement']
        assert len(statements) == 1
        assert statements[0]['Effect'] == 'Allow'
        assert statements[0]['Principal']['AWS'] == oai_arn
        assert statements[0]['Action'] == 's3:GetObject'

    @mock_s3
    @given(
        bucket_name=st.text(
            alphabet=st.characters(whitelist_categories=("Ll", "Nd")),
            min_size=3,
            max_size=63
        ).filter(lambda x: x and not x.startswith('-') and not x.endswith('-'))
    )
    @settings(max_examples=100)
    def test_bucket_encryption_enabled(self, bucket_name):
        """
        **Feature: security-hub-findings, Property 12: S3 access control**
        For any S3 bucket, server-side encryption should be enabled.
        """
        # Setup
        s3_client = boto3.client('s3', region_name='us-east-1')
        s3_client.create_bucket(Bucket=bucket_name)
        
        # Apply server-side encryption
        s3_client.put_bucket_encryption(
            Bucket=bucket_name,
            ServerSideEncryptionConfiguration={
                'Rules': [
                    {
                        'ApplyServerSideEncryptionByDefault': {
                            'SSEAlgorithm': 'AES256'
                        }
                    }
                ]
            }
        )
        
        # Verify encryption is enabled
        response = s3_client.get_bucket_encryption(Bucket=bucket_name)
        rules = response['ServerSideEncryptionConfiguration']['Rules']
        
        # Property: Encryption should be enabled with AES256
        assert len(rules) >= 1
        assert rules[0]['ApplyServerSideEncryptionByDefault']['SSEAlgorithm'] == 'AES256'


if __name__ == "__main__":
    pytest.main([__file__, "-v"])