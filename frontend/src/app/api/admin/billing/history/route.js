import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET() {
  const { user, error: authError } = await requireAuth(['admin']);
  if (authError) return authError;

  const { data: dbUser } = await supabaseAdmin
    .from('users')
    .select('center_id')
    .eq('id', user.id)
    .single();
  if (!dbUser?.center_id) {
    return Response.json({ data: [], center: null });
  }

  const [{ data: payments, error: paymentsErr }, { data: center }] = await Promise.all([
    supabaseAdmin
      .from('center_payments')
      .select('id, order_id, plan, billing_period, amount, status, created_at, paid_at')
      .eq('center_id', dbUser.center_id)
      .order('created_at', { ascending: false }),
    supabaseAdmin
      .from('centers')
      .select('id, name, plan, status, trial_ends_at, period_end')
      .eq('id', dbUser.center_id)
      .single(),
  ]);

  if (paymentsErr) return Response.json({ error: paymentsErr.message }, { status: 500 });

  return Response.json({ data: payments, center });
}
