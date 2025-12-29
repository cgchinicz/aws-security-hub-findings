output "table_name" {
  description = "Name of the DynamoDB workflow tracker table"
  value       = aws_dynamodb_table.workflow_tracker.name
}

output "table_arn" {
  description = "ARN of the DynamoDB workflow tracker table"
  value       = aws_dynamodb_table.workflow_tracker.arn
}

output "table_id" {
  description = "ID of the DynamoDB workflow tracker table"
  value       = aws_dynamodb_table.workflow_tracker.id
}