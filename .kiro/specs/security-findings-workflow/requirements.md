# Requirements Document

## Introduction

This document specifies the requirements for a security findings workflow system that prevents multiple SOC analysts from working on the same critical or high-severity security finding simultaneously. The system provides real-time visibility into which analysts are currently reviewing specific findings.

## Glossary

- **Finding**: A security issue identified by AWS Security Hub with critical or high severity
- **Finding_ID**: The unique identifier extracted from the finding ARN (e.g., "f64d5ee8-6f7a-48e8-9b59-12a750361" from arn:aws:securityhub:us-east-1:641484007123:security-control/S3.13/finding/f64d5ee8-6f7a-48e8-9b59-12a750361def)
- **Frontend**: The Angular web application at aws.sechub.findings.chinicz.com
- **Backend**: The AWS Lambda function processing API requests
- **Analyst**: A SOC analyst using the application to review security findings
- **Workflow_Tracker**: The DynamoDB table storing complete audit trail of finding review sessions

## Requirements

### Requirement 1: Track Finding Review Sessions

**User Story:** As a SOC analyst, I want the system to track when I start reviewing a finding, so that other analysts know I'm working on it.

#### Acceptance Criteria

1. WHEN an analyst opens finding details, THE Frontend SHALL send the finding ID, current timestamp, and analyst email to the Backend
2. WHEN the Backend receives session tracking data, THE Backend SHALL store it in the Workflow_Tracker table
3. WHEN storing session data, THE Backend SHALL extract the finding ID from the complete finding ARN
4. WHEN extracting analyst email, THE Frontend SHALL retrieve it from the stored JWT token
5. WHEN sending timestamp data, THE Frontend SHALL use the client's local date and time

### Requirement 2: Display Active Review Sessions

**User Story:** As a SOC analyst, I want to see which findings are currently being reviewed by other analysts, so that I can avoid duplicate work.

#### Acceptance Criteria

1. WHEN the Frontend requests findings data, THE Backend SHALL include active session information with each finding
2. WHEN findings have active sessions (no resolution timestamp), THE Frontend SHALL display the reviewing analyst's email in red text
3. WHEN displaying findings list, THE Frontend SHALL show up to 200 findings with session status
4. WHEN no analyst is reviewing a finding, THE Frontend SHALL display the finding normally without email information
5. WHEN multiple refresh events occur, THE Frontend SHALL update session information every 60 seconds automatically

### Requirement 3: Complete Audit Trail for Finding Resolution

**User Story:** As a SOC analyst, I want the system to maintain a complete audit trail of who opened and closed findings, so that we have evidence of case handling.

#### Acceptance Criteria

1. WHEN an analyst changes finding status to "RESOLVED", THE Frontend SHALL send resolution data to the Backend with timestamp and analyst email
2. WHEN an analyst changes finding status to "SUPPRESSED", THE Frontend SHALL send resolution data to the Backend with timestamp and analyst email
3. WHEN the Backend receives resolution data, THE Backend SHALL update the existing record with resolution timestamp and resolver email
4. WHEN a finding is resolved, THE Backend SHALL preserve the complete audit trail in Workflow_Tracker
5. WHEN status changes occur on the finding detail page, THE Frontend SHALL trigger the resolution update workflow

### Requirement 4: Integrate with Existing Real-time Updates

**User Story:** As a SOC analyst, I want to receive updated session information through the existing refresh mechanism, so that I have current visibility into team activities without disrupting current functionality.

#### Acceptance Criteria

1. WHEN the existing auto-refresh mechanism runs, THE Backend SHALL include active session information with findings data
2. WHEN an analyst clicks the existing refresh button, THE Frontend SHALL receive updated findings with session data
3. WHEN the Backend processes findings requests, THE Backend SHALL query Workflow_Tracker for active sessions (records without resolution timestamp)
4. WHEN session data changes, THE Frontend SHALL update the display to reflect current analyst assignments
5. WHEN the existing 60-second auto-refresh occurs, THE Frontend SHALL display updated session information

### Requirement 5: Maintain Complete Audit Data

**User Story:** As a system administrator, I want complete audit trail data to be reliably stored and preserved, so that we have evidence of all case handling activities.

#### Acceptance Criteria

1. THE Workflow_Tracker table SHALL store finding ID, opener email, open timestamp, resolver email, and resolution timestamp
2. WHEN the infrastructure is deployed, THE Terraform configuration SHALL create the Workflow_Tracker table if it doesn't exist
3. WHEN session records are created or updated, THE Backend SHALL ensure data integrity and proper indexing
4. WHEN the system experiences failures, THE Backend SHALL handle errors gracefully without data corruption
5. WHEN deployment occurs, THE deployment script SHALL verify table creation and configuration