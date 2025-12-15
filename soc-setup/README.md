# SOC Operator Setup Instructions

## SecHub API Key Configuration

The Security Hub Findings application now requires an API key for enhanced security. Follow these steps to configure your Windows 11 desktop:

### Option 1: Temporary Session (Quick Setup)

1. **Get your API key** from the deployment administrator
2. **Run the batch file**:
   - Copy `set-sechub-key.bat` to your desktop
   - Edit the file and replace `YOUR_API_KEY_HERE` with your actual API key
   - Double-click to run the batch file
   - The API key will be active for your current session

### Option 2: Permanent Configuration (Recommended)

1. **Open System Properties**:
   - Press `Win + R`, type `sysdm.cpl`, press Enter
   - Click "Environment Variables"

2. **Add User Variable**:
   - Click "New" under User variables
   - Variable name: `SECHUB_API_KEY`
   - Variable value: `[Your API Key Here]`
   - Click OK

3. **Restart your browser** to pick up the new environment variable

### Option 3: Command Line Setup

Open Command Prompt and run:
```batch
setx SECHUB_API_KEY "your-api-key-here"
```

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