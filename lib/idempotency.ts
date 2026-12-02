// Per-instance idempotency for the write routes (open, buy, claim). A module scope
// Map holds in-flight promises and settled results for IDEMPOTENCY_TTL_MS, capped at
// IDEMPOTENCY_CAP entries. It is a cache, never the source of truth: on Vercel two
// instances do not share it, and the chain stays the record (HANDOFF.md, persistence).
// Pure: no env reads, no Node-only APIs, no filesystem.

export const IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;
export const IDEMPOTENCY_CAP = 200;

interface Entry {
  promise: Promise<unknown>;
  settled: boolean;
  value: unknown;
  at: number;
}

const entries = new Map<string, Entry>();

function prune(now: number): void {
  for (const [k, e] of entries) {
    if (now - e.at > IDEMPOTENCY_TTL_MS) entries.delete(k);
  }
  // Map keeps insertion order, so the first keys are the oldest.
  while (entries.size >= IDEMPOTENCY_CAP) {
    const oldest = entries.keys().next();
    if (oldest.done) break;
    entries.delete(oldest.value);
  }
}

/**
 * Runs `run` once per (scope, key). Concurrent calls with the same key share one
 * promise; a repeat inside the TTL gets the stored result. A thrown error is not
 * cached, so a retry with the same key runs again.
 */
export function withIdempotency<T>(scope: string, key: string, run: () => Promise<T>): Promise<T> {
  const id = `${scope}:${key}`;
  const now = Date.now();
  const hit = entries.get(id);
  if (hit && now - hit.at <= IDEMPOTENCY_TTL_MS) {
    return hit.settled ? Promise.resolve(hit.value as T) : (hit.promise as Promise<T>);
  }
  prune(now);
  const entry: Entry = { promise: Promise.resolve(), settled: false, value: undefined, at: now };
  const promise = run().then(
    (value) => {
      entry.settled = true;
      entry.value = value;
      entry.at = Date.now();
      return value;
    },
    (e: unknown) => {
      if (entries.get(id) === entry) entries.delete(id);
      throw e;
    }
  );
  entry.promise = promise;
  entries.set(id, entry);
  return promise;
}

/** Entries currently held. For tests and logs only. */
export function idempotencySize(): number {
  return entries.size;
}
