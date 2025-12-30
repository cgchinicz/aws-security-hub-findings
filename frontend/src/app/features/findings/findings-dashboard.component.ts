import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatSortModule } from '@angular/material/sort';
import { MatPaginatorModule } from '@angular/material/paginator';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { MatDividerModule } from '@angular/material/divider';
import { Router } from '@angular/router';
import { FindingsService, SecurityHubFinding } from '../../core/services/findings.service';
import { Observable, BehaviorSubject, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';

@Component({
  selector: 'app-findings-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatMenuModule,
    MatTooltipModule,
    MatCheckboxModule,
    MatExpansionModule,
    MatSortModule,
    MatPaginatorModule,
    MatDividerModule,
    ScrollingModule
  ],
  template: `
    <div class="aws-console-layout">
      <!-- Header Section -->
      <div class="aws-console-header">
        <div class="header-content">
          <div class="header-title">
            <h1>Security Hub Findings</h1>
            <p class="subtitle">Real-time security findings from AWS Security Hub</p>
          </div>
          <div class="header-actions">
            <button mat-raised-button class="aws-button secondary" (click)="refreshFindings()" [disabled]="loading$ | async">
              <mat-icon>refresh</mat-icon>
              Refresh
            </button>
            <button mat-raised-button class="aws-button secondary" [matMenuTriggerFor]="exportMenu">
              <mat-icon>download</mat-icon>
              Export
            </button>
            <mat-menu #exportMenu="matMenu">
              <button mat-menu-item (click)="exportFindings('csv')">
                <mat-icon>table_chart</mat-icon>
                Export as CSV
              </button>
              <button mat-menu-item (click)="exportFindings('json')">
                <mat-icon>code</mat-icon>
                Export as JSON
              </button>
            </mat-menu>
          </div>
        </div>
      </div>

      <div class="aws-console-content">
        <!-- Filters Section -->
        <div class="aws-info-card filters-card">
          <mat-expansion-panel [expanded]="filtersExpanded" class="filter-panel">
            <mat-expansion-panel-header>
              <mat-panel-title>
                <mat-icon>filter_list</mat-icon>
                Filters
              </mat-panel-title>
              <mat-panel-description>
                {{ getActiveFiltersDescription() }}
              </mat-panel-description>
            </mat-expansion-panel-header>
            
            <div class="filters-content">
              <div class="filter-row">
                <div class="filter-group">
                  <h4>Severity</h4>
                  <div class="filter-options">
                    <mat-checkbox 
                      *ngFor="let severity of availableSeverities" 
                      [checked]="selectedSeverities.has(severity)"
                      (change)="onSeverityFilterChange(severity, $event.checked)"
                      [class]="'severity-checkbox-' + severity.toLowerCase()">
                      {{ severity }}
                    </mat-checkbox>
                  </div>
                </div>
                <div class="filter-group">
                  <h4>Status</h4>
                  <div class="filter-options">
                    <mat-checkbox 
                      *ngFor="let status of availableStatuses" 
                      [checked]="selectedStatuses.has(status)"
                      (change)="onStatusFilterChange(status, $event.checked)">
                      {{ status }}
                    </mat-checkbox>
                  </div>
                </div>
              </div>
              <div class="filter-actions">
                <button mat-button class="aws-button secondary" (click)="selectAllFilters()">Select All</button>
                <button mat-button class="aws-button secondary" (click)="clearAllFilters()">Clear All</button>
              </div>
            </div>
          </mat-expansion-panel>
        </div>

        <!-- Results Summary -->
        <div class="results-summary">
          <div class="summary-stats">
            <span class="stat-item">
              <strong>{{ (filteredFindings$ | async)?.length || 0 }}</strong> findings
            </span>
            <span class="stat-item" *ngIf="getActiveFilterCount() > 0">
              <strong>{{ getActiveFilterCount() }}</strong> filters active
            </span>
          </div>
          <div class="view-options">
            <button mat-icon-button matTooltip="Refresh" (click)="refreshFindings()">
              <mat-icon>refresh</mat-icon>
            </button>
          </div>
        </div>

        <!-- Findings Table -->
        <div class="aws-console-table" *ngIf="!(loading$ | async); else loadingTemplate">
          <div class="table-container" *ngIf="(filteredFindings$ | async)?.length; else noFindingsTemplate">
            <table mat-table [dataSource]="(filteredFindings$ | async) || []" class="aws-data-table" matSort>
              
              <!-- Selection Column -->
              <ng-container matColumnDef="select">
                <th mat-header-cell *matHeaderCellDef>
                  <mat-checkbox 
                    [checked]="isAllSelected()"
                    [indeterminate]="isPartiallySelected()"
                    (change)="toggleAllSelection()">
                  </mat-checkbox>
                </th>
                <td mat-cell *matCellDef="let finding">
                  <mat-checkbox 
                    [checked]="isSelected(finding)"
                    (change)="toggleSelection(finding)">
                  </mat-checkbox>
                </td>
              </ng-container>

              <!-- Finding Title Column -->
              <ng-container matColumnDef="title">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Finding</th>
                <td mat-cell *matCellDef="let finding" class="title-cell">
                  <div class="finding-title" (click)="viewFinding(finding.Id)">
                    {{ finding.Title }}
                  </div>
                  <div class="finding-meta">
                    <span class="finding-id">{{ finding.Id | slice:0:50 }}...</span>
                    <span class="finding-description">{{ finding.Description | slice:0:120 }}...</span>
                  </div>
                </td>
              </ng-container>

              <!-- Severity Column -->
              <ng-container matColumnDef="severity">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Severity</th>
                <td mat-cell *matCellDef="let finding">
                  <span class="severity-chip" [class]="finding.Severity.Label.toLowerCase()">
                    {{ finding.Severity.Label }}
                  </span>
                </td>
              </ng-container>

              <!-- Product Column -->
              <ng-container matColumnDef="product">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Product</th>
                <td mat-cell *matCellDef="let finding">
                  <div class="product-info">
                    <span class="product-name">{{ finding.Product }}</span>
                    <span class="product-region">{{ finding.Region }}</span>
                  </div>
                </td>
              </ng-container>

              <!-- Status Column -->
              <ng-container matColumnDef="status">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Status</th>
                <td mat-cell *matCellDef="let finding">
                  <span class="status-chip" [class]="finding.WorkflowStatus.toLowerCase()">
                    {{ finding.WorkflowStatus }}
                  </span>
                </td>
              </ng-container>

              <!-- Analyst Column -->
              <ng-container matColumnDef="analyst">
                <th mat-header-cell *matHeaderCellDef>Analyst</th>
                <td mat-cell *matCellDef="let finding">
                  <div class="analyst-info" *ngIf="finding.activeSession; else noAnalyst">
                    <span class="active-analyst-email">{{ finding.activeSession.analystEmail }}</span>
                    <span class="session-time">Since: {{ formatSessionTime(finding.activeSession.openedAt) }}</span>
                  </div>
                  <ng-template #noAnalyst>
                    <span class="no-analyst">—</span>
                  </ng-template>
                </td>
              </ng-container>

              <!-- Account Column -->
              <ng-container matColumnDef="account">
                <th mat-header-cell *matHeaderCellDef>Account</th>
                <td mat-cell *matCellDef="let finding">
                  <div class="account-info">
                    <span class="account-name">{{ finding.AwsAccountName || 'Unknown' }}</span>
                    <span class="account-id">{{ finding.AccountId }}</span>
                  </div>
                </td>
              </ng-container>

              <!-- Updated Column -->
              <ng-container matColumnDef="updated">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Last Updated</th>
                <td mat-cell *matCellDef="let finding">
                  <div class="timestamp-info">
                    <span class="updated-time">{{ finding.UpdatedAt }}</span>
                    <span class="created-time">Created: {{ finding.CreatedAt }}</span>
                  </div>
                </td>
              </ng-container>

              <!-- Actions Column -->
              <ng-container matColumnDef="actions">
                <th mat-header-cell *matHeaderCellDef>Actions</th>
                <td mat-cell *matCellDef="let finding" class="actions-cell">
                  <button mat-icon-button (click)="viewFinding(finding.Id)" matTooltip="View Details" class="action-button">
                    <mat-icon>visibility</mat-icon>
                  </button>
                  <button mat-icon-button [matMenuTriggerFor]="actionMenu" matTooltip="More Actions" class="action-button">
                    <mat-icon>more_vert</mat-icon>
                  </button>
                  <mat-menu #actionMenu="matMenu">
                    <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'NEW')" 
                            [disabled]="finding.WorkflowStatus === 'NEW'">
                      <mat-icon>fiber_new</mat-icon>
                      <span>Mark as New</span>
                    </button>
                    <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'NOTIFIED')"
                            [disabled]="finding.WorkflowStatus === 'NOTIFIED'">
                      <mat-icon>notifications</mat-icon>
                      <span>Mark as Notified</span>
                    </button>
                    <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'RESOLVED')"
                            [disabled]="finding.WorkflowStatus === 'RESOLVED'">
                      <mat-icon>check_circle</mat-icon>
                      <span>Mark as Resolved</span>
                    </button>
                    <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'SUPPRESSED')"
                            [disabled]="finding.WorkflowStatus === 'SUPPRESSED'">
                      <mat-icon>visibility_off</mat-icon>
                      <span>Suppress</span>
                    </button>
                    <mat-divider></mat-divider>
                    <button mat-menu-item (click)="exportSingleFinding(finding)">
                      <mat-icon>download</mat-icon>
                      <span>Export Finding</span>
                    </button>
                    <button mat-menu-item *ngIf="finding.SourceUrl" (click)="openInAwsConsole(finding.SourceUrl)">
                      <mat-icon>open_in_new</mat-icon>
                      <span>View in AWS Console</span>
                    </button>
                  </mat-menu>
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
              <tr mat-row *matRowDef="let row; columns: displayedColumns;" 
                  class="finding-row" 
                  [class.selected]="isSelected(row)"
                  (click)="toggleSelection(row)"></tr>
            </table>
          </div>
        </div>

        <!-- Bulk Actions Bar -->
        <div class="bulk-actions-bar" *ngIf="selectedFindings.size > 0">
          <div class="selection-info">
            <span>{{ selectedFindings.size }} finding(s) selected</span>
          </div>
          <div class="bulk-actions">
            <button mat-raised-button class="aws-button secondary" [matMenuTriggerFor]="bulkMenu">
              <mat-icon>edit</mat-icon>
              Bulk Actions
            </button>
            <mat-menu #bulkMenu="matMenu">
              <button mat-menu-item (click)="bulkUpdateStatus('NEW')">
                <mat-icon>fiber_new</mat-icon>
                <span>Mark as New</span>
              </button>
              <button mat-menu-item (click)="bulkUpdateStatus('NOTIFIED')">
                <mat-icon>notifications</mat-icon>
                <span>Mark as Notified</span>
              </button>
              <button mat-menu-item (click)="bulkUpdateStatus('RESOLVED')">
                <mat-icon>check_circle</mat-icon>
                <span>Mark as Resolved</span>
              </button>
              <button mat-menu-item (click)="bulkUpdateStatus('SUPPRESSED')">
                <mat-icon>visibility_off</mat-icon>
                <span>Suppress</span>
              </button>
            </mat-menu>
            <button mat-button class="aws-button secondary" (click)="clearSelection()">
              Clear Selection
            </button>
          </div>
        </div>

        <ng-template #loadingTemplate>
          <div class="loading-container">
            <mat-spinner diameter="50"></mat-spinner>
            <p>Loading security findings...</p>
          </div>
        </ng-template>

        <ng-template #noFindingsTemplate>
          <div class="aws-info-card no-findings-card">
            <div class="no-findings-content">
              <mat-icon class="no-findings-icon">security</mat-icon>
              <h3>No Security Findings</h3>
              <p>No security findings match your current filters. This could mean:</p>
              <ul>
                <li>Your AWS account has no active security findings</li>
                <li>All findings have been resolved</li>
                <li>The current filters are too restrictive</li>
              </ul>
              <div class="no-findings-actions">
                <button mat-raised-button class="aws-button primary" (click)="refreshFindings()">
                  <mat-icon>refresh</mat-icon>
                  Refresh Findings
                </button>
                <button mat-button class="aws-button secondary" (click)="clearAllFilters()">
                  Clear All Filters
                </button>
              </div>
            </div>
          </div>
        </ng-template>
      </div>
    </div>
  `,
  styles: [`
    .aws-console-layout {
      background-color: var(--aws-background);
      min-height: 100vh;
    }

    .aws-console-header {
      background-color: var(--aws-surface);
      border-bottom: 1px solid var(--aws-border);
      padding: var(--spacing-md) 0;
    }

    .header-content {
      max-width: 1400px;
      margin: 0 auto;
      padding: 0 var(--spacing-lg);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .header-title h1 {
      margin: 0 0 var(--spacing-xs) 0;
      font-size: 24px;
      font-weight: 400;
      color: var(--aws-text-primary);
    }

    .subtitle {
      margin: 0;
      color: var(--aws-text-secondary);
      font-size: 14px;
    }

    .header-actions {
      display: flex;
      gap: var(--spacing-sm);
    }

    .aws-console-content {
      max-width: 1400px;
      margin: 0 auto;
      padding: var(--spacing-lg);
    }

    .filters-card {
      margin-bottom: var(--spacing-md);
    }

    .filter-panel {
      box-shadow: none;
      border: 1px solid var(--aws-border);
      border-radius: var(--border-radius-md);
    }

    .filters-content {
      padding: var(--spacing-md) 0;
    }

    .filter-row {
      display: flex;
      gap: var(--spacing-xl);
      margin-bottom: var(--spacing-md);
    }

    .filter-group {
      flex: 1;
    }

    .filter-group h4 {
      margin: 0 0 var(--spacing-sm) 0;
      font-size: 13px;
      font-weight: 600;
      color: var(--aws-text-primary);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .filter-options {
      display: flex;
      flex-wrap: wrap;
      gap: var(--spacing-md);
    }

    .filter-actions {
      display: flex;
      gap: var(--spacing-sm);
      padding-top: var(--spacing-sm);
      border-top: 1px solid var(--aws-border-light);
    }

    .results-summary {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--spacing-md);
      background-color: var(--aws-surface);
      border: 1px solid var(--aws-border);
      border-radius: var(--border-radius-md);
      margin-bottom: var(--spacing-md);
    }

    .summary-stats {
      display: flex;
      gap: var(--spacing-lg);
    }

    .stat-item {
      font-size: 14px;
      color: var(--aws-text-secondary);
    }

    .stat-item strong {
      color: var(--aws-text-primary);
    }

    .aws-console-table {
      background-color: var(--aws-surface);
      border: 1px solid var(--aws-border);
      border-radius: var(--border-radius-lg);
      overflow: hidden;
      box-shadow: var(--shadow-sm);
    }

    .table-container {
      overflow-x: auto;
    }

    .aws-data-table {
      width: 100%;
      
      .mat-mdc-header-row {
        background-color: var(--aws-background);
        border-bottom: 2px solid var(--aws-border);
      }

      .mat-mdc-header-cell {
        color: var(--aws-text-primary);
        font-weight: 600;
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        padding: var(--spacing-sm) var(--spacing-md);
        border-bottom: none;
      }

      .mat-mdc-row {
        border-bottom: 1px solid var(--aws-border-light);
        transition: background-color 0.2s ease;
        cursor: pointer;

        &:hover {
          background-color: var(--aws-hover);
        }

        &.selected {
          background-color: var(--aws-selected);
        }
      }

      .mat-mdc-cell {
        color: var(--aws-text-primary);
        font-size: 13px;
        padding: var(--spacing-sm) var(--spacing-md);
        border-bottom: none;
      }
    }

    .title-cell {
      max-width: 400px;
    }

    .finding-title {
      font-weight: 500;
      color: var(--aws-accent);
      cursor: pointer;
      margin-bottom: var(--spacing-xs);
      
      &:hover {
        text-decoration: underline;
      }
    }

    .finding-meta {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .finding-id {
      font-family: monospace;
      font-size: 11px;
      color: var(--aws-text-secondary);
      background-color: var(--aws-background);
      padding: 2px 4px;
      border-radius: 2px;
    }

    .finding-description {
      font-size: 12px;
      color: var(--aws-text-secondary);
      line-height: 1.4;
    }

    .product-info,
    .account-info,
    .timestamp-info,
    .analyst-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .product-name,
    .account-name {
      font-weight: 500;
    }

    .product-region,
    .account-id,
    .created-time,
    .session-time {
      font-size: 11px;
      color: var(--aws-text-secondary);
    }

    .active-analyst-email {
      font-weight: 500;
      color: #d13212; /* AWS red color for active sessions */
    }

    .no-analyst {
      color: var(--aws-text-disabled);
      font-style: italic;
    }

    .actions-cell {
      white-space: nowrap;
    }

    .action-button {
      color: var(--aws-text-secondary);
      
      &:hover {
        color: var(--aws-accent);
        background-color: var(--aws-hover);
      }
    }

    .bulk-actions-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--spacing-md);
      background-color: var(--aws-selected);
      border: 1px solid var(--aws-accent);
      border-radius: var(--border-radius-md);
      margin-top: var(--spacing-md);
    }

    .selection-info {
      font-weight: 500;
      color: var(--aws-text-primary);
    }

    .bulk-actions {
      display: flex;
      gap: var(--spacing-sm);
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--spacing-xxl);
      background-color: var(--aws-surface);
      border-radius: var(--border-radius-lg);
      border: 1px solid var(--aws-border);
    }

    .loading-container p {
      margin-top: var(--spacing-md);
      color: var(--aws-text-secondary);
    }

    .no-findings-card {
      text-align: center;
      padding: var(--spacing-xxl);
    }

    .no-findings-content {
      max-width: 500px;
      margin: 0 auto;
    }

    .no-findings-icon {
      font-size: 64px;
      width: 64px;
      height: 64px;
      color: var(--aws-text-disabled);
      margin-bottom: var(--spacing-md);
    }

    .no-findings-content h3 {
      margin: var(--spacing-md) 0;
      color: var(--aws-text-primary);
    }

    .no-findings-content p {
      color: var(--aws-text-secondary);
      margin-bottom: var(--spacing-md);
    }

    .no-findings-content ul {
      text-align: left;
      color: var(--aws-text-secondary);
      margin-bottom: var(--spacing-lg);
    }

    .no-findings-actions {
      display: flex;
      gap: var(--spacing-sm);
      justify-content: center;
    }

    // Responsive design
    @media (max-width: 1024px) {
      .aws-console-content {
        padding: var(--spacing-md);
      }

      .header-content {
        padding: 0 var(--spacing-md);
        flex-direction: column;
        gap: var(--spacing-md);
        align-items: flex-start;
      }

      .filter-row {
        flex-direction: column;
        gap: var(--spacing-md);
      }

      .results-summary {
        flex-direction: column;
        gap: var(--spacing-sm);
        align-items: flex-start;
      }
    }

    @media (max-width: 768px) {
      .aws-console-content {
        padding: var(--spacing-sm);
      }

      .header-content {
        padding: 0 var(--spacing-sm);
      }

      .header-actions {
        flex-direction: column;
        width: 100%;
      }

      .aws-data-table {
        .mat-mdc-header-cell,
        .mat-mdc-cell {
          padding: var(--spacing-xs) var(--spacing-sm);
          font-size: 12px;
        }
      }

      .bulk-actions-bar {
        flex-direction: column;
        gap: var(--spacing-sm);
        align-items: stretch;
      }

      .bulk-actions {
        justify-content: center;
      }
    }
  `]
})
export class FindingsDashboardComponent implements OnInit, OnDestroy {
  findings$: Observable<SecurityHubFinding[]>;
  filteredFindings$: Observable<SecurityHubFinding[]>;
  loading$: Observable<boolean>;
  error$: Observable<string | null>;

