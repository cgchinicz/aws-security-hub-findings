import json
import logging
import os
from security_hub_processor import SecurityHubProcessor
from error_handler import ErrorHandler
from workflow_tracker import WorkflowTracker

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
        
        # Initialize Workflow Tracker
        table_name = os.environ.get('WORKFLOW_TRACKER_TABLE_NAME', 'workflow_tracker')
        workflow_tracker = WorkflowTracker(table_name=table_name)
        
        # Extract HTTP method and path
        http_method = event.get('httpMethod', 'GET')
        path = event.get('path', '')
        
        logger.info(f"Processing {http_method} request for path: {path}")
        
        # Handle session status check endpoint
        if http_method == 'GET' and path.startswith('/findings/') and path.endswith('/session/status'):
            try:
                # Extract finding ID from path: /findings/{id}/session/status
                path_parts = path.split('/')
                if len(path_parts) >= 4:
                    # Find the /session/status part and reconstruct the finding ID
                    session_status_index = -1
                    for i, part in enumerate(path_parts):
                        if part == 'session' and i + 1 < len(path_parts) and path_parts[i + 1] == 'status':
                            session_status_index = i
                            break
                    
                    if session_status_index > 2:
                        # Reconstruct the finding ID from parts between /findings/ and /session/status
                        finding_id_parts = path_parts[2:session_status_index]
                        finding_id = '/'.join(finding_id_parts)
                        
                        logger.info(f"🔍 SESSION STATUS CHECK: Checking status for finding_id: '{finding_id}'")
                    else:
                        logger.error(f"Could not find session/status in path: {path}")
                        return {
                            'statusCode': 400,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'error': 'Bad Request',
                                'message': 'Invalid path format - could not locate session/status'
                            })
                        }
                    
                    # Extract finding ID from ARN if needed
                    extracted_finding_id = workflow_tracker.extract_finding_id(finding_id)
                    
                    logger.info(f"🔍 SESSION STATUS CHECK: Extracted finding_id: '{extracted_finding_id}'")
                    
                    # Check if session exists
                    existing_session = workflow_tracker.get_session_by_finding_id(extracted_finding_id)
                    
                    if existing_session:
                        # Session exists - return session info
                        is_active = not existing_session.get('resolver_email')  # Active if no resolver
                        
                        return {
                            'statusCode': 200,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'hasActiveSession': is_active,
                                'sessionExists': True,
                                'openerEmail': existing_session.get('opener_email', ''),
                                'openTimestamp': existing_session.get('open_timestamp', ''),
                                'resolverEmail': existing_session.get('resolver_email', ''),
                                'resolutionTimestamp': existing_session.get('resolution_timestamp', ''),
                                'findingId': extracted_finding_id
                            })
                        }
                    else:
                        # No session exists
                        return {
                            'statusCode': 200,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'hasActiveSession': False,
                                'sessionExists': False,
                                'findingId': extracted_finding_id
                            })
                        }
                else:
                    return {
                        'statusCode': 400,
                        'headers': {
                            'Content-Type': 'application/json',
                            'Access-Control-Allow-Origin': '*',
                            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                            'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                        },
                        'body': json.dumps({
                            'error': 'Bad Request',
                            'message': 'Invalid path format'
                        })
                    }
                    
            except Exception as e:
                logger.error(f"Error checking session status: {str(e)}")
                return {
                    'statusCode': 500,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                    },
                    'body': json.dumps({
                        'error': 'Internal Server Error',
                        'message': 'Failed to check session status'
                    })
                }

        # Handle session start endpoint
        if http_method == 'POST' and path.startswith('/findings/') and path.endswith('/session/start'):
            try:
                # Extract finding ID from path: /findings/{id}/session/start
                # The finding ID might be an ARN with slashes, so we need to reconstruct it
                path_parts = path.split('/')
                if len(path_parts) >= 4:
                    # Find the /session/start part and reconstruct the finding ID
                    session_start_index = -1
                    for i, part in enumerate(path_parts):
                        if part == 'session' and i + 1 < len(path_parts) and path_parts[i + 1] == 'start':
                            session_start_index = i
                            break
                    
                    if session_start_index > 2:
                        # Reconstruct the finding ID from parts between /findings/ and /session/start
                        finding_id_parts = path_parts[2:session_start_index]
                        finding_id = '/'.join(finding_id_parts)
                        
                        logger.info(f"🔍 SESSION START DEBUG: Reconstructed finding_id from path: '{finding_id}'")
                    else:
                        logger.error(f"Could not find session/start in path: {path}")
                        return {
                            'statusCode': 400,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'error': 'Bad Request',
                                'message': 'Invalid path format - could not locate session/start'
                            })
                        }
                    
                    # Parse request body
                    body = json.loads(event.get('body', '{}'))
                    analyst_email = body.get('analystEmail')
                    timestamp = body.get('timestamp')
                    
                    # Validate required fields
                    if not analyst_email:
                        return {
                            'statusCode': 400,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'error': 'Bad Request',
                                'message': 'analystEmail is required in request body'
                            })
                        }
                    
                    if not timestamp:
                        return {
                            'statusCode': 400,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'error': 'Bad Request',
                                'message': 'timestamp is required in request body'
                            })
                        }
                    
                    # Extract finding ID from ARN if needed
                    extracted_finding_id = workflow_tracker.extract_finding_id(finding_id)
                    
                    logger.info(f"🔍 SESSION START DEBUG: Final extracted_finding_id: '{extracted_finding_id}'")
                    logger.info(f"🔍 SESSION START DEBUG: analyst_email: '{analyst_email}', timestamp: '{timestamp}'")
                    
                    # Create session
                    workflow_tracker.create_session(extracted_finding_id, analyst_email, timestamp)
                    
                    return {
                        'statusCode': 201,
                        'headers': {
                            'Content-Type': 'application/json',
                            'Access-Control-Allow-Origin': '*',
                            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                            'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                        },
                        'body': json.dumps({
                            'success': True,
                            'message': 'Session started successfully',
                            'findingId': extracted_finding_id
                        })
                    }
                else:
                    return {
                        'statusCode': 400,
                        'headers': {
                            'Content-Type': 'application/json',
                            'Access-Control-Allow-Origin': '*',
                            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                            'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                        },
                        'body': json.dumps({
                            'error': 'Bad Request',
                            'message': 'Invalid path format'
                        })
                    }
                    
            except json.JSONDecodeError:
                return {
                    'statusCode': 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                    },
                    'body': json.dumps({
                        'error': 'Bad Request',
                        'message': 'Invalid JSON in request body'
                    })
                }
            except ValueError as e:
                logger.error(f"Validation error in session start: {str(e)}")
                return {
                    'statusCode': 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                    },
                    'body': json.dumps({
                        'error': 'Bad Request',
                        'message': str(e)
                    })
                }
            except Exception as e:
                logger.error(f"Error starting session: {str(e)}")
                return {
                    'statusCode': 500,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                    },
                    'body': json.dumps({
                        'error': 'Internal Server Error',
                        'message': 'Failed to start session'
                    })
                }
        
        # Handle session end endpoint
        if http_method == 'POST' and path.startswith('/findings/') and path.endswith('/session/end'):
            try:
                # Extract finding ID from path: /findings/{id}/session/end
                # The finding ID might be an ARN with slashes, so we need to reconstruct it
                path_parts = path.split('/')
                if len(path_parts) >= 4:
                    # Find the /session/end part and reconstruct the finding ID
                    session_end_index = -1
                    for i, part in enumerate(path_parts):
                        if part == 'session' and i + 1 < len(path_parts) and path_parts[i + 1] == 'end':
                            session_end_index = i
                            break
                    
                    if session_end_index > 2:
                        # Reconstruct the finding ID from parts between /findings/ and /session/end
                        finding_id_parts = path_parts[2:session_end_index]
                        finding_id = '/'.join(finding_id_parts)
                        
                        logger.info(f"Extracted finding ID: {finding_id}")
                    else:
                        logger.error(f"Could not find session/end in path: {path}")
                        return {
                            'statusCode': 400,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'error': 'Bad Request',
                                'message': 'Invalid path format - could not locate session/end'
                            })
                        }
                    
                    # Parse request body
                    body = json.loads(event.get('body', '{}'))
                    resolver_email = body.get('resolverEmail')
                    timestamp = body.get('timestamp')
                    status = body.get('status')  # RESOLVED or SUPPRESSED
                    
                    # Validate required fields
                    if not resolver_email:
                        return {
                            'statusCode': 400,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'error': 'Bad Request',
                                'message': 'resolverEmail is required in request body'
                            })
                        }
                    
                    if not timestamp:
                        return {
                            'statusCode': 400,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'error': 'Bad Request',
                                'message': 'timestamp is required in request body'
                            })
                        }
                    
                    if not status or status not in ['RESOLVED', 'SUPPRESSED']:
                        return {
                            'statusCode': 400,
                            'headers': {
                                'Content-Type': 'application/json',
                                'Access-Control-Allow-Origin': '*',
                                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                                'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                            },
                            'body': json.dumps({
                                'error': 'Bad Request',
                                'message': 'status is required and must be RESOLVED or SUPPRESSED'
                            })
                        }
                    
                    # Extract finding ID from ARN if needed
                    extracted_finding_id = workflow_tracker.extract_finding_id(finding_id)
                    
                    # Update session resolution
                    workflow_tracker.update_session_resolution(extracted_finding_id, resolver_email, timestamp)
                    
                    return {
                        'statusCode': 200,
                        'headers': {
                            'Content-Type': 'application/json',
                            'Access-Control-Allow-Origin': '*',
                            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                            'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                        },
                        'body': json.dumps({
                            'success': True,
                            'message': 'Session ended successfully',
                            'findingId': extracted_finding_id,
                            'status': status
                        })
                    }
                else:
                    return {
                        'statusCode': 400,
                        'headers': {
                            'Content-Type': 'application/json',
                            'Access-Control-Allow-Origin': '*',
                            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                            'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                        },
                        'body': json.dumps({
                            'error': 'Bad Request',
                            'message': 'Invalid path format'
                        })
                    }
                    
            except json.JSONDecodeError:
                return {
                    'statusCode': 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                    },
                    'body': json.dumps({
                        'error': 'Bad Request',
                        'message': 'Invalid JSON in request body'
                    })
                }
            except ValueError as e:
                logger.error(f"Validation error in session end: {str(e)}")
                return {
                    'statusCode': 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                    },
                    'body': json.dumps({
                        'error': 'Bad Request',
                        'message': str(e)
                    })
                }
            except Exception as e:
                logger.error(f"Error ending session: {str(e)}")
                return {
                    'statusCode': 500,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                    },
                    'body': json.dumps({
                        'error': 'Internal Server Error',
                        'message': 'Failed to end session'
                    })
                }
        
        if http_method == 'GET' and path == '/findings':
            # Extract query parameters
            query_params = event.get('queryStringParameters') or {}
            
            # Get findings from Security Hub
            findings = processor.get_findings(query_params)
            
            # Enrich findings with active session data
            try:
                enriched_findings = processor.enrich_findings_with_sessions(findings, workflow_tracker)
                
                return {
                    'statusCode': 200,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                    },
                    'body': json.dumps(enriched_findings, default=str)
                }
            except Exception as e:
                logger.error(f"Error enriching findings with session data: {str(e)}")
                # Return findings without session data if enrichment fails (graceful degradation)
                return {
                    'statusCode': 200,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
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
                            'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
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
                            'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
                        },
                        'body': json.dumps({
                            'error': 'Bad Request',
                            'message': 'workflowStatus is required in request body'
                        })
                    }
                
                # Update workflow status
                result = processor.update_workflow_status(finding_id, workflow_status)
                
                # If the status update was successful and the status is RESOLVED or SUPPRESSED,
                # ensure audit trail preservation
                if result.get('success') and workflow_status.upper() in ['RESOLVED', 'SUPPRESSED']:
                    try:
                        # Extract resolver email from JWT token or use a default
                        # In a real implementation, this would come from the JWT token
                        resolver_email = body.get('resolverEmail')
                        
                        # If no resolver email in body, try to extract from JWT token
                        if not resolver_email:
                            # Extract email from JWT token in the Authorization header
                            try:
                                auth_claims = event.get('requestContext', {}).get('authorizer', {}).get('claims', {})
                                resolver_email = auth_claims.get('email', 'system@company.com')
                                logger.info(f"🔍 WORKFLOW UPDATE DEBUG: Extracted resolver_email from JWT: '{resolver_email}'")
                            except Exception as jwt_error:
                                logger.error(f"Error extracting email from JWT: {jwt_error}")
                                resolver_email = 'system@company.com'
                        
                        # Use current timestamp
                        from datetime import datetime, timezone
                        timestamp = datetime.now(timezone.utc).isoformat()
                        
                        logger.info(f"🔍 WORKFLOW UPDATE DEBUG: Original finding_id from body: '{finding_id}'")
                        
                        # Extract finding ID from ARN if needed
                        extracted_finding_id = workflow_tracker.extract_finding_id(finding_id)
                        
                        logger.info(f"🔍 WORKFLOW UPDATE DEBUG: Extracted finding_id: '{extracted_finding_id}'")
                        logger.info(f"🔍 WORKFLOW UPDATE DEBUG: resolver_email: '{resolver_email}', timestamp: '{timestamp}'")
                        
                        # Ensure audit trail preservation
                        workflow_tracker.ensure_audit_trail_preservation(
                            extracted_finding_id, 
                            resolver_email, 
                            timestamp
                        )
                        
                        logger.info(f"Audit trail preserved for finding {extracted_finding_id} resolved via workflow status update")
                        
                    except Exception as audit_error:
                        # Log the error but don't fail the workflow status update
                        logger.error(f"Failed to preserve audit trail for finding {finding_id}: {str(audit_error)}")
                        # The workflow status update was successful, so we still return success
                
                status_code = 200 if result.get('success') else 400
                
                return {
                    'statusCode': status_code,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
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
                        'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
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
                    'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS'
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