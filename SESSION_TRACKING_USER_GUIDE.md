# Session Tracking User Guide

## Overview

The Security Hub Findings application now includes real-time session tracking to prevent multiple SOC analysts from working on the same critical or high-severity security findings simultaneously. This guide explains how to use the new session tracking features.

## 🎯 Key Benefits

- **Prevent Duplicate Work**: Visual indicators show when another analyst is reviewing a finding
- **Complete Audit Trail**: Track who opened and resolved each finding with timestamps
- **Real-time Updates**: Session information updates automatically every 60 seconds
- **Seamless Integration**: Works with existing workflow without disrupting current processes

## 🔄 How Session Tracking Works

### Automatic Session Management

1. **Session Start**: When you click on a finding to view details, a session is automatically started
2. **Visual Indicators**: Other analysts see your email in red text next to findings you're reviewing
3. **Session End**: When you change a finding status to "RESOLVED" or "SUPPRESSED", the session ends automatically
4. **Audit Trail**: Complete record of who opened and resolved findings is maintained

### Session Display

#### In the Findings List
- **Normal Display**: Findings with no active sessions appear normally
- **Active Session**: Findings being reviewed show the analyst's email in **red text**
- **Your Sessions**: Findings you're reviewing show your email in red

#### Example Display
```
Finding Title                           Severity    Status    Analyst
S3.13 S3 buckets should have lifecycle  HIGH        NEW       analyst@company.com
EC2.1 Amazon EBS snapshots public      CRITICAL    NEW       
GuardDuty.1 Suspicious API calls        HIGH        NEW       other-analyst@company.com
```

In this example:
- First finding: You are currently reviewing it
- Second finding: No one is reviewing it (available)
- Third finding: Another analyst is reviewing it

## 📋 Step-by-Step Usage

### Starting a Review Session

1. **Navigate to Findings List**: Visit the main findings dashboard
2. **Select a Finding**: Click on any finding that doesn't show a red email (indicating it's available)
3. **Automatic Session Start**: The system automatically starts tracking your session
4. **Visual Confirmation**: Your email appears in red next to the finding in the list

### During Review

1. **Exclusive Access**: Other analysts see that you're reviewing the finding
2. **Normal Workflow**: Continue your normal investigation and analysis process
3. **Status Updates**: Make any necessary status changes as usual
4. **Real-time Updates**: Other analysts see your session status in real-time

### Ending a Review Session

1. **Resolve the Finding**: Change the finding status to "RESOLVED" or "SUPPRESSED"
2. **Automatic Session End**: The system automatically ends your session
3. **Audit Trail**: Your resolution is recorded with timestamp for compliance
4. **Visual Update**: The red email indicator is removed from the findings list

## 🚨 Important Guidelines

### Best Practices

1. **Check Before Starting**: Always check if someone else is reviewing a finding (red email indicator)
2. **Complete Your Reviews**: Finish reviewing findings promptly to free them for others
3. **Use Status Updates**: Always update finding status when completing your review
4. **Communicate**: If you need to collaborate on a finding, communicate directly with the other analyst

### What to Do If...

#### Another Analyst is Already Reviewing
- **Wait**: Let them complete their review first
- **Communicate**: Contact them directly if urgent
- **Choose Another**: Select a different finding to review

#### You Need to Stop Mid-Review
- **Update Status**: If you've completed your analysis, update the finding status
- **Leave Session**: Simply navigate away - the session will remain active until you return
- **Communicate**: Let your team know if you're leaving a finding partially reviewed

#### System Shows Wrong Information
- **Refresh**: Click the refresh button or wait for the 60-second auto-refresh
- **Check Network**: Ensure you have a stable internet connection
- **Contact Support**: If issues persist, contact your system administrator

## 🔧 Technical Details

### Session Duration
- **No Time Limit**: Sessions don't automatically expire
- **Manual End**: Sessions end when you resolve the finding or change its status
- **Cleanup**: Old resolved sessions are automatically cleaned up after 30 days

### Data Retention
- **Audit Trail**: Complete audit trail is maintained for compliance
- **Session History**: Who opened and resolved each finding with timestamps
- **Automatic Cleanup**: Old records are automatically removed to manage storage

### Integration with Existing Features
- **Auto-Refresh**: Session data updates with the existing 60-second refresh cycle
- **Manual Refresh**: Click the refresh button to get immediate session updates
- **Filtering**: Session information doesn't affect existing filtering capabilities
- **Export**: Session data is included in exported reports

## 🛠️ Troubleshooting

### Common Issues

