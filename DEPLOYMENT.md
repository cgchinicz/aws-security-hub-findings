# Deployment Guide

## Prerequisites

### Required Tools
- **Node.js** >= 18.0.0
- **Terraform** >= 1.0
- **AWS CLI** configured with appropriate credentials
- **Git** for version control

### AWS Resources
Before deployment, ensure these resources exist:

1. **Cognito User Pool** (`us-east-1_4QCl4RqHO`)
   - Client with secret enabled
   - ENTRA identity provider configured
   - Proper scopes and redirect URIs
   - **Note**: Client secret will be fetched dynamically by Lambda function

2. **SSL Certificate** in ACM (us-east-1)
   - For domain: `aws.sechub.findings.chinicz.com`

3. **Route 53 Hosted Zone** for `chinicz.com`

### Lambda Functions Deployed
The deployment creates two Lambda functions:

1. **Security Hub Function** (`security-hub-findings-security-hub-function`)
   - Handles authenticated API requests
   - Fetches Security Hub findings
   - Requires JWT token from Cognito

2. **Cognito Config Function** (`security-hub-findings-cognito-config-function`)
   - **Unauthenticated endpoint**: `/cognito-config`
   - Fetches current Cognito client secret dynamically
   - Called by Angular frontend before authentication
   - Solves dynamic client secret rotation issue

## Deployment Methods

### Automated Deployment (Recommended)

```bash
# Clone repository
git clone <repository-url>
cd security-hub-findings

# Run automated deployment
./deploy.sh
```

The script performs these steps:
1. Dependency validation
2. Angular production build
3. Artifact preparation
4. Configuration injection
5. Infrastructure deployment
6. Cache invalidation

### Manual Deployment

For step-by-step control:

```bash
# 1. Build frontend
cd frontend
npm install
npm run build:prod
cd ..

# 2. Prepare artifacts
cp -r frontend/dist/security-hub-findings-app/* terraform/frontend-dist/

# 3. Configure Terraform
cd terraform
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your values

# 4. Deploy infrastructure
terraform init
terraform plan
terraform apply

# 5. Invalidate cache
aws cloudfront create-invalidation \
  --distribution-id $(terraform output -raw cloudfront_distribution_id) \
  --paths "/*"
```

## Configuration Files

### Environment Variables
Update these files with your Cognito credentials:
- `frontend/src/environments/environment.ts` (development)
- `frontend/src/environments/environment.prod.ts` (production)

### Terraform Variables
Configure `terraform/terraform.tfvars`:
```hcl
aws_region    = "us-east-1"
environment   = "prod"
project_name  = "security-hub-findings"

domain_name         = "aws.sechub.findings.chinicz.com"
ssl_certificate_arn = "arn:aws:acm:us-east-1:641484007123:certificate/..."

cognito_user_pool_arn = "arn:aws:cognito-idp:us-east-1:641484007123:userpool/..."
cognito_client_id     = "4a2vb2k79v0niig5o1vj6vev00"
```

## Post-Deployment

### Verification Steps
1. **Check application**: Visit `https://aws.sechub.findings.chinicz.com`
2. **Test authentication**: Login with ENTRA credentials
3. **Verify API**: Check Security Hub findings display
4. **Monitor logs**: Review CloudWatch logs for errors

### Monitoring
- **CloudWatch Logs**: 
  - API Gateway access and execution logs
  - Security Hub Lambda function logs
  - Cognito Config Lambda function logs
- **X-Ray Tracing**: Request flow analysis for both Lambda functions
- **CloudFront Metrics**: CDN performance monitoring

### Key Endpoints After Deployment
- **Application**: `https://aws.sechub.findings.chinicz.com`
- **API Gateway**: `https://{api-id}.execute-api.us-east-1.amazonaws.com/prod`
- **Cognito Config** (unauthenticated): `https://{api-id}.execute-api.us-east-1.amazonaws.com/prod/cognito-config`
- **Security Hub Findings** (authenticated): `https://{api-id}.execute-api.us-east-1.amazonaws.com/prod/findings`

## Troubleshooting

### Common Issues
- **Build failures**: Check Node.js version and dependencies
- **Authentication errors**: Verify Cognito client configuration
- **API errors**: Check Lambda permissions and Security Hub access
- **Cache issues**: Wait for CloudFront invalidation (2-3 minutes)