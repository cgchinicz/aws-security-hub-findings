import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { SessionTrackingService, SessionStatusResponse } from './session-tracking.service';
import { environment } from '../../../environments/environment';

describe('SessionTrackingService', () => {
  let service: SessionTrackingService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [SessionTrackingService]
    });
    service = TestBed.inject(SessionTrackingService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('checkSessionStatus', () => {
    it('should check session status for a finding', () => {
      const findingId = 'test-finding-123';
      const mockResponse: SessionStatusResponse = {
        hasActiveSession: true,
        sessionExists: true,
        openerEmail: 'claudio@chinicz.com',
        openTimestamp: '2026-01-02T12:00:00.000Z',
        findingId: findingId
      };

      service.checkSessionStatus(findingId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.hasActiveSession).toBe(true);
        expect(response.openerEmail).toBe('claudio@chinicz.com');
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/status`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should handle no active session', () => {
      const findingId = 'test-finding-456';
      const mockResponse: SessionStatusResponse = {
        hasActiveSession: false,
        sessionExists: false,
        findingId: findingId
      };

      service.checkSessionStatus(findingId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.hasActiveSession).toBe(false);
        expect(response.sessionExists).toBe(false);
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/status`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should handle resolved session', () => {
      const findingId = 'test-finding-789';
      const mockResponse: SessionStatusResponse = {
        hasActiveSession: false,
        sessionExists: true,
        openerEmail: 'claudio@chinicz.com',
        openTimestamp: '2026-01-02T12:00:00.000Z',
        resolverEmail: 'user1@chinicz.com',
        resolutionTimestamp: '2026-01-02T13:00:00.000Z',
        findingId: findingId
      };

      service.checkSessionStatus(findingId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.hasActiveSession).toBe(false);
        expect(response.sessionExists).toBe(true);
        expect(response.resolverEmail).toBe('user1@chinicz.com');
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/status`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('startSession with session check', () => {
    beforeEach(() => {
      // Mock JWT token
      spyOn(service, 'getAnalystEmail').and.returnValue('test@example.com');
      spyOn(service, 'getCurrentTimestamp').and.returnValue('2026-01-02T12:00:00.000Z');
    });

    it('should skip session creation if active session exists', () => {
      const findingId = 'test-finding-123';
      const statusResponse: SessionStatusResponse = {
        hasActiveSession: true,
        sessionExists: true,
        openerEmail: 'claudio@chinicz.com',
        openTimestamp: '2026-01-02T11:00:00.000Z',
        findingId: findingId
      };

      service.startSession(findingId).subscribe(result => {
        expect(result).toBeUndefined();
      });

      // Expect session status check
      const statusReq = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/status`);
      expect(statusReq.request.method).toBe('GET');
      statusReq.flush(statusResponse);

      // Should NOT make a session start request
      httpMock.expectNone(`${environment.apiUrl}/findings/${findingId}/session/start`);
    });

    it('should create session if no active session exists', () => {
      const findingId = 'test-finding-456';
      const statusResponse: SessionStatusResponse = {
        hasActiveSession: false,
        sessionExists: false,
        findingId: findingId
      };

      service.startSession(findingId).subscribe();

      // Expect session status check
      const statusReq = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/status`);
      expect(statusReq.request.method).toBe('GET');
      statusReq.flush(statusResponse);

      // Should make a session start request
      const startReq = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/start`);
      expect(startReq.request.method).toBe('POST');
      expect(startReq.request.body).toEqual({
        findingId: findingId,
        analystEmail: 'test@example.com',
        timestamp: '2026-01-02T12:00:00.000Z'
      });
      startReq.flush({});
    });

    it('should create session if resolved session exists', () => {
      const findingId = 'test-finding-789';
      const statusResponse: SessionStatusResponse = {
        hasActiveSession: false,
        sessionExists: true,
        openerEmail: 'claudio@chinicz.com',
        resolverEmail: 'user1@chinicz.com',
        findingId: findingId
      };

      service.startSession(findingId).subscribe();

      // Expect session status check
      const statusReq = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/status`);
      statusReq.flush(statusResponse);

      // Should make a session start request (new session for resolved finding)
      const startReq = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/start`);
      expect(startReq.request.method).toBe('POST');
      startReq.flush({});
    });

    it('should fallback to creating session if status check fails', () => {
      const findingId = 'test-finding-error';

      service.startSession(findingId).subscribe();

      // Expect session status check that fails
      const statusReq = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/status`);
      statusReq.flush('Server Error', { status: 500, statusText: 'Internal Server Error' });

      // Should still make a session start request as fallback
      const startReq = httpMock.expectOne(`${environment.apiUrl}/findings/${findingId}/session/start`);
      expect(startReq.request.method).toBe('POST');
      startReq.flush({});
    });
  });
});