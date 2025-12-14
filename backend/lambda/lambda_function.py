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
                    'Access-Control-Allow-Methods': 'GET,OPTIONS'
                },
                'body': json.dumps(findings, default=str)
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