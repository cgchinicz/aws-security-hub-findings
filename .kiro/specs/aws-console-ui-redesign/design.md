# AWS Console-Style UI Design Document

## Overview

This document outlines the design specifications for redesigning the Security Hub Findings application to match AWS Console's professional, enterprise-grade design system.

## Design Principles

### 1. AWS Console Visual Language
- **Color Palette**: Neutral grays (#232f3e, #f9f9f9, #ffffff) with AWS orange (#ff9900) for accents
- **Typography**: Clean, readable fonts with consistent hierarchy
- **Spacing**: Generous whitespace with 8px grid system
- **Elevation**: Subtle shadows and borders for depth

### 2. Information Architecture
- **Dense Information Display**: Maximize information density while maintaining readability
- **Logical Grouping**: Related information grouped in collapsible sections
- **Progressive Disclosure**: Show essential info first, details on demand

### 3. Professional Data Tables
- **Virtual Scrolling**: Handle large datasets (367+ findings) efficiently
- **Advanced Filtering**: Multi-criteria filtering with clear status indicators
- **Sortable Columns**: All key attributes sortable
- **Row Actions**: Contextual actions for each finding

## Component Specifications

### 1. Custom Angular Material Theme

```scss
// AWS Console Color Palette
$aws-primary: #232f3e;
$aws-accent: #ff9900;
$aws-background: #f9f9f9;
$aws-surface: #ffffff;
$aws-text-primary: #232f3e;
$aws-text-secondary: #666666;
$aws-border: #e0e0e0;
$aws-hover: #f1f3f3;

// Severity Colors
$severity-critical: #d13212;
$severity-high: #ff9900;
$severity-medium: #ffeb3b;
$severity-low: #1d8102;
$severity-informational: #0073bb;
```

### 2. Findings List View (Enhanced Table)

#### Features:
- **Virtual Scrolling**: CDK Virtual Scrolling for performance
- **Column Configuration**: Resizable, sortable columns
- **Advanced Filters**: Expandable filter panel with multiple criteria
- **Bulk Actions**: Select multiple findings for batch operations
- **Export Options**: CSV, JSON export capabilities

#### Layout:
```
┌─────────────────────────────────────────────────────────────┐
│ Header: Security Hub Findings                               │
│ Actions: [Refresh] [Export] [Settings]                     │
├─────────────────────────────────────────────────────────────┤
│ Filters: [▼ Severity] [▼ Status] [▼ Product] [Clear All]   │
│ Status: Showing 367 findings (5 filters active)           │
├─────────────────────────────────────────────────────────────┤
│ ┌─┬──────────────┬────────┬─────────┬────────┬──────────┬─┐ │
│ │☐│ Finding      │Severity│ Product │ Status │ Updated  │⋮│ │
│ ├─┼──────────────┼────────┼─────────┼────────┼──────────┼─┤ │
│ │☐│ IAM entity...│  HIGH  │GuardDuty│NOTIFIED│22 days..│⋮│ │
│ │☐│ Unusual S3...│CRITICAL│GuardDuty│  NEW   │1 hour.. │⋮│ │
│ └─┴──────────────┴────────┴─────────┴────────┴──────────┴─┘ │
└─────────────────────────────────────────────────────────────┘
```

### 3. Finding Details View (Two-Column Layout)

#### Features:
- **Resizable Panels**: Horizontal splitter for main content and sidebar
- **Tabbed Content**: Overview, Threat Intelligence, Resources, History
- **Collapsible Sections**: Organized information hierarchy
- **Action Bar**: Workflow actions, export, AWS Console link

#### Layout:
```
┌─────────────────────────────────────────────────────────────┐
│ Breadcrumb: Security Hub > Findings > [Finding ID]         │
│ Title: IAM entity invoked S3 data deletion API...          │
│ Actions: [Update Status ▼] [View in AWS] [Export]          │
├─────────────────────────────────┬───────────────────────────┤
│ Main Content                    │ Sidebar                   │
│ ┌─────────────────────────────┐ │ ┌───────────────────────┐ │
│ │ [Overview] [Threat] [Res...] │ │ │ Finding ID            │ │
│ ├─────────────────────────────┤ │ │ arn:aws:guardduty:... │ │
│ │ Description                 │ │ ├───────────────────────┤ │
│ │ Principal attempted to...   │ │ │ Severity              │ │
│ │                             │ │ │ [HIGH]                │ │
│ │ ▼ Threat Intelligence       │ │ ├───────────────────────┤ │
│ │   Network Details           │ │ │ Status                │ │
│ │   • IP: 212.143.225.42     │ │ │ [NOTIFIED]            │ │
│ │   • Country: Israel         │ │ ├───────────────────────┤ │
│ │   • ISP: Cellcom           │ │ │ Account               │ │
│ │                             │ │ │ Operations Account    │ │
│ │   Behavioral Analysis       │ │ │ (641484007123)        │ │
│ │   • Anomalous APIs          │ │ └───────────────────────┘ │
│ │   • Unusual deletion        │ │                           │
│ └─────────────────────────────┘ │                           │
└─────────────────────────────────┴───────────────────────────┘
```

### 4. Threat Intelligence Display

#### Organization:
1. **Network Information**
   - IP Address, Geolocation, ISP details
   - ASN and organization information

2. **Behavioral Analysis**
   - Profiled behavior patterns
   - Anomaly detection results
   - Historical analysis

3. **Action Details**
   - API calls and service interactions
   - Authentication methods
   - Affected resources

4. **Compliance & Remediation**
   - Compliance status and requirements
   - Remediation recommendations
   - Related findings

## Implementation Plan

### Phase 1: Custom Theme and Base Components
1. Create AWS Console Angular Material theme
2. Implement base layout components
3. Update typography and spacing

### Phase 2: Enhanced Findings List
1. Implement virtual scrolling table
2. Add advanced filtering capabilities
3. Create bulk action functionality

### Phase 3: Professional Finding Details
1. Redesign two-column layout
2. Implement tabbed content organization
3. Create threat intelligence display components

### Phase 4: Polish and Performance
1. Remove debug information
2. Optimize performance
3. Add accessibility features
4. Implement responsive design

## Success Metrics

- **Performance**: Load 367 findings in <2 seconds
- **Usability**: All threat intelligence data clearly organized and accessible
- **Professional Appearance**: Matches AWS Console design standards
- **Accessibility**: WCAG 2.1 AA compliance
- **Responsive**: Works on 1280px to 4K displays