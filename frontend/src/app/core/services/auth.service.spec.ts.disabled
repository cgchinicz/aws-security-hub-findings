import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService, CognitoConfig } from './auth.service';
import { environment } from '../../../environments/environment';
import * as fc from 'fast-check';

/**
 * Feature: cognito-config-simplification, Property 2: Synchronous configuration access
 * Validates: Requirements 1.2, 5.1
 */
describe('AuthService - Synchronous Configuration Access', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(() => {
    const spy = jasmine.createSpyObj('Router', ['navigate']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        AuthService,
        { provide: Router, useValue: spy }
      ]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('Property 2: Synchronous configuration access', () => {
    
    it('should access Cognito configuration synchronously without HTTP requests', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        // Access the private getCognitoConfig method through reflection for testing
        const getCognitoConfig = (authService as any).getCognitoConfig.bind(authService);
        
        // Measure execution time to ensure it's synchronous
        const startTime = performance.now();
        const config: CognitoConfig = getCognitoConfig();
        const endTime = performance.now();
        
        // Verify configuration is returned immediately (< 1ms for synchronous access)
        expect(endTime - startTime).toBeLessThan(1);
        
        // Verify configuration contains expected embedded values
        expect(config).toBeDefined();
        expect(config.clientId).toBe(environment.cognito.clientId);
        expect(config.clientSecret).toBe(environment.cognito.clientSecret);
        expect(config.userPoolId).toBe(environment.cognito.userPoolId);
        
        // Verify no HTTP requests were made
        httpMock.expectNone(() => true);
        
        return true;
      }), { numRuns: 100 });
    });

    it('should return the same configuration object on multiple calls', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        const getCognitoConfig = (authService as any).getCognitoConfig.bind(authService);
        
        // Call configuration access multiple times
        const config1 = getCognitoConfig();
        const config2 = getCognitoConfig();
        const config3 = getCognitoConfig();
        
        // Verify all calls return identical configuration
        expect(config1).toEqual(config2);
        expect(config2).toEqual(config3);
        expect(config1).toEqual(config3);
        
        // Verify specific values are consistent
        expect(config1.clientId).toBe(config2.clientId);
        expect(config1.clientSecret).toBe(config2.clientSecret);
        expect(config1.userPoolId).toBe(config2.userPoolId);
        
        return true;
      }), { numRuns: 100 });
    });

    it('should have configuration available immediately upon service instantiation', () => {
      fc.assert(fc.property(fc.constant(null), () => {
        // Create a new service instance
        const newService = new AuthService(
          TestBed.inject(HttpClientTestingModule) as any,
          routerSpy
        );
        
        const getCognitoConfig = (newService as any).getCognitoConfig.bind(newService);
        
        // Configuration should be available immediately without any setup
        const config = getCognitoConfig();
        
        expect(config).toBeDefined();
        expect(config.clientId).toBeTruthy();
        expect(config.clientSecret).toBeTruthy();
        expect(config.userPoolId).toBeTruthy();
        
        return true;
      }), { numRuns: 100 });
    });

    it('should not make HTTP requests during login initiation', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        // Mock window.location.href to prevent actual navigation
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' } as any;
        
        try {
          // Initiate login
          authService.login();
          
          // Verify no HTTP requests were made during login initiation
          httpMock.expectNone(() => true);
          
          // Verify location.href was set (login redirect initiated)
          expect(window.location.href).toContain('https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com/login');
          expect(window.location.href).toContain('client_id=4a2vb2k79v0niig5o1vj6vev00');
          
        } finally {
          // Restore original location
          window.location = originalLocation;
        }
        
        return true;
      }), { numRuns: 100 });
    });

    it('should use embedded configuration for token exchange without preliminary requests', () => {
      fc.assert(fc.property(
        fc.string({ minLength: 10, maxLength: 50 }), // authorization code
        (authCode) => {
          // Start token exchange
          const tokenExchange$ = service.handleCallback(authCode);
          
          // Verify no preliminary HTTP requests were made before the token exchange request
          const pendingRequests = httpMock.match(() => true);
          
          // Should only have the token exchange request, no config fetch requests
          expect(pendingRequests.length).toBe(1);
          expect(pendingRequests[0].request.url).toBe(environment.cognito.tokenEndpoint);
          expect(pendingRequests[0].request.method).toBe('POST');
          
          // Verify the request uses embedded client secret in Basic auth header
          const authHeader = pendingRequests[0].request.headers.get('Authorization');
          expect(authHeader).toContain('Basic ');
          
          const expectedAuth = btoa(`${environment.cognito.clientId}:${environment.cognito.clientSecret}`);
          expect(authHeader).toBe(`Basic ${expectedAuth}`);
          
          // Clean up the pending request
          pendingRequests[0].flush({
            id_token: 'mock_id_token',
            access_token: 'mock_access_token',
            refresh_token: 'mock_refresh_token',
            expires_in: 3600,
            token_type: 'Bearer'
          });
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should maintain configuration consistency across service lifecycle', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        const getCognitoConfig = (authService as any).getCognitoConfig.bind(authService);
        
        // Get initial configuration
        const initialConfig = getCognitoConfig();
        
        // Simulate various service operations that might affect configuration
        authService.isAuthenticated();
        authService.getAccessToken();
        authService.getIdToken();
        
        // Get configuration after operations
        const finalConfig = getCognitoConfig();
        
        // Configuration should remain unchanged
        expect(finalConfig).toEqual(initialConfig);
        expect(finalConfig.clientId).toBe(initialConfig.clientId);
        expect(finalConfig.clientSecret).toBe(initialConfig.clientSecret);
        expect(finalConfig.userPoolId).toBe(initialConfig.userPoolId);
        
        return true;
      }), { numRuns: 100 });
    });
  });
});

