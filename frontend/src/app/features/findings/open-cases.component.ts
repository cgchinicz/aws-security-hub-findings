import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatBadgeModule } from '@angular/material/badge';
import { Router } from '@angular/router';
import { OpenCasesService, DynamoDbRecord } from '../../core/services/open-cases.service';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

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
    MatPaginatorModule,
    MatChipsModule,
    MatMenuModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatBadgeModule
  ],
  template: `
    <div class="aws-console-layout">
      <!-- Enhanced Header Section -->
      <div class="aws-console-header">
        <div class="header-content">
          <div class="header-title">
            <button mat-icon-button class="back-button" (click)="navigateBack()" matTooltip="Back to Findings">
              <mat-icon>arrow_back</mat-icon>
            </button>
            <div class="title-section">
              <div class="title-text">
                <h1>Open Cases</h1>
                <p class="subtitle">DynamoDB Records Management</p>
              </div>
              <div class="stats-chips" *ngIf="!(loading$ | async)">
                <mat-chip-set>
                  <mat-chip class="stats-chip">
                    <mat-icon matChipAvatar>folder_open</mat-icon>
                    {{ totalCases }} Cases
                  </mat-chip>
                  <mat-chip class="stats-chip" *ngIf="lastRefresh">
                    <mat-icon matChipAvatar>schedule</mat-icon>
                    {{ getTimeAgo(lastRefresh) }}
                  </mat-chip>
                </mat-chip-set>
              </div>
            </div>
          </div>
          <div class="header-actions">
            <button mat-raised-button class="aws-button secondary" (click)="refreshCases()" 
                    [disabled]="loading$ | async" matTooltip="Refresh data from DynamoDB">
              <mat-icon>refresh</mat-icon>
              Refresh
            </button>
            <button mat-button [matMenuTriggerFor]="exportMenu" class="aws-button secondary" 
                    [disabled]="!(cases$ | async)?.length" matTooltip="Export options">
              <mat-icon>download</mat-icon>
              Export
            </button>
            <mat-menu #exportMenu="matMenu">
              <button mat-menu-item (click)="exportData('csv')">
                <mat-icon>table_chart</mat-icon>
                Export as CSV
              </button>
              <button mat-menu-item (click)="exportData('json')">
                <mat-icon>code</mat-icon>
                Export as JSON
              </button>
            </mat-menu>
          </div>
        </div>
      </div>

      <div class="aws-console-content">
        <!-- Enhanced Search and Filter Section -->
        <div class="controls-section" *ngIf="!(loading$ | async) && (cases$ | async)?.length">
          <mat-card class="controls-card">
            <div class="controls-content">
              <mat-form-field appearance="outline" class="search-field">
                <mat-label>Search cases</mat-label>
                <input matInput (keyup)="applyFilter($event)" placeholder="Search by any field..." #searchInput>
                <mat-icon matSuffix>search</mat-icon>
              </mat-form-field>
              
              <div class="filter-controls">
                <mat-form-field appearance="outline" class="column-filter">
                  <mat-label>Show columns</mat-label>
                  <mat-select [value]="visibleColumns" (selectionChange)="updateVisibleColumns($event.value)" multiple>
                    <mat-option *ngFor="let column of allColumns" [value]="column">
                      {{ formatColumnHeader(column) }}
                    </mat-option>
                  </mat-select>
                </mat-form-field>
                
                <button mat-stroked-button (click)="resetFilters()" class="reset-button">
                  <mat-icon>clear</mat-icon>
                  Reset
                </button>
              </div>
            </div>
          </mat-card>
        </div>

        <!-- Enhanced Cases Table -->
        <div class="table-section" *ngIf="!(loading$ | async); else loadingTemplate">
          <mat-card class="table-card" *ngIf="dataSource.data.length; else noCasesTemplate">
            <div class="table-header">
              <h3>Cases Overview</h3>
              <div class="table-actions">
                <button mat-icon-button matTooltip="Refresh table" (click)="refreshCases()">
                  <mat-icon>refresh</mat-icon>
                </button>
                <button mat-icon-button [matMenuTriggerFor]="tableMenu" matTooltip="Table options">
                  <mat-icon>more_vert</mat-icon>
                </button>
                <mat-menu #tableMenu="matMenu">
                  <button mat-menu-item (click)="resetTable()">
                    <mat-icon>restore</mat-icon>
                    Reset table
                  </button>
                  <button mat-menu-item (click)="toggleDensity()">
                    <mat-icon>view_compact</mat-icon>
                    {{ isCompactView ? 'Normal' : 'Compact' }} view
                  </button>
                </mat-menu>
              </div>
            </div>
            
            <div class="table-container" [class.compact-view]="isCompactView">
              <table mat-table [dataSource]="dataSource" class="enhanced-data-table" matSort>
                
                <!-- Dynamic columns with enhanced styling -->
                <ng-container *ngFor="let column of visibleColumns; let i = index" [matColumnDef]="column">
                  <th mat-header-cell *matHeaderCellDef mat-sort-header class="enhanced-header">
                    <div class="header-content">
                      <span class="header-text">{{ formatColumnHeader(column) }}</span>
                      <mat-icon *ngIf="isFindingIdColumn(column)" class="primary-column-icon" matTooltip="Primary identifier">
                        key
                      </mat-icon>
                    </div>
                  </th>
                  <td mat-cell *matCellDef="let record" class="enhanced-cell" [class.primary-cell]="isFindingIdColumn(column)">
                    <!-- Enhanced clickable finding ID -->
                    <div *ngIf="isFindingIdColumn(column); else normalCell" class="finding-id-cell">
                      <button mat-button class="finding-id-button" 
                              [routerLink]="['/findings', record[column]]"
                              [matTooltip]="'View details: ' + formatCellValue(record[column])"
                              matTooltipPosition="above"
                              matTooltipClass="finding-id-tooltip">
                        <mat-icon>open_in_new</mat-icon>
                        <span>{{ formatCellValue(record[column]) }}</span>
                      </button>
                    </div>
                    <ng-template #normalCell>
                      <div class="cell-content" [matTooltip]="getCellTooltip(record[column])">
                        <span class="cell-value">{{ formatCellValue(record[column]) }}</span>
                        <mat-icon *ngIf="isJsonData(record[column])" class="json-icon" matTooltip="JSON data">
                          code
                        </mat-icon>
                      </div>
                    </ng-template>
                  </td>
                </ng-container>

                <tr mat-header-row *matHeaderRowDef="visibleColumns; sticky: true"></tr>
                <tr mat-row *matRowDef="let row; columns: visibleColumns;" 
                    class="enhanced-row" 
                    [class.highlighted-row]="isHighlightedRow(row)"></tr>
              </table>
            </div>
            
            <!-- Enhanced Paginator -->
            <mat-paginator #paginator
                          [pageSizeOptions]="[10, 25, 50, 100]"
                          [pageSize]="25"
                          showFirstLastButtons
                          class="enhanced-paginator">
            </mat-paginator>
          </mat-card>
        </div>

        <!-- Enhanced Loading Template -->
        <ng-template #loadingTemplate>
          <mat-card class="loading-card">
            <div class="loading-container">
              <div class="loading-content">
                <mat-spinner diameter="60" color="primary"></mat-spinner>
                <h3>Loading Open Cases</h3>
                <p>Fetching records from DynamoDB...</p>
                <div class="loading-progress">
                  <mat-chip-set>
                    <mat-chip class="loading-chip">
                      <mat-icon matChipAvatar>cloud_download</mat-icon>
                      Connecting to database
                    </mat-chip>
                  </mat-chip-set>
                </div>
              </div>
            </div>
          </mat-card>
        </ng-template>

        <!-- Enhanced No Cases Template -->
        <ng-template #noCasesTemplate>
          <mat-card class="no-cases-card">
            <div class="no-cases-content">
              <div class="no-cases-illustration">
                <mat-icon class="no-cases-icon">folder_open</mat-icon>
                <div class="illustration-bg"></div>
              </div>
              <h2>No Open Cases Found</h2>
              <p class="no-cases-description">
                There are currently no records in the DynamoDB table. 
                This could mean all cases have been resolved or no cases have been created yet.
              </p>
              <div class="no-cases-actions">
                <button mat-raised-button class="aws-button primary" (click)="refreshCases()">
                  <mat-icon>refresh</mat-icon>
                  Refresh Cases
                </button>
                <button mat-stroked-button class="aws-button secondary" (click)="navigateBack()">
                  <mat-icon>arrow_back</mat-icon>
                  Back to Findings
                </button>
              </div>
              <div class="help-section">
                <mat-chip-set>
                  <mat-chip class="help-chip">
                    <mat-icon matChipAvatar>help_outline</mat-icon>
                    Need help? Check the documentation
                  </mat-chip>
                </mat-chip-set>
              </div>
            </div>
          </mat-card>
        </ng-template>
      </div>
    </div>
  `,
  styles: [`
    .aws-console-layout {
      background-color: var(--aws-background);
      min-height: 100vh;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    }

    /* Enhanced Header Styling */
    .aws-console-header {
      background: linear-gradient(135deg, var(--aws-surface) 0%, #fafafa 100%);
      border-bottom: 2px solid var(--aws-border);
      padding: var(--spacing-lg) 0;
      box-shadow: var(--shadow-sm);
    }

    .header-content {
      max-width: 1400px;
      margin: 0 auto;
      padding: 0 var(--spacing-lg);
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: var(--spacing-lg);
    }

    .header-title {
      display: flex;
      align-items: flex-start;
      gap: var(--spacing-md);
      flex: 1;
    }

    .back-button {
      color: var(--aws-accent);
      background-color: rgba(255, 153, 0, 0.1);
      border-radius: 50%;
      transition: all 0.3s ease;
    }

    .back-button:hover {
      background-color: var(--aws-accent);
      color: white;
      transform: translateX(-2px);
    }

    .title-section {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-sm);
    }

    .title-text h1 {
      margin: 0;
      font-size: 28px;
      font-weight: 300;
      color: var(--aws-text-primary);
      letter-spacing: -0.5px;
    }

    .subtitle {
      margin: 0;
      color: var(--aws-text-secondary);
      font-size: 14px;
      font-weight: 400;
    }

    .stats-chips {
      margin-top: var(--spacing-xs);
    }

    .stats-chip {
      background-color: rgba(0, 115, 187, 0.1) !important;
      color: var(--aws-text-primary) !important;
      font-size: 12px !important;
      font-weight: 500 !important;
    }

    .header-actions {
      display: flex;
      gap: var(--spacing-sm);
      align-items: center;
    }

    /* Enhanced Content Layout */
    .aws-console-content {
      max-width: 1400px;
      margin: 0 auto;
      padding: var(--spacing-lg);
      display: flex;
      flex-direction: column;
      gap: var(--spacing-lg);
    }

    /* Enhanced Controls Section */
    .controls-section {
      animation: slideInFromTop 0.3s ease-out;
    }

    .controls-card {
      border: 1px solid var(--aws-border) !important;
      border-radius: var(--border-radius-lg) !important;
      box-shadow: var(--shadow-sm) !important;
      background: linear-gradient(135deg, var(--aws-surface) 0%, #fafafa 100%) !important;
    }

    .controls-content {
      padding: var(--spacing-lg);
      display: flex;
      gap: var(--spacing-lg);
      align-items: flex-end;
      flex-wrap: wrap;
    }

    .search-field {
      flex: 1;
      min-width: 300px;
    }

    .filter-controls {
      display: flex;
      gap: var(--spacing-md);
      align-items: flex-end;
    }

    .column-filter {
      min-width: 200px;
    }

    .reset-button {
      height: 56px;
      border-color: var(--aws-border) !important;
      color: var(--aws-text-secondary) !important;
    }

    /* Enhanced Table Section */
    .table-section {
      animation: slideInFromBottom 0.4s ease-out;
    }

    .table-card {
      border: 1px solid var(--aws-border) !important;
      border-radius: var(--border-radius-lg) !important;
      box-shadow: var(--shadow-md) !important;
      overflow: hidden;
    }

    .table-header {
      padding: var(--spacing-lg);
      background: linear-gradient(135deg, var(--aws-surface) 0%, #f8f9fa 100%);
      border-bottom: 1px solid var(--aws-border);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .table-header h3 {
      margin: 0;
      font-size: 18px;
      font-weight: 500;
      color: var(--aws-text-primary);
    }

    .table-actions {
      display: flex;
      gap: var(--spacing-xs);
    }

    .table-container {
      overflow-x: auto;
      max-height: 70vh;
      position: relative;
    }

    .table-container.compact-view .enhanced-data-table {
      .mat-mdc-header-cell,
      .mat-mdc-cell {
        padding: var(--spacing-xs) var(--spacing-sm) !important;
        font-size: 12px !important;
      }
    }

    /* Enhanced Data Table */
    .enhanced-data-table {
      width: 100%;
      background-color: var(--aws-surface);
      
      .mat-mdc-header-row {
        background: linear-gradient(135deg, #f8f9fa 0%, var(--aws-background) 100%);
        border-bottom: 2px solid var(--aws-accent);
        position: sticky;
        top: 0;
        z-index: 10;
      }

      .enhanced-header {
        color: var(--aws-text-primary) !important;
        font-weight: 600 !important;
        font-size: 13px !important;
        text-transform: uppercase !important;
        letter-spacing: 0.5px !important;
        padding: var(--spacing-md) var(--spacing-lg) !important;
        border-bottom: none !important;
        white-space: nowrap;
        position: relative;
      }

      .header-content {
        display: flex;
        align-items: center;
        gap: var(--spacing-xs);
      }

      .primary-column-icon {
        color: var(--aws-accent);
        font-size: 16px;
        width: 16px;
        height: 16px;
      }

      .enhanced-row {
        border-bottom: 1px solid var(--aws-border-light) !important;
        transition: all 0.2s ease !important;
        cursor: pointer;

        &:hover {
          background-color: var(--aws-hover) !important;
          box-shadow: inset 3px 0 0 var(--aws-accent);
        }

        &.highlighted-row {
          background-color: rgba(0, 115, 187, 0.05) !important;
          border-left: 3px solid var(--aws-accent);
        }
      }

      .enhanced-cell {
        color: var(--aws-text-primary) !important;
        font-size: 13px !important;
        padding: var(--spacing-md) var(--spacing-lg) !important;
        border-bottom: none !important;
        max-width: 300px;
        min-width: 120px;
        vertical-align: top;
        overflow: hidden;

        &.primary-cell {
          background-color: rgba(0, 115, 187, 0.02);
          border-left: 2px solid rgba(0, 115, 187, 0.2);
          max-width: 280px;
          min-width: 200px;
        }
      }
    }

    /* Enhanced Finding ID Button */
    .finding-id-cell {
      display: flex;
      align-items: center;
      width: 100%;
      max-width: 280px;
    }

    .finding-id-button {
      background: linear-gradient(135deg, #e6f3ff 0%, #cce7ff 100%) !important;
      border: 2px solid var(--aws-accent) !important;
      border-radius: var(--border-radius-md) !important;
      color: var(--aws-accent) !important;
      font-weight: 600 !important;
      padding: var(--spacing-sm) var(--spacing-md) !important;
      transition: all 0.3s ease !important;
      text-transform: none !important;
      font-size: 11px !important;
      min-height: 40px !important;
      max-height: 40px !important;
      width: 100% !important;
      max-width: 100% !important;
      display: flex !important;
      align-items: center !important;
      justify-content: flex-start !important;
      gap: var(--spacing-xs) !important;
      white-space: nowrap !important;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
      line-height: 1.2 !important;

      &:hover {
        background: var(--aws-accent) !important;
        color: white !important;
        transform: translateY(-1px);
        box-shadow: 0 4px 8px rgba(0, 115, 187, 0.3);
      }

      mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
        flex-shrink: 0;
      }

      span {
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
        flex: 1 !important;
        min-width: 0 !important;
      }
    }

    /* Enhanced Cell Content */
    .cell-content {
      display: flex;
      align-items: center;
      gap: var(--spacing-xs);
      word-wrap: break-word;
      overflow-wrap: break-word;
      max-height: 120px;
      overflow-y: auto;
      line-height: 1.4;
    }

    .cell-value {
      flex: 1;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 13px;
    }

    .json-icon {
      color: var(--aws-text-disabled);
      font-size: 16px;
      width: 16px;
      height: 16px;
      flex-shrink: 0;
    }

    /* Enhanced Paginator */
    .enhanced-paginator {
      border-top: 1px solid var(--aws-border);
      background: linear-gradient(135deg, #f8f9fa 0%, var(--aws-surface) 100%);
      
      .mat-mdc-paginator-range-label {
        color: var(--aws-text-secondary) !important;
        font-weight: 500 !important;
      }
    }

    /* Enhanced Loading State */
    .loading-card {
      border: 1px solid var(--aws-border) !important;
      border-radius: var(--border-radius-lg) !important;
      box-shadow: var(--shadow-md) !important;
    }

    .loading-container {
      display: flex;
      justify-content: center;
      align-items: center;
      padding: var(--spacing-xxl);
      min-height: 400px;
    }

    .loading-content {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--spacing-lg);
    }

    .loading-content h3 {
      margin: 0;
      color: var(--aws-text-primary);
      font-weight: 400;
      font-size: 20px;
    }

    .loading-content p {
      margin: 0;
      color: var(--aws-text-secondary);
      font-size: 14px;
    }

    .loading-progress {
      margin-top: var(--spacing-md);
    }

    .loading-chip {
      background-color: rgba(255, 153, 0, 0.1) !important;
      color: var(--aws-accent) !important;
      font-size: 12px !important;
    }

    /* Enhanced No Cases State */
    .no-cases-card {
      border: 2px dashed var(--aws-border) !important;
      border-radius: var(--border-radius-lg) !important;
      background: linear-gradient(135deg, var(--aws-surface) 0%, #fafafa 100%) !important;
      box-shadow: none !important;
    }

    .no-cases-content {
      text-align: center;
      padding: var(--spacing-xxl);
      max-width: 600px;
      margin: 0 auto;
    }

    .no-cases-illustration {
      position: relative;
      display: inline-block;
      margin-bottom: var(--spacing-lg);
    }

    .no-cases-icon {
      font-size: 80px !important;
      width: 80px !important;
      height: 80px !important;
      color: var(--aws-text-disabled);
      position: relative;
      z-index: 2;
    }

    .illustration-bg {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 120px;
      height: 120px;
      background: radial-gradient(circle, rgba(0, 115, 187, 0.1) 0%, transparent 70%);
      border-radius: 50%;
      z-index: 1;
    }

    .no-cases-content h2 {
      margin: 0 0 var(--spacing-md) 0;
      color: var(--aws-text-primary);
      font-weight: 400;
      font-size: 24px;
    }

    .no-cases-description {
      color: var(--aws-text-secondary);
      margin-bottom: var(--spacing-xl);
      line-height: 1.6;
      font-size: 14px;
    }

    .no-cases-actions {
      display: flex;
      gap: var(--spacing-md);
      justify-content: center;
      margin-bottom: var(--spacing-lg);
      flex-wrap: wrap;
    }

    .help-section {
      margin-top: var(--spacing-lg);
      padding-top: var(--spacing-lg);
      border-top: 1px solid var(--aws-border-light);
    }

    .help-chip {
      background-color: rgba(102, 102, 102, 0.1) !important;
      color: var(--aws-text-secondary) !important;
      font-size: 12px !important;
    }

    /* Animations */
    @keyframes slideInFromTop {
      from {
        opacity: 0;
        transform: translateY(-20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes slideInFromBottom {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    /* Responsive Design */
    @media (max-width: 1200px) {
      .aws-console-content {
        padding: var(--spacing-md);
      }

      .header-content {
        padding: 0 var(--spacing-md);
      }

      .controls-content {
        flex-direction: column;
        align-items: stretch;
      }

      .filter-controls {
        justify-content: flex-start;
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
        align-items: stretch;
      }

      .header-title {
        flex-direction: column;
        align-items: flex-start;
        gap: var(--spacing-sm);
      }

      .title-section {
        width: 100%;
      }

      .header-actions {
        justify-content: flex-start;
      }

      .controls-content {
        padding: var(--spacing-md);
      }

      .search-field {
        min-width: unset;
      }

      .filter-controls {
        flex-direction: column;
        align-items: stretch;
        gap: var(--spacing-sm);
      }

      .column-filter {
        min-width: unset;
      }

      .enhanced-data-table {
        .enhanced-header,
        .enhanced-cell {
          padding: var(--spacing-xs) var(--spacing-sm) !important;
          font-size: 12px !important;
        }
      }

      .cell-content {
        font-size: 12px;
        max-height: 80px;
      }

      .finding-id-button {
        font-size: 11px !important;
        padding: var(--spacing-xs) !important;
        min-height: 32px !important;
      }

      .no-cases-actions {
        flex-direction: column;
        align-items: center;
      }
    }

    @media (max-width: 480px) {
      .table-container {
        max-height: 60vh;
      }

      .no-cases-content {
        padding: var(--spacing-lg);
      }

      .no-cases-icon {
        font-size: 60px !important;
        width: 60px !important;
        height: 60px !important;
      }

      .illustration-bg {
        width: 90px;
        height: 90px;
      }
    }

    /* Enhanced Tooltips for Finding IDs */
    ::ng-deep .finding-id-tooltip {
      max-width: 500px !important;
      white-space: pre-wrap !important;
      word-break: break-all !important;
      font-family: 'Courier New', monospace !important;
      font-size: 11px !important;
      line-height: 1.3 !important;
    }
  `]
})
export class OpenCasesComponent implements OnInit, OnDestroy {
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  cases$: Observable<DynamoDbRecord[]>;
  loading$: Observable<boolean>;
  error$: Observable<string | null>;

