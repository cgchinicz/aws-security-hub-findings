output "app_bucket_id" {
  description = "ID of the S3 bucket for the Angular application"
  value       = aws_s3_bucket.app_bucket.id
}

output "app_bucket_name" {
  description = "Name of the S3 bucket for the Angular application"
  value       = aws_s3_bucket.app_bucket.bucket
}

output "app_bucket_arn" {
  description = "ARN of the S3 bucket for the Angular application"
  value       = aws_s3_bucket.app_bucket.arn
}

output "app_bucket_domain_name" {
  description = "Domain name of the S3 bucket"
  value       = aws_s3_bucket.app_bucket.bucket_domain_name
}

output "origin_access_identity_id" {
  description = "ID of the CloudFront Origin Access Identity"
  value       = aws_cloudfront_origin_access_identity.app_oai.id
}

output "origin_access_identity_iam_arn" {
  description = "IAM ARN of the CloudFront Origin Access Identity"
  value       = aws_cloudfront_origin_access_identity.app_oai.iam_arn
}

output "origin_access_identity_path" {
  description = "CloudFront access identity path for the OAI"
  value       = aws_cloudfront_origin_access_identity.app_oai.cloudfront_access_identity_path
}