# Requirements Document

## Introduction

This document outlines the requirements for a web-based Security Operations Center (SOC) interface that allows agents to view AWS Security Hub findings without requiring direct access to the AWS console. The system will provide secure authentication through AWS Cognito and real-time access to security findings through a modern Angular web application.

## Glossary

- **SOC Agent**: Security Operations Center personnel who need to view security findings
- **Security Hub Findings**: AWS Security Hub security assessment results and alerts
- **Angular Application**: The frontend web application built with Angular framework
- **Cognito User Pool**: AWS service for user authentication and authorization
- **API Gateway**: AWS service that acts as a gateway for REST API calls
- **Lambda Function**: AWS serverless compute service for backend processing
- **CloudFront Distribution**: AWS content delivery network for serving the web application
- **Origin Access Identity (OAI)**: AWS CloudFront feature for secure S3 access
- **JWT Tokens**: JSON Web Tokens for authentication (id_token, access_token, refresh_token)
- **Route 53 Hosted Zone**: AWS DNS service managing the chinicz.com domain

## Requirements

### Requirement 1

**User Story:** As a SOC agent, I want to authenticate securely to access the security findings interface, so that I can view security data without AWS console access.

#### Acceptance Criteria

1. WHEN a user accesses the application URL THEN the system SHALL redirect to Cognito authentication
2. WHEN a user provides valid credentials THEN Cognito SHALL return id_token, access_token, and refresh_token
3. WHEN authentication is successful THEN the system SHALL store JWT tokens securely in the browser
4. WHERE the user is not authenticated THEN the system SHALL prevent access to security findings
5. WHEN tokens expire after 15 minutes THEN the system SHALL automatically refresh the tokens

### Requirement 2

**User Story:** As a SOC agent, I want to view AWS Security Hub findings in real-time, so that I can monitor and respond to security events promptly.

#### Acceptance Criteria

1. WHEN authenticated users access the dashboard THEN the system SHALL display current Security Hub findings
2. WHEN the page loads THEN the system SHALL fetch the latest findings from AWS Security Hub
3. WHILE the page is active THEN the system SHALL refresh findings data every 60 seconds
4. WHEN API calls are made THEN the system SHALL use valid JWT tokens for authorization
5. WHEN findings data is received THEN the system SHALL display it in a user-friendly format

### Requirement 3

**User Story:** As a SOC agent, I want the application to be accessible through a custom domain with SSL, so that I can access it securely from any location.

#### Acceptance Criteria

1. WHEN users navigate to aws.sechub.findings.chinicz.com THEN the system SHALL serve the Angular application
2. WHEN the application is accessed THEN the system SHALL use SSL certificate arn:aws:acm:us-east-1:641484007123:certificate/4255f88a-5222-4983-b877-c55358ed5e44
3. WHEN content is requested THEN CloudFront SHALL serve the application from S3 using Origin Access Identity
4. WHEN the S3 bucket is accessed directly THEN the system SHALL deny public access
5. WHEN SSL connections are established THEN the system SHALL use the specified certificate for encryption
6. WHEN DNS resolution is requested THEN Route 53 SHALL resolve aws.sechub.findings.chinicz.com to the CloudFront distribution

### Requirement 4

**User Story:** As a system administrator, I want all infrastructure to be provisioned through Terraform, so that the deployment is repeatable and maintainable.

#### Acceptance Criteria

1. WHEN Terraform is executed THEN the system SHALL create an S3 bucket for Terraform state storage
2. WHEN infrastructure is provisioned THEN the system SHALL create an S3 bucket for Angular application storage
3. WHEN CloudFront is configured THEN the system SHALL create Origin Access Identity for secure S3 access
4. WHEN API infrastructure is created THEN the system SHALL provision API Gateway with Lambda integration
5. WHEN DNS configuration is required THEN the system SHALL create Route 53 A record for aws.sechub.findings.chinicz.com pointing to CloudFront
6. WHEN permissions are configured THEN the system SHALL grant minimum required IAM permissions for all components

### Requirement 5

**User Story:** As a developer, I want the backend API to handle Security Hub data retrieval, so that the frontend can display findings without direct AWS SDK integration.

#### Acceptance Criteria

1. WHEN the Lambda function is invoked THEN the system SHALL authenticate the request using JWT tokens
2. WHEN Security Hub is queried THEN the Lambda function SHALL retrieve current findings data
3. WHEN findings are processed THEN the Lambda function SHALL parse and format the data for frontend consumption
4. WHEN API responses are sent THEN the system SHALL return properly formatted JSON data
5. WHEN errors occur THEN the Lambda function SHALL return appropriate HTTP status codes and error messages

### Requirement 6

**User Story:** As a SOC agent, I want the application to handle token expiration gracefully, so that my workflow is not interrupted by authentication issues.

#### Acceptance Criteria

1. WHEN API calls receive 401 unauthorized responses THEN the system SHALL attempt token refresh
2. WHEN token refresh is successful THEN the system SHALL retry the original API call
3. WHEN token refresh fails THEN the system SHALL redirect to the authentication flow
4. WHEN tokens are refreshed THEN the system SHALL update stored tokens with new values
5. WHILE using the application THEN the system SHALL maintain session continuity through automatic token management