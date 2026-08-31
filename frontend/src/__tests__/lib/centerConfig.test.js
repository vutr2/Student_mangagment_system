import { describe, it, expect } from 'vitest';
import { updateBranding, setFeatureEnabled } from '@/lib/centerConfig';
import { createSupabaseMock } from '../helpers/supabaseMock';

describe('updateBranding', () => {
  it('rejects an invalid hex color', async () => {
    const supabaseAdmin = createSupabaseMock([]);
    await expect(updateBranding(supabaseAdmin, 1, { primary_color: 'blue' })).rejects.toThrow(/hex/);
  });

  it('accepts a valid hex color', async () => {
    const supabaseAdmin = createSupabaseMock([{ data: { id: 1, primary_color: '#2563eb' }, error: null }]);
    const result = await updateBranding(supabaseAdmin, 1, { primary_color: '#2563eb' });
    expect(result.primary_color).toBe('#2563eb');
  });

  it('rejects an empty/whitespace-only name', async () => {
    const supabaseAdmin = createSupabaseMock([]);
    await expect(updateBranding(supabaseAdmin, 1, { name: '   ' })).rejects.toThrow(/không được để trống/);
  });

  it('rejects a call with nothing to update', async () => {
    const supabaseAdmin = createSupabaseMock([]);
    await expect(updateBranding(supabaseAdmin, 1, {})).rejects.toThrow(/Không có gì/);
  });

  it('scopes the update to the given centerId', async () => {
    const supabaseAdmin = createSupabaseMock([{ data: { id: 7, name: 'New Name' }, error: null }]);
    await updateBranding(supabaseAdmin, 7, { name: 'New Name' });
    const eqCall = supabaseAdmin.calls.find((c) => c.method === 'eq');
    expect(eqCall.args).toEqual(['id', 7]);
  });
});

describe('setFeatureEnabled', () => {
  it('rejects a feature key outside the whitelist', async () => {
    const supabaseAdmin = createSupabaseMock([]);
    await expect(setFeatureEnabled(supabaseAdmin, 1, 'delete_everything', true)).rejects.toThrow(/không hợp lệ/);
  });

  it('adds the feature to the existing enabled_features array', async () => {
    const supabaseAdmin = createSupabaseMock([
      { data: { enabled_features: ['banners'] }, error: null }, // fetch current
      { data: { id: 1, enabled_features: ['banners', 'timecards'] }, error: null }, // update
    ]);
    const result = await setFeatureEnabled(supabaseAdmin, 1, 'timecards', true);
    expect(result.enabled_features).toEqual(['banners', 'timecards']);
  });

  it('removes the feature when disabling', async () => {
    const supabaseAdmin = createSupabaseMock([
      { data: { enabled_features: ['banners', 'timecards'] }, error: null },
      { data: { id: 1, enabled_features: ['timecards'] }, error: null },
    ]);
    const result = await setFeatureEnabled(supabaseAdmin, 1, 'banners', false);
    expect(result.enabled_features).toEqual(['timecards']);
  });

  it('is idempotent — enabling an already-enabled feature does not duplicate it', async () => {
    const supabaseAdmin = createSupabaseMock([
      { data: { enabled_features: ['banners'] }, error: null },
      { data: { id: 1, enabled_features: ['banners'] }, error: null },
    ]);
    await setFeatureEnabled(supabaseAdmin, 1, 'banners', true);
    // the actual array passed to .update() — pull it from the mock call log
    const updateCall = supabaseAdmin.calls.find((c) => c.method === 'update');
    expect(updateCall.args[0].enabled_features).toEqual(['banners']);
  });
});
