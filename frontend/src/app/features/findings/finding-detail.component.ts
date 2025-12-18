import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FindingsService, SecurityHubFinding } from '../../core/services/findings.service';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-finding-detail',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatMenuModule,
    MatSnackBarModule
  ],
  template: `
    <div class="detail-container" *ngIf="finding$ | async as finding; else loadingTemplate">
      <div class="header-actions">
        <button mat-button (click)="goBack()">
          <mat-icon>arrow_back</mat-icon>
          Back to Findings
        </button>
      </div>

      <mat-card class="finding-card">
        <mat-card-header>
          <mat-card-title>{{ finding.Title }}</mat-card-title>
          <mat-card-subtitle>Finding ID: {{ finding.Id }}</mat-card-subtitle>
        </mat-card-header>

        <mat-card-actions>
          <button mat-raised-button color="primary" [matMenuTriggerFor]="workflowMenu">
            <mat-icon>edit</mat-icon>
            Update Workflow Status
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
        </mat-card-actions>

        <mat-card-content>
          <div class="finding-details">
            <!-- Status and Severity -->
            <div class="detail-row">
              <div class="detail-item">
                <label>Severity:</label>
                <mat-chip [class]="'severity-' + finding.Severity.Label.toLowerCase()">
                  {{ finding.Severity.Label }}
                </mat-chip>
              </div>
              <div class="detail-item">
                <label>Status:</label>
                <mat-chip [class]="'status-' + finding.WorkflowStatus.toLowerCase()">
                  {{ finding.WorkflowStatus }}
                </mat-chip>
              </div>
              <div class="detail-item">
                <label>Compliance:</label>
                <mat-chip [class]="'compliance-' + finding.ComplianceStatus.toLowerCase()">
                  {{ finding.ComplianceStatus }}
                </mat-chip>
              </div>
            </div>

            <!-- Basic Information -->
            <div class="detail-section">
              <h3>Basic Information</h3>
              <div class="detail-grid">
                <div class="detail-item">
                  <label>Product:</label>
                  <span>{{ finding.Product }}</span>
                </div>
                <div class="detail-item">
                  <label>Region:</label>
                  <span>{{ finding.Region }}</span>
                </div>
                <div class="detail-item">
                  <label>Account ID:</label>
                  <span>{{ finding.AccountId }}</span>
                </div>
                <div class="detail-item">
                  <label>Record State:</label>
                  <span>{{ finding.RecordState }}</span>
                </div>
                <div class="detail-item">
                  <label>Created:</label>
                  <span>{{ finding.CreatedAt }}</span>
                </div>
                <div class="detail-item">
                  <label>Updated:</label>
                  <span>{{ finding.UpdatedAt }}</span>
                </div>
              </div>
            </div>

            <!-- Description -->
            <div class="detail-section">
              <h3>Description</h3>
              <p class="description">{{ finding.Description }}</p>
            </div>

            <!-- Primary Resource -->
            <div class="detail-section">
              <h3>Primary Resource</h3>
              <div class="resource-info">
                <mat-icon>cloud</mat-icon>
                <span>{{ finding.Resource }}</span>
              </div>
            </div>

            <!-- All Resources -->
            <div class="detail-section" *ngIf="finding.Resources?.length">
              <h3>All Resources ({{ finding.Resources.length }})</h3>
              <div class="resources-list">
                <mat-card *ngFor="let resource of finding.Resources" class="resource-card">
                  <mat-card-content>
                    <div class="resource-header">
                      <strong>{{ resource.Type }}</strong>
                      <mat-chip class="region-chip">{{ resource.Region }}</mat-chip>
                    </div>
                    <div class="resource-id">{{ resource.Id }}</div>
                  </mat-card-content>
                </mat-card>
              </div>
            </div>

            <!-- Remediation -->
            <div class="detail-section" *ngIf="finding.Remediation?.Available">
              <h3>Remediation</h3>
              <mat-card class="remediation-card">
                <mat-card-content>
                  <p *ngIf="finding.Remediation.Text">{{ finding.Remediation.Text }}</p>
                  <div class="remediation-actions" *ngIf="finding.Remediation.Url">
                    <button mat-raised-button color="primary" (click)="openRemediationUrl(finding.Remediation.Url)">
                      <mat-icon>open_in_new</mat-icon>
                      View Remediation Guide
                    </button>
                  </div>
                </mat-card-content>
              </mat-card>
            </div>
          </div>
        </mat-card-content>
      </mat-card>
    </div>

    <ng-template #loadingTemplate>
      <div class="loading-container">
        <mat-spinner diameter="50"></mat-spinner>
        <p>Loading finding details...</p>
      </div>
    </ng-template>
  `,
  styles: [`
    .detail-container {
      max-width: 1000px;
      margin: 0 auto;
      padding: 20px;
    }

    .header-actions {
      margin-bottom: 20px;
    }

    .finding-card {
      margin-bottom: 20px;
    }

    .finding-details {
      margin-top: 16px;
    }

    .detail-row {
      display: flex;
      gap: 16px;
      margin-bottom: 24px;
      flex-wrap: wrap;
    }

    .detail-section {
      margin-bottom: 32px;
    }

    .detail-section h3 {
      margin-bottom: 16px;
      color: #333;
      border-bottom: 1px solid #eee;
      padding-bottom: 8px;
    }

    .detail-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 16px;
    }

    .detail-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .detail-item label {
      font-weight: 500;
      color: #666;
      font-size: 14px;
    }

    .detail-item span {
      font-size: 16px;
    }

    .description {
      line-height: 1.6;
      color: #333;
      background-color: #f9f9f9;
      padding: 16px;
      border-radius: 4px;
      border-left: 4px solid #2196f3;
    }

    .resource-info {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px;
      background-color: #f5f5f5;
      border-radius: 4px;
      font-family: monospace;
    }

    .resources-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .resource-card {
      background-color: #fafafa;
    }

    .resource-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }

    .resource-id {
      font-family: monospace;
      font-size: 12px;
      color: #666;
      word-break: break-all;
    }

    .region-chip {
      font-size: 11px;
      min-height: 20px;
      line-height: 20px;
    }

    .remediation-card {
      background-color: #e8f5e8;
      border-left: 4px solid #4caf50;
    }

    .remediation-actions {
      margin-top: 16px;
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

    /* Severity chips */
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

    /* Status chips */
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

    /* Compliance chips */
    .compliance-passed {
      background-color: #4caf50;
      color: white;
    }

    .compliance-failed {
      background-color: #f44336;
      color: white;
    }

    .compliance-warning {
      background-color: #ff9800;
      color: white;
    }

    .compliance-not_available {
      background-color: #9e9e9e;
      color: white;
    }
  `]
})
export class FindingDetailComponent implements OnInit {
  finding$: Observable<SecurityHubFinding | undefined>;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private findingsService: FindingsService,
    private snackBar: MatSnackBar
  ) {
    this.finding$ = new Observable();
  }

  ngOnInit(): void {
    const findingId = this.route.snapshot.paramMap.get('id');
    if (findingId) {
      this.finding$ = this.findingsService.getFindingById(findingId);
    }
  }

  goBack(): void {
    this.router.navigate(['/findings']);
  }

  openRemediationUrl(url: string): void {
    window.open(url, '_blank');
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
          // Refresh the finding data
          this.ngOnInit();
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
}