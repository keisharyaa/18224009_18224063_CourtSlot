import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Countdown ke `expiresAt`, dikoreksi selisih jam server (`serverTime` saat data diambil).
 * Dihitung ulang dari jam absolut setiap tick, jadi tetap akurat setelah app dari background.
 */
export function useCountdown(expiresAt?: string | null, serverTime?: string | null): number {
  const [offset] = useState(() => (serverTime ? new Date(serverTime).getTime() - Date.now() : 0));
  const target = expiresAt ? new Date(expiresAt).getTime() : 0;
  const compute = () => (target ? Math.max(0, Math.round((target - (Date.now() + offset)) / 1000)) : 0);
  const [remaining, setRemaining] = useState(compute);

  useEffect(() => {
    setRemaining(compute());
    if (!target) return;
    const id = setInterval(() => setRemaining(compute()), 1000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setRemaining(compute());
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, offset]);

  return remaining;
}
