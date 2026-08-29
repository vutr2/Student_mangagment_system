import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';
import { PLANS } from '@/lib/plans';
import { getSepayClient, generateOrderId } from '@/lib/sepay';
import { writeAuditLog } from '@/lib/auditLog';

// Admin starts a checkout to buy/renew the CENTER's own subscription (not a
// student's tuition — see fee_payments for that). Amount is looked up
// server-side from PLANS, never trusted from the client.
export async function POST(request) {
  const { user, error: authError } = await requireAuth(['admin']);
  if (authError) return authError;

  const { plan } = await request.json();
  if (!plan || !PLANS[plan]) {
    return Response.json({ error: 'Gói không hợp lệ' }, { status: 400 });
  }

  // center_id isn't in the JWT yet (Sprint 1 step 4 pending) — derive it from
  // the user's own DB row instead of trusting any client-supplied value.
  const { data: dbUser, error: userErr } = await supabaseAdmin
    .from('users')
    .select('center_id')
    .eq('id', user.id)
    .single();
  if (userErr || !dbUser?.center_id) {
    return Response.json({ error: 'Không xác định được trung tâm' }, { status: 400 });
  }
  const centerId = dbUser.center_id;

  const pkg = PLANS[plan];
  const amount = pkg.monthlyPrice;
  const orderId = generateOrderId();
  const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const client = getSepayClient();
  const checkoutURL = client.checkout.initCheckoutUrl();
  const fields = client.checkout.initOneTimePaymentFields({
    operation: 'PURCHASE',
    payment_method: 'BANK_TRANSFER',
    order_invoice_number: orderId,
    order_amount: amount,
    currency: 'VND',
    order_description: `CenterOS - Nang cap goi ${pkg.label}`,
    customer_id: String(centerId),
    success_url: `${APP_URL}/api/payments/sepay/callback?status=success&orderId=${orderId}`,
    error_url: `${APP_URL}/api/payments/sepay/callback?status=failed&orderId=${orderId}`,
    cancel_url: `${APP_URL}/api/payments/sepay/callback?status=cancelled&orderId=${orderId}`,
  });

  const { error: insertErr } = await supabaseAdmin.from('center_payments').insert({
    center_id: centerId,
    order_id: orderId,
    plan,
    amount,
    payment_method: 'sepay',
    status: 'pending',
    created_by: user.id,
  });
  if (insertErr) {
    return Response.json({ error: insertErr.message }, { status: 500 });
  }

  await writeAuditLog(supabaseAdmin, {
    changedBy: user.id,
    centerId,
    action: 'billing_checkout_created',
    targetTable: 'center_payments',
    note: `plan=${plan} amount=${amount} order_id=${orderId}`,
  });

  return Response.json({ checkoutURL, fields, orderId, amount });
}
