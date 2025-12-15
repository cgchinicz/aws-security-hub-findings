output "terraform_state_bucket" {
  description = "Name of the S3 bucket for Terraform state"
  value       = "security-hub-findings-terraform-state-bucket"
}

output "app_bucket_name" {
  description = "Name of the S3 bucket for the Angular application"
  value       = module.s3.app_bucket_name
}

output "cloudfront_distribution_id" {
  description = "ID of the CloudFront distribution"
  value       = module.cloudfront.distribution_id
}

output "cloudfront_domain_name" {
  description = "Domain name of the CloudFront distribution"
  value       = module.cloudfront.distribution_domain_name
}

output "api_gateway_url" {
  description = "URL of the API Gateway"
  value       = module.api_gateway.api_url
}

output "lambda_function_name" {
  description = "Name of the Lambda function"
  value       = module.lambda.function_name
}

output "custom_domain_name" {
  description = "Custom domain name for the application"
  value       = var.domain_name
}

output "api_gateway_id" {
  description = "ID of the API Gateway"
  value       = module.api_gateway.api_id
}

output "sechub_api_key_id" {
  description = "ID of the SecHub API key for Cognito config access"
  value       = module.api_gateway.sechub_api_key_id
}

output "sechub_api_key_value" {
  description = "Value of the SecHub API key for Cognito config access"
  value       = module.api_gateway.sechub_api_key_value
  sensitive   = true
}