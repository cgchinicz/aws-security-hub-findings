# Design Document: Security Findings Workflow

## Overview

This design implements a real-time workflow tracking system for AWS Security Hub findings that prevents multiple SOC analysts from working on the same critical or high-severity findings simultaneously. The system extends the existing findings management application with session tracking capabilities, providing visual indicators of active review sessions while maintaining a complete audit trail.

## Architecture

The system follows a three-tier architecture that integrates seamlessly with the existing AWS Security Hub findings application:

### Frontend Layer (Angular)
- Extends existing findings components with session tracking
- Displays active sessions with visual indicators (red email text)
- Manages JWT token extraction for analyst identification
- Integrates with existing refresh mechanisms (auto-refresh, manual refresh)

### Backend Layer (AWS Lambda)
- Extends existing API endpoints with session data
- Manages DynamoDB operations for workflow tracking
- Handles session lifecycle (open, update, resolve)
- Maintains backward compatibility with existing findings API

### Data Layer (DynamoDB)
- New Workflow_Tracker table for session audit trail
- Existing Security Hub findings data (unchanged)
- Optimized queries for real-time session lookup

## Components and Interfaces

### Frontend Components

#### FindingDetailComponent (Enhanced)
```typescript
interface FindingDetailComponent {
  // Existing functionality preserved
  
  // New session tracking methods
  trackSessionStart(findingId: string): void;
  trackSessionEnd(findingId: string, status: 'RESOLVED' | 'SUPPRESSED'): void;
  extractAnalystEmail(): string;
}
```

#### FindingsListComponent (Enhanced)
```typescript
interface FindingsListComponent {
  // Existing functionality preserved
  
  // New session display methods
  displayActiveSession(finding: Finding): void;
  formatAnalystEmail(email: string): string;
  refreshSessionData(): void;
}
```

#### SessionTrackingService (New)
```typescript
interface SessionTrackingService {
  startSession(findingId: string): Observable<void>;
  endSession(findingId: string, status: string): Observable<void>;
  getAnalystEmail(): string;
  getCurrentTimestamp(): string;
}
```

### Backend Components

#### Enhanced Lambda Function
```python
class FindingsHandler:
    # Existing methods preserved
    
    # New session tracking methods
    def track_session_start(self, event: dict) -> dict
    def track_session_end(self, event: dict) -> dict
    def get_active_sessions(self) -> dict
    def enrich_findings_with_sessions(self, findings: list) -> list
```

#### WorkflowTracker (New)
```python
class WorkflowTracker:
    def create_session(self, finding_id: str, analyst_email: str, timestamp: str) -> None
    def update_session_resolution(self, finding_id: str, resolver_email: str, timestamp: str) -> None
    def get_active_sessions(self) -> dict
    def extract_finding_id(self, finding_arn: str) -> str
```

### API Interfaces

#### Enhanced Findings API
```json
// Existing GET /findings response enhanced with session data
{
  "findings": [
    {
      "id": "f64d5ee8-6f7a-48e8-9b59-12a750361",
      "title": "S3 bucket encryption not enabled",
      "severity": "HIGH",
      "status": "NEW",
      // New session fields
      "activeSession": {
        "analystEmail": "analyst@company.com",
        "openedAt": "2024-12-29T10:30:00Z"
      }
    }
  ]
}
```

#### New Session Tracking Endpoints
```json
// POST /findings/{id}/session/start
{
  "findingId": "f64d5ee8-6f7a-48e8-9b59-12a750361",
  "analystEmail": "analyst@company.com",
  "timestamp": "2024-12-29T10:30:00Z"
}

// POST /findings/{id}/session/end
{
  "findingId": "f64d5ee8-6f7a-48e8-9b59-12a750361",
  "status": "RESOLVED",
  "resolverEmail": "analyst@company.com",
  "timestamp": "2024-12-29T11:45:00Z"
}
```

## Data Models

### Workflow_Tracker Table Schema
```json
{
  "TableName": "workflow_tracker",
  "KeySchema": [
    {
      "AttributeName": "finding_id",
      "KeyType": "HASH"
    }
  ],
  "AttributeDefinitions": [
    {
      "AttributeName": "finding_id",
      "AttributeType": "S"
    }
  ],
  "GlobalSecondaryIndexes": [
    {
      "IndexName": "analyst-email-index",
      "KeySchema": [
        {
          "AttributeName": "opener_email",
          "KeyType": "HASH"
        }
      ]
    }
  ]
}
```

