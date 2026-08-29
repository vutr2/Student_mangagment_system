import { requireAuth } from '@/lib/apiHelpers';

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;
  return Response.json({ data: user });
}
