resource "random_id" "bucket_suffix" {
  byte_length = 4
}

# S3 bucket for Angular application
resource "aws_s3_bucket" "app_bucket" {
  bucket = "${var.project_name}-app-${var.environment}-${random_id.bucket_suffix.hex}"

  tags = {
    Name        = "Angular Application Bucket"
    Description = "S3 bucket for hosting Angular application files"
  }
}

# Block all public access
resource "aws_s3_bucket_public_access_block" "app_bucket" {
  bucket = aws_s3_bucket.app_bucket.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Versioning configuration
resource "aws_s3_bucket_versioning" "app_bucket" {
  bucket = aws_s3_bucket.app_bucket.id
  versioning_configuration {
    status = "Enabled"
  }
}

# Server-side encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "app_bucket" {
  bucket = aws_s3_bucket.app_bucket.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Origin Access Identity for CloudFront
resource "aws_cloudfront_origin_access_identity" "app_oai" {
  comment = "OAI for ${var.project_name} Angular application"
}

# Bucket policy to allow CloudFront OAI access
resource "aws_s3_bucket_policy" "app_bucket_policy" {
  bucket = aws_s3_bucket.app_bucket.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "AllowCloudFrontAccess"
        Effect = "Allow"
        Principal = {
          AWS = aws_cloudfront_origin_access_identity.app_oai.iam_arn
        }
        Action   = "s3:GetObject"
        Resource = "${aws_s3_bucket.app_bucket.arn}/*"
      }
    ]
  })
}

# Frontend files will be uploaded by deploy.sh script after API Gateway ID injection
# This ensures the API Gateway ID placeholder is replaced before upload