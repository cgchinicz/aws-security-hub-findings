# Design Document

## Overview

This design document outlines the technical approach for simplifying the Cognito authentication configuration in the Security Hub Findings application. The current implementation uses a dedicated `/cognito-config` endpoint and Lambda function to dynamically fetch Cognito client configuration. This design will embed the Cognito configuration directly in the Angular application at build time and remove the unnecessary backend infrastructure.

The key insight driving this design is that Cognito client secrets are not sensitive in the OAuth 2.0 Authorization Code Grant flow when used with external identity providers like ENTRA. The real security comes from the ENTRA authentication process, not from hiding the client secret.

## Architecture

### Current Architecture (To Be Simplified)

```mermaid
sequenceDiagram
    participant User as User
    participant Angular as Angular App
    participant ConfigLambda as Cognito Config Lambda
    participant Cognito as AWS Cognito
    participant ENTRA as Azure AD
    participant API as API Gateway
    
    User->>Angular: Access Application
    Angular->>ConfigLambda: GET /cognito-config (fetch client secret)
    ConfigLambda->>Cognito: describe_user_pool_client()
    Cognito->>ConfigLambda: Return client configuration
    ConfigLambda->>Angular: Return {clientId, clientSecret, userPoolId}
    Angular->>Cognito: Redirect to /login with embedded config
    Cognito->>ENTRA: Redirect to Azure AD
    ENTRA->>User: Present login form
    User->>ENTRA: Enter credentials
    ENTRA->>Cognito: Return authorization code
    Cognito->>Angular: Redirect with code
    Angular->>Cognito: Exchange code for tokens (Basic Auth)
    Cognito->>Angular: Return JWT tokens
    Angular->>API: API calls with Bearer token
```

### New Simplified Architecture

```mermaid
sequenceDiagram
    participant User as User
    participant Angular as Angular App (with embedded config)
    participant Cognito as AWS Cognito
    participant ENTRA as Azure AD
    participant API as API Gateway
    
    User->>Angular: Access Application
    Note over Angular: Config already embedded at build time
    Angular->>Cognito: Redirect to /login (immediate)
    Cognito->>ENTRA: Redirect to Azure AD
    ENTRA->>User: Present login form
    User->>ENTRA: Enter credentials
    ENTRA->>Cognito: Return authorization code
    Cognito->>Angular: Redirect with code
    Angular->>Cognito: Exchange code for tokens (Basic Auth)
    Cognito->>Angular: Return JWT tokens
    Angular->>API: API calls with Bearer token
```

### Infrastructure Changes

**Components to Remove:**
- `/cognito-config` API Gateway resource and methods
- `cognito_config_function` Lambda function
- API key resources and usage plans for Cognito config access
- Associated IAM roles and CloudWatch log groups

**Components to Modify:**
- Angular application build process to embed Cognito configuration
- Environment variable configuration for build-time injection

## Components and Interfaces

### Angular Application Changes

#### Environment Configuration
```typescript
// src/environments/environment.ts
export const environment = {
  production: false,
  cognito: {
    clientId: process.env['COGNITO_CLIENT_ID'] || '4a2vb2k79v0niig5o1vj6vev00',
    clientSecret: process.env['COGNITO_CLIENT_SECRET'] || 'pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p',
    userPoolId: process.env['COGNITO_USER_POOL_ID'] || 'us-east-1_4QCl4RqHO',
    domain: 'https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com'
  },
  apiUrl: 'https://rshuboi4oh.execute-api.us-east-1.amazonaws.com/prod'
};
```

