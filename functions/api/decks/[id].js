// GET    /api/decks/<id>                              one published deck
// POST   /api/decks/<id> { action: like | unlike | copy | report }
// DELETE /api/decks/<id>                              its author takes it down
import { json, fail, readJSON } from '../../_lib/core.js';
import { who, view } from '../../_lib/decks.js';

const load = (env, id) => env.DB.prepare('SELECT d.*, p.name AS author_name FROM decks d LEFT JOIN players p ON p.id = d.author WHERE d.id = ?').bind(id).first();
async function show(env, d, w) {
  const liked = w.p ? await env.DB.prepare('SELECT 1 AS x FROM deck_likes WHERE deck = ? AND player = ?').bind(d.id, w.id).first() : null;
  return json({ deck: view(d, d.author_name, w.p, !!liked) });
}

export async function onRequestGet({ request, env, params }) {
  const d = await load(env, String(params.id)), w = await who(env, request);
  if (!d || (d.hidden && !(w.p && w.p.id === d.author))) return fail('No such deck. It may have been taken down.', 404);
  return show(env, d, w);
}

export async function onRequestPost({ request, env, params }) {
  const b = await readJSON(request) || {}, id = String(params.id), w = await who(env, request, b);
  let d = await load(env, id);
  if (!d || d.hidden) return fail('No such deck. It may have been taken down.', 404);
  const a = b.action;
  if (a === 'like' || a === 'unlike') {
    if (!w.p) return fail('Liking decks needs a player profile.', 401);
    const q = a === 'like' ? 'INSERT OR IGNORE INTO deck_likes (deck, player) VALUES (?, ?)' : 'DELETE FROM deck_likes WHERE deck = ? AND player = ?';
    const r = await env.DB.prepare(q).bind(id, w.id).run();
    if (r.meta.changes) await env.DB.prepare(`UPDATE decks SET likes = likes ${a === 'like' ? '+' : '-'} 1 WHERE id = ?`).bind(id).run();
  } else if (a === 'copy') { // counted once per person
    const r = await env.DB.prepare('INSERT OR IGNORE INTO deck_copies (deck, who) VALUES (?, ?)').bind(id, w.id).run();
    if (r.meta.changes) await env.DB.prepare('UPDATE decks SET copies = copies + 1 WHERE id = ?').bind(id).run();
  } else if (a === 'report') { // three different people hide it
    const r = await env.DB.prepare('INSERT OR IGNORE INTO deck_reports (deck, who) VALUES (?, ?)').bind(id, w.id).run();
    if (r.meta.changes) await env.DB.prepare('UPDATE decks SET reports = reports + 1, hidden = CASE WHEN reports + 1 >= 3 THEN 1 ELSE hidden END WHERE id = ?').bind(id).run();
    return json({ ok: true, reported: true });
  } else return fail('Unknown action.');
  d = await load(env, id);
  return show(env, d, w);
}

export async function onRequestDelete({ request, env, params }) {
  const id = String(params.id), w = await who(env, request), d = await load(env, id);
  if (!d) return fail('No such deck.', 404);
  if (!w.p || w.p.id !== d.author) return fail('Only the person who published a deck can take it down.', 403);
  await env.DB.batch([env.DB.prepare('DELETE FROM decks WHERE id = ?').bind(id), env.DB.prepare('DELETE FROM deck_likes WHERE deck = ?').bind(id), env.DB.prepare('DELETE FROM deck_reports WHERE deck = ?').bind(id), env.DB.prepare('DELETE FROM deck_copies WHERE deck = ?').bind(id)]);
  return json({ ok: true });
}
