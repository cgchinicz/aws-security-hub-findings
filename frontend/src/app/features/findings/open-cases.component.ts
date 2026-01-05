import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatTableModule } from '@angular/material/table';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSortModule } from '@angular/material/sort';
import { MatPaginatorModule } from '@angular/material/paginator';
import { Router } from '@angular/router';
import { OpenCasesService, DynamoDbRecord } from '../../core/services/open-cases.service';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-open-cases',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatTableModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule,
    MatSortModule,
    MatPaginatorModule
  ],
  template: `
    <div class="aws-console-layout">
      <!-- Header Section -->
      <div class="aws-console-header">
        <div class="header-content">
          <div class="header-title">
            <button mat-icon-button class="back-button" (click)="navigateBack()" matTooltip="Back to Findings">
              <mat-icon>arrow_back</mat-icon>
            </button>
            <div class="title-text">
              <h1>Open Cases</h1>
              <p class="subtitle">All records from DynamoDB table</p>
            </div>
          </div>
          <div class="header-actions">
            <button mat-raised-button class="aws-button secondary" (click)="refreshCases()" [disabled]="loading$ | async">
              <mat-icon>refresh</mat-icon>
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div class="aws-console-content">
        <!-- Cases Table -->
        <div class="aws-console-table" *ngIf="!(loading$ | async); else loadingTemplate">
          <div class="table-container" *ngIf="(cases$ | async)?.length; else noCasesTemplate">
            <table mat-table [dataSource]="(cases$ | async) || []" class="aws-data-table" matSort>
              
              <!-- Dynamic columns based on DynamoDB structure -->
              <ng-container *ngFor="let column of displayedColumns; let i = index" [matColumnDef]="column">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>
                  {{ formatColumnHeader(column) }}
                </th>
                <td mat-cell *matCellDef="let record" class="data-cell">
                  <!-- Make first column (finding_id) clickable -->
                  <a *ngIf="i === 0; else normalCell" 
                     [routerLink]="['/findings', record[column]]"
                     style="color: #0073bb; text-decoration: underline; cursor: pointer; font-weight: bold;">
                    {{ formatCellValue(record[column]) }}
                  </a>
                  <ng-template #normalCell>
                    <div class="cell-content">
                      {{ formatCellValue(record[column]) }}
                    </div>
                  </ng-template>
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
              <tr mat-row *matRowDef="let row; columns: displayedColumns;" class="case-row"></tr>
            </table>
          </div>
        </div>

        <ng-template #loadingTemplate>
          <div class="loading-container">
            <mat-spinner diameter="50"></mat-spinner>
            <p>Loading open cases...</p>
          </div>
        </ng-template>

        <ng-template #noCasesTemplate>
          <div class="aws-info-card no-cases-card">
            <div class="no-cases-content">
              <mat-icon class="no-cases-icon">folder_open</mat-icon>
              <h3>No Open Cases</h3>
              <p>No records found in the DynamoDB table.</p>
              <div class="no-cases-actions">
                <button mat-raised-button class="aws-button primary" (click)="refreshCases()">
                  <mat-icon>refresh</mat-icon>
                  Refresh Cases
                </button>
                <button mat-button class="aws-button secondary" (click)="navigateBack()">
                  <mat-icon>arrow_back</mat-icon>
                  Back to Findings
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

    .header-title {
      display: flex;
      align-items: center;
      gap: var(--spacing-md);
    }

    .back-button {
      color: var(--aws-accent);
    }

    .title-text h1 {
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

    .aws-console-table {
      background-color: var(--aws-surface);
      border: 1px solid var(--aws-border);
      border-radius: var(--border-radius-lg);
      overflow: hidden;
      box-shadow: var(--shadow-sm);
    }

    .table-container {
      overflow-x: auto;
      max-height: 70vh;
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
        white-space: nowrap;
      }

      .mat-mdc-row {
        border-bottom: 1px solid var(--aws-border-light);
        transition: background-color 0.2s ease;

        &:hover {
          background-color: var(--aws-hover);
        }
      }

      .mat-mdc-cell {
        color: var(--aws-text-primary);
        font-size: 13px;
        padding: var(--spacing-sm) var(--spacing-md);
        border-bottom: none;
        max-width: 300px;
      }
    }

    .data-cell {
      vertical-align: top;
    }

    .cell-content {
      word-wrap: break-word;
      overflow-wrap: break-word;
      max-height: 100px;
      overflow-y: auto;
      font-family: 'Courier New', monospace;
      font-size: 12px;
      line-height: 1.4;
    }

    .clickable-finding-id {
      cursor: pointer !important;
      color: #0073bb !important;
      text-decoration: underline !important;
      transition: all 0.2s ease;
      font-weight: 600 !important;
      background-color: #e6f3ff !important;
      padding: 4px 8px !important;
      border-radius: 4px !important;
      border: 2px solid #0073bb !important;
    }

    .clickable-finding-id:hover {
      color: white !important;
      background-color: #0073bb !important;
      transform: scale(1.05);
    }

    .debug-column {
      border: 1px solid transparent;
    }

    .debug-column[data-column="finding_id"] {
      border: 2px solid red !important;
      background-color: yellow !important;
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

    .no-cases-card {
      text-align: center;
      padding: var(--spacing-xxl);
    }

    .no-cases-content {
      max-width: 500px;
      margin: 0 auto;
    }

    .no-cases-icon {
      font-size: 64px;
      width: 64px;
      height: 64px;
      color: var(--aws-text-disabled);
      margin-bottom: var(--spacing-md);
    }

    .no-cases-content h3 {
      margin: var(--spacing-md) 0;
      color: var(--aws-text-primary);
    }

    .no-cases-content p {
      color: var(--aws-text-secondary);
      margin-bottom: var(--spacing-lg);
    }

    .no-cases-actions {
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
      }
    }

    @media (max-width: 768px) {
      .aws-console-content {
        padding: var(--spacing-sm);
      }

      .header-content {
        padding: 0 var(--spacing-sm);
        flex-direction: column;
        gap: var(--spacing-md);
        align-items: flex-start;
      }

      .header-title {
        flex-direction: column;
        align-items: flex-start;
        gap: var(--spacing-sm);
      }

      .aws-data-table {
        .mat-mdc-header-cell,
        .mat-mdc-cell {
          padding: var(--spacing-xs) var(--spacing-sm);
          font-size: 11px;
        }
      }

      .cell-content {
        font-size: 11px;
        max-height: 60px;
      }
    }
  `]
})
export class OpenCasesComponent implements OnInit, OnDestroy {
  cases$: Observable<DynamoDbRecord[]>;
  loading$: Observable<boolean>;
  error$: Observable<string | null>;

