# API Gateway REST API
resource "aws_api_gateway_rest_api" "security_hub_api" {
  name        = "${var.project_name}-api"
  description = "API Gateway for Security Hub Findings application"

  endpoint_configuration {
    types = ["REGIONAL"]
  }

  tags = {
    Name        = "${var.project_name}-api"
    Environment = var.environment
  }
}

# API Gateway Resource for /findings
resource "aws_api_gateway_resource" "findings_resource" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  parent_id   = aws_api_gateway_rest_api.security_hub_api.root_resource_id
  path_part   = "findings"
}

# API Gateway Proxy Resource for /findings/{proxy+}
resource "aws_api_gateway_resource" "findings_proxy_resource" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  parent_id   = aws_api_gateway_resource.findings_resource.id
  path_part   = "{proxy+}"
}

# API Gateway Resource for /open-cases
resource "aws_api_gateway_resource" "open_cases_resource" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  parent_id   = aws_api_gateway_rest_api.security_hub_api.root_resource_id
  path_part   = "open-cases"
}





# Cognito User Pool Authorizer
resource "aws_api_gateway_authorizer" "cognito_authorizer" {
  name          = "${var.project_name}-cognito-authorizer"
  type          = "COGNITO_USER_POOLS"
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  provider_arns = [var.cognito_user_pool_arn]
}

# GET method for /findings
resource "aws_api_gateway_method" "findings_get" {
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  resource_id   = aws_api_gateway_resource.findings_resource.id
  http_method   = "GET"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito_authorizer.id

  request_parameters = {
    "method.request.querystring.maxResults"     = false
    "method.request.querystring.nextToken"      = false
    "method.request.querystring.severity"       = false
    "method.request.querystring.workflowStatus" = false
    "method.request.querystring.recordState"    = false
    "method.request.querystring.product"        = false
    "method.request.querystring.region"         = false
  }
}

# OPTIONS method for CORS
resource "aws_api_gateway_method" "findings_options" {
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  resource_id   = aws_api_gateway_resource.findings_resource.id
  http_method   = "OPTIONS"
  authorization = "NONE"
}

# PUT method for /findings (handles workflow-status updates via path parsing)
resource "aws_api_gateway_method" "findings_put" {
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  resource_id   = aws_api_gateway_resource.findings_resource.id
  http_method   = "PUT"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito_authorizer.id
}

# POST method for /findings/{proxy+} (handles session tracking)
resource "aws_api_gateway_method" "findings_proxy_post" {
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  resource_id   = aws_api_gateway_resource.findings_proxy_resource.id
  http_method   = "POST"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito_authorizer.id

  request_parameters = {
    "method.request.path.proxy" = true
  }
}

# GET method for /findings/{proxy+} (handles session status checks)
resource "aws_api_gateway_method" "findings_proxy_get" {
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  resource_id   = aws_api_gateway_resource.findings_proxy_resource.id
  http_method   = "GET"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito_authorizer.id

  request_parameters = {
    "method.request.path.proxy" = true
  }
}

# OPTIONS method for /findings/{proxy+} (CORS)
resource "aws_api_gateway_method" "findings_proxy_options" {
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  resource_id   = aws_api_gateway_resource.findings_proxy_resource.id
  http_method   = "OPTIONS"
  authorization = "NONE"

  request_parameters = {
    "method.request.path.proxy" = true
  }
}

# GET method for /open-cases
resource "aws_api_gateway_method" "open_cases_get" {
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  resource_id   = aws_api_gateway_resource.open_cases_resource.id
  http_method   = "GET"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito_authorizer.id
}

# OPTIONS method for /open-cases (CORS)
resource "aws_api_gateway_method" "open_cases_options" {
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  resource_id   = aws_api_gateway_resource.open_cases_resource.id
  http_method   = "OPTIONS"
  authorization = "NONE"
}





# Lambda integration for GET method
resource "aws_api_gateway_integration" "findings_lambda_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_resource.id
  http_method = aws_api_gateway_method.findings_get.http_method

  integration_http_method = "POST"
  type                   = "AWS_PROXY"
  uri                    = var.lambda_function_invoke_arn
}

