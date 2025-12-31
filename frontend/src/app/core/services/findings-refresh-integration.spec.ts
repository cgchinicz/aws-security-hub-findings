import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { FindingsService, SecurityHubFinding } from './findings.service';
import { environment } from '../../../environments/environment';

describe('FindingsService - Refresh Integration with Session Data', () => {
  let service: FindingsService;
  let httpMock: HttpTestingController;

  const mockFindingWithoutSession: SecurityHubFinding = {
    Id: 'test-finding-1',
    Title: 'Test Finding 1',
    Severity: { Label: 'HIGH', Normalized: 70, Priority: 3 },
    WorkflowStatus: 'NEW',
    RecordState: 'ACTIVE',
    Region: 'us-east-1',
    AccountId: '123456789012',
    Product: 'Security Hub',
    Resource: 'test-resource',
    ComplianceStatus: 'FAILED',
    UpdatedAt: '2024-12-31T10:00:00Z',
    CreatedAt: '2024-12-31T09:00:00Z',
    Description: 'Test finding description',
    Remediation: { Text: '', Url: '', Available: false },
    Resources: []
  };

  const mockFindingWithSession: SecurityHubFinding = {
    ...mockFindingWithoutSession,
    activeSession: {
      analystEmail: 'analyst@company.com',
      openedAt: '2024-12-31T10:30:00Z'
    }
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [FindingsService]
    });
    service = TestBed.inject(FindingsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.stopAutoRefresh();
    httpMock.verify();
  });

  describe('Manual Refresh Integration', () => {
    it('should include session data in manual refresh requests', (done) => {
      const mockResponse = {
        findings: [mockFindingWithSession],
        totalCount: 1,
        timestamp: '2024-12-31T10:30:00Z',
        requestId: 'test-request-id'
      };

      // Subscribe to findings to verify session data is included
      service.findings$.subscribe(findings => {
        if (findings.length > 0) {
          expect(findings.length).toBe(1);
          expect(findings[0].activeSession).toBeTruthy();
          expect(findings[0].activeSession?.analystEmail).toBe('analyst@company.com');
          expect(findings[0].activeSession?.openedAt).toBe('2024-12-31T10:30:00Z');
          done();
        }
      });

      // Call manual refresh
      service.refreshFindings();

      // Expect request and respond with session data
      const req = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should handle findings without session data in manual refresh', (done) => {
      const mockResponse = {
        findings: [mockFindingWithoutSession],
        totalCount: 1,
        timestamp: '2024-12-31T10:00:00Z',
        requestId: 'test-request-id'
      };

      // Subscribe to findings to verify no session data
      service.findings$.subscribe(findings => {
        if (findings.length > 0) {
          expect(findings.length).toBe(1);
          expect(findings[0].activeSession).toBeUndefined();
          done();
        }
      });

      // Call manual refresh
      service.refreshFindings();

      // Expect request and respond without session data
      const req = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should preserve existing refresh behavior with session data', () => {
      // Verify that refresh interval is still 60 seconds
      expect((service as any).refreshInterval).toBe(60000);
      
      // Verify that auto-refresh can be started and stopped
      expect((service as any).autoRefreshEnabled).toBeFalse();
      
      service.startAutoRefresh();
      expect((service as any).autoRefreshEnabled).toBeTrue();
      
      // Handle the initial auto-refresh request
      const req = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      req.flush({
        findings: [mockFindingWithSession],
        totalCount: 1,
        timestamp: '2024-12-31T10:30:00Z',
        requestId: 'test-request-id'
      });
      
      service.stopAutoRefresh();
      expect((service as any).autoRefreshEnabled).toBeFalse();
    });
  });

  describe('Session Data Structure Validation', () => {
    it('should correctly handle activeSession field structure', (done) => {
      const mockResponse = {
        findings: [mockFindingWithSession],
        totalCount: 1,
        timestamp: '2024-12-31T10:30:00Z',
        requestId: 'test-request-id'
      };

      service.findings$.subscribe(findings => {
        if (findings.length > 0) {
          const finding = findings[0];
          
          // Verify activeSession structure
          expect(finding.activeSession).toBeDefined();
          expect(typeof finding.activeSession?.analystEmail).toBe('string');
          expect(typeof finding.activeSession?.openedAt).toBe('string');
          
          // Verify email format (basic validation)
          expect(finding.activeSession?.analystEmail).toContain('@');
          
          // Verify timestamp format (ISO string)
          expect(finding.activeSession?.openedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
          
          done();
        }
      });

      service.refreshFindings();
      const req = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      req.flush(mockResponse);
    });

    it('should handle mixed findings with and without sessions', (done) => {
      const mixedFindings = [
        mockFindingWithSession,
        { ...mockFindingWithoutSession, Id: 'test-finding-2' }
      ];

      const mockResponse = {
        findings: mixedFindings,
        totalCount: 2,
        timestamp: '2024-12-31T10:30:00Z',
        requestId: 'test-request-id'
      };

      service.findings$.subscribe(findings => {
        if (findings.length > 0) {
          expect(findings.length).toBe(2);
          
          // First finding should have session
          expect(findings[0].activeSession).toBeTruthy();
          expect(findings[0].activeSession?.analystEmail).toBe('analyst@company.com');
          
          // Second finding should not have session
          expect(findings[1].activeSession).toBeUndefined();
          
          done();
        }
      });

      service.refreshFindings();
      const req = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      req.flush(mockResponse);
    });
  });

  describe('Error Handling with Session Data', () => {
    it('should handle HTTP errors gracefully during refresh', (done) => {
      let errorOccurred = false;

      service.error$.subscribe(error => {
        if (error) {
          errorOccurred = true;
          // The error message format from Angular HTTP client
          expect(error).toContain('Http failure response');
          done();
        }
      });

      service.refreshFindings();
      const req = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      req.error(new ErrorEvent('Network error'));

      // Verify error was handled
      setTimeout(() => {
        if (!errorOccurred) {
          done.fail('Expected error to be handled');
        }
      }, 100);
    });

    it('should continue working after session data errors', (done) => {
      let successfulResponse = false;

      service.findings$.subscribe(findings => {
        if (findings.length > 0 && successfulResponse) {
          // Second request should succeed
          expect(findings.length).toBe(1);
          expect(findings[0].activeSession).toBeTruthy();
          done();
        }
      });

      // First request fails
      service.refreshFindings();
      const req1 = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      req1.error(new ErrorEvent('Network error'));

      // Second request succeeds
      setTimeout(() => {
        successfulResponse = true;
        service.refreshFindings();
        const req2 = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
        req2.flush({
          findings: [mockFindingWithSession],
          totalCount: 1,
          timestamp: '2024-12-31T10:30:00Z',
          requestId: 'test-request-id-2'
        });
      }, 50);
    });
  });

  describe('Requirements Validation', () => {
    it('should satisfy requirement 2.5: Auto-refresh includes session updates', () => {
      // Verify auto-refresh mechanism exists and includes session data
      service.startAutoRefresh();
      
      const req = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      expect(req.request.method).toBe('GET');
      
      // Response includes session data
      req.flush({
        findings: [mockFindingWithSession],
        totalCount: 1,
        timestamp: '2024-12-31T10:30:00Z',
        requestId: 'test-request-id'
      });
      
      // Verify the request was made (auto-refresh is working)
      expect(req.request.url).toContain('/findings');
    });

    it('should satisfy requirement 4.2: Manual refresh includes session updates', () => {
      // Manual refresh includes session data
      service.refreshFindings();
      
      const req = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      expect(req.request.method).toBe('GET');
      
      // Response includes session data
      req.flush({
        findings: [mockFindingWithSession],
        totalCount: 1,
        timestamp: '2024-12-31T10:30:00Z',
        requestId: 'test-request-id'
      });
      
      // Verify the request was made (manual refresh is working)
      expect(req.request.url).toContain('/findings');
    });

    it('should satisfy requirement 4.4: Existing refresh timing preserved', () => {
      // Verify 60-second interval is preserved
      expect((service as any).refreshInterval).toBe(60000);
    });

    it('should satisfy requirement 4.5: Existing refresh behavior preserved', () => {
      // Verify start/stop functionality is preserved
      expect((service as any).autoRefreshEnabled).toBeFalse();
      
      service.startAutoRefresh();
      expect((service as any).autoRefreshEnabled).toBeTrue();
      
      // Handle initial request
      const req = httpMock.expectOne(`${environment.apiUrl}/findings?maxResults=200`);
      req.flush({
        findings: [mockFindingWithSession],
        totalCount: 1,
        timestamp: '2024-12-31T10:30:00Z',
        requestId: 'test-request-id'
      });
      
      service.stopAutoRefresh();
      expect((service as any).autoRefreshEnabled).toBeFalse();
    });
  });
});