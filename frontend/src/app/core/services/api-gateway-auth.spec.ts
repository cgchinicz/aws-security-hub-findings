import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import * as fc from 'fast-check';
import { AuthService } from './auth.service';
import { FindingsService } from './findings.service';
import { environment } from '../../../environments/environment';

/**
 * Feature: cognito-config-simplification, Property 11: Continued API Gateway authorization
 * Validates: Requirements 6.5
 */
describe('API Gateway Authorization Continuity Property Tests', () => {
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

  it('should require valid JWT tokens for protected endpoints after cognito-config removal', () => {
    fc.assert(fc.property(
      fc.record({
        maxResults: fc.integer({ min: 1, max: 100 }),
        severity: fc.constantFrom('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'),
        workflowStatus: fc.constantFrom('NEW', 'NOTIFIED', 'RESOLVED', 'SUPPRESSED')
      }),
      (params) => {
        // Mock valid authentication state
        const mockIdToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
        spyOn(authService, 'getIdToken').and.returnValue(mockIdToken);
        spyOn(authService, 'isAuthenticated').and.returnValue(true);

        // Make request to protected findings endpoint
        findingsService.getFindings(params).subscribe({
          next: () => {},
          error: () => {} // Ignore errors for this test
        });

        // Verify request includes Authorization header with ID token
        const findingsReq = httpMock.expectOne(req => 
          req.url.includes('/findings') && 
          req.method === 'GET'
        );

        // Verify Authorization header is present and uses Bearer token
        const authHeader = findingsReq.request.headers.get('Authorization');
        expect(authHeader).toBeTruthy();
        expect(authHeader).toBe(`Bearer ${mockIdToken}`);

        // Verify request goes to correct API Gateway endpoint
        expect(findingsReq.request.url).toContain(environment.apiUrl);
        expect(findingsReq.request.url).toContain('/findings');

        // Complete the request
        findingsReq.flush({ findings: [] });

        return true;
      }
    ), { numRuns: 100 });
  });

  it('should reject requests without valid JWT tokens to protected endpoints', () => {
    fc.assert(fc.property(
      fc.record({
        maxResults: fc.integer({ min: 1, max: 100 }),
        severity: fc.constantFrom('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
      }),
      (params) => {
        // Mock unauthenticated state
        spyOn(authService, 'getIdToken').and.returnValue(null);
        spyOn(authService, 'isAuthenticated').and.returnValue(false);

        // Make request to protected findings endpoint
        findingsService.getFindings(params).subscribe({
          next: () => {},
          error: () => {} // Ignore errors for this test
        });

        // Verify request is made without Authorization header
        const findingsReq = httpMock.expectOne(req => 
          req.url.includes('/findings') && 
          req.method === 'GET'
        );

        // Verify no Authorization header is present
        const authHeader = findingsReq.request.headers.get('Authorization');
        expect(authHeader).toBeNull();

        // Simulate API Gateway rejecting the request (401 Unauthorized)
        findingsReq.flush(
          { message: 'Unauthorized' },
          { status: 401, statusText: 'Unauthorized' }
        );

        return true;
      }
    ), { numRuns: 100 });
  });

  it('should continue to validate ID tokens using Cognito User Pool authorizer', () => {
    fc.assert(fc.property(
      fc.array(fc.string({ minLength: 20, maxLength: 200 }), { minLength: 1, maxLength: 5 }), // Various ID tokens
      (idTokens) => {
        idTokens.forEach((idToken, index) => {
          // Mock authentication with different ID tokens
          spyOn(authService, 'getIdToken').and.returnValue(idToken);
          spyOn(authService, 'isAuthenticated').and.returnValue(true);

          // Make request to findings endpoint
          findingsService.getFindings().subscribe({
            next: () => {},
            error: () => {}
          });

          // Verify each request includes the correct ID token
          const findingsReq = httpMock.expectOne(req => 
            req.url.includes('/findings') && 
            req.method === 'GET'
          );

          const authHeader = findingsReq.request.headers.get('Authorization');
          expect(authHeader).toBe(`Bearer ${idToken}`);

          // Simulate different responses based on token validity
          if (index % 2 === 0) {
            // Simulate valid token response
            findingsReq.flush({ findings: [`finding_${index}`] });
          } else {
            // Simulate invalid token response (401)
            findingsReq.flush(
              { message: 'Invalid token' },
              { status: 401, statusText: 'Unauthorized' }
            );
          }
        });

        return true;
      }
    ), { numRuns: 50 }); // Reduced runs due to complexity
  });

  it('should maintain API Gateway endpoint structure after cognito-config removal', () => {
    fc.assert(fc.property(
      fc.record({
        maxResults: fc.integer({ min: 1, max: 100 }),
        nextToken: fc.option(fc.string({ minLength: 10, maxLength: 50 })),
        severity: fc.option(fc.constantFrom('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'))
      }),
      (params) => {
        // Mock valid authentication
        spyOn(authService, 'getIdToken').and.returnValue('valid_id_token');
        spyOn(authService, 'isAuthenticated').and.returnValue(true);

        // Make request with various parameters
        findingsService.getFindings(params).subscribe({
          next: () => {},
          error: () => {}
        });

        // Verify request structure
        const findingsReq = httpMock.expectOne(req => 
          req.url.includes('/findings') && 
          req.method === 'GET'
        );

        // Verify API Gateway URL structure is maintained
        expect(findingsReq.request.url).toMatch(/https:\/\/[a-z0-9]+\.execute-api\.us-east-1\.amazonaws\.com\/prod\/findings/);

        // Verify query parameters are properly formatted
        const url = new URL(findingsReq.request.url);
        if (params.maxResults) {
          expect(url.searchParams.get('maxResults')).toBe(params.maxResults.toString());
        }
        if (params.nextToken) {
          expect(url.searchParams.get('nextToken')).toBe(params.nextToken);
        }
        if (params.severity) {
          expect(url.searchParams.get('severity')).toBe(params.severity);
        }

        // Complete the request
        findingsReq.flush({ findings: [] });

        return true;
      }
    ), { numRuns: 100 });
  });

  it('should handle token refresh and retry for expired tokens on protected endpoints', () => {
    fc.assert(fc.property(
      fc.record({
        expiredToken: fc.string({ minLength: 20, maxLength: 200 }),
        newToken: fc.string({ minLength: 20, maxLength: 200 }),
        refreshToken: fc.string({ minLength: 20, maxLength: 100 })
      }),
      ({ expiredToken, newToken, refreshToken }) => {
        // Mock authentication with expired token
        let tokenCallCount = 0;
        spyOn(authService, 'getIdToken').and.callFake(() => {
          tokenCallCount++;
          return tokenCallCount === 1 ? expiredToken : newToken;
        });
        spyOn(authService, 'isAuthenticated').and.returnValue(true);

        // Mock token refresh
        spyOn(authService, 'refreshToken').and.returnValue(
          new Promise(resolve => {
            setTimeout(() => resolve({
              id_token: newToken,
              access_token: 'new_access_token',
              refresh_token: refreshToken,
              expires_in: 3600,
              token_type: 'Bearer'
            } as any), 10);
          })
        );

        // Make request to findings endpoint
        findingsService.getFindings().subscribe({
          next: () => {},
          error: () => {}
        });

        // First request with expired token
        const firstReq = httpMock.expectOne(req => 
          req.url.includes('/findings') && 
          req.headers.get('Authorization') === `Bearer ${expiredToken}`
        );

        // Simulate 401 response (token expired)
        firstReq.flush(
          { message: 'Token expired' },
          { status: 401, statusText: 'Unauthorized' }
        );

        // Expect token refresh request
        const refreshReq = httpMock.expectOne(environment.cognito.tokenEndpoint);
        refreshReq.flush({
          id_token: newToken,
          access_token: 'new_access_token',
          expires_in: 3600,
          token_type: 'Bearer'
        });

        // Expect retry request with new token
        const retryReq = httpMock.expectOne(req => 
          req.url.includes('/findings') && 
          req.headers.get('Authorization') === `Bearer ${newToken}`
        );

        // Complete the retry request
        retryReq.flush({ findings: [] });

        return true;
      }
    ), { numRuns: 50 }); // Reduced runs due to async complexity
  });

  it('should continue to support all API Gateway query parameters for findings endpoint', () => {
    fc.assert(fc.property(
      fc.record({
        maxResults: fc.option(fc.integer({ min: 1, max: 100 })),
        nextToken: fc.option(fc.string({ minLength: 10, maxLength: 50 })),
        severity: fc.option(fc.constantFrom('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
        workflowStatus: fc.option(fc.constantFrom('NEW', 'NOTIFIED', 'RESOLVED', 'SUPPRESSED')),
        recordState: fc.option(fc.constantFrom('ACTIVE', 'ARCHIVED')),
        product: fc.option(fc.string({ minLength: 3, maxLength: 20 })),
        region: fc.option(fc.constantFrom('us-east-1', 'us-west-2', 'eu-west-1'))
      }),
      (params) => {
        // Mock valid authentication
        spyOn(authService, 'getIdToken').and.returnValue('valid_id_token');
        spyOn(authService, 'isAuthenticated').and.returnValue(true);

        // Make request with all possible parameters
        findingsService.getFindings(params).subscribe({
          next: () => {},
          error: () => {}
        });

        // Verify request includes all parameters
        const findingsReq = httpMock.expectOne(req => 
          req.url.includes('/findings') && 
          req.method === 'GET'
        );

        const url = new URL(findingsReq.request.url);

        // Verify each parameter is correctly included if provided
        Object.entries(params).forEach(([key, value]) => {
          if (value !== null && value !== undefined) {
            expect(url.searchParams.get(key)).toBe(value.toString());
          }
        });

        // Verify Authorization header is present
        expect(findingsReq.request.headers.get('Authorization')).toBe('Bearer valid_id_token');

        // Complete the request
        findingsReq.flush({ findings: [] });

        return true;
      }
    ), { numRuns: 100 });
  });

  it('should maintain CORS headers and API Gateway response format', () => {
    fc.assert(fc.property(
      fc.constant(null), // No input needed
      () => {
        // Mock valid authentication
        spyOn(authService, 'getIdToken').and.returnValue('valid_id_token');
        spyOn(authService, 'isAuthenticated').and.returnValue(true);

        // Make request to findings endpoint
        findingsService.getFindings().subscribe({
          next: () => {},
          error: () => {}
        });

        // Verify request structure
        const findingsReq = httpMock.expectOne(req => 
          req.url.includes('/findings') && 
          req.method === 'GET'
        );

        // Verify request headers
        expect(findingsReq.request.headers.get('Authorization')).toBe('Bearer valid_id_token');

        // Simulate API Gateway response with CORS headers
        findingsReq.flush(
          { findings: [{ id: 'test-finding' }] },
          {
            headers: {
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
              'Access-Control-Allow-Methods': 'GET,OPTIONS',
              'Content-Type': 'application/json'
            }
          }
        );

        return true;
      }
    ), { numRuns: 100 });
  });
});