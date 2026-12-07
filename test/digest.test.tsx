import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const line = (at: string, job: string, status: string, owner: string | null, error?: string) =>
  JSON.stringify({ at, job, status, owner, ...(error === undefined ? {} : { error }) });

const messy = [
  line('2026-11-01T01:00:00+01:00', 'zeta/sync', 'retry', null),
  line('2026-11-01T01:05:00+01:00', 'zeta/sync', 'retry', null),
  line('2026-11-01T01:10:00+01:00', 'zeta/sync', 'retry', null),
  line('2026-11-01T01:15:00+01:00', 'zeta/sync', 'ok', null),
  line('2026-11-01T02:00:00+01:00', 'mid/build', 'fail', 'ana', 'out of disk'),
  'not json',
  line('2026-11-01T03:00:00+01:00', 'alpha/lint', 'ok', 'bo'),
  '{"half":',
].join('\n');

const clean = line('2026-11-02T01:00:00+01:00', 'alpha/lint', 'ok', 'bo');

let runsDir: string;
let app: ReturnType<typeof createApp>;

beforeAll(() => {
  runsDir = mkdtempSync(join(tmpdir(), 'rig-digest-'));
  writeFileSync(join(runsDir, '2026-11-01.jsonl'), messy);
  writeFileSync(join(runsDir, '2026-11-02.jsonl'), clean);
  writeFileSync(join(runsDir, '2026-11-03.jsonl'), '');
  app = createApp({ adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir });
});

afterAll(() => rmSync(runsDir, { recursive: true, force: true }));

describe('GET /digest/:night', () => {
  it('renders the lane banner, jobs sorted, gaps as dashes, warnings and the bad line count', async () => {
    process.env.LANE_MARKER = 'TEST-MARKER';
    const res = await app.request('/digest/2026-11-01');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('TEST-MARKER');
    const order = ['alpha/lint', 'mid/build', 'zeta/sync'].map((job) => html.indexOf(job));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(html).toContain('—');
    expect(html).toContain('class="warn"');
    expect(html).toMatch(/bad lines: 2/);
  });

  it('marks nothing and reports no bad lines on a clean night', async () => {
    const res = await app.request('/digest/2026-11-02');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('alpha/lint');
    expect(html).not.toContain('class="warn"');
    expect(html).not.toMatch(/bad/i);
  });

  it('says nothing ran on an empty night', async () => {
    const res = await app.request('/digest/2026-11-03');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('nothing ran');
  });

  it('is 404 for a night with no file', async () => {
    const res = await app.request('/digest/2026-11-09');
    expect(res.status).toBe(404);
  });
});

describe('GET /api/digest/:night', () => {
  it('returns the night, its rows sorted by job and the bad line count', async () => {
    const res = await app.request('/api/digest/2026-11-01');
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.night).toBe('2026-11-01');
    expect(body.badLines).toBe(2);
    expect(body.rows).toMatchObject([
      { job: 'alpha/lint', owner: 'bo', lastStatus: 'ok', lastError: null },
      { job: 'mid/build', owner: 'ana', lastStatus: 'fail', lastError: 'out of disk' },
      { job: 'zeta/sync', owner: null, retries: 3, lastStatus: 'ok' },
    ]);
  });

  it('returns no rows for an empty night', async () => {
    const res = await app.request('/api/digest/2026-11-03');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ night: '2026-11-03', rows: [], badLines: 0 });
  });

  it('is 404 for a night with no file', async () => {
    const res = await app.request('/api/digest/2026-11-09');
    expect(res.status).toBe(404);
  });
});

describe('page and JSON', () => {
  it('list the same jobs in the same order', async () => {
    const pageRes = await app.request('/digest/2026-11-01');
    const html = await pageRes.text();
    const jsonRes = await app.request('/api/digest/2026-11-01');
    const body = await jsonRes.json();
    const jobs: string[] = body.rows.map((row: { job: string }) => row.job);
    const onPage = jobs
      .map((job) => ({ job, at: html.indexOf(job) }))
      .sort((a, b) => a.at - b.at)
      .map((entry) => entry.job);
    expect(jobs).toHaveLength(3);
    expect(onPage).toEqual(jobs);
  });
});
