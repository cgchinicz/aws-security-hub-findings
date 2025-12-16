# SOC Operator Setup Instructions

## SecHub API Key Configuration

The Security Hub Findings application now requires an API key for enhanced security. 

**IMPORTANT**: The API key is automatically injected into the application during deployment. SOC operators do **NOT** need to configure any environment variables.

### How It Works

1. **Deployment Time**: The API key is automatically injected into the Angular application during deployment
2. **SOC Access**: No additional configuration required - just access the application
3. **Security**: The API key is embedded in the application and sent automatically with requests

## Security Notes

- ✅ **Keep your API key secure** - do not share it with unauthorized personnel
- ✅ **The API key is unique** to your SOC environment
- ✅ **Contact your administrator** if you need a new API key
- ✅ **The key provides access** to Cognito configuration only (not Security Hub data)

## Accessing the Application

Once configured, access the application at:
**https://aws.sechub.findings.chinicz.com**

## Troubleshooting

### "API key not configured" Error
- Verify the environment variable is set correctly
- Restart your browser after setting the environment variable
- Check that the API key value matches exactly (no extra spaces)

### "API key authentication failed" Error
- Contact your administrator - the API key may have been rotated
- Verify you're using the latest API key value

### Need Help?
Contact your Security Hub administrator for assistance.