/**
 * Feature: cognito-config-simplification, Property 3: Authentication flow uses embedded configuration
 * Validates: Requirements 1.3, 1.4
 */
describe('AuthService - Authentication Flow with Embedded Config', () => {
  
  describe('Property 3: Authentication flow uses embedded configuration', () => {
    
    it('should use embedded client ID in OAuth initiation URL', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        // Mock window.location.href to capture the redirect URL
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' } as any;
        
        try {
          // Initiate login
          authService.login();
          
          // Verify the redirect URL uses embedded client ID
          expect(window.location.href).toContain(`client_id=${environment.cognito.clientId}`);
          expect(window.location.href).toContain('client_id=4a2vb2k79v0niig5o1vj6vev00');
          
          // Verify other OAuth parameters are present
          expect(window.location.href).toContain('response_type=code');
          expect(window.location.href).toContain('redirect_uri=');
          expect(window.location.href).toContain('scope=');
          
          // Verify it redirects to the correct Cognito domain
          expect(window.location.href).toStartWith(environment.cognito.authEndpoint);
          
        } finally {
          window.location = originalLocation;
        }
        
        return true;
      }), { numRuns: 100 });
    });

    it('should generate consistent OAuth URLs across multiple login attempts', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        const originalLocation = window.location;
        delete (window as any).location;
        
        const capturedUrls: string[] = [];
        
        try {
          // Perform multiple login initiations
          for (let i = 0; i < 3; i++) {
            window.location = { ...originalLocation, href: '' } as any;
            authService.login();
            capturedUrls.push(window.location.href);
          }
          
          // All URLs should have the same base structure and parameters
          const baseParams = ['client_id=4a2vb2k79v0niig5o1vj6vev00', 'response_type=code'];
          
          for (const url of capturedUrls) {
            for (const param of baseParams) {
              expect(url).toContain(param);
            }
            expect(url).toStartWith(environment.cognito.authEndpoint);
          }
          
          // URLs should be identical (since no dynamic parameters)
          expect(capturedUrls[0]).toBe(capturedUrls[1]);
          expect(capturedUrls[1]).toBe(capturedUrls[2]);
          
        } finally {
          window.location = originalLocation;
        }
        
        return true;
      }), { numRuns: 100 });
    });

    it('should use embedded configuration for ENTRA redirect parameters', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' } as any;
        
        try {
          authService.login();
          
          const redirectUrl = window.location.href;
          const url = new URL(redirectUrl);
          
          // Verify embedded client ID is used
          expect(url.searchParams.get('client_id')).toBe(environment.cognito.clientId);
          expect(url.searchParams.get('client_id')).toBe('4a2vb2k79v0niig5o1vj6vev00');
          
          // Verify OAuth flow parameters
          expect(url.searchParams.get('response_type')).toBe('code');
          expect(url.searchParams.get('redirect_uri')).toBe(environment.cognito.redirectUri);
          expect(url.searchParams.get('scope')).toBe(environment.cognito.scopes);
          
          // Verify domain matches embedded configuration
          expect(url.origin + url.pathname).toBe(environment.cognito.authEndpoint);
          
        } finally {
          window.location = originalLocation;
        }
        
        return true;
      }), { numRuns: 100 });
    });

    it('should not fetch configuration before OAuth initiation', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' } as any;
        
        try {
          // Clear any previous HTTP requests
          httpMock.verify();
          
          // Initiate login
          authService.login();
          
          // Verify no HTTP requests were made for configuration fetching
          httpMock.expectNone((req) => req.url.includes('/cognito-config'));
          httpMock.expectNone((req) => req.url.includes('cognito'));
          
          // Should have made no HTTP requests at all during login initiation
          httpMock.expectNone(() => true);
          
        } finally {
          window.location = originalLocation;
        }
        
        return true;
      }), { numRuns: 100 });
    });

    it('should use embedded configuration values in all authentication operations', () => {
      fc.assert(fc.property(
        fc.string({ minLength: 10, maxLength: 50 }), // auth code
        (authCode) => {
          // Test token exchange uses embedded config
          const tokenExchange$ = service.handleCallback(authCode);
          
          const tokenRequest = httpMock.expectOne(environment.cognito.tokenEndpoint);
          
          // Verify request uses embedded client ID in body
          const body = tokenRequest.request.body as string;
          expect(body).toContain(`client_id=${environment.cognito.clientId}`);
          expect(body).toContain('client_id=4a2vb2k79v0niig5o1vj6vev00');
          
          // Verify Basic auth header uses embedded client secret
          const authHeader = tokenRequest.request.headers.get('Authorization');
          const expectedAuth = btoa(`${environment.cognito.clientId}:${environment.cognito.clientSecret}`);
          expect(authHeader).toBe(`Basic ${expectedAuth}`);
          
          // Complete the request
          tokenRequest.flush({
            id_token: 'mock_id_token',
            access_token: 'mock_access_token',
            refresh_token: 'mock_refresh_token',
            expires_in: 3600,
            token_type: 'Bearer'
          });
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should maintain embedded configuration consistency during refresh token flow', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        // Mock stored tokens with refresh token
        spyOn(authService as any, 'getStoredTokens').and.returnValue({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: 'mock_refresh_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });
        
        // Initiate token refresh
        const refresh$ = authService.refreshToken();
        
        const refreshRequest = httpMock.expectOne(environment.cognito.tokenEndpoint);
        
        // Verify refresh request uses embedded client credentials
        const authHeader = refreshRequest.request.headers.get('Authorization');
        const expectedAuth = btoa(`${environment.cognito.clientId}:${environment.cognito.clientSecret}`);
        expect(authHeader).toBe(`Basic ${expectedAuth}`);
        
        // Verify request body contains refresh token
        const body = refreshRequest.request.body as string;
        expect(body).toContain('grant_type=refresh_token');
        expect(body).toContain('refresh_token=mock_refresh_token');
        
        // Complete the request
        refreshRequest.flush({
          id_token: 'new_id_token',
          access_token: 'new_access_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });
        
        return true;
      }), { numRuns: 100 });
    });
  });
});
/**
 * Feature: cognito-config-simplification, Property 4: Token exchange uses embedded client secret
 * Validates: Requirements 1.5, 5.3
 */
