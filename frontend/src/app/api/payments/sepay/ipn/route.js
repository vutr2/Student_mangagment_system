import { supabaseAdmin } from '@/lib/db';
import { applyPaymentSuccess } from '@/lib/billing';

// SePay IPN — server-to-server notification, authenticated via X-Secret-Key
// header (not the user's session). This is the source of truth for granting;
// the browser callback route is only a backup in case this is delayed/lost.
export async function POST(request) {
  try {
    // Fail CLOSED: an unset SEPAY_IPN_SECRET must reject every request, not
    // accept every request. Anyone who knows an order_id (e.g. a center's own
    // admin, from their own legitimate checkout) could otherwise self-grant a
    // plan upgrade by POSTing ORDER_PAID/CAPTURED here with no credentials.
    const secretKey = request.headers.get('x-secret-key');
    const configuredKey = process.env.SEPAY_IPN_SECRET;
    if (!configuredKey || secretKey !== configuredKey) {
      return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { notification_type, order } = body;

    if (notification_type !== 'ORDER_PAID') {
      return Response.json({ success: true });
    }

    const orderId = order?.order_invoice_number || order?.invoice_number;
    if (!orderId) {
      return Response.json({ success: false, message: 'Missing invoice_number' }, { status: 400 });
    }

    const { data: payment } = await supabaseAdmin
      .from('center_payments')
      .select('*')
      .eq('order_id', orderId)
      .single();

    if (!payment) {
      return Response.json({ success: false, message: 'Payment not found' }, { status: 404 });
    }

    if (payment.status === 'completed') {
      return Response.json({ success: true }); // idempotent
    }

    if (order.order_status !== 'CAPTURED') {
      await supabaseAdmin.from('center_payments').update({ status: 'failed' }).eq('id', payment.id);
      return Response.json({ success: true });
    }

    await applyPaymentSuccess(supabaseAdmin, payment);

    return Response.json({ success: true });
  } catch (error) {
    console.error('SePay IPN error:', error);
    return Response.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