#### Session Not Starting
**Symptoms**: Your email doesn't appear when you open a finding
**Solutions**:
1. Ensure you're logged in with a valid account
2. Check that you have proper permissions
3. Try refreshing the page
4. Contact your administrator if the issue persists

#### Session Not Ending
**Symptoms**: Your email remains in red after resolving a finding
**Solutions**:
1. Ensure you actually changed the finding status to "RESOLVED" or "SUPPRESSED"
2. Wait for the next auto-refresh (up to 60 seconds)
3. Click the manual refresh button
4. Check the finding detail page to confirm status change

#### Wrong Analyst Email Displayed
**Symptoms**: Someone else's email shows for your session
**Solutions**:
1. This shouldn't happen - contact your administrator immediately
2. Check that you're logged in with the correct account
3. Clear your browser cache and log in again

#### Session Information Not Updating
**Symptoms**: Session indicators don't change when expected
**Solutions**:
1. Wait for auto-refresh (60 seconds maximum)
2. Click the manual refresh button
3. Check your internet connection
4. Try hard-refreshing the page (Ctrl+F5 or Cmd+Shift+R)

### Getting Help

If you encounter issues with session tracking:

1. **Check This Guide**: Review the troubleshooting section above
2. **Try Basic Solutions**: Refresh the page, check your connection
3. **Contact Your Team**: Ask colleagues if they're experiencing similar issues
4. **Contact Administrator**: If issues persist, contact your system administrator with:
   - Description of the issue
   - Steps you've tried
   - Screenshots if helpful
   - Your email address and the finding ID involved

## 📊 Monitoring and Compliance

### Audit Trail Information

The system maintains a complete audit trail including:
- **Finding ID**: Unique identifier for each security finding
- **Opener Email**: Who started reviewing the finding
- **Open Timestamp**: When the review session started
- **Resolver Email**: Who resolved the finding (may be different from opener)
- **Resolution Timestamp**: When the finding was resolved
- **Status**: Final resolution status (RESOLVED or SUPPRESSED)

### Compliance Benefits

- **Accountability**: Clear record of who handled each finding
- **Timing**: Precise timestamps for all actions
- **Completeness**: No gaps in the audit trail
- **Retention**: Data retained according to your organization's policies
- **Reporting**: Audit data available for compliance reporting

## 🔄 Integration with Existing Workflow

### No Changes Required

The session tracking system is designed to integrate seamlessly with your existing workflow:

- **Same Login Process**: Use your existing ENTRA (Azure AD) credentials
- **Same Interface**: The UI looks and works the same with added session indicators
- **Same Permissions**: Your existing access controls remain unchanged
- **Same Processes**: Follow your existing SOC procedures

### Enhanced Capabilities

While maintaining your existing workflow, you now have:

- **Better Coordination**: See who's working on what in real-time
- **Reduced Conflicts**: Avoid duplicate work on the same findings
- **Complete Tracking**: Full audit trail for compliance and reporting
- **Improved Efficiency**: Spend time on unique findings rather than duplicating work

## 📈 Best Practices for Teams

### Team Coordination

1. **Morning Standup**: Review active sessions during team meetings
2. **Shift Handoffs**: Check for active sessions when shifts change
3. **Escalation Process**: Establish procedures for urgent findings already under review
4. **Communication**: Use existing communication channels for coordination

### Workflow Optimization

1. **Prioritize Available Findings**: Focus on findings without active sessions first
2. **Complete Reviews Promptly**: Don't leave findings in active sessions unnecessarily
3. **Use Status Updates**: Always update finding status when completing analysis
4. **Monitor Team Activity**: Use session indicators to balance workload

### Quality Assurance

1. **Peer Review**: Session tracking supports collaborative review processes
2. **Supervisor Oversight**: Managers can see who's working on what findings
3. **Compliance Reporting**: Use audit trail data for compliance documentation
4. **Performance Metrics**: Track resolution times and analyst productivity

## 🚀 Getting Started

### For New Users

1. **Login**: Use your existing ENTRA credentials to access the application
2. **Explore**: Browse the findings list and notice the session indicators
3. **Practice**: Try opening a finding detail page and see your session start
4. **Complete**: Resolve a test finding to see the complete workflow
5. **Ask Questions**: Contact your team lead or administrator with any questions

### For Existing Users

1. **Notice Changes**: Look for red email indicators in the findings list
2. **Understand Impact**: Your workflow remains the same with added visibility
3. **Use Benefits**: Take advantage of reduced duplicate work
4. **Provide Feedback**: Share your experience with the new features

The session tracking system is designed to enhance your existing workflow without disrupting your established processes. If you have any questions or feedback, please contact your system administrator.