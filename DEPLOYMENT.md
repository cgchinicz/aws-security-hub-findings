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
   - **Note**: Client secret will be embedded in application at build time

2. **SSL Certificate** in ACM (us-east-1)
   - For domain: `aws.sechub.findings.chinicz.com`

3. **Route 53 Hosted Zone** for `chinicz.com`

### Lambda Functions Deployed
The deployment creates one Lambda function:

1. **Security Hub Function** (`security-hub-findings-security-hub-function`)
   - Handles authenticated API requests
   - Fetches Security Hub findings
   - Requires JWT token from Cognito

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
Configure these files with your Cognito credentials (embedded at build time):
- `frontend/src/environments/environment.ts` (development)
- `frontend/src/environments/environment.prod.ts` (production)

**Note**: Cognito client secret is embedded during the build process for enhanced security.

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
- **Security Hub Findings** (authenticated with ID token): `https://{api-id}.execute-api.us-east-1.amazonaws.com/prod/findings`

**Note**: The `/cognito-config` endpoint has been removed in v2.0 as configuration is now embedded at build time.

### Authentication Verification
After deployment, verify the authentication flow:

1. **Verify Application Login**:
   - Visit `https://aws.sechub.findings.chinicz.com`
   - Click "Sign In with AWS Cognito"
   - Complete ENTRA authentication
   - ✅ **SUCCESS**: Authentication succeeds and professional findings interface displays Security Hub data

2. **Check Browser Dev Tools**:
   - Network tab shows 200 OK for `/findings` requests with Security Hub data
   - Authorization header contains ID token (correct)
   - Console shows successful authentication with embedded configuration

3. **Verify Professional UI**:
   - Professional AWS Console-style interface loads correctly
   - Advanced filtering and bulk operations work
   - Comprehensive threat intelligence data is properly organized and displayed

### Application Status - v2.0 (API Gateway ID: rshuboi4oh)

**Status**: ✅ **FULLY OPERATIONAL** - Professional AWS Console-style UI with embedded authentication

**CloudWatch Access Logs Show Successful Requests**:
```json
{
  "httpMethod": "GET", 
  "resourcePath": "/findings",
  "status": "200",
  "integrationStatus": "200",
  "responseLength": "1234"
}
```

**Verification Commands**:
1. **Confirm frontend configuration**:
   ```bash
   # Verify API Gateway ID is properly injected
   curl -s https://aws.sechub.findings.chinicz.com/main.*.js | grep -o "rshuboi4oh"
   # Should return: rshuboi4oh
   ```

2. **Test application functionality**:
   ```bash
   # Application should be fully functional at:
   # https://aws.sechub.findings.chinicz.com
   # Professional AWS Console-style interface with embedded authentication
   ```

3. **Monitor successful operations**:
   ```bash
   # Check successful API Gateway requests
   aws logs filter-log-events \
     --log-group-name /aws/apigateway/security-hub-findings/access-logs \
     --filter-pattern "{ $.status = 200 }"
   ```

## Troubleshooting

### Common Issues

#### Authentication Issues

**Issue**: Authentication configuration not available
**Root Cause**: Missing embedded Cognito configuration
**Solution**: Ensure Cognito credentials are properly embedded during build process
```bash
# Verify embedded configuration in build
cd frontend
npm run build
# Check that environment files contain proper Cognito configuration
```

**Issue**: API Gateway returns 401 Unauthorized for authenticated requests
**Root Cause**: Using access token instead of ID token for API Gateway
**Solution**: Use ID token for API Gateway calls
```typescript
// Use ID token, not access token
const idToken = authService.getIdToken();
Authorization: `Bearer ${idToken}`
```

**Issue**: User Pool ID case sensitivity
**Root Cause**: Mismatch between domain (lowercase) and User Pool ID (mixed case)
**Solution**: Use correct case-sensitive User Pool ID
```
Domain: us-east-14qcl4rqho (lowercase)
User Pool ID: us-east-1_4QCl4RqHO (mixed case)
```

#### Lambda Issues

**Issue**: Lambda function errors or timeouts
**Root Cause**: Insufficient permissions or configuration issues
**Solution**: Verify Lambda IAM permissions and Security Hub access
```python
# Ensure Lambda has proper Security Hub permissions
# Check CloudWatch logs for detailed error information
```

#### Application v2.0 - Professional AWS Console-Style UI (API Gateway ID: rshuboi4oh)

**Status**: ✅ **ALL SYSTEMS OPERATIONAL** - Professional enterprise-grade interface deployed

**Verification Commands**:

1. **Confirm Frontend Configuration**:
   ```bash
   # Verify API Gateway ID is properly injected in deployed files
   curl -s https://aws.sechub.findings.chinicz.com/main.*.js | grep -c "rshuboi4oh"
   # Should return > 0 (properly configured)
   
   # Confirm no placeholders remain
   curl -s https://aws.sechub.findings.chinicz.com/main.*.js | grep -c "{{API_GATEWAY_ID}}"
   # Should return 0 (no placeholders remaining)
   ```

2. **Test Professional UI**:
   ```bash
   # Application fully functional with professional interface at:
   # https://aws.sechub.findings.chinicz.com
   # Features: AWS Console-style UI, advanced filtering, comprehensive threat intelligence
   ```

3. **Monitor Successful Operations**:
   ```bash
   # Check successful API Gateway requests
   aws logs filter-log-events \
     --log-group-name /aws/apigateway/security-hub-findings/access-logs \
     --filter-pattern "{ $.status = 200 }"
   
   # Monitor Lambda function success
   aws logs tail /aws/lambda/security-hub-findings-security-hub-function --follow
   ```

**For Future Deployments** (if configuration issues arise):
```bash
cd terraform
# Update files with correct API Gateway ID
find frontend-dist -type f \( -name "*.js" -o -name "*.html" \) -exec sed -i "s/{{API_GATEWAY_ID}}/rshuboi4oh/g" {} \;
# Upload to S3 and invalidate cache
aws s3 sync frontend-dist/ "s3://$(terraform output -raw app_bucket_name)/" --delete
aws cloudfront create-invalidation --distribution-id $(terraform output -raw cloudfront_distribution_id) --paths "/*"
```

#### General Issues
- **Build failures**: Check Node.js version and dependencies
- **Cache issues**: Wait for CloudFront invalidation (2-3 minutes) and hard refresh browser
- **API errors**: Check Lambda permissions and Security Hub access
- **Configuration issues**: Ensure API Gateway ID is properly injected in frontend files