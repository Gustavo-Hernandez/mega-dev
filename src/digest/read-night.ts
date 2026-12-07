import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DigestRow, JobStatus, ReadNight } from './types.js';

type Entry = { at: string; job: string; status: JobStatus; owner: string | null; error: string | null };

function isStatus(value: unknown): value is JobStatus {
  return value === 'ok' || value === 'retry' || value === 'fail';
}

function parseLine(line: string): Entry | null {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  if (!('at' in value && 'job' in value && 'status' in value && 'owner' in value)) return null;
  const { at, job, status, owner } = value;
  const error = 'error' in value ? value.error : null;
  if (typeof at !== 'string' || typeof job !== 'string' || !isStatus(status)) return null;
  if (owner !== null && typeof owner !== 'string') return null;
  if (error !== null && typeof error !== 'string') return null;
  return { at, job, status, owner, error };
}

export const readNight: ReadNight = (runsDir, night) => {
  // `night` comes from a URL: anything but a date could leave runsDir.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) return null;
  const file = join(runsDir, `${night}.jsonl`);
  if (!existsSync(file)) return null;

  const rows = new Map<string, DigestRow>();
  const counts: Record<JobStatus, number> = { ok: 0, retry: 0, fail: 0 };
  let badLines = 0;

  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    const entry = parseLine(line);
    if (!entry) {
      badLines++;
      continue;
    }
    const seen = rows.get(entry.job);
    counts[entry.status]++;
    rows.set(entry.job, {
      job: entry.job,
      owner: entry.owner,
      runs: (seen?.runs ?? 0) + 1,
      retries: (seen?.retries ?? 0) + (entry.status === 'retry' ? 1 : 0),
      fails: (seen?.fails ?? 0) + (entry.status === 'fail' ? 1 : 0),
      lastStatus: entry.status,
      lastError: entry.error ?? seen?.lastError ?? null,
      firstAt: seen?.firstAt ?? entry.at,
      lastAt: entry.at,
    });
  }

  return { rows: [...rows.values()].sort((a, b) => (a.job < b.job ? -1 : 1)), badLines, counts };
};