# CORS integration for OPTIONS method
resource "aws_api_gateway_integration" "findings_cors_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_resource.id
  http_method = aws_api_gateway_method.findings_options.http_method

  type = "MOCK"
  request_templates = {
    "application/json" = jsonencode({
      statusCode = 200
    })
  }
}

# Lambda integration for PUT method
resource "aws_api_gateway_integration" "findings_put_lambda_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_resource.id
  http_method = aws_api_gateway_method.findings_put.http_method

  integration_http_method = "POST"
  type                   = "AWS_PROXY"
  uri                    = var.lambda_function_invoke_arn
}

# Lambda integration for POST method on proxy resource
resource "aws_api_gateway_integration" "findings_proxy_post_lambda_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_proxy_resource.id
  http_method = aws_api_gateway_method.findings_proxy_post.http_method

  integration_http_method = "POST"
  type                   = "AWS_PROXY"
  uri                    = var.lambda_function_invoke_arn
}

# Lambda integration for GET method on proxy resource
resource "aws_api_gateway_integration" "findings_proxy_get_lambda_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_proxy_resource.id
  http_method = aws_api_gateway_method.findings_proxy_get.http_method

  integration_http_method = "POST"
  type                   = "AWS_PROXY"
  uri                    = var.lambda_function_invoke_arn
}

# CORS integration for OPTIONS method on proxy resource
resource "aws_api_gateway_integration" "findings_proxy_cors_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_proxy_resource.id
  http_method = aws_api_gateway_method.findings_proxy_options.http_method

  type = "MOCK"
  request_templates = {
    "application/json" = jsonencode({
      statusCode = 200
    })
  }
}

# Lambda integration for GET method on /open-cases
resource "aws_api_gateway_integration" "open_cases_lambda_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.open_cases_resource.id
  http_method = aws_api_gateway_method.open_cases_get.http_method

  integration_http_method = "POST"
  type                   = "AWS_PROXY"
  uri                    = var.lambda_function_invoke_arn
}

# CORS integration for OPTIONS method on /open-cases
resource "aws_api_gateway_integration" "open_cases_cors_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.open_cases_resource.id
  http_method = aws_api_gateway_method.open_cases_options.http_method

  type = "MOCK"
  request_templates = {
    "application/json" = jsonencode({
      statusCode = 200
    })
  }
}





# Method response for GET
resource "aws_api_gateway_method_response" "findings_get_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_resource.id
  http_method = aws_api_gateway_method.findings_get.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Method response for OPTIONS (CORS)
resource "aws_api_gateway_method_response" "findings_options_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_resource.id
  http_method = aws_api_gateway_method.findings_options.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Method response for PUT
resource "aws_api_gateway_method_response" "findings_put_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_resource.id
  http_method = aws_api_gateway_method.findings_put.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Method response for POST on proxy resource
resource "aws_api_gateway_method_response" "findings_proxy_post_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_proxy_resource.id
  http_method = aws_api_gateway_method.findings_proxy_post.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Method response for GET on proxy resource
resource "aws_api_gateway_method_response" "findings_proxy_get_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_proxy_resource.id
  http_method = aws_api_gateway_method.findings_proxy_get.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Method response for OPTIONS on proxy resource (CORS)
resource "aws_api_gateway_method_response" "findings_proxy_options_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_proxy_resource.id
  http_method = aws_api_gateway_method.findings_proxy_options.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Method response for GET on /open-cases
resource "aws_api_gateway_method_response" "open_cases_get_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.open_cases_resource.id
  http_method = aws_api_gateway_method.open_cases_get.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Method response for OPTIONS on /open-cases (CORS)
resource "aws_api_gateway_method_response" "open_cases_options_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.open_cases_resource.id
  http_method = aws_api_gateway_method.open_cases_options.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Integration response for OPTIONS (CORS)