  dataSource = new MatTableDataSource<DynamoDbRecord>([]);
  allColumns: string[] = [];
  visibleColumns: string[] = [];
  totalCases = 0;
  lastRefresh: Date | null = null;
  isCompactView = false;

  private destroy$ = new Subject<void>();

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
    this.refreshCases();
    this.setupDataSource();
    this.setupErrorHandling();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupDataSource(): void {
    this.cases$.pipe(takeUntil(this.destroy$)).subscribe(cases => {
      if (cases && cases.length > 0) {
        this.dataSource.data = cases;
        this.totalCases = cases.length;
        this.lastRefresh = new Date();
        
        // Determine columns dynamically
        const allKeys = new Set<string>();
        cases.forEach(record => {
          Object.keys(record).forEach(key => allKeys.add(key));
        });
        
        this.allColumns = Array.from(allKeys).sort();
        
        // Set initial visible columns (prioritize finding_id first)
        const findingIdColumns = this.allColumns.filter(col => this.isFindingIdColumn(col));
        const otherColumns = this.allColumns.filter(col => !this.isFindingIdColumn(col));
        this.visibleColumns = [...findingIdColumns, ...otherColumns.slice(0, 5)]; // Show first 6 columns by default
        
        // Setup sorting and pagination after data is loaded
        setTimeout(() => {
          if (this.sort) {
            this.dataSource.sort = this.sort;
          }
          if (this.paginator) {
            this.dataSource.paginator = this.paginator;
          }
        });
      } else {
        this.dataSource.data = [];
        this.totalCases = 0;
        this.allColumns = [];
        this.visibleColumns = [];
      }
    });
  }

