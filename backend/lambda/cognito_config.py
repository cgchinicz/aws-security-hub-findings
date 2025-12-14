import json
import boto3
import logging
from botocore.exceptions import ClientError

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

def lambda_handler(event, context):
    """
    Lambda function to fetch Cognito client configuration
    This is needed because the client secret changes dynamically
    """
    
    # Cognito configuration
    CLIENT_ID = "4a2vb2k79v0niig5o1vj6vev00"
    POOL_ID = "us-east-1_4QCl4RqHO"
    REGION = "us-east-1"
    
    try:
        # Initialize Cognito client
        cognito = boto3.client("cognito-idp", region_name=REGION)
        
        logger.info(f"Fetching client configuration for Client ID: {CLIENT_ID}")
        
        # Fetch client configuration
        response = cognito.describe_user_pool_client(
            UserPoolId=POOL_ID,
            ClientId=CLIENT_ID
        )
        
        client_config = response["UserPoolClient"]
        client_secret = client_config.get("ClientSecret")
        
        if not client_secret:
            logger.error("Client secret not found in Cognito configuration")
            return {
                'statusCode': 500,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Headers': 'Content-Type',
                    'Access-Control-Allow-Methods': 'GET, OPTIONS'
                },
                'body': json.dumps({
                    'error': 'Client secret not found'
                })
            }
        
        logger.info("Successfully fetched client configuration")
        
        # Return the configuration
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type',
                'Access-Control-Allow-Methods': 'GET, OPTIONS'
            },
            'body': json.dumps({
                'clientId': CLIENT_ID,
                'clientSecret': client_secret,
                'userPoolId': POOL_ID
            })
        }
        
    except ClientError as e:
        error_code = e.response['Error']['Code']
        error_message = e.response['Error']['Message']
        
        logger.error(f"AWS Cognito error: {error_code} - {error_message}")
        
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type',
                'Access-Control-Allow-Methods': 'GET, OPTIONS'
            },
            'body': json.dumps({
                'error': f'AWS error: {error_message}'
            })
        }
        
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type',
                'Access-Control-Allow-Methods': 'GET, OPTIONS'
            },
            'body': json.dumps({
                'error': 'Internal server error'
            })
        }