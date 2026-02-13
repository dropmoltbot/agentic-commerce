# Agentic Commerce Architecture

## High-Level Overview

```
┌─────────────────┐
│   Client App    │
│  (Frontend)     │
└────────┬────────┘
         │
         ▼
┌──────────────────────────┐ 1️⃣ Authentification & Payment
│  Hono HTTP Server         │────► x402 SDK Verification
│  (middleware/payment)     │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐ 2️⃣ LLM Query
│  LLM Service             │────► OpenAI API (Streaming)
│  (services/llm.ts)       │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐ 3️⃣ A2A Agent
│  Agent Service           │────► Agent Response
│  (src/agent.ts)          │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐ 4️⃣ Response
│  Client App              │
│  (SSE or HTTP)           │
└──────────────────────────┘
```

## Payment Flow

1. **Payment Request**
   ```
   Client → POST /payments/request
   {
     "paymentRequest": {
       "pricePerCall": "0.01",
       "duration": 600,
       "currency": "ETH"
     }
   }
   ```

2. **Payment Verification**
   ```
   Client → GET /chat with Bearer token
   Server → Verify token via x402 SDK
   ```

3. **Payment Deduction**
   ```
   Server → Deduct from on-chain account
   Client → Receive response
   ```

4. **Status Tracking**
   ```
   Server → Record payment in DB
   Client → Check /payments/status
   ```

## ERC-8004 Identity Flow

1. **Register Identity**
   ```bash
   POST /identity/register
   { "privateKey": "0x..." }
   ```

2. **Generate DID**
   ```
   did:ethr:0x1234...
   ```

3. **A2A Exchange**
   ```
   Agent A → POST /a2a
   {
     "from": "did:ethr:...",
     "to": "did:ethr:...",
     "message": "..."
   }
   ```

## Data Flow

### Chat (SSE)

```
Client Request
    ▼
Payment Verify (x402)
    ▼
LLM Stream → OpenAI API
    ▼
SSE Events → Client
    ▼
Payment Record
```

### Assistant (HTTP)

```
POST /assistant
    ▼
Payment Verify
    ▼
LLM Query → OpenAI
    ▼
JSON Response → Client
    ▼
Payment Record
```

## Components

### Entry Points

- **`entrypoints/chat.ts`** - SSE streaming endpoint
- **`entrypoints/assistant.ts`** - HTTP endpoint
- **`entrypoints/identity.ts`** - Identity registry
- **`entrypoints/payments-status.ts`** - Analytics
- **`entrypoints/a2a-manifest.ts`** - A2A metadata

### Services

- **`services/llm.ts`** - OpenAI streaming
- **`services/a2a-client.ts`** - A2A protocol client
- **`services/x402.ts`** - x402 payment SDK

### Types

- **`types/config.ts`** - Configuration types
- **`types/payments.ts`** - Payment types
- **`types/a2a.ts`** - A2A types

### Middleware

- **`middleware/payment.ts`** - Payment verification
- **`middleware/rate-limit.ts`** - Rate limiting

## Security

1. **Payment Verification**
   - Tokens via x402 on Base Sepolia
   - Only valid for 600 seconds

2. **Rate Limiting**
   - 20 requests/minute per IP

3. **Identity**
   - Private key for ownership
   - DID for A2A verification

4. **Error Handling**
   - All errors logged
   - Graceful failure

## Testing

```bash
# Test payment flow
./scripts/test-payment.sh

# Test identity
./scripts/register-identity.sh

# Test A2A client
node scripts/a2a-client.js "test"
```

## Deployment

1. Deploy Hono server
2. Configure environment variables
3. Register identity on-chain
4. Start payment verification
5. Monitor /payments/status

---

**Status**: In development 🚧