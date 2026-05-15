import { useEffect, useRef } from 'react';

export function useDailyResetCheck(
  lastResetAt: number | null,
  resetHour: number,
  onShouldReset: () => void,
): void {
  const firedRef = useRef(false);

  useEffect(() => {
    if (!onShouldReset) return;
    if (firedRef.current) return;
    const now = new Date();
    const boundary = new Date(now);
    boundary.setHours(resetHour, 0, 0, 0);
    if (now.getTime() < boundary.getTime()) {
      boundary.setDate(boundary.getDate() - 1);
    }
    const boundaryMs = boundary.getTime();
    if (lastResetAt === null || lastResetAt < boundaryMs) {
      firedRef.current = true;
      onShouldReset();
    }
  }, [lastResetAt, resetHour, onShouldReset]);
}
