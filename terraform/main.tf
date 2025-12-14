terraform {
  required_version = ">= 1.0"
  
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  backend "s3" {
    bucket = "security-hub-findings-terraform-state-bucket"
    key    = "terraform.tfstate"
    region = "us-east-1"
  }
}

provider "aws" {
  region = var.aws_region
  
  default_tags {
    tags = {
      Project     = "security-hub-findings"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

# Data sources
data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

resource "random_id" "bucket_suffix" {
  byte_length = 4
}

# Module imports
module "s3" {
  source = "./modules/s3"
  
  project_name = var.project_name
  environment  = var.environment
}

module "cloudfront" {
  source = "./modules/cloudfront"
  
  project_name                 = var.project_name
  environment                 = var.environment
  s3_bucket_id                = module.s3.app_bucket_id
  s3_bucket_domain_name       = module.s3.app_bucket_domain_name
  ssl_certificate_arn         = var.ssl_certificate_arn
  domain_name                 = var.domain_name
  origin_access_identity_path = module.s3.origin_access_identity_path
}

module "lambda" {
  source = "./modules/lambda"
  
  project_name = var.project_name
  environment  = var.environment
}

module "api_gateway" {
  source = "./modules/api-gateway"
  
  project_name                        = var.project_name
  environment                        = var.environment
  lambda_function_arn                = module.lambda.function_arn
  lambda_function_name               = module.lambda.function_name
  lambda_function_invoke_arn         = module.lambda.function_invoke_arn
  cognito_config_function_arn        = module.lambda.cognito_config_function_arn
  cognito_config_function_name       = module.lambda.cognito_config_function_name
  cognito_config_function_invoke_arn = module.lambda.cognito_config_function_invoke_arn
  cognito_user_pool_arn              = var.cognito_user_pool_arn
  cognito_client_id                  = var.cognito_client_id
}

module "route53" {
  source = "./modules/route53"
  
  domain_name                  = var.domain_name
  cloudfront_distribution_id   = module.cloudfront.distribution_id
  cloudfront_domain_name       = module.cloudfront.distribution_domain_name
  cloudfront_hosted_zone_id    = module.cloudfront.distribution_hosted_zone_id
}