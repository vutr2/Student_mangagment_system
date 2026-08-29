'use client';

import { useAppStore } from '@/store/useAppStore';

export function useAuth() {
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);

  return { user, setUser, isAuthenticated: !!user };
}
