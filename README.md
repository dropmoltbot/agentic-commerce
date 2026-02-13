# 🦞 Agentic Commerce

Un système commerce agentic avec payments x402 sur Base Sepolia, ERC-8004 identity et protocole A2A.

## 📋 Features

- 💰 **x402 payments** - Pay-per-use avec Ethereum sur Base Sepolia
- 🔐 **ERC-8004 identity** - Identity on-chain standard
- 🤝 **A2A protocol** - Agent-to-agent communication
- 💬 **LLM streaming** - Réponses SSE en temps réel
- ⚡ **Hono HTTP** - Serveur web moderne et rapide

## 🚀 Installation

```bash
# Install dependencies
npm install

# Copy env file
cp .env.example .env

# Edit .env with your values:
# - BASE_URL
# - OPENAI_API_KEY
# - PRIVATE_KEY (for identity registration)
# - RPC_URL (Base Sepolia)

# Run dev server
npm run dev

# Run CLI client
node scripts/a2a-client.js "Your prompt"
```

## 📚 API Endpoints

### Chat (SSE)

```bash
GET /chat?prompt=Hello
Authorization: Bearer <payment-token>
```

### Assistant (HTTP)

```bash
POST /assistant
{
  "prompt": "Hello"
}
Authorization: Bearer <payment-token>
```

### Identity (ERC-8004)

```bash
GET /identity
```

### Payments Status

```bash
GET /payments/status
```

### A2A Manifest

```bash
GET /.well-known/agent.json
```

## 🧪 Scripts

```bash
./scripts/test-payment.sh
./scripts/register-identity.sh
node scripts/a2a-client.js "Your prompt"
```

## 🔧 Configuration

### Agent

- `AGENT_ID`: Identifiant unique de l'agent
- `VERSION`: Version actuelle
- `NAME`, `DESCRIPTION`, `URL`: Métadonnées

### Payments

- `PRICE_PER_CALL`: Prix par appel (ETH)
- `DURATION`: Durée de paiement en seconds
- `DEFAULT_CURRENCY`: Monnaie par défaut (ETH)

## 📖 Architecture

1. **Payment verification** → `middleware/payment.ts`
2. **LLM query** → `services/llm.ts`
3. **A2A client** → `services/a2a-client.ts`
4. **x402 SDK** → `services/x402.ts`

## 🧑‍💻 Development

```bash
# Type checking
npm run type-check

# Build
npm run build

# Start production
npm run start
```

## 📄 License

MIT