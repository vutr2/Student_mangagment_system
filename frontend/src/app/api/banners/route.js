import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { user, error: authError } = await requireAuth();
  if (authError) return authError;

  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await supabaseAdmin
    .from('banners')
    .select('id, title, content, image_url, link_url, target_roles, display_type, starts_at, ends_at, created_at')
    .eq('is_active', true)
    .or(`starts_at.is.null,starts_at.lte.${today}`)
    .or(`ends_at.is.null,ends_at.gte.${today}`)
    .order('created_at', { ascending: false });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Filter by target_roles matching current user's role
  const filtered = (data ?? []).filter((b) => {
    try {
      const roles = JSON.parse(b.target_roles);
      return Array.isArray(roles) && roles.includes(user.role);
    } catch {
      return false;
    }
  });

  return Response.json({ data: filtered });
}

export async function POST(request) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { title, content, image_url, link_url, target_roles, display_type, starts_at, ends_at } = await request.json();

  if (!title) {
    return Response.json({ error: 'Tiêu đề là bắt buộc' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('banners')
    .insert({
      title,
      content:      content      || null,
      image_url:    image_url    || null,
      link_url:     link_url     || null,
      target_roles: JSON.stringify(target_roles ?? ['student', 'parent']),
      display_type: display_type ?? 'banner',
      starts_at:    starts_at    || null,
      ends_at:      ends_at      || null,
      created_by:   user.id,
    })
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data }, { status: 201 });
}
