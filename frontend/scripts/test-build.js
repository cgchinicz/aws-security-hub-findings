#!/usr/bin/env node

/**
 * Test script for build process with environment variable injection
 */

const { getCognitoConfigFromEnv, validateCognitoConfig, updateEnvironmentFile } = require('./build-with-env');
const fs = require('fs');
const path = require('path');
const os = require('os');

function runTests() {
  console.log('🧪 Running build process tests...');
  
  let testsPassed = 0;
  let testsTotal = 0;
  
  function test(name, testFn) {
    testsTotal++;
    try {
      testFn();
      console.log(`✅ ${name}`);
      testsPassed++;
    } catch (error) {
      console.error(`❌ ${name}: ${error.message}`);
    }
  }
  
  // Test 1: Validate configuration with valid values
  test('validateCognitoConfig with valid configuration', () => {
    const validConfig = {
      clientId: 'test123abc',
      clientSecret: 'testsecret123',
      userPoolId: 'us-east-1_TestPool',
      domain: 'https://test.auth.us-east-1.amazoncognito.com'
    };
    
    const errors = validateCognitoConfig(validConfig);
    if (errors.length !== 0) {
      throw new Error(`Expected no errors, got: ${errors.join(', ')}`);
    }
  });
  
  // Test 2: Validate configuration with invalid values
  test('validateCognitoConfig with invalid configuration', () => {
    const invalidConfig = {
      clientId: '', // empty
      clientSecret: 'testsecret123',
      userPoolId: 'invalid-format', // no underscore
      domain: 'http://insecure.com' // not HTTPS
    };
    
    const errors = validateCognitoConfig(invalidConfig);
    if (errors.length === 0) {
      throw new Error('Expected validation errors for invalid configuration');
    }
  });
  
  // Test 3: Get configuration from environment variables
  test('getCognitoConfigFromEnv with environment variables', () => {
    // Set test environment variables
    const originalEnv = { ...process.env };
    process.env.COGNITO_CLIENT_ID = 'testclient123';
    process.env.COGNITO_CLIENT_SECRET = 'testsecret456';
    process.env.COGNITO_USER_POOL_ID = 'us-west-2_TestPool';
    process.env.COGNITO_DOMAIN = 'https://test.auth.us-west-2.amazoncognito.com';
    
    try {
      const config = getCognitoConfigFromEnv();
      
      if (config.clientId !== 'testclient123') {
        throw new Error(`Expected clientId 'testclient123', got '${config.clientId}'`);
      }
      if (config.clientSecret !== 'testsecret456') {
        throw new Error(`Expected clientSecret 'testsecret456', got '${config.clientSecret}'`);
      }
      if (config.userPoolId !== 'us-west-2_TestPool') {
        throw new Error(`Expected userPoolId 'us-west-2_TestPool', got '${config.userPoolId}'`);
      }
      if (config.domain !== 'https://test.auth.us-west-2.amazoncognito.com') {
        throw new Error(`Expected domain 'https://test.auth.us-west-2.amazoncognito.com', got '${config.domain}'`);
      }
    } finally {
      // Restore original environment
      process.env = originalEnv;
    }
  });
  
  // Test 4: Get configuration with defaults (no environment variables)
  test('getCognitoConfigFromEnv with default values', () => {
    // Clear Cognito environment variables
    const originalEnv = { ...process.env };
    delete process.env.COGNITO_CLIENT_ID;
    delete process.env.COGNITO_CLIENT_SECRET;
    delete process.env.COGNITO_USER_POOL_ID;
    delete process.env.COGNITO_DOMAIN;
    
    try {
      const config = getCognitoConfigFromEnv();
      
      // Should use default values
      if (config.clientId !== '4a2vb2k79v0niig5o1vj6vev00') {
        throw new Error(`Expected default clientId, got '${config.clientId}'`);
      }
      if (config.clientSecret !== 'pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p') {
        throw new Error(`Expected default clientSecret, got '${config.clientSecret}'`);
      }
    } finally {
      // Restore original environment
      process.env = originalEnv;
    }
  });
  
  // Test 5: Update environment file
  test('updateEnvironmentFile creates correct content', () => {
    const testConfig = {
      clientId: 'testclient789',
      clientSecret: 'testsecret789',
      userPoolId: 'us-east-1_TestPool789',
      domain: 'https://test789.auth.us-east-1.amazoncognito.com'
    };
    
    const tempFile = path.join(os.tmpdir(), 'test-environment.ts');
    
    try {
      updateEnvironmentFile(tempFile, testConfig, true);
      
      const content = fs.readFileSync(tempFile, 'utf8');
      
      // Verify content contains expected values
      if (!content.includes('production: true')) {
        throw new Error('Expected production: true in generated file');
      }
      if (!content.includes("clientId: 'testclient789'")) {
        throw new Error('Expected test client ID in generated file');
      }
      if (!content.includes("clientSecret: 'testsecret789'")) {
        throw new Error('Expected test client secret in generated file');
      }
      if (!content.includes("userPoolId: 'us-east-1_TestPool789'")) {
        throw new Error('Expected test user pool ID in generated file');
      }
      if (!content.includes("domain: 'https://test789.auth.us-east-1.amazoncognito.com'")) {
        throw new Error('Expected test domain in generated file');
      }
      
    } finally {
      // Clean up temp file
      if (fs.existsSync(tempFile)) {
        fs.unlinkSync(tempFile);
      }
    }
  });
  
  // Test results
  console.log(`\n📊 Test Results: ${testsPassed}/${testsTotal} tests passed`);
  
  if (testsPassed === testsTotal) {
    console.log('🎉 All tests passed!');
    return true;
  } else {
    console.log('❌ Some tests failed!');
    return false;
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  const success = runTests();
  process.exit(success ? 0 : 1);
}

module.exports = { runTests };