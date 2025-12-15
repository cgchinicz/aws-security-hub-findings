# Security Hub Findings Application v1.0

A comprehensive web interface for SOC agents to view AWS Security Hub findings without requiring direct AWS console access. Built with Angular, AWS Lambda, and deployed via Terraform.

## 🎉 Version 1.0 - Production Ready

**Status**: ✅ **FULLY OPERATIONAL** - All features working as designed

- ✅ Complete ENTRA (Azure AD) authentication integration
- ✅ Dynamic Cognito client secret management
- ✅ Secure API Gateway with JWT authorization
- ✅ Real-time Security Hub findings display
- ✅ Automated deployment pipeline
- ✅ Comprehensive monitoring and logging

## 🏗️ Architecture

- **Frontend**: Angular 17 SPA with Material Design
- **Backend**: Python Lambda functions with comprehensive error handling
- **API**: API Gateway with Cognito JWT authorization
- **Storage**: S3 with CloudFront CDN and Origin Access Identity
- **DNS**: Route 53 with custom domain and SSL certificate
- **Monitoring**: CloudWatch logs, X-Ray tracing, and detailed metrics
- **Infrastructure**: Terraform modules for reproducible deployments

## 📁 Project Structure

```
├── frontend/                    # Angular 17 application
│   ├── src/app/
│   │   ├── core/               # Core services (auth, findings)
│   │   │   └── services/       # Authentication & API services
│   │   ├── features/           # Feature modules (auth, findings)
│   │   │   ├── auth/          # Login, callback components
│   │   │   └── findings/      # Dashboard, detail components
│   │   └── shared/            # Shared components & utilities
│   └── src/environments/      # Environment configurations
├── backend/
│   └── lambda/                # Python Lambda functions
│       ├── security_hub_processor.py  # Security Hub API integration
│       ├── error_handler.py           # Error handling utilities
│       └── test_*.py                  # Property-based tests
├── terraform/                 # Infrastructure as Code
│   ├── modules/              # Reusable Terraform modules
│   │   ├── s3/              # S3 + OAI + file uploads
│   │   ├── cloudfront/      # CDN with custom domain
│   │   ├── lambda/          # Lambda function + IAM
│   │   ├── api-gateway/     # REST API + Cognito auth
│   │   └── route53/         # DNS configuration
│   ├── frontend-dist/       # Built Angular artifacts (generated)
│   ├── main.tf             # Root configuration
│   ├── variables.tf        # Variable definitions
│   ├── outputs.tf          # Output values
│   └── terraform.tfvars    # Configuration values
├── deploy.sh                # Automated deployment script
├── AUTHENTICATION.md        # Authentication architecture guide
├── DEPLOYMENT.md           # Deployment instructions
├── ok.py                   # Reference Python implementation
└── .kiro/specs/           # Project specifications
```

## 🚀 Quick Start

### Option 1: Automated Deployment (Recommended)

```bash
# Run the automated deployment script
./deploy.sh
```

The script will:
1. Check dependencies (Terraform, Node.js, AWS CLI)
2. Build the Angular frontend with production optimizations
3. Copy build artifacts to Terraform directory
4. Update frontend configuration with existing API Gateway ID (if available)
5. Create S3 bucket for Terraform state management
6. Deploy infrastructure via Terraform
7. Upload frontend files to S3 with proper content types and cache headers
8. Create CloudFront invalidation to clear cache
9. Provide deployment URLs and next steps

## 📋 Deployment Pipeline Details

### Build Process Integration

The deployment pipeline seamlessly integrates the Angular build process with Terraform infrastructure deployment:

#### 1. **Frontend Build Phase**
```bash
# Clear Angular cache for fresh build
rm -rf frontend/.angular/cache frontend/dist

# Install dependencies if needed
npm install

# Build production bundle with optimizations
npm run build:prod
```

**Output**: Optimized, minified files in `frontend/dist/security-hub-findings-app/`

#### 2. **Artifact Preparation**
```bash
# Copy build artifacts to Terraform directory
cp -r frontend/dist/security-hub-findings-app/* terraform/frontend-dist/
```

**Purpose**: Makes build artifacts available to Terraform for S3 upload

#### 3. **Infrastructure Deployment**
```bash
# Create Terraform state bucket (if needed)
aws s3api create-bucket --bucket security-hub-findings-terraform-state-bucket

# Deploy infrastructure
terraform init && terraform apply
```

