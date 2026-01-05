"""
Workflow tracking module for Security Hub findings.
Handles session tracking and audit trail management in DynamoDB.
"""

import boto3
import logging
import re
from datetime import datetime, timezone
from typing import Dict, List, Any, Optional
from botocore.exceptions import ClientError

logger = logging.getLogger(__name__)


class WorkflowTracker:
    """Manages workflow tracking for Security Hub findings in DynamoDB."""
    
    def __init__(self, table_name: str = 'workflow_tracker'):
        """
        Initialize the WorkflowTracker.
        
        Args:
            table_name: Name of the DynamoDB table for workflow tracking
        """
        self.table_name = table_name
        self.dynamodb = boto3.resource('dynamodb')
        self.table = self.dynamodb.Table(table_name)
        
    def create_session(self, finding_id: str, analyst_email: str, timestamp: str) -> None:
        """
        Create a new session record for a finding.
        Only creates if no existing record exists - prevents overwriting.
        
        Args:
            finding_id: The unique finding ID extracted from ARN
            analyst_email: Email of the analyst starting the session
            timestamp: ISO timestamp when session started
            
        Raises:
            ValueError: If required parameters are missing or invalid
            ClientError: If DynamoDB operation fails
        """
        if not finding_id or not isinstance(finding_id, str):
            raise ValueError("finding_id is required and must be a string")
        
        if not analyst_email or not isinstance(analyst_email, str):
            raise ValueError("analyst_email is required and must be a string")
        
        if not timestamp or not isinstance(timestamp, str):
            raise ValueError("timestamp is required and must be a string")
        
        # Validate email format (basic validation)
        if '@' not in analyst_email:
            raise ValueError("analyst_email must be a valid email address")
        
        try:
            logger.info(f"Creating session for finding {finding_id} by analyst {analyst_email}")
            logger.info(f"DEBUG CREATE: finding_id='{finding_id}', length={len(finding_id)}")
            
            # First check if a record already exists
            existing_session = self.get_session_by_finding_id(finding_id)
            
            if existing_session:
                logger.info(f"Session already exists for finding {finding_id} - opened by {existing_session.get('opener_email')} at {existing_session.get('open_timestamp')}")
                logger.info(f"Current analyst {analyst_email} attempting to open already tracked finding - no action taken")
                return  # Do nothing - record already exists
            
            # Calculate TTL (30 days from now)
            ttl = int((datetime.now(timezone.utc).timestamp()) + (30 * 24 * 60 * 60))
            
            # Create session record
            session_record = {
                'finding_id': finding_id,
                'opener_email': analyst_email,
                'open_timestamp': timestamp,
                'resolution_timestamp': '',  # Empty until resolved
                'ttl': ttl
            }
            # Note: resolver_email is not included until the session is resolved
            # to avoid DynamoDB GSI validation errors with empty string values
            
            # Put item in DynamoDB with condition to prevent overwrite
            # This is a safety net in case of race conditions
            self.table.put_item(
                Item=session_record,
                ConditionExpression='attribute_not_exists(finding_id)'
            )
            
            logger.info(f"Successfully created session record for finding {finding_id}")
            
        except ClientError as e:
            if e.response['Error']['Code'] == 'ConditionalCheckFailedException':
                logger.info(f"Session already exists for finding {finding_id} - race condition detected, no action taken")
                return  # Record already exists, this is fine
            else:
                logger.error(f"DynamoDB error creating session for finding {finding_id}: {str(e)}")
                raise
        except Exception as e:
            logger.error(f"Unexpected error creating session for finding {finding_id}: {str(e)}")
            raise
    
    def update_session_resolution(self, finding_id: str, resolver_email: str, timestamp: str) -> None:
        """
        Update an existing session record with resolution information.
        
        Args:
            finding_id: The unique finding ID
            resolver_email: Email of the analyst resolving the finding
            timestamp: ISO timestamp when finding was resolved
            
        Raises:
            ValueError: If required parameters are missing or invalid
            ClientError: If DynamoDB operation fails
        """
        if not finding_id or not isinstance(finding_id, str):
            raise ValueError("finding_id is required and must be a string")
        
        if not resolver_email or not isinstance(resolver_email, str):
            raise ValueError("resolver_email is required and must be a string")
        
        if not timestamp or not isinstance(timestamp, str):
            raise ValueError("timestamp is required and must be a string")
        
        # Validate email format (basic validation)
        if '@' not in resolver_email:
            raise ValueError("resolver_email must be a valid email address")
        
        try:
            logger.info(f"🔍 UPDATE RESOLUTION DEBUG: Updating session resolution for finding {finding_id} by analyst {resolver_email}")
            logger.info(f"🔍 UPDATE RESOLUTION DEBUG: finding_id='{finding_id}', resolver_email='{resolver_email}', timestamp='{timestamp}'")
            
            # Update the existing record - only set resolver_email and resolution_timestamp
            # Do NOT modify opener_email or open_timestamp
            response = self.table.update_item(
                Key={'finding_id': finding_id},
                UpdateExpression='SET resolver_email = :resolver_email, resolution_timestamp = :resolution_timestamp',
                ExpressionAttributeValues={
                    ':resolver_email': resolver_email,
                    ':resolution_timestamp': timestamp
                },
                ConditionExpression='attribute_exists(finding_id)',  # Ensure record exists
                ReturnValues='ALL_NEW'
            )
            
            logger.info(f"🔍 UPDATE RESOLUTION DEBUG: Successfully updated session resolution for finding {finding_id}")
            logger.info(f"🔍 UPDATE RESOLUTION DEBUG: Updated record: {response.get('Attributes', {})}")
            
        except ClientError as e:
            if e.response['Error']['Code'] == 'ConditionalCheckFailedException':
                logger.error(f"🔍 UPDATE RESOLUTION ERROR: No existing session found for finding {finding_id} - cannot update resolution")
                raise ValueError(f"No existing session found for finding {finding_id}")
            else:
                logger.error(f"🔍 UPDATE RESOLUTION ERROR: DynamoDB error updating session resolution for finding {finding_id}: {str(e)}")
                raise
        except Exception as e:
            logger.error(f"🔍 UPDATE RESOLUTION ERROR: Unexpected error updating session resolution for finding {finding_id}: {str(e)}")
            raise
    
    def get_active_sessions(self) -> Dict[str, Dict[str, str]]:
        """
        Retrieve all active sessions (records without resolution timestamp).
        
        Returns:
            Dictionary mapping finding_id to session data for active sessions
            
        Raises:
            ClientError: If DynamoDB operation fails
        """
        try:
            logger.info("Retrieving active sessions from DynamoDB")
            
            # Scan for records where resolution_timestamp is empty
            response = self.table.scan(
                FilterExpression='attribute_not_exists(resolution_timestamp) OR resolution_timestamp = :empty',
                ExpressionAttributeValues={':empty': ''}
            )
            
            active_sessions = {}
            items = response.get('Items', [])
            
            logger.info(f"Found {len(items)} active sessions")
            
            for item in items:
                finding_id = item.get('finding_id')
                if finding_id:
                    active_sessions[finding_id] = {
                        'analystEmail': item.get('opener_email', ''),
                        'openedAt': item.get('open_timestamp', '')
                    }
            
            return active_sessions
            
        except ClientError as e:
            logger.error(f"DynamoDB error retrieving active sessions: {str(e)}")
            raise
        except Exception as e:
            logger.error(f"Unexpected error retrieving active sessions: {str(e)}")
            raise
    
    def get_session_by_finding_id(self, finding_id: str) -> Optional[Dict[str, Any]]:
        """
        Retrieve session record for a specific finding.
        
        Args:
            finding_id: The unique finding ID
            
        Returns:
            Session record dictionary or None if not found
            
        Raises:
            ValueError: If finding_id is invalid
            ClientError: If DynamoDB operation fails
        """
        if not finding_id or not isinstance(finding_id, str):
            raise ValueError("finding_id is required and must be a string")
        
        try:
            logger.info(f"Retrieving session for finding {finding_id}")
            
            response = self.table.get_item(Key={'finding_id': finding_id})
            
            if 'Item' in response:
                logger.info(f"Found session record for finding {finding_id}")
                return response['Item']
            else:
                logger.info(f"No session record found for finding {finding_id}")
                return None
                
        except ClientError as e:
            logger.error(f"DynamoDB error retrieving session for finding {finding_id}: {str(e)}")
            raise
        except Exception as e:
            logger.error(f"Unexpected error retrieving session for finding {finding_id}: {str(e)}")
            raise
    
    def extract_finding_id(self, finding_arn: str) -> str:
        """
        Extract finding ID from a Security Hub finding ARN.
        
        Args:
            finding_arn: Complete Security Hub finding ARN
            
        Returns:
            Extracted finding ID
            
        Raises:
            ValueError: If ARN format is invalid or finding ID cannot be extracted
        """
        if not finding_arn or not isinstance(finding_arn, str):
            raise ValueError("finding_arn is required and must be a string")
        
        try:
            logger.debug(f"Extracting finding ID from ARN: {finding_arn}")
            
            # Handle different ARN formats
            if finding_arn.startswith('arn:aws:securityhub:'):
                # Format 1: arn:aws:securityhub:region:account:security-control/control-id/finding/finding-id
                if '/finding/' in finding_arn:
                    finding_id = finding_arn.split('/finding/')[-1]
                    if finding_id:
                        logger.debug(f"Extracted finding ID: {finding_id}")
                        return finding_id
                
                # Format 2: arn:aws:securityhub:region:account:subscription/product/finding-id
                if '/subscription/' in finding_arn:
                    parts = finding_arn.split('/')
                    if len(parts) >= 3:
                        finding_id = parts[-1]  # Last part should be finding ID
                        if finding_id:
                            logger.debug(f"Extracted finding ID from subscription: {finding_id}")
                            return finding_id
                
                # Format 3: Direct finding ID in ARN path
                # Extract UUID-like pattern from the end of ARN
                uuid_pattern = r'([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[a-f0-9]*)'
                match = re.search(uuid_pattern, finding_arn, re.IGNORECASE)
                if match:
                    finding_id = match.group(1)
                    logger.debug(f"Extracted finding ID using UUID pattern: {finding_id}")
                    return finding_id
                
                # Format 4: Extract last segment after final slash
                if '/' in finding_arn:
                    finding_id = finding_arn.split('/')[-1]
                    if finding_id and len(finding_id) > 10:  # Reasonable minimum length
                        logger.debug(f"Extracted finding ID from last segment: {finding_id}")
                        return finding_id
            
            # If it's already a finding ID (not a full ARN), return as-is
            if not finding_arn.startswith('arn:'):
                # Validate it looks like a reasonable finding ID
                # Accept if it has dashes, underscores, or is reasonably long
                if len(finding_arn) > 10 and ('-' in finding_arn or '_' in finding_arn or len(finding_arn) > 15):
                    logger.debug(f"Using provided string as finding ID: {finding_arn}")
                    return finding_arn
            
            raise ValueError(f"Could not extract finding ID from ARN: {finding_arn}")
            
        except Exception as e:
            logger.error(f"Error extracting finding ID from ARN {finding_arn}: {str(e)}")
            raise ValueError(f"Invalid ARN format or unable to extract finding ID: {str(e)}")
    
    def ensure_audit_trail_preservation(self, finding_id: str, resolver_email: str, timestamp: str) -> None:
        """
        Ensure audit trail is preserved for resolved findings.
        This method handles both explicit session resolution and implicit resolution
        through workflow status updates.
        
        Args:
            finding_id: The unique finding ID
            resolver_email: Email of the analyst resolving the finding
            timestamp: ISO timestamp when finding was resolved
            
        Raises:
            ValueError: If required parameters are missing or invalid
            ClientError: If DynamoDB operation fails
        """
        if not finding_id or not isinstance(finding_id, str):
            raise ValueError("finding_id is required and must be a string")
        
        if not resolver_email or not isinstance(resolver_email, str):
            raise ValueError("resolver_email is required and must be a string")
        
        if not timestamp or not isinstance(timestamp, str):
            raise ValueError("timestamp is required and must be a string")
        
        # Validate email format (basic validation)
        if '@' not in resolver_email:
            raise ValueError("resolver_email must be a valid email address")
        
        try:
            logger.info(f"Ensuring audit trail preservation for finding {finding_id}")
            
            # Check if session record exists
            existing_session = self.get_session_by_finding_id(finding_id)
            
            logger.info(f"DEBUG: existing_session for {finding_id}: {existing_session}")
            
            if existing_session:
                # Update existing session with resolution data
                logger.info(f"Updating existing session with resolution data for finding {finding_id}")
                logger.info(f"DEBUG: Preserving opener_email: {existing_session.get('opener_email', 'NOT_FOUND')}")
                
                # Only update if not already resolved
                if not existing_session.get('resolver_email'):
                    self.update_session_resolution(finding_id, resolver_email, timestamp)
                else:
                    logger.info(f"Session for finding {finding_id} already resolved by {existing_session.get('resolver_email')}")
            else:
                # No existing session found - this means the finding was resolved without explicit session tracking
                # We don't create artificial audit records with fake timestamps
                logger.info(f"No existing session found for finding {finding_id} - finding resolved without explicit session tracking")
                logger.info(f"Audit trail: Finding {finding_id} was resolved by {resolver_email} at {timestamp} without prior session tracking")
            
        except ClientError as e:
            logger.error(f"DynamoDB error ensuring audit trail for finding {finding_id}: {str(e)}")
            raise
        except Exception as e:
            logger.error(f"Unexpected error ensuring audit trail for finding {finding_id}: {str(e)}")
            raise
    
    def get_audit_trail(self, finding_id: str) -> Optional[Dict[str, Any]]:
        """
        Retrieve complete audit trail for a specific finding.
        
        Args:
            finding_id: The unique finding ID
            
        Returns:
            Complete audit trail record or None if not found
            
        Raises:
            ValueError: If finding_id is invalid
            ClientError: If DynamoDB operation fails
        """
        if not finding_id or not isinstance(finding_id, str):
            raise ValueError("finding_id is required and must be a string")
        
        try:
            logger.info(f"Retrieving audit trail for finding {finding_id}")
            
            response = self.table.get_item(Key={'finding_id': finding_id})
            
            if 'Item' in response:
                audit_record = response['Item']
                logger.info(f"Found audit trail for finding {finding_id}")
                
                # Return structured audit trail
                return {
                    'finding_id': audit_record.get('finding_id'),
                    'opener_email': audit_record.get('opener_email'),
                    'open_timestamp': audit_record.get('open_timestamp'),
                    'resolver_email': audit_record.get('resolver_email'),
                    'resolution_timestamp': audit_record.get('resolution_timestamp'),
                    'is_resolved': bool(audit_record.get('resolution_timestamp', '')),
                    'ttl': audit_record.get('ttl')
                }
            else:
                logger.info(f"No audit trail found for finding {finding_id}")
                return None
                
        except ClientError as e:
            logger.error(f"DynamoDB error retrieving audit trail for finding {finding_id}: {str(e)}")
            raise
        except Exception as e:
            logger.error(f"Unexpected error retrieving audit trail for finding {finding_id}: {str(e)}")
            raise
    
    def delete_session(self, finding_id: str) -> None:
        """
        Delete a session record (for cleanup/testing purposes).
        
        Args:
            finding_id: The unique finding ID
            
        Raises:
            ValueError: If finding_id is invalid
            ClientError: If DynamoDB operation fails
        """
        if not finding_id or not isinstance(finding_id, str):
            raise ValueError("finding_id is required and must be a string")
        
        try:
            logger.info(f"Deleting session record for finding {finding_id}")
            
            self.table.delete_item(Key={'finding_id': finding_id})
            
            logger.info(f"Successfully deleted session record for finding {finding_id}")
            
        except ClientError as e:
            logger.error(f"DynamoDB error deleting session for finding {finding_id}: {str(e)}")
            raise
        except Exception as e:
            logger.error(f"Unexpected error deleting session for finding {finding_id}: {str(e)}")
            raise

    def get_all_records(self) -> List[Dict[str, Any]]:
        """
        Retrieve all records from the DynamoDB table.
        
        Returns:
            List of all records in the table
            
        Raises:
            ClientError: If DynamoDB operation fails
        """
        try:
            logger.info(f"Scanning all records from table {self.table_name}")
            
            # Use scan to get all records
            response = self.table.scan()
            items = response.get('Items', [])
            
            # Handle pagination if there are more items
            while 'LastEvaluatedKey' in response:
                logger.info("Continuing scan for more records...")
                response = self.table.scan(ExclusiveStartKey=response['LastEvaluatedKey'])
                items.extend(response.get('Items', []))
            
            logger.info(f"Successfully retrieved {len(items)} records from table {self.table_name}")
            return items
            
        except ClientError as e:
            logger.error(f"DynamoDB error scanning table {self.table_name}: {str(e)}")
            raise
        except Exception as e:
            logger.error(f"Unexpected error scanning table {self.table_name}: {str(e)}")
            raise