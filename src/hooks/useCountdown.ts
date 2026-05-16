import { useEffect, useState } from 'react';

function compute(deadlineMs: number) {
  const diff = deadlineMs - Date.now();
  if (diff <= 0) {
    return { hours: 0, minutes: 0, seconds: 0, expired: true, formatted: '00:00:00' };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return {
    hours,
    minutes,
    seconds,
    expired: false,
    formatted: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
  };
}

export function useCountdown(deadlineMs: number, enabled = true) {
  const [state, setState] = useState(() => compute(deadlineMs));

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    setState(compute(deadlineMs));
    const id = setInterval(() => {
      setState(compute(deadlineMs));
    }, 1000);
    return () => clearInterval(id);
  }, [deadlineMs, enabled]);

  return state;
}