resource "aws_api_gateway_integration_response" "findings_cors_integration_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_resource.id
  http_method = aws_api_gateway_method.findings_options.http_method
  status_code = aws_api_gateway_method_response.findings_options_response.status_code

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = "'*'"
    "method.response.header.Access-Control-Allow-Headers" = "'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token'"
    "method.response.header.Access-Control-Allow-Methods" = "'GET,PUT,POST,OPTIONS'"
  }

  depends_on = [aws_api_gateway_integration.findings_cors_integration]
}

# Integration response for OPTIONS on proxy resource (CORS)
resource "aws_api_gateway_integration_response" "findings_proxy_cors_integration_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_proxy_resource.id
  http_method = aws_api_gateway_method.findings_proxy_options.http_method
  status_code = aws_api_gateway_method_response.findings_proxy_options_response.status_code

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = "'*'"
    "method.response.header.Access-Control-Allow-Headers" = "'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token'"
    "method.response.header.Access-Control-Allow-Methods" = "'GET,PUT,POST,OPTIONS'"
  }

  depends_on = [aws_api_gateway_integration.findings_proxy_cors_integration]
}

# Integration response for OPTIONS on /open-cases (CORS)
resource "aws_api_gateway_integration_response" "open_cases_cors_integration_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.open_cases_resource.id
  http_method = aws_api_gateway_method.open_cases_options.http_method
  status_code = aws_api_gateway_method_response.open_cases_options_response.status_code

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = "'*'"
    "method.response.header.Access-Control-Allow-Headers" = "'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token'"
    "method.response.header.Access-Control-Allow-Methods" = "'GET,OPTIONS'"
  }

  depends_on = [aws_api_gateway_integration.open_cases_cors_integration]
}







