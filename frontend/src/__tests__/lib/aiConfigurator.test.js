/**
 * AI Center Configurator — two-agent pipeline. Claude proposes tool calls;
 * every MUTATING tool call must be independently approved by DeepSeek
 * (deepseekVerifier.js) before it ever reaches centerConfig.js. Security
 * properties under test:
 *   - The model can only ever reach centerConfig.js's functions, scoped to
 *     the centerId the caller passed in (never anything the model's tool
 *     input could smuggle in, e.g. a different center_id).
 *   - A DeepSeek rejection actually blocks the write — Claude proposing
 *     something is not sufficient on its own.
 *   - Read-only lookups (get_center_state) never go through the verifier.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/centerConfig', () => ({
  getCenterState: vi.fn(),
  updateBranding: vi.fn(),
  setFeatureEnabled: vi.fn(),
}));
vi.mock('@/lib/deepseekVerifier', () => ({
  verifyAction: vi.fn(),
}));

import { getCenterState, updateBranding, setFeatureEnabled } from '@/lib/centerConfig';
import { verifyAction } from '@/lib/deepseekVerifier';
import { runConfiguratorTurn } from '@/lib/aiConfigurator';

function textResponse(text) {
  return { stop_reason: 'end_turn', content: [{ type: 'text', text }] };
}

function toolUseResponse(name, input, id = 'tool_1') {
  return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] };
}

const supabaseAdmin = {}; // never actually touched directly — only via the mocked centerConfig functions

beforeEach(() => {
  vi.clearAllMocks();
  process.env.ANTHROPIC_API_KEY = 'test-key';
  verifyAction.mockResolvedValue({ approved: true, reason: 'ok' }); // default: verifier approves
});

describe('runConfiguratorTurn', () => {
  it('returns the plain-text reply when the model makes no tool call', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => textResponse('Xin chào! Bạn muốn đổi gì?'),
    });

    const result = await runConfiguratorTurn(supabaseAdmin, 1, [], 'Xin chào');
    expect(result.reply).toBe('Xin chào! Bạn muốn đổi gì?');
    expect(result.toolCallsMade).toEqual([]);
    expect(verifyAction).not.toHaveBeenCalled();
  });

  it('read-only get_center_state never goes through the DeepSeek verifier', async () => {
    getCenterState.mockResolvedValue({ id: 1, name: 'x' });
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => toolUseResponse('get_center_state', {}) })
      .mockResolvedValueOnce({ ok: true, json: async () => textResponse('Trung tâm của bạn tên là x.') });

    const result = await runConfiguratorTurn(supabaseAdmin, 1, [], 'trung tâm tôi tên gì?');

    expect(getCenterState).toHaveBeenCalledWith(supabaseAdmin, 1);
    expect(verifyAction).not.toHaveBeenCalled();
    expect(result.toolCallsMade).toEqual([{ tool: 'get_center_state', input: {}, ok: true, verified: false }]);
  });

  it('executes update_branding via centerConfig ONLY after DeepSeek approves', async () => {
    updateBranding.mockResolvedValue({ id: 5, name: 'Trung tâm ABC', primary_color: '#2563eb' });
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => toolUseResponse('update_branding', { primary_color: '#2563eb' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => textResponse('Đã đổi màu chủ đạo thành #2563eb.') });

    const result = await runConfiguratorTurn(supabaseAdmin, 5, [], 'Đổi màu sang xanh dương #2563eb');

    expect(verifyAction).toHaveBeenCalledWith('Đổi màu sang xanh dương #2563eb', 'update_branding', { primary_color: '#2563eb' });
    expect(updateBranding).toHaveBeenCalledWith(supabaseAdmin, 5, { primary_color: '#2563eb' });
    expect(result.reply).toBe('Đã đổi màu chủ đạo thành #2563eb.');
    expect(result.toolCallsMade).toEqual([{ tool: 'update_branding', input: { primary_color: '#2563eb' }, ok: true, verified: true }]);
  });

  it('BLOCKS the write when DeepSeek rejects — centerConfig is never called', async () => {
    verifyAction.mockResolvedValue({ approved: false, reason: 'Yêu cầu mơ hồ, không rõ màu nào.' });
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => toolUseResponse('update_branding', { primary_color: '#000000' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => textResponse('Xin lỗi, mình chưa rõ bạn muốn màu gì, bạn nói cụ thể hơn nhé.') });

    const result = await runConfiguratorTurn(supabaseAdmin, 5, [], 'đổi màu tối một chút');

    expect(updateBranding).not.toHaveBeenCalled();
    expect(result.toolCallsMade).toEqual([
      { tool: 'update_branding', input: { primary_color: '#000000' }, ok: false, verified: false, reason: 'Yêu cầu mơ hồ, không rõ màu nào.' },
    ]);
    expect(result.reply).toMatch(/chưa rõ/);
  });

  it('fails CLOSED when the verifier itself errors (e.g. missing DEEPSEEK_API_KEY) — never falls back to executing unverified', async () => {
    verifyAction.mockResolvedValue({ approved: false, reason: 'DEEPSEEK_API_KEY chưa được cấu hình — không thể xác minh, nên chặn hành động.' });
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => toolUseResponse('set_feature_enabled', { feature: 'timecards', enabled: true }) })
      .mockResolvedValueOnce({ ok: true, json: async () => textResponse('Hiện chưa xác minh được, chưa thể bật tính năng này.') });

    await runConfiguratorTurn(supabaseAdmin, 1, [], 'bật timecard');

    expect(setFeatureEnabled).not.toHaveBeenCalled();
  });

  it('never lets the model change a DIFFERENT center — centerId always comes from the caller, not the tool input', async () => {
    updateBranding.mockResolvedValue({ id: 5, name: 'x' });
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        // model's tool input has no center_id field at all (schema doesn't expose one) —
        // but even if a model tried to smuggle one in, executeTool ignores extraneous keys
        // and always uses the centerId argument.
        ok: true,
        json: async () => toolUseResponse('update_branding', { name: 'Hacked Name', center_id: 999 }),
      })
      .mockResolvedValueOnce({ ok: true, json: async () => textResponse('Done.') });

    await runConfiguratorTurn(supabaseAdmin, 5, [], 'change my center');

    // Called with the SERVER-supplied centerId (5), regardless of what the model's tool_use input contained.
    expect(updateBranding).toHaveBeenCalledWith(supabaseAdmin, 5, expect.objectContaining({ name: 'Hacked Name' }));
    expect(updateBranding.mock.calls[0][1]).toBe(5);
  });

  it('rejects an invalid feature key as a tool error, not a crash (post-verification, execution-level failure)', async () => {
    setFeatureEnabled.mockRejectedValue(new Error('Tính năng không hợp lệ: nuke_database'));
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => toolUseResponse('set_feature_enabled', { feature: 'nuke_database', enabled: true }) })
      .mockResolvedValueOnce({ ok: true, json: async () => textResponse('Tính năng đó không tồn tại.') });

    const result = await runConfiguratorTurn(supabaseAdmin, 1, [], 'bật tính năng nuke_database');

    expect(result.toolCallsMade[0]).toEqual(
      expect.objectContaining({ tool: 'set_feature_enabled', ok: false, error: 'Tính năng không hợp lệ: nuke_database' })
    );
    expect(result.reply).toBe('Tính năng đó không tồn tại.');
  });

  it('stops after MAX_TOOL_ROUNDS instead of looping forever', async () => {
    getCenterState.mockResolvedValue({ id: 1, name: 'x' });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => toolUseResponse('get_center_state', {}),
    });

    const result = await runConfiguratorTurn(supabaseAdmin, 1, [], 'loop forever please');

    expect(result.reply).toMatch(/quá nhiều bước/);
    expect(global.fetch).toHaveBeenCalledTimes(5); // MAX_TOOL_ROUNDS
  });

  it('throws a clear error when ANTHROPIC_API_KEY is not configured', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    global.fetch = vi.fn();

    await expect(runConfiguratorTurn(supabaseAdmin, 1, [], 'hi')).rejects.toThrow('ANTHROPIC_API_KEY');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('surfaces a non-2xx Anthropic response as an error instead of silently continuing', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401, text: async () => 'invalid x-api-key' });

    await expect(runConfiguratorTurn(supabaseAdmin, 1, [], 'hi')).rejects.toThrow(/401/);
  });
});
