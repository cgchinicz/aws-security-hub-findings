variable "project_name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g., prod, dev, staging)"
  type        = string
}

variable "workflow_tracker_table_arn" {
  description = "ARN of the DynamoDB workflow tracker table"
  type        = string
}

variable "workflow_tracker_table_name" {
  description = "Name of the DynamoDB workflow tracker table"
  type        = string
}