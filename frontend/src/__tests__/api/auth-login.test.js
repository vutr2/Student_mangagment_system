/**
 * POST /api/auth/login — tenant resolution + credential check.
 *
 * Security properties under test:
 *   - Two centers sharing a username must never cross-resolve to the
 *     wrong tenant's user (the whole point of the slug-first lookup).
 *   - A suspended center or an expired trial blocks login WITHOUT ever
 *     reaching the password check (no partial-auth information leak).
 *   - Unknown username vs. wrong password return the IDENTICAL generic
 *     message (no username-enumeration oracle).
 *   - The signed JWT payload never carries password_hash.
 *   - The blank-slug (super_admin) path is scoped by role AND center_id
 *     IS NULL at the query level, not just "found a user with this name".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSupabaseMock } from '../helpers/supabaseMock';

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ set: vi.fn() })),
}));

const mockCompare = vi.fn();
vi.mock('bcryptjs', () => ({
  default: { compare: (...a) => mockCompare(...a) },
}));

const mockSignToken = vi.fn(() => 'signed.jwt.token');
vi.mock('@/lib/session', () => ({
  signToken: (...a) => mockSignToken(...a),
}));

let supabaseMock;
vi.mock('@/lib/db', () => ({
  get supabaseAdmin() { return supabaseMock; },
}));

function makeRequest(body) {
  return { json: async () => body };
}

async function importRoute() {
  return await import('@/app/api/auth/login/route');
}

beforeEach(() => {
  vi.clearAllMocks();
  mockCompare.mockResolvedValue(true);
});

describe('POST /api/auth/login', () => {
  it('resolves the correct tenant user when two centers share a username', async () => {
    supabaseMock = createSupabaseMock([
      { data: { id: 1, status: 'active', plan: 'pro', trial_ends_at: null }, error: null }, // centers (slug=worldlink)
      { data: { id: 2, center_id: 1, username: 'ADMIN', name: 'WorldLink Admin', role: 'admin', password_hash: 'h1', profile_completed: true }, error: null }, // users
    ]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest({ slug: 'worldlink', username: 'admin', password: 'pw' }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.user.id).toBe(2);
    expect(json.user.center_id).toBe(1);
    expect(mockSignToken).toHaveBeenCalledWith(expect.objectContaining({ id: 2, center_id: 1, username: 'ADMIN' }));
  });

  it('never returns another center\'s user with the same username', async () => {
    // slug=demo-abc resolves to center 2; the users lookup must be scoped to center_id=2.
    supabaseMock = createSupabaseMock([
      { data: { id: 2, status: 'active', plan: 'trial', trial_ends_at: null }, error: null },
      { data: { id: 7, center_id: 2, username: 'ADMIN', name: 'Demo Admin', role: 'admin', password_hash: 'h2', profile_completed: true }, error: null },
    ]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest({ slug: 'demo-abc', username: 'admin', password: 'pw' }));
    const json = await res.json();
    expect(json.user.id).toBe(7);
    expect(json.user.center_id).toBe(2);

    const usersCall = supabaseMock.calls.find((c) => c.table === 'users' && c.method === 'eq' && c.args[0] === 'center_id');
    expect(usersCall.args).toEqual(['center_id', 2]);
  });

  it('rejects an unknown slug without ever querying users', async () => {
    supabaseMock = createSupabaseMock([{ data: null, error: null }]); // centers lookup: no match
    const { POST } = await importRoute();

    const res = await POST(makeRequest({ slug: 'no-such-center', username: 'ADMIN', password: 'pw' }));
    expect(res.status).toBe(401);
    expect(supabaseMock.calls.some((c) => c.table === 'users')).toBe(false);
    expect(mockCompare).not.toHaveBeenCalled();
  });

  it('rejects login for a suspended center WITHOUT checking the password', async () => {
    supabaseMock = createSupabaseMock([
      { data: { id: 1, status: 'suspended', plan: 'pro', trial_ends_at: null }, error: null },
    ]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest({ slug: 'worldlink', username: 'ADMIN', password: 'pw' }));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error).toMatch(/tạm ngưng/);
    expect(mockCompare).not.toHaveBeenCalled();
    expect(mockSignToken).not.toHaveBeenCalled();
  });

  it('rejects login for an expired trial WITHOUT checking the password', async () => {
    supabaseMock = createSupabaseMock([
      { data: { id: 2, status: 'active', plan: 'trial', trial_ends_at: '2020-01-01' }, error: null },
    ]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest({ slug: 'demo-abc', username: 'ADMIN', password: 'pw' }));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error).toMatch(/hết hạn/);
    expect(mockCompare).not.toHaveBeenCalled();
  });

  it('unknown username and wrong password return the identical generic message', async () => {
    supabaseMock = createSupabaseMock([
      { data: { id: 1, status: 'active', plan: 'pro', trial_ends_at: null }, error: null },
      { data: null, error: null }, // no such username in this center
    ]);
    const { POST } = await importRoute();
    const resUnknown = await POST(makeRequest({ slug: 'worldlink', username: 'GHOST', password: 'pw' }));
    const unknownMsg = (await resUnknown.json()).error;

    supabaseMock = createSupabaseMock([
      { data: { id: 1, status: 'active', plan: 'pro', trial_ends_at: null }, error: null },
      { data: { id: 2, center_id: 1, username: 'ADMIN', role: 'admin', password_hash: 'h1', profile_completed: true }, error: null },
    ]);
    mockCompare.mockResolvedValueOnce(false);
    const { POST: POST2 } = await importRoute();
    const resWrongPw = await POST2(makeRequest({ slug: 'worldlink', username: 'ADMIN', password: 'wrong' }));
    const wrongPwMsg = (await resWrongPw.json()).error;

    expect(resUnknown.status).toBe(401);
    expect(resWrongPw.status).toBe(401);
    expect(unknownMsg).toBe(wrongPwMsg);
  });

  it('never leaks password_hash into the signed session payload', async () => {
    supabaseMock = createSupabaseMock([
      { data: { id: 1, status: 'active', plan: 'pro', trial_ends_at: null }, error: null },
      { data: { id: 2, center_id: 1, username: 'ADMIN', role: 'admin', password_hash: 'super-secret-hash', profile_completed: true }, error: null },
    ]);
    const { POST } = await importRoute();
    await POST(makeRequest({ slug: 'worldlink', username: 'ADMIN', password: 'pw' }));

    const payload = mockSignToken.mock.calls[0][0];
    expect(payload.password_hash).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain('super-secret-hash');
  });

  it('blank slug scopes the lookup to role=super_admin AND center_id IS NULL', async () => {
    supabaseMock = createSupabaseMock([
      { data: { id: 1, center_id: null, username: 'SUPERADMIN', role: 'super_admin', password_hash: 'h', profile_completed: true }, error: null },
    ]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest({ slug: '', username: 'SUPERADMIN', password: 'pw' }));
    expect(res.status).toBe(200);

    const isCall = supabaseMock.calls.find((c) => c.method === 'is');
    const roleCall = supabaseMock.calls.find((c) => c.method === 'eq' && c.args[0] === 'role');
    expect(isCall.args).toEqual(['center_id', null]);
    expect(roleCall.args).toEqual(['role', 'super_admin']);
    expect(supabaseMock.calls.some((c) => c.table === 'centers')).toBe(false);
  });

  it('rejects when username or password is missing, without touching the DB', async () => {
    supabaseMock = createSupabaseMock([]);
    const { POST } = await importRoute();

    const res = await POST(makeRequest({ slug: 'worldlink', username: '', password: '' }));
    expect(res.status).toBe(400);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });
});
