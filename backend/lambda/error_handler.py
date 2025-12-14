"""
Error handling and logging utilities for Lambda function.
Provides consistent error responses and comprehensive logging.
"""

import json
import logging
import traceback
from typing import Dict, Any, Optional
from datetime import datetime

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

logger = logging.getLogger(__name__)

class SecurityHubError(Exception):
    """Base exception for Security Hub related errors."""
    
    def __init__(self, message: str, error_code: str = "SECURITY_HUB_ERROR", status_code: int = 500):
        self.message = message
        self.error_code = error_code
        self.status_code = status_code
        super().__init__(self.message)

class ValidationError(SecurityHubError):
    """Exception for input validation errors."""
    
    def __init__(self, message: str):
        super().__init__(message, "VALIDATION_ERROR", 400)

class AuthenticationError(SecurityHubError):
    """Exception for authentication/authorization errors."""
    
    def __init__(self, message: str):
        super().__init__(message, "AUTHENTICATION_ERROR", 401)

class SecurityHubAPIError(SecurityHubError):
    """Exception for Security Hub API errors."""
    
    def __init__(self, message: str, original_error: Optional[Exception] = None):
        self.original_error = original_error
        super().__init__(message, "SECURITY_HUB_API_ERROR", 502)

class ErrorHandler:
    """Handles errors and creates consistent API responses."""
    
    @staticmethod
    def handle_error(error: Exception, event: Dict[str, Any] = None) -> Dict[str, Any]:
        """
        Handle errors and return appropriate API Gateway response.
        
        Args:
            error: The exception that occurred
            event: The original Lambda event (for logging context)
            
        Returns:
            API Gateway response dictionary
        """
        # Log error details
        ErrorHandler._log_error(error, event)
        
        # Handle known error types
        if isinstance(error, SecurityHubError):
            return ErrorHandler._create_error_response(
                status_code=error.status_code,
                error_code=error.error_code,
                message=error.message
            )
        
        # Handle AWS SDK errors
        if hasattr(error, 'response'):
            return ErrorHandler._handle_aws_error(error)
        
        # Handle validation errors
        if isinstance(error, (ValueError, TypeError)):
            return ErrorHandler._create_error_response(
                status_code=400,
                error_code="VALIDATION_ERROR",
                message=f"Invalid input: {str(error)}"
            )
        
        # Handle permission errors
        if isinstance(error, PermissionError):
            return ErrorHandler._create_error_response(
                status_code=403,
                error_code="PERMISSION_ERROR",
                message="Insufficient permissions to access Security Hub"
            )
        
        # Handle timeout errors
        if "timeout" in str(error).lower() or "timed out" in str(error).lower():
            return ErrorHandler._create_error_response(
                status_code=504,
                error_code="TIMEOUT_ERROR",
                message="Request timed out while accessing Security Hub"
            )
        
        # Handle generic errors
        return ErrorHandler._create_error_response(
            status_code=500,
            error_code="INTERNAL_ERROR",
            message="An unexpected error occurred"
        )
    
    @staticmethod
    def _handle_aws_error(error: Exception) -> Dict[str, Any]:
        """Handle AWS SDK specific errors."""
        try:
            error_code = error.response['Error']['Code']
            error_message = error.response['Error']['Message']
            
            # Map AWS error codes to HTTP status codes
            status_mapping = {
                'AccessDenied': 403,
                'UnauthorizedOperation': 403,
                'InvalidParameterValue': 400,
                'InvalidParameter': 400,
                'ValidationException': 400,
                'ResourceNotFound': 404,
                'ThrottlingException': 429,
                'ServiceUnavailable': 503,
                'InternalError': 500
            }
            
            status_code = status_mapping.get(error_code, 500)
            
            # Create user-friendly messages
            user_messages = {
                'AccessDenied': 'Access denied. Please check your permissions.',
                'UnauthorizedOperation': 'Unauthorized operation. Please check your permissions.',
                'InvalidParameterValue': 'Invalid parameter value provided.',
                'ValidationException': 'Request validation failed.',
                'ResourceNotFound': 'Requested resource not found.',
                'ThrottlingException': 'Request rate limit exceeded. Please try again later.',
                'ServiceUnavailable': 'Security Hub service is temporarily unavailable.',
                'InternalError': 'AWS service internal error occurred.'
            }
            
            user_message = user_messages.get(error_code, error_message)
            
            return ErrorHandler._create_error_response(
                status_code=status_code,
                error_code=error_code,
                message=user_message,
                aws_error_code=error_code
            )
            
        except Exception:
            logger.error("Error parsing AWS error response", exc_info=True)
            return ErrorHandler._create_error_response(
                status_code=500,
                error_code="AWS_ERROR",
                message="An AWS service error occurred"
            )
    
    @staticmethod
    def _create_error_response(
        status_code: int,
        error_code: str,
        message: str,
        aws_error_code: Optional[str] = None
    ) -> Dict[str, Any]:
        """Create standardized error response."""
        error_body = {
            'error': True,
            'errorCode': error_code,
            'message': message,
            'timestamp': datetime.utcnow().isoformat(),
            'statusCode': status_code
        }
        
        if aws_error_code:
            error_body['awsErrorCode'] = aws_error_code
        
        return {
            'statusCode': status_code,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                'Access-Control-Allow-Methods': 'GET,OPTIONS'
            },
            'body': json.dumps(error_body)
        }
    
    @staticmethod
    def _log_error(error: Exception, event: Dict[str, Any] = None):
        """Log error details for debugging."""
        error_details = {
            'error_type': type(error).__name__,
            'error_message': str(error),
            'traceback': traceback.format_exc()
        }
        
        if event:
            error_details['event'] = {
                'httpMethod': event.get('httpMethod'),
                'path': event.get('path'),
                'queryStringParameters': event.get('queryStringParameters'),
                'requestId': event.get('requestContext', {}).get('requestId')
            }
        
        logger.error(f"Lambda function error: {json.dumps(error_details, default=str)}")

