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
          <button mat-raised-button color="accent" *ngIf="finding.SourceUrl" (click)="openSourceUrl(finding.SourceUrl)">
            <mat-icon>open_in_new</mat-icon>
            View in AWS Console
          </button>
          <button mat-raised-button (click)="downloadFindingAsJson(finding)">
            <mat-icon>download</mat-icon>
            Download JSON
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
                <div class="detail-item" *ngIf="finding.AwsAccountName">
                  <label>Account Name:</label>
                  <span>{{ finding.AwsAccountName }}</span>
                </div>
                <div class="detail-item" *ngIf="finding.CompanyName">
                  <label>Company:</label>
                  <span>{{ finding.CompanyName }}</span>
                </div>
                <div class="detail-item">
                  <label>Record State:</label>
                  <span>{{ finding.RecordState }}</span>
                </div>
                <div class="detail-item" *ngIf="finding.WorkflowState">
                  <label>Workflow State:</label>
                  <span>{{ finding.WorkflowState }}</span>
                </div>
                <div class="detail-item">
                  <label>Created:</label>
                  <span>{{ finding.CreatedAt }}</span>
                </div>
                <div class="detail-item">
                  <label>Updated:</label>
                  <span>{{ finding.UpdatedAt }}</span>
                </div>
                <div class="detail-item" *ngIf="finding.ProcessedAt">
                  <label>Processed:</label>
                  <span>{{ finding.ProcessedAt }}</span>
                </div>
              </div>
            </div>

            <!-- Technical Details -->
            <div class="detail-section">
              <h3>Technical Details</h3>
              <div class="detail-grid">
                <div class="detail-item" *ngIf="finding.GeneratorId">
                  <label>Generator ID:</label>
                  <span class="monospace">{{ finding.GeneratorId }}</span>
                </div>
                <div class="detail-item" *ngIf="finding.ProductArn">
                  <label>Product ARN:</label>
                  <span class="monospace">{{ finding.ProductArn }}</span>
                </div>
                <div class="detail-item" *ngIf="finding.SchemaVersion">
                  <label>Schema Version:</label>
                  <span>{{ finding.SchemaVersion }}</span>
                </div>
              </div>
            </div>

            <!-- Finding Types -->
            <div class="detail-section" *ngIf="finding.Types?.length">
              <h3>Finding Types</h3>
              <div class="types-list">
                <mat-chip *ngFor="let type of finding.Types" class="type-chip">
                  {{ type }}
                </mat-chip>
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
                    
                    <!-- Resource Tags -->
                    <div class="resource-tags" *ngIf="resource.Tags && objectKeys(resource.Tags).length > 0">
                      <h4>Tags:</h4>
                      <div class="tags-grid">
                        <mat-chip *ngFor="let tag of objectKeys(resource.Tags)" class="tag-chip">
                          {{ tag }}: {{ resource.Tags[tag] }}
                        </mat-chip>
                      </div>
                    </div>
                    
                    <!-- Resource Details -->
                    <div class="resource-details" *ngIf="resource.Details && objectKeys(resource.Details).length > 0">
                      <h4>Details:</h4>
                      <div class="resource-details-list">
                        <div *ngFor="let detail of getResourceDetails(resource.Details)" class="resource-detail-item">
                          <div class="resource-detail-label">{{ formatResourceDetailKey(detail.key) }}:</div>
                          <div class="resource-detail-value">{{ formatDetailValue(detail.value) }}</div>
                        </div>
                      </div>
                    </div>
                  </mat-card-content>
                </mat-card>
              </div>
            </div>

            <!-- Finding Provider Fields -->
            <div class="detail-section" *ngIf="finding.FindingProviderFields && hasContent(finding.FindingProviderFields)">
              <h3>Finding Provider Information</h3>
              <mat-card class="provider-card">
                <mat-card-content>
                  <div class="provider-details">
                    <div *ngIf="finding.FindingProviderFields.Types?.length" class="provider-item">
                      <label>Provider Types:</label>
                      <div class="types-list">
                        <mat-chip *ngFor="let type of finding.FindingProviderFields.Types" class="provider-type-chip">
                          {{ type }}
                        </mat-chip>
                      </div>
                    </div>
                    <div *ngIf="finding.FindingProviderFields.Severity" class="provider-item">
                      <label>Provider Severity:</label>
                      <div class="severity-details">
                        <span *ngIf="finding.FindingProviderFields.Severity.Label">
                          Label: {{ finding.FindingProviderFields.Severity.Label }}
                        </span>
                        <span *ngIf="finding.FindingProviderFields.Severity.Normalized !== undefined">
                          Normalized: {{ finding.FindingProviderFields.Severity.Normalized }}
                        </span>
                        <span *ngIf="finding.FindingProviderFields.Severity.Product !== undefined">
                          Product: {{ finding.FindingProviderFields.Severity.Product }}
                        </span>
                      </div>
                    </div>
                    <div *ngIf="finding.FindingProviderFields.Confidence" class="provider-item">
                      <label>Confidence:</label>
                      <span>{{ finding.FindingProviderFields.Confidence }}</span>
                    </div>
                    <div *ngIf="finding.FindingProviderFields.Criticality" class="provider-item">
                      <label>Criticality:</label>
                      <span>{{ finding.FindingProviderFields.Criticality }}</span>
                    </div>
                  </div>
                </mat-card-content>
              </mat-card>
            </div>

            <!-- Product Fields -->
            <div class="detail-section" *ngIf="finding.ProductFields && objectKeys(finding.ProductFields).length > 0">
              <h3>Product Fields</h3>
              <mat-card class="product-fields-card">
                <mat-card-content>
                  <div class="product-fields-list">
                    <div *ngFor="let field of objectKeys(finding.ProductFields)" class="product-field-item">
                      <div class="product-field-label">{{ formatProductFieldKey(field) }}:</div>
                      <div class="product-field-value">{{ finding.ProductFields[field] }}</div>
                    </div>
                  </div>
                </mat-card-content>
              </mat-card>
            </div>

            <!-- Compliance Details -->
            <div class="detail-section" *ngIf="finding.Compliance && hasContent(finding.Compliance)">
              <h3>Compliance Information</h3>
              <mat-card class="compliance-card">
                <mat-card-content>
                  <div class="compliance-details">
                    <div *ngIf="finding.Compliance.Status" class="compliance-item">
                      <label>Status:</label>
                      <mat-chip [class]="'compliance-' + finding.Compliance.Status.toLowerCase()">
                        {{ finding.Compliance.Status }}
                      </mat-chip>
                    </div>
                    <div *ngIf="finding.Compliance.RelatedRequirements?.length" class="compliance-item">
                      <label>Related Requirements:</label>
                      <div class="requirements-list">
                        <mat-chip *ngFor="let req of finding.Compliance.RelatedRequirements" class="requirement-chip">
                          {{ req }}
                        </mat-chip>
                      </div>
                    </div>
                    <div *ngIf="finding.Compliance.StatusReasons?.length" class="compliance-item">
                      <label>Status Reasons:</label>
                      <ul class="status-reasons">
                        <li *ngFor="let reason of finding.Compliance.StatusReasons">{{ reason }}</li>
                      </ul>
                    </div>
                  </div>
                </mat-card-content>
              </mat-card>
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

    .monospace {
      font-family: 'Courier New', monospace;
      font-size: 12px;
      background-color: #f5f5f5;
      padding: 2px 4px;
      border-radius: 3px;
    }

    .types-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }

    .type-chip, .provider-type-chip {
      background-color: #e3f2fd;
      color: #1976d2;
      font-size: 11px;
    }

    .resource-tags {
      margin-top: 12px;
    }

    .resource-tags h4 {
      margin: 0 0 8px 0;
      font-size: 14px;
      color: #666;
    }

    .tags-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }

    .tag-chip {
      background-color: #f0f0f0;
      color: #333;
      font-size: 10px;
      min-height: 18px;
      line-height: 18px;
    }

    .resource-details {
      margin-top: 12px;
    }

    .resource-details h4 {
      margin: 0 0 8px 0;
      font-size: 14px;
      color: #666;
    }

    .resource-details-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .resource-detail-item {
      padding: 8px;
      background-color: #f8f9fa;
      border-radius: 4px;
      border-left: 2px solid #28a745;
    }

    .resource-detail-label {
      font-weight: 600;
      font-size: 11px;
      color: #495057;
      word-break: break-all;
      white-space: pre-line;
      margin-bottom: 4px;
    }

    .resource-detail-value {
      font-family: monospace;
      font-size: 10px;
      color: #212529;
      background-color: #fff;
      padding: 4px;
      border-radius: 2px;
      border: 1px solid #ddd;
      word-break: break-all;
    }

    .details-content {
      background-color: #fafafa;
      padding: 8px;
      border-radius: 4px;
      border-left: 3px solid #2196f3;
    }

    .detail-row-item {
      display: flex;
      margin-bottom: 4px;
      font-size: 12px;
    }

    .detail-row-item strong {
      min-width: 120px;
      margin-right: 8px;
      color: #666;
    }

    .provider-card, .product-fields-card, .compliance-card {
      background-color: #fafafa;
      border-left: 4px solid #2196f3;
    }

    .provider-details, .compliance-details {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .provider-item, .compliance-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .provider-item label, .compliance-item label {
      font-weight: 500;
      color: #666;
      font-size: 14px;
    }

    .severity-details {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 12px;
    }

    .severity-details span {
      background-color: #e8f5e8;
      padding: 4px 8px;
      border-radius: 4px;
    }

    .product-fields-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 12px;
    }

    .product-fields-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .product-field-item {
      padding: 8px;
      background-color: #f8f9fa;
      border-radius: 4px;
      border-left: 2px solid #007bff;
    }

    .product-field-label {
      font-weight: 600;
      font-size: 11px;
      word-break: break-all;
      white-space: pre-line;
      margin-bottom: 4px;
    }

    .product-field-value {
      font-family: monospace;
      font-size: 10px;
      background-color: #fff;
      padding: 4px;
      border-radius: 2px;
      border: 1px solid #ddd;
      word-break: break-all;
    }

    .requirements-list {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: 4px;
    }

    .requirement-chip {
      background-color: #fff3e0;
      color: #f57c00;
      font-size: 11px;
    }

    .status-reasons {
      margin: 4px 0 0 16px;
      padding: 0;
    }

    .status-reasons li {
      margin-bottom: 4px;
      font-size: 12px;
      color: #666;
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

  openSourceUrl(url: string): void {
    window.open(url, '_blank');
  }

  objectKeys(obj: any): string[] {
    return obj ? Object.keys(obj) : [];
  }

  hasContent(obj: any): boolean {
    if (!obj) return false;
    if (typeof obj === 'object') {
      return Object.keys(obj).length > 0;
    }
    return !!obj;
  }

  getResourceDetails(details: any): Array<{key: string, value: any}> {
    if (!details) return [];
    
    const result: Array<{key: string, value: any}> = [];
    
    const processObject = (obj: any, prefix: string = '') => {
      for (const [key, value] of Object.entries(obj)) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          processObject(value, fullKey);
        } else {
          result.push({ key: fullKey, value });
        }
      }
    };
    
    processObject(details);
    return result;
  }

  formatDetailValue(value: any): string {
    if (value === null || value === undefined) {
      return '<em>null</em>';
    }
    if (Array.isArray(value)) {
      return value.join(', ');
    }
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  }

  formatProductFieldKey(key: string): string {
    // Simple formatting - just replace some common patterns
    return key.replace(/aws\//g, 'aws/\n').replace(/service\//g, 'service/\n');
  }

  formatResourceDetailKey(key: string): string {
    // Format resource detail keys for better readability
    return key.replace(/\./g, '.\n')
              .replace(/Other\./g, 'Other.\n')
              .replace(/External/g, '\nExternal')
              .replace(/Action/g, '\nAction')
              .replace(/Principal/g, '\nPrincipal')
              .replace(/Type/g, '\nType');
  }

  downloadFindingAsJson(finding: SecurityHubFinding): void {
    try {
      // Create a clean JSON object with all finding details
      const findingData = {
        ...finding,
        // Add metadata about the download
        downloadedAt: new Date().toISOString(),
        downloadedBy: 'Security Hub Findings App'
      };

      // Convert to JSON string with proper formatting
      const jsonString = JSON.stringify(findingData, null, 2);
      
      // Create blob and download
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      
      // Create download link
      const link = document.createElement('a');
      link.href = url;
      
      // Generate filename with finding ID and timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const findingIdShort = finding.Id.split('/').pop() || 'finding';
      link.download = `security-hub-finding-${findingIdShort}-${timestamp}.json`;
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      // Show success message
      this.snackBar.open(
        'Finding details downloaded successfully', 
        'Close', 
        { duration: 3000, panelClass: ['success-snackbar'] }
      );
    } catch (error) {
      console.error('Error downloading finding as JSON:', error);
      this.snackBar.open(
        'Failed to download finding details', 
        'Close', 
        { duration: 5000, panelClass: ['error-snackbar'] }
      );
    }
  }
}