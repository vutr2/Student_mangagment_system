// Second agent in the AI Center Configurator's two-agent pipeline. Claude
// (aiConfigurator.js) proposes a mutating tool call; this module gets an
// INDEPENDENT second opinion from DeepSeek before it's ever executed against
// the database. Fails CLOSED: any error (missing key, network, bad response)
// is treated as "not approved" — a broken verifier must never turn into an
// unverified pass-through. Read-only lookups never go through this.
const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';
const MODEL = 'deepseek-chat';

const VERIFIER_SYSTEM_PROMPT = `Bạn là lớp kiểm duyệt độc lập cho một trợ lý AI khác (Claude) đang cấu hình workspace của một trung tâm ngoại ngữ theo yêu cầu của admin qua chat.

Nhiệm vụ: xét xem hành động Claude đề xuất có KHỚP với yêu cầu gốc của admin và có AN TOÀN không (không đổi thứ gì ngoài phạm vi branding/feature-toggle, không có giá trị bất thường/vô lý).

Chỉ trả lời bằng JSON hợp lệ, không thêm chữ nào khác, đúng schema:
{"approved": boolean, "reason": "giải thích ngắn gọn bằng tiếng Việt"}`;

function buildVerificationPrompt(userMessage, toolName, toolInput) {
  return `Yêu cầu gốc của admin: "${userMessage}"

Hành động Claude đề xuất thực hiện:
- Tool: ${toolName}
- Tham số: ${JSON.stringify(toolInput)}

Hành động này có khớp ý admin và an toàn để thực hiện không?`;
}

// Returns { approved: boolean, reason: string }. Never throws — a verifier
// failure must resolve to approved:false, not propagate as an unhandled error
// that could accidentally let a caller skip verification entirely.
export async function verifyAction(userMessage, toolName, toolInput) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return { approved: false, reason: 'DEEPSEEK_API_KEY chưa được cấu hình — không thể xác minh, nên chặn hành động.' };
  }

  try {
    const res = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: VERIFIER_SYSTEM_PROMPT },
          { role: 'user', content: buildVerificationPrompt(userMessage, toolName, toolInput) },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
        max_tokens: 300,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return { approved: false, reason: `DeepSeek API lỗi ${res.status}: ${text}` };
    }

    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) {
      return { approved: false, reason: 'DeepSeek không trả về nội dung xác minh.' };
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { approved: false, reason: 'DeepSeek trả về định dạng không hợp lệ.' };
    }

    if (typeof parsed.approved !== 'boolean') {
      return { approved: false, reason: 'DeepSeek trả về thiếu trường "approved".' };
    }

    return { approved: parsed.approved, reason: parsed.reason ?? '' };
  } catch (err) {
    return { approved: false, reason: `Lỗi khi gọi DeepSeek để xác minh: ${err.message}` };
  }
}