**Key Integration Points**:
- **Dynamic Configuration**: API Gateway ID is injected into frontend files during deployment
- **File Upload**: All frontend files are uploaded to S3 with proper content types and cache headers
- **Cache Management**: CloudFront invalidation ensures users get the latest version

#### 4. **Configuration Injection Process**

The pipeline includes an optimized configuration injection mechanism:

1. **Build artifacts** are copied to the Terraform directory
2. **Deploy script checks** for existing API Gateway ID from previous deployments
3. **Configuration is updated** before Terraform runs (eliminates timing issues)
4. **Terraform deploys** infrastructure and uploads pre-configured files
5. **CloudFront cache** is invalidated to serve updated files immediately

```mermaid
graph TD
    A[Angular Build] --> B[Copy to terraform/frontend-dist/]
    B --> C[Update Config with API Gateway ID]
    C --> D[Terraform Apply]
    D --> E[Create AWS Resources]
    E --> F[Upload Pre-configured Files to S3]
    F --> G[Invalidate CloudFront]
    G --> H[Application Ready]
```

**Key Improvements:**
- **Eliminates timing conflicts** between file modification and upload
- **Consistent file hashes** for reliable change detection
- **Faster deployments** with fewer Terraform resource dependencies
- **More reliable** configuration injection process

#### 5. **File Management Strategy**

- **Content Types**: Automatically set based on file extensions (HTML, CSS, JS, ICO)
- **Cache Headers**: Optimized for performance:
  - HTML files: `no-cache` (always fresh)
  - CSS/JS files: `max-age=31536000` (1 year cache)
  - Other files: `max-age=3600` (1 hour cache)
- **Change Detection**: Uses consistent MD5 file hashes for reliable change detection
- **Upload Optimization**: Only modified files are uploaded to S3
- **Configuration Timing**: API Gateway ID injection happens before file upload (eliminates hash inconsistencies)

#### 6. **State Management**

- **Terraform State**: Stored in dedicated S3 bucket with versioning and encryption
- **Build Artifacts**: Managed through Terraform for consistent deployments
- **Configuration**: Environment-specific settings injected at deployment time

### Option 2: Manual Deployment

For more control over the deployment process:

1. **Configure AWS credentials:**
   ```bash
   aws configure
   ```

2. **Set up Terraform variables:**
   ```bash
   cp terraform/terraform.tfvars.example terraform/terraform.tfvars
   # Edit terraform.tfvars with your values
   ```

3. **Build frontend:**
   ```bash
   cd frontend
   npm install
   npm run build:prod
   cd ..
   ```

4. **Prepare artifacts:**
   ```bash
   # Copy build artifacts to Terraform directory
   cp -r frontend/dist/security-hub-findings-app/* terraform/frontend-dist/
   
   # Update configuration with API Gateway ID (if exists)
   cd terraform
   API_GATEWAY_ID=$(terraform output -raw api_gateway_id 2>/dev/null || echo "")
   if [ -n "$API_GATEWAY_ID" ]; then
     find ../terraform/frontend-dist -type f \( -name "*.js" -o -name "*.html" \) -exec sed -i "s/{{API_GATEWAY_ID}}/$API_GATEWAY_ID/g" {} \;
   fi
   cd ..
   ```

5. **Create state bucket:**
   ```bash
   aws s3api create-bucket --bucket security-hub-findings-terraform-state-bucket --region us-east-1
   aws s3api put-bucket-versioning --bucket security-hub-findings-terraform-state-bucket --versioning-configuration Status=Enabled
   ```

6. **Deploy infrastructure:**
   ```bash
   cd terraform
   terraform init
   terraform plan
   terraform apply
   ```

7. **Invalidate CloudFront cache:**
   ```bash
   aws cloudfront create-invalidation --distribution-id $(terraform output -raw cloudfront_distribution_id) --paths "/*"
   ```

## 🔄 Deployment Pipeline Architecture

### Integration Flow

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Script as deploy.sh
    participant Angular as Angular CLI
    participant TF as Terraform
    participant AWS as AWS Services
    
    Dev->>Script: ./deploy.sh
    Script->>Angular: npm run build:prod
    Angular-->>Script: Build artifacts
    Script->>Script: Copy to terraform/frontend-dist/
    Script->>AWS: Create state bucket (if needed)
    Script->>TF: terraform init & apply
    TF->>AWS: Create infrastructure
    TF->>TF: Inject API Gateway ID
    TF->>AWS: Upload files to S3
    TF->>AWS: Create CloudFront invalidation
    AWS-->>Dev: Application ready
