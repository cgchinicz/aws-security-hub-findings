# Design Document

## Overview

The Security Hub Findings application is a serverless web application that provides SOC agents with secure access to AWS Security Hub findings through a modern Angular interface. The system leverages AWS Cognito for authentication, API Gateway and Lambda for backend services, and CloudFront with S3 for content delivery. All infrastructure is provisioned using Terraform for consistent and repeatable deployments.

## Architecture

The application follows a three-tier architecture:

1. **Presentation Tier**: Angular SPA served via CloudFront and S3
2. **Application Tier**: API Gateway with Lambda functions for business logic
3. **Data Tier**: AWS Security Hub as the data source

```mermaid
graph TB
    User[SOC Agent] --> CF[CloudFront Distribution]
    CF --> S3OAI[S3 Bucket + OAI - Angular App]
    User --> Cognito[AWS Cognito User Pool]
    User --> API[API Gateway]
    API --> Lambda[Lambda Function]
    Lambda --> SH[AWS Security Hub]
    R53[Route 53] --> CF
    
    subgraph "Authentication Flow"
        Cognito --> JWT[JWT Tokens]
        JWT --> API
    end
    
    subgraph "Infrastructure"
        TF[Terraform] --> S3State[S3 State Bucket]
        TF --> S3OAI[S3 + OAI]
        TF --> CF
        TF --> Lambda
        TF --> API
        TF --> R53
    end
```

## Components and Interfaces

### Frontend Components

#### Authentication Service
- **Purpose**: Manages Cognito authentication flow and token lifecycle
- **Key Methods**:
  - `login()`: Initiates Cognito OAuth flow
  - `handleCallback()`: Processes OAuth callback and extracts tokens
  - `refreshToken()`: Refreshes expired access tokens
  - `logout()`: Clears tokens and redirects to login
- **Token Storage**: Secure browser storage (sessionStorage/localStorage)

#### Findings Service
- **Purpose**: Handles API communication for Security Hub findings
- **Key Methods**:
  - `getFindings()`: Retrieves current findings from API
  - `refreshFindings()`: Periodic refresh of findings data
- **Error Handling**: Automatic token refresh on 401 responses

#### Findings Dashboard Component
- **Purpose**: Displays Security Hub findings in a user-friendly interface
- **Features**:
  - Real-time data display
  - Auto-refresh every 60 seconds
  - Filtering and sorting capabilities
  - Responsive design for various screen sizes

### Backend Components

#### Security Hub Lambda Function
- **Runtime**: Python 3.9 or Node.js 18.x
- **Purpose**: Retrieves and processes Security Hub findings
- **Key Functions**:
  - Security Hub API integration
  - Data transformation and formatting
  - Error handling and logging
- **Note**: JWT authentication is handled by API Gateway Cognito authorizer, not within Lambda

#### API Gateway Configuration
- **Type**: REST API
- **Authentication**: Cognito User Pool authorizer for JWT token validation
- **Endpoints**:
  - `GET /findings`: Retrieve Security Hub findings
  - CORS enabled for frontend domain
- **Authorization**: Cognito authorizer validates JWT tokens before Lambda invocation

### Infrastructure Components

#### S3 Buckets
1. **Terraform State Bucket**
   - Versioning enabled
   - Server-side encryption
   - Access logging

2. **Angular Application Bucket**
   - Private bucket (no public access)
   - Static website hosting disabled
   - Origin Access Identity access only

#### CloudFront Distribution
- **Origin**: S3 bucket with OAI
- **Custom Domain**: aws.sechub.findings.chinicz.com
- **SSL Certificate**: arn:aws:acm:us-east-1:641484007123:certificate/4255f88a-5222-4983-b877-c55358ed5e44
- **Caching**: Optimized for SPA (index.html no-cache, assets cached)

#### Lambda Function
- **Runtime**: Python 3.9 or Node.js 18.x
- **Memory**: 512 MB (adjustable based on performance needs)
- **Timeout**: 30 seconds
- **Environment Variables**: AWS region, log level configuration
- **IAM Role**: Permissions to read from Security Hub and write to CloudWatch logs

