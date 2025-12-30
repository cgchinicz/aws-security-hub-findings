import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { SessionTrackingService } from './session-tracking.service';
import { environment } from '../../../environments/environment';
import * as fc from 'fast-check';

/**
 * Feature: security-findings-workflow, Property 4: JWT Email Extraction
 * Validates: Requirements 1.4
 */
describe('SessionTrackingService - JWT Email Extraction', () => {
  let service: SessionTrackingService;
  let httpMock: HttpTestingController;
  let sessionStorageSpy: jasmine.Spy;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [SessionTrackingService]
    });

    service = TestBed.inject(SessionTrackingService);
    httpMock = TestBed.inject(HttpTestingController);
    
    // Create spy once in beforeEach
    sessionStorageSpy = spyOn(sessionStorage, 'getItem');
  });

  afterEach(() => {
    httpMock.verify();
    // Reset the spy after each test
    sessionStorageSpy.calls.reset();
  });

  describe('Property 4: JWT Email Extraction', () => {
    
    it('should extract email from JWT token with email claim', () => {
      fc.assert(fc.property(
        fc.emailAddress(),
        fc.string({ minLength: 5, maxLength: 20 }), // sub
        fc.string({ minLength: 5, maxLength: 20 }), // username
        (email, sub, username) => {
          // Create JWT payload with email claim
          const payload = {
            email: email,
            sub: sub,
            preferred_username: username,
            exp: Math.floor(Date.now() / 1000) + 3600
          };

          const mockToken = createMockJWT(payload);
          
          // Use existing spy instead of creating new one
          sessionStorageSpy.and.returnValue(JSON.stringify({
            id_token: mockToken,
            access_token: 'mock_access_token'
          }));

          const extractedEmail = service.getAnalystEmail();
          
          // Should extract the email claim
          expect(extractedEmail).toBe(email);
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should extract email from JWT token with preferred_username when email is missing', () => {
      fc.assert(fc.property(
        fc.emailAddress(),
        fc.string({ minLength: 5, maxLength: 20 }), // sub
        (username, sub) => {
          // Create JWT payload without email claim
          const payload = {
            preferred_username: username,
            sub: sub,
            exp: Math.floor(Date.now() / 1000) + 3600
          };

          const mockToken = createMockJWT(payload);
          
          // Use existing spy instead of creating new one
          sessionStorageSpy.and.returnValue(JSON.stringify({
            id_token: mockToken,
            access_token: 'mock_access_token'
          }));

          const extractedEmail = service.getAnalystEmail();
          
          // Should extract the preferred_username claim
          expect(extractedEmail).toBe(username);
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should extract email from JWT token with sub when email and preferred_username are missing', () => {
      fc.assert(fc.property(
        fc.string({ minLength: 5, maxLength: 50 }), // sub
        (sub) => {
          // Create JWT payload with only sub claim
          const payload = {
            sub: sub,
            exp: Math.floor(Date.now() / 1000) + 3600
          };

          const mockToken = createMockJWT(payload);
          
          // Use existing spy instead of creating new one
          sessionStorageSpy.and.returnValue(JSON.stringify({
            id_token: mockToken,
            access_token: 'mock_access_token'
          }));

          const extractedEmail = service.getAnalystEmail();
          
          // Should extract the sub claim
          expect(extractedEmail).toBe(sub);
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should prioritize email claim over other claims', () => {
      fc.assert(fc.property(
        fc.emailAddress(),
        fc.emailAddress(),
        fc.string({ minLength: 5, maxLength: 20 }),
        (email, username, sub) => {
          // Ensure all values are different
          fc.pre(email !== username && email !== sub && username !== sub);
          
          // Create JWT payload with all claims
          const payload = {
            email: email,
            preferred_username: username,
            sub: sub,
            exp: Math.floor(Date.now() / 1000) + 3600
          };

          const mockToken = createMockJWT(payload);
          
          // Use existing spy instead of creating new one
          sessionStorageSpy.and.returnValue(JSON.stringify({
            id_token: mockToken,
            access_token: 'mock_access_token'
          }));

          const extractedEmail = service.getAnalystEmail();
          
          // Should prioritize email claim
          expect(extractedEmail).toBe(email);
          expect(extractedEmail).not.toBe(username);
          expect(extractedEmail).not.toBe(sub);
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should throw error when no valid email claims are present', () => {
      fc.assert(fc.property(
        fc.string({ minLength: 1, maxLength: 20 }), // random claim
        (randomValue) => {
          // Create JWT payload without email-related claims
          const payload = {
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + 3600,
            randomClaim: randomValue
          };

          const mockToken = createMockJWT(payload);
          
          // Use existing spy instead of creating new one
          sessionStorageSpy.and.returnValue(JSON.stringify({
            id_token: mockToken,
            access_token: 'mock_access_token'
          }));

          expect(() => service.getAnalystEmail()).toThrowError('No email found in JWT token');
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should throw error when no ID token is available', () => {
      fc.assert(fc.property(fc.constant(null), () => {
        // Use existing spy instead of creating new one
        sessionStorageSpy.and.returnValue(JSON.stringify({
          access_token: 'mock_access_token'
        }));

        expect(() => service.getAnalystEmail()).toThrowError('No ID token available');
        
        return true;
      }), { numRuns: 100 });
    });

    it('should throw error when session storage is empty', () => {
      fc.assert(fc.property(fc.constant(null), () => {
        // Use existing spy instead of creating new one
        sessionStorageSpy.and.returnValue(null);

        expect(() => service.getAnalystEmail()).toThrowError('No ID token available');
        
        return true;
      }), { numRuns: 100 });
    });

    it('should throw error when JWT token is malformed', () => {
      fc.assert(fc.property(
        fc.string({ minLength: 1, maxLength: 50 }),
        (malformedToken) => {
          // Ensure it's not a valid JWT format
          fc.pre(!malformedToken.includes('.') || malformedToken.split('.').length !== 3);
          
          // Use existing spy instead of creating new one
          sessionStorageSpy.and.returnValue(JSON.stringify({
            id_token: malformedToken,
            access_token: 'mock_access_token'
          }));

          expect(() => service.getAnalystEmail()).toThrowError('Failed to parse JWT payload');
          
          return true;
        }
      ), { numRuns: 100 });
    });

    it('should handle JWT tokens with various payload structures', () => {
      fc.assert(fc.property(
        fc.emailAddress(),
        fc.record({
          iss: fc.string({ minLength: 1, maxLength: 50 }),
          aud: fc.string({ minLength: 1, maxLength: 50 }),
          iat: fc.integer({ min: 1000000000, max: 2000000000 }),
          exp: fc.integer({ min: 2000000000, max: 3000000000 }),
          scope: fc.string({ minLength: 1, maxLength: 100 })
        }),
        (email, additionalClaims) => {
          // Create JWT payload with email and additional claims
          const payload = {
            email: email,
            ...additionalClaims
          };

          const mockToken = createMockJWT(payload);
          
          // Use existing spy instead of creating new one
          sessionStorageSpy.and.returnValue(JSON.stringify({
            id_token: mockToken,
            access_token: 'mock_access_token'
          }));

          const extractedEmail = service.getAnalystEmail();
          
          // Should extract email regardless of other claims
          expect(extractedEmail).toBe(email);
          
          return true;
        }
      ), { numRuns: 100 });
    });
  });

  /**
   * Helper function to create a mock JWT token
   */
  function createMockJWT(payload: any): string {
    const header = { alg: 'HS256', typ: 'JWT' };
    const encodedHeader = btoa(JSON.stringify(header));
    const encodedPayload = btoa(JSON.stringify(payload));
    const signature = 'mock_signature';
    
    return `${encodedHeader}.${encodedPayload}.${signature}`;
  }
});

/**
 * Unit Tests for SessionTrackingService API Methods and Error Handling
 * Validates: Requirements 1.4, 1.5
 */
describe('SessionTrackingService - API Methods and Error Handling', () => {
  let service: SessionTrackingService;
  let httpMock: HttpTestingController;
  let sessionStorageSpy: jasmine.Spy;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [SessionTrackingService]
    });

    service = TestBed.inject(SessionTrackingService);
    httpMock = TestBed.inject(HttpTestingController);
    sessionStorageSpy = spyOn(sessionStorage, 'getItem');
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorageSpy.calls.reset();
  });

  describe('startSession', () => {
    it('should send correct session start request', () => {
      const findingId = 'test-finding-123';
      const mockEmail = 'analyst@company.com';
      
      // Mock JWT token with email
      const payload = { email: mockEmail, exp: Math.floor(Date.now() / 1000) + 3600 };
      const mockToken = createMockJWT(payload);
      
      sessionStorageSpy.and.returnValue(JSON.stringify({
        id_token: mockToken,
        access_token: 'mock_access_token'
      }));

      // Call startSession
      service.startSession(findingId).subscribe();

      // Verify HTTP request
      const req = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/start`);
      expect(req.request.method).toBe('POST');
      
      const requestBody = req.request.body;
      expect(requestBody.findingId).toBe(findingId);
      expect(requestBody.analystEmail).toBe(mockEmail);
      expect(requestBody.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

      req.flush({});
    });

    it('should handle HTTP errors gracefully', () => {
      const findingId = 'test-finding-123';
      const mockEmail = 'analyst@company.com';
      
      // Mock JWT token
      const payload = { email: mockEmail, exp: Math.floor(Date.now() / 1000) + 3600 };
      const mockToken = createMockJWT(payload);
      
      sessionStorageSpy.and.returnValue(JSON.stringify({
        id_token: mockToken,
        access_token: 'mock_access_token'
      }));

      // Call startSession and expect error
      service.startSession(findingId).subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.status).toBe(500);
        }
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/start`);
      req.flush('Server Error', { status: 500, statusText: 'Internal Server Error' });
    });

    it('should propagate JWT parsing errors', () => {
      const findingId = 'test-finding-123';
      
      // Mock invalid token
      sessionStorageSpy.and.returnValue(JSON.stringify({
        id_token: 'invalid.token',
        access_token: 'mock_access_token'
      }));

      expect(() => service.startSession(findingId)).toThrowError('Failed to parse JWT payload');
    });
  });

  describe('endSession', () => {
    it('should send correct session end request for RESOLVED status', () => {
      const findingId = 'test-finding-123';
      const status = 'RESOLVED' as const;
      const mockEmail = 'analyst@company.com';
      
      // Mock JWT token
      const payload = { email: mockEmail, exp: Math.floor(Date.now() / 1000) + 3600 };
      const mockToken = createMockJWT(payload);
      
      sessionStorageSpy.and.returnValue(JSON.stringify({
        id_token: mockToken,
        access_token: 'mock_access_token'
      }));

      // Call endSession
      service.endSession(findingId, status).subscribe();

      // Verify HTTP request
      const req = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/end`);
      expect(req.request.method).toBe('POST');
      
      const requestBody = req.request.body;
      expect(requestBody.findingId).toBe(findingId);
      expect(requestBody.status).toBe(status);
      expect(requestBody.resolverEmail).toBe(mockEmail);
      expect(requestBody.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

      req.flush({});
    });

    it('should send correct session end request for SUPPRESSED status', () => {
      const findingId = 'test-finding-456';
      const status = 'SUPPRESSED' as const;
      const mockEmail = 'analyst2@company.com';
      
      // Mock JWT token
      const payload = { preferred_username: mockEmail, exp: Math.floor(Date.now() / 1000) + 3600 };
      const mockToken = createMockJWT(payload);
      
      sessionStorageSpy.and.returnValue(JSON.stringify({
        id_token: mockToken,
        access_token: 'mock_access_token'
      }));

      // Call endSession
      service.endSession(findingId, status).subscribe();

      // Verify HTTP request
      const req = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/end`);
      expect(req.request.method).toBe('POST');
      
      const requestBody = req.request.body;
      expect(requestBody.findingId).toBe(findingId);
      expect(requestBody.status).toBe(status);
      expect(requestBody.resolverEmail).toBe(mockEmail);

      req.flush({});
    });

    it('should handle HTTP errors gracefully', () => {
      const findingId = 'test-finding-123';
      const status = 'RESOLVED' as const;
      const mockEmail = 'analyst@company.com';
      
      // Mock JWT token
      const payload = { email: mockEmail, exp: Math.floor(Date.now() / 1000) + 3600 };
      const mockToken = createMockJWT(payload);
      
      sessionStorageSpy.and.returnValue(JSON.stringify({
        id_token: mockToken,
        access_token: 'mock_access_token'
      }));

      // Call endSession and expect error
      service.endSession(findingId, status).subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/end`);
      req.flush('Not Found', { status: 404, statusText: 'Not Found' });
    });
  });

  describe('getCurrentTimestamp', () => {
    it('should return ISO timestamp format', () => {
      const timestamp = service.getCurrentTimestamp();
      
      // Should match ISO 8601 format
      expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      
      // Should be a valid date
      const date = new Date(timestamp);
      expect(date.getTime()).not.toBeNaN();
      
      // Should be recent (within last few seconds)
      const now = new Date();
      const diff = Math.abs(now.getTime() - date.getTime());
      expect(diff).toBeLessThan(5000); // Within 5 seconds
    });

    it('should return different timestamps when called multiple times', () => {
      const timestamp1 = service.getCurrentTimestamp();
      
      // Small delay to ensure different timestamps
      const start = Date.now();
      while (Date.now() - start < 2) {
        // Busy wait for 2ms
      }
      
      const timestamp2 = service.getCurrentTimestamp();
      
      expect(timestamp1).not.toBe(timestamp2);
    });
  });

  describe('getAnalystEmail error scenarios', () => {
    it('should throw error when session storage throws exception', () => {
      sessionStorageSpy.and.throwError('Storage access denied');

      expect(() => service.getAnalystEmail()).toThrowError('Storage access denied');
    });

    it('should throw error when stored data is not valid JSON', () => {
      sessionStorageSpy.and.returnValue('invalid-json{');

      expect(() => service.getAnalystEmail()).toThrowError();
    });

    it('should handle empty JWT payload gracefully', () => {
      // Create JWT with empty payload
      const mockToken = createMockJWT({});
      
      sessionStorageSpy.and.returnValue(JSON.stringify({
        id_token: mockToken,
        access_token: 'mock_access_token'
      }));

      expect(() => service.getAnalystEmail()).toThrowError('No email found in JWT token');
    });
  });

  /**
   * Helper function to create a mock JWT token
   */
  function createMockJWT(payload: any): string {
    const header = { alg: 'HS256', typ: 'JWT' };
    const encodedHeader = btoa(JSON.stringify(header));
    const encodedPayload = btoa(JSON.stringify(payload));
    const signature = 'mock_signature';
    
    return `${encodedHeader}.${encodedPayload}.${signature}`;
  }
});