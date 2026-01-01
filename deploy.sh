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

# Build frontend with embedded Cognito configuration
build_frontend() {
    print_status "Building Angular frontend with embedded Cognito configuration..."
    
    # Set Cognito environment variables for build
    export COGNITO_CLIENT_ID="4a2vb2k79v0niig5o1vj6vev00"
    export COGNITO_CLIENT_SECRET="pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p"
    export COGNITO_USER_POOL_ID="us-east-1_4QCl4RqHO"
    
    print_status "Using embedded Cognito configuration:"
    print_status "  Client ID: $COGNITO_CLIENT_ID"
    print_status "  Client Secret: ***CONFIGURED***"
    print_status "  User Pool ID: $COGNITO_USER_POOL_ID"
    
    cd frontend
    
    if [ ! -d "node_modules" ]; then
        print_status "Installing npm dependencies..."
        npm install
    fi
    
    print_status "Clearing Angular cache..."
    rm -rf .angular/cache
    rm -rf dist
    
    print_status "Building production bundle with embedded configuration..."
    npm run build:prod
    
    cd ..
    
    print_success "Frontend build completed with embedded Cognito configuration"
}

# Copy frontend artifacts and inject API Gateway ID
copy_frontend_artifacts() {
    print_status "Copying frontend artifacts to Terraform directory..."
    
    rm -rf terraform/frontend-dist/*
    cp -r frontend/dist/security-hub-findings-app/* terraform/frontend-dist/
    
    print_success "Frontend artifacts copied"
}

# Update frontend configuration with API Gateway ID
update_frontend_config() {
    print_status "Getting configuration from deployment..."
    
    cd terraform
    
    # Get API Gateway ID from Terraform output
    API_GATEWAY_ID=$(terraform output -raw api_gateway_id 2>/dev/null || echo "")
    
    if [ -n "$API_GATEWAY_ID" ]; then
        print_status "Updating frontend configuration with API Gateway ID: $API_GATEWAY_ID"
        
        # Update all files that contain the API Gateway ID placeholder
        find frontend-dist -type f \( -name "*.js" -o -name "*.html" \) -exec sed -i "s/{{API_GATEWAY_ID}}/$API_GATEWAY_ID/g" {} \;
        
        print_success "Frontend configuration updated with API Gateway ID: $API_GATEWAY_ID"
    else
        print_warning "Could not get API Gateway ID from Terraform output"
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

# Verify DynamoDB table creation and session tracking functionality
verify_dynamodb_table() {
    print_status "Verifying DynamoDB table creation and session tracking functionality..."
    
    cd terraform
    
    TABLE_NAME=$(terraform output -raw workflow_tracker_table_name 2>/dev/null || echo "")
    
    if [ -n "$TABLE_NAME" ]; then
        print_status "Checking DynamoDB table: $TABLE_NAME"
        
        # Check if table exists and is active
        TABLE_STATUS=$(aws dynamodb describe-table --table-name "$TABLE_NAME" --query 'Table.TableStatus' --output text 2>/dev/null || echo "NOT_FOUND")
        
        if [ "$TABLE_STATUS" = "ACTIVE" ]; then
            print_success "DynamoDB table '$TABLE_NAME' is active and ready"
            
            # Verify table schema
            HASH_KEY=$(aws dynamodb describe-table --table-name "$TABLE_NAME" --query 'Table.KeySchema[?KeyType==`HASH`].AttributeName' --output text)
            GSI_COUNT=$(aws dynamodb describe-table --table-name "$TABLE_NAME" --query 'length(Table.GlobalSecondaryIndexes)' --output text)
            TTL_STATUS=$(aws dynamodb describe-time-to-live --table-name "$TABLE_NAME" --query 'TimeToLiveDescription.TimeToLiveStatus' --output text 2>/dev/null || echo "DISABLED")
            
            # Get GSI details for verification
            GSI_NAMES=$(aws dynamodb describe-table --table-name "$TABLE_NAME" --query 'Table.GlobalSecondaryIndexes[].IndexName' --output text 2>/dev/null || echo "")
            
            print_status "Table schema verification:"
            print_status "  Hash Key: $HASH_KEY"
            print_status "  Global Secondary Indexes: $GSI_COUNT ($GSI_NAMES)"
            print_status "  TTL Status: $TTL_STATUS"
            
            # Enhanced verification for session tracking requirements
            if [ "$HASH_KEY" = "finding_id" ] && [ "$GSI_COUNT" = "2" ] && [ "$TTL_STATUS" = "ENABLED" ]; then
                print_success "DynamoDB table schema is correctly configured for session tracking"
                print_success "✅ Session tracking functionality is ready"
                print_status "  - Finding sessions will be tracked by finding_id"
                print_status "  - Analyst queries optimized with GSI indexes"
                print_status "  - Automatic cleanup enabled with TTL"
            else
                print_warning "DynamoDB table schema may not be fully configured as expected"
                print_warning "Expected: Hash Key=finding_id, GSI Count=2, TTL=ENABLED"
                print_warning "Actual: Hash Key=$HASH_KEY, GSI Count=$GSI_COUNT, TTL=$TTL_STATUS"
            fi
        else
            print_error "DynamoDB table '$TABLE_NAME' status: $TABLE_STATUS"
            return 1
        fi
    else
        print_error "Could not get DynamoDB table name from Terraform output"
        return 1
    fi
    
    cd ..
}

# Get deployment outputs
get_outputs() {
    print_status "Getting deployment outputs..."
    
    cd terraform
    
    CLOUDFRONT_DOMAIN=$(terraform output -raw cloudfront_domain_name 2>/dev/null || echo "Not available")
    CUSTOM_DOMAIN=$(terraform output -raw custom_domain_name 2>/dev/null || echo "Not available")
    API_URL=$(terraform output -raw api_gateway_url 2>/dev/null || echo "Not available")
    WORKFLOW_TABLE=$(terraform output -raw workflow_tracker_table_name 2>/dev/null || echo "Not available")
    
    cd ..
    
    echo
    print_success "🎉 Deployment completed successfully!"
    echo
    echo "📋 Deployment Information:"
    echo "=========================="
    echo "🌐 Application URL (Custom Domain): https://$CUSTOM_DOMAIN"
    echo "🌐 Application URL (CloudFront): https://$CLOUDFRONT_DOMAIN"
    echo "🔗 API Gateway URL: $API_URL"
    echo "🗄️  DynamoDB Workflow Table: $WORKFLOW_TABLE"
    echo
    echo "🔧 Authentication Configuration:"
    echo "==============================="
    echo "✅ Cognito configuration embedded in application"
    echo "✅ No API keys required for authentication"
    echo "✅ ENTRA (Azure AD) integration via Cognito User Pool"
    echo
    echo "🔄 Session Tracking Features:"
    echo "============================"
    echo "✅ Real-time analyst session tracking enabled"
    echo "✅ Duplicate work prevention for critical/high findings"
    echo "✅ Complete audit trail for finding resolution"
    echo "✅ Visual indicators for active sessions (red email display)"
    echo "✅ Automatic session cleanup with TTL"
    echo
    echo "📝 Next Steps:"
    echo "1. Wait a few minutes for CloudFront distribution to fully deploy"
    echo "2. Ensure your Cognito User Pool has users configured"
    echo "3. Test the application by visiting the custom domain URL"
    echo "4. Test session tracking by opening finding details with multiple analysts"
    echo "5. Monitor CloudWatch logs for any issues"
    echo "6. Authentication now uses embedded configuration - no setup required!"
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
    verify_dynamodb_table
    update_frontend_config
    upload_frontend_to_s3
    invalidate_cloudfront
    get_outputs
}

# Run main function
main "$@"