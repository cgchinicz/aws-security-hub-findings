"""
Security Hub data processing and formatting module.
Handles transformation of Security Hub findings for frontend consumption.
"""

import json
import logging
import boto3
from datetime import datetime
from typing import Dict, List, Any, Optional
from botocore.exceptions import ClientError

logger = logging.getLogger(__name__)

class SecurityHubProcessor:
    """Processes and formats Security Hub findings data."""
    
    def __init__(self):
        """Initialize the processor."""
        self.severity_mapping = {
            'INFORMATIONAL': 0,
            'LOW': 1,
            'MEDIUM': 2,
            'HIGH': 3,
            'CRITICAL': 4
        }
        self.security_hub = boto3.client('securityhub')
        
        # Valid workflow status values
        self.valid_workflow_statuses = ['NEW', 'NOTIFIED', 'SUPPRESSED', 'RESOLVED']
    
    def get_findings(self, query_params: Dict[str, str]) -> Dict[str, Any]:
        """
        Fetch findings from AWS Security Hub API.
        Supports fetching more than 100 findings through pagination.
        
        Args:
            query_params: Query parameters for filtering findings
            
        Returns:
            Dictionary containing findings and pagination info
        """
        try:
            # Validate and sanitize query parameters
            validated_params = self.validate_query_params(query_params)
            
            # Build filters for Security Hub API
            filters = self.build_filters(validated_params)
            
            # Determine how many results to fetch
            requested_max_results = validated_params.get('maxResults', 100)
            
            # If requesting more than 100, we need to paginate
            if requested_max_results > 100:
                return self._get_findings_paginated(filters, requested_max_results, validated_params.get('nextToken'))
            else:
                return self._get_findings_single(filters, requested_max_results, validated_params.get('nextToken'))
            
        except ClientError as e:
            error_code = e.response['Error']['Code']
            error_message = e.response['Error']['Message']
            
            logger.error(f"AWS Security Hub error: {error_code} - {error_message}")
            
            # Return error in expected format
            return {
                'findings': [],
                'count': 0,
                'totalCount': 0,
                'hasMore': False,
                'timestamp': datetime.utcnow().isoformat() + 'Z',
                'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
                'error': f'Security Hub API error: {error_message}'
            }
            
        except Exception as e:
            logger.error(f"Unexpected error fetching findings: {str(e)}")
            
            return {
                'findings': [],
                'count': 0,
                'totalCount': 0,
                'hasMore': False,
                'timestamp': datetime.utcnow().isoformat() + 'Z',
                'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
                'error': f'Internal error: {str(e)}'
            }

    def _get_findings_single(self, filters: Dict[str, Any], max_results: int, next_token: str = None) -> Dict[str, Any]:
        """Fetch findings with a single API call (max 100 results)."""
        
        # Prepare API call parameters
        api_params = {
            'MaxResults': max_results
        }
        
        # Add filters if any
        if filters:
            api_params['Filters'] = filters
        
        # Add pagination token if provided
        if next_token:
            api_params['NextToken'] = next_token
        
        logger.info(f"Calling Security Hub get_findings with params: {json.dumps(api_params, default=str)}")
        
        # Call Security Hub API
        response = self.security_hub.get_findings(**api_params)
        
        logger.info(f"Security Hub API returned {len(response.get('Findings', []))} findings")
        
        # Process the findings
        raw_findings = response.get('Findings', [])
        processed_findings = self.process_findings(raw_findings)
        
        logger.info(f"Processed {len(processed_findings)} findings successfully")
        
        # Build response
        result = {
            'findings': processed_findings,
            'count': len(processed_findings),
            'totalCount': len(processed_findings),
            'timestamp': datetime.utcnow().isoformat() + 'Z',
            'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        }
        
        # Add pagination token if present
        if 'NextToken' in response:
            result['nextToken'] = response['NextToken']
            result['hasMore'] = True
        else:
            result['hasMore'] = False
        
        return result

    def _get_findings_paginated(self, filters: Dict[str, Any], max_results: int, next_token: str = None) -> Dict[str, Any]:
        """Fetch findings with multiple API calls to get more than 100 results."""
        
        all_findings = []
        current_token = next_token
        remaining_results = max_results
        
        logger.info(f"Fetching {max_results} findings through pagination")
        
        while remaining_results > 0:
            # Determine how many to fetch in this batch (max 100 per API call)
            batch_size = min(remaining_results, 100)
            
            # Prepare API call parameters
            api_params = {
                'MaxResults': batch_size
            }
            
            # Add filters if any
            if filters:
                api_params['Filters'] = filters
            
            # Add pagination token if provided
            if current_token:
                api_params['NextToken'] = current_token
            
            logger.info(f"Calling Security Hub get_findings (batch) with params: {json.dumps(api_params, default=str)}")
            
            # Call Security Hub API
            response = self.security_hub.get_findings(**api_params)
            
            # Get findings from this batch
            batch_findings = response.get('Findings', [])
            logger.info(f"Security Hub API returned {len(batch_findings)} findings in this batch")
            
            # Add to our collection
            all_findings.extend(batch_findings)
            remaining_results -= len(batch_findings)
            
            # Check if there are more results
            if 'NextToken' in response:
                current_token = response['NextToken']
                
                # If we got fewer findings than requested in this batch, 
                # it means we've reached the end
                if len(batch_findings) < batch_size:
                    logger.info("Reached end of available findings")
                    break
            else:
                # No more results available
                logger.info("No more findings available")
                break
        
        # Process all findings
        processed_findings = self.process_findings(all_findings)
        
        logger.info(f"Processed {len(processed_findings)} findings successfully through pagination")
        
        # Build response
        result = {
            'findings': processed_findings,
            'count': len(processed_findings),
            'totalCount': len(processed_findings),
            'timestamp': datetime.utcnow().isoformat() + 'Z',
            'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        }
        
        # Add pagination info
        if current_token and remaining_results <= 0:
            # We fetched the requested amount but there might be more
            result['nextToken'] = current_token
            result['hasMore'] = True
        else:
            result['hasMore'] = False
        
        return result

    def process_findings(self, findings: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Process and format Security Hub findings for frontend consumption.
        
        Args:
            findings: Raw Security Hub findings from AWS API
            
        Returns:
            List of processed findings with consistent structure
        """
        processed = []
        
        for finding in findings:
            try:
                processed_finding = self._process_single_finding(finding)
                if processed_finding:
                    processed.append(processed_finding)
            except Exception as e:
                logger.warning(f"Error processing finding {finding.get('Id', 'unknown')}: {str(e)}")
                continue
        
        return processed
    
    def _process_single_finding(self, finding: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Process a single Security Hub finding."""
        if not finding:
            return None
        
        return {
            # Basic fields (existing)
            'Id': self._extract_finding_id(finding),
            'Title': self._extract_title(finding),
            'Severity': self._extract_severity(finding),
            'WorkflowStatus': self._extract_workflow_status(finding),
            'RecordState': self._extract_record_state(finding),
            'Region': self._extract_region(finding),
            'AccountId': self._extract_account_id(finding),
            'Product': self._extract_product_name(finding),
            'Resource': self._extract_primary_resource(finding),
            'ComplianceStatus': self._extract_compliance_status(finding),
            'UpdatedAt': self._format_timestamp(finding.get('UpdatedAt')),
            'CreatedAt': self._format_timestamp(finding.get('CreatedAt')),
            'Description': self._extract_description(finding),
            'Remediation': self._extract_remediation(finding),
            'Resources': self._extract_all_resources(finding),
            
            # Additional detailed fields
            'AwsAccountName': finding.get('AwsAccountName', ''),
            'CompanyName': finding.get('CompanyName', ''),
            'ProcessedAt': self._format_timestamp(finding.get('ProcessedAt')),
            'GeneratorId': finding.get('GeneratorId', ''),
            'ProductArn': finding.get('ProductArn', ''),
            'SchemaVersion': finding.get('SchemaVersion', ''),
            'SourceUrl': finding.get('SourceUrl', ''),
            'Types': finding.get('Types', []),
            'WorkflowState': finding.get('WorkflowState', ''),
            
            # Finding Provider Fields
            'FindingProviderFields': self._extract_finding_provider_fields(finding),
            
            # Product Fields
            'ProductFields': self._extract_product_fields(finding),
            
            # Workflow details
            'Workflow': self._extract_workflow_details(finding),
            
            # Compliance details
            'Compliance': self._extract_compliance_details(finding)
        }
    
    def _extract_finding_id(self, finding: Dict[str, Any]) -> str:
        """Extract finding ID."""
        return finding.get('Id', '')
    
    def _extract_title(self, finding: Dict[str, Any]) -> str:
        """Extract finding title."""
        return finding.get('Title', 'No title available')
    
    def _extract_severity(self, finding: Dict[str, Any]) -> Dict[str, Any]:
        """Extract and normalize severity information."""
        severity = finding.get('Severity', {})
        
        # Handle cases where severity might not be a dict
        if not isinstance(severity, dict):
            severity = {}
            
        label = severity.get('Label', 'UNKNOWN')
        
        # Handle cases where label might not be a string
        if not isinstance(label, str):
            label = 'UNKNOWN'
        else:
            label = label.upper()
        
        return {
            'Label': label,
            'Normalized': severity.get('Normalized', self.severity_mapping.get(label, 0)),
            'Priority': self.severity_mapping.get(label, 0)
        }
    
    def _extract_workflow_status(self, finding: Dict[str, Any]) -> str:
        """Extract workflow status."""
        workflow = finding.get('Workflow', {})
        return workflow.get('Status', 'NEW').upper()
    
    def _extract_record_state(self, finding: Dict[str, Any]) -> str:
        """Extract record state."""
        return finding.get('RecordState', 'ACTIVE').upper()
    
    def _extract_region(self, finding: Dict[str, Any]) -> str:
        """Extract AWS region."""
        return finding.get('Region', 'unknown')
    
    def _extract_account_id(self, finding: Dict[str, Any]) -> str:
        """Extract AWS account ID."""
        return finding.get('AwsAccountId', 'unknown')
    
    def _extract_product_name(self, finding: Dict[str, Any]) -> str:
        """Extract and format product name from finding."""
        # Try ProductName first
        product_name = finding.get('ProductName')
        if product_name:
            return product_name
        
        # Fall back to parsing ProductArn
        product_arn = finding.get('ProductArn', '')
        
        if 'iam-access-analyzer' in product_arn.lower():
            return 'IAM Access Analyzer'
        elif 'guardduty' in product_arn.lower():
            return 'GuardDuty'
        elif 'inspector' in product_arn.lower():
            return 'Inspector'
        elif 'config' in product_arn.lower():
            return 'Config'
        elif 'security-hub' in product_arn.lower():
            return 'Security Hub'
        elif 'macie' in product_arn.lower():
            return 'Macie'
        else:
            # Extract service name from ARN if possible
            try:
                arn_parts = product_arn.split(':')
                if len(arn_parts) >= 6:
                    service_part = arn_parts[5].split('/')
                    if service_part:
                        return service_part[0].title()
            except Exception:
                pass
            
            return 'Unknown Service'
    
    def _extract_primary_resource(self, finding: Dict[str, Any]) -> str:
        """Extract primary resource identifier from finding."""
        resources = finding.get('Resources', [])
        if resources and len(resources) > 0:
            primary_resource = resources[0]
            resource_id = primary_resource.get('Id', '')
            
            # Handle empty resource IDs
            if not resource_id:
                return 'No resource ID specified'
            
            # Shorten long ARNs for display
            if len(resource_id) > 60:
                return f"{resource_id[:30]}...{resource_id[-27:]}"
            
            return resource_id
        
        return 'No resource specified'
    
    def _extract_all_resources(self, finding: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Extract all resources from finding."""
        resources = finding.get('Resources', [])
        processed_resources = []
        
        for resource in resources:
            processed_resource = {
                'Id': resource.get('Id', ''),
                'Type': resource.get('Type', ''),
                'Region': resource.get('Region', ''),
                'Partition': resource.get('Partition', 'aws'),
                'Details': resource.get('Details', {}),
                'Tags': resource.get('Tags', {})
            }
            processed_resources.append(processed_resource)
        
        return processed_resources
    
    def _extract_finding_provider_fields(self, finding: Dict[str, Any]) -> Dict[str, Any]:
        """Extract finding provider fields."""
        provider_fields = finding.get('FindingProviderFields', {})
        return {
            'Types': provider_fields.get('Types', []),
            'Severity': provider_fields.get('Severity', {}),
            'Confidence': provider_fields.get('Confidence'),
            'Criticality': provider_fields.get('Criticality'),
            'RelatedFindings': provider_fields.get('RelatedFindings', [])
        }
    
    def _extract_product_fields(self, finding: Dict[str, Any]) -> Dict[str, Any]:
        """Extract product fields."""
        return finding.get('ProductFields', {})
    
    def _extract_workflow_details(self, finding: Dict[str, Any]) -> Dict[str, Any]:
        """Extract detailed workflow information."""
        workflow = finding.get('Workflow', {})
        return {
            'Status': workflow.get('Status', ''),
            'State': finding.get('WorkflowState', '')
        }
    
    def _extract_compliance_details(self, finding: Dict[str, Any]) -> Dict[str, Any]:
        """Extract detailed compliance information."""
        compliance = finding.get('Compliance', {})
        return {
            'Status': compliance.get('Status', 'NOT_AVAILABLE'),
            'RelatedRequirements': compliance.get('RelatedRequirements', []),
            'StatusReasons': compliance.get('StatusReasons', [])
        }
    
    def _extract_compliance_status(self, finding: Dict[str, Any]) -> str:
        """Extract compliance status from finding."""
        compliance = finding.get('Compliance', {})
        status = compliance.get('Status', 'NOT_AVAILABLE')
        return status.upper()
    
    def _extract_description(self, finding: Dict[str, Any]) -> str:
        """Extract finding description."""
        description = finding.get('Description', '')
        
        # Handle None values
        if description is None:
            description = ''
        
        # Truncate very long descriptions
        if len(description) > 500:
            return f"{description[:497]}..."
        
        return description
    
    def _extract_remediation(self, finding: Dict[str, Any]) -> Dict[str, Any]:
        """Extract remediation information from finding."""
        remediation = finding.get('Remediation', {})
        recommendation = remediation.get('Recommendation', {})
        
        return {
            'Text': recommendation.get('Text', ''),
            'Url': recommendation.get('Url', ''),
            'Available': bool(recommendation.get('Text') or recommendation.get('Url'))
        }
    
    def _format_timestamp(self, timestamp: Optional[str]) -> str:
        """Format timestamp for display."""
        if not timestamp:
            return ''
        
        try:
            # Handle different timestamp formats and precision issues
            timestamp_str = str(timestamp)
            
            # Handle high-precision timestamps by truncating to microseconds
            if timestamp_str.endswith('Z'):
                # Remove 'Z' and handle precision
                base_timestamp = timestamp_str[:-1]
                if '.' in base_timestamp:
                    date_part, fraction_part = base_timestamp.split('.')
                    # Truncate to 6 digits (microseconds) if longer
                    if len(fraction_part) > 6:
                        fraction_part = fraction_part[:6]
                    base_timestamp = f"{date_part}.{fraction_part}"
                
                # Add timezone info
                timestamp_str = base_timestamp + '+00:00'
            elif '+' in timestamp_str:
                # Handle timezone-aware timestamps with high precision
                if '.' in timestamp_str:
                    parts = timestamp_str.split('+')
                    if len(parts) == 2:
                        date_part = parts[0]
                        tz_part = parts[1]
                        if '.' in date_part:
                            date_base, fraction_part = date_part.split('.')
                            # Truncate to 6 digits (microseconds) if longer
                            if len(fraction_part) > 6:
                                fraction_part = fraction_part[:6]
                            timestamp_str = f"{date_base}.{fraction_part}+{tz_part}"
            else:
                # Handle timestamps without timezone info
                if '.' in timestamp_str:
                    date_part, fraction_part = timestamp_str.split('.')
                    # Truncate to 6 digits (microseconds) if longer
                    if len(fraction_part) > 6:
                        fraction_part = fraction_part[:6]
                    timestamp_str = f"{date_part}.{fraction_part}+00:00"
                else:
                    timestamp_str = timestamp_str + '+00:00'
            
            # Parse the cleaned timestamp
            dt = datetime.fromisoformat(timestamp_str)
            
            now = datetime.utcnow().replace(tzinfo=dt.tzinfo)
            diff = now - dt
            
            days = diff.days
            hours = diff.seconds // 3600
            
            if days == 0:
                if hours == 0:
                    return 'Less than 1 hour ago'
                elif hours == 1:
                    return '1 hour ago'
                else:
                    return f'{hours} hours ago'
            elif days == 1:
                return '1 day ago'
            elif days < 30:
                return f'{days} days ago'
            elif days < 365:
                months = days // 30
                return f'{months} month{"s" if months > 1 else ""} ago'
            else:
                years = days // 365
                return f'{years} year{"s" if years > 1 else ""} ago'
                
        except Exception as e:
            logger.warning(f"Error formatting timestamp {timestamp}: {str(e)}")
            # Return a simplified version of the timestamp as fallback
            try:
                # Try to extract just the date part
                if isinstance(timestamp, str) and len(timestamp) >= 10:
                    return timestamp[:10]  # Return YYYY-MM-DD
                return str(timestamp)
            except:
                return 'Unknown date'
    
    def build_filters(self, query_params: Dict[str, str]) -> Dict[str, Any]:
        """Build Security Hub API filters from query parameters."""
        filters = {}
        
        # Severity filter
        if 'severity' in query_params:
            severity_values = [s.strip().upper() for s in query_params['severity'].split(',')]
            filters['SeverityLabel'] = [
                {'Value': s, 'Comparison': 'EQUALS'} for s in severity_values
            ]
        
        # Workflow status filter
        if 'workflowStatus' in query_params:
            status_values = [s.strip().upper() for s in query_params['workflowStatus'].split(',')]
            filters['WorkflowStatus'] = [
                {'Value': s, 'Comparison': 'EQUALS'} for s in status_values
            ]
        
        # Record state filter
        if 'recordState' in query_params:
            state_values = [s.strip().upper() for s in query_params['recordState'].split(',')]
            filters['RecordState'] = [
                {'Value': s, 'Comparison': 'EQUALS'} for s in state_values
            ]
        
        # Product filter
        if 'product' in query_params:
            product_values = [p.strip() for p in query_params['product'].split(',')]
            filters['ProductName'] = [
                {'Value': p, 'Comparison': 'EQUALS'} for p in product_values
            ]
        
        # Region filter
        if 'region' in query_params:
            region_values = [r.strip() for r in query_params['region'].split(',')]
            filters['Region'] = [
                {'Value': r, 'Comparison': 'EQUALS'} for r in region_values
            ]
        
        # Compliance status filter
        if 'complianceStatus' in query_params:
            compliance_values = [c.strip().upper() for c in query_params['complianceStatus'].split(',')]
            filters['ComplianceStatus'] = [
                {'Value': c, 'Comparison': 'EQUALS'} for c in compliance_values
            ]
        
        # Date range filter (last N days)
        if 'lastDays' in query_params:
            try:
                days = int(query_params['lastDays'])
                if days > 0:
                    from_date = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
                    from_date = from_date.replace(day=from_date.day - days)
                    
                    filters['UpdatedAt'] = [{
                        'DateRange': {
                            'Value': days,
                            'Unit': 'DAYS'
                        }
                    }]
            except ValueError:
                logger.warning(f"Invalid lastDays parameter: {query_params['lastDays']}")
        
        return filters
    
    def validate_query_params(self, query_params: Dict[str, str]) -> Dict[str, Any]:
        """Validate and sanitize query parameters."""
        validated = {}
        
        # Validate maxResults
        max_results = query_params.get('maxResults', '100')
        try:
            validated['maxResults'] = min(max(int(max_results), 1), 200)
        except ValueError:
            validated['maxResults'] = 100
        
        # Validate nextToken
        next_token = query_params.get('nextToken')
        if next_token and len(next_token) <= 1000:  # Reasonable token length limit
            validated['nextToken'] = next_token
        
        # Pass through other valid parameters
        valid_params = [
            'severity', 'workflowStatus', 'recordState', 
            'product', 'region', 'complianceStatus', 'lastDays'
        ]
        
        for param in valid_params:
            if param in query_params:
                validated[param] = query_params[param]
        
        return validated
    
    def enrich_findings_with_sessions(self, findings_response: Dict[str, Any], workflow_tracker) -> Dict[str, Any]:
        """
        Enrich findings response with active session data.
        
        Args:
            findings_response: The response from get_findings containing findings list
            workflow_tracker: WorkflowTracker instance for session data
            
        Returns:
            Enhanced findings response with session data included
        """
        try:
            logger.info("Enriching findings with session data")
            
            # Get active sessions from workflow tracker
            active_sessions = workflow_tracker.get_active_sessions()
            logger.info(f"Found {len(active_sessions)} active sessions")
            
            # Make a copy of the findings response to avoid modifying the original
            enriched_response = findings_response.copy()
            findings_list = enriched_response.get('findings', [])
            
            # Enrich each finding with session data
            for finding in findings_list:
                finding_id = finding.get('Id', '')
                
                # Extract finding ID from ARN if needed
                try:
                    extracted_finding_id = workflow_tracker.extract_finding_id(finding_id)
                    
                    # Check if this finding has an active session
                    if extracted_finding_id in active_sessions:
                        session_data = active_sessions[extracted_finding_id]
                        finding['activeSession'] = {
                            'analystEmail': session_data.get('analystEmail', ''),
                            'openedAt': session_data.get('openedAt', '')
                        }
                        logger.debug(f"Added session data for finding {extracted_finding_id}")
                    else:
                        # No active session for this finding
                        finding['activeSession'] = None
                        
                except Exception as e:
                    logger.warning(f"Error processing session data for finding {finding_id}: {str(e)}")
                    # Set to None if there's an error processing this finding's session data
                    finding['activeSession'] = None
            
            logger.info(f"Successfully enriched {len(findings_list)} findings with session data")
            return enriched_response
            
        except Exception as e:
            logger.error(f"Error enriching findings with session data: {str(e)}")
            # Return original response if enrichment fails completely
            return findings_response

    def get_finding_by_id(self, finding_id: str) -> Dict[str, Any]:
        """
        Get a specific finding by its ID from Security Hub.
        
        Args:
            finding_id: The unique finding ID to search for
            
        Returns:
            Dictionary containing the finding data or error information
        """
        try:
            logger.info(f"Fetching specific finding by ID: {finding_id}")
            
            # Call Security Hub API to get the specific finding
            response = self.security_hub.get_findings(
                Filters={
                    'Id': [{'Value': finding_id, 'Comparison': 'EQUALS'}]
                },
                MaxResults=1
            )
            
            findings = response.get('Findings', [])
            
            if not findings:
                logger.warning(f"Finding not found: {finding_id}")
                return {
                    'finding': None,
                    'found': False,
                    'timestamp': datetime.utcnow().isoformat() + 'Z',
                    'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
                    'message': f'Finding with ID {finding_id} not found'
                }
            
            # Process the single finding
            raw_finding = findings[0]
            processed_finding = self._process_single_finding(raw_finding)
            
            logger.info(f"Successfully retrieved finding: {finding_id}")
            
            return {
                'finding': processed_finding,
                'found': True,
                'timestamp': datetime.utcnow().isoformat() + 'Z',
                'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
            }
            
        except ClientError as e:
            error_message = self._extract_error_message(e)
            logger.error(f"Security Hub API error fetching finding {finding_id}: {error_message}")
            return {
                'finding': None,
                'found': False,
                'timestamp': datetime.utcnow().isoformat() + 'Z',
                'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
                'error': f'Security Hub API error: {error_message}'
            }
        except Exception as e:
            logger.error(f"Unexpected error fetching finding {finding_id}: {str(e)}")
            return {
                'finding': None,
                'found': False,
                'timestamp': datetime.utcnow().isoformat() + 'Z',
                'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
                'error': f'Internal error: {str(e)}'
            }

    def find_by_partial_id(self, partial_id: str) -> Dict[str, Any]:
        """
        Find a finding by partial ID (e.g., UUID part of the ARN).
        This method searches for findings that contain the partial ID.
        
        Args:
            partial_id: Partial finding ID to search for
            
        Returns:
            Dictionary containing the finding data or error information
        """
        try:
            logger.info(f"Searching for finding by partial ID: {partial_id}")
            
            # Get recent findings and search for one that contains the partial ID
            response = self.security_hub.get_findings(
                MaxResults=100  # Search through recent findings
            )
            
            findings = response.get('Findings', [])
            logger.info(f"Searching through {len(findings)} findings for partial ID: {partial_id}")
            
            # Look for a finding whose ID contains the partial ID
            for finding in findings:
                finding_id = finding.get('Id', '')
                if partial_id in finding_id:
                    logger.info(f"Found matching finding: {finding_id}")
                    
                    # Process the single finding
                    processed_finding = self._process_single_finding(finding)
                    
                    return {
                        'finding': processed_finding,
                        'found': True,
                        'timestamp': datetime.utcnow().isoformat() + 'Z',
                        'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
                    }
            
            logger.warning(f"No finding found containing partial ID: {partial_id}")
            return {
                'finding': None,
                'found': False,
                'timestamp': datetime.utcnow().isoformat() + 'Z',
                'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
                'message': f'No finding found containing partial ID: {partial_id}'
            }
            
        except ClientError as e:
            error_message = self._extract_error_message(e)
            logger.error(f"Security Hub API error searching for partial ID {partial_id}: {error_message}")
            return {
                'finding': None,
                'found': False,
                'timestamp': datetime.utcnow().isoformat() + 'Z',
                'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
                'error': f'Security Hub API error: {error_message}'
            }
        except Exception as e:
            logger.error(f"Unexpected error searching for partial ID {partial_id}: {str(e)}")
            return {
                'finding': None,
                'found': False,
                'timestamp': datetime.utcnow().isoformat() + 'Z',
                'requestId': f"req-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
                'error': f'Internal error: {str(e)}'
            }

    def update_workflow_status(self, finding_id: str, workflow_status: str) -> Dict[str, Any]:
        """
        Update the workflow status of a Security Hub finding.
        
        Args:
            finding_id: The ID of the finding to update
            workflow_status: New workflow status (NEW, NOTIFIED, SUPPRESSED, RESOLVED)
            
        Returns:
            Dictionary containing success status and message
        """
        try:
            # Validate workflow status
            if workflow_status.upper() not in self.valid_workflow_statuses:
                return {
                    'success': False,
                    'error': f'Invalid workflow status. Must be one of: {", ".join(self.valid_workflow_statuses)}'
                }
            
            # Validate finding ID format
            if not finding_id or not isinstance(finding_id, str):
                return {
                    'success': False,
                    'error': 'Finding ID is required and must be a string'
                }
            
            logger.info(f"Updating workflow status for finding {finding_id} to {workflow_status.upper()}")
            
            # Extract product ARN
            product_arn = self._extract_product_arn_from_finding_id(finding_id)
            if not product_arn:
                logger.error(f"Could not extract product ARN for finding {finding_id}")
                return {
                    'success': False,
                    'error': 'Could not determine product ARN for finding'
                }
            
            logger.info(f"Using product ARN: {product_arn}")
            
            # First, verify the finding exists and get its current state
            try:
                logger.info(f"Verifying finding exists: {finding_id}")
                verify_response = self.security_hub.get_findings(
                    Filters={
                        'Id': [{'Value': finding_id, 'Comparison': 'EQUALS'}]
                    },
                    MaxResults=1
                )
                
                findings = verify_response.get('Findings', [])
                if not findings:
                    logger.error(f"Finding not found: {finding_id}")
                    return {
                        'success': False,
                        'error': 'Finding not found. It may have been archived or deleted.'
                    }
                
                current_finding = findings[0]
                current_status = current_finding.get('Workflow', {}).get('Status', 'UNKNOWN')
                current_record_state = current_finding.get('RecordState', 'UNKNOWN')
                actual_product_arn = current_finding.get('ProductArn', '')
                
                logger.info(f"Found finding - Current status: {current_status}, Record state: {current_record_state}")
                logger.info(f"Actual product ARN from finding: {actual_product_arn}")
                
                # Use the actual product ARN from the finding if available
                if actual_product_arn:
                    product_arn = actual_product_arn
                    logger.info(f"Using actual product ARN: {product_arn}")
                
                # Check if the finding is in ARCHIVED state
                if current_record_state == 'ARCHIVED':
                    logger.warning(f"Finding is archived: {finding_id}")
                    return {
                        'success': False,
                        'error': 'Cannot update workflow status of archived finding'
                    }
                
            except Exception as verify_error:
                logger.error(f"Error verifying finding existence: {str(verify_error)}")
                # Continue with the update attempt anyway
            
            # Call Security Hub API to update workflow status
            update_request = {
                'FindingIdentifiers': [
                    {
                        'Id': finding_id,
                        'ProductArn': product_arn
                    }
                ],
                'Workflow': {
                    'Status': workflow_status.upper()
                }
            }
            
            logger.info(f"Calling batch_update_findings with: {json.dumps(update_request, default=str)}")
            
            response = self.security_hub.batch_update_findings(**update_request)
            
            logger.info(f"batch_update_findings response: {json.dumps(response, default=str)}")
            
            # Check if update was successful
            processed_findings = response.get('ProcessedFindings', [])
            unprocessed_findings = response.get('UnprocessedFindings', [])
            
            logger.info(f"Processed findings: {len(processed_findings)}, Unprocessed findings: {len(unprocessed_findings)}")
            
            if unprocessed_findings:
                error_msg = unprocessed_findings[0].get('ErrorMessage', 'Unknown error')
                error_code = unprocessed_findings[0].get('ErrorCode', 'Unknown error code')
                logger.error(f"Failed to update finding {finding_id}: {error_code} - {error_msg}")
                return {
                    'success': False,
                    'error': f'Failed to update finding: {error_code} - {error_msg}'
                }
            
            if processed_findings:
                logger.info(f"Successfully updated workflow status for finding {finding_id} to {workflow_status.upper()}")
                return {
                    'success': True,
                    'message': f'Workflow status updated to {workflow_status.upper()}',
                    'findingId': finding_id,
                    'newStatus': workflow_status.upper()
                }
            
            logger.warning(f"No findings were processed or unprocessed for finding {finding_id}")
            return {
                'success': False,
                'error': 'No findings were processed'
            }
            
        except ClientError as e:
            error_code = e.response['Error']['Code']
            error_message = e.response['Error']['Message']
            
            logger.error(f"AWS Security Hub error updating finding {finding_id}: {error_code} - {error_message}")
            
            return {
                'success': False,
                'error': f'Security Hub API error: {error_message}'
            }
            
        except Exception as e:
            logger.error(f"Unexpected error updating finding {finding_id}: {str(e)}")
            
            return {
                'success': False,
                'error': f'Internal error: {str(e)}'
            }
    
    def _extract_product_arn_from_finding_id(self, finding_id: str) -> str:
        """
        Extract product ARN from finding ID.
        Security Hub finding IDs can have different formats depending on the source.
        """
        try:
            logger.info(f"Extracting product ARN from finding ID: {finding_id}")
            
            if finding_id.startswith('arn:aws:securityhub:'):
                parts = finding_id.split('/')
                logger.info(f"Finding ID parts: {parts}")
                
                if len(parts) >= 2:
                    # Get the base ARN part (before the first /)
                    base_arn = parts[0]  # arn:aws:securityhub:region:account:subscription or security-control
                    
                    # Extract region and account from base ARN
                    base_parts = base_arn.split(':')
                    logger.info(f"Base ARN parts: {base_parts}")
                    
                    if len(base_parts) >= 6:
                        region = base_parts[3]
                        account = base_parts[4]
                        finding_type = base_parts[5]  # subscription or security-control
                        
                        logger.info(f"Region: {region}, Account: {account}, Type: {finding_type}")
                        
                        # Handle different finding ID formats
                        if finding_type == 'subscription':
                            # Format: arn:aws:securityhub:region:account:subscription/product-name/...
                            product_name = parts[1]
                            product_arn = f"arn:aws:securityhub:{region}:{account}:product/{product_name}"
                        elif finding_type == 'security-control':
                            # Format: arn:aws:securityhub:region:account:security-control/control-id/finding/finding-id
                            # For security controls, the product is typically the AWS Security Hub itself
                            product_arn = f"arn:aws:securityhub:{region}:{account}:product/aws-securityhub"
                        else:
                            logger.warning(f"Unknown finding type: {finding_type}")
                            # Try using the finding type as product name
                            product_arn = f"arn:aws:securityhub:{region}:{account}:product/{finding_type}"
                        
                        logger.info(f"Constructed product ARN: {product_arn}")
                        return product_arn
            
            # Fallback: try to get product ARN by fetching the finding
            logger.warning(f"Could not extract product ARN from finding ID {finding_id}, attempting to fetch finding details")
            
            response = self.security_hub.get_findings(
                Filters={
                    'Id': [{'Value': finding_id, 'Comparison': 'EQUALS'}]
                },
                MaxResults=1
            )
            
            findings = response.get('Findings', [])
            if findings:
                product_arn = findings[0].get('ProductArn', '')
                logger.info(f"Retrieved product ARN from API: {product_arn}")
                return product_arn
            else:
                logger.error(f"Finding not found when trying to retrieve product ARN for: {finding_id}")
            
            logger.error(f"Could not determine product ARN for finding {finding_id}")
            return ''
            
        except Exception as e:
            logger.error(f"Error extracting product ARN from finding ID {finding_id}: {str(e)}")
            return ''
    
    def _extract_error_message(self, client_error) -> str:
        """Extract error message from ClientError."""
        try:
            return client_error.response['Error']['Message']
        except (KeyError, AttributeError):
            return str(client_error)