import { SePayPgClient } from 'sepay-pg-node';

export function getSepayClient() {
  return new SePayPgClient({
    env: process.env.SEPAY_ENV || 'sandbox',
    merchant_id: process.env.SEPAY_MERCHANT_ID,
    secret_key: process.env.SEPAY_SECRET_KEY,
  });
}

export function generateOrderId() {
  const ts = Date.now();
  const rand = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `CTR${ts}${rand}`;
}
