/**
 * DeepSeek verifier — must NEVER resolve to approved:true on any failure
 * path (missing key, network error, bad JSON, malformed schema). A broken
 * verifier has to read as "blocked", not "skip verification".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { verifyAction } from '@/lib/deepseekVerifier';

beforeEach(() => {
  vi.restoreAllMocks();
  process.env.DEEPSEEK_API_KEY = 'test-key';
});

function jsonResponse(obj) {
  return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(obj) } }] }) };
}

describe('verifyAction', () => {
  it('fails closed when DEEPSEEK_API_KEY is not configured', async () => {
    delete process.env.DEEPSEEK_API_KEY;
    global.fetch = vi.fn();

    const result = await verifyAction('đổi màu xanh', 'update_branding', { primary_color: '#2563eb' });
    expect(result.approved).toBe(false);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('returns approved:true when DeepSeek approves', async () => {
    global.fetch = vi.fn().mockResolvedValue(jsonResponse({ approved: true, reason: 'Khớp yêu cầu.' }));

    const result = await verifyAction('đổi màu xanh dương #2563eb', 'update_branding', { primary_color: '#2563eb' });
    expect(result).toEqual({ approved: true, reason: 'Khớp yêu cầu.' });
  });

  it('returns approved:false when DeepSeek rejects', async () => {
    global.fetch = vi.fn().mockResolvedValue(jsonResponse({ approved: false, reason: 'Không khớp yêu cầu gốc.' }));

    const result = await verifyAction('bật timecard', 'set_feature_enabled', { feature: 'banners', enabled: true });
    expect(result).toEqual({ approved: false, reason: 'Không khớp yêu cầu gốc.' });
  });

  it('fails closed on a non-2xx API response', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'server error' });

    const result = await verifyAction('x', 'update_branding', {});
    expect(result.approved).toBe(false);
  });

  it('fails closed when the response body is not valid JSON', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'not json at all' } }] }),
    });

    const result = await verifyAction('x', 'update_branding', {});
    expect(result.approved).toBe(false);
  });

  it('fails closed when "approved" is missing or not a boolean', async () => {
    global.fetch = vi.fn().mockResolvedValue(jsonResponse({ reason: 'forgot the approved field' }));

    const result = await verifyAction('x', 'update_branding', {});
    expect(result.approved).toBe(false);
  });

  it('fails closed when fetch itself throws (network error)', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));

    const result = await verifyAction('x', 'update_branding', {});
    expect(result.approved).toBe(false);
    expect(result.reason).toMatch(/ECONNREFUSED/);
  });

  it('never throws — always resolves, even on total failure', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('boom'));
    await expect(verifyAction('x', 'update_branding', {})).resolves.toBeDefined();
  });
});
