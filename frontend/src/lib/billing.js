// Shared by the SePay IPN webhook (source of truth) and the browser callback
// (backup path, in case the IPN is delayed or dropped) — both must grant the
// same way, so the grant logic lives here once.

export async function applyPaymentSuccess(supabaseAdmin, payment) {
  const now = new Date();

  await supabaseAdmin
    .from('center_payments')
    .update({ status: 'completed', paid_at: now.toISOString() })
    .eq('id', payment.id);

  const { data: center } = await supabaseAdmin
    .from('centers')
    .select('period_end')
    .eq('id', payment.center_id)
    .single();

  // Extend from the later of (today, current period_end) so an early renewal
  // stacks onto the remaining paid time instead of wasting it.
  const currentEnd = center?.period_end ? new Date(center.period_end) : null;
  const base = currentEnd && currentEnd > now ? currentEnd : now;
  const nextPeriodEnd = new Date(base);
  nextPeriodEnd.setMonth(nextPeriodEnd.getMonth() + 1);

  await supabaseAdmin
    .from('centers')
    .update({
      plan: payment.plan,
      status: 'active',
      period_end: nextPeriodEnd.toISOString().slice(0, 10),
    })
    .eq('id', payment.center_id);
}
