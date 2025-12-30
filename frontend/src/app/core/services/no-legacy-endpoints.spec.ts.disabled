import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import * as fc from 'fast-check';
import { AuthService } from './auth.service';
import { FindingsService } from './findings.service';

/**
 * Feature: cognito-config-simplification, Property 7: No legacy endpoint requests
 * Validates: Requirements 5.5
 */
describe('No Legacy Endpoint Requests Property Tests', () => {
  let authService: AuthService;
  let findingsService: FindingsService;
  let httpMock: HttpTestingController;
  let mockRouter: jasmine.SpyObj<Router>;

  beforeEach(() => {
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        AuthService,
        FindingsService,
        { provide: Router, useValue: routerSpy }
      ]
    });

    authService = TestBed.inject(AuthService);
    findingsService = TestBed.inject(FindingsService);
    httpMock = TestBed.inject(HttpTestingController);
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should never make requests to /cognito-config endpoint during authentication flow', () => {
    fc.assert(fc.property(
      fc.string({ minLength: 10, maxLength: 50 }), // authorization code
      (authCode) => {
        // Simulate authentication callback with authorization code
        authService.handleCallback(authCode).subscribe({
          next: () => {},
          error: () => {} // Ignore errors for this test
        });

        // Expect token exchange request to Cognito (this is allowed)
        const tokenReq = httpMock.expectOne(req => 
          req.url.includes('/oauth2/token') && 
          req.method === 'POST'
        );
        tokenReq.flush({
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: 'mock_refresh_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Verify NO requests were made to cognito-config endpoints
        httpMock.expectNone(req => req.url.includes('/cognito-config'));
        httpMock.expectNone(req => req.url.includes('cognito-config'));
        
        return true;
      }
    ), { numRuns: 100 });
  });

  it('should never make requests to legacy API key endpoints during application usage', () => {
    fc.assert(fc.property(
      fc.record({
        maxResults: fc.integer({ min: 1, max: 200 }),
        severity: fc.constantFrom('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'),
        workflowStatus: fc.constantFrom('NEW', 'NOTIFIED', 'RESOLVED', 'SUPPRESSED')
      }),
      (params) => {
        // Mock valid tokens in session storage
        spyOn(authService, 'getIdToken').and.returnValue('mock_id_token');
        spyOn(authService, 'isAuthenticated').and.returnValue(true);

        // Make a findings request
        findingsService.getFindings(params).subscribe({
          next: () => {},
          error: () => {} // Ignore errors for this test
        });

        // Expect findings request (this is allowed)
        const findingsReq = httpMock.expectOne(req => 
          req.url.includes('/findings') && 
          req.method === 'GET'
        );
        findingsReq.flush({ findings: [] });

        // Verify NO requests were made to legacy endpoints
        httpMock.expectNone(req => req.url.includes('/cognito-config'));
        httpMock.expectNone(req => req.url.includes('sechub-cognito-config'));
        httpMock.expectNone(req => req.url.includes('api-key'));
        
        return true;
      }
    ), { numRuns: 100 });
  });

  it('should never make requests to removed API key endpoints during token refresh', () => {
    fc.assert(fc.property(
      fc.string({ minLength: 20, maxLength: 100 }), // refresh token
      (refreshToken) => {
        // Mock stored tokens with refresh token
        const mockTokens = {
          id_token: 'mock_id_token',
          access_token: 'mock_access_token',
          refresh_token: refreshToken,
          expires_in: 3600,
          token_type: 'Bearer'
        };
        
        spyOn(authService as any, 'getStoredTokens').and.returnValue(mockTokens);

        // Attempt token refresh
        authService.refreshToken().subscribe({
          next: () => {},
          error: () => {} // Ignore errors for this test
        });

        // Expect token refresh request to Cognito (this is allowed)
        const refreshReq = httpMock.expectOne(req => 
          req.url.includes('/oauth2/token') && 
          req.method === 'POST'
        );
        refreshReq.flush({
          id_token: 'new_mock_id_token',
          access_token: 'new_mock_access_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Verify NO requests were made to removed endpoints
        httpMock.expectNone(req => req.url.includes('/cognito-config'));
        httpMock.expectNone(req => req.url.includes('usage-plan'));
        httpMock.expectNone(req => req.url.includes('api-key'));
        
        return true;
      }
    ), { numRuns: 100 });
  });

  it('should never make requests to legacy endpoints during login initiation', () => {
    fc.assert(fc.property(
      fc.constant(null), // No input needed for login initiation
      () => {
        // Mock window.location.href to capture redirect
        const originalLocation = window.location;
        delete (window as any).location;
        window.location = { ...originalLocation, href: '' };

        try {
          // Initiate login
          authService.login();

          // Verify NO HTTP requests were made at all during login initiation
          httpMock.expectNone(() => true);
          
          // Verify redirect URL was set (login should redirect immediately)
          expect(window.location.href).toContain('auth.us-east-1.amazoncognito.com');
          
          return true;
        } finally {
          // Restore original location
          window.location = originalLocation;
        }
      }
    ), { numRuns: 100 });
  });

  it('should never make requests to cognito-config during any application session', () => {
    fc.assert(fc.property(
      fc.array(fc.constantFrom('login', 'callback', 'refresh', 'findings'), { minLength: 1, maxLength: 5 }),
      (actions) => {
        // Mock authentication state
        spyOn(authService, 'getIdToken').and.returnValue('mock_id_token');
        spyOn(authService, 'isAuthenticated').and.returnValue(true);

        // Perform various actions
        actions.forEach(action => {
          switch (action) {
            case 'login':
              // Mock window.location for login
              const originalHref = window.location.href;
              delete (window as any).location;
              window.location = { ...window.location, href: '' };
              
              authService.login();
              
              // Restore location
              window.location.href = originalHref;
              break;
              
            case 'callback':
              authService.handleCallback('mock_auth_code').subscribe({
                next: () => {},
                error: () => {}
              });
              
              // Handle expected token request
              const tokenReq = httpMock.match(req => req.url.includes('/oauth2/token'));
              tokenReq.forEach(req => req.flush({
                id_token: 'mock_id_token',
                access_token: 'mock_access_token',
                refresh_token: 'mock_refresh_token',
                expires_in: 3600,
                token_type: 'Bearer'
              }));
              break;
              
            case 'refresh':
              spyOn(authService as any, 'getStoredTokens').and.returnValue({
                refresh_token: 'mock_refresh_token'
              });
              
              authService.refreshToken().subscribe({
                next: () => {},
                error: () => {}
              });
              
              // Handle expected refresh request
              const refreshReq = httpMock.match(req => req.url.includes('/oauth2/token'));
              refreshReq.forEach(req => req.flush({
                id_token: 'new_mock_id_token',
                access_token: 'new_mock_access_token',
                expires_in: 3600,
                token_type: 'Bearer'
              }));
              break;
              
            case 'findings':
              findingsService.getFindings().subscribe({
                next: () => {},
                error: () => {}
              });
              
              // Handle expected findings request
              const findingsReq = httpMock.match(req => req.url.includes('/findings'));
              findingsReq.forEach(req => req.flush({ findings: [] }));
              break;
          }
        });

        // Verify NO requests were made to any legacy cognito-config endpoints
        httpMock.expectNone(req => 
          req.url.includes('/cognito-config') ||
          req.url.includes('cognito-config') ||
          req.url.includes('sechub-cognito-config') ||
          req.url.includes('usage-plan') ||
          req.url.includes('api-key')
        );
        
        return true;
      }
    ), { numRuns: 50 }); // Reduced runs due to complexity
  });
});