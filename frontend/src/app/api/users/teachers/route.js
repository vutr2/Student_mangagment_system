import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET() {
  const { error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { data, error } = await supabaseAdmin
    .from('users')
    .select('id, name, username')
    .eq('role', 'teacher')
    .order('name');

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}
