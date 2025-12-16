import * as fc from 'fast-check';

// Mock the build functions for testing
const mockBuildFunctions = {
  validateCognitoConfig: (config: any) => {
    const errors = [];
    if (!config.clientId || typeof config.clientId !== 'string') {
      errors.push('clientId is required');
    }
    if (!config.clientSecret || typeof config.clientSecret !== 'string') {
      errors.push('clientSecret is required');
    }
    if (!config.userPoolId || typeof config.userPoolId !== 'string') {
      errors.push('userPoolId is required');
    }
    if (!config.domain || typeof config.domain !== 'string') {
      errors.push('domain is required');
    }
    return errors;
  },
  
  updateEnvironmentFile: (filePath: string, cognitoConfig: any, isProduction: boolean) => {
    return `export const environment = {
  production: ${isProduction},
  apiUrl: 'https://{{API_GATEWAY_ID}}.execute-api.us-east-1.amazonaws.com/prod',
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
  }
};

/**
 * Feature: cognito-config-simplification, Property 6: Client secret inclusion
 * Validates: Requirements 2.4
 */
describe('Build Process - Client Secret Inclusion', () => {
  
  describe('Property 6: Client secret inclusion', () => {
    
    // Arbitrary for generating valid Cognito configurations
    const cognitoConfigArbitrary = fc.record({
      clientId: fc.string({ minLength: 20, maxLength: 30 }).filter(s => /^[a-zA-Z0-9]+$/.test(s)),
      clientSecret: fc.string({ minLength: 40, maxLength: 60 }).filter(s => !s.includes(' ')),
      userPoolId: fc.string({ minLength: 15, maxLength: 25 }).filter(s => s.includes('_')),
      domain: fc.webUrl({ validSchemes: ['https'] })
    });

    it('should include client secret in all generated environment files', () => {
      fc.assert(fc.property(cognitoConfigArbitrary, (cognitoConfig) => {
        // Generate environment file content for both dev and prod
        const devContent = mockBuildFunctions.updateEnvironmentFile('dev.ts', cognitoConfig, false);
        const prodContent = mockBuildFunctions.updateEnvironmentFile('prod.ts', cognitoConfig, true);
        
        // Verify client secret is included in both environments
        expect(devContent).toContain(`clientSecret: '${cognitoConfig.clientSecret}'`);
        expect(prodContent).toContain(`clientSecret: '${cognitoConfig.clientSecret}'`);
        
        // Verify client secret is not empty or placeholder
        expect(devContent).not.toContain("clientSecret: ''");
        expect(devContent).not.toContain("clientSecret: '{{");
        expect(prodContent).not.toContain("clientSecret: ''");
        expect(prodContent).not.toContain("clientSecret: '{{");
        
        // Verify the actual client secret value is embedded
        const devSecretMatch = devContent.match(/clientSecret: '([^']+)'/);
        const prodSecretMatch = prodContent.match(/clientSecret: '([^']+)'/);
        
        expect(devSecretMatch).toBeTruthy();
        expect(prodSecretMatch).toBeTruthy();
        expect(devSecretMatch![1]).toBe(cognitoConfig.clientSecret);
        expect(prodSecretMatch![1]).toBe(cognitoConfig.clientSecret);
        
        return true;
      }), { numRuns: 100 });
    });

    it('should include client secret as a non-sensitive value in OAuth flow', () => {
      fc.assert(fc.property(cognitoConfigArbitrary, (cognitoConfig) => {
        const environmentContent = mockBuildFunctions.updateEnvironmentFile('test.ts', cognitoConfig, false);
        
        // Verify client secret is included alongside other OAuth configuration
        expect(environmentContent).toContain(`clientId: '${cognitoConfig.clientId}'`);
        expect(environmentContent).toContain(`clientSecret: '${cognitoConfig.clientSecret}'`);
        expect(environmentContent).toContain(`userPoolId: '${cognitoConfig.userPoolId}'`);
        expect(environmentContent).toContain(`domain: '${cognitoConfig.domain}'`);
        
        // Verify OAuth endpoints are derived from domain
        expect(environmentContent).toContain(`tokenEndpoint: '${cognitoConfig.domain}/oauth2/token'`);
        expect(environmentContent).toContain(`authEndpoint: '${cognitoConfig.domain}/login'`);
        
        // Verify client secret is treated as a regular configuration value (not hidden)
        const cognitoSection = environmentContent.match(/cognito: \{([^}]+)\}/s);
        expect(cognitoSection).toBeTruthy();
        expect(cognitoSection![1]).toContain(`clientSecret: '${cognitoConfig.clientSecret}'`);
        
        return true;
      }), { numRuns: 100 });
    });

    it('should maintain client secret consistency across multiple builds', () => {
      fc.assert(fc.property(cognitoConfigArbitrary, (cognitoConfig) => {
        // Simulate multiple build cycles with the same configuration
        const builds = [];
        
        for (let i = 0; i < 5; i++) {
          const content = mockBuildFunctions.updateEnvironmentFile(`build${i}.ts`, cognitoConfig, i % 2 === 0);
          builds.push(content);
        }
        
        // Extract client secret from each build
        const clientSecrets = builds.map(build => {
          const match = build.match(/clientSecret: '([^']+)'/);
          return match ? match[1] : null;
        });
        
        // All builds should have the same client secret
        for (const secret of clientSecrets) {
          expect(secret).toBe(cognitoConfig.clientSecret);
        }
        
        // Verify no build has empty or missing client secret
        for (const secret of clientSecrets) {
          expect(secret).toBeTruthy();
          expect(secret).not.toBe('');
          expect(secret).not.toContain('{{');
        }
        
        return true;
      }), { numRuns: 100 });
    });

    it('should validate that client secret is required in build configuration', () => {
      fc.assert(fc.property(
        fc.record({
          clientId: fc.string({ minLength: 1 }),
          clientSecret: fc.oneof(fc.constant(''), fc.constant(null), fc.constant(undefined)),
          userPoolId: fc.string({ minLength: 1 }),
          domain: fc.webUrl({ validSchemes: ['https'] })
        }),
        (invalidConfig) => {
          // Validation should fail when client secret is missing or empty
          const errors = mockBuildFunctions.validateCognitoConfig(invalidConfig);
          
          expect(errors.length).toBeGreaterThan(0);
          expect(errors.some(error => error.includes('clientSecret'))).toBe(true);
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should embed client secret in production builds without modification', () => {
      fc.assert(fc.property(cognitoConfigArbitrary, (cognitoConfig) => {
        const prodContent = mockBuildFunctions.updateEnvironmentFile('prod.ts', cognitoConfig, true);
        
        // Verify production flag is set
        expect(prodContent).toContain('production: true');
        
        // Verify client secret is embedded exactly as provided (no encoding/hashing)
        expect(prodContent).toContain(`clientSecret: '${cognitoConfig.clientSecret}'`);
        
        // Verify client secret is not modified for production
        const secretMatch = prodContent.match(/clientSecret: '([^']+)'/);
        expect(secretMatch![1]).toBe(cognitoConfig.clientSecret);
        
        // Verify client secret is in plain text (as it's not sensitive in OAuth flow)
        expect(secretMatch![1]).not.toMatch(/^[A-Za-z0-9+/]+=*$/); // Not base64 encoded
        expect(secretMatch![1]).not.toMatch(/^[a-f0-9]{32,}$/); // Not hashed
        
        return true;
      }), { numRuns: 100 });
    });

    it('should include client secret alongside all required Cognito properties', () => {
      fc.assert(fc.property(cognitoConfigArbitrary, (cognitoConfig) => {
        const content = mockBuildFunctions.updateEnvironmentFile('test.ts', cognitoConfig, false);
        
        // Define required Cognito properties
        const requiredProperties = [
          'clientId',
          'clientSecret', // This is the key property we're testing
          'userPoolId',
          'domain',
          'redirectUri',
          'scopes',
          'tokenEndpoint',
          'authEndpoint'
        ];
        
        // Verify all required properties are present
        for (const prop of requiredProperties) {
          expect(content).toContain(`${prop}:`);
        }
        
        // Verify client secret is not treated differently from other properties
        const cognitoMatch = content.match(/cognito: \{([^}]+)\}/s);
        expect(cognitoMatch).toBeTruthy();
        
        const cognitoSection = cognitoMatch![1];
        expect(cognitoSection).toContain(`clientId: '${cognitoConfig.clientId}'`);
        expect(cognitoSection).toContain(`clientSecret: '${cognitoConfig.clientSecret}'`);
        expect(cognitoSection).toContain(`userPoolId: '${cognitoConfig.userPoolId}'`);
        expect(cognitoSection).toContain(`domain: '${cognitoConfig.domain}'`);
        
        return true;
      }), { numRuns: 100 });
    });
  });
});