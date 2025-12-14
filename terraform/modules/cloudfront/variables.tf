variable "project_name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g., prod, dev, staging)"
  type        = string
}

variable "s3_bucket_id" {
  description = "ID of the S3 bucket for the Angular application"
  type        = string
}

variable "s3_bucket_domain_name" {
  description = "Domain name of the S3 bucket"
  type        = string
}

variable "ssl_certificate_arn" {
  description = "ARN of the SSL certificate for the custom domain"
  type        = string
}

variable "domain_name" {
  description = "Custom domain name for the application"
  type        = string
}

variable "origin_access_identity_path" {
  description = "CloudFront access identity path for the OAI"
  type        = string
}