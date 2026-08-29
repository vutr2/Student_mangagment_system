/**
 * Cross-tenant IDOR fixes on /api/admin/users/**.
 *
 * Before the fix, these routes checked ROLE only ('admin'/'sub_admin') and
 * never verified the target user id belonged to the caller's own center —
 * so any self-signed-up admin of a throwaway trial center could reset the
 * password of / edit the role of / delete ANY user in ANY other center,
 * including the platform's super_admin (full takeover chain via
 * /api/users/list -> reset-password -> login as super_admin).
 *
 * These tests pin: a target belonging to another center is treated as if
 * it doesn't exist (404), never silently succeeds, and the caller's own
 * center_id is always read server-side (via requireCenterSession), never
 * trusted from the client.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSupabaseMock } from '../helpers/supabaseMock';

const mockRequireCenterSession = vi.fn();
vi.mock('@/lib/apiHelpers', () => ({
  requireCenterSession: (...a) => mockRequireCenterSession(...a),
}));

const mockHash = vi.fn(async () => 'new-hash');
vi.mock('bcryptjs', () => ({ default: { hash: (...a) => mockHash(...a) } }));

const mockWriteAuditLog = vi.fn(async () => {});
vi.mock('@/lib/auditLog', () => ({ writeAuditLog: (...a) => mockWriteAuditLog(...a) }));

let supabaseMock;
vi.mock('@/lib/db', () => ({
  get supabaseAdmin() { return supabaseMock; },
}));

function sessionAsCenter(centerId, overrides = {}) {
  mockRequireCenterSession.mockResolvedValue({
    user: { id: 999, role: 'admin', ...overrides },
    centerId,
    error: null,
  });
}

function makeRequest(body) {
  return { json: async () => body };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('PATCH /api/admin/users/[id]/reset-password', () => {
  it('resets the password when the target belongs to the caller\'s own center', async () => {
    sessionAsCenter(1);
    supabaseMock = createSupabaseMock([{ data: { id: 5 }, error: null }]);
    const { PATCH } = await import('@/app/api/admin/users/[id]/reset-password/route');

    const res = await PATCH(makeRequest({ newPassword: 'newpassword123' }), { params: Promise.resolve({ id: '5' }) });
    expect(res.status).toBe(200);

    const eqCalls = supabaseMock.calls.filter((c) => c.method === 'eq');
    expect(eqCalls).toContainEqual({ table: 'users', method: 'eq', args: ['center_id', 1] });
  });

  it('404s (not silently succeeding) when the target belongs to ANOTHER center', async () => {
    sessionAsCenter(1); // attacker is admin of center 1
    // WHERE id=<target> AND center_id=1 matches nothing because the target is in center 2.
    supabaseMock = createSupabaseMock([{ data: null, error: null }]);
    const { PATCH } = await import('@/app/api/admin/users/[id]/reset-password/route');

    const res = await PATCH(makeRequest({ newPassword: 'newpassword123' }), { params: Promise.resolve({ id: '7' }) }); // e.g. super_admin's id
    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/admin/users/[id]/update-account', () => {
  it('updates role for a same-center target', async () => {
    sessionAsCenter(1);
    supabaseMock = createSupabaseMock([{ data: { id: 5, username: 'GV001', role: 'teacher' }, error: null }]);
    const { PATCH } = await import('@/app/api/admin/users/[id]/update-account/route');

    const res = await PATCH(makeRequest({ role: 'teacher' }), { params: Promise.resolve({ id: '5' }) });
    expect(res.status).toBe(200);
  });

  it('404s when the target belongs to another center', async () => {
    sessionAsCenter(1);
    supabaseMock = createSupabaseMock([{ data: null, error: null }]); // update WHERE ... center_id=1 matches nothing
    const { PATCH } = await import('@/app/api/admin/users/[id]/update-account/route');

    const res = await PATCH(makeRequest({ role: 'student' }), { params: Promise.resolve({ id: '7' }) });
    expect(res.status).toBe(404);
  });

  it('scopes the username-collision check to the caller\'s own center, not globally', async () => {
    sessionAsCenter(2);
    supabaseMock = createSupabaseMock([
      { data: null, error: null },                                   // collision check: none in center 2
      { data: { id: 9, username: 'ADMIN', role: 'admin' }, error: null }, // update succeeds
    ]);
    const { PATCH } = await import('@/app/api/admin/users/[id]/update-account/route');

    const res = await PATCH(makeRequest({ username: 'admin' }), { params: Promise.resolve({ id: '9' }) });
    expect(res.status).toBe(200);

    const collisionCall = supabaseMock.calls.find((c) => c.method === 'eq' && c.args[0] === 'center_id');
    expect(collisionCall.args).toEqual(['center_id', 2]);
  });
});

describe('DELETE /api/admin/users/[id]/delete', () => {
  it('404s and performs NO deletion when the target belongs to another center', async () => {
    sessionAsCenter(1);
    supabaseMock = createSupabaseMock([{ data: null, error: null }]); // ownership check fails
    const { DELETE } = await import('@/app/api/admin/users/[id]/delete/route');

    const res = await DELETE({}, { params: Promise.resolve({ id: '7' }) });
    expect(res.status).toBe(404);
    // Only the ownership check ran — no cascading deletes were attempted.
    expect(supabaseMock.calls.filter((c) => c.method === 'delete')).toHaveLength(0);
  });

  it('deletes when the target belongs to the caller\'s own center', async () => {
    sessionAsCenter(1);
    supabaseMock = createSupabaseMock([
      { data: { id: 5 }, error: null }, // ownership check passes
      { data: null, error: null },      // score_feedback nullify
      { data: null, error: null },      // audit_logs delete
      { data: null, error: null },      // users delete
    ]);
    const { DELETE } = await import('@/app/api/admin/users/[id]/delete/route');

    const res = await DELETE({}, { params: Promise.resolve({ id: '5' }) });
    expect(res.status).toBe(200);
  });
});

describe('DELETE /api/admin/users/bulk-delete', () => {
  it('only deletes ids that belong to the caller\'s own center, silently drops the rest', async () => {
    sessionAsCenter(1);
    supabaseMock = createSupabaseMock([
      { data: [{ id: 5 }], error: null }, // ownership filter: only id 5 is actually in center 1 (id 7 is not, dropped)
      { data: null, error: null },        // score_feedback nullify
      { data: null, error: null },        // audit_logs delete
      { data: null, error: null },        // users delete
    ]);
    const { DELETE } = await import('@/app/api/admin/users/bulk-delete/route');

    const res = await DELETE(makeRequest({ ids: [5, 7] }));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.deleted).toBe(1); // NOT 2 — id 7 was silently excluded, not deleted

    // Two 'users'/'in' calls happen: the ownership check (ids=[5,7]) first,
    // then the actual delete (ownedIds=[5]) — we want the latter.
    const usersInCalls = supabaseMock.calls.filter((c) => c.table === 'users' && c.method === 'in');
    expect(usersInCalls.at(-1).args).toEqual(['id', [5]]);
  });

  it('404s when none of the requested ids belong to the caller\'s own center', async () => {
    sessionAsCenter(1);
    supabaseMock = createSupabaseMock([{ data: [], error: null }]);
    const { DELETE } = await import('@/app/api/admin/users/bulk-delete/route');

    const res = await DELETE(makeRequest({ ids: [7, 8, 9] }));
    expect(res.status).toBe(404);
  });
});
