
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

interface Clock {
  serverTime: string | null | undefined;
  deviceAtSync: number;
  now: number;
}

export function useCountdown(
  expiresAt?: string | null,
  serverTime?: string | null,
): number {
  const [clock, setClock] = useState<Clock>(() => {
    const now = Date.now();
    return { serverTime, deviceAtSync: now, now };
  });

  // Anchor the server offset when its timestamp arrives, even after the first render.
  if (clock.serverTime !== serverTime) {
    const now = clock.now;
    setClock({ serverTime, deviceAtSync: now, now });
  }

  // Calculate remaining payment time.
  useEffect(() => {
    const update = () => setClock((previous) => ({ ...previous, now: Date.now() }));
    const timer = setInterval(update, 1000);

    // Refresh countdown when the application
    // returns from the background.
    const subscription = AppState.addEventListener(
      'change',
      (state) => {
        if (state === 'active') {
          update();
        }
      }
    );

    // Prevent duplicate timers and listeners.
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  const expiration = expiresAt ? new Date(expiresAt).getTime() : NaN;
  if (!Number.isFinite(expiration)) return 0;
  const serverTimestamp = clock.serverTime ? new Date(clock.serverTime).getTime() : NaN;
  const offset = Number.isFinite(serverTimestamp) ? serverTimestamp - clock.deviceAtSync : 0;
  return Math.max(0, Math.ceil((expiration - clock.now - offset) / 1000));
}
