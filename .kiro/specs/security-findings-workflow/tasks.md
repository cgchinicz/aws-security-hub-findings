# Implementation Plan: Security Findings Workflow

## Overview

This implementation plan breaks down the security findings workflow feature into small, incremental tasks that preserve existing functionality. Each task builds upon the previous ones and includes comprehensive testing to ensure no regressions.

## Tasks

- [x] 1. Infrastructure Setup - DynamoDB Table
  - Create Terraform configuration for Workflow_Tracker DynamoDB table
  - Add table creation to existing Terraform modules without affecting current infrastructure
  - Verify table creation through deployment script
  - _Requirements: 5.2, 5.5_

- [x] 1.1 Write unit tests for Terraform DynamoDB configuration
  - Test table schema definition and indexing
  - _Requirements: 5.2_

- [x] 2. Backend - Core Session Tracking Infrastructure
  - [x] 2.1 Create WorkflowTracker class for DynamoDB operations
    - Implement basic CRUD operations for session records
    - Add ARN parsing utility for finding ID extraction
    - Ensure no impact on existing Lambda function structure
    - _Requirements: 1.2, 1.3, 5.1, 5.3_

  - [ ] 2.2 Write property test for ARN parsing
    - **Property 3: Finding ID Extraction**
    - **Validates: Requirements 1.3**

  - [x] 2.3 Write property test for session data persistence
    - **Property 2: Session Data Persistence**
    - **Validates: Requirements 1.2**

  - [x] 2.4 Write property test for data schema compliance
    - **Property 11: Data Schema Compliance**
    - **Validates: Requirements 5.1**

- [x] 3. Backend - Session Lifecycle Management
  - [x] 3.1 Add session start endpoint to existing Lambda function
    - Extend existing API routes without breaking current endpoints
    - Implement session creation logic
    - Add comprehensive error handling
    - _Requirements: 1.1, 1.2_

  - [x] 3.2 Write property test for session creation
    - **Property 1: Session Data Transmission**
    - **Validates: Requirements 1.1**

  - [x] 3.3 Add session end endpoint to existing Lambda function
    - Implement session resolution logic
    - Ensure backward compatibility with existing status update functionality
    - _Requirements: 3.1, 3.2, 3.3_

  - [x] 3.4 Write property test for session resolution
    - **Property 7: Resolution Data Transmission**
    - **Property 8: Session Resolution Updates**
    - **Validates: Requirements 3.1, 3.2, 3.3**

- [x] 4. Checkpoint - Backend Session Management
  - Ensure all tests pass, ask the user if questions arise.

- [-] 5. Backend - Findings API Enhancement
  - [x] 5.1 Enhance existing findings retrieval to include session data
    - Modify existing GET /findings endpoint to enrich data with active sessions
    - Ensure response format remains backward compatible
    - Preserve existing pagination and filtering logic
    - _Requirements: 2.1, 4.1, 4.3_

  - [x] 5.2 Write property test for session data enrichment
    - **Property 5: Session Data Enrichment**
    - **Validates: Requirements 2.1**

  - [x] 5.3 Write property test for active session queries
    - **Property 10: Active Session Queries**
    - **Validates: Requirements 4.3**

  - [x] 5.4 Add error handling for DynamoDB failures
    - Ensure findings retrieval works even when session tracking fails
    - Implement graceful degradation
    - _Requirements: 5.4_

  - [x] 5.5 Write property test for error handling
    - **Property 13: Error Handling Without Corruption**
    - **Validates: Requirements 5.4**

- [ ] 6. Frontend - Session Tracking Service
  - [ ] 6.1 Create SessionTrackingService
    - Implement JWT token parsing for analyst email extraction
    - Add methods for session start/end API calls
    - Ensure no impact on existing authentication service
    - _Requirements: 1.4, 1.5_

  - [ ] 6.2 Write property test for JWT email extraction
    - **Property 4: JWT Email Extraction**
    - **Validates: Requirements 1.4**

  - [ ] 6.3 Write unit tests for SessionTrackingService
    - Test API call methods and error handling
    - _Requirements: 1.4, 1.5_

- [ ] 7. Frontend - Finding Detail Component Enhancement
  - [ ] 7.1 Enhance FindingDetailComponent with session tracking
    - Add session start tracking when component loads
    - Add session end tracking on status changes
    - Preserve all existing functionality and UI behavior
    - _Requirements: 1.1, 3.5_

  - [ ] 7.2 Write unit tests for FindingDetailComponent session tracking
    - Test session start/end method calls
    - Verify no regression in existing functionality
    - _Requirements: 1.1, 3.5_

- [ ] 8. Checkpoint - Session Tracking Implementation
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Frontend - Findings List Display Enhancement
  - [ ] 9.1 Enhance FindingsListComponent with session display
    - Add logic to display analyst emails in red for active sessions
    - Ensure normal display for findings without active sessions
    - Preserve existing list functionality and performance
    - _Requirements: 2.2, 2.3, 2.4_

  - [ ] 9.2 Write property test for active session display
    - **Property 6: Active Session Display**
    - **Validates: Requirements 2.2**

  - [ ] 9.3 Write unit tests for FindingsListComponent enhancements
    - Test session display logic and styling
    - Verify pagination and filtering still work correctly
    - _Requirements: 2.2, 2.3, 2.4_

- [ ] 10. Frontend - Refresh Integration
  - [ ] 10.1 Integrate session data with existing refresh mechanisms
    - Ensure auto-refresh (60-second) includes session updates
    - Ensure manual refresh button includes session updates
    - Preserve existing refresh timing and behavior
    - _Requirements: 2.5, 4.2, 4.4, 4.5_

  - [ ] 10.2 Write integration tests for refresh mechanisms
    - Test that session data updates during refresh cycles
    - Verify existing refresh functionality remains intact
    - _Requirements: 2.5, 4.2, 4.4, 4.5_

- [ ] 11. Audit Trail Preservation
  - [ ] 11.1 Implement audit trail preservation logic
    - Ensure resolved findings maintain complete audit trail
    - Add data retention policies if needed
    - _Requirements: 3.4_

  - [ ] 11.2 Write property test for audit trail preservation
    - **Property 9: Audit Trail Preservation**
    - **Validates: Requirements 3.4**

- [ ] 12. Final Integration and Testing
  - [ ] 12.1 End-to-end integration testing
    - Test complete workflow from session start to resolution
    - Verify all existing functionality remains intact
    - Test with multiple concurrent users

  - [ ] 12.2 Write property test for data integrity
    - **Property 12: Data Integrity Maintenance**
    - **Validates: Requirements 5.3**

  - [ ] 12.3 Performance testing
    - Ensure session tracking doesn't impact existing performance
    - Test with up to 200 findings as specified
    - _Requirements: 2.3_

- [ ] 13. Documentation and Deployment
  - [ ] 13.1 Update deployment script if necessary
    - Add any required deployment steps for DynamoDB table
    - Ensure backward compatibility
    - _Requirements: 5.5_

  - [ ] 13.2 Update system documentation
    - Document new API endpoints
    - Update user guide with session tracking features

- [ ] 14. Final Checkpoint - Complete System Verification
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation and user feedback
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases
- All changes preserve existing functionality through careful integration
- Small incremental changes minimize risk of breaking working code
- Comprehensive testing ensures high quality and reliability from the start