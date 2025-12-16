# Implementation Plan

- [x] 1. Update Angular environment configuration for embedded Cognito config
  - Create environment variables for Cognito client ID, client secret, and user pool ID
  - Update environment.ts and environment.prod.ts files with embedded configuration
  - Remove any references to dynamic config fetching from environment files
  - _Requirements: 1.1, 2.1, 2.4_

- [x] 1.1 Write property test for environment configuration embedding
  - **Property 1: Build-time configuration embedding**
  - **Validates: Requirements 1.1, 2.1**

- [x] 1.2 Write property test for environment variable round-trip
  - **Property 5: Environment variable round-trip**
  - **Validates: Requirements 2.1, 2.3, 2.5**

- [x] 2. Modify Angular AuthService to use embedded configuration
  - Remove getCognitoConfig() method and related HTTP request logic
  - Update login() method to use embedded configuration directly
  - Update exchangeCodeForTokens() method to use embedded client secret
  - Remove session storage caching for Cognito configuration
  - _Requirements: 1.2, 1.3, 1.4, 1.5_

- [x] 2.1 Write property test for synchronous configuration access
  - **Property 2: Synchronous configuration access**
  - **Validates: Requirements 1.2, 5.1**

- [x] 2.2 Write property test for authentication flow using embedded config
  - **Property 3: Authentication flow uses embedded configuration**
  - **Validates: Requirements 1.3, 1.4**

- [x] 2.3 Write property test for token exchange with embedded client secret
  - **Property 4: Token exchange uses embedded client secret**
  - **Validates: Requirements 1.5, 5.3**

- [x] 3. Update Angular build process for environment variable injection
  - Configure Angular build to read Cognito configuration from environment variables
  - Add build-time validation for required Cognito environment variables
  - Update build scripts to fail gracefully with clear error messages when configuration is missing
  - Test build process with various environment variable combinations
  - _Requirements: 2.1, 2.2, 2.3, 2.5_

- [x] 3.1 Write property test for client secret inclusion
  - **Property 6: Client secret inclusion**
  - **Validates: Requirements 2.4**

- [x] 4. Remove Cognito config Lambda function and related code
  - Delete backend/lambda/cognito_config.py file
  - Remove any imports or references to cognito_config in other Lambda files
  - Clean up any unused dependencies in requirements.txt
  - _Requirements: 3.2_

- [-] 5. Update Terraform to remove Cognito config infrastructure
  - Remove /cognito-config API Gateway resource and methods from terraform/modules/api-gateway/main.tf
  - Remove cognito_config_function Lambda function from terraform/modules/lambda/main.tf
  - Remove API key resources, usage plans, and associations for Cognito config access
  - Remove associated IAM roles and CloudWatch log groups for cognito_config_function
  - Update API Gateway deployment triggers to reflect removed resources
  - _Requirements: 3.1, 3.3, 3.4, 3.5_

- [-] 5.1 Write unit tests for infrastructure cleanup verification
  - Test that removed resources no longer exist after Terraform apply
  - Verify API Gateway no longer has /cognito-config endpoint
  - Confirm Lambda function and associated resources are cleaned up
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [ ] 6. Update Angular HTTP interceptor and error handling
  - Remove any special handling for /cognito-config endpoints in auth interceptor
  - Update error handling to remove references to Cognito config fetching failures
  - Ensure authentication errors provide clear guidance about embedded configuration
  - _Requirements: 4.2, 4.5_

- [ ] 6.1 Write property test for no legacy endpoint requests
  - **Property 7: No legacy endpoint requests**
  - **Validates: Requirements 5.5**

- [ ] 6.2 Write property test for authentication without external dependencies
  - **Property 9: Authentication without external dependencies**
  - **Validates: Requirements 4.3**

- [ ] 7. Update authentication flow to ensure OAuth 2.0 compliance
  - Verify token exchange requests follow OAuth 2.0 Authorization Code Grant specifications
  - Ensure Basic authentication headers are properly formatted with embedded client secret
  - Validate redirect URLs and parameters use embedded configuration
  - Test ENTRA integration continues to work with embedded configuration
  - _Requirements: 6.1, 6.2_

- [ ] 7.1 Write property test for OAuth 2.0 protocol compliance
  - **Property 8: OAuth 2.0 protocol compliance**
  - **Validates: Requirements 6.2**

- [ ] 7.2 Write property test for ENTRA authentication integration
  - **Property 10: ENTRA authentication integration**
  - **Validates: Requirements 6.1**

- [ ] 8. Verify API Gateway authorization continues to work
  - Test that protected endpoints still require valid JWT tokens
  - Ensure Cognito User Pool authorizer continues to validate ID tokens
  - Verify CloudWatch logging continues for API Gateway and remaining Lambda functions
  - _Requirements: 6.3, 6.5_

- [ ] 8.1 Write property test for continued API Gateway authorization
  - **Property 11: Continued API Gateway authorization**
  - **Validates: Requirements 6.5**

- [ ] 9. Update deployment scripts and documentation
  - Update deploy.sh script to set Cognito environment variables before building
  - Add environment variable configuration to deployment documentation
  - Update README.md to reflect simplified authentication architecture
  - Remove references to /cognito-config endpoint from all documentation
  - _Requirements: 2.1, 2.3_

- [ ] 10. Checkpoint - Ensure all tests pass and verify end-to-end functionality
  - Ensure all tests pass, ask the user if questions arise
  - Test complete authentication flow from login to API access
  - Verify no requests are made to removed /cognito-config endpoint
  - Confirm application performance improvement from eliminated HTTP request
  - Validate Terraform successfully removes all specified infrastructure