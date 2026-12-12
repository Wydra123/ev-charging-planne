import { useEffect, useState } from 'react';

const MINUTE_MS = 60_000;

/**
 * The current time, refreshed every minute (or every `intervalMs`, e.g. each second for a
 * countdown), for marks such as „teraz” that move with the clock. The one place in the web app
 * that reads the clock, as `SystemClock` is in the API.
 */
export function useNow(intervalMs = MINUTE_MS): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
