# SOC Operator Setup Instructions

## Simplified Authentication

The Security Hub Findings application now uses **embedded authentication configuration** for improved performance and simplified setup.

**GREAT NEWS**: No setup required! The application is ready to use immediately.

### How It Works

1. **Embedded Configuration**: Cognito authentication settings are built into the application
2. **No API Keys**: No API keys or environment variables needed
3. **Immediate Access**: Just visit the application URL and log in
4. **ENTRA Integration**: Authentication is handled through your existing Azure AD (ENTRA) account

## Security Notes

- ✅ **Secure by design** - Authentication uses industry-standard OAuth 2.0 with ENTRA
- ✅ **No credentials to manage** - Everything is handled automatically
- ✅ **Same security level** - ENTRA provides the authentication security
- ✅ **Simplified deployment** - No configuration files or API keys to distribute

## Accessing the Application

Simply visit the application at:
**https://aws.sechub.findings.chinicz.com**

1. Click "Sign In with AWS Cognito"
2. You'll be redirected to ENTRA (Azure AD) login
3. Enter your corporate credentials
4. You'll be redirected back to the Security Hub Findings dashboard

## Troubleshooting

### "Authentication failed" Error
- Verify you're using your correct ENTRA (Azure AD) credentials
- Ensure your account has access to the Security Hub Findings application
- Contact your administrator if you need access provisioned

### Application won't load
- Check your internet connection
- Try refreshing the page or clearing browser cache
- Verify the URL is correct: https://aws.sechub.findings.chinicz.com

### Need Help?
Contact your Security Hub administrator for assistance.