#### Authentication Service Updates
```typescript
// src/app/core/services/auth.service.ts
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private cognitoConfig = environment.cognito;

  constructor(private http: HttpClient) {}

  // Remove getCognitoConfig() method - no longer needed
  
  login(): void {
    const authUrl = `${this.cognitoConfig.domain}/login?` +
      `client_id=${this.cognitoConfig.clientId}&` +
      `response_type=code&` +
      `scope=aws.cognito.signin.user.admin+email+openid+phone+profile&` +
      `redirect_uri=${encodeURIComponent(window.location.origin + '/auth/callback')}`;
    
    window.location.href = authUrl;
  }

  async exchangeCodeForTokens(code: string): Promise<any> {
    const tokenEndpoint = `${this.cognitoConfig.domain}/oauth2/token`;
    const basicAuth = btoa(`${this.cognitoConfig.clientId}:${this.cognitoConfig.clientSecret}`);

    const response = await fetch(tokenEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${basicAuth}`
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: this.cognitoConfig.clientId,
        code: code,
        redirect_uri: window.location.origin + '/auth/callback'
      })
    });

    return response.json();
  }
}
```

### Build Process Integration

#### Angular Build Configuration
```json
// angular.json - build configuration
{
  "build": {
    "builder": "@angular-devkit/build-angular:browser",
    "options": {
      "fileReplacements": [
        {
          "replace": "src/environments/environment.ts",
          "with": "src/environments/environment.prod.ts"
        }
      ]
    }
  }
}
```

#### Environment Variable Injection
```bash
# Build script integration
export COGNITO_CLIENT_ID="4a2vb2k79v0niig5o1vj6vev00"
export COGNITO_CLIENT_SECRET="pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p"
export COGNITO_USER_POOL_ID="us-east-1_4QCl4RqHO"