  displayedColumns: string[] = ['select', 'title', 'severity', 'product', 'status', 'analyst', 'account', 'updated', 'actions'];

  // Filter state
  availableSeverities: string[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'];
  availableStatuses: string[] = ['NEW', 'NOTIFIED', 'RESOLVED', 'SUPPRESSED'];
  selectedSeverities: Set<string> = new Set(this.availableSeverities);
  selectedStatuses: Set<string> = new Set(this.availableStatuses);
  filtersExpanded: boolean = false;
  
  // Selection state
  selectedFindings: Set<SecurityHubFinding> = new Set();
  
  private severityFilter$ = new BehaviorSubject<Set<string>>(this.selectedSeverities);
  private statusFilter$ = new BehaviorSubject<Set<string>>(this.selectedStatuses);

  constructor(
    private findingsService: FindingsService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {
    this.findings$ = this.findingsService.findings$;
    this.loading$ = this.findingsService.loading$;
    this.error$ = this.findingsService.error$;

    // Create filtered findings observable
    this.filteredFindings$ = combineLatest([
      this.findings$,
      this.severityFilter$,
      this.statusFilter$
    ]).pipe(
      map(([findings, selectedSeverities, selectedStatuses]) => {
        if (!findings) return [];
        
        return findings.filter(finding => {
          // Normalize severity for comparison (handle case variations)
          const findingSeverity = finding.Severity?.Label?.toUpperCase() || '';
          const findingStatus = finding.WorkflowStatus?.toUpperCase() || '';
          
          return selectedSeverities.has(findingSeverity) && selectedStatuses.has(findingStatus);
        });
      })
    );
  }

  ngOnInit(): void {
    // Start auto-refresh
    this.findingsService.startAutoRefresh();

    // Subscribe to errors and show snackbar
    this.error$.subscribe(error => {
      if (error) {
        this.snackBar.open(error, 'Close', {
          duration: 5000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  ngOnDestroy(): void {
    // Stop auto-refresh when component is destroyed
    this.findingsService.stopAutoRefresh();
  }

  refreshFindings(): void {
    this.findingsService.refreshFindings();
  }

  viewFinding(id: string): void {
    this.router.navigate(['/findings', id]);
  }

  updateWorkflowStatus(findingId: string, newStatus: string): void {
    this.findingsService.updateWorkflowStatus(findingId, newStatus).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open(
            `Workflow status updated to ${newStatus}`, 
            'Close', 
            { duration: 3000, panelClass: ['success-snackbar'] }
          );
          // Refresh findings to show updated status
          this.refreshFindings();
        } else {
          this.snackBar.open(
            response.error || 'Failed to update workflow status', 
            'Close', 
            { duration: 5000, panelClass: ['error-snackbar'] }
          );
        }
      },
      error: (error) => {
        console.error('Error updating workflow status:', error);
        this.snackBar.open(
          'Failed to update workflow status', 
          'Close', 
          { duration: 5000, panelClass: ['error-snackbar'] }
        );
      }
    });
  }

  // Filter methods
  onSeverityFilterChange(severity: string, checked: boolean): void {
    const newSelectedSeverities = new Set(this.selectedSeverities);
    
    if (checked) {
      newSelectedSeverities.add(severity);
    } else {
      newSelectedSeverities.delete(severity);
    }
    
    this.selectedSeverities = newSelectedSeverities;
    this.severityFilter$.next(newSelectedSeverities);
  }

  onStatusFilterChange(status: string, checked: boolean): void {
    const newSelectedStatuses = new Set(this.selectedStatuses);
    
    if (checked) {
      newSelectedStatuses.add(status);
    } else {
      newSelectedStatuses.delete(status);
    }
    
    this.selectedStatuses = newSelectedStatuses;
    this.statusFilter$.next(newSelectedStatuses);
  }

  selectAllFilters(): void {
    this.selectedSeverities = new Set(this.availableSeverities);
    this.selectedStatuses = new Set(this.availableStatuses);
    this.severityFilter$.next(this.selectedSeverities);
    this.statusFilter$.next(this.selectedStatuses);
  }

  clearAllFilters(): void {
    this.selectedSeverities = new Set();
    this.selectedStatuses = new Set();
    this.severityFilter$.next(this.selectedSeverities);
    this.statusFilter$.next(this.selectedStatuses);
  }

  selectAllSeverities(): void {
    this.selectedSeverities = new Set(this.availableSeverities);
    this.severityFilter$.next(this.selectedSeverities);
  }

  clearAllSeverities(): void {
    this.selectedSeverities = new Set();
    this.severityFilter$.next(this.selectedSeverities);
  }

  getActiveFiltersDescription(): string {
    const severityCount = this.selectedSeverities.size;
    const statusCount = this.selectedStatuses.size;
    const totalSeverities = this.availableSeverities.length;
    const totalStatuses = this.availableStatuses.length;
    
    if (severityCount === 0 && statusCount === 0) {
      return 'No filters active (no results will be shown)';
    } else if (severityCount === totalSeverities && statusCount === totalStatuses) {
      return 'All filters selected';
    } else {
      const parts = [];
      if (severityCount < totalSeverities) {
        parts.push(`${severityCount}/${totalSeverities} severities`);
      }
      if (statusCount < totalStatuses) {
        parts.push(`${statusCount}/${totalStatuses} statuses`);
      }
      return parts.join(', ') || 'All filters selected';
    }
  }

  getActiveFilterCount(): number {
    const severityCount = this.availableSeverities.length - this.selectedSeverities.size;
    const statusCount = this.availableStatuses.length - this.selectedStatuses.size;
    return severityCount + statusCount;
  }

  // Selection methods
  isSelected(finding: SecurityHubFinding): boolean {
    return this.selectedFindings.has(finding);
  }

  toggleSelection(finding: SecurityHubFinding): void {
    if (this.selectedFindings.has(finding)) {
      this.selectedFindings.delete(finding);
    } else {
      this.selectedFindings.add(finding);
    }
  }

  isAllSelected(): boolean {
    const currentFindings = this.filteredFindings$ ? [] : []; // Will be updated by subscription
    return currentFindings.length > 0 && this.selectedFindings.size === currentFindings.length;
  }

  isPartiallySelected(): boolean {
    return this.selectedFindings.size > 0 && !this.isAllSelected();
  }

  toggleAllSelection(): void {
    this.filteredFindings$.subscribe(findings => {
      if (this.isAllSelected()) {
        this.selectedFindings.clear();
      } else {
        findings.forEach(finding => this.selectedFindings.add(finding));
      }
    }).unsubscribe();
  }

  clearSelection(): void {
    this.selectedFindings.clear();
  }

  // Export methods
  exportFindings(format: 'csv' | 'json'): void {
    this.filteredFindings$.subscribe(findings => {
      if (format === 'csv') {
        this.exportAsCSV(findings);
      } else {
        this.exportAsJSON(findings);
      }
    }).unsubscribe();
  }

  exportSingleFinding(finding: SecurityHubFinding): void {
    this.exportAsJSON([finding]);
  }

  private exportAsCSV(findings: SecurityHubFinding[]): void {
    const headers = ['ID', 'Title', 'Severity', 'Status', 'Product', 'Account', 'Region', 'Updated', 'Created'];
    const csvContent = [
      headers.join(','),
      ...findings.map(f => [
        `"${f.Id}"`,
        `"${f.Title}"`,
        f.Severity.Label,
        f.WorkflowStatus,
        f.Product,
        f.AccountId,
        f.Region,
        f.UpdatedAt,
        f.CreatedAt
      ].join(','))
    ].join('\n');

    this.downloadFile(csvContent, 'security-hub-findings.csv', 'text/csv');
  }

  private exportAsJSON(findings: SecurityHubFinding[]): void {
    const jsonContent = JSON.stringify({
      exportedAt: new Date().toISOString(),
      count: findings.length,
      findings: findings
    }, null, 2);

    this.downloadFile(jsonContent, 'security-hub-findings.json', 'application/json');
  }

  private downloadFile(content: string, filename: string, contentType: string): void {
    const blob = new Blob([content], { type: contentType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    this.snackBar.open(`Exported ${filename}`, 'Close', { duration: 3000 });
  }

  // Bulk actions
  bulkUpdateStatus(newStatus: string): void {
    const selectedArray = Array.from(this.selectedFindings);
    if (selectedArray.length === 0) return;

    const updatePromises = selectedArray.map(finding => 
      this.findingsService.updateWorkflowStatus(finding.Id, newStatus).toPromise()
    );

    Promise.all(updatePromises).then(results => {
      const successCount = results.filter(r => r?.success).length;
      this.snackBar.open(
        `Updated ${successCount} of ${selectedArray.length} findings to ${newStatus}`,
        'Close',
        { duration: 5000 }
      );
      this.clearSelection();
      this.refreshFindings();
    }).catch(error => {
      console.error('Bulk update failed:', error);
      this.snackBar.open('Bulk update failed', 'Close', { duration: 5000 });
    });
  }

  openInAwsConsole(url: string): void {
    window.open(url, '_blank');
  }

  /**
   * Format session time for display
   */
  formatSessionTime(timestamp: string): string {
    try {
      const sessionTime = new Date(timestamp);
      const now = new Date();
      const diffMs = now.getTime() - sessionTime.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      
      if (diffMins < 1) {
        return 'Just now';
      } else if (diffMins < 60) {
        return `${diffMins}m ago`;
      } else {
        const diffHours = Math.floor(diffMins / 60);
        if (diffHours < 24) {
          return `${diffHours}h ago`;
        } else {
          return sessionTime.toLocaleDateString();
        }
      }
    } catch (error) {
      console.error('Error formatting session time:', error);
      return 'Unknown';
    }
  }
}