#### API Gateway REST API
- **Type**: Regional REST API
- **Stage**: prod (or configurable)
- **Cognito Authorizer**: Configured to validate JWT tokens from the existing Cognito User Pool
- **Lambda Integration**: Proxy integration with the Security Hub Lambda function
- **CORS Configuration**: Enabled for the CloudFront domain
- **Throttling**: Configured rate limiting and burst limits

#### Route 53 Configuration
- **Hosted Zone**: chinicz.com (existing)
- **A Record**: aws.sechub.findings.chinicz.com → CloudFront distribution

## Data Models

### JWT Token Structure
```typescript
interface CognitoTokens {
  id_token: string;      // User identity information
  access_token: string;  // API access authorization
  refresh_token: string; // Token refresh capability
  expires_in: number;    // Token expiration time (900 seconds)
}
```

### Security Hub Finding
```typescript
interface SecurityHubFinding {
  Id: string;                    // Finding ID (e.g., arn:aws:securityhub:us-east-1:641484007123:finding/...)
  Title: string;                 // Finding title/description
  Severity: {
    Label: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    Normalized: number;
  };
  WorkflowStatus: 'NEW' | 'NOTIFIED' | 'RESOLVED' | 'SUPPRESSED';
  RecordState: 'ACTIVE' | 'ARCHIVED';
  Region: string;                // AWS region (e.g., us-east-1)
  AccountId: string;             // AWS Account ID (e.g., 641484007123)
  Product: string;               // Product name (e.g., IAM Access Analyzer, GuardDuty)
  Resource: string;              // Resource identifier
  ComplianceStatus: 'PASSED' | 'WARNING' | 'FAILED' | 'NOT_AVAILABLE';
  UpdatedAt: string;             // Last updated timestamp (e.g., "6 days ago", "10 days ago")
  CreatedAt?: string;            // Creation timestamp
  Description?: string;          // Detailed description
  Remediation?: {
    Recommendation?: {
      Text?: string;
      Url?: string;
    };
  };
}
```

