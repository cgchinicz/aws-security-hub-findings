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
import { MatTabsModule } from '@angular/material/tabs';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatDividerModule } from '@angular/material/divider';
import { FindingsService, SecurityHubFinding } from '../../core/services/findings.service';
import { SessionTrackingService } from '../../core/services/session-tracking.service';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-finding-detail-redesigned',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatMenuModule,
    MatSnackBarModule,
    MatTabsModule,
    MatExpansionModule,
    MatDividerModule
  ],
  template: `
    <div class="aws-console-layout" *ngIf="finding$ | async as finding; else loadingTemplate">
      <!-- Header Section -->
      <div class="aws-console-header">
        <div class="header-content">
          <div class="breadcrumb">
            <button mat-button (click)="goBack()" class="breadcrumb-link">
              <mat-icon>arrow_back</mat-icon>
              Security Hub
            </button>
            <mat-icon class="breadcrumb-separator">chevron_right</mat-icon>
            <span class="breadcrumb-current">Findings</span>
          </div>
          
          <div class="finding-header">
            <h1 class="finding-title">{{ finding.Title }}</h1>
            <div class="finding-meta">
              <span class="finding-id">{{ finding.Id }}</span>
            </div>
          </div>

          <div class="header-actions">
            <button mat-raised-button class="aws-button secondary" [matMenuTriggerFor]="workflowMenu">
              <mat-icon>edit</mat-icon>
              Update Status
            </button>
            <button mat-raised-button class="aws-button secondary" *ngIf="finding.SourceUrl" (click)="openSourceUrl(finding.SourceUrl)">
              <mat-icon>open_in_new</mat-icon>
              View in AWS Console
            </button>
            <button mat-raised-button class="aws-button secondary" (click)="downloadFindingAsJson(finding)">
              <mat-icon>download</mat-icon>
              Export Finding
            </button>
            <mat-menu #workflowMenu="matMenu">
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
            </mat-menu>
          </div>
        </div>
      </div>

      <!-- Main Content Area -->
      <div class="aws-console-content">
        <div class="content-layout">
          <!-- Main Content -->
          <div class="main-content">
            <mat-tab-group class="content-tabs" animationDuration="0ms">
              
              <!-- Overview Tab -->
              <mat-tab label="Overview">
                <div class="tab-content">
                  
                  <!-- Description -->
                  <div class="aws-info-card">
                    <div class="card-header">
                      <h3>Description</h3>
                    </div>
                    <div class="card-content">
                      <p class="description-text">{{ finding.Description }}</p>
                    </div>
                  </div>

                  <!-- Finding Types -->
                  <div class="aws-info-card" *ngIf="finding.Types?.length">
                    <div class="card-header">
                      <h3>Finding Types</h3>
                    </div>
                    <div class="card-content">
                      <div class="types-container">
                        <span class="type-chip" *ngFor="let type of finding.Types">
                          {{ type }}
                        </span>
                      </div>
                    </div>
                  </div>

                  <!-- Compliance Information -->
                  <div class="aws-info-card" *ngIf="finding.Compliance && hasContent(finding.Compliance)">
                    <div class="card-header">
                      <h3>Compliance</h3>
                    </div>
                    <div class="card-content">
                      <div class="compliance-grid">
                        <div class="compliance-item" *ngIf="finding.Compliance.Status">
                          <span class="label">Status:</span>
                          <span class="compliance-chip" [class]="finding.Compliance.Status.toLowerCase()">
                            {{ finding.Compliance.Status }}
                          </span>
                        </div>
                        <div class="compliance-item" *ngIf="finding.Compliance.RelatedRequirements?.length">
                          <span class="label">Related Requirements:</span>
                          <div class="requirements-list">
                            <span class="requirement-chip" *ngFor="let req of finding.Compliance.RelatedRequirements">
                              {{ req }}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Remediation -->
                  <div class="aws-info-card" *ngIf="finding.Remediation?.Available">
                    <div class="card-header">
                      <h3>Remediation</h3>
                    </div>
                    <div class="card-content">
                      <p *ngIf="finding.Remediation.Text" class="remediation-text">{{ finding.Remediation.Text }}</p>
                      <button mat-raised-button class="aws-button primary" *ngIf="finding.Remediation.Url" 
                              (click)="openRemediationUrl(finding.Remediation.Url)">
                        <mat-icon>open_in_new</mat-icon>
                        View Remediation Guide
                      </button>
                    </div>
                  </div>

                </div>
              </mat-tab>

              <!-- Threat Intelligence Tab -->
              <mat-tab label="Threat Intelligence">
                <div class="tab-content" *ngIf="finding.ProductFields && objectKeys(finding.ProductFields).length > 0">
                  
                  <!-- Network Information -->
                  <mat-expansion-panel class="threat-panel" [expanded]="true" *ngIf="getNetworkDetails(finding.ProductFields).length > 0">
                    <mat-expansion-panel-header>
                      <mat-panel-title>
                        <mat-icon>public</mat-icon>
                        Network Information
                      </mat-panel-title>
                      <mat-panel-description>
                        IP addresses, geolocation, and network details
                      </mat-panel-description>
                    </mat-expansion-panel-header>
                    <div class="threat-details-grid">
                      <div class="threat-item" *ngFor="let detail of getNetworkDetails(finding.ProductFields)">
                        <span class="threat-label">{{ detail.label }}</span>
                        <span class="threat-value">{{ detail.value }}</span>
                      </div>
                    </div>
                  </mat-expansion-panel>

                  <!-- Action Details -->
                  <mat-expansion-panel class="threat-panel" [expanded]="true" *ngIf="getActionDetails(finding.ProductFields).length > 0">
                    <mat-expansion-panel-header>
                      <mat-panel-title>
                        <mat-icon>api</mat-icon>
                        Action Details
                      </mat-panel-title>
                      <mat-panel-description>
                        API calls, services, and authentication methods
                      </mat-panel-description>
                    </mat-expansion-panel-header>
                    <div class="threat-details-grid">
                      <div class="threat-item" *ngFor="let detail of getActionDetails(finding.ProductFields)">
                        <span class="threat-label">{{ detail.label }}</span>
                        <span class="threat-value">{{ detail.value }}</span>
                      </div>
                    </div>
                  </mat-expansion-panel>

                  <!-- Behavioral Analysis -->
                  <mat-expansion-panel class="threat-panel" [expanded]="true" *ngIf="getBehavioralDetails(finding.ProductFields).length > 0">
                    <mat-expansion-panel-header>
                      <mat-panel-title>
                        <mat-icon>psychology</mat-icon>
                        Behavioral Analysis
                      </mat-panel-title>
                      <mat-panel-description>
                        Profiled behavior patterns and historical analysis
                      </mat-panel-description>
                    </mat-expansion-panel-header>
                    <div class="threat-details-grid">
                      <div class="threat-item" *ngFor="let detail of getBehavioralDetails(finding.ProductFields)">
                        <span class="threat-label">{{ detail.label }}</span>
                        <span class="threat-value">{{ detail.value }}</span>
                      </div>
                    </div>
                  </mat-expansion-panel>

                  <!-- Anomaly Detection -->
                  <mat-expansion-panel class="threat-panel" [expanded]="true" *ngIf="getAnomalyDetails(finding.ProductFields).length > 0">
                    <mat-expansion-panel-header>
                      <mat-panel-title>
                        <mat-icon>warning</mat-icon>
                        Anomaly Detection
                      </mat-panel-title>
                      <mat-panel-description>
                        Unusual patterns and anomalous behavior
                      </mat-panel-description>
                    </mat-expansion-panel-header>
                    <div class="threat-details-grid">
                      <div class="threat-item" *ngFor="let detail of getAnomalyDetails(finding.ProductFields)">
                        <span class="threat-label">{{ detail.label }}</span>
                        <span class="threat-value">{{ detail.value }}</span>
                      </div>
                    </div>
                  </mat-expansion-panel>

                  <!-- Additional Product Fields -->
                  <mat-expansion-panel class="threat-panel" *ngIf="getOtherProductFields(finding.ProductFields).length > 0">
                    <mat-expansion-panel-header>
                      <mat-panel-title>
                        <mat-icon>info</mat-icon>
                        Additional Information
                      </mat-panel-title>
                      <mat-panel-description>
                        Other product-specific details
                      </mat-panel-description>
                    </mat-expansion-panel-header>
                    <div class="threat-details-grid">
                      <div class="threat-item" *ngFor="let detail of getOtherProductFields(finding.ProductFields)">
                        <span class="threat-label">{{ detail.label }}</span>
                        <span class="threat-value">{{ detail.value }}</span>
                      </div>
                    </div>
                  </mat-expansion-panel>

                </div>
                <div class="tab-content" *ngIf="!finding.ProductFields || objectKeys(finding.ProductFields).length === 0">
                  <div class="empty-state">
                    <mat-icon>info</mat-icon>
                    <h3>No Threat Intelligence Available</h3>
                    <p>This finding does not contain additional threat intelligence data.</p>
                  </div>
                </div>
              </mat-tab>

              <!-- Resources Tab -->
              <mat-tab label="Resources">
                <div class="tab-content">
                  <div class="aws-info-card" *ngFor="let resource of finding.Resources; let i = index">
                    <div class="card-header">
                      <h3>{{ resource.Type }} - Resource {{ i + 1 }}</h3>
                      <span class="resource-region">{{ resource.Region }}</span>
                    </div>
                    <div class="card-content">
                      <div class="resource-id">
                        <span class="label">Resource ID:</span>
                        <span class="monospace-value">{{ resource.Id }}</span>
                      </div>
                      
                      <!-- Resource Tags -->
                      <div class="resource-section" *ngIf="resource.Tags && objectKeys(resource.Tags).length > 0">
                        <h4>Tags</h4>
                        <div class="tags-grid">
                          <div class="tag-item" *ngFor="let tag of objectKeys(resource.Tags)">
                            <span class="tag-key">{{ tag }}</span>
                            <span class="tag-value">{{ resource.Tags[tag] }}</span>
                          </div>
                        </div>
                      </div>

                      <!-- Resource Details -->
                      <div class="resource-section" *ngIf="resource.Details && objectKeys(resource.Details).length > 0">
                        <h4>Resource Details</h4>
                        <div class="resource-details-sections">
                          <mat-expansion-panel *ngFor="let section of getResourceDetailSections(resource.Details)" class="resource-detail-panel">
                            <mat-expansion-panel-header>
                              <mat-panel-title>{{ section.title }}</mat-panel-title>
                            </mat-expansion-panel-header>
                            <div class="resource-details-grid">
                              <div class="resource-detail-item" *ngFor="let detail of section.details">
                                <span class="detail-key">{{ detail.key }}</span>
                                <span class="detail-value">{{ detail.value }}</span>
                              </div>
                            </div>
                          </mat-expansion-panel>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="empty-state" *ngIf="!finding.Resources || finding.Resources.length === 0">
                    <mat-icon>cloud_off</mat-icon>
                    <h3>No Resources</h3>
                    <p>This finding does not specify any affected resources.</p>
                  </div>
                </div>
              </mat-tab>

            </mat-tab-group>
          </div>

          <!-- Sidebar -->
          <div class="sidebar">
            <!-- Key Information -->
            <div class="aws-info-card">
              <div class="card-header">
                <h3>Key Information</h3>
              </div>
              <div class="card-content">
                <div class="sidebar-item">
                  <span class="sidebar-label">Severity</span>
                  <span class="severity-chip" [class]="finding.Severity.Label.toLowerCase()">
                    {{ finding.Severity.Label }}
                  </span>
                </div>
                <div class="sidebar-item">
                  <span class="sidebar-label">Status</span>
                  <span class="status-chip" [class]="finding.WorkflowStatus.toLowerCase()">
                    {{ finding.WorkflowStatus }}
                  </span>
                </div>
                <div class="sidebar-item">
                  <span class="sidebar-label">Record State</span>
                  <span class="sidebar-value">{{ finding.RecordState }}</span>
                </div>
              </div>
            </div>

            <!-- Account Information -->
            <div class="aws-info-card">
              <div class="card-header">
                <h3>Account Information</h3>
              </div>
              <div class="card-content">
                <div class="sidebar-item" *ngIf="finding.AwsAccountName">
                  <span class="sidebar-label">Account Name</span>
                  <span class="sidebar-value">{{ finding.AwsAccountName }}</span>
                </div>
                <div class="sidebar-item">
                  <span class="sidebar-label">Account ID</span>
                  <span class="sidebar-value monospace">{{ finding.AccountId }}</span>
                </div>
                <div class="sidebar-item">
                  <span class="sidebar-label">Region</span>
                  <span class="sidebar-value">{{ finding.Region }}</span>
                </div>
                <div class="sidebar-item" *ngIf="finding.CompanyName">
                  <span class="sidebar-label">Company</span>
                  <span class="sidebar-value">{{ finding.CompanyName }}</span>
                </div>
              </div>
            </div>

            <!-- Product Information -->
            <div class="aws-info-card">
              <div class="card-header">
                <h3>Product Information</h3>
              </div>
              <div class="card-content">
                <div class="sidebar-item">
                  <span class="sidebar-label">Product</span>
                  <span class="sidebar-value">{{ finding.Product }}</span>
                </div>
                <div class="sidebar-item" *ngIf="finding.GeneratorId">
                  <span class="sidebar-label">Generator ID</span>
                  <span class="sidebar-value monospace">{{ finding.GeneratorId | slice:0:50 }}...</span>
                </div>
                <div class="sidebar-item" *ngIf="finding.SchemaVersion">
                  <span class="sidebar-label">Schema Version</span>
                  <span class="sidebar-value">{{ finding.SchemaVersion }}</span>
                </div>
              </div>
            </div>

            <!-- Timestamps -->
            <div class="aws-info-card">
              <div class="card-header">
                <h3>Timeline</h3>
              </div>
              <div class="card-content">
                <div class="sidebar-item">
                  <span class="sidebar-label">Created</span>
                  <span class="sidebar-value">{{ finding.CreatedAt }}</span>
                </div>
                <div class="sidebar-item">
                  <span class="sidebar-label">Last Updated</span>
                  <span class="sidebar-value">{{ finding.UpdatedAt }}</span>
                </div>
                <div class="sidebar-item" *ngIf="finding.ProcessedAt">
                  <span class="sidebar-label">Processed</span>
                  <span class="sidebar-value">{{ finding.ProcessedAt }}</span>
                </div>
              </div>
            </div>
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
    }

    .breadcrumb {
      display: flex;
      align-items: center;
      margin-bottom: var(--spacing-md);
      font-size: 14px;
    }

    .breadcrumb-link {
      color: var(--aws-accent);
      padding: 0;
      min-width: auto;
      font-size: 14px;
    }

    .breadcrumb-separator {
      margin: 0 var(--spacing-xs);
      color: var(--aws-text-disabled);
      font-size: 16px;
    }

    .breadcrumb-current {
      color: var(--aws-text-secondary);
    }

    .finding-header {
      margin-bottom: var(--spacing-lg);
    }

    .finding-title {
      font-size: 24px;
      font-weight: 400;
      margin: 0 0 var(--spacing-xs) 0;
      color: var(--aws-text-primary);
      line-height: 1.3;
    }

    .finding-meta {
      display: flex;
      align-items: center;
      gap: var(--spacing-md);
    }

    .finding-id {
      font-family: monospace;
      background-color: var(--aws-background);
      padding: 4px 8px;
      border-radius: var(--border-radius-sm);
      font-size: 12px;
      color: var(--aws-text-secondary);
      border: 1px solid var(--aws-border);
    }

    .header-actions {
      display: flex;
      gap: var(--spacing-sm);
      flex-wrap: wrap;
    }

    .aws-console-content {
      max-width: 1400px;
      margin: 0 auto;
      padding: var(--spacing-lg);
    }

    .content-layout {
      display: flex;
      gap: var(--spacing-lg);
    }

    .main-content {
      flex: 1;
      min-width: 0;
    }

    .sidebar {
      width: 320px;
      flex-shrink: 0;
    }

    .content-tabs {
      background-color: var(--aws-surface);
      border-radius: var(--border-radius-lg);
      border: 1px solid var(--aws-border);
      overflow: hidden;
    }

    .tab-content {
      padding: var(--spacing-lg);
      min-height: 400px;
    }

    .description-text {
      line-height: 1.6;
      color: var(--aws-text-primary);
      margin: 0;
    }

    .types-container {
      display: flex;
      flex-wrap: wrap;
      gap: var(--spacing-xs);
    }

    .type-chip {
      background-color: var(--aws-selected);
      color: var(--aws-accent);
      font-size: 11px;
      font-weight: 500;
      padding: 4px 8px;
      border-radius: var(--border-radius-sm);
      border: 1px solid var(--aws-accent);
    }

    .compliance-grid {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-md);
    }

    .compliance-item {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-xs);
    }

    .label {
      font-weight: 600;
      color: var(--aws-text-primary);
      font-size: 13px;
    }

    .requirements-list {
      display: flex;
      flex-wrap: wrap;
      gap: var(--spacing-xs);
    }

    .requirement-chip {
      background-color: var(--aws-background);
      color: var(--aws-text-secondary);
      font-size: 11px;
      padding: 2px 6px;
      border-radius: var(--border-radius-sm);
      border: 1px solid var(--aws-border);
    }

    .remediation-text {
      margin-bottom: var(--spacing-md);
      line-height: 1.5;
    }

    .threat-panel {
      margin-bottom: var(--spacing-md);
      border: 1px solid var(--aws-border);
      border-radius: var(--border-radius-md);
      
      &:last-child {
        margin-bottom: 0;
      }
    }

    .threat-details-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: var(--spacing-md);
      padding: var(--spacing-md);
    }

    .threat-item {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-xs);
      padding: var(--spacing-sm);
      background-color: var(--aws-background);
      border-radius: var(--border-radius-sm);
      border: 1px solid var(--aws-border-light);
    }

    .threat-label {
      font-weight: 600;
      font-size: 12px;
      color: var(--aws-text-primary);
    }

    .threat-value {
      font-size: 13px;
      color: var(--aws-text-secondary);
      word-break: break-all;
      font-family: monospace;
      background-color: var(--aws-surface);
      padding: 4px 6px;
      border-radius: 2px;
      border: 1px solid var(--aws-border-light);
    }

    .resource-region {
      background-color: var(--aws-selected);
      color: var(--aws-accent);
      font-size: 11px;
      padding: 2px 6px;
      border-radius: var(--border-radius-sm);
      border: 1px solid var(--aws-accent);
    }

    .resource-id {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-xs);
      margin-bottom: var(--spacing-md);
    }

    .monospace-value {
      font-family: monospace;
      background-color: var(--aws-background);
      padding: 4px 8px;
      border-radius: var(--border-radius-sm);
      font-size: 12px;
      word-break: break-all;
      border: 1px solid var(--aws-border);
    }

    .resource-section {
      margin-top: var(--spacing-lg);
    }

    .resource-section h4 {
      font-size: 14px;
      font-weight: 600;
      margin: 0 0 var(--spacing-sm) 0;
      color: var(--aws-text-primary);
    }

    .tags-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: var(--spacing-sm);
    }

    .tag-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: var(--spacing-xs);
      background-color: var(--aws-background);
      border-radius: var(--border-radius-sm);
      border: 1px solid var(--aws-border-light);
    }

    .tag-key {
      font-weight: 600;
      font-size: 11px;
      color: var(--aws-text-primary);
    }

    .tag-value {
      font-size: 12px;
      color: var(--aws-text-secondary);
    }

    .resource-details-sections {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-sm);
    }

    .resource-detail-panel {
      border: 1px solid var(--aws-border-light);
      border-radius: var(--border-radius-sm);
    }

    .resource-details-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: var(--spacing-sm);
      padding: var(--spacing-sm);
    }

    .resource-detail-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: var(--spacing-xs);
      background-color: var(--aws-surface);
      border-radius: var(--border-radius-sm);
      border: 1px solid var(--aws-border-light);
    }

    .detail-key {
      font-weight: 600;
      font-size: 11px;
      color: var(--aws-text-primary);
    }

    .detail-value {
      font-size: 12px;
      color: var(--aws-text-secondary);
      word-break: break-word;
    }

    .sidebar-item {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-xs);
      margin-bottom: var(--spacing-md);
    }

    .sidebar-item:last-child {
      margin-bottom: 0;
    }

    .sidebar-label {
      font-size: 12px;
      font-weight: 600;
      color: var(--aws-text-secondary);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .sidebar-value {
      font-size: 13px;
      color: var(--aws-text-primary);
      word-break: break-word;
      
      &.monospace {
        font-family: monospace;
        background-color: var(--aws-background);
        padding: 4px 6px;
        border-radius: var(--border-radius-sm);
        border: 1px solid var(--aws-border);
      }
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--spacing-xxl);
      text-align: center;
      color: var(--aws-text-secondary);
    }

    .empty-state mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      margin-bottom: var(--spacing-md);
      color: var(--aws-text-disabled);
    }

    .empty-state h3 {
      margin: 0 0 var(--spacing-sm) 0;
      color: var(--aws-text-primary);
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 400px;
      background-color: var(--aws-surface);
    }

    .loading-container p {
      margin-top: var(--spacing-md);
      color: var(--aws-text-secondary);
    }

    // Responsive design
    @media (max-width: 1024px) {
      .content-layout {
        flex-direction: column;
      }

      .sidebar {
        width: 100%;
      }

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
      }

      .finding-title {
        font-size: 20px;
      }

      .header-actions {
        flex-direction: column;
      }

      .threat-details-grid,
      .resource-details-grid,
      .tags-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class FindingDetailRedesignedComponent implements OnInit {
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
    console.log('🔍 DEBUG: FindingDetailRedesignedComponent ngOnInit called');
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
        console.log('🔍 DEBUG: Finding severity:', finding?.Severity?.Label);
      });
    } else {
      console.log('🔍 DEBUG: No findingId found in route');
    }
  }

  goBack(): void {
    this.router.navigate(['/findings']);
  }

  openRemediationUrl(url: string): void {
    window.open(url, '_blank');
  }

  openSourceUrl(url: string): void {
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

  // Threat intelligence categorization methods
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

  getActionDetails(productFields: any): Array<{label: string, value: string}> {
    const actionDetails: Array<{label: string, value: string}> = [];
    
    for (const [key, value] of Object.entries(productFields)) {
      if (key.includes('action/') || key.includes('api') || key.includes('service') || key.includes('authenticationMethod')) {
        const label = this.formatProductFieldLabel(key);
        const formattedValue = this.formatProductFieldValue(value);
        if (formattedValue && formattedValue !== 'N/A' && formattedValue.trim() !== '') {
          actionDetails.push({ label, value: formattedValue });
        }
      }
    }
    
    return actionDetails;
  }

  getBehavioralDetails(productFields: any): Array<{label: string, value: string}> {
    const behavioralDetails: Array<{label: string, value: string}> = [];
    
    for (const [key, value] of Object.entries(productFields)) {
      if (key.includes('profiledBehavior') || key.includes('historical')) {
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
          !key.includes('unusual') && !key.includes('rare') && !key.includes('historical')) {
        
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

  formatDetailValue(value: any): string {
    if (value === null || value === undefined) {
      return 'N/A';
    }
    if (Array.isArray(value)) {
      return value.join(', ');
    }
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  }

  formatResourceDetailKey(key: string): string {
    // Format resource detail keys for better readability
    return key.replace(/\./g, ' → ')
              .replace(/([A-Z])/g, ' $1')
              .trim();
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
    console.log('🔍 shouldTrackSession called with finding:', {
      id: finding?.Id,
      severity: finding?.Severity?.Label,
      hasId: !!finding?.Id,
      hasSeverity: !!finding?.Severity?.Label
    });
    
    if (!finding || !finding.Severity || !finding.Severity.Label) {
      console.log('🔍 shouldTrackSession: false - missing finding data');
      return false;
    }
    
    const severity = finding.Severity.Label.toUpperCase();
    const shouldTrack = severity === 'CRITICAL' || severity === 'HIGH';
    
    console.log('🔍 shouldTrackSession:', shouldTrack, 'for severity:', severity);
    return shouldTrack;
  }

  /**
   * Track session start when component loads
   */
  private trackSessionStart(findingId: string): void {
    console.log('🔍 trackSessionStart called for finding:', findingId);
    try {
      this.sessionTrackingService.startSession(findingId).subscribe({
        next: () => {
          console.log('✅ Session tracking started for finding:', findingId);
        },
        error: (error) => {
          console.error('❌ Failed to start session tracking:', error);
          // Don't show error to user - session tracking is background functionality
        }
      });
    } catch (error) {
      console.error('❌ Error starting session tracking:', error);
      // Don't show error to user - session tracking is background functionality
    }
  }

  /**
   * Track session end when status changes to RESOLVED or SUPPRESSED
   */
  private trackSessionEnd(findingId: string, status: 'RESOLVED' | 'SUPPRESSED'): void {
    console.log('🔍 trackSessionEnd called for finding:', findingId, 'with status:', status);
    try {
      this.sessionTrackingService.endSession(findingId, status).subscribe({
        next: () => {
          console.log('✅ Session tracking ended for finding:', findingId, 'with status:', status);
        },
        error: (error) => {
          console.error('❌ Failed to end session tracking:', error);
          // Don't show error to user - session tracking is background functionality
        }
      });
    } catch (error) {
      console.error('❌ Error ending session tracking:', error);
      // Don't show error to user - session tracking is background functionality
    }
  }
}