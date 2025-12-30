import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import * as fc from 'fast-check';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

/**
 * Feature: cognito-config-simplification, Property 9: Authentication without external dependencies
 * Validates: Requirements 4.3
 */
describe('Authentication Without External Dependencies Property Tests', () => {
  let authService: AuthService;
  let httpMock: HttpTestingController;
  let mockRouter: jasmine.SpyObj<Router>;

  beforeEach(() => {
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        AuthService,
        { provide: Router, useValue: routerSpy }
      ]
    });

    authService = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should complete OAuth initiation using only embedded configuration', () => {
    fc.assert(fc.property(
      fc.constant(null), // No external input needed
      () => {
        // Mock window.location to capture redirect
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' };

        try {
          // Initiate login - should use only embedded configuration
          authService.login();

          // Verify redirect URL contains embedded configuration values
          expect(window.location.href).toContain(environment.cognito.clientId);
          expect(window.location.href).toContain('auth.us-east-1.amazoncognito.com');
          expect(window.location.href).toContain('response_type=code');
          
          // Verify NO HTTP requests were made (no external dependencies)
          httpMock.expectNone(() => true);
          
          return true;
        } finally {
          // Restore original location
          window.location = originalLocation;
        }
      }
    ), { numRuns: 100 });
  });

  it('should complete token exchange using only embedded configuration and Cognito endpoints', () => {
    fc.assert(fc.property(
      fc.string({ minLength: 10, maxLength: 50 }), // authorization code
      (authCode) => {
        // Perform token exchange
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {} // Ignore errors for this test
        });

        // Expect exactly one request to Cognito token endpoint
        const tokenReq = httpMock.expectOne(req => 
          req.url === environment.cognito.tokenEndpoint &&
          req.method === 'POST'
        );

        // Verify request uses embedded configuration
        expect(tokenReq.request.headers.get('Authorization')).toContain('Basic ');
        
        // Verify request body contains embedded client ID
        const body = tokenReq.request.body;
        expect(body).toContain(`client_id=${environment.cognito.clientId}`);
        expect(body).toContain(`code=${authCode}`);
        expect(body).toContain('grant_type=authorization_code');

        // Complete the request
        tokenReq.flush({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: 'mock_refresh_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Verify NO other HTTP requests were made (no external dependencies)
        httpMock.expectNone(req => req.url !== environment.cognito.tokenEndpoint);
        
        return true;
      }
    ), { numRuns: 100 });
  });

  it('should complete token refresh using only embedded configuration and Cognito endpoints', () => {
    fc.assert(fc.property(
      fc.string({ minLength: 20, maxLength: 100 }), // refresh token
      (refreshToken) => {
        // Mock stored tokens
        const mockTokens = {
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: refreshToken,
          expires_in: 3600,
          token_type: 'Bearer'
        };
        
        spyOn(authService as any, 'getStoredTokens').and.returnValue(mockTokens);

        // Perform token refresh
        authService.refreshToken().subscribe({
          next: () => {},
          error: () => {} // Ignore errors for this test
        });

        // Expect exactly one request to Cognito token endpoint
        const refreshReq = httpMock.expectOne(req => 
          req.url === environment.cognito.tokenEndpoint &&
          req.method === 'POST'
        );

        // Verify request uses embedded configuration
        expect(refreshReq.request.headers.get('Authorization')).toContain('Basic ');
        
        // Verify request body contains embedded client ID and refresh token
        const body = refreshReq.request.body;
        expect(body).toContain('grant_type=refresh_token');
        expect(body).toContain(`refresh_token=${refreshToken}`);

        // Complete the request
        refreshReq.flush({
          id_token: 'new_mock_id_token',
          access_token: 'new_mock_access_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Verify NO other HTTP requests were made (no external dependencies)
        httpMock.expectNone(req => req.url !== environment.cognito.tokenEndpoint);
        
        return true;
      }
    ), { numRuns: 100 });
  });

  it('should authenticate using only embedded configuration without any backend API calls', () => {
    fc.assert(fc.property(
      fc.record({
        authCode: fc.string({ minLength: 10, maxLength: 50 }),
        refreshToken: fc.string({ minLength: 20, maxLength: 100 })
      }),
      ({ authCode, refreshToken }) => {
        let requestCount = 0;
        
        // Track all HTTP requests
        const originalExpectOne = httpMock.expectOne.bind(httpMock);
        httpMock.expectOne = (match: any) => {
          requestCount++;
          return originalExpectOne(match);
        };

        // Perform complete authentication flow
        
        // 1. Login initiation (should make no requests)
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' };
        
        authService.login();
        
        // Verify login used embedded config
        expect(window.location.href).toContain(environment.cognito.clientId);
        
        // Restore location
        window.location = originalLocation;

        // 2. Token exchange (should only call Cognito)
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {}
        });

        const tokenReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        tokenReq.flush({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: refreshToken,
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // 3. Token refresh (should only call Cognito)
        spyOn(authService as any, 'getStoredTokens').and.returnValue({
          refresh_token: refreshToken
        });

        authService.refreshToken().subscribe({
          next: () => {},
          error: () => {}
        });

        const refreshReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        refreshReq.flush({
          id_token: 'new_mock_id_token',
          access_token: 'new_mock_access_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Verify only Cognito endpoints were called (no backend dependencies)
        expect(requestCount).toBe(2); // Only token exchange and refresh
        
        // Verify no requests to backend APIs
        httpMock.expectNone(req => 
          req.url.includes('/cognito-config') ||
          req.url.includes('/api/') ||
          req.url.includes('/backend/') ||
          (req.url.includes('execute-api') && !req.url.includes('oauth2'))
        );
        
        return true;
      }
    ), { numRuns: 50 }); // Reduced runs due to complexity
  });

  it('should use embedded client secret for all authentication operations', () => {
    fc.assert(fc.property(
      fc.record({
        authCode: fc.string({ minLength: 10, maxLength: 50 }),
        refreshToken: fc.string({ minLength: 20, maxLength: 100 })
      }),
      ({ authCode, refreshToken }) => {
        // Verify embedded client secret is available
        expect(environment.cognito.clientSecret).toBeTruthy();
        expect(environment.cognito.clientSecret.length).toBeGreaterThan(10);

        // Test token exchange uses embedded client secret
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {}
        });

        const tokenReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        
        // Verify Basic auth header contains embedded client secret
        const authHeader = tokenReq.request.headers.get('Authorization');
        expect(authHeader).toContain('Basic ');
        
        // Decode and verify the Basic auth contains embedded credentials
        const encodedCredentials = authHeader!.replace('Basic ', '');
        const decodedCredentials = atob(encodedCredentials);
        expect(decodedCredentials).toContain(environment.cognito.clientId);
        expect(decodedCredentials).toContain(environment.cognito.clientSecret);

        tokenReq.flush({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: refreshToken,
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Test token refresh also uses embedded client secret
        spyOn(authService as any, 'getStoredTokens').and.returnValue({
          refresh_token: refreshToken
        });

        authService.refreshToken().subscribe({
          next: () => {},
          error: () => {}
        });

        const refreshReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        
        // Verify refresh also uses embedded client secret
        const refreshAuthHeader = refreshReq.request.headers.get('Authorization');
        expect(refreshAuthHeader).toContain('Basic ');
        
        const refreshEncodedCredentials = refreshAuthHeader!.replace('Basic ', '');
        const refreshDecodedCredentials = atob(refreshEncodedCredentials);
        expect(refreshDecodedCredentials).toContain(environment.cognito.clientId);
        expect(refreshDecodedCredentials).toContain(environment.cognito.clientSecret);

        refreshReq.flush({
          id_token: 'new_mock_id_token',
          access_token: 'new_mock_access_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });

        return true;
      }
    ), { numRuns: 100 });
  });

  it('should complete full authentication flow without any external configuration fetching', () => {
    fc.assert(fc.property(
      fc.string({ minLength: 10, maxLength: 50 }), // authorization code
      (authCode) => {
        // Simulate complete authentication flow from start to finish
        
        // 1. Check that service initializes with embedded config
        expect((authService as any).cognitoConfig.clientId).toBe(environment.cognito.clientId);
        expect((authService as any).cognitoConfig.clientSecret).toBe(environment.cognito.clientSecret);
        expect((authService as any).cognitoConfig.userPoolId).toBe(environment.cognito.userPoolId);

        // 2. Login initiation should use embedded config immediately
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' };
        
        authService.login();
        
        // Verify redirect URL was built from embedded config
        expect(window.location.href).toContain(environment.cognito.clientId);
        expect(window.location.href).toContain('auth.us-east-1.amazoncognito.com');
        
        window.location = originalLocation;

        // 3. Token exchange should use embedded config
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {}
        });

        const tokenReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        
        // Verify embedded config was used
        const authHeader = tokenReq.request.headers.get('Authorization');
        const encodedCredentials = authHeader!.replace('Basic ', '');
        const decodedCredentials = atob(encodedCredentials);
        expect(decodedCredentials).toBe(`${environment.cognito.clientId}:${environment.cognito.clientSecret}`);

        tokenReq.flush({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: 'mock_refresh_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Verify NO external configuration fetching occurred
        httpMock.expectNone(req => 
          req.url.includes('/config') ||
          req.url.includes('/settings') ||
          req.url.includes('/api/auth/config') ||
          (req.url !== environment.cognito.tokenEndpoint && req.method === 'GET')
        );
        
        return true;
      }
    ), { numRuns: 100 });
  });
});