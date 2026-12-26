// Community decks: shared helpers for /api/decks (Cloudflare Pages Functions + D1, free plan).
import { player, sha256 } from './core.js';

export const PAGE = 24;
export const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
// who is asking, as a stable id for likes, copies and reports: the profile when there is one, else the network address
export async function who(env, request, body) {
  const p = await player(env, request, body);
  return { p, id: p ? 'p:' + p.id : 'ip:' + (await sha256('ip:' + (request.headers.get('cf-connecting-ip') || 'local'))).slice(0, 24) };
}
// a deck as the list and the deck page show it
export function view(d, author, me, liked) {
  return { id: d.id, name: d.name, desc: d.descr, leader: d.leader, color: d.color, cards: JSON.parse(d.cards), author: author || '?', created: d.created, likes: d.likes, copies: d.copies, mine: !!(me && me.id === d.author), liked: !!liked };
}
