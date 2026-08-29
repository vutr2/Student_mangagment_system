/**
 * GET /api/users/list — was reachable by ANY authenticated user (no role
 * restriction) and returned every user in the entire database, unscoped by
 * center, filterable by ?role=super_admin. That was step 2 of the takeover
 * chain (enumerate the super_admin's id, then reset-password by id).
 * This pins that the query is always scoped to the caller's own center_id.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSupabaseMock } from '../helpers/supabaseMock';

const mockRequireCenterSession = vi.fn();
vi.mock('@/lib/apiHelpers', () => ({
  requireCenterSession: (...a) => mockRequireCenterSession(...a),
}));

let supabaseMock;
vi.mock('@/lib/db', () => ({
  get supabaseAdmin() { return supabaseMock; },
}));

function makeRequest(query = '') {
  return { url: `http://localhost:3000/api/users/list${query}` };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/users/list', () => {
  it('scopes the query to the caller\'s own center_id', async () => {
    mockRequireCenterSession.mockResolvedValue({ user: { id: 1 }, centerId: 3, error: null });
    supabaseMock = createSupabaseMock([{ data: [], error: null }]);
    const { GET } = await import('@/app/api/users/list/route');

    await GET(makeRequest());

    const centerFilter = supabaseMock.calls.find((c) => c.method === 'eq' && c.args[0] === 'center_id');
    expect(centerFilter).toBeDefined();
    expect(centerFilter.args).toEqual(['center_id', 3]);
  });

  it('requesting role=super_admin still cannot surface a super_admin row, since they are never in any center', async () => {
    // super_admin rows have center_id IS NULL by DB constraint, so filtering
    // by .eq('center_id', <a real center>) can never match one — the mock
    // just proves the query is scoped; the "can't match NULL" guarantee is
    // enforced by Postgres itself (already verified in db/schema.sql testing).
    mockRequireCenterSession.mockResolvedValue({ user: { id: 1 }, centerId: 3, error: null });
    supabaseMock = createSupabaseMock([{ data: [], error: null }]);
    const { GET } = await import('@/app/api/users/list/route');

    await GET(makeRequest('?role=super_admin'));

    const centerFilter = supabaseMock.calls.find((c) => c.method === 'eq' && c.args[0] === 'center_id');
    expect(centerFilter.args).toEqual(['center_id', 3]);
  });
});
