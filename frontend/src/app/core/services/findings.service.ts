import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject, timer, switchMap, catchError, of, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SecurityHubFinding {
  // Basic fields (existing)
  Id: string;
  Title: string;
  Severity: {
    Label: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    Normalized: number;
    Priority: number;
  };
  WorkflowStatus: 'NEW' | 'NOTIFIED' | 'RESOLVED' | 'SUPPRESSED';
  RecordState: 'ACTIVE' | 'ARCHIVED';
  Region: string;
  AccountId: string;
  Product: string;
  Resource: string;
  ComplianceStatus: 'PASSED' | 'WARNING' | 'FAILED' | 'NOT_AVAILABLE';
  UpdatedAt: string;
  CreatedAt: string;
  Description: string;
  Remediation: {
    Text: string;
    Url: string;
    Available: boolean;
  };
  Resources: Array<{
    Id: string;
    Type: string;
    Region: string;
    Partition: string;
    Details: any;
    Tags?: { [key: string]: string };
  }>;
  
  // Session tracking fields (new)
  activeSession?: {
    analystEmail: string;
    openedAt: string;
  };
  
  // Additional detailed fields
  AwsAccountName?: string;
  CompanyName?: string;
  ProcessedAt?: string;
  GeneratorId?: string;
  ProductArn?: string;
  SchemaVersion?: string;
  SourceUrl?: string;
  Types?: string[];
  WorkflowState?: string;
  
  // Finding Provider Fields
  FindingProviderFields?: {
    Types?: string[];
    Severity?: any;
    Confidence?: number;
    Criticality?: number;
    RelatedFindings?: any[];
  };
  
  // Product Fields
  ProductFields?: { [key: string]: any };
  
  // Workflow details
  Workflow?: {
    Status?: string;
    State?: string;
  };
  
  // Compliance details
  Compliance?: {
    Status?: string;
    RelatedRequirements?: string[];
    StatusReasons?: any[];
  };
}

export interface FindingsResponse {
  findings: SecurityHubFinding[];
  nextToken?: string;
  totalCount: number;
  timestamp: string;
  requestId: string;
}

export interface FindingsFilter {
  severity?: string[];
  workflowStatus?: string[];
  recordState?: string[];
  product?: string[];
  region?: string[];
  complianceStatus?: string[];
  maxResults?: number;
  nextToken?: string;
}

@Injectable({
  providedIn: 'root'
})
export class FindingsService {
  private readonly findingsSubject = new BehaviorSubject<SecurityHubFinding[]>([]);
  private readonly loadingSubject = new BehaviorSubject<boolean>(false);
  private readonly errorSubject = new BehaviorSubject<string | null>(null);
  private readonly totalCountSubject = new BehaviorSubject<number>(0);
  private readonly currentPageSubject = new BehaviorSubject<number>(1);
  private readonly pageSizeSubject = new BehaviorSubject<number>(200);
  
  public readonly findings$ = this.findingsSubject.asObservable();
  public readonly loading$ = this.loadingSubject.asObservable();
  public readonly error$ = this.errorSubject.asObservable();
  public readonly totalCount$ = this.totalCountSubject.asObservable();
  public readonly currentPage$ = this.currentPageSubject.asObservable();
  public readonly pageSize$ = this.pageSizeSubject.asObservable();

  private refreshInterval = 60000; // 60 seconds
  private autoRefreshEnabled = false;
  private currentFilters: FindingsFilter = { maxResults: 200 };

  constructor(private http: HttpClient) {}

  /**
   * Get Security Hub findings with optional filters
   */
  getFindings(filters: FindingsFilter = {}): Observable<FindingsResponse> {
    this.loadingSubject.next(true);
    this.errorSubject.next(null);

    let params = new HttpParams();
    
    if (filters.severity?.length) {
      params = params.set('severity', filters.severity.join(','));
    }
    if (filters.workflowStatus?.length) {
      params = params.set('workflowStatus', filters.workflowStatus.join(','));
    }
    if (filters.recordState?.length) {
      params = params.set('recordState', filters.recordState.join(','));
    }
    if (filters.product?.length) {
      params = params.set('product', filters.product.join(','));
    }
    if (filters.region?.length) {
      params = params.set('region', filters.region.join(','));
    }
    if (filters.complianceStatus?.length) {
      params = params.set('complianceStatus', filters.complianceStatus.join(','));
    }
    if (filters.maxResults) {
      params = params.set('maxResults', filters.maxResults.toString());
    }
    if (filters.nextToken) {
      params = params.set('nextToken', filters.nextToken);
    }

    return this.http.get<FindingsResponse>(`${environment.apiUrl}/findings`, { params })
      .pipe(
        catchError(error => {
          console.error('Error fetching findings:', error);
          this.errorSubject.next(this.getErrorMessage(error));
          this.loadingSubject.next(false);
          throw error;
        })
      );
  }

  /**
   * Refresh findings and update the observable
   */
  refreshFindings(filters: FindingsFilter = {}): void {
    console.log('RefreshFindings called with filters:', filters);
    
    // Merge with current filters
    const mergedFilters = { ...this.currentFilters, ...filters };
    
    this.getFindings(mergedFilters).subscribe({
      next: (response) => {
        console.log('Received response:', response);
        console.log('Response findings count:', response.findings?.length || 0);
        this.findingsSubject.next(response.findings);
        this.totalCountSubject.next(response.totalCount || response.findings.length);
        this.loadingSubject.next(false);
      },
      error: (error) => {
        console.error('Error in refreshFindings:', error);
        this.loadingSubject.next(false);
        console.error('Failed to refresh findings:', error);
      }
    });
  }

