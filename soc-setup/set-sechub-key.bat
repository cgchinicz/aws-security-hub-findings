@echo off
REM SecHub API Key Configuration for SOC Operators
REM Replace YOUR_API_KEY_HERE with the actual API key from deployment

echo Setting up SecHub API Key PERMANENTLY...
setx SECHUB_API_KEY "YOUR_API_KEY_HERE"

if %errorlevel% equ 0 (
    echo.
    echo ✅ SecHub API Key configured successfully and will survive reboots!
    echo.
    echo IMPORTANT: Restart your browser for the new environment variable to take effect.
    echo.
) else (
    echo.
    echo ❌ Failed to set environment variable. Please run as administrator or set manually.
    echo.
)

echo You can now access the Security Hub Findings application at:
echo https://aws.sechub.findings.chinicz.com
echo.
pause