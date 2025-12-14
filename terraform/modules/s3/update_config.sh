#!/bin/bash

# Script to update API Gateway ID in frontend files
API_GATEWAY_ID=$1
FRONTEND_DIR=$2

if [ -z "$API_GATEWAY_ID" ] || [ -z "$FRONTEND_DIR" ]; then
    echo "Usage: $0 <API_GATEWAY_ID> <FRONTEND_DIR>"
    exit 1
fi

echo "Updating API Gateway ID to: $API_GATEWAY_ID"
echo "Frontend directory: $FRONTEND_DIR"

# Find and replace in all JavaScript files
find "$FRONTEND_DIR" -name "*.js" -type f -exec sed -i "s/{{API_GATEWAY_ID}}/$API_GATEWAY_ID/g" {} \;

echo "API Gateway ID replacement completed"