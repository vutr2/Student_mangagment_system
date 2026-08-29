import { NextResponse } from 'next/server';

// SePay redirects the browser back here after checkout. This route is a UX
// bounce ONLY — it must never grant anything itself. It is an unauthenticated
// GET with fully client-controlled query params (status, orderId), so trusting
// them to call applyPaymentSuccess() would let anyone who knows an order_id
// (e.g. a center's own admin, from their own legitimate checkout) self-grant a
// plan upgrade with no payment and no credentials. The IPN webhook
// (server-to-server, secret-key authenticated) is the ONLY source of truth for
// granting — see /api/payments/sepay/ipn.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const orderId = searchParams.get('orderId');
  const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  if (!orderId) {
    return NextResponse.redirect(`${APP_URL}/payment/sepay/callback?status=error`);
  }

  if (status === 'success') {
    return NextResponse.redirect(`${APP_URL}/payment/sepay/callback?status=success&orderId=${orderId}`);
  }
  if (status === 'cancelled') {
    return NextResponse.redirect(`${APP_URL}/payment/sepay/callback?status=cancelled`);
  }
  return NextResponse.redirect(`${APP_URL}/payment/sepay/callback?status=failed`);
}
