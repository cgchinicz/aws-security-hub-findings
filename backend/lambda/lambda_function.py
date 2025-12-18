import json
import logging
from security_hub_processor import SecurityHubProcessor
from error_handler import ErrorHandler

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

def lambda_handler(event, context):
    """
    Main Lambda handler for Security Hub findings
    """
    
    try:
        logger.info(f"Received event: {json.dumps(event, default=str)}")
        
        # Initialize Security Hub processor
        processor = SecurityHubProcessor()
        
        # Extract HTTP method and path
        http_method = event.get('httpMethod', 'GET')
        path = event.get('path', '')
        
        logger.info(f"Processing {http_method} request for path: {path}")
        
        if http_method == 'GET' and path == '/findings':
            # Extract query parameters
            query_params = event.get('queryStringParameters') or {}
            
            # Get findings from Security Hub
            findings = processor.get_findings(query_params)
            
            return {
                'statusCode': 200,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                    'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS'
                },
                'body': json.dumps(findings, default=str)
            }
        
        elif http_method == 'PUT' and path == '/findings':
            # Handle workflow status update via PUT to /findings with findingId in body
            try:
                body = json.loads(event.get('body', '{}'))
                finding_id = body.get('findingId')
                workflow_status = body.get('workflowStatus')
                
                if not finding_id:
                    return {
                        'statusCode': 400,
                        'headers': {
                            'Content-Type': 'application/json',
                            'Access-Control-Allow-Origin': '*',
                            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                            'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS'
                        },
                        'body': json.dumps({
                            'error': 'Bad Request',
                            'message': 'findingId is required in request body'
                        })
                    }
                
                if not workflow_status:
                    return {
                        'statusCode': 400,
                        'headers': {
                            'Content-Type': 'application/json',
                            'Access-Control-Allow-Origin': '*',
                            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                            'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS'
                        },
                        'body': json.dumps({
                            'error': 'Bad Request',
                            'message': 'workflowStatus is required in request body'
                        })
                    }
                
                # Update workflow status
                result = processor.update_workflow_status(finding_id, workflow_status)
                
                status_code = 200 if result.get('success') else 400
                
                return {
                    'statusCode': status_code,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS'
                    },
                    'body': json.dumps(result, default=str)
                }
                
            except json.JSONDecodeError:
                return {
                    'statusCode': 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS'
                    },
                    'body': json.dumps({
                        'error': 'Bad Request',
                        'message': 'Invalid JSON in request body'
                    })
                }
        
        elif http_method == 'OPTIONS':
            # Handle CORS preflight requests
            return {
                'statusCode': 200,
                'headers': {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                    'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS'
                },
                'body': ''
            }
        
        else:
            logger.warning(f"Unsupported method/path: {http_method} {path}")
            return {
                'statusCode': 404,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'error': 'Not Found',
                    'message': f'Path {path} not found'
                })
            }
            
    except Exception as e:
        logger.error(f"Error processing request: {str(e)}")
        return ErrorHandler.handle_error(e, event)