  displayedColumns: string[] = [];

  constructor(
    private openCasesService: OpenCasesService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {
    this.cases$ = this.openCasesService.cases$;
    this.loading$ = this.openCasesService.loading$;
    this.error$ = this.openCasesService.error$;
  }

  ngOnInit(): void {
    // Load cases and determine columns
    this.refreshCases();

    // Subscribe to cases to determine columns dynamically
    this.cases$.subscribe(cases => {
      if (cases && cases.length > 0) {
        // Get all unique keys from all records
        const allKeys = new Set<string>();
        cases.forEach(record => {
          Object.keys(record).forEach(key => allKeys.add(key));
        });
        this.displayedColumns = Array.from(allKeys).sort();
        
        // Debug: Log the columns and check for finding_id
        console.log('🔍 DEBUG: Available columns:', this.displayedColumns);
        console.log('🔍 DEBUG: Has finding_id column:', this.displayedColumns.includes('finding_id'));
        console.log('🔍 DEBUG: Sample record:', cases[0]);
        console.log('🔍 DEBUG: Finding ID columns detected:', 
          this.displayedColumns.filter(col => this.isFindingIdColumn(col)));
      }
    });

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
    // Clean up if needed
  }

  refreshCases(): void {
    this.openCasesService.refreshCases();
  }

  navigateBack(): void {
    this.router.navigate(['/findings']);
  }

  navigateToFinding(findingId: string): void {
    console.log('🔍 DEBUG: Navigate called with:', findingId);
    
    // Show alert for debugging
    alert(`Clicked Finding ID: ${findingId}\nWill navigate to: /findings/${findingId}`);
    
    if (findingId && findingId.trim()) {
      console.log('🔍 DEBUG: Navigating to /findings/' + findingId);
      // Navigate to the finding detail page
      this.router.navigate(['/findings', findingId]);
    } else {
      console.log('🔍 DEBUG: Invalid finding ID:', findingId);
    }
  }

  testClick(): void {
    alert('Test button clicked! This means the new version is loaded.');
    console.log('🔍 DEBUG: Test button clicked');
  }

  isFindingIdColumn(column: string): boolean {
    // Check for various possible finding ID column names
    const findingIdColumns = ['finding_id', 'findingId', 'Finding_Id', 'FINDING_ID'];
    const isMatch = findingIdColumns.includes(column);
    console.log(`🔍 DEBUG: Checking column "${column}" - is finding ID: ${isMatch}`);
    return isMatch;
  }

  formatColumnHeader(column: string): string {
    // Convert camelCase or snake_case to Title Case
    return column
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  }

  formatCellValue(value: any): string {
    if (value === null || value === undefined) {
      return '—';
    }
    
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    
    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }
    
    return String(value);
  }
}