```

### Key Components

1. **Build System**: Angular CLI with production optimizations
2. **Configuration Management**: Pre-deployment API endpoint injection (eliminates timing issues)
3. **Infrastructure as Code**: Terraform modules for AWS resources
4. **Content Delivery**: S3 + CloudFront with optimized caching
5. **State Management**: Remote state in S3 with versioning
6. **Cache Invalidation**: Automatic CloudFront cache clearing
7. **Reliability**: Consistent file hashing and change detection

## ⚙️ Configuration

### Required AWS Resources

Before deployment, ensure you have:

1. **Cognito User Pool** with these settings:
   - Client ID: `4a2vb2k79v0niig5o1vj6vev00`
   - Client Secret: Required for Basic Authentication
   - Domain: `https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com`
   - Scopes: `aws.cognito.signin.user.admin email openid phone profile`
   - **Authentication Flow**: Authorization Code Grant with client secret
   - **Identity Providers**: Supports ENTRA (Azure AD) integration

2. **SSL Certificate** in ACM (us-east-1):
   - ARN: `arn:aws:acm:us-east-1:641484007123:certificate/4255f88a-5222-4983-b877-c55358ed5e44`

3. **Route 53 Hosted Zone** for `chinicz.com`

### Terraform Variables

Update `terraform/terraform.tfvars`:

```hcl
aws_region    = "us-east-1"
environment   = "prod"
project_name  = "security-hub-findings"

# Custom domain configuration
domain_name         = "aws.sechub.findings.chinicz.com"
ssl_certificate_arn = "arn:aws:acm:us-east-1:641484007123:certificate/4255f88a-5222-4983-b877-c55358ed5e44"

# Cognito configuration
cognito_user_pool_arn = "arn:aws:cognito-idp:us-east-1:641484007123:userpool/us-east-1_XXXXXXXXX"
cognito_client_id     = "4a2vb2k79v0niig5o1vj6vev00"
```

## 🔧 Development

### Frontend Development

```bash
cd frontend
npm install
npm start  # Development server on http://localhost:4200
```

**Authentication Configuration:**
- **Dynamic client secret fetching**: No hardcoded credentials in frontend
- **Cognito Config Lambda**: Dedicated function to fetch current client secret
- **SecHub API Key Security**: Cognito config endpoint protected with API key authentication
- **ID Token Usage**: Uses ID tokens for API Gateway calls (critical for authorization)
- Uses Basic Authentication (RFC 7617) for token exchange
- Automatic token refresh with 15-minute expiration handling
- ENTRA (Azure AD) integration support
- Session-based configuration caching for performance

### Backend Development

```bash
cd backend/lambda
pip install -r requirements.txt
python -m pytest test_*.py  # Run property-based tests
```

**Lambda Configuration:**
- **Security Hub Function**: Main API handler with Security Hub read permissions
- **Cognito Config Function**: Unauthenticated endpoint for dynamic client secret fetching
- Python 3.9 runtime with AWS SDK
- X-Ray tracing enabled for both functions
- CloudWatch structured logging
- Minimal IAM permissions for security

### Testing

The project includes comprehensive property-based tests:

```bash
# Frontend tests
cd frontend && npm test

# Backend property-based tests
cd backend/lambda && python -m pytest test_*.py -v

# Infrastructure tests
cd terraform/modules/s3 && python -m pytest test_s3_security.py -v
```

## 🌟 Features

### Security Features
- 🔐 AWS Cognito JWT authentication with dynamic client secret fetching
- 🎯 **ID Token Authorization**: Uses ID tokens for API Gateway (critical implementation detail)
- 🛡️ API Gateway with Cognito User Pool authorizer
- 🔒 Private S3 bucket with Origin Access Identity
- 🌐 HTTPS-only access with custom SSL certificate
- 🔑 **SecHub API Key Protection**: Cognito config endpoint secured with API key
- 🔑 Dynamic client secret management (no hardcoded credentials)
- 📊 Comprehensive logging and monitoring

### Application Features
- 📱 Responsive Angular Material Design interface
- 🔄 Real-time findings display with 60-second auto-refresh
- 🔍 Advanced filtering and search capabilities
- 📋 Detailed finding views with remediation guidance
- ⚡ Optimized performance with CloudFront CDN
- 🎯 Property-based testing for reliability

### Monitoring & Observability
- 📈 CloudWatch detailed metrics and custom dashboards
- 🔍 X-Ray distributed tracing for API Gateway and Lambda
- 📝 Structured logging with request correlation IDs
- 🚨 Error tracking and alerting capabilities

## 🌐 Access URLs

After deployment:

- **Application**: `https://aws.sechub.findings.chinicz.com`
- **CloudFront**: `https://{distribution-id}.cloudfront.net`
- **API Gateway**: `https://{api-id}.execute-api.us-east-1.amazonaws.com/prod`

