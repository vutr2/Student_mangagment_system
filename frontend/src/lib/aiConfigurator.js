// AI Center Configurator — lets a non-technical center admin chat to change
// branding and toggle optional features. Two-agent pipeline: Claude is the
// conversational agent and proposes tool calls; every MUTATING tool call is
// independently re-checked by DeepSeek (deepseekVerifier.js) before it ever
// touches the database — Claude proposing something is not sufficient on its
// own. Every tool is exactly the same function the manual settings form
// calls (src/lib/centerConfig.js), scoped to the centerId the SERVER already
// resolved from the admin's session — never anything either model supplies.
// Neither model can run SQL, generate code, or touch another center.
// See CLAUDE.md "AI Center Configurator" for the full contract.
import { getCenterState, updateBranding, setFeatureEnabled } from './centerConfig';
import { verifyAction } from './deepseekVerifier';
import { FEATURE_KEYS } from './features';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-5';
const MAX_TOOL_ROUNDS = 5;

// Read-only — nothing to verify, no point spending a DeepSeek call on it.
const MUTATING_TOOLS = new Set(['update_branding', 'set_feature_enabled']);

const SYSTEM_PROMPT = `Bạn là trợ lý cấu hình cho CenterOS — giúp admin trung tâm ngoại ngữ (không rành công nghệ) đổi branding và bật/tắt tính năng cho workspace CỦA HỌ.

Quy tắc bắt buộc:
- Chỉ được gọi các tool đã cung cấp. Không tự bịa hành động khác.
- Không đổi slug, plan, status — những field đó không thuộc quyền bạn.
- Trước khi trả lời về trạng thái hiện tại, gọi get_center_state để lấy dữ liệu thật, không đoán.
- Trả lời ngắn gọn bằng tiếng Việt, xác nhận rõ đã đổi gì.
- Nếu người dùng yêu cầu việc ngoài phạm vi (sinh code, tạo trang mới, đổi dữ liệu học viên, đổi trung tâm khác...), từ chối lịch sự và giải thích đây không phải chức năng của bạn.
- Mọi hành động thay đổi dữ liệu (update_branding, set_feature_enabled) đều được một AI thứ hai kiểm tra độc lập trước khi thực thi. Nếu kết quả tool trả về "not_approved", nghĩa là hành động đó BỊ TỪ CHỐI, chưa có gì thay đổi thật — giải thích lý do cho người dùng (có trong kết quả) thay vì báo là đã xong.`;

const TOOLS = [
  {
    name: 'get_center_state',
    description: 'Đọc thông tin hiện tại của trung tâm (tên, màu, logo, tính năng đang bật).',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'update_branding',
    description: 'Cập nhật tên trung tâm, màu chủ đạo (hex), hoặc URL logo.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Tên trung tâm mới' },
        primary_color: { type: 'string', description: 'Mã màu hex, VD: #2563eb' },
        logo_url: { type: 'string', description: 'URL ảnh logo' },
      },
    },
  },
  {
    name: 'set_feature_enabled',
    description: `Bật hoặc tắt một tính năng tùy chọn. Các tính năng hợp lệ: ${FEATURE_KEYS.join(', ')}.`,
    input_schema: {
      type: 'object',
      properties: {
        feature: { type: 'string', enum: FEATURE_KEYS },
        enabled: { type: 'boolean' },
      },
      required: ['feature', 'enabled'],
    },
  },
];

async function callAnthropic(messages) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY chưa được cấu hình');
  }

  const res = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      tools: TOOLS,
      messages,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${text}`);
  }
  return res.json();
}

async function executeTool(supabaseAdmin, centerId, toolName, toolInput) {
  switch (toolName) {
    case 'get_center_state':
      return await getCenterState(supabaseAdmin, centerId);
    case 'update_branding':
      return await updateBranding(supabaseAdmin, centerId, toolInput ?? {});
    case 'set_feature_enabled':
      return await setFeatureEnabled(supabaseAdmin, centerId, toolInput?.feature, toolInput?.enabled);
    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}

// history: prior turns in Anthropic message format (NOT including the new
// user message). userMessage: the latest plain-text message from the admin.
// Returns { reply, messages, toolCallsMade } — `messages` is the full
// updated history the client should persist and pass back next turn.
export async function runConfiguratorTurn(supabaseAdmin, centerId, history, userMessage) {
  const messages = [...history, { role: 'user', content: userMessage }];
  const toolCallsMade = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const response = await callAnthropic(messages);
    messages.push({ role: 'assistant', content: response.content });

    if (response.stop_reason !== 'tool_use') {
      const textBlock = response.content.find((b) => b.type === 'text');
      return { reply: textBlock?.text ?? '', messages, toolCallsMade };
    }

    const toolResults = [];
    for (const block of response.content) {
      if (block.type !== 'tool_use') continue;

      if (MUTATING_TOOLS.has(block.name)) {
        const verdict = await verifyAction(userMessage, block.name, block.input);
        if (!verdict.approved) {
          toolCallsMade.push({ tool: block.name, input: block.input, ok: false, verified: false, reason: verdict.reason });
          toolResults.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: JSON.stringify({ status: 'not_approved', reason: verdict.reason }),
          });
          continue;
        }
      }

      try {
        const result = await executeTool(supabaseAdmin, centerId, block.name, block.input);
        toolCallsMade.push({ tool: block.name, input: block.input, ok: true, verified: MUTATING_TOOLS.has(block.name) });
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result) });
      } catch (err) {
        toolCallsMade.push({ tool: block.name, input: block.input, ok: false, error: err.message });
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: JSON.stringify({ error: err.message }),
          is_error: true,
        });
      }
    }
    messages.push({ role: 'user', content: toolResults });
  }

  return {
    reply: 'Xin lỗi, yêu cầu này cần quá nhiều bước. Vui lòng thử lại với yêu cầu đơn giản hơn.',
    messages,
    toolCallsMade,
  };
}
