import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { error: authError } = await requireAuth(['admin']);
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const userId = parseInt(searchParams.get('userId'));

  if (!userId) {
    return Response.json({ error: 'userId is required' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('sub_admin_permissions')
    .select('permission')
    .eq('user_id', userId);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data: (data ?? []).map((r) => r.permission) });
}

export async function PUT(request) {
  const { user, error: authError } = await requireAuth(['admin']);
  if (authError) return authError;

  const { userId, permissions } = await request.json();

  if (!userId || !Array.isArray(permissions)) {
    return Response.json({ error: 'userId and permissions array are required' }, { status: 400 });
  }

  // Verify target user is a sub_admin
  const { data: targetUser, error: userError } = await supabaseAdmin
    .from('users')
    .select('id, role')
    .eq('id', userId)
    .single();

  if (userError || !targetUser) {
    return Response.json({ error: 'User not found' }, { status: 404 });
  }
  if (!['sub_admin', 'teacher'].includes(targetUser.role)) {
    return Response.json({ error: 'User must be sub_admin or teacher' }, { status: 400 });
  }

  // Delete existing permissions, then insert new set
  const { error: deleteError } = await supabaseAdmin
    .from('sub_admin_permissions')
    .delete()
    .eq('user_id', userId);

  if (deleteError) return Response.json({ error: deleteError.message }, { status: 500 });

  if (permissions.length > 0) {
    const rows = permissions.map((permission) => ({
      user_id: userId,
      permission,
      granted_by: user.id,
    }));

    const { error: insertError } = await supabaseAdmin
      .from('sub_admin_permissions')
      .insert(rows);

    if (insertError) return Response.json({ error: insertError.message }, { status: 500 });
  }

  return Response.json({ ok: true });
}
