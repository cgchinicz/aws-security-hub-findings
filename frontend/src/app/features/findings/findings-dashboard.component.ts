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
    MatExpansionModule
  ],
  template: `
    <div class="dashboard-container">
      <mat-card class="header-card">
        <mat-card-header>
          <mat-card-title>Security Hub Findings</mat-card-title>
          <mat-card-subtitle>Real-time security findings from AWS Security Hub</mat-card-subtitle>
        </mat-card-header>
        <mat-card-actions>
          <button mat-raised-button color="primary" (click)="refreshFindings()" [disabled]="loading$ | async">
            <mat-icon>refresh</mat-icon>
            Refresh
          </button>
        </mat-card-actions>
      </mat-card>

      <!-- Filters Section -->
      <mat-card class="filters-card">
        <mat-expansion-panel [expanded]="filtersExpanded">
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
            <div class="filter-section">
              <h4>Severity</h4>
              <div class="severity-filters">
                <mat-checkbox 
                  *ngFor="let severity of availableSeverities" 
                  [checked]="selectedSeverities.has(severity)"
                  (change)="onSeverityFilterChange(severity, $event.checked)"
                  [class]="'severity-checkbox-' + severity.toLowerCase()">
                  {{ severity }}
                </mat-checkbox>
              </div>
              <div class="filter-actions">
                <button mat-button (click)="selectAllSeverities()">Select All</button>
                <button mat-button (click)="clearAllSeverities()">Clear All</button>
              </div>
            </div>
          </div>
        </mat-expansion-panel>
      </mat-card>

      <div class="content" *ngIf="!(loading$ | async); else loadingTemplate">
        <div class="findings-table" *ngIf="(filteredFindings$ | async)?.length; else noFindingsTemplate">
          <table mat-table [dataSource]="(filteredFindings$ | async) || []" class="findings-table">
            <!-- Title Column -->
            <ng-container matColumnDef="title">
              <th mat-header-cell *matHeaderCellDef>Finding</th>
              <td mat-cell *matCellDef="let finding" class="title-cell">
                <div class="finding-title" (click)="viewFinding(finding.Id)">
                  {{ finding.Title }}
                </div>
                <div class="finding-description">{{ finding.Description | slice:0:100 }}...</div>
              </td>
            </ng-container>

            <!-- Severity Column -->
            <ng-container matColumnDef="severity">
              <th mat-header-cell *matHeaderCellDef>Severity</th>
              <td mat-cell *matCellDef="let finding">
                <mat-chip [class]="'severity-' + finding.Severity.Label.toLowerCase()">
                  {{ finding.Severity.Label }}
                </mat-chip>
              </td>
            </ng-container>

            <!-- Product Column -->
            <ng-container matColumnDef="product">
              <th mat-header-cell *matHeaderCellDef>Product</th>
              <td mat-cell *matCellDef="let finding">{{ finding.Product }}</td>
            </ng-container>

            <!-- Status Column -->
            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Status</th>
              <td mat-cell *matCellDef="let finding">
                <mat-chip [class]="'status-' + finding.WorkflowStatus.toLowerCase()">
                  {{ finding.WorkflowStatus }}
                </mat-chip>
              </td>
            </ng-container>

            <!-- Updated Column -->
            <ng-container matColumnDef="updated">
              <th mat-header-cell *matHeaderCellDef>Updated</th>
              <td mat-cell *matCellDef="let finding">{{ finding.UpdatedAt }}</td>
            </ng-container>

            <!-- Actions Column -->
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef>Actions</th>
              <td mat-cell *matCellDef="let finding" class="actions-cell">
                <button mat-icon-button (click)="viewFinding(finding.Id)" matTooltip="View Details">
                  <mat-icon>visibility</mat-icon>
                </button>
                <button mat-icon-button [matMenuTriggerFor]="workflowMenu" matTooltip="Update Workflow Status">
                  <mat-icon>edit</mat-icon>
                </button>
                <mat-menu #workflowMenu="matMenu">
                  <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'NEW')" 
                          [disabled]="finding.WorkflowStatus === 'NEW'">
                    <mat-icon>fiber_new</mat-icon>
                    <span>New</span>
                  </button>
                  <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'NOTIFIED')"
                          [disabled]="finding.WorkflowStatus === 'NOTIFIED'">
                    <mat-icon>notifications</mat-icon>
                    <span>Notified</span>
                  </button>
                  <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'SUPPRESSED')"
                          [disabled]="finding.WorkflowStatus === 'SUPPRESSED'">
                    <mat-icon>visibility_off</mat-icon>
                    <span>Suppressed</span>
                  </button>
                  <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'RESOLVED')"
                          [disabled]="finding.WorkflowStatus === 'RESOLVED'">
                    <mat-icon>check_circle</mat-icon>
                    <span>Resolved</span>
                  </button>
                </mat-menu>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;" class="finding-row"></tr>
          </table>
        </div>
      </div>

      <ng-template #loadingTemplate>
        <div class="loading-container">
          <mat-spinner diameter="50"></mat-spinner>
          <p>Loading security findings...</p>
        </div>
      </ng-template>

      <ng-template #noFindingsTemplate>
        <mat-card class="no-findings-card">
          <mat-card-content>
            <div class="no-findings-content">
              <mat-icon class="no-findings-icon">security</mat-icon>
              <h3>No Security Findings</h3>
              <p>No security findings were found. This could mean:</p>
              <ul>
                <li>Your AWS account has no active security findings</li>
                <li>All findings have been resolved</li>
                <li>You may not have access to view findings</li>
              </ul>
              <button mat-raised-button color="primary" (click)="refreshFindings()">
                <mat-icon>refresh</mat-icon>
                Refresh
              </button>
            </div>
          </mat-card-content>
        </mat-card>
      </ng-template>
    </div>
  `,
  styles: [`
    .dashboard-container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 20px;
    }

    .header-card {
      margin-bottom: 20px;
    }

    .filters-card {
      margin-bottom: 20px;
    }

    .filters-content {
      padding: 16px 0;
    }

    .filter-section {
      margin-bottom: 16px;
    }

    .filter-section h4 {
      margin: 0 0 12px 0;
      color: #333;
      font-weight: 500;
    }

    .severity-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 12px;
    }

    .severity-checkbox-critical .mat-checkbox-checked .mat-checkbox-background {
      background-color: #f44336;
    }

    .severity-checkbox-high .mat-checkbox-checked .mat-checkbox-background {
      background-color: #ff9800;
    }

    .severity-checkbox-medium .mat-checkbox-checked .mat-checkbox-background {
      background-color: #ffeb3b;
    }

    .severity-checkbox-low .mat-checkbox-checked .mat-checkbox-background {
      background-color: #4caf50;
    }

    .severity-checkbox-informational .mat-checkbox-checked .mat-checkbox-background {
      background-color: #2196f3;
    }

    .filter-actions {
      display: flex;
      gap: 8px;
    }

    .filter-actions button {
      font-size: 12px;
    }

    .findings-table {
      width: 100%;
      background: white;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }

    .title-cell {
      max-width: 300px;
    }

    .finding-title {
      font-weight: 500;
      cursor: pointer;
      color: #1976d2;
    }

    .finding-title:hover {
      text-decoration: underline;
    }

    .finding-description {
      font-size: 12px;
      color: #666;
      margin-top: 4px;
    }

    .finding-row:hover {
      background-color: #f5f5f5;
    }

    .severity-critical {
      background-color: #f44336;
      color: white;
    }

    .severity-high {
      background-color: #ff9800;
      color: white;
    }

    .severity-medium {
      background-color: #ffeb3b;
      color: black;
    }

    .severity-low {
      background-color: #4caf50;
      color: white;
    }

    .status-new {
      background-color: #2196f3;
      color: white;
    }

    .status-notified {
      background-color: #ff9800;
      color: white;
    }

    .status-resolved {
      background-color: #4caf50;
      color: white;
    }

    .status-suppressed {
      background-color: #9e9e9e;
      color: white;
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 40px;
    }

    .loading-container p {
      margin-top: 16px;
    }

    .no-findings-card {
      margin-top: 20px;
    }

    .no-findings-content {
      text-align: center;
      padding: 40px;
    }

    .no-findings-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      color: #666;
      margin-bottom: 16px;
    }

    .no-findings-content h3 {
      margin: 16px 0;
    }

    .no-findings-content ul {
      text-align: left;
      display: inline-block;
      margin: 16px 0;
    }

    .actions-cell {
      white-space: nowrap;
    }

    .actions-cell button {
      margin-right: 4px;
    }
  `]
})
export class FindingsDashboardComponent implements OnInit, OnDestroy {
  findings$: Observable<SecurityHubFinding[]>;
  filteredFindings$: Observable<SecurityHubFinding[]>;
  loading$: Observable<boolean>;
  error$: Observable<string | null>;

  displayedColumns: string[] = ['title', 'severity', 'product', 'status', 'updated', 'actions'];

  // Filter state
  availableSeverities: string[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'];
  selectedSeverities: Set<string> = new Set(this.availableSeverities);
  filtersExpanded: boolean = false;
  
  private severityFilter$ = new BehaviorSubject<Set<string>>(this.selectedSeverities);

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
      this.severityFilter$
    ]).pipe(
      map(([findings, selectedSeverities]) => {
        if (!findings) return [];
        
        return findings.filter(finding => {
          // Normalize severity for comparison (handle case variations)
          const findingSeverity = finding.Severity?.Label?.toUpperCase() || '';
          return selectedSeverities.has(findingSeverity);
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
    const totalSeverities = this.availableSeverities.length;
    
    if (severityCount === 0) {
      return 'No filters active (no results will be shown)';
    } else if (severityCount === totalSeverities) {
      return 'All severities selected';
    } else {
      return `${severityCount} of ${totalSeverities} severities selected`;
    }
  }
}