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

# API Gateway Resource for /cognito-config
resource "aws_api_gateway_resource" "cognito_config_resource" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  parent_id   = aws_api_gateway_rest_api.security_hub_api.root_resource_id
  path_part   = "cognito-config"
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

# GET method for /cognito-config (requires API key)
resource "aws_api_gateway_method" "cognito_config_get" {
  rest_api_id      = aws_api_gateway_rest_api.security_hub_api.id
  resource_id      = aws_api_gateway_resource.cognito_config_resource.id
  http_method      = "GET"
  authorization    = "NONE"
  api_key_required = true
}

# OPTIONS method for /cognito-config CORS
resource "aws_api_gateway_method" "cognito_config_options" {
  rest_api_id   = aws_api_gateway_rest_api.security_hub_api.id
  resource_id   = aws_api_gateway_resource.cognito_config_resource.id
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

# Lambda integration for /cognito-config GET method
resource "aws_api_gateway_integration" "cognito_config_lambda_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.cognito_config_resource.id
  http_method = aws_api_gateway_method.cognito_config_get.http_method

  integration_http_method = "POST"
  type                   = "AWS_PROXY"
  uri                    = var.cognito_config_function_invoke_arn
}

# CORS integration for /cognito-config OPTIONS method
resource "aws_api_gateway_integration" "cognito_config_cors_integration" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.cognito_config_resource.id
  http_method = aws_api_gateway_method.cognito_config_options.http_method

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

# Integration response for OPTIONS (CORS)
resource "aws_api_gateway_integration_response" "findings_cors_integration_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.findings_resource.id
  http_method = aws_api_gateway_method.findings_options.http_method
  status_code = aws_api_gateway_method_response.findings_options_response.status_code

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = "'*'"
    "method.response.header.Access-Control-Allow-Headers" = "'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token'"
    "method.response.header.Access-Control-Allow-Methods" = "'GET,OPTIONS'"
  }

  depends_on = [aws_api_gateway_integration.findings_cors_integration]
}

# Method response for /cognito-config GET
resource "aws_api_gateway_method_response" "cognito_config_get_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.cognito_config_resource.id
  http_method = aws_api_gateway_method.cognito_config_get.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Method response for /cognito-config OPTIONS (CORS)
resource "aws_api_gateway_method_response" "cognito_config_options_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.cognito_config_resource.id
  http_method = aws_api_gateway_method.cognito_config_options.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = true
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
  }
}

# Integration response for /cognito-config OPTIONS (CORS)
resource "aws_api_gateway_integration_response" "cognito_config_cors_integration_response" {
  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id
  resource_id = aws_api_gateway_resource.cognito_config_resource.id
  http_method = aws_api_gateway_method.cognito_config_options.http_method
  status_code = aws_api_gateway_method_response.cognito_config_options_response.status_code

  response_parameters = {
    "method.response.header.Access-Control-Allow-Origin"  = "'*'"
    "method.response.header.Access-Control-Allow-Headers" = "'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token'"
    "method.response.header.Access-Control-Allow-Methods" = "'GET,OPTIONS'"
  }

  depends_on = [aws_api_gateway_integration.cognito_config_cors_integration]
}

# Lambda permissions for API Gateway
resource "aws_lambda_permission" "api_gateway_lambda" {
  statement_id  = "AllowExecutionFromAPIGateway"
  action        = "lambda:InvokeFunction"
  function_name = var.lambda_function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.security_hub_api.execution_arn}/*/*"
}

resource "aws_lambda_permission" "api_gateway_cognito_config_lambda" {
  statement_id  = "AllowExecutionFromAPIGatewayCognitoConfig"
  action        = "lambda:InvokeFunction"
  function_name = var.cognito_config_function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.security_hub_api.execution_arn}/*/*"
}

# API Gateway Deployment
resource "aws_api_gateway_deployment" "security_hub_api_deployment" {
  depends_on = [
    aws_api_gateway_method.findings_get,
    aws_api_gateway_method.findings_options,
    aws_api_gateway_method.cognito_config_get,
    aws_api_gateway_method.cognito_config_options,
    aws_api_gateway_integration.findings_lambda_integration,
    aws_api_gateway_integration.findings_cors_integration,
    aws_api_gateway_integration.cognito_config_lambda_integration,
    aws_api_gateway_integration.cognito_config_cors_integration,
  ]

  rest_api_id = aws_api_gateway_rest_api.security_hub_api.id

  triggers = {
    redeployment = sha1(jsonencode([
      aws_api_gateway_resource.findings_resource.id,
      aws_api_gateway_resource.cognito_config_resource.id,
      aws_api_gateway_method.findings_get.id,
      aws_api_gateway_method.findings_options.id,
      aws_api_gateway_method.cognito_config_get.id,
      aws_api_gateway_method.cognito_config_options.id,
      aws_api_gateway_integration.findings_lambda_integration.id,
      aws_api_gateway_integration.findings_cors_integration.id,
      aws_api_gateway_integration.cognito_config_lambda_integration.id,
      aws_api_gateway_integration.cognito_config_cors_integration.id,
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

# API Key for SOC operators to access Cognito configuration
resource "aws_api_gateway_api_key" "sechub_cognito_config_key" {
  name        = "${var.project_name}-sechub-cognito-config-key"
  description = "API Key for SOC operators to access Cognito configuration endpoint"
  enabled     = true

  tags = {
    Name        = "${var.project_name}-sechub-api-key"
    Environment = var.environment
    Purpose     = "SOC Cognito Config Access"
  }
}

# Usage plan for SOC Cognito config access
resource "aws_api_gateway_usage_plan" "sechub_cognito_config_plan" {
  name        = "${var.project_name}-sechub-cognito-config-plan"
  description = "Usage plan for SOC operators to access Cognito configuration"

  api_stages {
    api_id = aws_api_gateway_rest_api.security_hub_api.id
    stage  = aws_api_gateway_stage.security_hub_api_stage.stage_name
  }

  throttle_settings {
    rate_limit  = 100
    burst_limit = 200
  }

  quota_settings {
    limit  = 1000
    period = "DAY"
  }

  tags = {
    Name        = "${var.project_name}-sechub-usage-plan"
    Environment = var.environment
  }
}

# Associate API key with usage plan
resource "aws_api_gateway_usage_plan_key" "sechub_cognito_config_key_association" {
  key_id        = aws_api_gateway_api_key.sechub_cognito_config_key.id
  key_type      = "API_KEY"
  usage_plan_id = aws_api_gateway_usage_plan.sechub_cognito_config_plan.id
}