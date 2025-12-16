import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import * as fc from 'fast-check';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

/**
 * Feature: cognito-config-simplification, Property 8: OAuth 2.0 protocol compliance
 * Validates: Requirements 6.2
 */
describe('OAuth 2.0 Protocol Compliance Property Tests', () => {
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

  it('should follow OAuth 2.0 Authorization Code Grant flow for authorization URL', () => {
    fc.assert(fc.property(
      fc.constant(null), // No input needed for URL generation
      () => {
        // Mock window.location to capture redirect
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' };

        try {
          // Initiate login
          authService.login();

          const authUrl = window.location.href;
          const url = new URL(authUrl);

          // Verify OAuth 2.0 Authorization Code Grant parameters
          expect(url.searchParams.get('response_type')).toBe('code');
          expect(url.searchParams.get('client_id')).toBe(environment.cognito.clientId);
          expect(url.searchParams.get('redirect_uri')).toBe(environment.cognito.redirectUri);
          expect(url.searchParams.get('scope')).toBe(environment.cognito.scopes);

          // Verify authorization endpoint is correct
          expect(url.origin + url.pathname).toBe(environment.cognito.authEndpoint);

          // Verify required OAuth 2.0 parameters are present
          expect(url.searchParams.has('response_type')).toBe(true);
          expect(url.searchParams.has('client_id')).toBe(true);
          expect(url.searchParams.has('redirect_uri')).toBe(true);
          expect(url.searchParams.has('scope')).toBe(true);

          return true;
        } finally {
          // Restore original location
          window.location = originalLocation;
        }
      }
    ), { numRuns: 100 });
  });

  it('should follow OAuth 2.0 Authorization Code Grant flow for token exchange', () => {
    fc.assert(fc.property(
      fc.string({ minLength: 10, maxLength: 50 }), // authorization code
      (authCode) => {
        // Perform token exchange
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {} // Ignore errors for this test
        });

        // Capture the token request
        const tokenReq = httpMock.expectOne(environment.cognito.tokenEndpoint);

        // Verify OAuth 2.0 token exchange compliance
        expect(tokenReq.request.method).toBe('POST');
        expect(tokenReq.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');

        // Verify Authorization header uses Basic authentication (RFC 7617)
        const authHeader = tokenReq.request.headers.get('Authorization');
        expect(authHeader).toMatch(/^Basic [A-Za-z0-9+/]+=*$/);

        // Verify request body contains required OAuth 2.0 parameters
        const body = tokenReq.request.body;
        expect(body).toContain('grant_type=authorization_code');
        expect(body).toContain(`client_id=${environment.cognito.clientId}`);
        expect(body).toContain(`code=${authCode}`);
        expect(body).toContain(`redirect_uri=${encodeURIComponent(environment.cognito.redirectUri)}`);

        // Verify Basic auth credentials are properly encoded
        const encodedCredentials = authHeader!.replace('Basic ', '');
        const decodedCredentials = atob(encodedCredentials);
        expect(decodedCredentials).toBe(`${environment.cognito.clientId}:${environment.cognito.clientSecret}`);

        // Complete the request
        tokenReq.flush({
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

  it('should follow OAuth 2.0 Refresh Token Grant flow for token refresh', () => {
    fc.assert(fc.property(
      fc.string({ minLength: 20, maxLength: 100 }), // refresh token
      (refreshToken) => {
        // Mock stored tokens
        spyOn(authService as any, 'getStoredTokens').and.returnValue({
          refresh_token: refreshToken
        });

        // Perform token refresh
        authService.refreshToken().subscribe({
          next: () => {},
          error: () => {} // Ignore errors for this test
        });

        // Capture the refresh request
        const refreshReq = httpMock.expectOne(environment.cognito.tokenEndpoint);

        // Verify OAuth 2.0 refresh token grant compliance
        expect(refreshReq.request.method).toBe('POST');
        expect(refreshReq.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');

        // Verify Authorization header uses Basic authentication
        const authHeader = refreshReq.request.headers.get('Authorization');
        expect(authHeader).toMatch(/^Basic [A-Za-z0-9+/]+=*$/);

        // Verify request body contains required OAuth 2.0 refresh parameters
        const body = refreshReq.request.body;
        expect(body).toContain('grant_type=refresh_token');
        expect(body).toContain(`refresh_token=${refreshToken}`);

        // Verify Basic auth credentials are properly encoded
        const encodedCredentials = authHeader!.replace('Basic ', '');
        const decodedCredentials = atob(encodedCredentials);
        expect(decodedCredentials).toBe(`${environment.cognito.clientId}:${environment.cognito.clientSecret}`);

        // Complete the request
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

  it('should use proper HTTP methods and headers according to OAuth 2.0 specification', () => {
    fc.assert(fc.property(
      fc.record({
        authCode: fc.string({ minLength: 10, maxLength: 50 }),
        refreshToken: fc.string({ minLength: 20, maxLength: 100 })
      }),
      ({ authCode, refreshToken }) => {
        // Test token exchange request format
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {}
        });

        const tokenReq = httpMock.expectOne(environment.cognito.tokenEndpoint);

        // Verify HTTP method is POST (required by OAuth 2.0)
        expect(tokenReq.request.method).toBe('POST');

        // Verify Content-Type header (required by OAuth 2.0)
        expect(tokenReq.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');

        // Verify Authorization header format (Basic authentication)
        const authHeader = tokenReq.request.headers.get('Authorization');
        expect(authHeader).toMatch(/^Basic [A-Za-z0-9+/]+=*$/);

        // Verify request body is properly URL-encoded
        const body = tokenReq.request.body;
        expect(typeof body).toBe('string');
        expect(body).toMatch(/^[a-zA-Z0-9_&=%.-]+$/); // URL-encoded format

        tokenReq.flush({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: refreshToken,
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Test refresh token request format
        spyOn(authService as any, 'getStoredTokens').and.returnValue({
          refresh_token: refreshToken
        });

        authService.refreshToken().subscribe({
          next: () => {},
          error: () => {}
        });

        const refreshReq = httpMock.expectOne(environment.cognito.tokenEndpoint);

        // Verify refresh request also follows OAuth 2.0 format
        expect(refreshReq.request.method).toBe('POST');
        expect(refreshReq.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
        expect(refreshReq.request.headers.get('Authorization')).toMatch(/^Basic [A-Za-z0-9+/]+=*$/);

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

  it('should properly encode client credentials according to RFC 7617 (Basic Authentication)', () => {
    fc.assert(fc.property(
      fc.string({ minLength: 10, maxLength: 50 }), // authorization code
      (authCode) => {
        // Perform token exchange
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {}
        });

        const tokenReq = httpMock.expectOne(environment.cognito.tokenEndpoint);

        // Extract and verify Basic authentication header
        const authHeader = tokenReq.request.headers.get('Authorization');
        expect(authHeader).toBeTruthy();
        expect(authHeader!.startsWith('Basic ')).toBe(true);

        // Decode and verify credentials
        const encodedCredentials = authHeader!.replace('Basic ', '');
        
        // Verify base64 encoding is valid
        expect(() => atob(encodedCredentials)).not.toThrow();
        
        const decodedCredentials = atob(encodedCredentials);
        
        // Verify format is "client_id:client_secret" (RFC 7617)
        expect(decodedCredentials).toContain(':');
        
        const [clientId, clientSecret] = decodedCredentials.split(':');
        expect(clientId).toBe(environment.cognito.clientId);
        expect(clientSecret).toBe(environment.cognito.clientSecret);
        
        // Verify no additional colons (proper encoding)
        expect(decodedCredentials.split(':').length).toBe(2);

        tokenReq.flush({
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

  it('should include all required OAuth 2.0 parameters in token requests', () => {
    fc.assert(fc.property(
      fc.record({
        authCode: fc.string({ minLength: 10, maxLength: 50 }),
        refreshToken: fc.string({ minLength: 20, maxLength: 100 })
      }),
      ({ authCode, refreshToken }) => {
        // Test authorization code exchange parameters
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {}
        });

        const tokenReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        const tokenBody = tokenReq.request.body;

        // Parse URL-encoded body
        const tokenParams = new URLSearchParams(tokenBody);

        // Verify required OAuth 2.0 Authorization Code Grant parameters
        expect(tokenParams.get('grant_type')).toBe('authorization_code');
        expect(tokenParams.get('client_id')).toBe(environment.cognito.clientId);
        expect(tokenParams.get('code')).toBe(authCode);
        expect(tokenParams.get('redirect_uri')).toBe(environment.cognito.redirectUri);

        // Verify no extra parameters that could cause issues
        const allowedParams = ['grant_type', 'client_id', 'code', 'redirect_uri'];
        for (const [key] of tokenParams) {
          expect(allowedParams).toContain(key);
        }

        tokenReq.flush({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: refreshToken,
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Test refresh token parameters
        spyOn(authService as any, 'getStoredTokens').and.returnValue({
          refresh_token: refreshToken
        });

        authService.refreshToken().subscribe({
          next: () => {},
          error: () => {}
        });

        const refreshReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        const refreshBody = refreshReq.request.body;

        // Parse URL-encoded body
        const refreshParams = new URLSearchParams(refreshBody);

        // Verify required OAuth 2.0 Refresh Token Grant parameters
        expect(refreshParams.get('grant_type')).toBe('refresh_token');
        expect(refreshParams.get('refresh_token')).toBe(refreshToken);

        // Verify no extra parameters for refresh
        const allowedRefreshParams = ['grant_type', 'refresh_token'];
        for (const [key] of refreshParams) {
          expect(allowedRefreshParams).toContain(key);
        }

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

  it('should use correct OAuth 2.0 endpoints for all operations', () => {
    fc.assert(fc.property(
      fc.record({
        authCode: fc.string({ minLength: 10, maxLength: 50 }),
        refreshToken: fc.string({ minLength: 20, maxLength: 100 })
      }),
      ({ authCode, refreshToken }) => {
        // Test authorization URL endpoint
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' };

        authService.login();

        const authUrl = new URL(window.location.href);
        expect(authUrl.origin + authUrl.pathname).toBe(environment.cognito.authEndpoint);

        window.location = originalLocation;

        // Test token exchange endpoint
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {}
        });

        const tokenReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        expect(tokenReq.request.url).toBe(environment.cognito.tokenEndpoint);

        tokenReq.flush({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: refreshToken,
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Test refresh token endpoint (should be same as token endpoint)
        spyOn(authService as any, 'getStoredTokens').and.returnValue({
          refresh_token: refreshToken
        });

        authService.refreshToken().subscribe({
          next: () => {},
          error: () => {}
        });

        const refreshReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        expect(refreshReq.request.url).toBe(environment.cognito.tokenEndpoint);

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
});