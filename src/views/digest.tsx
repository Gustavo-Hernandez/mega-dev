import type { DigestRow, Night } from '../digest/types.js';

const dash = '—';

function statusText(row: DigestRow) {
  if (row.fails > 0 && row.lastStatus !== 'fail') return `${row.lastStatus} (failed ${row.fails}×)`;
  return row.lastStatus;
}

export function DigestPage({ night, data }: { night: string; data: Night }) {
  return (
    <>
      <h1>digest {night}</h1>
      {data.badLines > 0 && <p class="warn">bad lines: {data.badLines}</p>}
      {data.rows.length === 0 ? (
        data.badLines === 0 && <p class="mute">nothing ran</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>job</th>
              <th>owner</th>
              <th>runs</th>
              <th>retries</th>
              <th>last status</th>
              <th>last error</th>
              <th>first</th>
              <th>last</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr>
                <td>{row.job}</td>
                <td>{row.owner ?? dash}</td>
                <td>{row.runs}</td>
                <td class={row.retries >= 3 ? 'warn' : undefined}>{row.retries}</td>
                <td class={row.fails > 0 ? 'warn' : undefined}>{statusText(row)}</td>
                <td>{row.lastError ?? dash}</td>
                <td>{row.firstAt}</td>
                <td>{row.lastAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

export function DigestNotFound({ night }: { night: string }) {
  return (
    <>
      <h1>digest {night}</h1>
      <p class="mute">no log for this night</p>
    </>
  );
}
