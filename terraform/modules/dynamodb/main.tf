# DynamoDB table for workflow tracking
resource "aws_dynamodb_table" "workflow_tracker" {
  name           = "${var.project_name}-${var.environment}-workflow-tracker"
  billing_mode   = "PAY_PER_REQUEST"
  hash_key       = "finding_id"

  attribute {
    name = "finding_id"
    type = "S"
  }

  attribute {
    name = "opener_email"
    type = "S"
  }

  attribute {
    name = "resolver_email"
    type = "S"
  }

  global_secondary_index {
    name            = "analyst-email-index"
    hash_key        = "opener_email"
    projection_type = "ALL"
  }

  global_secondary_index {
    name            = "resolver-email-index"
    hash_key        = "resolver_email"
    projection_type = "ALL"
  }

  ttl {
    attribute_name = "ttl"
    enabled        = true
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-workflow-tracker"
    Purpose     = "Security findings workflow tracking"
    Component   = "DynamoDB"
  }
}