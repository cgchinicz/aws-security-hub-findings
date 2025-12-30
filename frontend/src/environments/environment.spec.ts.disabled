import { environment } from './environment';
import { environment as prodEnvironment } from './environment.prod';
import * as fc from 'fast-check';

/**
 * Feature: cognito-config-simplification, Property 1: Build-time configuration embedding
 * Validates: Requirements 1.1, 2.1
 */
describe('Environment Configuration Embedding', () => {
  
  describe('Property 1: Build-time configuration embedding', () => {
    it('should embed Cognito configuration in development environment', () => {
      fc.assert(fc.property(fc.constant(environment), (env) => {
        // Verify all required Cognito configuration is embedded
        expect(env.cognito).toBeDefined();
        expect(env.cognito.clientId).toBeDefined();
        expect(env.cognito.clientSecret).toBeDefined();
        expect(env.cognito.userPoolId).toBeDefined();
        expect(env.cognito.domain).toBeDefined();
        
        // Verify specific values are embedded (not placeholders)
        expect(env.cognito.clientId).toBe('4a2vb2k79v0niig5o1vj6vev00');
        expect(env.cognito.clientSecret).toBe('pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p');
        expect(env.cognito.userPoolId).toBe('us-east-1_4QCl4RqHO');
        expect(env.cognito.domain).toBe('https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com');
        
        // Verify configuration is accessible synchronously (no promises/observables)
        expect(typeof env.cognito.clientId).toBe('string');
        expect(typeof env.cognito.clientSecret).toBe('string');
        expect(typeof env.cognito.userPoolId).toBe('string');
        expect(typeof env.cognito.domain).toBe('string');
        
        return true;
      }), { numRuns: 100 });
    });

    it('should embed Cognito configuration in production environment', () => {
      fc.assert(fc.property(fc.constant(prodEnvironment), (env) => {
        // Verify all required Cognito configuration is embedded
        expect(env.cognito).toBeDefined();
        expect(env.cognito.clientId).toBeDefined();
        expect(env.cognito.clientSecret).toBeDefined();
        expect(env.cognito.userPoolId).toBeDefined();
        expect(env.cognito.domain).toBeDefined();
        
        // Verify specific values are embedded (not placeholders)
        expect(env.cognito.clientId).toBe('4a2vb2k79v0niig5o1vj6vev00');
        expect(env.cognito.clientSecret).toBe('pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p');
        expect(env.cognito.userPoolId).toBe('us-east-1_4QCl4RqHO');
        expect(env.cognito.domain).toBe('https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com');
        
        // Verify production flag is set correctly
        expect(env.production).toBe(true);
        
        return true;
      }), { numRuns: 100 });
    });

    it('should have consistent configuration structure between environments', () => {
      fc.assert(fc.property(
        fc.constant([environment, prodEnvironment]),
        (environments) => {
          const [dev, prod] = environments;
          
          // Both environments should have the same Cognito configuration structure
          expect(Object.keys(dev.cognito).sort()).toEqual(Object.keys(prod.cognito).sort());
          
          // Both should have the same Cognito values (since we're embedding them)
          expect(dev.cognito.clientId).toBe(prod.cognito.clientId);
          expect(dev.cognito.clientSecret).toBe(prod.cognito.clientSecret);
          expect(dev.cognito.userPoolId).toBe(prod.cognito.userPoolId);
          expect(dev.cognito.domain).toBe(prod.cognito.domain);
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should not contain any placeholder values', () => {
      fc.assert(fc.property(
        fc.constantFrom(environment, prodEnvironment),
        (env) => {
          // Verify no placeholder patterns remain in Cognito configuration
          const cognitoValues = Object.values(env.cognito);
          
          for (const value of cognitoValues) {
            if (typeof value === 'string') {
              expect(value).not.toMatch(/\{\{.*\}\}/); // No {{PLACEHOLDER}} patterns
              expect(value).not.toBe(''); // No empty strings
              expect(value).not.toBeNull();
              expect(value).not.toBeUndefined();
            }
          }
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should have removed sechubApiKey from configuration', () => {
      fc.assert(fc.property(
        fc.constantFrom(environment, prodEnvironment),
        (env) => {
          // Verify sechubApiKey is no longer present since we're removing API key requirement
          expect(env).not.toHaveProperty('sechubApiKey');
          
          return true;
        }
      ), { numRuns: 100 });
    });
  });
});