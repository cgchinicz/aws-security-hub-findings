# IAM role for Lambda function
resource "aws_iam_role" "lambda_role" {
  name = "${var.project_name}-lambda-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Name        = "${var.project_name}-lambda-role"
    Environment = var.environment
  }
}

# IAM policy for Security Hub and Cognito access
resource "aws_iam_policy" "lambda_security_hub_policy" {
  name        = "${var.project_name}-lambda-security-hub-policy"
  description = "Policy for Lambda to access Security Hub and Cognito"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "securityhub:GetFindings",
          "securityhub:DescribeHub",
          "securityhub:GetInsightResults",
          "securityhub:GetInsights"
        ]
        Resource = "*"
      },
      {
        Effect = "Allow"
        Action = [
          "cognito-idp:DescribeUserPoolClient"
        ]
        Resource = "*"
      }
    ]
  })
}

# IAM policy for Cognito access
resource "aws_iam_policy" "lambda_cognito_policy" {
  name        = "${var.project_name}-lambda-cognito-policy"
  description = "Policy for Lambda to access Cognito User Pool"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "cognito-idp:DescribeUserPoolClient"
        ]
        Resource = "*"
      }
    ]
  })
}

# IAM policy for CloudWatch Logs
resource "aws_iam_policy" "lambda_logs_policy" {
  name        = "${var.project_name}-lambda-logs-policy"
  description = "Policy for Lambda to write to CloudWatch Logs"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "arn:aws:logs:*:*:*"
      }
    ]
  })
}

# Attach policies to role
resource "aws_iam_role_policy_attachment" "lambda_security_hub_policy_attachment" {
  role       = aws_iam_role.lambda_role.name
  policy_arn = aws_iam_policy.lambda_security_hub_policy.arn
}

resource "aws_iam_role_policy_attachment" "lambda_cognito_policy_attachment" {
  role       = aws_iam_role.lambda_role.name
  policy_arn = aws_iam_policy.lambda_cognito_policy.arn
}

resource "aws_iam_role_policy_attachment" "lambda_logs_policy_attachment" {
  role       = aws_iam_role.lambda_role.name
  policy_arn = aws_iam_policy.lambda_logs_policy.arn
}

# IAM policy attachment for X-Ray tracing
resource "aws_iam_role_policy_attachment" "lambda_xray_policy_attachment" {
  role       = aws_iam_role.lambda_role.name
  policy_arn = "arn:aws:iam::aws:policy/AWSXRayDaemonWriteAccess"
}

# CloudWatch Log Groups
resource "aws_cloudwatch_log_group" "lambda_logs" {
  name              = "/aws/lambda/${var.project_name}-security-hub-function"
  retention_in_days = 14

  tags = {
    Name        = "${var.project_name}-lambda-logs"
    Environment = var.environment
  }
}

resource "aws_cloudwatch_log_group" "cognito_config_logs" {
  name              = "/aws/lambda/${var.project_name}-cognito-config-function"
  retention_in_days = 14

  tags = {
    Name        = "${var.project_name}-cognito-config-logs"
    Environment = var.environment
  }
}

# Lambda function
resource "aws_lambda_function" "security_hub_function" {
  filename         = data.archive_file.lambda_zip.output_path
  function_name    = "${var.project_name}-security-hub-function"
  role            = aws_iam_role.lambda_role.arn
  handler         = "lambda_function.lambda_handler"
  source_code_hash = data.archive_file.lambda_zip.output_base64sha256
  runtime         = "python3.9"
  timeout         = 30
  memory_size     = 512

  environment {
    variables = {
      LOG_LEVEL = "INFO"
      REGION    = data.aws_region.current.name
    }
  }

  # Enable X-Ray tracing
  tracing_config {
    mode = "Active"
  }

  depends_on = [
    aws_iam_role_policy_attachment.lambda_security_hub_policy_attachment,
    aws_iam_role_policy_attachment.lambda_logs_policy_attachment,
    aws_iam_role_policy_attachment.lambda_xray_policy_attachment,
    aws_cloudwatch_log_group.lambda_logs,
  ]

  tags = {
    Name        = "${var.project_name}-security-hub-function"
    Environment = var.environment
  }
}

resource "aws_lambda_function" "cognito_config_function" {
  filename         = data.archive_file.cognito_config_zip.output_path
  function_name    = "${var.project_name}-cognito-config-function"
  role            = aws_iam_role.lambda_role.arn
  handler         = "cognito_config.lambda_handler"
  source_code_hash = data.archive_file.cognito_config_zip.output_base64sha256
  runtime         = "python3.9"
  timeout         = 30
  memory_size     = 256

  environment {
    variables = {
      LOG_LEVEL = "INFO"
      REGION    = data.aws_region.current.name
    }
  }

  # Enable X-Ray tracing
  tracing_config {
    mode = "Active"
  }

  depends_on = [
    aws_iam_role_policy_attachment.lambda_cognito_policy_attachment,
    aws_iam_role_policy_attachment.lambda_logs_policy_attachment,
    aws_iam_role_policy_attachment.lambda_xray_policy_attachment,
    aws_cloudwatch_log_group.cognito_config_logs,
  ]

  tags = {
    Name        = "${var.project_name}-cognito-config-function"
    Environment = var.environment
  }
}

# Data sources
data "aws_region" "current" {}

# Create Lambda deployment package
data "archive_file" "lambda_zip" {
  type        = "zip"
  output_path = "${path.module}/lambda_function.zip"
  
  source {
    content  = file("${path.root}/../backend/lambda/lambda_function.py")
    filename = "lambda_function.py"
  }
  
  source {
    content  = file("${path.root}/../backend/lambda/security_hub_processor.py")
    filename = "security_hub_processor.py"
  }
  
  source {
    content  = file("${path.root}/../backend/lambda/error_handler.py")
    filename = "error_handler.py"
  }
}

# Create Cognito Config Lambda deployment package
data "archive_file" "cognito_config_zip" {
  type        = "zip"
  output_path = "${path.module}/cognito_config_function.zip"
  
  source {
    content  = file("${path.root}/../backend/lambda/cognito_config.py")
    filename = "cognito_config.py"
  }
}