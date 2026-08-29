import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request, { params }) {
  const { error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { id } = await params;
  const enrollmentId = parseInt(id, 10);

  const { data, error } = await supabaseAdmin
    .from('fee_payments')
    .select('id, sequence, amount, receipt_code, method, paid_date, note')
    .eq('enrollment_id', enrollmentId)
    .order('sequence');

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data: data ?? [] });
}

export async function POST(request, { params }) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { id } = await params;
  const enrollmentId = parseInt(id, 10);

  const { amount, receipt_code, method, paid_date, note } = await request.json();

  if (!amount || !method || !paid_date) {
    return Response.json({ error: 'amount, method và paid_date là bắt buộc' }, { status: 400 });
  }

  // Auto-increment sequence
  const { data: existing } = await supabaseAdmin
    .from('fee_payments')
    .select('sequence')
    .eq('enrollment_id', enrollmentId)
    .order('sequence', { ascending: false })
    .limit(1)
    .single();

  const nextSeq = (existing?.sequence ?? 0) + 1;

  const { data, error } = await supabaseAdmin
    .from('fee_payments')
    .insert({
      enrollment_id: enrollmentId,
      sequence:      nextSeq,
      amount:        Number(amount),
      receipt_code:  receipt_code?.trim() || null,
      method,
      paid_date,
      note:          note?.trim() || null,
      created_by:    user.id,
    })
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data }, { status: 201 });
}