### Session Record Structure
```json
{
  "finding_id": "f64d5ee8-6f7a-48e8-9b59-12a750361",
  "opener_email": "analyst1@company.com",
  "open_timestamp": "2024-12-29T10:30:00Z",
  "resolver_email": "analyst1@company.com",
  "resolution_timestamp": "2024-12-29T11:45:00Z",
  "ttl": 1735574700
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

<function_calls>
<invoke name="prework">
<parameter name="featureName">security-findings-workflow

### Property 1: Session Data Transmission
*For any* finding detail opening event, the frontend should send exactly three pieces of data: finding ID, current timestamp, and analyst email to the backend
**Validates: Requirements 1.1**

### Property 2: Session Data Persistence
*For any* valid session tracking data received by the backend, it should be successfully stored in the Workflow_Tracker table
**Validates: Requirements 1.2**

### Property 3: Finding ID Extraction
*For any* valid AWS Security Hub finding ARN, the backend should correctly extract the finding ID portion
**Validates: Requirements 1.3**

### Property 4: JWT Email Extraction
*For any* valid JWT token stored in the frontend, the system should successfully extract the analyst email address
**Validates: Requirements 1.4**

### Property 5: Session Data Enrichment
*For any* findings request processed by the backend, active session information should be included with each finding that has an active session
**Validates: Requirements 2.1**

### Property 6: Active Session Display
*For any* finding with an active session (no resolution timestamp), the frontend should display the reviewing analyst's email in red text
**Validates: Requirements 2.2**

### Property 7: Resolution Data Transmission
*For any* finding status change to "RESOLVED" or "SUPPRESSED", the frontend should send resolution data including timestamp and resolver email to the backend
**Validates: Requirements 3.1, 3.2**

### Property 8: Session Resolution Updates
*For any* resolution data received by the backend, the existing session record should be updated with resolution timestamp and resolver email
**Validates: Requirements 3.3**

### Property 9: Audit Trail Preservation
*For any* resolved finding, the complete audit trail should be preserved in the Workflow_Tracker table
**Validates: Requirements 3.4**

### Property 10: Active Session Queries
*For any* findings request, the backend should query the Workflow_Tracker table for active sessions (records without resolution timestamp)
**Validates: Requirements 4.3**

### Property 11: Data Schema Compliance
*For any* session record stored in Workflow_Tracker, it should contain all required fields: finding ID, opener email, open timestamp, resolver email, and resolution timestamp
**Validates: Requirements 5.1**

### Property 12: Data Integrity Maintenance
*For any* session record creation or update operation, the backend should ensure data integrity and proper indexing
**Validates: Requirements 5.3**

### Property 13: Error Handling Without Corruption
*For any* system failure scenario, the backend should handle errors gracefully without corrupting existing data
**Validates: Requirements 5.4**

## Error Handling

### Frontend Error Handling
- **JWT Token Issues**: Graceful degradation when JWT token is invalid or missing
- **Network Failures**: Retry logic for session tracking API calls
- **Session Display Errors**: Fallback to normal display when session data is unavailable

### Backend Error Handling
- **DynamoDB Failures**: Proper error responses without affecting findings retrieval
- **ARN Parsing Errors**: Validation and error logging for malformed ARNs
- **Concurrent Updates**: Optimistic locking for session record updates

### Infrastructure Error Handling
- **Table Creation Failures**: Terraform retry logic and error reporting
- **Deployment Verification**: Automated checks for table existence and configuration

## Testing Strategy

### Unit Testing
- JWT token parsing and email extraction
- ARN parsing and finding ID extraction
- DynamoDB record creation and updates
- Frontend component session display logic
- Error handling scenarios

### Property-Based Testing
- **Framework**: Jest with fast-check for frontend, pytest with Hypothesis for backend
- **Configuration**: Minimum 100 iterations per property test
- **Coverage**: All 13 correctness properties implemented as property tests
- **Tagging**: Each test tagged with **Feature: security-findings-workflow, Property N: [property description]**

### Integration Testing
- End-to-end session tracking workflow
- Integration with existing findings refresh mechanisms
- DynamoDB table operations and queries
- Terraform infrastructure deployment

The testing approach ensures comprehensive validation of both specific examples and universal properties across all possible inputs, providing confidence in the system's correctness and reliability.