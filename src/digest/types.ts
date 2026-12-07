export type JobStatus = 'ok' | 'retry' | 'fail';

export type DigestRow = {
  job: string;
  owner: string | null;
  runs: number;
  retries: number;
  fails: number;
  lastStatus: JobStatus;
  lastError: string | null;
  firstAt: string;
  lastAt: string;
};

// Rows are sorted by job. `counts` is log lines per status.
export type Night = {
  rows: DigestRow[];
  badLines: number;
  counts: Record<JobStatus, number>;
};

// null: no file for that night.
export type ReadNight = (runsDir: string, night: string) => Night | null;
