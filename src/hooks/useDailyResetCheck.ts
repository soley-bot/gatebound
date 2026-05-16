import { useEffect, useRef } from 'react';

export function shouldRunDailyReset(
  nowMs: number,
  nextDeadlineAt: number | null,
  lastResetAt: number | null,
) {
  if (nextDeadlineAt === null || nowMs < nextDeadlineAt) {
    return false;
  }

  return lastResetAt === null || lastResetAt < nextDeadlineAt;
}

export function useDailyResetCheck(
  lastResetAt: number | null,
  nextDeadlineAt: number | null,
  onShouldReset: () => void,
): void {
  const firedForDeadlineRef = useRef<number | null>(null);

  useEffect(() => {
    if (nextDeadlineAt === null) {
      firedForDeadlineRef.current = null;
      return undefined;
    }

    if (lastResetAt !== null && lastResetAt >= nextDeadlineAt) {
      firedForDeadlineRef.current = null;
      return undefined;
    }

    function check() {
      if (
        nextDeadlineAt !== null &&
        firedForDeadlineRef.current !== nextDeadlineAt &&
        shouldRunDailyReset(Date.now(), nextDeadlineAt, lastResetAt)
      ) {
        firedForDeadlineRef.current = nextDeadlineAt;
        onShouldReset();
      }
    }

    check();
    const delayMs = Math.max(0, nextDeadlineAt - Date.now());
    const timeout = setTimeout(check, delayMs);

    return () => clearTimeout(timeout);
  }, [lastResetAt, nextDeadlineAt, onShouldReset]);
}
