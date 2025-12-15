#!/bin/bash

set -e

echo "🚀 Starting Security Hub Findings Application Deployment"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if required tools are installed
check_dependencies() {
    print_status "Checking dependencies..."
    
    if ! command -v terraform &> /dev/null; then
        print_error "Terraform is not installed. Please install Terraform first."
        exit 1
    fi
    
    if ! command -v npm &> /dev/null; then
        print_error "npm is not installed. Please install Node.js and npm first."
        exit 1
    fi
    
    if ! command -v aws &> /dev/null; then
        print_error "AWS CLI is not installed. Please install AWS CLI first."
        exit 1
    fi
    
    print_success "All dependencies are installed"
}

# Build frontend
build_frontend() {
    print_status "Building Angular frontend..."
    
    cd frontend
    
    if [ ! -d "node_modules" ]; then
        print_status "Installing npm dependencies..."
        npm install
    fi
    
    print_status "Clearing Angular cache..."
    rm -rf .angular/cache
    rm -rf dist
    
    print_status "Building production bundle..."
    npm run build:prod
    
    cd ..
    
    print_success "Frontend build completed"
}

# Copy frontend artifacts and inject API Gateway ID
copy_frontend_artifacts() {
    print_status "Copying frontend artifacts to Terraform directory..."
    
    rm -rf terraform/frontend-dist/*
    cp -r frontend/dist/security-hub-findings-app/* terraform/frontend-dist/
    
    print_success "Frontend artifacts copied"
}

# Update frontend configuration with API Gateway ID and SecHub API Key
update_frontend_config() {
    print_status "Getting configuration from deployment..."
    
    cd terraform
    
    # Get API Gateway ID from Terraform output
    API_GATEWAY_ID=$(terraform output -raw api_gateway_id 2>/dev/null || echo "")
    
    # Get SecHub API Key from Terraform output
    SECHUB_API_KEY=$(terraform output -raw sechub_api_key_value 2>/dev/null || echo "")
    
    if [ -n "$API_GATEWAY_ID" ]; then
        print_status "Updating frontend configuration with API Gateway ID: $API_GATEWAY_ID"
        
        # Update all files that contain the API Gateway ID placeholder
        find frontend-dist -type f \( -name "*.js" -o -name "*.html" \) -exec sed -i "s/{{API_GATEWAY_ID}}/$API_GATEWAY_ID/g" {} \;
        
        print_success "Frontend configuration updated with API Gateway ID: $API_GATEWAY_ID"
    else
        print_warning "Could not get API Gateway ID from Terraform output"
    fi
    
    if [ -n "$SECHUB_API_KEY" ]; then
        print_status "Updating frontend configuration with SecHub API Key"
        
        # Update all files that contain the SecHub API Key placeholder
        find frontend-dist -type f \( -name "*.js" -o -name "*.html" \) -exec sed -i "s/{{SECHUB_API_KEY}}/$SECHUB_API_KEY/g" {} \;
        
        print_success "Frontend configuration updated with SecHub API Key"
    else
        print_warning "Could not get SecHub API Key from Terraform output"
    fi
    
    cd ..
}

# Upload frontend files to S3
upload_frontend_to_s3() {
    print_status "Uploading updated frontend files to S3..."
    
    cd terraform
    
    BUCKET_NAME=$(terraform output -raw app_bucket_name 2>/dev/null || echo "")
    
    if [ -n "$BUCKET_NAME" ]; then
        print_status "Uploading to S3 bucket: $BUCKET_NAME"
        aws s3 sync frontend-dist/ "s3://$BUCKET_NAME/" --delete
        print_success "Frontend files uploaded to S3"
    else
        print_warning "Could not get S3 bucket name from Terraform output"
    fi
    
    cd ..
}

# Create CloudFront invalidation
invalidate_cloudfront() {
    print_status "Creating CloudFront invalidation to clear cache..."
    
    cd terraform
    
    DISTRIBUTION_ID=$(terraform output -raw cloudfront_distribution_id 2>/dev/null || echo "")
    
    if [ -n "$DISTRIBUTION_ID" ]; then
        print_status "Creating invalidation for distribution: $DISTRIBUTION_ID"
        aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" --paths "/*"
        print_success "CloudFront invalidation created"
    else
        print_warning "Could not get CloudFront distribution ID"
    fi
    
    cd ..
}

# Create S3 bucket for Terraform state
create_state_bucket() {
    print_status "Creating S3 bucket for Terraform state..."
    
    BUCKET_NAME="security-hub-findings-terraform-state-bucket"
    
    # Check if bucket already exists
    if aws s3api head-bucket --bucket "$BUCKET_NAME" 2>/dev/null; then
        print_success "Terraform state bucket already exists"
    else
        print_status "Creating Terraform state bucket: $BUCKET_NAME"
        aws s3api create-bucket --bucket "$BUCKET_NAME" --region us-east-1
        
        # Enable versioning
        aws s3api put-bucket-versioning --bucket "$BUCKET_NAME" --versioning-configuration Status=Enabled
        
        # Enable encryption
        aws s3api put-bucket-encryption --bucket "$BUCKET_NAME" --server-side-encryption-configuration '{
            "Rules": [
                {
                    "ApplyServerSideEncryptionByDefault": {
                        "SSEAlgorithm": "AES256"
                    }
                }
            ]
        }'
        
        # Block public access
        aws s3api put-public-access-block --bucket "$BUCKET_NAME" --public-access-block-configuration '{
            "BlockPublicAcls": true,
            "IgnorePublicAcls": true,
            "BlockPublicPolicy": true,
            "RestrictPublicBuckets": true
        }'
        
        print_success "Terraform state bucket created and configured"
    fi
}

# Deploy infrastructure
deploy_infrastructure() {
    print_status "Deploying infrastructure with Terraform..."
    
    cd terraform
    
    print_status "Initializing Terraform..."
    terraform init
    
    print_status "Planning Terraform deployment..."
    terraform plan
    
    print_status "Applying Terraform configuration..."
    terraform apply -auto-approve
    print_success "Infrastructure deployment completed"
    
    cd ..
}

# Get deployment outputs
get_outputs() {
    print_status "Getting deployment outputs..."
    
    cd terraform
    
    CLOUDFRONT_DOMAIN=$(terraform output -raw cloudfront_domain_name 2>/dev/null || echo "Not available")
    CUSTOM_DOMAIN=$(terraform output -raw custom_domain_name 2>/dev/null || echo "Not available")
    API_URL=$(terraform output -raw api_gateway_url 2>/dev/null || echo "Not available")
    SECHUB_API_KEY=$(terraform output -raw sechub_api_key_value 2>/dev/null || echo "Not available")
    
    cd ..
    
    echo
    print_success "🎉 Deployment completed successfully!"
    echo
    echo "📋 Deployment Information:"
    echo "=========================="
    echo "🌐 Application URL (Custom Domain): https://$CUSTOM_DOMAIN"
    echo "🌐 Application URL (CloudFront): https://$CLOUDFRONT_DOMAIN"
    echo "🔗 API Gateway URL: $API_URL"
    echo
    echo "🔑 SOC Operator Setup:"
    echo "======================"
    echo "SecHub API Key: $SECHUB_API_KEY"
    echo
    echo "📝 SOC Operator Instructions:"
    echo "1. Copy the SecHub API Key above"
    echo "2. Create environment variable on your Windows 11 desktop:"
    echo "   set SECHUB_API_KEY=$SECHUB_API_KEY"
    echo "3. Or save to batch file: set-sechub-key.bat"
    echo
    echo "📝 Next Steps:"
    echo "1. Wait a few minutes for CloudFront distribution to fully deploy"
    echo "2. Ensure your Cognito User Pool has users configured"
    echo "3. Test the application by visiting the custom domain URL"
    echo "4. Monitor CloudWatch logs for any issues"
    echo
}

# Main deployment flow
main() {
    echo "Security Hub Findings Application Deployment Script"
    echo "=================================================="
    echo
    
    check_dependencies
    create_state_bucket
    build_frontend
    copy_frontend_artifacts
    deploy_infrastructure
    update_frontend_config
    upload_frontend_to_s3
    invalidate_cloudfront
    get_outputs
}

# Run main function
main "$@"