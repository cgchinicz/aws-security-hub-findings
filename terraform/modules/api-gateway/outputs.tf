output "api_id" {
  description = "ID of the API Gateway"
  value       = aws_api_gateway_rest_api.security_hub_api.id
}

output "api_arn" {
  description = "ARN of the API Gateway"
  value       = aws_api_gateway_rest_api.security_hub_api.arn
}

output "api_url" {
  description = "URL of the API Gateway"
  value       = "https://${aws_api_gateway_rest_api.security_hub_api.id}.execute-api.${data.aws_region.current.name}.amazonaws.com/${var.environment}"
}

output "api_execution_arn" {
  description = "Execution ARN of the API Gateway"
  value       = aws_api_gateway_rest_api.security_hub_api.execution_arn
}

output "sechub_api_key_id" {
  description = "ID of the SecHub API key for Cognito config access"
  value       = aws_api_gateway_api_key.sechub_cognito_config_key.id
}

output "sechub_api_key_value" {
  description = "Value of the SecHub API key for Cognito config access"
  value       = aws_api_gateway_api_key.sechub_cognito_config_key.value
  sensitive   = true
}

data "aws_region" "current" {}