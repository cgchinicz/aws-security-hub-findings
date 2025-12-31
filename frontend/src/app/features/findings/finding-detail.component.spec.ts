import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of, throwError, Subject } from 'rxjs';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { FindingDetailComponent } from './finding-detail.component';
import { FindingsService, SecurityHubFinding } from '../../core/services/findings.service';
import { SessionTrackingService } from '../../core/services/session-tracking.service';

describe('FindingDetailComponent', () => {
  let component: FindingDetailComponent;
  let fixture: ComponentFixture<FindingDetailComponent>;
  let mockFindingsService: jasmine.SpyObj<FindingsService>;
  let mockSessionTrackingService: jasmine.SpyObj<SessionTrackingService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockSnackBar: jasmine.SpyObj<MatSnackBar>;
  let mockActivatedRoute: any;

  const mockFinding: SecurityHubFinding = {
    Id: 'test-finding-id',
    Title: 'Test Finding',
    Description: 'Test Description',
    Severity: { Label: 'HIGH', Normalized: 70, Priority: 70 },
    WorkflowStatus: 'NEW',
    RecordState: 'ACTIVE',
    AccountId: '123456789012',
    Region: 'us-east-1',
    CreatedAt: '2024-01-01T00:00:00Z',
    UpdatedAt: '2024-01-01T00:00:00Z',
    Product: 'Security Hub',
    Resource: 'arn:aws:s3:::test-bucket',
    ComplianceStatus: 'FAILED',
    Remediation: {
      Text: 'Test remediation text',
      Url: 'https://example.com/remediation',
      Available: true
    },
    ProductArn: 'arn:aws:securityhub:us-east-1::product/aws/securityhub',
    GeneratorId: 'security-control/S3.1',
    SchemaVersion: '2018-10-08',
    Types: ['Sensitive Data Identifications'],
    Resources: [],
    Compliance: { Status: 'FAILED' },
    ProductFields: {},
    FindingProviderFields: {}
  };

  beforeEach(async () => {
    const findingsServiceSpy = jasmine.createSpyObj('FindingsService', ['getFindingById', 'updateWorkflowStatus']);
    const sessionTrackingServiceSpy = jasmine.createSpyObj('SessionTrackingService', ['startSession', 'endSession']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: jasmine.createSpy('get').and.returnValue('test-finding-id')
        }
      }
    };

    await TestBed.configureTestingModule({
      imports: [FindingDetailComponent, NoopAnimationsModule],
      providers: [
        { provide: FindingsService, useValue: findingsServiceSpy },
        { provide: SessionTrackingService, useValue: sessionTrackingServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: ActivatedRoute, useValue: mockActivatedRoute }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FindingDetailComponent);
    component = fixture.componentInstance;
    mockFindingsService = TestBed.inject(FindingsService) as jasmine.SpyObj<FindingsService>;
    mockSessionTrackingService = TestBed.inject(SessionTrackingService) as jasmine.SpyObj<SessionTrackingService>;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    mockSnackBar = TestBed.inject(MatSnackBar) as jasmine.SpyObj<MatSnackBar>;
  });

  beforeEach(() => {
    // Setup default return values - ensure observables complete
    mockFindingsService.getFindingById.and.returnValue(of(mockFinding));
    mockSessionTrackingService.startSession.and.returnValue(of(undefined));
    mockSessionTrackingService.endSession.and.returnValue(of(undefined));
    mockFindingsService.updateWorkflowStatus.and.returnValue(of({ success: true }));
    
    // Initialize component properly but don't call ngOnInit automatically
    // fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Session Tracking', () => {
    it('should start session tracking when component initializes for HIGH severity finding', () => {
      // Act
      component.ngOnInit();

      // Assert
      expect(mockSessionTrackingService.startSession).toHaveBeenCalledWith('test-finding-id');
    });

    it('should start session tracking for CRITICAL severity finding', () => {
      // Arrange
      const criticalFinding = { ...mockFinding, Severity: { Label: 'CRITICAL' as const, Normalized: 100, Priority: 100 } };
      mockFindingsService.getFindingById.and.returnValue(of(criticalFinding));

      // Act
      component.ngOnInit();

      // Assert
      expect(mockSessionTrackingService.startSession).toHaveBeenCalledWith('test-finding-id');
    });

    it('should NOT start session tracking for MEDIUM severity finding', () => {
      // Arrange
      const mediumFinding = { ...mockFinding, Severity: { Label: 'MEDIUM' as const, Normalized: 50, Priority: 50 } };
      mockFindingsService.getFindingById.and.returnValue(of(mediumFinding));

      // Act
      component.ngOnInit();

      // Assert
      expect(mockSessionTrackingService.startSession).not.toHaveBeenCalled();
    });

    it('should NOT start session tracking for LOW severity finding', () => {
      // Arrange
      const lowFinding = { ...mockFinding, Severity: { Label: 'LOW' as const, Normalized: 30, Priority: 30 } };
      mockFindingsService.getFindingById.and.returnValue(of(lowFinding));

      // Act
      component.ngOnInit();

      // Assert
      expect(mockSessionTrackingService.startSession).not.toHaveBeenCalled();
    });

    it('should handle session start errors gracefully', () => {
      // Arrange
      mockSessionTrackingService.startSession.and.returnValue(throwError(() => new Error('Session start failed')));
      spyOn(console, 'error');

      // Act
      component.ngOnInit();

      // Assert
      expect(mockSessionTrackingService.startSession).toHaveBeenCalledWith('test-finding-id');
      expect(console.error).toHaveBeenCalledWith('Failed to start session tracking:', jasmine.any(Error));
    });

    it('should continue loading finding data even if session start fails', () => {
      // Arrange
      mockSessionTrackingService.startSession.and.returnValue(throwError(() => new Error('Session start failed')));
      spyOn(console, 'error');

      // Act
      component.ngOnInit();

      // Assert
      expect(mockFindingsService.getFindingById).toHaveBeenCalledWith('test-finding-id');
      expect(mockSessionTrackingService.startSession).toHaveBeenCalledWith('test-finding-id');
    });

    it('should end session tracking when status changes to RESOLVED for HIGH severity finding', () => {
      // Arrange
      component.ngOnInit(); // Initialize component first

      // Act
      component.updateWorkflowStatus('test-finding-id', 'RESOLVED');

      // Assert
      expect(mockSessionTrackingService.endSession).toHaveBeenCalledWith('test-finding-id', 'RESOLVED');
    });

    it('should end session tracking when status changes to SUPPRESSED for CRITICAL severity finding', () => {
      // Arrange
      const criticalFinding = { ...mockFinding, Severity: { Label: 'CRITICAL' as const, Normalized: 100, Priority: 100 } };
      mockFindingsService.getFindingById.and.returnValue(of(criticalFinding));
      component.ngOnInit(); // Initialize component first

      // Act
      component.updateWorkflowStatus('test-finding-id', 'SUPPRESSED');

      // Assert
      expect(mockSessionTrackingService.endSession).toHaveBeenCalledWith('test-finding-id', 'SUPPRESSED');
    });

    it('should NOT end session tracking when status changes to RESOLVED for MEDIUM severity finding', () => {
      // Arrange
      const mediumFinding = { ...mockFinding, Severity: { Label: 'MEDIUM' as const, Normalized: 50, Priority: 50 } };
      mockFindingsService.getFindingById.and.returnValue(of(mediumFinding));
      component.ngOnInit(); // Initialize component first

      // Act
      component.updateWorkflowStatus('test-finding-id', 'RESOLVED');

      // Assert
      expect(mockSessionTrackingService.endSession).not.toHaveBeenCalled();
    });

    it('should NOT end session tracking when status changes to SUPPRESSED for LOW severity finding', () => {
      // Arrange
      const lowFinding = { ...mockFinding, Severity: { Label: 'LOW' as const, Normalized: 30, Priority: 30 } };
      mockFindingsService.getFindingById.and.returnValue(of(lowFinding));
      component.ngOnInit(); // Initialize component first

      // Act
      component.updateWorkflowStatus('test-finding-id', 'SUPPRESSED');

      // Assert
      expect(mockSessionTrackingService.endSession).not.toHaveBeenCalled();
    });

    it('should not end session tracking when status changes to NEW', () => {
      // Arrange
      component.ngOnInit();

      // Act
      component.updateWorkflowStatus('test-finding-id', 'NEW');

      // Assert
      expect(mockSessionTrackingService.endSession).not.toHaveBeenCalled();
    });

    it('should not end session tracking when status changes to NOTIFIED', () => {
      // Arrange
      component.ngOnInit();

      // Act
      component.updateWorkflowStatus('test-finding-id', 'NOTIFIED');

      // Assert
      expect(mockSessionTrackingService.endSession).not.toHaveBeenCalled();
    });

    it('should handle session end errors gracefully', () => {
      // Arrange
      mockSessionTrackingService.endSession.and.returnValue(throwError(() => new Error('Session end failed')));
      spyOn(console, 'error');
      component.ngOnInit(); // Initialize component first

      // Act
      component.updateWorkflowStatus('test-finding-id', 'RESOLVED');

      // Assert
      expect(mockSessionTrackingService.endSession).toHaveBeenCalledWith('test-finding-id', 'RESOLVED');
      expect(console.error).toHaveBeenCalledWith('Failed to end session tracking:', jasmine.any(Error));
    });

    it('should continue workflow status update even if session end fails', () => {
      // Arrange
      mockSessionTrackingService.endSession.and.returnValue(throwError(() => new Error('Session end failed')));
      spyOn(console, 'error');
      component.ngOnInit();
      
      // Spy on the actual snackBar instance
      const actualSnackBar = component['snackBar'];
      spyOn(actualSnackBar, 'open');

      // Act
      component.updateWorkflowStatus('test-finding-id', 'RESOLVED');

      // Assert - workflow update should still succeed
      expect(mockFindingsService.updateWorkflowStatus).toHaveBeenCalledWith('test-finding-id', 'RESOLVED');
      expect(actualSnackBar.open).toHaveBeenCalledWith(
        'Workflow status updated to RESOLVED',
        'Close',
        { duration: 3000, panelClass: ['success-snackbar'] }
      );
    });

    it('should only call session tracking for valid finding IDs', () => {
      // Arrange - mock route with null finding ID
      mockActivatedRoute.snapshot.paramMap.get.and.returnValue(null);

      // Act
      component.ngOnInit();

      // Assert - session tracking should not be called
      expect(mockSessionTrackingService.startSession).not.toHaveBeenCalled();
    });

    it('should call session tracking with correct finding ID from route', () => {
      // Arrange
      const testFindingId = 'custom-finding-123';
      mockActivatedRoute.snapshot.paramMap.get.and.returnValue(testFindingId);

      // Act
      component.ngOnInit();

      // Assert
      expect(mockSessionTrackingService.startSession).toHaveBeenCalledWith(testFindingId);
    });
  });

  describe('Existing Functionality', () => {
    it('should load finding data on initialization', () => {
      // Act
      component.ngOnInit();

      // Assert
      expect(mockFindingsService.getFindingById).toHaveBeenCalledWith('test-finding-id');
      component.finding$.subscribe(finding => {
        expect(finding).toEqual(mockFinding);
      });
    });

    it('should navigate back to findings list', () => {
      // Act
      component.goBack();

      // Assert
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/findings']);
    });

    it('should update workflow status successfully', () => {
      // Arrange
      const ngOnInitSpy = spyOn(component, 'ngOnInit').and.stub();
      
      // Spy on the actual snackBar instance the component is using
      const actualSnackBar = component['snackBar'];
      spyOn(actualSnackBar, 'open');
      
      // Act
      component.updateWorkflowStatus('test-finding-id', 'NEW');

      // Assert - verify the service was called
      expect(mockFindingsService.updateWorkflowStatus).toHaveBeenCalledWith('test-finding-id', 'NEW');
      
      // Check the actual snackBar was called
      expect(actualSnackBar.open).toHaveBeenCalledWith(
        'Workflow status updated to NEW',
        'Close',
        { duration: 3000, panelClass: ['success-snackbar'] }
      );
    });

    it('should handle workflow status update errors', () => {
      // Arrange
      mockFindingsService.updateWorkflowStatus.and.returnValue(of({ success: false, error: 'Update failed' }));
      const ngOnInitSpy = spyOn(component, 'ngOnInit').and.stub();
      
      // Spy on the actual snackBar instance the component is using
      const actualSnackBar = component['snackBar'];
      spyOn(actualSnackBar, 'open');

      // Act
      component.updateWorkflowStatus('test-finding-id', 'NEW');

      // Assert - verify the service was called
      expect(mockFindingsService.updateWorkflowStatus).toHaveBeenCalledWith('test-finding-id', 'NEW');
      
      // Check the actual snackBar was called
      expect(actualSnackBar.open).toHaveBeenCalledWith(
        'Update failed',
        'Close',
        { duration: 5000, panelClass: ['error-snackbar'] }
      );
    });

    it('should open source URL in new window', () => {
      // Arrange
      spyOn(window, 'open');

      // Act
      component.openSourceUrl('https://example.com');

      // Assert
      expect(window.open).toHaveBeenCalledWith('https://example.com', '_blank');
    });

    it('should open remediation URL in new window', () => {
      // Arrange
      spyOn(window, 'open');

      // Act
      component.openRemediationUrl('https://remediation.example.com');

      // Assert
      expect(window.open).toHaveBeenCalledWith('https://remediation.example.com', '_blank');
    });

    it('should return object keys correctly', () => {
      // Arrange
      const testObj = { key1: 'value1', key2: 'value2' };

      // Act
      const keys = component.objectKeys(testObj);

      // Assert
      expect(keys).toEqual(['key1', 'key2']);
    });

    it('should return empty array for null object', () => {
      // Act
      const keys = component.objectKeys(null);

      // Assert
      expect(keys).toEqual([]);
    });

    it('should check if object has content', () => {
      // Test with object that has content
      expect(component.hasContent({ key: 'value' })).toBe(true);
      
      // Test with empty object
      expect(component.hasContent({})).toBe(false);
      
      // Test with null
      expect(component.hasContent(null)).toBe(false);
      
      // Test with string
      expect(component.hasContent('test')).toBe(true);
    });
  });
});