  /**
   * Start automatic refresh of findings
   */
  startAutoRefresh(filters: FindingsFilter = {}): void {
    if (this.autoRefreshEnabled) {
      return;
    }

    this.autoRefreshEnabled = true;
    
    // Merge with current filters
    this.currentFilters = { ...this.currentFilters, ...filters };
    
    // Initial load
    this.refreshFindings();

    // Set up periodic refresh
    timer(this.refreshInterval, this.refreshInterval)
      .pipe(
        switchMap(() => {
          if (!this.autoRefreshEnabled) {
            return of(null);
          }
          return this.getFindings(this.currentFilters);
        })
      )
      .subscribe({
        next: (response) => {
          if (response) {
            this.findingsSubject.next(response.findings);
            this.totalCountSubject.next(response.totalCount || response.findings.length);
            this.loadingSubject.next(false);
          }
        },
        error: (error) => {
          console.error('Auto-refresh failed:', error);
          this.loadingSubject.next(false);
        }
      });
  }

  /**
   * Stop automatic refresh
   */
  stopAutoRefresh(): void {
    this.autoRefreshEnabled = false;
  }

  /**
   * Get a specific finding by ID
   */
  getFindingById(id: string): Observable<SecurityHubFinding | undefined> {
    return new Observable(observer => {
      const currentFindings = this.findingsSubject.value;
      const finding = currentFindings.find(f => f.Id === id);
      
      if (finding) {
        observer.next(finding);
        observer.complete();
      } else {
        // If not found in current findings, fetch from backend by specific ID
        this.http.get<any>(`${environment.apiUrl}/findings/${encodeURIComponent(id)}/details`)
          .pipe(
            catchError(error => {
              console.error('Error fetching finding by ID:', error);
              this.errorSubject.next(this.getErrorMessage(error));
              throw error;
            })
          )
          .subscribe({
            next: (response) => {
              if (response.found && response.finding) {
                observer.next(response.finding);
              } else {
                observer.next(undefined);
              }
              observer.complete();
            },
            error: (error) => {
              observer.error(error);
            }
          });
      }
    });
  }

  /**
   * Update workflow status for a finding
   */
  updateWorkflowStatus(findingId: string, workflowStatus: string): Observable<any> {
    const body = { findingId, workflowStatus };
    return this.http.put(`${environment.apiUrl}/findings`, body)
      .pipe(
        catchError(error => {
          console.error('Error updating workflow status:', error);
          this.errorSubject.next(this.getErrorMessage(error));
          throw error;
        })
      );
  }

  /**
   * Get unique values for filter options
   */
  getFilterOptions(): Observable<{
    severities: string[];
    workflowStatuses: string[];
    recordStates: string[];
    products: string[];
    regions: string[];
    complianceStatuses: string[];
  }> {
    return new Observable(observer => {
      const findings = this.findingsSubject.value;
      
      if (findings.length === 0) {
        // If no findings loaded, fetch some to get filter options
        this.getFindings({ maxResults: 200 }).subscribe({
          next: (response) => {
            observer.next(this.extractFilterOptions(response.findings));
            observer.complete();
          },
          error: (error) => {
            observer.error(error);
          }
        });
      } else {
        observer.next(this.extractFilterOptions(findings));
        observer.complete();
      }
    });
  }

  /**
   * Set severity filters
   */
  setSeverityFilters(severities: Set<string>): void {
    this.currentFilters.severity = Array.from(severities);
    this.refreshFindings();
  }

  /**
   * Set status filters
   */
  setStatusFilters(statuses: Set<string>): void {
    this.currentFilters.workflowStatus = Array.from(statuses);
    this.refreshFindings();
  }

  /**
   * Set current page
   */
  setCurrentPage(page: number): void {
    this.currentPageSubject.next(page);
    // Note: Security Hub doesn't support traditional pagination, 
    // this is for UI state management
  }

  /**
   * Set page size
   */
  setPageSize(size: number): void {
    this.pageSizeSubject.next(size);
    this.currentFilters.maxResults = size;
    this.refreshFindings();
  }

  /**
   * Get all findings (for export functionality)
   */
  getAllFindings(): Observable<SecurityHubFinding[]> {
    return this.getFindings({ maxResults: 200 }).pipe(
      map(response => response.findings)
    );
  }

  private extractFilterOptions(findings: SecurityHubFinding[]) {
    const severities = [...new Set(findings.map(f => f.Severity.Label))].sort();
    const workflowStatuses = [...new Set(findings.map(f => f.WorkflowStatus))].sort();
    const recordStates = [...new Set(findings.map(f => f.RecordState))].sort();
    const products = [...new Set(findings.map(f => f.Product))].sort();
    const regions = [...new Set(findings.map(f => f.Region))].sort();
    const complianceStatuses = [...new Set(findings.map(f => f.ComplianceStatus))].sort();

    return {
      severities,
      workflowStatuses,
      recordStates,
      products,
      regions,
      complianceStatuses
    };
  }



  private getErrorMessage(error: any): string {
    if (error.error?.message) {
      return error.error.message;
    }
    if (error.message) {
      return error.message;
    }
    if (error.status === 401) {
      return 'Authentication failed. Please log in again.';
    }
    if (error.status === 403) {
      return 'Access denied. You do not have permission to view findings.';
    }
    if (error.status === 0) {
      return 'Network error. Please check your connection.';
    }
    return 'An unexpected error occurred while fetching findings.';
  }
}