import json
import boto3
import logging
import time
from datetime import datetime
from typing import Dict, List, Any

# Import custom modules (will be packaged with deployment)
from security_hub_processor import SecurityHubProcessor
from error_handler import (
    ErrorHandler, RequestValidator, SecurityHubAPIError,
    log_request_start, log_request_end, create_success_response
)

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Initialize AWS clients and processors
securityhub_client = boto3.client('securityhub', region_name='${region}')
processor = SecurityHubProcessor()

def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    Lambda function to retrieve and process AWS Security Hub findings.
    
    Args:
        event: API Gateway event
        context: Lambda context
        
    Returns:
        API Gateway response with Security Hub findings
    """
    start_time = time.time()
    
    try:
        # Log request start
        log_request_start(event, context)
        
        # Validate event structure
        validated_event = RequestValidator.validate_event(event)
        
        # Handle OPTIONS request for CORS
        if validated_event.get('httpMethod') == 'OPTIONS':
            return create_cors_response()
        
        # Extract and validate query parameters
        query_params = validated_event.get('queryStringParameters') or {}
        validated_params = RequestValidator.validate_query_parameters(query_params)
        
        # Process query parameters
        processed_params = processor.validate_query_params(validated_params)
        max_results = processed_params.get('maxResults', 100)
        next_token = processed_params.get('nextToken')
        
        # Build Security Hub filters
        filters = processor.build_filters(processed_params)
        
        # Call Security Hub API
        findings_response = get_security_hub_findings(filters, max_results, next_token)
        
        # Process and format findings
        processed_findings = processor.process_findings(findings_response.get('Findings', []))
        
        # Build response
        response_body = {
            'findings': processed_findings,
            'nextToken': findings_response.get('NextToken'),
            'totalCount': len(processed_findings),
            'timestamp': datetime.utcnow().isoformat(),
            'filters': filters,
            'requestId': context.aws_request_id if context else 'unknown'
        }
        
        response = create_success_response(response_body)
        
        # Log request completion
        duration_ms = (time.time() - start_time) * 1000
        log_request_end(response, context, duration_ms)
        
        return response
        
    except Exception as e:
        # Handle all errors through error handler
        error_response = ErrorHandler.handle_error(e, event)
        
        # Log request completion with error
        duration_ms = (time.time() - start_time) * 1000
        log_request_end(error_response, context, duration_ms)
        
        return error_response

def create_cors_response() -> Dict[str, Any]:
    """Create CORS preflight response."""
    return {
        'statusCode': 200,
        'headers': {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
            'Access-Control-Allow-Methods': 'GET,OPTIONS',
            'Access-Control-Max-Age': '86400'
        },
        'body': ''
    }

def get_security_hub_findings(filters: Dict[str, Any], max_results: int, next_token: str = None) -> Dict[str, Any]:

    """Retrieve findings from Security Hub with error handling."""
    try:
        params = {
            'Filters': filters,
            'MaxResults': min(max_results, 100)  # Security Hub API limit
        }
        
        if next_token:
            params['NextToken'] = next_token
        
        logger.info(f"Calling Security Hub API with params: {json.dumps(params, default=str)}")
        
        response = securityhub_client.get_findings(**params)
        
        logger.info(f"Security Hub API returned {len(response.get('Findings', []))} findings")
        
        return response
        
    except Exception as e:
        logger.error(f"Error calling Security Hub API: {str(e)}")
        raise SecurityHubAPIError(f"Failed to retrieve findings from Security Hub: {str(e)}", e)