npm run build:prod
```

### Terraform Infrastructure Changes

#### API Gateway Resource Removal
```hcl
# Remove these resources from terraform/modules/api-gateway/main.tf:
# - aws_api_gateway_resource.cognito_config_resource
# - aws_api_gateway_method.cognito_config_get
# - aws_api_gateway_method.cognito_config_options
# - aws_api_gateway_integration.cognito_config_lambda_integration
# - aws_api_gateway_integration.cognito_config_cors_integration
# - aws_api_gateway_method_response.cognito_config_get_response
# - aws_api_gateway_method_response.cognito_config_options_response
# - aws_api_gateway_integration_response.cognito_config_cors_integration_response
# - aws_api_gateway_api_key.sechub_cognito_config_key
# - aws_api_gateway_usage_plan.sechub_cognito_config_plan
# - aws_api_gateway_usage_plan_key.sechub_cognito_config_key_association
```

#### Lambda Function Removal
```hcl
# Remove these resources from terraform/modules/lambda/main.tf:
# - aws_lambda_function.cognito_config_function
# - aws_cloudwatch_log_group.cognito_config_logs
# - data.archive_file.cognito_config_zip
# - aws_lambda_permission.api_gateway_cognito_config_lambda (from api-gateway module)
```

## Data Models

### Embedded Cognito Configuration Model
```typescript
interface CognitoConfig {
  clientId: string;        // '4a2vb2k79v0niig5o1vj6vev00'
  clientSecret: string;    // 'pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p'
  userPoolId: string;      // 'us-east-1_4QCl4RqHO'
  domain: string;          // 'https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com'
}
```

### Environment Configuration Model
```typescript
interface Environment {
  production: boolean;
  cognito: CognitoConfig;
  apiUrl: string;
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Correctness Properties

**Property 1: Build-time configuration embedding**
*For any* Angular build process with valid Cognito environment variables, the resulting application bundle should contain the exact Cognito configuration values embedded in the code
**Validates: Requirements 1.1, 2.1**

**Property 2: Synchronous configuration access**
*For any* application startup, accessing Cognito configuration should return values immediately without triggering HTTP requests
**Validates: Requirements 1.2, 5.1**

**Property 3: Authentication flow uses embedded configuration**
*For any* authentication attempt, the OAuth initiation should use embedded client ID and redirect parameters, not fetched values
**Validates: Requirements 1.3, 1.4**

**Property 4: Token exchange uses embedded client secret**
*For any* authorization code exchange, the Basic authentication header should contain the embedded client secret encoded with the client ID
**Validates: Requirements 1.5, 5.3**

**Property 5: Environment variable round-trip**
*For any* valid Cognito configuration set in environment variables, building the application and extracting the embedded configuration should return the same values
**Validates: Requirements 2.1, 2.3, 2.5**

**Property 6: Client secret inclusion**
*For any* application build, the embedded configuration should include the client secret as it is not sensitive in the OAuth flow
**Validates: Requirements 2.4**

**Property 7: No legacy endpoint requests**
*For any* application session, no HTTP requests should be made to `/cognito-config` or related endpoints that have been removed
**Validates: Requirements 5.5**

**Property 8: OAuth 2.0 protocol compliance**
*For any* token exchange operation, the HTTP request should follow OAuth 2.0 Authorization Code Grant specifications including proper headers, parameters, and encoding
**Validates: Requirements 6.2**

**Property 9: Authentication without external dependencies**
*For any* authentication flow, the system should complete OAuth initiation and token exchange using only embedded configuration and Cognito endpoints
**Validates: Requirements 4.3**

**Property 10: ENTRA authentication integration**
*For any* user authentication, the OAuth flow should properly redirect to ENTRA and handle the authorization code response
**Validates: Requirements 6.1**

**Property 11: Continued API Gateway authorization**
*For any* request to protected endpoints, the API Gateway should continue to validate JWT tokens using the Cognito authorizer
**Validates: Requirements 6.5**

## Error Handling

### Build-Time Error Handling
- **Missing Environment Variables**: Build process fails with clear error messages indicating which Cognito configuration variables are missing
- **Invalid Configuration**: Build process validates Cognito configuration format and fails if invalid
- **Build Artifact Verification**: Post-build validation ensures configuration is properly embedded

### Runtime Error Handling
- **Authentication Failures**: Proper error handling for OAuth flow failures with user-friendly messages
- **Token Exchange Errors**: Detailed error logging for token exchange failures while maintaining user experience
- **Configuration Access Errors**: Fallback mechanisms if embedded configuration is corrupted or missing

### Infrastructure Error Handling
- **Terraform State Management**: Proper handling of resource removal to avoid state inconsistencies
- **Deployment Rollback**: Ability to rollback infrastructure changes if removal causes issues
- **Monitoring Integration**: Continued CloudWatch logging for remaining authentication components

## Testing Strategy

### Unit Testing Approach
- **Configuration Service Tests**: Verify embedded configuration is accessible and properly formatted
- **Authentication Service Tests**: Test OAuth flow with embedded configuration
- **Build Process Tests**: Verify environment variable injection and build artifact generation
- **Error Handling Tests**: Test build failures and runtime error scenarios

### Property-Based Testing Approach
Using **Jest** and **fast-check** for property-based testing in the Angular application:

- **Configuration Embedding Property**: Generate various valid Cognito configurations and verify they are properly embedded in build artifacts
- **Authentication Flow Property**: Test OAuth flow with different valid configurations to ensure protocol compliance
- **Build Process Property**: Test build process with various environment variable combinations
- **Network Request Property**: Monitor and verify no requests are made to removed endpoints

### Integration Testing
- **End-to-End Authentication**: Test complete authentication flow from login initiation to token exchange
- **Infrastructure Validation**: Verify Terraform changes properly remove resources without affecting other components
- **Performance Testing**: Measure authentication performance improvement from eliminating initial HTTP request

### Testing Configuration
```json
{
  "jest": {
    "testEnvironment": "jsdom",
    "setupFilesAfterEnv": ["<rootDir>/src/test-setup.ts"],
    "collectCoverageFrom": [
      "src/app/core/services/auth.service.ts",
      "src/environments/*.ts"
    ]
  }
}
```

Property-based tests will run a minimum of 100 iterations to ensure comprehensive coverage of the input space, and each test will be tagged with comments referencing the specific correctness property being validated.