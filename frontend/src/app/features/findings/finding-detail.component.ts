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
import { SessionTrackingService } from '../../core/services/session-tracking.service';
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
    <div class="aws-console-layout" *ngIf="finding$ | async as finding; else loadingTemplate">
      <!-- Header Section -->
      <div class="console-header">
        <div class="breadcrumb">
          <button mat-button (click)="goBack()" class="back-button">
            <mat-icon>arrow_back</mat-icon>
            Security Hub
          </button>
          <span class="breadcrumb-separator">/</span>
          <span class="breadcrumb-current">Findings</span>
        </div>
        
        <div class="finding-title-section">
          <h1 class="finding-title">{{ finding.Title }}</h1>
          <div class="finding-subtitle">
            <span class="finding-id">{{ finding.Id }}</span>
          </div>
        </div>

        <div class="header-actions">
          <button mat-raised-button [matMenuTriggerFor]="workflowMenu" class="action-button">
            <mat-icon>edit</mat-icon>
            Actions
          </button>
          <button mat-raised-button *ngIf="finding.SourceUrl" (click)="openSourceUrl(finding.SourceUrl)" class="action-button">
            <mat-icon>open_in_new</mat-icon>
            View in AWS Console
          </button>
          <button mat-raised-button (click)="downloadFindingAsJson(finding)" class="action-button">
            <mat-icon>download</mat-icon>
            Export finding
          </button>
          <mat-menu #workflowMenu="matMenu">
            <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'NEW')" 
                    [disabled]="finding.WorkflowStatus === 'NEW'">
              <mat-icon>fiber_new</mat-icon>
              <span>Set workflow status</span>
            </button>
            <button mat-menu-item (click)="updateWorkflowStatus(finding.Id, 'NOTIFIED')"
                    [disabled]="finding.WorkflowStatus === 'NOTIFIED'">
              <mat-icon>notifications</mat-icon>
              <span>Add note</span>
            </button>
          </mat-menu>
        </div>
      </div>

      <!-- Main Content Area -->
      <div class="console-content">
        <!-- Left Content -->
        <div class="main-content">
          <!-- Overview Tab Content -->
          <div class="content-section">
            <div class="section-header">
              <h2>Overview</h2>
            </div>
            
            <!-- DEBUG: Raw Finding Data -->
            <div class="info-block" style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 16px; margin-bottom: 20px;">
              <h3>🔍 DEBUG: Raw Finding Data</h3>
              <div style="font-family: monospace; font-size: 12px; max-height: 300px; overflow-y: auto; background: white; padding: 10px; border: 1px solid #ddd;">
                <pre>{{ finding | json }}</pre>
              </div>
            </div>

            <!-- DEBUG: ProductFields Check -->
            <div class="info-block" style="background: #d1ecf1; border: 1px solid #bee5eb; padding: 16px; margin-bottom: 20px;">
              <h3>🔍 DEBUG: ProductFields Analysis</h3>
              <p><strong>ProductFields exists:</strong> {{ !!finding.ProductFields }}</p>
              <p><strong>ProductFields type:</strong> {{ typeof finding.ProductFields }}</p>
              <p><strong>ProductFields keys count:</strong> {{ finding.ProductFields ? objectKeys(finding.ProductFields).length : 0 }}</p>
              <div *ngIf="finding.ProductFields" style="font-family: monospace; font-size: 11px; background: white; padding: 8px; border: 1px solid #ddd; margin-top: 8px;">
                <strong>First 10 keys:</strong><br>
                <div *ngFor="let key of objectKeys(finding.ProductFields).slice(0, 10)">
                  {{ key }}: {{ finding.ProductFields[key] }}
                </div>
              </div>
            </div>

            <!-- Finding Types -->
            <div class="info-block" *ngIf="finding.Types?.length">
              <h3>Types</h3>
              <div class="types-container">
                <mat-chip *ngFor="let type of finding.Types" class="type-chip">
                  {{ type }}
                </mat-chip>
              </div>
            </div>

            <!-- Resources -->
            <div class="info-block" *ngIf="finding.Resources?.length">
              <h3>Resources ({{ finding.Resources.length }})</h3>
              <div class="resources-container">
                <div *ngFor="let resource of finding.Resources; let i = index" class="resource-item">
                  <div class="resource-header">
                    <span class="resource-type">{{ resource.Type }}</span>
                    <mat-chip class="region-chip">{{ resource.Region }}</mat-chip>
                  </div>
                  <div class="resource-id">{{ resource.Id }}</div>
                  
                  <!-- Resource Tags -->
                  <div class="resource-tags" *ngIf="resource.Tags && objectKeys(resource.Tags).length > 0">
                    <strong>Tags:</strong>
                    <div class="tags-list">
                      <span *ngFor="let tag of objectKeys(resource.Tags)" class="tag-item">
                        {{ tag }}: {{ resource.Tags[tag] }}
                      </span>
                    </div>
                  </div>

                  <!-- All Resource Details (Simplified) -->
                  <div class="resource-details" *ngIf="resource.Details && objectKeys(resource.Details).length > 0">
                    <strong>All Resource Details:</strong>
                    <div class="debug-info" style="background: #f0f0f0; padding: 8px; margin: 8px 0; font-size: 12px;">
                      <strong>Debug Resource {{ i }}:</strong> {{ objectKeys(resource.Details).join(', ') }}
                    </div>
                    <div class="resource-details-simple">
                      <div *ngFor="let detail of getAllResourceDetails(resource.Details)" class="resource-detail-item">
                        <span class="detail-key">{{ detail.key }}:</span>
                        <span class="detail-value">{{ detail.value }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Compliance -->
            <div class="info-block" *ngIf="finding.Compliance && hasContent(finding.Compliance)">
              <h3>Compliance</h3>
              <div class="compliance-container">
                <div *ngIf="finding.Compliance.Status" class="compliance-status">
                  <strong>Status:</strong>
                  <mat-chip [class]="'compliance-' + finding.Compliance.Status.toLowerCase()">
                    {{ finding.Compliance.Status }}
                  </mat-chip>
                </div>
                <div *ngIf="finding.Compliance.RelatedRequirements?.length" class="compliance-requirements">
                  <strong>Related Requirements:</strong>
                  <div class="requirements-list">
                    <mat-chip *ngFor="let req of finding.Compliance.RelatedRequirements" class="requirement-chip">
                      {{ req }}
                    </mat-chip>
                  </div>
                </div>
                <div *ngIf="finding.Compliance.StatusReasons?.length" class="compliance-reasons">
                  <strong>Status Reasons:</strong>
                  <ul class="status-reasons-list">
                    <li *ngFor="let reason of finding.Compliance.StatusReasons">{{ reason }}</li>
                  </ul>
                </div>
              </div>
            </div>

            <!-- Threat Information (Product Fields) -->
            <div class="info-block" *ngIf="finding.ProductFields && objectKeys(finding.ProductFields).length > 0">
              <h3>Threat Intelligence & Analysis ({{ objectKeys(finding.ProductFields).length }} fields)</h3>
              <div class="threat-container">
                <!-- Debug Info -->
                <div class="debug-info" style="background: #f0f0f0; padding: 8px; margin-bottom: 16px; font-size: 12px;">
                  <strong>Debug:</strong> ProductFields keys: {{ objectKeys(finding.ProductFields).slice(0, 5).join(', ') }}...
                </div>

                <!-- All Product Fields (Simplified Display) -->
                <div class="threat-section">
                  <h4>All Product Fields</h4>
                  <div class="threat-details">
                    <div *ngFor="let key of objectKeys(finding.ProductFields)" class="threat-item">
                      <div class="threat-label">{{ formatSimpleKey(key) }}:</div>
                      <div class="threat-value">{{ finding.ProductFields[key] || '(empty)' }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Finding Provider Information -->
            <div class="info-block" *ngIf="finding.FindingProviderFields && hasContent(finding.FindingProviderFields)">
              <h3>Finding Provider Information</h3>
              <div class="provider-container">
                <div *ngIf="finding.FindingProviderFields.Types?.length" class="provider-item">
                  <strong>Provider Types:</strong>
                  <div class="provider-types">
                    <mat-chip *ngFor="let type of finding.FindingProviderFields.Types" class="provider-type-chip">
                      {{ type }}
                    </mat-chip>
                  </div>
                </div>
                <div *ngIf="finding.FindingProviderFields.Severity" class="provider-item">
                  <strong>Provider Severity:</strong>
                  <div class="provider-severity">
                    <span *ngIf="finding.FindingProviderFields.Severity.Label">
                      Label: {{ finding.FindingProviderFields.Severity.Label }}
                    </span>
                    <span *ngIf="finding.FindingProviderFields.Severity.Normalized !== undefined">
                      Normalized: {{ finding.FindingProviderFields.Severity.Normalized }}
                    </span>
                  </div>
                </div>
                <div *ngIf="finding.FindingProviderFields.Confidence" class="provider-item">
                  <strong>Confidence:</strong>
                  <span>{{ finding.FindingProviderFields.Confidence }}</span>
                </div>
                <div *ngIf="finding.FindingProviderFields.Criticality" class="provider-item">
                  <strong>Criticality:</strong>
                  <span>{{ finding.FindingProviderFields.Criticality }}</span>
                </div>
              </div>
            </div>

            <!-- Technical Details -->
            <div class="info-block">
              <h3>Technical Details</h3>
              <div class="technical-container">
                <div *ngIf="finding.GeneratorId" class="technical-item">
                  <strong>Generator ID:</strong>
                  <span class="monospace-value">{{ finding.GeneratorId }}</span>
                </div>
                <div *ngIf="finding.ProductArn" class="technical-item">
                  <strong>Product ARN:</strong>
                  <span class="monospace-value">{{ finding.ProductArn }}</span>
                </div>
                <div *ngIf="finding.SchemaVersion" class="technical-item">
                  <strong>Schema Version:</strong>
                  <span>{{ finding.SchemaVersion }}</span>
                </div>
              </div>
            </div>

            <!-- Remediation -->
            <div class="info-block" *ngIf="finding.Remediation?.Available">
              <h3>Remediation</h3>
              <div class="remediation-container">
                <p *ngIf="finding.Remediation.Text" class="remediation-text">{{ finding.Remediation.Text }}</p>
                <button mat-raised-button color="primary" *ngIf="finding.Remediation.Url" 
                        (click)="openRemediationUrl(finding.Remediation.Url)" class="remediation-button">
                  <mat-icon>open_in_new</mat-icon>
                  View Remediation Guide
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Sidebar -->
        <div class="sidebar">
          <!-- Finding ID -->
          <div class="sidebar-section">
            <h3>Finding ID</h3>
            <div class="sidebar-value copyable">{{ finding.Id }}</div>
          </div>

          <!-- Types -->
          <div class="sidebar-section" *ngIf="finding.Types?.length">
            <h3>Types</h3>
            <div class="sidebar-value">{{ finding.Types?.[0] }}</div>
          </div>

          <!-- Workflow Status -->
          <div class="sidebar-section">
            <h3>Workflow Status</h3>
            <div class="sidebar-value">
              <mat-chip [class]="'status-' + finding.WorkflowStatus.toLowerCase()">
                {{ finding.WorkflowStatus }}
              </mat-chip>
            </div>
          </div>

          <!-- Record State -->
          <div class="sidebar-section">
            <h3>Record state</h3>
            <div class="sidebar-value">{{ finding.RecordState }}</div>
          </div>

          <!-- Account ID -->
          <div class="sidebar-section">
            <h3>Account ID</h3>
            <div class="sidebar-value copyable">{{ finding.AccountId }}</div>
          </div>

          <!-- Account Name -->
          <div class="sidebar-section" *ngIf="finding.AwsAccountName">
            <h3>Account name</h3>
            <div class="sidebar-value">{{ finding.AwsAccountName }}</div>
          </div>

          <!-- Last updated -->
          <div class="sidebar-section">
            <h3>Last updated</h3>
            <div class="sidebar-value">{{ finding.UpdatedAt | date:'medium' }}</div>
          </div>

          <!-- Severity -->
          <div class="sidebar-section">
            <h3>Severity</h3>
            <div class="sidebar-value">
              <mat-chip [class]="'severity-' + finding.Severity.Label.toLowerCase()">
                {{ finding.Severity.Label }}
              </mat-chip>
            </div>
          </div>

          <!-- Product -->
          <div class="sidebar-section">
            <h3>Product</h3>
            <div class="sidebar-value">{{ finding.Product }}</div>
          </div>

          <!-- Region -->
          <div class="sidebar-section">
            <h3>Region</h3>
            <div class="sidebar-value">{{ finding.Region }}</div>
          </div>

          <!-- Generator ID -->
          <div class="sidebar-section" *ngIf="finding.GeneratorId">
            <h3>Generator ID</h3>
            <div class="sidebar-value copyable monospace">{{ finding.GeneratorId }}</div>
          </div>

          <!-- Created -->
          <div class="sidebar-section">
            <h3>Created</h3>
            <div class="sidebar-value">{{ finding.CreatedAt | date:'medium' }}</div>
          </div>

          <!-- Company Name -->
          <div class="sidebar-section" *ngIf="finding.CompanyName">
            <h3>Company</h3>
            <div class="sidebar-value">{{ finding.CompanyName }}</div>
          </div>

          <!-- Schema Version -->
          <div class="sidebar-section" *ngIf="finding.SchemaVersion">
            <h3>Schema Version</h3>
            <div class="sidebar-value">{{ finding.SchemaVersion }}</div>
          </div>

          <!-- Processed At -->
          <div class="sidebar-section" *ngIf="finding.ProcessedAt">
            <h3>Processed</h3>
            <div class="sidebar-value">{{ finding.ProcessedAt | date:'medium' }}</div>
          </div>
        </div>
      </div>
    </div>

    <ng-template #loadingTemplate>
      <div class="loading-container">
        <mat-spinner diameter="50"></mat-spinner>
        <p>Loading finding details...</p>
      </div>
    </ng-template>
  `,
  styles: [`
    .aws-console-layout {
      min-height: 100vh;
      background-color: #f9f9f9;
    }

    .console-header {
      background-color: white;
      border-bottom: 1px solid #e0e0e0;
      padding: 16px 24px;
    }

    .breadcrumb {
      display: flex;
      align-items: center;
      margin-bottom: 16px;
      font-size: 14px;
      color: #666;
    }

    .back-button {
      color: #0073bb;
      padding: 0;
      min-width: auto;
      font-size: 14px;
    }

    .back-button .mat-icon {
      margin-right: 4px;
      font-size: 16px;
    }

    .breadcrumb-separator {
      margin: 0 8px;
      color: #999;
    }

    .breadcrumb-current {
      color: #333;
    }

    .finding-title-section {
      margin-bottom: 20px;
    }

    .finding-title {
      font-size: 24px;
      font-weight: 400;
      margin: 0 0 8px 0;
      color: #232f3e;
      line-height: 1.3;
    }

    .finding-subtitle {
      color: #666;
      font-size: 14px;
    }

    .finding-id {
      font-family: monospace;
      background-color: #f1f3f3;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 12px;
    }

    .header-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }

    .action-button {
      background-color: white;
      border: 1px solid #d5d9dd;
      color: #232f3e;
      font-size: 14px;
      padding: 8px 16px;
      min-width: auto;
    }

    .action-button:hover {
      background-color: #f1f3f3;
    }

    .action-button .mat-icon {
      margin-right: 6px;
      font-size: 16px;
    }

    .console-content {
      display: flex;
      max-width: 1400px;
      margin: 0 auto;
      gap: 24px;
      padding: 24px;
    }

    .main-content {
      flex: 1;
      background-color: white;
      border-radius: 8px;
      border: 1px solid #e0e0e0;
    }

    .content-section {
      padding: 24px;
    }

    .section-header {
      border-bottom: 1px solid #e0e0e0;
      padding-bottom: 16px;
      margin-bottom: 24px;
    }

    .section-header h2 {
      font-size: 18px;
      font-weight: 500;
      margin: 0;
      color: #232f3e;
    }

    .info-block {
      margin-bottom: 32px;
    }

    .info-block h3 {
      font-size: 16px;
      font-weight: 500;
      margin: 0 0 12px 0;
      color: #232f3e;
    }

    .description-text {
      line-height: 1.6;
      color: #333;
      margin: 0;
      font-size: 14px;
    }

    .types-container {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .type-chip {
      background-color: #e8f4fd;
      color: #0073bb;
      font-size: 12px;
      border: 1px solid #b3d9f2;
    }

    .resources-container {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .resource-item {
      padding: 16px;
      border: 1px solid #e0e0e0;
      border-radius: 6px;
      background-color: #fafafa;
    }

    .resource-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }

    .resource-type {
      font-weight: 500;
      color: #232f3e;
    }

    .resource-id {
      font-family: monospace;
      font-size: 12px;
      color: #666;
      word-break: break-all;
      margin-bottom: 12px;
    }

    .resource-tags {
      margin-top: 12px;
    }

    .resource-tags strong {
      display: block;
      margin-bottom: 6px;
      font-size: 13px;
      color: #232f3e;
    }

    .tags-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .tag-item {
      background-color: #f1f3f3;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 11px;
      color: #333;
    }

    .compliance-container {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .compliance-status {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .compliance-requirements {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .requirements-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .requirement-chip {
      background-color: #fff3e0;
      color: #f57c00;
      font-size: 11px;
      border: 1px solid #ffcc80;
    }

    .remediation-container {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .remediation-button {
      align-self: flex-start;
      background-color: #0073bb;
      color: white;
    }

    .remediation-text {
      margin-bottom: 12px;
      line-height: 1.5;
    }

    .threat-container {
      background-color: #fafafa;
      border: 1px solid #e0e0e0;
      border-radius: 6px;
      padding: 16px;
    }

    .threat-section {
      margin-bottom: 24px;
    }

    .threat-section:last-child {
      margin-bottom: 0;
    }

    .threat-section h4 {
      font-size: 14px;
      font-weight: 600;
      margin: 0 0 12px 0;
      color: #232f3e;
      padding-bottom: 6px;
      border-bottom: 1px solid #e0e0e0;
    }

    .threat-details {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .threat-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 8px;
      background-color: white;
      border-radius: 4px;
      border-left: 3px solid #ff9900;
    }

    .threat-label {
      font-weight: 600;
      font-size: 12px;
      color: #232f3e;
    }

    .threat-value {
      font-size: 13px;
      color: #333;
      word-break: break-all;
      font-family: 'Courier New', monospace;
      background-color: #f8f9fa;
      padding: 4px 6px;
      border-radius: 3px;
      border: 1px solid #e9ecef;
    }

    .provider-container {
      background-color: #fafafa;
      border: 1px solid #e0e0e0;
      border-radius: 6px;
      padding: 16px;
    }

    .provider-item {
      margin-bottom: 12px;
    }

    .provider-item:last-child {
      margin-bottom: 0;
    }

    .provider-types {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 4px;
    }

    .provider-type-chip {
      background-color: #e8f4fd;
      color: #0073bb;
      font-size: 11px;
      border: 1px solid #b3d9f2;
    }

    .provider-severity {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 4px;
    }

    .provider-severity span {
      background-color: #f1f3f3;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
    }

    .technical-container {
      background-color: #fafafa;
      border: 1px solid #e0e0e0;
      border-radius: 6px;
      padding: 16px;
    }

    .technical-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 12px;
    }

    .technical-item:last-child {
      margin-bottom: 0;
    }

    .monospace-value {
      font-family: monospace;
      background-color: #f1f3f3;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      word-break: break-all;
    }

    .compliance-reasons {
      margin-top: 12px;
    }

    .status-reasons-list {
      margin: 4px 0 0 16px;
      padding: 0;
    }

    .status-reasons-list li {
      margin-bottom: 4px;
      font-size: 12px;
      color: #666;
    }

    .resource-details-list {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .resource-details-sections {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .resource-detail-section {
      background-color: white;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      padding: 12px;
    }

    .detail-section-title {
      font-size: 13px;
      font-weight: 600;
      margin: 0 0 8px 0;
      color: #232f3e;
      padding-bottom: 4px;
      border-bottom: 1px solid #f0f0f0;
    }

    .resource-detail-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 6px;
      background-color: #f8f9fa;
      border-radius: 3px;
      border-left: 2px solid #28a745;
    }

    .detail-key {
      font-weight: 600;
      font-size: 11px;
      color: #495057;
    }

    .resource-details-simple {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .debug-info {
      background: #f0f0f0;
      padding: 8px;
      margin: 8px 0;
      font-size: 12px;
      border-radius: 4px;
      border: 1px solid #ddd;
    }

    .sidebar {
      width: 300px;
      background-color: white;
      border-radius: 8px;
      border: 1px solid #e0e0e0;
      padding: 24px;
      height: fit-content;
    }

    .sidebar-section {
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 1px solid #f0f0f0;
    }

    .sidebar-section:last-child {
      border-bottom: none;
      margin-bottom: 0;
    }

    .sidebar-section h3 {
      font-size: 13px;
      font-weight: 500;
      margin: 0 0 8px 0;
      color: #666;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .sidebar-value {
      font-size: 14px;
      color: #232f3e;
      word-break: break-all;
    }

    .copyable {
      font-family: monospace;
      background-color: #f1f3f3;
      padding: 6px 8px;
      border-radius: 4px;
      border: 1px solid #d5d9dd;
      font-size: 12px;
    }

    .monospace {
      font-family: monospace;
      font-size: 12px;
    }

    .region-chip {
      background-color: #e8f4fd;
      color: #0073bb;
      font-size: 11px;
      border: 1px solid #b3d9f2;
      min-height: 20px;
      line-height: 20px;
    }

    /* Severity chips */
    .severity-critical {
      background-color: #d13212;
      color: white;
      border: 1px solid #d13212;
    }

    .severity-high {
      background-color: #ff9900;
      color: white;
      border: 1px solid #ff9900;
    }

    .severity-medium {
      background-color: #ff9900;
      color: white;
      border: 1px solid #ff9900;
    }

    .severity-low {
      background-color: #1d8102;
      color: white;
      border: 1px solid #1d8102;
    }

    .severity-informational {
      background-color: #0073bb;
      color: white;
      border: 1px solid #0073bb;
    }

    /* Status chips */
    .status-new {
      background-color: #0073bb;
      color: white;
      border: 1px solid #0073bb;
    }

    .status-notified {
      background-color: #ff9900;
      color: white;
      border: 1px solid #ff9900;
    }

    .status-resolved {
      background-color: #1d8102;
      color: white;
      border: 1px solid #1d8102;
    }

    .status-suppressed {
      background-color: #879596;
      color: white;
      border: 1px solid #879596;
    }

    /* Compliance chips */
    .compliance-passed {
      background-color: #1d8102;
      color: white;
      border: 1px solid #1d8102;
    }

    .compliance-failed {
      background-color: #d13212;
      color: white;
      border: 1px solid #d13212;
    }

    .compliance-warning {
      background-color: #ff9900;
      color: white;
      border: 1px solid #ff9900;
    }

    .compliance-not_available {
      background-color: #879596;
      color: white;
      border: 1px solid #879596;
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 400px;
      background-color: white;
    }

    .loading-container p {
      margin-top: 16px;
      color: #666;
    }

    /* Responsive design */
    @media (max-width: 1024px) {
      .console-content {
        flex-direction: column;
        padding: 16px;
      }

      .sidebar {
        width: 100%;
      }
    }

    @media (max-width: 768px) {
      .console-header {
        padding: 12px 16px;
      }

      .finding-title {
        font-size: 20px;
      }

      .header-actions {
        flex-direction: column;
      }

      .action-button {
        width: 100%;
        justify-content: center;
      }
    }
  `]
})
export class FindingDetailComponent implements OnInit {
  finding$: Observable<SecurityHubFinding | undefined>;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private findingsService: FindingsService,
    private sessionTrackingService: SessionTrackingService,
    private snackBar: MatSnackBar
  ) {
    this.finding$ = new Observable();
  }

  ngOnInit(): void {
    console.log('🔍 DEBUG: ngOnInit called');
    const findingId = this.route.snapshot.paramMap.get('id');
    console.log('🔍 DEBUG: findingId from route:', findingId);
    
    if (findingId) {
      this.finding$ = this.findingsService.getFindingById(findingId);
      
      // Start session tracking when component loads (only for CRITICAL and HIGH severity)
      this.finding$.subscribe(finding => {
        console.log('🔍 DEBUG: finding$ subscription triggered with finding:', finding);
        
        if (finding && this.shouldTrackSession(finding)) {
          console.log('🔍 DEBUG: shouldTrackSession returned true, calling trackSessionStart');
          this.trackSessionStart(findingId);
        } else {
          console.log('🔍 DEBUG: shouldTrackSession returned false or no finding');
        }
        
        // DEBUG: Log the finding data
        console.log('🔍 DEBUG: Finding data received:', finding);
        console.log('🔍 DEBUG: ProductFields:', finding?.ProductFields);
        console.log('🔍 DEBUG: ProductFields keys:', finding?.ProductFields ? Object.keys(finding.ProductFields) : 'No ProductFields');
      });
    } else {
      console.log('🔍 DEBUG: No findingId found in route');
    }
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
          
          // Track session end for RESOLVED or SUPPRESSED status changes (only for CRITICAL/HIGH severity)
          if (newStatus === 'RESOLVED' || newStatus === 'SUPPRESSED') {
            // Get current finding data to check severity
            this.finding$.subscribe(finding => {
              if (finding && this.shouldTrackSession(finding)) {
                this.trackSessionEnd(findingId, newStatus as 'RESOLVED' | 'SUPPRESSED');
              }
            }).unsubscribe(); // Unsubscribe immediately since we only need current value
          }
          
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

  getResourceDetailSections(details: any): Array<{title: string, details: Array<{key: string, value: string}>}> {
    if (!details) return [];
    
    const sections: Array<{title: string, details: Array<{key: string, value: string}>}> = [];
    
    // Process each top-level section (e.g., AwsIamAccessKey, AwsS3Bucket)
    for (const [sectionKey, sectionValue] of Object.entries(details)) {
      if (sectionValue && typeof sectionValue === 'object') {
        const sectionDetails: Array<{key: string, value: string}> = [];
        
        const processSection = (obj: any, prefix: string = '') => {
          for (const [key, value] of Object.entries(obj)) {
            const fullKey = prefix ? `${prefix}.${key}` : key;
            
            if (value && typeof value === 'object' && !Array.isArray(value)) {
              processSection(value, fullKey);
            } else {
              const formattedValue = this.formatDetailValue(value);
              if (formattedValue && formattedValue.trim() !== '') {
                sectionDetails.push({ 
                  key: this.formatResourceDetailKey(fullKey), 
                  value: formattedValue 
                });
              }
            }
          }
        };
        
        processSection(sectionValue);
        
        if (sectionDetails.length > 0) {
          sections.push({
            title: this.formatResourceSectionTitle(sectionKey),
            details: sectionDetails
          });
        }
      }
    }
    
    return sections;
  }

  getAllResourceDetails(details: any): Array<{key: string, value: string}> {
    if (!details) return [];
    
    const result: Array<{key: string, value: string}> = [];
    
    const processObject = (obj: any, prefix: string = '') => {
      for (const [key, value] of Object.entries(obj)) {
        const fullKey = prefix ? `${prefix} → ${key}` : key;
        
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          processObject(value, fullKey);
        } else {
          const formattedValue = this.formatSimpleValue(value);
          // Show all values, even empty ones
          result.push({ key: fullKey, value: formattedValue || '(empty)' });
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

  formatThreatFieldKey(key: string): string {
    // Format threat field keys for better readability
    const keyMappings: { [key: string]: string } = {
      'action/actionType': 'Action type',
      'action/awsApiCallAction/api': 'API',
      'action/awsApiCallAction/serviceName': 'Service name',
      'action/awsApiCallAction/callerType': 'Caller type',
      'action/awsApiCallAction/remoteIpDetails/ipAddressV4': 'IP address',
      'action/awsApiCallAction/remoteIpDetails/organization/asn': 'ASN',
      'action/awsApiCallAction/remoteIpDetails/organization/asnOrg': 'ASN Organization',
      'action/awsApiCallAction/remoteIpDetails/organization/isp': 'ISP',
      'action/awsApiCallAction/remoteIpDetails/organization/org': 'Organization',
      'action/awsApiCallAction/remoteIpDetails/country/countryName': 'Country',
      'action/awsApiCallAction/remoteIpDetails/city/cityName': 'City',
      'action/awsApiCallAction/remoteIpDetails/geoLocation/lat': 'Latitude',
      'action/awsApiCallAction/remoteIpDetails/geoLocation/lon': 'Longitude',
      'action/awsApiCallAction/affectedResources': 'Affected resources',
      'aws/inspector/AssessmentTemplateName': 'Assessment Template',
      'aws/inspector/AssessmentTargetName': 'Assessment Target',
      'aws/inspector/RulesPackageName': 'Rules Package'
    };

    return keyMappings[key] || this.formatGenericKey(key);
  }

  formatThreatFieldValue(value: any): string {
    if (value === null || value === undefined) {
      return 'N/A';
    }
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  }

  formatGenericKey(key: string): string {
    // Convert camelCase or snake_case to readable format
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .replace(/\//g, ' / ')
      .replace(/\b\w/g, l => l.toUpperCase())
      .trim();
  }

  getActionDetails(productFields: any): Array<{label: string, value: string}> {
    const actionDetails: Array<{label: string, value: string}> = [];
    
    for (const [key, value] of Object.entries(productFields)) {
      if (key.includes('action/') || key.includes('api') || key.includes('service')) {
        const label = this.formatProductFieldLabel(key);
        const formattedValue = this.formatProductFieldValue(value);
        if (formattedValue && formattedValue !== 'N/A' && formattedValue.trim() !== '') {
          actionDetails.push({ label, value: formattedValue });
        }
      }
    }
    
    return actionDetails;
  }

  getNetworkDetails(productFields: any): Array<{label: string, value: string}> {
    const networkDetails: Array<{label: string, value: string}> = [];
    
    for (const [key, value] of Object.entries(productFields)) {
      if (key.includes('remoteIp') || key.includes('ipAddress') || key.includes('country') || 
          key.includes('city') || key.includes('organization') || key.includes('geoLocation') ||
          key.includes('asn') || key.includes('isp')) {
        const label = this.formatProductFieldLabel(key);
        const formattedValue = this.formatProductFieldValue(value);
        if (formattedValue && formattedValue !== 'N/A' && formattedValue.trim() !== '') {
          networkDetails.push({ label, value: formattedValue });
        }
      }
    }
    
    return networkDetails;
  }

  getBehavioralDetails(productFields: any): Array<{label: string, value: string}> {
    const behavioralDetails: Array<{label: string, value: string}> = [];
    
    for (const [key, value] of Object.entries(productFields)) {
      if (key.includes('profiledBehavior') || key.includes('authenticationMethod')) {
        const label = this.formatProductFieldLabel(key);
        const formattedValue = this.formatProductFieldValue(value);
        if (formattedValue && formattedValue !== 'N/A' && formattedValue.trim() !== '') {
          behavioralDetails.push({ label, value: formattedValue });
        }
      }
    }
    
    return behavioralDetails;
  }

  getAnomalyDetails(productFields: any): Array<{label: string, value: string}> {
    const anomalyDetails: Array<{label: string, value: string}> = [];
    
    for (const [key, value] of Object.entries(productFields)) {
      if (key.includes('anomal') || key.includes('unusual') || key.includes('rare')) {
        const label = this.formatProductFieldLabel(key);
        const formattedValue = this.formatProductFieldValue(value);
        if (formattedValue && formattedValue !== 'N/A' && formattedValue.trim() !== '') {
          anomalyDetails.push({ label, value: formattedValue });
        }
      }
    }
    
    return anomalyDetails;
  }

  getOtherProductFields(productFields: any): Array<{label: string, value: string}> {
    const otherDetails: Array<{label: string, value: string}> = [];
    
    for (const [key, value] of Object.entries(productFields)) {
      // Skip fields that are already categorized
      if (!key.includes('action/') && !key.includes('api') && !key.includes('service') &&
          !key.includes('remoteIp') && !key.includes('ipAddress') && !key.includes('country') && 
          !key.includes('city') && !key.includes('organization') && !key.includes('geoLocation') &&
          !key.includes('asn') && !key.includes('isp') && !key.includes('profiledBehavior') && 
          !key.includes('authenticationMethod') && !key.includes('anomal') && 
          !key.includes('unusual') && !key.includes('rare')) {
        
        const label = this.formatProductFieldLabel(key);
        const formattedValue = this.formatProductFieldValue(value);
        if (formattedValue && formattedValue !== 'N/A' && formattedValue.trim() !== '') {
          otherDetails.push({ label, value: formattedValue });
        }
      }
    }
    
    return otherDetails;
  }

  formatProductFieldLabel(key: string): string {
    // Handle GuardDuty specific field names
    const labelMappings: { [key: string]: string } = {
      'aws/guardduty/service/action/actionType': 'Action Type',
      'aws/guardduty/service/action/awsApiCallAction/api': 'API Call',
      'aws/guardduty/service/action/awsApiCallAction/serviceName': 'Service Name',
      'aws/guardduty/service/action/awsApiCallAction/callerType': 'Caller Type',
      'aws/guardduty/service/action/awsApiCallAction/remoteIpDetails/ipAddressV4': 'IP Address',
      'aws/guardduty/service/action/awsApiCallAction/remoteIpDetails/organization/asn': 'ASN',
      'aws/guardduty/service/action/awsApiCallAction/remoteIpDetails/organization/asnOrg': 'ASN Organization',
      'aws/guardduty/service/action/awsApiCallAction/remoteIpDetails/organization/isp': 'ISP',
      'aws/guardduty/service/action/awsApiCallAction/remoteIpDetails/organization/org': 'Organization',
      'aws/guardduty/service/action/awsApiCallAction/remoteIpDetails/country/countryName': 'Country',
      'aws/guardduty/service/action/awsApiCallAction/remoteIpDetails/city/cityName': 'City',
      'aws/guardduty/service/action/awsApiCallAction/remoteIpDetails/geoLocation/lat': 'Latitude',
      'aws/guardduty/service/action/awsApiCallAction/remoteIpDetails/geoLocation/lon': 'Longitude',
      'aws/guardduty/service/additionalInfo/authenticationMethod': 'Authentication Method',
      'aws/guardduty/service/additionalInfo/anomalies/anomalousAPIs': 'Anomalous APIs',
      'aws/guardduty/service/action/awsApiCallAction/affectedResources/AWS::S3::Bucket': 'Affected S3 Bucket'
    };

    if (labelMappings[key]) {
      return labelMappings[key];
    }

    // Generic formatting for other keys
    return key
      .replace(/aws\/guardduty\/service\//g, '')
      .replace(/additionalInfo\//g, '')
      .replace(/profiledBehavior\//g, '')
      .replace(/action\/awsApiCallAction\//g, '')
      .replace(/remoteIpDetails\//g, '')
      .replace(/organization\//g, '')
      .replace(/geoLocation\//g, '')
      .replace(/\//g, ' ')
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
      .trim();
  }

  formatSimpleKey(key: string): string {
    // Simple key formatting - just make it readable
    return key
      .replace(/aws\/guardduty\/service\//g, '')
      .replace(/additionalInfo\//g, '')
      .replace(/action\/awsApiCallAction\//g, '')
      .replace(/remoteIpDetails\//g, '')
      .replace(/\//g, ' → ')
      .replace(/([A-Z])/g, ' $1')
      .trim();
  }

  formatSimpleValue(value: any): string {
    if (value === null || value === undefined) {
      return 'N/A';
    }
    
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    
    // Don't filter out empty strings - they might be meaningful
    return String(value);
  }

  formatProductFieldValue(value: any): string {
    if (value === null || value === undefined || value === '') {
      return '';
    }
    
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    
    const stringValue = String(value).trim();
    
    // Don't show empty strings
    if (stringValue === '') {
      return '';
    }
    
    return stringValue;
  }

  formatResourceSectionTitle(sectionKey: string): string {
    // Convert AWS resource type names to readable titles
    const titleMappings: { [key: string]: string } = {
      'AwsIamAccessKey': 'IAM Access Key Details',
      'AwsS3Bucket': 'S3 Bucket Details',
      'AwsEc2Instance': 'EC2 Instance Details',
      'AwsEc2SecurityGroup': 'Security Group Details',
      'AwsEc2Subnet': 'Subnet Details',
      'AwsEc2Vpc': 'VPC Details',
      'AwsCloudTrailTrail': 'CloudTrail Details',
      'AwsRdsDbInstance': 'RDS Instance Details',
      'AwsLambdaFunction': 'Lambda Function Details'
    };

    return titleMappings[sectionKey] || sectionKey.replace(/([A-Z])/g, ' $1').trim();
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

  /**
   * Determine if session tracking should be enabled for this finding
   * Only track sessions for CRITICAL and HIGH severity findings
   */
  private shouldTrackSession(finding: any): boolean {
    console.log('shouldTrackSession called with finding:', {
      id: finding?.Id,
      severity: finding?.Severity?.Label,
      hasId: !!finding?.Id,
      hasSeverity: !!finding?.Severity?.Label
    });
    
    if (!finding || !finding.Severity || !finding.Severity.Label) {
      console.log('shouldTrackSession: false - missing finding data');
      return false;
    }
    
    const severity = finding.Severity.Label.toUpperCase();
    const shouldTrack = severity === 'CRITICAL' || severity === 'HIGH';
    
    console.log('shouldTrackSession:', shouldTrack, 'for severity:', severity);
    return shouldTrack;
  }

  /**
   * Track session start when component loads
   */
  private trackSessionStart(findingId: string): void {
    console.log('trackSessionStart called for finding:', findingId);
    try {
      this.sessionTrackingService.startSession(findingId).subscribe({
        next: () => {
          console.log('Session tracking started for finding:', findingId);
        },
        error: (error) => {
          console.error('Failed to start session tracking:', error);
          // Don't show error to user - session tracking is background functionality
        }
      });
    } catch (error) {
      console.error('Error starting session tracking:', error);
      // Don't show error to user - session tracking is background functionality
    }
  }

  /**
   * Track session end when status changes to RESOLVED or SUPPRESSED
   */
  private trackSessionEnd(findingId: string, status: 'RESOLVED' | 'SUPPRESSED'): void {
    try {
      this.sessionTrackingService.endSession(findingId, status).subscribe({
        next: () => {
          console.log('Session tracking ended for finding:', findingId, 'with status:', status);
        },
        error: (error) => {
          console.error('Failed to end session tracking:', error);
          // Don't show error to user - session tracking is background functionality
        }
      });
    } catch (error) {
      console.error('Error ending session tracking:', error);
      // Don't show error to user - session tracking is background functionality
    }
  }
}