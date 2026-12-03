import { useCallback, useEffect, useState } from 'react';
import { checkBackendHealth } from '../services/api';

/**
 * Polls the real /api/health endpoint on mount and exposes a manual refresh callback.
 */
export function useBackendHealth() {
  const [status, setStatus] = useState({
    loading: true,
    reachable: false,
    data: null,
    error: null,
  });

  const refresh = useCallback(async () => {
    setStatus((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await checkBackendHealth();
      setStatus({
        loading: false,
        reachable: true,
        data,
        error: null,
      });
    } catch (err) {
      setStatus({
        loading: false,
        reachable: false,
        data: null,
        error: err.message || 'Unable to reach backend API',
      });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...status, refresh };
}

