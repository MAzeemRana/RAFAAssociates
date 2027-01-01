'use client';
import { useState, useEffect } from 'react';
import { readJSON, storeItem } from '../../../components/useCareer';
export default function Community() {
  const [rows, set] = useState([]);
  const [note, say] = useState('Loading…');
  async function load() {
    try {
      set(await readJSON('/api/workspace?team'));
      say('');
    } catch (e) {
      say(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function act(section, row, value) {
    try {
      await storeItem(section, row.item, value, row.user_id);
      await load();
      return true;
    } catch (e) {
      say(e.message);
      return false;
    }
  }
  const threads = [...new Set(rows.filter((r) => r.section === 'message').map((r) => r.user_id))];
  return (
    <section className="career">
      <h1>Member inbox</h1>
      <button onClick={load}>Refresh</button>
      <p role="status">{note}</p>
      {threads.map((id) => {
        const thread = rows.filter((r) => r.user_id === id && r.section !== 'review');
        const last = thread.find((r) => r.section === 'message');
        return (
          <details key={id} className="member-panel">
            <summary>
              {last.value.sender} · {new Date(last.updated_at).toLocaleString()}
            </summary>
            {thread.reverse().map((r) => (
              <p key={r.item}>
                <b>{r.value.sender}</b> · {r.value.text}
              </p>
            ))}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                if (await act('reply', last, form.message.value)) form.reset();
              }}
            >
              <textarea required name="message" aria-label="Reply" maxLength={2500} />
              <button>Send reply</button>
            </form>
          </details>
        );
      })}
      <h2>Company reviews</h2>
      {rows
        .filter((r) => r.section === 'review')
        .map((r) => (
          <article key={r.user_id + r.item} className="member-panel">
            <strong>
              {r.item} · {r.value.rating}/5
            </strong>
            <p>{r.value.text}</p>
            <button onClick={() => act('moderate', r, !r.value.published)}>
              {r.value.published ? 'Unpublish' : 'Approve'}
            </button>
          </article>
        ))}
    </section>
  );
}
