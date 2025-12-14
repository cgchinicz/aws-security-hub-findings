variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (e.g., prod, dev, staging)"
  type        = string
  default     = "prod"
}

variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "security-hub-findings"
}

variable "domain_name" {
  description = "Custom domain name for the application"
  type        = string
  default     = "aws.sechub.findings.chinicz.com"
}

variable "ssl_certificate_arn" {
  description = "ARN of the SSL certificate for the custom domain"
  type        = string
  default     = "arn:aws:acm:us-east-1:641484007123:certificate/4255f88a-5222-4983-b877-c55358ed5e44"
}

variable "cognito_user_pool_arn" {
  description = "ARN of the existing Cognito User Pool"
  type        = string
  default     = "arn:aws:cognito-idp:us-east-1:641484007123:userpool/us-east-1_4qcl4rqho"
}

variable "cognito_client_id" {
  description = "Cognito User Pool Client ID"
  type        = string
  default     = "4a2vb2k79v0niig5o1vj6vev00"
}

variable "cognito_domain" {
  description = "Cognito domain for authentication"
  type        = string
  default     = "https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com"
}