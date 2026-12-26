/* ============================================================
   AI — heuristic opponent for NARUTO CARD GAME
   ============================================================ */
(function () {
  const NS = window.NTCG = window.NTCG || {};
  const LEVELS = { genin: { noise: 2.5, think: 450 }, chunin: { noise: 1, think: 600 }, jonin: { noise: 0.35, think: 650 }, kage: { noise: 0.05, think: 700 } };

  function unitValue(g, u) {
    if (!u) return 0;
    if (u.isLeader) return 20;
    const c = u.card;
    return (g ? g.pow(u) : c.pow) * 0.45 + (c.hp || 0) * 0.35 + (g ? g.dmg(u) : c.dmg) * 1.4 + (c.type === 'ex' ? 3 : 0) + (u.negated ? -1 : 0);
  }
  function cardValue(g, pi, ci) {
    const c = ci.card;
    return c.pow * 0.4 + (c.hp || 0) * 0.3 + c.dmg * 1.2 + (c.support ? 2.5 : 0) + (c.type === 'ex' ? 2 : 0);
  }
  function handScore(g, pi) {
    const h = g.p(pi).hand;
    const normal = h.filter(x => x.card.type === 'character').length;
    const sup = h.filter(x => x.card.support).length;
    return normal >= 2 && sup >= 1 ? 10 : 3;
  }
  const supDefensive = s => ['oppAttack', 'supportActivated'].includes(s.card.support.timing);
  // Moves and choices no bot considers because they cannot change anything (a player can still make them);
  // the request or the Leader ability says which through `sensible`
  function pointless(g, pi, a) {
    const L = a.kind === 'leaderAbility' && NS.LEADER[g.p(pi).leader.card.id];
    return !!(L && L.sensible && !L.sensible(g, pi));
  }
  function sensibleOptions(req) {
    const o = req.sensible ? req.options.filter(req.sensible) : req.options;
    return o.length ? o : req.options;
  }

  function scoreMain(g, pi, a) {
    const P = g.p(pi), O = g.p(1 - pi);
    switch (a.kind) {
      case 'end': return 0.2;
      case 'set': {
        const s = a.card.card.support;
        let v = s.timing === 'oppAttack' ? 3 : s.timing === 'supportActivated' ? 2.4 : s.timing === 'quick' ? 2.2 : 1.8;
        v -= P.supports.length * 0.35;
        if (P.hand.length <= 1) v -= 1;
        return v;
      }
      case 'summon': {
        const c = a.card.card;
        let v = 2.5 + unitValue(null, { card: c }) * 0.35;
        if (c.support) v -= 1.2; // better kept as a trap
        return v;
      }
      case 'ex': {
        const sets = g.exTributeSets(pi, a.card.card);
        const cost = Math.min(...sets.map(s => s.reduce((t, u) => t + unitValue(g, u), 0)));
        return 3 + unitValue(null, { card: a.card.card }) - cost * 0.7;
      }
      case 'support': {
        const s = a.sup.card.support;
        if (s.timing === 'main') {
          const mine = P.chars.reduce((t, u) => t + unitValue(g, u), 0), theirs = O.chars.reduce((t, u) => t + unitValue(g, u), 0);
          return theirs - mine - s.cost * 1.2 - 2;
        }
        // quick support in main = extra summon
        return unitValue(null, { card: a.sup.card }) * 0.5 - s.cost - (P.chars.length >= g.house.charLimit - 1 ? 2 : 0);
      }
      case 'leaderAbility': {
        if (P.leader.card.id === 'N-012') return 1.2;
        // a Chakra for a better hand: only when the Chakra is spare (Supports need it) and the hand has a weak card to drop
        if (P.leader.card.id === 'ST02-001') return g.faceUpChakra(pi) >= 3 && P.hand.length >= 2 && P.hand.some(c => NS.AI.cardValue(g, pi, c) < 7.4) ? 0.7 : -1;
        if (P.leader.card.id === 'ST03-001') return P.hand.some(c => c.card.type === 'character') && P.chars.length < g.house.charLimit ? 4 : -2; // a second summon this turn
        // Naruto +3: worth it if it lets an attacker K.O. something or enables Rush / EX requirements
        const ready = P.chars.filter(u => g.canAttack(u));
        const rested = O.chars.filter(u => u.rested);
        const enablesKo = ready.some(u => rested.some(t => g.pow(u) < t.card.hp && g.pow(u) + 3 >= t.card.hp));
        const minato = P.chars.some(u => u.card.id === 'N-007' && u.summonedTurn === g.turn && !u.rested && g.pow(u) < 10 && g.pow(u) + 3 >= 10);
        const exReady = P.hand.some(x => x.card.type === 'ex') && P.chars.some(u => g.pow(u) < 10 && g.pow(u) + 3 >= 10);
        const lowChakra = g.faceUpChakra(pi) <= 1 && (P.leader.rested || g.turn < 2);
        return (enablesKo ? 3 : 0) + (minato ? 3 : 0) + (exReady ? 2.5 : 0) - 1.2 - (lowChakra ? 1.5 : 0);
      }
      case 'recovery': {
        const need = 5 - g.faceUpChakra(pi);
        const wants = P.supports.length + P.hand.filter(x => x.card.support).length;
        return need >= 3 && wants ? 2.2 + need * 0.4 : need >= 4 ? 1.5 : -1;
      }
      case 'attack': {
        const at = a.attacker, t = a.target;
        // keep Leader ready for [Recovery] if Chakra is low
        if (at.isLeader && g.faceUpChakra(pi) <= 1 && g.turn >= 2 && P.supports.length) return -1;
        const risk = O.supports.length ? 0.4 * unitValue(g, at) / 5 : 0;
        if (t.isLeader) {
          const d = g.dmg(at);
          if (O.leader.life - d <= 0) return 100;
          return 1.5 + d * 1.6 - risk;
        }
        if (g.pow(at) >= g.hpLeft(t)) return 2 + unitValue(g, t) - risk;
        return -3;
      }
    }
    return 0;
  }

  // value of an opponent's attack if it resolves (from defender's view)
  function threat(g, atk) {
    if (atk.target.isLeader) return g.dmg(atk.attacker) * 1.8 + (g.p(atk.target.owner).leader.life <= g.dmg(atk.attacker) ? 100 : 0);
    return g.pow(atk.attacker) >= g.hpLeft(atk.target) ? unitValue(g, atk.target) : 0;
  }

  function scoreResponse(g, pi, s, win) {
    const id = s.card.id, cost = s.card.support.cost;
    if (win.kind === 'support' && s.card.support.timing !== 'oppAttack') { // an attack Support cut in on a chain is judged against the attack
      // negate an opponent Support if it hurts us
      const other = win.link.sup.card;
      const bad = { 'N-004': 4, 'N-015': 4, 'N-006': 4, 'N-017': 4, 'N-010': 3, 'N-020': 2.5, 'N-008': 3, 'N-018': 1.5, 'N-002': 2, 'N-021': 1.2, 'N-009': 3, 'N-016': 3 }[other.id] || 1;
      const life = g.p(pi).leader.life;
      const selfCost = id === 'N-009' || id === 'N-016' ? (life <= 1 ? 99 : life <= 4 ? 1.5 : 0.8) : 1; // both cost 1 Life: cheap unless Life is low
      return bad - selfCost - cost * 0.5;
    }
    if (win.kind === 'summon' || win.kind === 'effect') return -1;
    const atk = win.attack;
    const mine = atk.pi === pi;
    if (mine) {
      if (id === 'N-002' && !atk.target.isLeader && g.pow(atk.attacker) < atk.target.card.hp && g.pow(atk.attacker) * 2 >= atk.target.card.hp) return unitValue(g, atk.target);
      if (id === 'N-021') return g.p(pi).chars.length < g.house.charLimit - 1 ? 0.8 : -1; // a body at instant speed
      return -1;
    }
    const th = threat(g, atk);
    const av = atk.attacker.isLeader ? 0 : unitValue(g, atk.attacker);
    switch (id) {
      case 'N-008': return g.immune(atk.attacker, pi) ? -1 : th + 1 - cost; // a shielded attacker cannot be interrupted
      case 'N-010': return atk.attacker.isLeader || atk.attacker.card.type === 'ex' ? -1 : th + av - cost;
      case 'N-006': case 'N-017': return (atk.attacker.isLeader ? 0 : th + av) + g.p(1 - pi).chars.filter(u => u.rested && u !== atk.attacker).reduce((t, u) => t + unitValue(g, u), 0) * 0.6 - cost * 1.2;
      case 'N-020': return atk.attacker.isLeader ? -1 : th + av * 0.6 - cost;
      case 'N-018': return 2 + (g.p(pi).leader.life <= 6 ? 3 : 0) - cost;
      case 'N-021': case 'N-002': return 1 - cost;
    }
    return -1;
  }

  class AIController {
    constructor(level, o) { this.lv = LEVELS[level] || LEVELS.chunin; this.fast = !!(o && o.fast); this.rand = (o && o.rand) || Math.random; }
    async wait(ms) { if (!this.fast) await NS.wait((ms != null ? ms : this.lv.think) * (NS.settings ? NS.settings.speedMul() : 1)); }
    async takeMain(g, pi, acts) {
      await this.wait();
      let best = null, bs = -Infinity;
      for (const a of acts) {
        if (pointless(g, pi, a)) continue;
        const s = scoreMain(g, pi, a) + (a.kind === 'end' ? 0 : (this.rand() - 0.5) * this.lv.noise);
        if (s > bs) { bs = s; best = a; }
      }
      if (bs < 0.5) return { kind: 'end' };
      return best;
    }
    async respond(g, pi, win) {
      await this.wait(250);
      let best = null, bs = 2.2;
      for (const s of win.options) {
        const v = scoreResponse(g, pi, s, win) + (this.rand() - 0.5) * this.lv.noise * 0.5;
        if (v > bs) { bs = v; best = s; }
      }
      return best;
    }
    async choose(g, req) {
      await this.wait(180);
      const sc = req.ai || (() => this.rand());
      let best = null, bs = -Infinity;
      for (const o of sensibleOptions(req)) { const v = sc(o); if (v > bs) { bs = v; best = o; } }
      if (req.optional && req.kind === 'unit' && bs <= 0) return null;
      if (req.optional && req.skipBelow != null && bs < req.skipBelow) return null; // e.g. a weak top card goes to the bottom
      return best;
    }
  }

  NS.AI = { AIController, unitValue, cardValue, handScore, LEVELS, scoreMain, scoreResponse, pointless, sensibleOptions };
  NS.wait = ms => new Promise(r => setTimeout(r, ms));
})();
