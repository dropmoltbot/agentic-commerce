#!/bin/bash
set -e

echo "🔐 Registering ERC-8004 identity..."

# Check for required environment variables
if [ -z "$PRIVATE_KEY" ]; then
  echo "❌ PRIVATE_KEY required"
  exit 1
fi

# Register identity
IDENTITY_RESPONSE=$(curl -s -X POST "${BASE_URL}/identity/register" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $PRIVATE_KEY" \
  -d '{}')

echo "Identity registered: $IDENTITY_RESPONSE"

# Extract DID
DID=$(echo $IDENTITY_RESPONSE | jq -r '.did' 2>/dev/null || echo "")

if [ -z "$DID" ]; then
  echo "⚠️ Identity registration may have failed"
else
  echo "✅ DID: $DID"
  echo "Save this DID for future A2A exchanges"
fi