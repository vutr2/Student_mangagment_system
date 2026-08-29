import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function PATCH(request, { params }) {
  const { error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { id, paymentId } = await params;
  const enrollmentId = parseInt(id, 10);
  const pid          = parseInt(paymentId, 10);

  const { amount, receipt_code, method, paid_date, note } = await request.json();

  if (amount !== undefined && (!amount || Number(amount) <= 0)) {
    return Response.json({ error: 'Số tiền phải lớn hơn 0' }, { status: 400 });
  }
  if (method !== undefined && !['cash', 'transfer'].includes(method)) {
    return Response.json({ error: 'Phương thức không hợp lệ' }, { status: 400 });
  }

  const updates = {};
  if (amount       !== undefined) updates.amount       = Number(amount);
  if (receipt_code !== undefined) updates.receipt_code = receipt_code?.trim() || null;
  if (method       !== undefined) updates.method       = method;
  if (paid_date    !== undefined) updates.paid_date    = paid_date;
  if (note         !== undefined) updates.note         = note?.trim() || null;

  const { data, error } = await supabaseAdmin
    .from('fee_payments')
    .update(updates)
    .eq('id', pid)
    .eq('enrollment_id', enrollmentId)
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}

export async function DELETE(request, { params }) {
  const { error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { id, paymentId } = await params;
  const enrollmentId = parseInt(id, 10);
  const pid          = parseInt(paymentId, 10);

  const { error } = await supabaseAdmin
    .from('fee_payments')
    .delete()
    .eq('id', pid)
    .eq('enrollment_id', enrollmentId);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ success: true });
}
