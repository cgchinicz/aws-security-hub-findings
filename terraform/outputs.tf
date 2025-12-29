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

output "workflow_tracker_table_name" {
  description = "Name of the DynamoDB workflow tracker table"
  value       = module.dynamodb.table_name
}

output "workflow_tracker_table_arn" {
  description = "ARN of the DynamoDB workflow tracker table"
  value       = module.dynamodb.table_arn
}

