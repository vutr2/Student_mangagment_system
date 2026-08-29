import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function PUT(request, { params }) {
  const { error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { id } = await params;
  const enrollmentId = parseInt(id, 10);

  const { counselor, entry_score, entry_test_date, expected_end_date, notes, total_fee } = await request.json();

  const { error } = await supabaseAdmin
    .from('enrollments')
    .update({
      counselor:         counselor?.trim()    || null,
      entry_score:       entry_score != null  ? Number(entry_score) : null,
      entry_test_date:   entry_test_date      || null,
      expected_end_date: expected_end_date    || null,
      notes:             notes?.trim()        || null,
      total_fee:         total_fee != null    ? Number(total_fee) : null,
    })
    .eq('id', enrollmentId);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ success: true });
}
