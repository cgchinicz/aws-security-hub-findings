# Terraform variables for Security Hub Findings Application

aws_region    = "us-east-1"
environment   = "prod"
project_name  = "security-hub-findings"

# Custom domain configuration
domain_name         = "aws.sechub.findings.chinicz.com"
ssl_certificate_arn = "arn:aws:acm:us-east-1:641484007123:certificate/4255f88a-5222-4983-b877-c55358ed5e44"

# Cognito configuration
cognito_user_pool_arn = "arn:aws:cognito-idp:us-east-1:641484007123:userpool/us-east-1_4qcl4rqho"
cognito_client_id     = "4a2vb2k79v0niig5o1vj6vev00"
cognito_domain        = "https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com"