  private setupErrorHandling(): void {
    this.error$.pipe(takeUntil(this.destroy$)).subscribe(error => {
      if (error) {
        this.snackBar.open(error, 'Close', {
          duration: 5000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  refreshCases(): void {
    this.openCasesService.refreshCases();
    this.snackBar.open('Refreshing cases...', '', {
      duration: 2000,
      panelClass: ['success-snackbar']
    });
  }

  navigateBack(): void {
    this.router.navigate(['/findings']);
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  updateVisibleColumns(selectedColumns: string[]): void {
    this.visibleColumns = selectedColumns;
  }

  resetFilters(): void {
    this.dataSource.filter = '';
    const searchInput = document.querySelector('input[matInput]') as HTMLInputElement;
    if (searchInput) {
      searchInput.value = '';
    }
    
    // Reset visible columns to default
    const findingIdColumns = this.allColumns.filter(col => this.isFindingIdColumn(col));
    const otherColumns = this.allColumns.filter(col => !this.isFindingIdColumn(col));
    this.visibleColumns = [...findingIdColumns, ...otherColumns.slice(0, 5)];
    
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  resetTable(): void {
    this.resetFilters();
    if (this.sort) {
      this.sort.active = '';
      this.sort.direction = '';
      this.sort._stateChanges.next();
    }
  }

  toggleDensity(): void {
    this.isCompactView = !this.isCompactView;
  }

  exportData(format: 'csv' | 'json'): void {
    const data = this.dataSource.filteredData;
    
    if (format === 'csv') {
      this.exportToCsv(data);
    } else {
      this.exportToJson(data);
    }
    
    this.snackBar.open(`Data exported as ${format.toUpperCase()}`, 'Close', {
      duration: 3000,
      panelClass: ['success-snackbar']
    });
  }

  private exportToCsv(data: DynamoDbRecord[]): void {
    if (data.length === 0) return;
    
    const headers = this.visibleColumns;
    const csvContent = [
      headers.join(','),
      ...data.map(row => 
        headers.map(header => {
          const value = row[header];
          const formattedValue = this.formatCellValue(value);
          return `"${formattedValue.replace(/"/g, '""')}"`;
        }).join(',')
      )
    ].join('\n');
    
    this.downloadFile(csvContent, 'open-cases.csv', 'text/csv');
  }

  private exportToJson(data: DynamoDbRecord[]): void {
    const jsonContent = JSON.stringify(data, null, 2);
    this.downloadFile(jsonContent, 'open-cases.json', 'application/json');
  }

  private downloadFile(content: string, filename: string, contentType: string): void {
    const blob = new Blob([content], { type: contentType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  isFindingIdColumn(column: string): boolean {
    const findingIdColumns = ['finding_id', 'findingId', 'Finding_Id', 'FINDING_ID', 'id', 'ID'];
    return findingIdColumns.includes(column);
  }

  isHighlightedRow(row: DynamoDbRecord): boolean {
    // Highlight rows with specific criteria (e.g., recent updates, high priority)
    return false; // Implement your logic here
  }

  isJsonData(value: any): boolean {
    return typeof value === 'object' && value !== null;
  }

  getCellTooltip(value: any): string {
    if (this.isJsonData(value)) {
      return JSON.stringify(value, null, 2);
    }
    return this.formatCellValue(value);
  }

  getTimeAgo(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  }

  formatColumnHeader(column: string): string {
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
    
    const stringValue = String(value);
    
    // For very long strings (like finding IDs), don't truncate in the button
    // The CSS will handle the overflow with ellipsis
    if (typeof value === 'string' && value.length > 200 && !this.isLikelyFindingId(value)) {
      return stringValue.substring(0, 200) + '...';
    }
    
    return stringValue;
  }

  private isLikelyFindingId(value: string): boolean {
    // Check if the value looks like a finding ID (contains specific patterns)
    return value.includes('arn:aws:securityhub') || 
           value.includes('finding') || 
           value.length < 300; // Most finding IDs are under 300 chars
  }
}