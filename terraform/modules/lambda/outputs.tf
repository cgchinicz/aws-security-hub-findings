output "function_arn" {
  description = "ARN of the Lambda function"
  value       = aws_lambda_function.security_hub_function.arn
}

output "function_name" {
  description = "Name of the Lambda function"
  value       = aws_lambda_function.security_hub_function.function_name
}

output "function_invoke_arn" {
  description = "Invoke ARN of the Lambda function"
  value       = aws_lambda_function.security_hub_function.invoke_arn
}

output "lambda_role_arn" {
  description = "ARN of the Lambda IAM role"
  value       = aws_iam_role.lambda_role.arn
}

output "cognito_config_function_arn" {
  description = "ARN of the Cognito Config Lambda function"
  value       = aws_lambda_function.cognito_config_function.arn
}

output "cognito_config_function_name" {
  description = "Name of the Cognito Config Lambda function"
  value       = aws_lambda_function.cognito_config_function.function_name
}

output "cognito_config_function_invoke_arn" {
  description = "Invoke ARN of the Cognito Config Lambda function"
  value       = aws_lambda_function.cognito_config_function.invoke_arn
}