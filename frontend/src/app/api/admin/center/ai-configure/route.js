import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';
import { runConfiguratorTurn } from '@/lib/aiConfigurator';
import { writeAuditLog } from '@/lib/auditLog';

export async function POST(request) {
  const { user, error: authError, centerId } = await requireCenterSession(['admin']);
  if (authError) return authError;

  const { message, history } = await request.json();

  if (!message || typeof message !== 'string' || !message.trim()) {
    return Response.json({ error: 'Vui lòng nhập nội dung' }, { status: 400 });
  }
  if (message.length > 2000) {
    return Response.json({ error: 'Nội dung quá dài' }, { status: 400 });
  }

  try {
    const { reply, messages, toolCallsMade } = await runConfiguratorTurn(
      supabaseAdmin,
      centerId,
      Array.isArray(history) ? history : [],
      message.trim()
    );

    const applied = toolCallsMade.filter((c) => c.ok && c.tool !== 'get_center_state');
    if (applied.length > 0) {
      await writeAuditLog(supabaseAdmin, {
        changedBy: user.id,
        centerId,
        action: 'ai_configure',
        targetTable: 'centers',
        targetId: centerId,
        note: JSON.stringify(applied.map((c) => ({ tool: c.tool, input: c.input }))),
      });
    }

    return Response.json({ reply, history: messages, toolCallsMade });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
