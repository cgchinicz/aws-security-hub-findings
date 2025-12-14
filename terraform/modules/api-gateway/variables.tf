variable "project_name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g., prod, dev, staging)"
  type        = string
}

variable "lambda_function_arn" {
  description = "ARN of the Lambda function"
  type        = string
}

variable "lambda_function_name" {
  description = "Name of the Lambda function"
  type        = string
}

variable "lambda_function_invoke_arn" {
  description = "Invoke ARN of the Lambda function"
  type        = string
}

variable "cognito_user_pool_arn" {
  description = "ARN of the Cognito User Pool"
  type        = string
}

variable "cognito_client_id" {
  description = "Cognito User Pool Client ID"
  type        = string
}

variable "cognito_config_function_arn" {
  description = "ARN of the Cognito Config Lambda function"
  type        = string
}

variable "cognito_config_function_name" {
  description = "Name of the Cognito Config Lambda function"
  type        = string
}

variable "cognito_config_function_invoke_arn" {
  description = "Invoke ARN of the Cognito Config Lambda function"
  type        = string
}