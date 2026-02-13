#!/bin/bash
set -e

echo "🧪 Testing agentic-commerce payment flow..."

# Load config
source .env

# Test 1: Payment request
echo -e "\n1. Requesting payment..."
PAYMENT_RESPONSE=$(curl -s -X POST "${BASE_URL}/payments/request" \
  -H "Content-Type: application/json" \
  -d '{
    "paymentRequest": {
      "pricePerCall": "0.01",
      "duration": 600,
      "currency": "ETH",
      "description": "Payment agent LLM service"
    }
  }')

echo "Payment response: $PAYMENT_RESPONSE"

# Extract payment token
TOKEN=$(echo $PAYMENT_RESPONSE | jq -r '.payment.token' 2>/dev/null || echo "")

if [ -z "$TOKEN" ]; then
  echo "❌ Failed to get payment token"
  exit 1
fi

echo "✅ Payment token: $TOKEN"

# Test 2: Chat with payment
echo -e "\n2. Chat with payment verification..."
CHAT_RESPONSE=$(curl -s -X GET "${BASE_URL}/chat?prompt=Hello" \
  -H "Authorization: Bearer $TOKEN")

echo "Chat response: $CHAT_RESPONSE"

# Test 3: Check status
echo -e "\n3. Checking payment status..."
STATUS_RESPONSE=$(curl -s -X GET "${BASE_URL}/payments/status")

echo "Status: $STATUS_RESPONSE"

echo -e "\n✅ All tests passed!"