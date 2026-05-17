import type { LogEntry } from './system';

export const DEFAULT_LOG_FEED_LIMIT = 12;

export function buildLogFeed(
  logs: LogEntry[],
  expanded = false,
  limit = DEFAULT_LOG_FEED_LIMIT,
) {
  const safeLimit = Math.max(1, Math.floor(limit));
  const entries = expanded ? logs : logs.slice(0, safeLimit);

  return {
    entries,
    hiddenCount: Math.max(0, logs.length - entries.length),
    totalCount: logs.length,
  };
}
