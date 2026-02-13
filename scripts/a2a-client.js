#!/usr/bin/env node

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const PRIVATE_KEY = process.env.PRIVATE_KEY;

async function getPaymentToken() {
  const response = await fetch(`${BASE_URL}/payments/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      paymentRequest: {
        pricePerCall: '0.01',
        duration: 600,
        currency: 'ETH',
        description: 'Payment agent LLM service',
      },
    }),
  });

  const data = await response.json();
  return data.payment.token;
}

async function chatWithPayment(prompt) {
  const token = await getPaymentToken();
  const response = await fetch(`${BASE_URL}/chat?prompt=${encodeURIComponent(prompt)}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  console.log('🤖 AI Response:');

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split('\n');

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = JSON.parse(line.slice(6));
        if (data.type === 'content') {
          process.stdout.write(data.content);
        }
      }
    }
  }

  console.log('');
  console.log(`\n💰 Payment ID: ${token}`);
}

async function main() {
  if (!PRIVATE_KEY) {
    console.error('❌ PRIVATE_KEY required');
    process.exit(1);
  }

  const prompt = process.argv[2] || 'Hello, can you help me?';
  await chatWithPayment(prompt);
}

main();