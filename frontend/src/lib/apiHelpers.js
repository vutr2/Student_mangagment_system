import { getSessionUser } from './auth';
import { supabaseAdmin } from './db';

/**
 * Verify the session cookie and optionally enforce role-based access.
 *
 * @param {string[]} roles  Allowed roles. Empty array = any authenticated user.
 * @returns {{ user: object, error: Response|null }}
 *
 * Usage in a route handler:
 *   const { user, error } = await requireAuth(['admin']);
 *   if (error) return error;
 */
export async function requireAuth(roles = []) {
  const user = await getSessionUser();
  if (!user) {
    return { user: null, error: Response.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    return { user: null, error: Response.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { user, error: null };
}

/**
 * Like requireAuth, but also accepts sub_admin users who have the given permission
 * embedded in their JWT. Admin always passes.
 *
 * @param {string} permission  One of the PERMISSION_LIST keys.
 * @returns {{ user: object, error: Response|null }}
 */
export async function requirePermission(permission) {
  const { user, error } = await requireAuth();
  if (error) return { user: null, error };
  if (user.role === 'admin') return { user, error: null };
  if (['sub_admin', 'teacher'].includes(user.role) && (user.permissions ?? []).includes(permission)) {
    return { user, error: null };
  }
  return { user: null, error: Response.json({ error: 'Forbidden' }, { status: 403 }) };
}

/**
 * Like requireAuth, but also resolves the caller's own center_id from the DB
 * (never from the client/JWT) so the route can scope every query to it.
 * super_admin has no center_id and is rejected here — routes using this
 * helper are tenant-scoped by construction, not platform-wide.
 *
 * @param {string[]} roles  Allowed roles. Empty array = any authenticated user.
 * @returns {{ user: object, centerId: number, error: Response|null }}
 *
 * Usage in a route handler:
 *   const { user, centerId, error } = await requireCenterSession(['admin']);
 *   if (error) return error;
 *   ...then filter every query with .eq('center_id', centerId)
 */
export async function requireCenterSession(roles = []) {
  const { user, error } = await requireAuth(roles);
  if (error) return { user: null, centerId: null, error };

  const { data: dbUser } = await supabaseAdmin
    .from('users')
    .select('center_id')
    .eq('id', user.id)
    .single();

  if (!dbUser?.center_id) {
    return { user: null, centerId: null, error: Response.json({ error: 'Không xác định được trung tâm' }, { status: 400 }) };
  }

  return { user, centerId: dbUser.center_id, error: null };
}
