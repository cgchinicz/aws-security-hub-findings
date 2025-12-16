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



data "aws_region" "current" {}