import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

// GET all banners for admin management (includes inactive)
export async function GET(request) {
  const { error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { data, error } = await supabaseAdmin
    .from('banners')
    .select('id, title, content, image_url, link_url, target_roles, display_type, is_active, starts_at, ends_at, created_at')
    .order('created_at', { ascending: false });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}
