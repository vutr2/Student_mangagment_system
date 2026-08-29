import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { logout } from '@/services/auth.service';
import { useAppStore } from '@/store/useAppStore';

const TIMEOUT_MS = 30_000; // 30 seconds

export function useSessionGuard() {
  const setUser = useAppStore((s) => s.setUser);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    // Registered at effect level so the cleanup below can remove it
    function onBeforeUnload() {
      localStorage.setItem('lastClose', String(Date.now()));
    }

    async function checkSession() {
      const isLoggedIn = sessionStorage.getItem('isLoggedIn');

      if (!isLoggedIn) {
        // sessionStorage cleared → browser or tab was closed
        const raw = localStorage.getItem('lastClose');

        if (!raw || Date.now() - parseInt(raw, 10) > TIMEOUT_MS) {
          // Never seen before, OR been gone more than 30s → force logout
          if (cancelled) return;
          try { await logout(); } catch { /* ignore */ }
          setUser(null);
          router.replace('/login');
          return;
        }

        // Was closed less than 30s ago → restore the flag
        sessionStorage.setItem('isLoggedIn', '1');
      }

      window.addEventListener('beforeunload', onBeforeUnload);
    }

    checkSession();

    return () => {
      cancelled = true;
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);
}
