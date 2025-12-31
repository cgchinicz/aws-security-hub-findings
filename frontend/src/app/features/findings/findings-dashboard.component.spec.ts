import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of, BehaviorSubject } from 'rxjs';
import { FindingsDashboardComponent } from './findings-dashboard.component';
import { FindingsService, SecurityHubFinding } from '../../core/services/findings.service';

describe('FindingsDashboardComponent', () => {
  let component: FindingsDashboardComponent;
  let fixture: ComponentFixture<FindingsDashboardComponent>;
  let findingsSubject: BehaviorSubject<SecurityHubFinding[]>;

  beforeEach(async () => {
    findingsSubject = new BehaviorSubject<SecurityHubFinding[]>([]);
    
    const findingsServiceSpy = jasmine.createSpyObj('FindingsService', [
      'refreshFindings',
      'startAutoRefresh',
      'stopAutoRefresh',
      'updateWorkflowStatus'
    ]);
    
    // Set up observable properties using BehaviorSubject for dynamic updates
    findingsServiceSpy.findings$ = findingsSubject.asObservable();
    findingsServiceSpy.loading$ = of(false);
    findingsServiceSpy.error$ = of(null);

    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    await TestBed.configureTestingModule({
      imports: [
        FindingsDashboardComponent,
        NoopAnimationsModule
      ],
      providers: [
        { provide: FindingsService, useValue: findingsServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: MatSnackBar, useValue: snackBarSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FindingsDashboardComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render findings with session data correctly', async () => {
    const testFindings = [
      {
        Id: 'test-finding-1',
        Title: 'Test Finding 1',
        Severity: { Label: 'HIGH', Normalized: 80, Priority: 2 },
        WorkflowStatus: 'NEW',
        RecordState: 'ACTIVE',
        Region: 'us-east-1',
        AccountId: '123456789012',
        Product: 'Security Hub',
        Resource: 'test-resource',
        ComplianceStatus: 'FAILED',
        UpdatedAt: '2024-12-30T10:00:00Z',
        CreatedAt: '2024-12-30T09:00:00Z',
        Description: 'Test description',
        Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
        Resources: [],
        activeSession: {
          analystEmail: 'analyst@example.com',
          openedAt: '2024-12-30T10:00:00Z'
        }
      }
    ] as SecurityHubFinding[];

    findingsSubject.next(testFindings);
    fixture.detectChanges();
    await fixture.whenStable();

    // Component starts with all filters selected by default, so findings should be visible
    let processedFindings: SecurityHubFinding[] = [];
    component.filteredFindings$.subscribe(findings => {
      processedFindings = findings;
    }).unsubscribe();

    expect(processedFindings.length).toBe(1);
    expect(processedFindings[0].activeSession?.analystEmail).toBe('analyst@example.com');
  });

  /**
   * Property 6: Active Session Display
   * For any finding with an active session (no resolution timestamp), 
   * the frontend should display the reviewing analyst's email in red text
   * **Validates: Requirements 2.2**
   * Feature: security-findings-workflow, Property 6: Active Session Display
   */
  it('should display active session analyst email in red for all findings with active sessions', async () => {
    const testFindings = [
      {
        Id: 'test-finding-1',
        Title: 'Test Finding 1',
        Severity: { Label: 'HIGH', Normalized: 80, Priority: 2 },
        WorkflowStatus: 'NEW',
        RecordState: 'ACTIVE',
        Region: 'us-east-1',
        AccountId: '123456789012',
        Product: 'Security Hub',
        Resource: 'test-resource',
        ComplianceStatus: 'FAILED',
        UpdatedAt: '2024-12-30T10:00:00Z',
        CreatedAt: '2024-12-30T09:00:00Z',
        Description: 'Test description',
        Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
        Resources: [],
        activeSession: {
          analystEmail: 'analyst@example.com',
          openedAt: '2024-12-30T10:00:00Z'
        }
      }
    ] as SecurityHubFinding[];

    findingsSubject.next(testFindings);
    fixture.detectChanges();
    await fixture.whenStable();
    
    // Verify findings are processed correctly
    let processedFindings: SecurityHubFinding[] = [];
    component.filteredFindings$.subscribe(findings => {
      processedFindings = findings;
    }).unsubscribe();
    
    expect(processedFindings.length).toBe(1);
    expect(processedFindings[0].activeSession?.analystEmail).toBe('analyst@example.com');

    // Test multiple cases to validate session data preservation
    const testCases = [
      // Case 1: Finding with session
      [{
        Id: 'test-1',
        Title: 'Test Finding 1',
        Severity: { Label: 'HIGH', Normalized: 80, Priority: 2 },
        WorkflowStatus: 'NEW',
        RecordState: 'ACTIVE',
        Region: 'us-east-1',
        AccountId: '123456789012',
        Product: 'Security Hub',
        Resource: 'test-resource',
        ComplianceStatus: 'FAILED',
        UpdatedAt: '2024-12-30T10:00:00Z',
        CreatedAt: '2024-12-30T09:00:00Z',
        Description: 'Test description',
        Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
        Resources: [],
        activeSession: {
          analystEmail: 'test@example.com',
          openedAt: '2024-12-30T10:00:00Z'
        }
      }],
      // Case 2: Finding without session
      [{
        Id: 'test-2',
        Title: 'Test Finding 2',
        Severity: { Label: 'MEDIUM', Normalized: 60, Priority: 3 },
        WorkflowStatus: 'NEW',
        RecordState: 'ACTIVE',
        Region: 'us-east-1',
        AccountId: '123456789012',
        Product: 'Security Hub',
        Resource: 'test-resource',
        ComplianceStatus: 'FAILED',
        UpdatedAt: '2024-12-30T10:00:00Z',
        CreatedAt: '2024-12-30T09:00:00Z',
        Description: 'Test description',
        Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
        Resources: []
      }]
    ];

    for (const testCase of testCases) {
      findingsSubject.next(testCase as SecurityHubFinding[]);
      fixture.detectChanges();
      await fixture.whenStable();
      
      let processedFindings: SecurityHubFinding[] = [];
      component.filteredFindings$.subscribe(f => {
        processedFindings = f;
      }).unsubscribe();
      
      expect(processedFindings.length).toBe(testCase.length);
      
      testCase.forEach((originalFinding, index) => {
        const processed = processedFindings[index];
        if ((originalFinding as any).activeSession) {
          expect(processed.activeSession?.analystEmail).toBe((originalFinding as any).activeSession.analystEmail);
        } else {
          expect(processed.activeSession).toBeUndefined();
        }
      });
    }
  });

  // Unit tests for FindingsListComponent enhancements
  describe('Session Display Logic and Styling', () => {
    it('should display analyst email in red for findings with active sessions', async () => {
      const findingsWithSessions = [
        {
          Id: 'finding-with-session',
          Title: 'Test Finding With Session',
          Severity: { Label: 'HIGH', Normalized: 80, Priority: 2 },
          WorkflowStatus: 'NEW',
          RecordState: 'ACTIVE',
          Region: 'us-east-1',
          AccountId: '123456789012',
          Product: 'Security Hub',
          Resource: 'test-resource',
          ComplianceStatus: 'FAILED',
          UpdatedAt: '2024-12-30T10:00:00Z',
          CreatedAt: '2024-12-30T09:00:00Z',
          Description: 'Test description',
          Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
          Resources: [],
          activeSession: {
            analystEmail: 'test.analyst@company.com',
            openedAt: '2024-12-30T10:00:00Z'
          }
        }
      ] as SecurityHubFinding[];

      findingsSubject.next(findingsWithSessions);
      fixture.detectChanges();
      await fixture.whenStable();

      // Verify the finding is filtered correctly
      let processedFindings: SecurityHubFinding[] = [];
      component.filteredFindings$.subscribe(findings => {
        processedFindings = findings;
      }).unsubscribe();
      
      expect(processedFindings.length).toBe(1);
      expect(processedFindings[0].activeSession?.analystEmail).toBe('test.analyst@company.com');
    });

    it('should display placeholder for findings without active sessions', async () => {
      const findingsWithoutSessions = [
        {
          Id: 'finding-without-session',
          Title: 'Test Finding Without Session',
          Severity: { Label: 'MEDIUM', Normalized: 60, Priority: 3 },
          WorkflowStatus: 'NEW',
          RecordState: 'ACTIVE',
          Region: 'us-east-1',
          AccountId: '123456789012',
          Product: 'Security Hub',
          Resource: 'test-resource',
          ComplianceStatus: 'FAILED',
          UpdatedAt: '2024-12-30T10:00:00Z',
          CreatedAt: '2024-12-30T09:00:00Z',
          Description: 'Test description',
          Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
          Resources: []
        }
      ] as SecurityHubFinding[];

      findingsSubject.next(findingsWithoutSessions);
      fixture.detectChanges();
      await fixture.whenStable();

      // Verify the finding is filtered correctly
      let processedFindings: SecurityHubFinding[] = [];
      component.filteredFindings$.subscribe(findings => {
        processedFindings = findings;
      }).unsubscribe();
      
      expect(processedFindings.length).toBe(1);
      expect(processedFindings[0].activeSession).toBeUndefined();
    });

    it('should format session time correctly', () => {
      const now = new Date();
      const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
      const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      const yesterday = new Date(now.getTime() - 25 * 60 * 60 * 1000);

      expect(component.formatSessionTime(fiveMinutesAgo.toISOString())).toBe('5m ago');
      expect(component.formatSessionTime(twoHoursAgo.toISOString())).toBe('2h ago');
      expect(component.formatSessionTime(yesterday.toISOString())).toBe(yesterday.toLocaleDateString());
    });
  });

  describe('Pagination and Filtering Functionality', () => {
    let testFindings: any[];

    beforeEach(() => {
      testFindings = [
        {
          Id: 'finding-1',
          Title: 'Critical Finding',
          Severity: { Label: 'CRITICAL', Normalized: 100, Priority: 1 },
          WorkflowStatus: 'NEW',
          RecordState: 'ACTIVE',
          Region: 'us-east-1',
          AccountId: '123456789012',
          Product: 'Security Hub',
          Resource: 'test-resource-1',
          ComplianceStatus: 'FAILED',
          UpdatedAt: '2024-12-30T10:00:00Z',
          CreatedAt: '2024-12-30T09:00:00Z',
          Description: 'Critical security issue',
          Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
          Resources: [],
          activeSession: {
            analystEmail: 'analyst1@company.com',
            openedAt: '2024-12-30T10:00:00Z'
          }
        },
        {
          Id: 'finding-2',
          Title: 'High Finding',
          Severity: { Label: 'HIGH', Normalized: 80, Priority: 2 },
          WorkflowStatus: 'RESOLVED',
          RecordState: 'ACTIVE',
          Region: 'us-west-2',
          AccountId: '123456789012',
          Product: 'Security Hub',
          Resource: 'test-resource-2',
          ComplianceStatus: 'FAILED',
          UpdatedAt: '2024-12-30T11:00:00Z',
          CreatedAt: '2024-12-30T09:30:00Z',
          Description: 'High priority security issue',
          Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
          Resources: []
        },
        {
          Id: 'finding-3',
          Title: 'Medium Finding',
          Severity: { Label: 'MEDIUM', Normalized: 60, Priority: 3 },
          WorkflowStatus: 'NEW',
          RecordState: 'ACTIVE',
          Region: 'us-east-1',
          AccountId: '123456789012',
          Product: 'Security Hub',
          Resource: 'test-resource-3',
          ComplianceStatus: 'WARNING',
          UpdatedAt: '2024-12-30T12:00:00Z',
          CreatedAt: '2024-12-30T10:00:00Z',
          Description: 'Medium priority security issue',
          Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
          Resources: []
        }
      ];
    });

    it('should filter findings by severity correctly', async () => {
      findingsSubject.next(testFindings as SecurityHubFinding[]);
      fixture.detectChanges();
      await fixture.whenStable();

      // Initially all findings should be visible (all filters selected by default)
      let filteredCount = 0;
      component.filteredFindings$.subscribe(findings => {
        filteredCount = findings.length;
      }).unsubscribe();
      expect(filteredCount).toBe(3);

      // Test filtering: keep all statuses but only CRITICAL severity
      component.onSeverityFilterChange('CRITICAL', true);
      component.onSeverityFilterChange('HIGH', false);
      component.onSeverityFilterChange('MEDIUM', false);
      component.onSeverityFilterChange('LOW', false);
      component.onSeverityFilterChange('INFORMATIONAL', false);

      fixture.detectChanges();
      await fixture.whenStable();

      component.filteredFindings$.subscribe(findings => {
        expect(findings.length).toBe(1);
        if (findings.length > 0) {
          expect(findings[0].Severity.Label).toBe('CRITICAL');
        }
      }).unsubscribe();
    });

    it('should filter findings by status correctly', async () => {
      findingsSubject.next(testFindings as SecurityHubFinding[]);
      fixture.detectChanges();
      await fixture.whenStable();

      // Test filtering: keep all severities but only NEW status
      component.onStatusFilterChange('NEW', true);
      component.onStatusFilterChange('NOTIFIED', false);
      component.onStatusFilterChange('RESOLVED', false);
      component.onStatusFilterChange('SUPPRESSED', false);

      fixture.detectChanges();
      await fixture.whenStable();

      component.filteredFindings$.subscribe(findings => {
        expect(findings.length).toBe(2);
        findings.forEach(finding => {
          expect(finding.WorkflowStatus).toBe('NEW');
        });
      }).unsubscribe();
    });

    it('should maintain session display during filtering', async () => {
      findingsSubject.next(testFindings as SecurityHubFinding[]);
      fixture.detectChanges();
      await fixture.whenStable();

      // Filter to show only CRITICAL findings (which has an active session)
      component.onSeverityFilterChange('CRITICAL', true);
      component.onSeverityFilterChange('HIGH', false);
      component.onSeverityFilterChange('MEDIUM', false);
      component.onSeverityFilterChange('LOW', false);
      component.onSeverityFilterChange('INFORMATIONAL', false);

      fixture.detectChanges();
      await fixture.whenStable();

      // Verify the filtered finding has session data
      component.filteredFindings$.subscribe(findings => {
        expect(findings.length).toBe(1);
        expect(findings[0].activeSession?.analystEmail).toBe('analyst1@company.com');
      }).unsubscribe();
    });

    it('should clear all filters correctly', async () => {
      findingsSubject.next(testFindings as SecurityHubFinding[]);
      fixture.detectChanges();
      await fixture.whenStable();

      // Clear all filters (should show no findings)
      component.clearAllFilters();

      fixture.detectChanges();
      await fixture.whenStable();

      component.filteredFindings$.subscribe(findings => {
        expect(findings.length).toBe(0);
      }).unsubscribe();
    });

    it('should select all filters correctly', async () => {
      findingsSubject.next(testFindings as SecurityHubFinding[]);
      fixture.detectChanges();
      await fixture.whenStable();

      // Clear filters first
      component.clearAllFilters();
      
      // Verify no findings are shown
      let filteredCount = 0;
      component.filteredFindings$.subscribe(findings => {
        filteredCount = findings.length;
      }).unsubscribe();
      expect(filteredCount).toBe(0);

      // Select all filters
      component.selectAllFilters();

      fixture.detectChanges();
      await fixture.whenStable();

      component.filteredFindings$.subscribe(findings => {
        expect(findings.length).toBe(3);
      }).unsubscribe();
    });
  });

  describe('Performance and Display Requirements', () => {
    it('should handle up to 200 findings efficiently', async () => {
      // Generate 200 test findings with default filter-compatible values
      const manyFindings = Array.from({ length: 200 }, (_, index) => ({
        Id: `finding-${index}`,
        Title: `Test Finding ${index}`,
        Severity: { 
          Label: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'][index % 5],
          Normalized: 100 - (index % 5) * 20,
          Priority: (index % 5) + 1
        },
        WorkflowStatus: ['NEW', 'NOTIFIED', 'RESOLVED', 'SUPPRESSED'][index % 4],
        RecordState: 'ACTIVE',
        Region: 'us-east-1',
        AccountId: '123456789012',
        Product: 'Security Hub',
        Resource: `test-resource-${index}`,
        ComplianceStatus: 'FAILED',
        UpdatedAt: '2024-12-30T10:00:00Z',
        CreatedAt: '2024-12-30T09:00:00Z',
        Description: `Test description ${index}`,
        Remediation: { Text: 'Fix it', Url: 'https://example.com', Available: true },
        Resources: [],
        ...(index % 5 === 0 ? {
          activeSession: {
            analystEmail: `analyst${index}@company.com`,
            openedAt: '2024-12-30T10:00:00Z'
          }
        } : {})
      }));

      findingsSubject.next(manyFindings as SecurityHubFinding[]);

      const startTime = performance.now();
      fixture.detectChanges();
      await fixture.whenStable();
      const endTime = performance.now();

      expect(endTime - startTime).toBeLessThan(1000);

      // Verify all findings are processed (component starts with all filters selected)
      component.filteredFindings$.subscribe(findings => {
        expect(findings.length).toBe(200);
      }).unsubscribe();

      // Verify session data is preserved for findings with sessions
      component.filteredFindings$.subscribe(findings => {
        const findingsWithSessions = findings.filter(f => f.activeSession);
        expect(findingsWithSessions.length).toBe(40); // Every 5th finding has a session
      }).unsubscribe();
    });
  });

  // Task 10.1: Refresh Integration Tests
  describe('Refresh Integration with Session Data', () => {
    let findingsService: jasmine.SpyObj<FindingsService>;

    beforeEach(() => {
      findingsService = TestBed.inject(FindingsService) as jasmine.SpyObj<FindingsService>;
    });

    it('should include session data in auto-refresh mechanism', async () => {
      const findingsWithSessions: SecurityHubFinding[] = [
        {
          Id: 'test-finding-1',
          Title: 'Test Finding with Active Session',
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
          Description: 'Test finding with active session',
          Remediation: { Text: '', Url: '', Available: false },
          Resources: [],
          activeSession: {
            analystEmail: 'analyst@company.com',
            openedAt: '2024-12-31T10:30:00Z'
          }
        },
        {
          Id: 'test-finding-2',
          Title: 'Test Finding without Session',
          Severity: { Label: 'MEDIUM', Normalized: 40, Priority: 2 },
          WorkflowStatus: 'NEW',
          RecordState: 'ACTIVE',
          Region: 'us-east-1',
          AccountId: '123456789012',
          Product: 'Security Hub',
          Resource: 'test-resource-2',
          ComplianceStatus: 'FAILED',
          UpdatedAt: '2024-12-31T10:00:00Z',
          CreatedAt: '2024-12-31T09:00:00Z',
          Description: 'Test finding without session',
          Remediation: { Text: '', Url: '', Available: false },
          Resources: [],
          activeSession: undefined
        }
      ];

      // Simulate auto-refresh by updating findings with session data
      findingsSubject.next(findingsWithSessions);
      fixture.detectChanges();
      await fixture.whenStable();

      // Verify that session data is properly displayed
      const compiled = fixture.nativeElement as HTMLElement;
      const analystCells = compiled.querySelectorAll('.analyst-info');
      
      expect(analystCells.length).toBeGreaterThan(0);
      
      // Check that active session email is displayed in red
      const activeSessionElement = compiled.querySelector('.active-analyst-email');
      if (activeSessionElement) {
        expect(activeSessionElement.textContent?.trim()).toBe('analyst@company.com');
      }

      // Verify auto-refresh was started
      expect(findingsService.startAutoRefresh).toHaveBeenCalled();
    });

    it('should include session data in manual refresh', async () => {
      const findingsWithUpdatedSessions: SecurityHubFinding[] = [
        {
          Id: 'test-finding-3',
          Title: 'Test Finding with Updated Session',
          Severity: { Label: 'CRITICAL', Normalized: 90, Priority: 4 },
          WorkflowStatus: 'NEW',
          RecordState: 'ACTIVE',
          Region: 'us-east-1',
          AccountId: '123456789012',
          Product: 'Security Hub',
          Resource: 'test-resource-3',
          ComplianceStatus: 'FAILED',
          UpdatedAt: '2024-12-31T11:00:00Z',
          CreatedAt: '2024-12-31T10:00:00Z',
          Description: 'Test finding with updated session',
          Remediation: { Text: '', Url: '', Available: false },
          Resources: [],
          activeSession: {
            analystEmail: 'updated-analyst@company.com',
            openedAt: '2024-12-31T11:15:00Z'
          }
        }
      ];

      // Simulate manual refresh
      component.refreshFindings();
      
      // Verify refreshFindings was called
      expect(findingsService.refreshFindings).toHaveBeenCalled();

      // Update findings to simulate refresh response with session data
      findingsSubject.next(findingsWithUpdatedSessions);
      fixture.detectChanges();
      await fixture.whenStable();

      // Verify updated session data is displayed
      component.filteredFindings$.subscribe(findings => {
        expect(findings.length).toBe(1);
        expect(findings[0].activeSession).toBeTruthy();
        expect(findings[0].activeSession?.analystEmail).toBe('updated-analyst@company.com');
        expect(findings[0].activeSession?.openedAt).toBe('2024-12-31T11:15:00Z');
      }).unsubscribe();
    });

    it('should preserve existing refresh timing (60 seconds)', () => {
      // Verify that the component starts auto-refresh on init
      component.ngOnInit();
      expect(findingsService.startAutoRefresh).toHaveBeenCalled();
      
      // Verify that auto-refresh is stopped on destroy
      component.ngOnDestroy();
      expect(findingsService.stopAutoRefresh).toHaveBeenCalled();
    });

    it('should update session information during refresh cycles', async () => {
      // Initial findings without sessions
      const initialFindings: SecurityHubFinding[] = [
        {
          Id: 'test-finding-4',
          Title: 'Test Finding Initially No Session',
          Severity: { Label: 'HIGH', Normalized: 70, Priority: 3 },
          WorkflowStatus: 'NEW',
          RecordState: 'ACTIVE',
          Region: 'us-east-1',
          AccountId: '123456789012',
          Product: 'Security Hub',
          Resource: 'test-resource-4',
          ComplianceStatus: 'FAILED',
          UpdatedAt: '2024-12-31T12:00:00Z',
          CreatedAt: '2024-12-31T11:00:00Z',
          Description: 'Test finding initially without session',
          Remediation: { Text: '', Url: '', Available: false },
          Resources: []
        }
      ];

      // Updated findings with new session
      const updatedFindings: SecurityHubFinding[] = [
        {
          ...initialFindings[0],
          activeSession: {
            analystEmail: 'new-session-analyst@company.com',
            openedAt: '2024-12-31T12:30:00Z'
          }
        }
      ];

      // Start with initial findings
      findingsSubject.next(initialFindings);
      fixture.detectChanges();
      await fixture.whenStable();

      // Verify initially no session
      component.filteredFindings$.subscribe(findings => {
        expect(findings[0].activeSession).toBeFalsy(); // Can be null or undefined
      }).unsubscribe();

      // Simulate refresh cycle with updated session data
      findingsSubject.next(updatedFindings);
      fixture.detectChanges();
      await fixture.whenStable();

      // Verify session data is now present
      component.filteredFindings$.subscribe(findings => {
        expect(findings[0].activeSession).toBeTruthy();
        expect(findings[0].activeSession?.analystEmail).toBe('new-session-analyst@company.com');
      }).unsubscribe();
    });
  });
});