#!/usr/bin/env node

/**
 * Build script with environment variable injection for Cognito configuration
 * This script allows overriding embedded Cognito configuration with environment variables
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Environment variable names
const ENV_VARS = {
  COGNITO_CLIENT_ID: 'COGNITO_CLIENT_ID',
  COGNITO_CLIENT_SECRET: 'COGNITO_CLIENT_SECRET',
  COGNITO_USER_POOL_ID: 'COGNITO_USER_POOL_ID',
  COGNITO_DOMAIN: 'COGNITO_DOMAIN'
};

// Default values (fallback to current embedded values)
const DEFAULT_VALUES = {
  clientId: '4a2vb2k79v0niig5o1vj6vev00',
  clientSecret: 'pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6',
  userPoolId: 'us-east-1_4QCl4RqHO',
  domain: 'https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com'
};

function validateCognitoConfig(config) {
  const errors = [];
  
  if (!config.clientId || typeof config.clientId !== 'string') {
    errors.push('COGNITO_CLIENT_ID is required and must be a non-empty string');
  }
  
  if (!config.clientSecret || typeof config.clientSecret !== 'string') {
    errors.push('COGNITO_CLIENT_SECRET is required and must be a non-empty string');
  }
  
  if (!config.userPoolId || typeof config.userPoolId !== 'string') {
    errors.push('COGNITO_USER_POOL_ID is required and must be a non-empty string');
  }
  
  if (!config.domain || typeof config.domain !== 'string') {
    errors.push('COGNITO_DOMAIN is required and must be a non-empty string');
  }
  
  // Validate client ID format (should be alphanumeric)
  if (config.clientId && !/^[a-zA-Z0-9]+$/.test(config.clientId)) {
    errors.push('COGNITO_CLIENT_ID must contain only alphanumeric characters');
  }
  
  // Validate user pool ID format (should contain underscore)
  if (config.userPoolId && !config.userPoolId.includes('_')) {
    errors.push('COGNITO_USER_POOL_ID must contain an underscore (e.g., us-east-1_XXXXXXXXX)');
  }
  
  // Validate domain format (should be HTTPS URL)
  if (config.domain && !config.domain.startsWith('https://')) {
    errors.push('COGNITO_DOMAIN must be an HTTPS URL');
  }
  
  return errors;
}

function getCognitoConfigFromEnv() {
  const config = {
    clientId: process.env[ENV_VARS.COGNITO_CLIENT_ID] || DEFAULT_VALUES.clientId,
    clientSecret: process.env[ENV_VARS.COGNITO_CLIENT_SECRET] || DEFAULT_VALUES.clientSecret,
    userPoolId: process.env[ENV_VARS.COGNITO_USER_POOL_ID] || DEFAULT_VALUES.userPoolId,
    domain: process.env[ENV_VARS.COGNITO_DOMAIN] || DEFAULT_VALUES.domain
  };
  
  // Validate configuration
  const errors = validateCognitoConfig(config);
  if (errors.length > 0) {
    console.error('❌ Cognito configuration validation failed:');
    errors.forEach(error => console.error(`   - ${error}`));
    console.error('\nPlease set the following environment variables:');
    console.error(`   - ${ENV_VARS.COGNITO_CLIENT_ID}`);
    console.error(`   - ${ENV_VARS.COGNITO_CLIENT_SECRET}`);
    console.error(`   - ${ENV_VARS.COGNITO_USER_POOL_ID}`);
    console.error(`   - ${ENV_VARS.COGNITO_DOMAIN}`);
    process.exit(1);
  }
  
  return config;
}

function updateEnvironmentFile(filePath, cognitoConfig, isProduction = false) {
  console.log(`📝 Updating ${filePath} with Cognito configuration...`);
  
  // Get API Gateway ID from environment variable or use the actual deployed ID
  const apiGatewayId = process.env.API_GATEWAY_ID || 'rshuboi4oh';
  
  const environmentContent = `export const environment = {
  production: ${isProduction},
  apiUrl: 'https://${apiGatewayId}.execute-api.us-east-1.amazonaws.com/prod',
  cognito: {
    clientId: '${cognitoConfig.clientId}',
    clientSecret: '${cognitoConfig.clientSecret}',
    userPoolId: '${cognitoConfig.userPoolId}',
    domain: '${cognitoConfig.domain}',
    redirectUri: 'https://aws.sechub.findings.chinicz.com/callback',
    scopes: 'aws.cognito.signin.user.admin email openid phone profile',
    tokenEndpoint: '${cognitoConfig.domain}/oauth2/token',
    authEndpoint: '${cognitoConfig.domain}/login'
  }
};`;

  fs.writeFileSync(filePath, environmentContent, 'utf8');
  console.log(`✅ Updated ${filePath}`);
}

function main() {
  console.log('🚀 Starting build with environment variable injection...');
  
  // Get Cognito configuration from environment variables or defaults
  const cognitoConfig = getCognitoConfigFromEnv();
  
  console.log('📋 Using Cognito configuration:');
  console.log(`   - Client ID: ${cognitoConfig.clientId}`);
  console.log(`   - Client Secret: ${cognitoConfig.clientSecret ? '***PRESENT***' : '***MISSING***'}`);
  console.log(`   - User Pool ID: ${cognitoConfig.userPoolId}`);
  console.log(`   - Domain: ${cognitoConfig.domain}`);
  
  // Update environment files
  const envPath = path.join(__dirname, '../src/environments/environment.ts');
  const envProdPath = path.join(__dirname, '../src/environments/environment.prod.ts');
  
  updateEnvironmentFile(envPath, cognitoConfig, false);
  updateEnvironmentFile(envProdPath, cognitoConfig, true);
  
  // Determine build command
  const isProduction = process.argv.includes('--prod') || process.argv.includes('--production');
  const buildCommand = isProduction ? 'ng build --configuration production' : 'ng build';
  
  console.log(`🔨 Running Angular build: ${buildCommand}`);
  
  try {
    // Run Angular build
    execSync(buildCommand, { 
      stdio: 'inherit',
      cwd: path.join(__dirname, '..')
    });
    
    console.log('✅ Build completed successfully!');
    console.log('📦 Cognito configuration has been embedded in the application bundle.');
    
  } catch (error) {
    console.error('❌ Build failed:', error.message);
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main();
}

module.exports = {
  getCognitoConfigFromEnv,
  validateCognitoConfig,
  updateEnvironmentFile
};