## 🔍 Monitoring

### CloudWatch Logs
- API Gateway Access Logs: `/aws/apigateway/security-hub-findings/access-logs`
- API Gateway Execution Logs: `API-Gateway-Execution-Logs_{api-id}/prod`
- Lambda Logs: `/aws/lambda/security-hub-findings-security-hub-function`

### X-Ray Tracing
- Service Map: View request flow from API Gateway → Lambda → Security Hub
- Trace Analysis: Identify performance bottlenecks and errors
- Error Analysis: Root cause analysis for failed requests

## 🛠️ Troubleshooting

### Common Issues

1. **Build Errors**: Ensure Node.js >= 18 and run `npm install`
2. **Terraform Errors**: Check AWS credentials and permissions
3. **Authentication Issues**: Verify Cognito configuration and scopes
4. **API Errors**: Check CloudWatch logs and X-Ray traces
5. **Configuration Issues**: Ensure API Gateway ID is properly injected into frontend files
6. **Cache Issues**: Wait 2-3 minutes after deployment for CloudFront invalidation to complete

### Deployment Pipeline Issues

**Problem**: Files not updating after deployment
**Solution**: 
```bash
# Force CloudFront invalidation
aws cloudfront create-invalidation --distribution-id $(cd terraform && terraform output -raw cloudfront_distribution_id) --paths "/*"

# Hard refresh browser (Ctrl+F5 or Cmd+Shift+R)
```

**Problem**: API Gateway ID not found in frontend
**Status**: ✅ **RESOLVED** - API Gateway ID properly injected
**Current API Gateway ID**: `rshuboi4oh`

**Verification Commands**:
```bash
# 1. Verify API Gateway ID injection worked
grep -r "{{API_GATEWAY_ID}}" terraform/frontend-dist/
# Should return no results (no placeholders remaining)

# 2. Confirm correct API Gateway ID is present
grep -r "rshuboi4oh" terraform/frontend-dist/
# Should find the API Gateway ID in JavaScript files

# 3. Test deployed application
curl -s https://aws.sechub.findings.chinicz.com/main.*.js | grep -o "rshuboi4oh"
# Should return the API Gateway ID

# 4. Verify application functionality
# Visit https://aws.sechub.findings.chinicz.com
# Should load correctly and allow authentication
```

**If issues arise in future deployments**:
```bash
# Manual update process (if needed)
cd terraform
find frontend-dist -type f \( -name "*.js" -o -name "*.html" \) -exec sed -i "s/{{API_GATEWAY_ID}}/rshuboi4oh/g" {} \;
aws s3 sync frontend-dist/ "s3://$(terraform output -raw app_bucket_name)/" --delete
aws cloudfront create-invalidation --distribution-id $(terraform output -raw cloudfront_distribution_id) --paths "/*"
```

**Problem**: Authentication fails with "invalid_client_secret"
**Solution**: Check dynamic client secret fetching:
```bash
# Test the cognito-config endpoint
curl https://{api-id}.execute-api.us-east-1.amazonaws.com/prod/cognito-config

# Should return: {"clientId": "...", "clientSecret": "...", "userPoolId": "..."}

# Verify Cognito client configuration
aws cognito-idp describe-user-pool-client \
  --user-pool-id us-east-1_4QCl4RqHO \
  --client-id 4a2vb2k79v0niig5o1vj6vev00

# Ensure "GenerateSecret" is true and "ExplicitAuthFlows" includes "ALLOW_USER_PASSWORD_AUTH"

# Check Lambda logs for cognito-config function
aws logs tail /aws/lambda/security-hub-findings-cognito-config-function --follow
```

**Problem**: API Gateway returns 401 Unauthorized for /findings
**Status**: ✅ **RESOLVED** - Application working correctly in v1.0

**Solution Applied**: 
- ✅ Authentication flow works correctly
- ✅ ID tokens are properly generated and used for API calls
- ✅ Auth interceptor correctly uses ID tokens (not access tokens)
- ✅ API Gateway Cognito authorizer accepts valid ID tokens
- ✅ Frontend configuration properly injected with API Gateway ID
- ✅ CloudFront serves updated files correctly

