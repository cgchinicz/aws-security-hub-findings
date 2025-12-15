@echo off
REM SecHub API Key Configuration for SOC Operators
REM Replace YOUR_API_KEY_HERE with the actual API key from deployment

echo Setting up SecHub API Key for current session...
set SECHUB_API_KEY=YOUR_API_KEY_HERE

echo.
echo ✅ SecHub API Key configured successfully!
echo.
echo To make this permanent, add the following to your system environment variables:
echo Variable Name: SECHUB_API_KEY
echo Variable Value: %SECHUB_API_KEY%
echo.
echo You can now access the Security Hub Findings application at:
echo https://aws.sechub.findings.chinicz.com
echo.
pause