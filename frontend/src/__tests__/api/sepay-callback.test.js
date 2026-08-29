/**
 * GET /api/payments/sepay/callback — UX bounce ONLY.
 *
 * This is an unauthenticated GET with fully client-controlled query params
 * (status, orderId). It must NEVER call applyPaymentSuccess() itself — that
 * would let anyone who knows an order_id (trivially, their own from a
 * legitimate checkout) self-grant a plan upgrade with zero payment and zero
 * credentials, just by visiting a URL. The IPN webhook is the only trusted
 * grantor. This suite pins that: no matter what status/orderId is passed,
 * the route only ever redirects.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockApplyPaymentSuccess = vi.fn(async () => {});
vi.mock('@/lib/billing', () => ({
  applyPaymentSuccess: (...a) => mockApplyPaymentSuccess(...a),
}));

const mockFrom = vi.fn();
vi.mock('@/lib/db', () => ({
  get supabaseAdmin() { return { from: mockFrom }; },
}));

function makeRequest(query) {
  return { url: `http://localhost:3000/api/payments/sepay/callback?${new URLSearchParams(query)}` };
}

beforeEach(() => {
  vi.clearAllMocks();
});

async function importRoute() {
  vi.resetModules();
  return await import('@/app/api/payments/sepay/callback/route');
}

describe('GET /api/payments/sepay/callback', () => {
  it('never grants on status=success, even with a plausible-looking orderId', async () => {
    const { GET } = await importRoute();
    const res = await GET(makeRequest({ status: 'success', orderId: 'CTR1700000000001234' }));

    expect(mockApplyPaymentSuccess).not.toHaveBeenCalled();
    expect(mockFrom).not.toHaveBeenCalled(); // never even queries center_payments
    expect(res.status).toBe(307); // redirect
    expect(res.headers.get('location')).toContain('status=success');
  });

  it('redirects to an error page when orderId is missing, still no DB access', async () => {
    const { GET } = await importRoute();
    const res = await GET(makeRequest({ status: 'success' }));

    expect(mockApplyPaymentSuccess).not.toHaveBeenCalled();
    expect(res.headers.get('location')).toContain('status=error');
  });

  it('redirects to failed for any other status, without granting', async () => {
    const { GET } = await importRoute();
    const res = await GET(makeRequest({ status: 'weird_unexpected_value', orderId: 'CTR1' }));

    expect(mockApplyPaymentSuccess).not.toHaveBeenCalled();
    expect(res.headers.get('location')).toContain('status=failed');
  });
});