class RequestValidator:
    """Validates incoming requests and parameters."""
    
    @staticmethod
    def validate_event(event: Dict[str, Any]) -> Dict[str, Any]:
        """
        Validate Lambda event structure.
        
        Args:
            event: Lambda event dictionary
            
        Returns:
            Validated event data
            
        Raises:
            ValidationError: If event structure is invalid
        """
        if not isinstance(event, dict):
            raise ValidationError("Event must be a dictionary")
        
        # Validate HTTP method
        http_method = event.get('httpMethod', '').upper()
        if http_method not in ['GET', 'OPTIONS']:
            raise ValidationError(f"HTTP method '{http_method}' not allowed")
        
        # Validate path
        path = event.get('path', '')
        if not path.startswith('/'):
            raise ValidationError("Invalid request path")
        
        return event
    
    @staticmethod
    def validate_query_parameters(params: Dict[str, str]) -> Dict[str, str]:
        """
        Validate query parameters.
        
        Args:
            params: Query parameters dictionary
            
        Returns:
            Validated parameters
            
        Raises:
            ValidationError: If parameters are invalid
        """
        if params is None:
            return {}
        
        if not isinstance(params, dict):
            raise ValidationError("Query parameters must be a dictionary")
        
        # Validate specific parameters
        if 'maxResults' in params:
            try:
                max_results = int(params['maxResults'])
                if max_results < 1 or max_results > 100:
                    raise ValidationError("maxResults must be between 1 and 100")
            except ValueError:
                raise ValidationError("maxResults must be a valid integer")
        
        # Validate severity values
        if 'severity' in params:
            valid_severities = {'INFORMATIONAL', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'}
            severities = [s.strip().upper() for s in params['severity'].split(',')]
            invalid_severities = set(severities) - valid_severities
            if invalid_severities:
                raise ValidationError(f"Invalid severity values: {', '.join(invalid_severities)}")
        
        # Validate workflow status values
        if 'workflowStatus' in params:
            valid_statuses = {'NEW', 'NOTIFIED', 'RESOLVED', 'SUPPRESSED'}
            statuses = [s.strip().upper() for s in params['workflowStatus'].split(',')]
            invalid_statuses = set(statuses) - valid_statuses
            if invalid_statuses:
                raise ValidationError(f"Invalid workflow status values: {', '.join(invalid_statuses)}")
        
        # Validate record state values
        if 'recordState' in params:
            valid_states = {'ACTIVE', 'ARCHIVED'}
            states = [s.strip().upper() for s in params['recordState'].split(',')]
            invalid_states = set(states) - valid_states
            if invalid_states:
                raise ValidationError(f"Invalid record state values: {', '.join(invalid_states)}")
        
        return params

def log_request_start(event: Dict[str, Any], context: Any):
    """Log request start information."""
    request_info = {
        'requestId': context.aws_request_id if context else 'unknown',
        'httpMethod': event.get('httpMethod'),
        'path': event.get('path'),
        'queryStringParameters': event.get('queryStringParameters'),
        'userAgent': event.get('headers', {}).get('User-Agent'),
        'sourceIp': event.get('requestContext', {}).get('identity', {}).get('sourceIp')
    }
    
    logger.info(f"Request started: {json.dumps(request_info, default=str)}")

def log_request_end(response: Dict[str, Any], context: Any, duration_ms: float):
    """Log request completion information."""
    response_info = {
        'requestId': context.aws_request_id if context else 'unknown',
        'statusCode': response.get('statusCode'),
        'durationMs': round(duration_ms, 2),
        'responseSize': len(response.get('body', ''))
    }
    
    logger.info(f"Request completed: {json.dumps(response_info, default=str)}")

def create_success_response(data: Dict[str, Any]) -> Dict[str, Any]:
    """Create standardized success response."""
    return {
        'statusCode': 200,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
            'Access-Control-Allow-Methods': 'GET,OPTIONS',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0'
        },
        'body': json.dumps(data, default=str)
    }