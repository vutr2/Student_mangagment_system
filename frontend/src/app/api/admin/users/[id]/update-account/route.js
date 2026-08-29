import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';

const VALID_ROLES = ['admin', 'sub_admin', 'teacher', 'parent', 'student'];

export async function PATCH(request, { params }) {
  const { error: authError, centerId } = await requireCenterSession(['admin']);
  if (authError) return authError;

  const { id: rawId } = await params;
  const id = parseInt(rawId, 10);

  const body = await request.json();
  const updates = {};

  if (body.role !== undefined) {
    if (!VALID_ROLES.includes(body.role)) {
      return Response.json({ error: 'Vai trò không hợp lệ' }, { status: 400 });
    }
    updates.role = body.role;
  }

  if (body.username !== undefined) {
    const newUsername = body.username.trim().toUpperCase();
    if (!newUsername) {
      return Response.json({ error: 'Mã tài khoản không được để trống' }, { status: 400 });
    }
    // Uniqueness is per-center (users.username is UNIQUE(center_id, username)) —
    // scope the collision check the same way, not globally.
    const { data: existing } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('center_id', centerId)
      .eq('username', newUsername)
      .neq('id', id)
      .maybeSingle();
    if (existing) {
      return Response.json({ error: 'Mã tài khoản đã tồn tại' }, { status: 409 });
    }
    updates.username = newUsername;
  }

  if (Object.keys(updates).length === 0) {
    return Response.json({ error: 'Không có gì để cập nhật' }, { status: 400 });
  }

  // Ownership check baked into the WHERE clause: a target from another
  // center simply matches zero rows instead of leaking whether it exists.
  const { data, error } = await supabaseAdmin
    .from('users')
    .update(updates)
    .eq('id', id)
    .eq('center_id', centerId)
    .select('id, username, role')
    .maybeSingle();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!data) return Response.json({ error: 'Không tìm thấy tài khoản' }, { status: 404 });

  return Response.json({ ok: true, data });
}