# Lambda permissions for API Gateway
resource "aws_lambda_permission" "api_gateway_lambda" {
  statement_id  = "AllowExecutionFromAPIGateway"
  action        = "lambda:InvokeFunction"
  function_name = var.lambda_function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.security_hub_api.execution_arn}/*/*"
}



# API Gateway Deployment
resource "aws_api_gateway_deployment" "security_hub_api_deployment" {
  depends_on = [
    aws_api_gateway_method.findings_get,
    aws_api_gateway_method.findings_options,
    aws_api_gateway_method.findings_put,
    aws_api_gateway_method.findings_proxy_post,
    aws_api_gateway_method.findings_proxy_get,
    aws_api_gateway_method.findings_proxy_options,
    aws_api_gateway_method.open_cases_get,
    aws_api_gateway_method.open_cases_options,
    aws_api_gateway_integration.findings_lambda_integration,
    aws_api_gateway_integration.findings_cors_integration,
    aws_api_gateway_integration.findings_put_lambda_integration,
    aws_api_gateway_integration.findings_proxy_post_lambda_integration,
    aws_api_gateway_integration.findings_proxy_get_lambda_integration,
    aws_api_gateway_integration.findings_proxy_cors_integration,
    aws_api_gateway_integration.open_cases_lambda_integration,
    aws_api_gateway_integration.open_cases_cors_integration,
  ]

  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id

  triggers = {
    redeployment = sha1(jsonencode([
      aws_api_gateway_resource.findings_resource.id,
      aws_api_gateway_resource.findings_proxy_resource.id,
      aws_api_gateway_resource.open_cases_resource.id,
      aws_api_gateway_method.findings_get.id,
      aws_api_gateway_method.findings_options.id,
      aws_api_gateway_method.findings_put.id,
      aws_api_gateway_method.findings_proxy_post.id,
      aws_api_gateway_method.findings_proxy_get.id,
      aws_api_gateway_method.findings_proxy_options.id,
      aws_api_gateway_method.open_cases_get.id,
      aws_api_gateway_method.open_cases_options.id,
      aws_api_gateway_integration.findings_lambda_integration.id,
      aws_api_gateway_integration.findings_cors_integration.id,
      aws_api_gateway_integration.findings_put_lambda_integration.id,
      aws_api_gateway_integration.findings_proxy_post_lambda_integration.id,
      aws_api_gateway_integration.findings_proxy_get_lambda_integration.id,
      aws_api_gateway_integration.findings_proxy_cors_integration.id,
      aws_api_gateway_integration.open_cases_lambda_integration.id,
      aws_api_gateway_integration.open_cases_cors_integration.id,
    ]))
  }

  lifecycle {
    create_before_destroy = true
  }
}

# API Gateway Stage
resource "aws_api_gateway_stage" "security_hub_api_stage" {
  deployment_id = aws_api_gateway_deployment.security_hub_api_deployment.id
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  stage_name    = var.environment

  # Throttling is configured in method_settings instead

  # Enable access logging
  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.api_gateway_access_logs.arn
    format = jsonencode({
      requestId        = "$context.requestId"
      ip              = "$context.identity.sourceIp"
      caller          = "$context.identity.caller"
      user            = "$context.identity.user"
      requestTime     = "$context.requestTime"
      httpMethod      = "$context.httpMethod"
      resourcePath    = "$context.resourcePath"
      status          = "$context.status"
      protocol        = "$context.protocol"
      responseLength  = "$context.responseLength"
      requestLength   = "$context.requestLength"
      responseTime    = "$context.responseTime"
      error           = "$context.error.message"
      integrationError = "$context.integration.error"
      integrationStatus = "$context.integration.status"
      integrationLatency = "$context.integration.latency"
      integrationRequestId = "$context.integration.requestId"
      wafResponseCode = "$context.wafResponseCode"
      webaclArn       = "$context.webaclArn"
    })
  }

  # Enable X-Ray tracing
  xray_tracing_enabled = true

  tags = {
    Name        = "${var.project_name}-api-stage"
    Environment = var.environment
  }
}

# API Gateway Method Settings for detailed metrics and logging
resource "aws_api_gateway_method_settings" "security_hub_api_settings" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  stage_name  = aws_api_gateway_stage.security_hub_api_stage.stage_name
  method_path = "*/*"

  settings {
    # Enable detailed CloudWatch metrics
    metrics_enabled = true
    
    # Enable execution logging
    logging_level   = "INFO"
    
    # Log full requests/responses (be careful with sensitive data)
    data_trace_enabled = true
    
    # Enable throttling
    throttling_rate_limit  = 1000
    throttling_burst_limit = 2000
    
    # Enable caching (optional)
    caching_enabled = false
  }
}

# CloudWatch Log Group for API Gateway Access Logs
resource "aws_cloudwatch_log_group" "api_gateway_access_logs" {
  name              = "/aws/apigateway/${var.project_name}/access-logs"
  retention_in_days = 14

  tags = {
    Name        = "${var.project_name}-api-gateway-access-logs"
    Environment = var.environment
  }
}

# CloudWatch Log Group for API Gateway Execution Logs
resource "aws_cloudwatch_log_group" "api_gateway_execution_logs" {
  name              = "API-Gateway-Execution-Logs_${aws_api_gateway_rest_api.security_hub_api.id}/${var.environment}"
  retention_in_days = 14

  tags = {
    Name        = "${var.project_name}-api-gateway-execution-logs"
    Environment = var.environment
  }
}

# IAM role for API Gateway CloudWatch logging
resource "aws_iam_role" "api_gateway_cloudwatch_role" {
  name = "${var.project_name}-api-gateway-cloudwatch-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "apigateway.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Name        = "${var.project_name}-api-gateway-cloudwatch-role"
    Environment = var.environment
  }
}

# IAM policy for API Gateway CloudWatch logging
resource "aws_iam_role_policy_attachment" "api_gateway_cloudwatch_policy" {
  role       = aws_iam_role.api_gateway_cloudwatch_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonAPIGatewayPushToCloudWatchLogs"
}

# API Gateway Account settings for CloudWatch logging
resource "aws_api_gateway_account" "api_gateway_account" {
  cloudwatch_role_arn = aws_iam_role.api_gateway_cloudwatch_role.arn
}

