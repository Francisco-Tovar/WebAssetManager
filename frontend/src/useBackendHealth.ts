import { useState, useEffect } from 'react';

const BACKEND_URL = 'http://localhost:3001';
const POLL_INTERVAL = 500;   // ms between retries
const MAX_RETRIES = 20;      // 10 seconds total

/**
 * Hook that polls the backend /api/health endpoint until it responds.
 * Use this to gate your UI behind backend readiness when running under Tauri.
 */
export function useBackendHealth() {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let retries = 0;
    let cancelled = false;

    const check = async () => {
      while (retries < MAX_RETRIES && !cancelled) {
        try {
          const res = await fetch(`${BACKEND_URL}/api/health`);
          if (res.ok) {
            setIsReady(true);
            return;
          }
        } catch {
          // Backend not up yet — keep polling
        }
        retries++;
        await new Promise((r) => setTimeout(r, POLL_INTERVAL));
      }

      if (!cancelled) {
        setError('Backend failed to start within 10 seconds.');
      }
    };

    check();
    return () => { cancelled = true; };
  }, []);

  return { isReady, error };
}
