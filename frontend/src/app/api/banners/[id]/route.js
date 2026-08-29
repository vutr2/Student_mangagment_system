import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function PATCH(request, { params }) {
  const { error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { id: rawId } = await params;
  const id = parseInt(rawId);

  const body = await request.json();
  const updates = {};

  if (body.title       !== undefined) updates.title        = body.title;
  if (body.content     !== undefined) updates.content      = body.content     || null;
  if (body.image_url   !== undefined) updates.image_url    = body.image_url   || null;
  if (body.link_url    !== undefined) updates.link_url     = body.link_url    || null;
  if (body.display_type !== undefined) updates.display_type = body.display_type;
  if (body.is_active   !== undefined) updates.is_active    = body.is_active;
  if (body.starts_at   !== undefined) updates.starts_at    = body.starts_at   || null;
  if (body.ends_at     !== undefined) updates.ends_at      = body.ends_at     || null;
  if (body.target_roles !== undefined) updates.target_roles = JSON.stringify(body.target_roles);

  const { data, error } = await supabaseAdmin
    .from('banners')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}

export async function DELETE(request, { params }) {
  const { error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const { id: rawId } = await params;
  const id = parseInt(rawId);

  const { error } = await supabaseAdmin.from('banners').delete().eq('id', id);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true });
}