describe('AuthService - Token Exchange with Embedded Client Secret', () => {
  
  describe('Property 4: Token exchange uses embedded client secret', () => {
    
    it('should encode client secret correctly in Basic authentication header', () => {
      fc.assert(fc.property(
        fc.string({ minLength: 10, maxLength: 50 }), // authorization code
        (authCode) => {
          // Initiate token exchange
          service.handleCallback(authCode);
          
          const tokenRequest = httpMock.expectOne(environment.cognito.tokenEndpoint);
          
          // Verify Basic authentication header format
          const authHeader = tokenRequest.request.headers.get('Authorization');
          expect(authHeader).toMatch(/^Basic [A-Za-z0-9+/]+=*$/);
          
          // Verify the encoded credentials match embedded configuration
          const expectedCredentials = `${environment.cognito.clientId}:${environment.cognito.clientSecret}`;
          const expectedAuth = btoa(expectedCredentials);
          expect(authHeader).toBe(`Basic ${expectedAuth}`);
          
          // Verify specific embedded values are used
          const decodedCredentials = atob(authHeader!.replace('Basic ', ''));
          expect(decodedCredentials).toBe('4a2vb2k79v0niig5o1vj6vev00:pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p');
          
          // Complete the request
          tokenRequest.flush({
            id_token: 'mock_id_token',
            access_token: 'mock_access_token',
            refresh_token: 'mock_refresh_token',
            expires_in: 3600,
            token_type: 'Bearer'
          });
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should use embedded client secret consistently across multiple token exchanges', () => {
      fc.assert(fc.property(
        fc.array(fc.string({ minLength: 10, maxLength: 50 }), { minLength: 2, maxLength: 5 }), // multiple auth codes
        (authCodes) => {
          const capturedAuthHeaders: string[] = [];
          
          // Perform multiple token exchanges
          for (const authCode of authCodes) {
            service.handleCallback(authCode);
            
            const tokenRequest = httpMock.expectOne(environment.cognito.tokenEndpoint);
            const authHeader = tokenRequest.request.headers.get('Authorization');
            capturedAuthHeaders.push(authHeader!);
            
            // Complete the request
            tokenRequest.flush({
              id_token: 'mock_id_token',
              access_token: 'mock_access_token',
              refresh_token: 'mock_refresh_token',
              expires_in: 3600,
              token_type: 'Bearer'
            });
          }
          
          // All auth headers should be identical (same embedded client secret)
          const firstHeader = capturedAuthHeaders[0];
          for (const header of capturedAuthHeaders) {
            expect(header).toBe(firstHeader);
          }
          
          // Verify they all use the embedded client secret
          const expectedAuth = btoa(`${environment.cognito.clientId}:${environment.cognito.clientSecret}`);
          for (const header of capturedAuthHeaders) {
            expect(header).toBe(`Basic ${expectedAuth}`);
          }
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should include embedded client ID in token exchange request body', () => {
      fc.assert(fc.property(
        fc.string({ minLength: 10, maxLength: 50 }), // authorization code
        (authCode) => {
          service.handleCallback(authCode);
          
          const tokenRequest = httpMock.expectOne(environment.cognito.tokenEndpoint);
          
          // Verify request body contains embedded client ID
          const body = tokenRequest.request.body as string;
          const params = new URLSearchParams(body);
          
          expect(params.get('client_id')).toBe(environment.cognito.clientId);
          expect(params.get('client_id')).toBe('4a2vb2k79v0niig5o1vj6vev00');
          expect(params.get('grant_type')).toBe('authorization_code');
          expect(params.get('code')).toBe(authCode);
          expect(params.get('redirect_uri')).toBe(environment.cognito.redirectUri);
          
          tokenRequest.flush({
            id_token: 'mock_id_token',
            access_token: 'mock_access_token',
            refresh_token: 'mock_refresh_token',
            expires_in: 3600,
            token_type: 'Bearer'
          });
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should use embedded client secret for refresh token requests', () => {
      fc.assert(fc.property(fc.constant(service), (authService) => {
        // Mock stored tokens
        spyOn(authService as any, 'getStoredTokens').and.returnValue({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: 'mock_refresh_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });
        
        // Initiate refresh
        authService.refreshToken();
        
        const refreshRequest = httpMock.expectOne(environment.cognito.tokenEndpoint);
        
        // Verify Basic auth header uses embedded client secret
        const authHeader = refreshRequest.request.headers.get('Authorization');
        const expectedAuth = btoa(`${environment.cognito.clientId}:${environment.cognito.clientSecret}`);
        expect(authHeader).toBe(`Basic ${expectedAuth}`);
        
        // Verify the decoded credentials
        const decodedCredentials = atob(authHeader!.replace('Basic ', ''));
        expect(decodedCredentials).toBe('4a2vb2k79v0niig5o1vj6vev00:pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p');
        
        refreshRequest.flush({
          id_token: 'new_id_token',
          access_token: 'new_access_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });
        
        return true;
      }), { numRuns: 100 });
    });

    it('should not expose client secret in request body or URL parameters', () => {
      fc.assert(fc.property(
        fc.string({ minLength: 10, maxLength: 50 }), // authorization code
        (authCode) => {
          service.handleCallback(authCode);
          
          const tokenRequest = httpMock.expectOne(environment.cognito.tokenEndpoint);
          
          // Verify client secret is not in request body
          const body = tokenRequest.request.body as string;
          expect(body).not.toContain(environment.cognito.clientSecret);
          expect(body).not.toContain('pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p');
          
          // Verify client secret is not in URL
          expect(tokenRequest.request.url).not.toContain(environment.cognito.clientSecret);
          
          // Verify client secret is only in Authorization header (properly encoded)
          const authHeader = tokenRequest.request.headers.get('Authorization');
          expect(authHeader).toBeTruthy();
          expect(authHeader).toContain('Basic ');
          
          // Decode and verify the credentials are correct
          const encodedCredentials = authHeader!.replace('Basic ', '');
          const decodedCredentials = atob(encodedCredentials);
          expect(decodedCredentials).toContain(environment.cognito.clientSecret);
          
          tokenRequest.flush({
            id_token: 'mock_id_token',
            access_token: 'mock_access_token',
            refresh_token: 'mock_refresh_token',
            expires_in: 3600,
            token_type: 'Bearer'
          });
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should handle OAuth 2.0 protocol compliance with embedded credentials', () => {
      fc.assert(fc.property(
        fc.string({ minLength: 10, maxLength: 50 }), // authorization code
        (authCode) => {
          service.handleCallback(authCode);
          
          const tokenRequest = httpMock.expectOne(environment.cognito.tokenEndpoint);
          
          // Verify OAuth 2.0 Authorization Code Grant compliance
          expect(tokenRequest.request.method).toBe('POST');
          expect(tokenRequest.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
          
          // Verify Basic authentication header format (RFC 7617)
          const authHeader = tokenRequest.request.headers.get('Authorization');
          expect(authHeader).toMatch(/^Basic [A-Za-z0-9+/]+=*$/);
          
          // Verify request body parameters (OAuth 2.0 spec)
          const body = tokenRequest.request.body as string;
          const params = new URLSearchParams(body);
          
          expect(params.get('grant_type')).toBe('authorization_code');
          expect(params.get('code')).toBe(authCode);
          expect(params.get('client_id')).toBe(environment.cognito.clientId);
          expect(params.get('redirect_uri')).toBeTruthy();
          
          // Verify client authentication method (client_secret_basic)
          const credentials = atob(authHeader!.replace('Basic ', ''));
          const [clientId, clientSecret] = credentials.split(':');
          expect(clientId).toBe(environment.cognito.clientId);
          expect(clientSecret).toBe(environment.cognito.clientSecret);
          
          tokenRequest.flush({
            id_token: 'mock_id_token',
            access_token: 'mock_access_token',
            refresh_token: 'mock_refresh_token',
            expires_in: 3600,
            token_type: 'Bearer'
          });
          
          return true;
        }
      ), { numRuns: 100 });
    });
  });
});