**Verification Commands**:
```bash
# 1. Verify API Gateway ID is correctly injected in frontend
cd terraform && terraform output -raw api_gateway_id
# Returns: rshuboi4oh

# 2. Confirm frontend files have correct API Gateway ID
curl -s https://aws.sechub.findings.chinicz.com/main.*.js | grep -o "rshuboi4oh"
# Should return the API Gateway ID

# 3. Test application functionality
curl https://rshuboi4oh.execute-api.us-east-1.amazonaws.com/prod/cognito-config
# Should return client configuration

# 4. Verify successful authentication and API calls
# Visit https://aws.sechub.findings.chinicz.com
# Login with ENTRA credentials
# Should see Security Hub findings displayed
```

**Problem**: ENTRA (Azure AD) authentication issues
**Solution**: 
1. Verify ENTRA redirect URI: `https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com/oauth2/idpresponse`
2. Check attribute mapping in Cognito Identity Provider settings
3. Ensure ENTRA app has correct scopes: `openid email profile`

### Useful Commands

```bash
# Check Terraform state
terraform show

# View CloudWatch logs
aws logs tail /aws/lambda/security-hub-findings-security-hub-function --follow

# Test API Gateway
curl -H "Authorization: Bearer {jwt-token}" https://{api-id}.execute-api.us-east-1.amazonaws.com/prod/findings

# Invalidate CloudFront cache
aws cloudfront create-invalidation --distribution-id {distribution-id} --paths "/*"
```

## ✅ Verification & Testing

### Successful Deployment Verification

After running `./deploy.sh`, verify the application is working:

1. **Authentication Flow**:
   ```bash
   # Test cognito-config endpoint
   curl https://rshuboi4oh.execute-api.us-east-1.amazonaws.com/prod/cognito-config
   # Should return: {"clientId": "...", "clientSecret": "...", "userPoolId": "..."}
   ```

2. **Application Access**:
   - Visit: `https://aws.sechub.findings.chinicz.com`
   - Click "Sign In with AWS Cognito"
   - Complete ENTRA authentication
   - ✅ Security Hub findings are displayed successfully

3. **Browser Dev Tools Verification**:
   - **Network Tab**: `/findings` requests return 200 OK with Security Hub data
   - **Console**: Shows "Auth Interceptor: Adding Authorization header with ID token"
   - **Application → Session Storage**: Contains `security_hub_tokens` with all three tokens (access, ID, refresh)

4. **Token Verification**:
   ```bash
   # Decode ID token from session storage
   python3 test_jwt.py <ID_TOKEN>
   # Should show: "token_use": "id" and correct issuer
   ```

### Key Success Indicators
- ✅ Cognito config endpoint returns client secret
- ✅ ENTRA authentication completes successfully  
- ✅ API Gateway accepts ID tokens and returns Security Hub findings
- ✅ Lambda functions execute without errors
- ✅ Security Hub findings are displayed in the UI

### Application Status - v1.0 (API Gateway ID: rshuboi4oh)
- **Authentication**: ✅ Working - Users can successfully authenticate via ENTRA
- **Token Generation**: ✅ Working - ID tokens are properly generated and stored
- **Frontend Configuration**: ✅ Working - API Gateway ID properly injected in deployed files
- **API Authorization**: ✅ Working - API Gateway Cognito authorizer accepts valid ID tokens
- **Security Hub Integration**: ✅ Working - Lambda successfully fetches and returns findings
- **Cache Management**: ✅ Working - CloudFront serves updated files correctly

## 📚 Additional Resources

### Documentation
- [Authentication Architecture](./AUTHENTICATION.md) - Detailed authentication flow and configuration
- [Deployment Guide](./DEPLOYMENT.md) - Step-by-step deployment instructions
- [AWS Security Hub Documentation](https://docs.aws.amazon.com/securityhub/)
- [Angular Material Components](https://material.angular.io/)
- [Terraform AWS Provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs)

### Authentication & Security
- [OAuth 2.0 Authorization Code Grant](https://tools.ietf.org/html/rfc6749#section-4.1)
- [Basic Authentication (RFC 7617)](https://tools.ietf.org/html/rfc7617)
- [AWS Cognito User Pool](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-identity-pools.html)
- [ENTRA (Azure AD) Integration](https://docs.microsoft.com/en-us/azure/active-directory/)

### Development & Testing
- [Property-Based Testing Guide](https://hypothesis.readthedocs.io/)
- [Angular Testing](https://angular.io/guide/testing)
- [AWS Lambda Python](https://docs.aws.amazon.com/lambda/latest/dg/python-programming-model.html)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Run tests: `npm test` and `python -m pytest`
4. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.