# Authentication Architecture

## Overview

The Security Hub Findings application uses AWS Cognito User Pool with ENTRA (Azure AD) integration for authentication. The implementation follows OAuth 2.0 Authorization Code Grant flow with client credentials.

## Authentication Flow 

```mermaid
sequenceDiagram
    participant User as User
    participant App as Angular App
    participant ConfigLambda as Cognito Config Lambda
    participant Cognito as AWS Cognito
    participant ENTRA as Azure AD
    participant API as API Gateway
    
    User->>App: Click Login
    App->>ConfigLambda: GET /cognito-config (fetch client secret)
    ConfigLambda->>Cognito: describe_user_pool_client()
    Cognito->>ConfigLambda: Return client configuration
    ConfigLambda->>App: Return {clientId, clientSecret, userPoolId}
    App->>Cognito: Redirect to /login
    Cognito->>ENTRA: Redirect to Azure AD
    ENTRA->>User: Present login form
    User->>ENTRA: Enter credentials
    ENTRA->>Cognito: Return authorization code
    Cognito->>App: Redirect with code
    App->>Cognito: Exchange code for tokens (Basic Auth with dynamic secret)
    Cognito->>App: Return JWT tokens
    App->>API: API calls with Bearer token
```

## Key Components

### 1. Dynamic Client Secret Architecture
- **Problem**: Cognito client secrets change dynamically, making hardcoded values unreliable
- **Solution**: Dedicated Lambda function to fetch current client secret on-demand
- **Endpoint**: `/cognito-config` (unauthenticated)
- **Lambda Function**: `cognito_config_function` 
- **Purpose**: Fetches current Cognito client secret and configuration dynamically
- **Security**: No authentication required (endpoint returns public client configuration)
- **Caching**: Angular caches configuration in session storage for performance

### 2. Cognito Configuration
- **Client ID**: `4a2vb2k79v0niig5o1vj6vev00`
- **Authentication Flow**: Authorization Code Grant
- **Client Authentication**: Basic Authentication (RFC 7617)
- **Token Expiration**: 15 minutes (with automatic refresh)
- **Client Secret**: Fetched dynamically from backend

### 3. ENTRA Integration
- **Identity Provider**: Azure AD (ENTRA)
- **Redirect URI**: `https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com/oauth2/idpresponse`
- **Scopes**: `aws.cognito.signin.user.admin email openid phone profile`

### 4. Dynamic Token Exchange Flow

The application implements a two-step authentication process:

#### Step 1: Fetch Dynamic Configuration
```typescript
// Angular fetches current Cognito configuration
const configResponse = await fetch(`${apiUrl}/cognito-config`);
const config = await configResponse.json();
// Returns: { clientId, clientSecret, userPoolId }
```

#### Step 2: Token Exchange with Dynamic Secret
```typescript
// Use fetched client secret for Basic Authentication
const basicAuth = btoa(`${config.clientId}:${config.clientSecret}`);

const response = await fetch(tokenEndpoint, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Authorization': `Basic ${basicAuth}`
  },
  body: new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: config.clientId,
    code: authorizationCode,
    redirect_uri: redirectUri
  })
});
```

**Key Benefits:**
- ✅ Handles dynamic client secret changes automatically
- ✅ No hardcoded secrets in frontend code
- ✅ Matches working Python implementation pattern
- ✅ Cached configuration for performance

## Security Considerations

### Dynamic Client Secret Management
- ✅ **No hardcoded secrets**: Client secret fetched dynamically from AWS Cognito
- ✅ **Automatic updates**: Handles client secret rotation without code changes
- ✅ **Session caching**: Configuration cached in browser session for performance
- ✅ **Public endpoint security**: `/cognito-config` endpoint returns public client information only

### Authentication Security
- ✅ **Basic Auth header**: Prevents client secret exposure in request body
- ✅ **HTTPS-only communication**: All requests encrypted in transit
- ✅ **JWT token validation**: API Gateway validates tokens with Cognito User Pool
- ✅ **Automatic token refresh**: Prevents session expiration with 15-minute buffer
- ✅ **Session storage**: Tokens stored securely in browser session storage

### Infrastructure Security
- ✅ **Lambda IAM permissions**: Cognito config Lambda has minimal required permissions
- ✅ **API Gateway authorization**: Main endpoints protected with Cognito authorizer
- ✅ **CloudWatch logging**: All authentication events logged for monitoring
- ✅ **X-Ray tracing**: Request flow visibility for security analysis