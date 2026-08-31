// Shared by the manual settings form AND the AI configurator's tool calls —
// one code path, so the AI can never do anything a human admin couldn't
// already do by clicking through the form. Every function is scoped to a
// single centerId passed in by the caller (never trust one from the AI).
import { isValidFeatureKey, FEATURE_KEYS } from './features';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export async function getCenterState(supabaseAdmin, centerId) {
  const { data, error } = await supabaseAdmin
    .from('centers')
    .select('id, name, slug, logo_url, primary_color, plan, status, enabled_features')
    .eq('id', centerId)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateBranding(supabaseAdmin, centerId, { name, primary_color, logo_url } = {}) {
  const updates = {};

  if (name !== undefined && name !== null) {
    const trimmed = String(name).trim();
    if (!trimmed) throw new Error('Tên trung tâm không được để trống');
    updates.name = trimmed;
  }
  if (primary_color !== undefined) {
    if (primary_color !== null && !HEX_COLOR_RE.test(primary_color)) {
      throw new Error('Màu phải ở định dạng hex, VD: #2563eb');
    }
    updates.primary_color = primary_color;
  }
  if (logo_url !== undefined) {
    updates.logo_url = logo_url;
  }
  if (Object.keys(updates).length === 0) {
    throw new Error('Không có gì để cập nhật');
  }

  const { data, error } = await supabaseAdmin
    .from('centers')
    .update(updates)
    .eq('id', centerId)
    .select('id, name, slug, logo_url, primary_color')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function setFeatureEnabled(supabaseAdmin, centerId, feature, enabled) {
  if (!isValidFeatureKey(feature)) {
    throw new Error(`Tính năng không hợp lệ: ${feature}. Chỉ chấp nhận: ${FEATURE_KEYS.join(', ')}`);
  }

  const { data: center, error: fetchErr } = await supabaseAdmin
    .from('centers')
    .select('enabled_features')
    .eq('id', centerId)
    .single();
  if (fetchErr) throw new Error(fetchErr.message);

  const current = new Set(center.enabled_features ?? []);
  if (enabled) current.add(feature); else current.delete(feature);

  const { data, error } = await supabaseAdmin
    .from('centers')
    .update({ enabled_features: Array.from(current) })
    .eq('id', centerId)
    .select('id, enabled_features')
    .single();
  if (error) throw new Error(error.message);
  return data;
}