### API Response Format
```typescript
interface FindingsResponse {
  findings: SecurityHubFinding[];
  nextToken?: string;
  totalCount: number;
  timestamp: string;
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*
Property 1: Authentication redirect enforcement
*For any* unauthenticated user accessing the application, the system should redirect to Cognito authentication
**Validates: Requirements 1.1**

Property 2: Token structure consistency
*For any* successful Cognito authentication, the response should contain id_token, access_token, and refresh_token
**Validates: Requirements 1.2**

Property 3: Secure token storage
*For any* successful authentication, JWT tokens should be stored securely in browser storage
**Validates: Requirements 1.3**

Property 4: Access control enforcement
*For any* unauthenticated request to protected resources, the system should deny access
**Validates: Requirements 1.4**

Property 5: Automatic token refresh
*For any* expired token scenario, the system should automatically attempt token refresh
**Validates: Requirements 1.5**

Property 6: Findings display for authenticated users
*For any* authenticated user accessing the dashboard, current Security Hub findings should be displayed
**Validates: Requirements 2.1**

Property 7: Initial data loading
*For any* page load event, the system should fetch the latest findings from Security Hub
**Validates: Requirements 2.2**

Property 8: Periodic refresh consistency
*For any* active page session, findings data should refresh every 60 seconds
**Validates: Requirements 2.3**

Property 9: API authorization consistency
*For any* API call, valid JWT tokens should be included for authorization
**Validates: Requirements 2.4**

Property 10: Data presentation formatting
*For any* received findings data, it should be displayed in a user-friendly format
**Validates: Requirements 2.5**

Property 11: CloudFront-S3 integration
*For any* content request, CloudFront should serve the application from S3 using Origin Access Identity
**Validates: Requirements 3.3**

Property 12: S3 access control
*For any* direct S3 bucket access attempt, the system should deny public access
**Validates: Requirements 3.4**

Property 13: SSL certificate usage
*For any* SSL connection, the system should use the specified certificate for encryption
**Validates: Requirements 3.5**

Property 14: Infrastructure state bucket creation
*For any* Terraform execution, an S3 bucket for state storage should be created
**Validates: Requirements 4.1**

Property 15: Application bucket provisioning
*For any* infrastructure provisioning, an S3 bucket for Angular application storage should be created
**Validates: Requirements 4.2**

Property 16: OAI creation with CloudFront
*For any* CloudFront configuration, Origin Access Identity should be created for secure S3 access
**Validates: Requirements 4.3**

Property 17: API Gateway-Lambda integration
*For any* API infrastructure creation, API Gateway should be provisioned with Lambda integration
**Validates: Requirements 4.4**

Property 18: DNS record creation
*For any* DNS configuration requirement, Route 53 A record should be created pointing to CloudFront
**Validates: Requirements 4.5**

Property 19: Minimum IAM permissions
*For any* component configuration, minimum required IAM permissions should be granted
**Validates: Requirements 4.6**

Property 20: API Gateway JWT authentication
*For any* API Gateway request, JWT tokens should be validated by the Cognito authorizer before Lambda invocation
**Validates: Requirements 5.1**

Property 21: Security Hub data retrieval
*For any* Security Hub query, the Lambda function should retrieve current findings data
**Validates: Requirements 5.2**

Property 22: Data processing and formatting
*For any* findings processing, the Lambda function should parse and format data for frontend consumption
**Validates: Requirements 5.3**

Property 23: JSON response formatting
*For any* API response, properly formatted JSON data should be returned
**Validates: Requirements 5.4**

Property 24: Error handling consistency
*For any* error occurrence, the Lambda function should return appropriate HTTP status codes and error messages
**Validates: Requirements 5.5**

Property 25: Automatic token refresh on 401
*For any* API call receiving 401 unauthorized response, the system should attempt token refresh
**Validates: Requirements 6.1**

Property 26: Retry after successful refresh
*For any* successful token refresh, the system should retry the original API call
**Validates: Requirements 6.2**

Property 27: Fallback authentication flow
*For any* failed token refresh, the system should redirect to the authentication flow
**Validates: Requirements 6.3**

Property 28: Token storage updates
*For any* token refresh operation, the system should update stored tokens with new values
**Validates: Requirements 6.4**

Property 29: Session continuity maintenance
*For any* application usage session, the system should maintain continuity through automatic token management
**Validates: Requirements 6.5**

## Error Handling

### Frontend Error Handling
- **Network Errors**: Retry logic with exponential backoff
- **Authentication Errors**: Automatic token refresh or redirect to login
- **API Errors**: User-friendly error messages with retry options
- **Data Loading Errors**: Graceful degradation with cached data when available

### Backend Error Handling
- **Security Hub API Errors**: Proper error logging and user notification
- **Token Validation Errors**: Clear 401/403 responses
- **Rate Limiting**: Implement backoff strategies for API calls
- **Lambda Timeout**: Appropriate timeout configuration and error responses

### Infrastructure Error Handling
- **Terraform State Management**: Remote state with locking
- **CloudFront Errors**: Custom error pages for 4xx/5xx responses
- **S3 Access Errors**: Proper IAM role configuration and monitoring

## Testing Strategy

### Unit Testing
- **Frontend**: Angular component testing with Jasmine/Karma
  - Authentication service token management
  - Findings service API integration
  - Component rendering and user interactions
- **Backend**: Lambda function testing with Jest/Mocha
  - JWT token validation logic
  - Security Hub API integration
  - Data transformation functions

### Property-Based Testing
The system will use **fast-check** for JavaScript/TypeScript property-based testing with a minimum of 100 iterations per property test. Each property-based test will be tagged with comments explicitly referencing the correctness property from this design document using the format: **Feature: security-hub-findings, Property {number}: {property_text}**

Property-based tests will verify:
- Token lifecycle management across various scenarios
- API response handling for different data structures
- Authentication flow behavior with various user states
- Error handling consistency across different failure modes

### Integration Testing
- **End-to-End**: Cypress tests for complete user workflows
- **API Testing**: Postman/Newman for API Gateway endpoints
- **Infrastructure Testing**: Terratest for Terraform configurations

### Security Testing
- **Authentication Flow**: Verify token security and expiration handling
- **API Security**: Test JWT validation and authorization
- **Infrastructure Security**: Validate IAM permissions and S3 access controls