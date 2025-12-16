# Requirements Document

## Introduction

This document outlines the requirements for simplifying the Cognito authentication configuration in the Security Hub Findings application. Currently, the application uses a dedicated `/cognito-config` endpoint and Lambda function to fetch Cognito client configuration dynamically. Since the Cognito client secret is not sensitive in the OAuth Authorization Code Grant flow (where real security comes from ENTRA authentication), this feature will embed the Cognito configuration directly in the Angular application and remove the unnecessary backend components.

## Glossary

- **Cognito Client Configuration**: The client ID, client secret, and user pool ID needed for OAuth authentication
- **SOC Operator**: Security Operations Center personnel who need access to the application
- **Frontend Application**: The Angular web application that handles authentication
- **OAuth Authorization Code Grant**: The authentication flow where users authenticate with ENTRA and receive authorization codes
- **ENTRA Authentication**: Azure AD authentication that provides the actual security layer
- **Build-time Configuration**: Cognito configuration embedded during the Angular build process
- **Lambda Function**: The `cognito_config_function` that will be removed as part of this simplification
- **API Gateway**: AWS service that manages the REST API (will have `/cognito-config` endpoint removed)

## Requirements

### Requirement 1

**User Story:** As a SOC operator, I want the frontend application to have Cognito configuration embedded at build time, so that I can authenticate without requiring additional API calls or backend dependencies.

#### Acceptance Criteria

1. WHEN the Angular application is built THEN the system SHALL embed the Cognito client ID, client secret, and user pool ID in the application code
2. WHEN the frontend application starts THEN the system SHALL have immediate access to Cognito configuration without making HTTP requests
3. WHEN users attempt to authenticate THEN the system SHALL use the embedded configuration to initiate the OAuth flow with Cognito
4. WHEN the OAuth flow begins THEN the system SHALL redirect users to ENTRA for authentication using the embedded client configuration
5. WHEN authentication completes THEN the system SHALL exchange the authorization code for tokens using the embedded client secret

### Requirement 2

**User Story:** As a system administrator, I want Cognito configuration to be managed through environment variables and build processes, so that configuration can be updated without code changes.

#### Acceptance Criteria

1. WHEN the application is built THEN the system SHALL read Cognito client ID, client secret, and user pool ID from environment variables
2. WHEN Cognito configuration is missing THEN the build process SHALL fail with a clear error message
3. WHEN deploying to different environments THEN the system SHALL support different Cognito configurations per environment
4. WHEN the configuration is embedded in the application THEN the system SHALL include the client secret as it is not sensitive in the OAuth flow
5. WHERE Cognito configuration needs to be updated THEN the system SHALL support updates through environment variable changes and rebuild

### Requirement 3

**User Story:** As a system administrator, I want to remove the unnecessary `/cognito-config` endpoint and Lambda function, so that the system architecture is simplified and maintenance overhead is reduced.

#### Acceptance Criteria

1. WHEN Terraform is applied THEN the system SHALL remove the `/cognito-config` API Gateway resource and method
2. WHEN infrastructure is updated THEN the system SHALL remove the `cognito_config_function` Lambda function
3. WHEN API Gateway is deployed THEN the system SHALL remove API key resources, usage plans, and associations for Cognito config access
4. WHEN the Lambda function is removed THEN the system SHALL clean up associated IAM roles and CloudWatch log groups
5. WHEN the cleanup is complete THEN the system SHALL have no remaining infrastructure related to the `/cognito-config` endpoint

### Requirement 4

**User Story:** As a developer, I want the embedded Cognito configuration to work seamlessly in development and production environments, so that the authentication flow is consistent across all environments.

#### Acceptance Criteria

1. WHEN developing locally THEN the system SHALL use the same embedded Cognito configuration approach as production
2. WHEN the Cognito configuration is missing in development THEN the system SHALL provide clear error messages during build
3. WHEN testing the application THEN the system SHALL authenticate using the embedded configuration without external dependencies
4. WHEN switching between branches THEN the system SHALL handle the transition from dynamic to embedded configuration gracefully
5. WHERE configuration issues arise THEN the system SHALL provide helpful error messages with specific guidance on setting environment variables

### Requirement 5

**User Story:** As a SOC operator, I want the simplified authentication to be completely transparent in my workflow, so that the application performance is improved without any impact on my user experience.

#### Acceptance Criteria

1. WHEN logging into the application THEN the system SHALL initiate authentication immediately without additional HTTP requests
2. WHEN authentication begins THEN the system SHALL use embedded configuration to redirect to ENTRA faster than before
3. WHEN authentication completes THEN the system SHALL exchange tokens using embedded configuration without backend dependencies
4. WHEN using the application THEN the system SHALL provide the same user experience with improved performance
5. WHILE the application is running THEN the system SHALL not make any requests to `/cognito-config` or related endpoints

### Requirement 6

**User Story:** As a system administrator, I want the authentication architecture to rely on proven OAuth 2.0 security mechanisms, so that the system maintains security while reducing complexity and infrastructure overhead.

#### Acceptance Criteria

1. WHEN users authenticate THEN the system SHALL rely on ENTRA (Azure AD) as the primary security mechanism
2. WHEN OAuth tokens are exchanged THEN the system SHALL use standard OAuth 2.0 Authorization Code Grant flow
3. WHEN monitoring authentication THEN the system SHALL continue to use existing CloudWatch logging for API Gateway and Lambda
4. WHEN security is evaluated THEN the system SHALL maintain the same security posture with embedded client configuration as with dynamic fetching
5. WHERE security policies are enforced THEN the system SHALL continue to leverage API Gateway Cognito authorizer for protected endpoints