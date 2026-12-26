// GET  /api/decks?q=&leader=&sort=new|top|copied&page=0   published decks, 24 a page
// POST /api/decks { name, desc, deck: { leader, cards } }   publish one (needs a player profile; the deck must be legal
//                                                            under the standard rules); at most 20 a day per profile
import { json, fail, readJSON, randomId, now } from '../../_lib/core.js';
import { checkDeck, cards } from '../../_lib/game.js';
import { PAGE, clean, who, view } from '../../_lib/decks.js';

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), q = clean(u.searchParams.get('q'), 60).toLowerCase(), leader = clean(u.searchParams.get('leader'), 12);
  const sort = u.searchParams.get('sort'), page = Math.max(0, Math.min(200, +u.searchParams.get('page') || 0));
  const where = ['d.hidden = 0'], args = [];
  if (leader) { where.push('d.leader = ?'); args.push(leader); }
  for (const w of q.split(' ').filter(Boolean).slice(0, 5)) { where.push('d.search LIKE ?'); args.push('%' + w.replace(/[%_]/g, '') + '%'); }
  const order = sort === 'top' ? 'd.likes DESC, d.created DESC' : sort === 'copied' ? 'd.copies DESC, d.created DESC' : 'd.created DESC';
  const { results } = await env.DB.prepare(`SELECT d.*, p.name AS author_name FROM decks d LEFT JOIN players p ON p.id = d.author WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .bind(...args, PAGE + 1, page * PAGE).all();
  const { p, id } = await who(env, request);
  let liked = new Set();
  if (p && results.length) {
    const ids = results.map(r => r.id), likes = await env.DB.prepare(`SELECT deck FROM deck_likes WHERE player = ? AND deck IN (${ids.map(() => '?').join(',')})`).bind(id, ...ids).all();
    liked = new Set(likes.results.map(r => r.deck));
  }
  return json({ decks: results.slice(0, PAGE).map(d => view(d, d.author_name, p, liked.has(d.id))), more: results.length > PAGE });
}

export async function onRequestPost({ request, env }) {
  const b = await readJSON(request), { p } = await who(env, request, b);
  if (!p) return fail('Publishing needs a player profile (it gives your decks an author name).', 401);
  const name = clean(b && b.name, 40), desc = clean(b && b.desc, 500);
  if (name.length < 3) return fail('Give the deck a name of at least 3 characters.');
  const d = checkDeck(b && b.deck);
  if (d.err) return fail('Only decks that are legal under the standard rules can be published: ' + d.err);
  const t = now(), today = await env.DB.prepare('SELECT COUNT(*) AS n FROM decks WHERE author = ? AND created > ?').bind(p.id, t - 864e5).first();
  if (today.n >= 20) return fail('That is 20 decks today. Publish more tomorrow.', 429);
  const C = cards().byId, id = randomId(8), numbers = Object.keys(d.deck.cards).join(' ');
  const names = Object.keys(d.deck.cards).map(c => C[c].name).concat(C[d.deck.leader].name).join(' ');
  await env.DB.prepare('INSERT INTO decks (id, author, name, descr, leader, color, cards, search, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, p.id, name, desc, d.deck.leader, C[d.deck.leader].color, JSON.stringify(d.deck.cards), [name, desc, p.name, names, numbers].join(' ').toLowerCase(), t).run();
  const row = await env.DB.prepare('SELECT * FROM decks WHERE id = ?').bind(id).first();
  return json({ deck: view(row, p.name, p, false) });
}
