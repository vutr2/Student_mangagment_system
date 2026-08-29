/**
 * POST /api/payments/sepay/ipn — the ONLY trusted grantor of a plan upgrade.
 *
 * Security properties under test:
 *   - Fails CLOSED when SEPAY_IPN_SECRET is unset (must reject everything,
 *     not accept everything — this was a real bug: see git history).
 *   - Wrong secret key → 401, no DB read of the payment even attempted.
 *   - Non-ORDER_PAID events are ignored (no grant).
 *   - Idempotent: replaying the same ORDER_PAID/CAPTURED notification never
 *     re-grants (period_end must not be extended twice for one payment).
 *   - A payment that doesn't exist yet → 404, no grant.
 *   - order_status other than CAPTURED marks the payment failed, no grant.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createSupabaseMock } from '../helpers/supabaseMock';

const mockApplyPaymentSuccess = vi.fn(async () => {});
vi.mock('@/lib/billing', () => ({
  applyPaymentSuccess: (...a) => mockApplyPaymentSuccess(...a),
}));

let supabaseMock;
vi.mock('@/lib/db', () => ({
  get supabaseAdmin() { return supabaseMock; },
}));

function makeRequest(body, headers = {}) {
  return {
    headers: { get: (h) => headers[h.toLowerCase()] ?? null },
    json: async () => body,
  };
}

function paidOrder(orderId = 'CTR123', status = 'CAPTURED') {
  return { notification_type: 'ORDER_PAID', order: { order_invoice_number: orderId, order_status: status } };
}

const ORIGINAL_SECRET = process.env.SEPAY_IPN_SECRET;

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  process.env.SEPAY_IPN_SECRET = ORIGINAL_SECRET;
});

async function importRoute() {
  vi.resetModules();
  return await import('@/app/api/payments/sepay/ipn/route');
}

describe('POST /api/payments/sepay/ipn', () => {
  it('fails CLOSED (401) when SEPAY_IPN_SECRET is not configured — must not accept every caller', async () => {
    delete process.env.SEPAY_IPN_SECRET;
    supabaseMock = createSupabaseMock([]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest(paidOrder()));
    expect(res.status).toBe(401);
    expect(supabaseMock.from).not.toHaveBeenCalled();
    expect(mockApplyPaymentSuccess).not.toHaveBeenCalled();
  });

  it('rejects a mismatched X-Secret-Key with 401 and never reads the payment', async () => {
    process.env.SEPAY_IPN_SECRET = 'correct-secret';
    supabaseMock = createSupabaseMock([]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest(paidOrder(), { 'x-secret-key': 'wrong' }));
    expect(res.status).toBe(401);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it('grants on a correctly authenticated ORDER_PAID/CAPTURED notification', async () => {
    process.env.SEPAY_IPN_SECRET = 'correct-secret';
    supabaseMock = createSupabaseMock([
      { data: { id: 1, order_id: 'CTR123', status: 'pending', center_id: 1, plan: 'starter' }, error: null },
    ]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest(paidOrder('CTR123'), { 'x-secret-key': 'correct-secret' }));
    expect(res.status).toBe(200);
    expect(mockApplyPaymentSuccess).toHaveBeenCalledTimes(1);
    expect(mockApplyPaymentSuccess.mock.calls[0][1].id).toBe(1);
  });

  it('is idempotent: replaying an already-completed payment never grants again', async () => {
    process.env.SEPAY_IPN_SECRET = 'correct-secret';
    supabaseMock = createSupabaseMock([
      { data: { id: 1, order_id: 'CTR123', status: 'completed', center_id: 1, plan: 'starter' }, error: null },
    ]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest(paidOrder('CTR123'), { 'x-secret-key': 'correct-secret' }));
    expect(res.status).toBe(200);
    expect(mockApplyPaymentSuccess).not.toHaveBeenCalled();
  });

  it('ignores non-ORDER_PAID event types without granting', async () => {
    process.env.SEPAY_IPN_SECRET = 'correct-secret';
    supabaseMock = createSupabaseMock([]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest({ notification_type: 'ORDER_CREATED' }, { 'x-secret-key': 'correct-secret' }));
    expect(res.status).toBe(200);
    expect(supabaseMock.from).not.toHaveBeenCalled();
    expect(mockApplyPaymentSuccess).not.toHaveBeenCalled();
  });

  it('404s when the order_id does not match any known payment — never grants', async () => {
    process.env.SEPAY_IPN_SECRET = 'correct-secret';
    supabaseMock = createSupabaseMock([{ data: null, error: null }]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest(paidOrder('NOT-A-REAL-ORDER'), { 'x-secret-key': 'correct-secret' }));
    expect(res.status).toBe(404);
    expect(mockApplyPaymentSuccess).not.toHaveBeenCalled();
  });

  it('marks the payment failed (not completed) when order_status is not CAPTURED', async () => {
    process.env.SEPAY_IPN_SECRET = 'correct-secret';
    supabaseMock = createSupabaseMock([
      { data: { id: 1, order_id: 'CTR123', status: 'pending', center_id: 1, plan: 'starter' }, error: null },
      { data: null, error: null }, // the update({status:'failed'}) call
    ]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest(paidOrder('CTR123', 'DECLINED'), { 'x-secret-key': 'correct-secret' }));
    expect(res.status).toBe(200);
    expect(mockApplyPaymentSuccess).not.toHaveBeenCalled();

    const updateCall = supabaseMock.calls.find((c) => c.method === 'update');
    expect(updateCall.args[0]).toEqual({ status: 'failed' });
  });
});
