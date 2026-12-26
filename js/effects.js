/* ============================================================
   EFFECTS — every revealed NARUTO CARD GAME card, scripted
   ============================================================ */
(function () {
  const NS = window.NTCG = window.NTCG || {};
  const hasTrait = (card, t) => (card.traits || []).includes(t);
  const allChars = g => g.p(0).chars.concat(g.p(1).chars);
  const val = (g, u) => NS.AI ? NS.AI.unitValue(g, u) : 1;
  const harm = (g, pi) => u => (u.owner !== pi ? 1 : -1) * val(g, u);
  const help = (g, pi) => u => (u.owner === pi ? 1 : -1) * val(g, u);

  async function pickUnit(c, options, prompt, o) {
    o = o || {};
    if (!options.length) return null;
    return c.g.choose({ player: o.chooser != null ? o.chooser : c.pi, kind: 'unit', options, prompt, optional: !o.must, cancel: !!o.cancel, ai: o.ai || harm(c.g, c.pi), sensible: o.sensible });
  }
  async function revealTop(c) {
    const P = c.g.p(c.pi);
    const top = P.deck[0];
    if (!top) return null;
    P.known = P.known.map(n => Math.max(n, 1)); // both players have seen it
    c.g.say(`${P.name} reveals the top card of their deck: ${top.card.name}.`, 'sys');
    await c.g.emit('revealTop', { player: c.pi, card: top, by: c.self });
    return top;
  }
  const space = c => c.g.p(c.pi).chars.length < c.g.house.charLimit;

  // ---------- EX Summon Requirements (ordered tribute slots) ----------
  NS.EX_REQ = {
    'N-003': [(g, u) => true, (g, u) => g.pow(u) >= 10],
    'N-005': [(g, u) => g.pow(u) >= 10],
    'N-014': [(g, u) => true, (g, u) => hasTrait(u.card, 'The Taka')],
    'N-022': [(g, u) => true],
  };
  const EX_NEEDS_10_POWER = ['N-003', 'N-005'];
  const TEAM10 = ['Ino Yamanaka', 'Shikamaru Nara', 'Choji Akimichi'];

  // Whether extra power for the rest of this turn can change anything for u. Power counts only when a Character
  // attacks a Character (a K.O. once it reaches the HP left), for the 10-power EX Summon Requirements and for
  // Minato's [Rush]; attacks on a Leader use damage. The bots never boost a Character this cannot help.
  function boostMatters(g, pi, u) {
    if (u.owner !== pi || g.active !== pi) return false;
    const P = g.p(pi), pw = g.pow(u);
    if (pw < 10 && P.hand.some(x => EX_NEEDS_10_POWER.includes(x.card.id)) && (!g.house.exUsesSummonCard || !P.summonRested)) return true;
    let attacks = g.canAttack(u);
    if (!attacks && g.canAttack(u, true)) { // summoned this turn: it attacks only if it gains [Rush]
      if (u.card.id === 'N-007' && !u.negated && pw < 10) return true;
      attacks = TEAM10.includes(u.card.name) && P.chars.some(v => v.card.id === 'N-011' && !v.negated && NS.ABILITY['N-011'].usable(g, pi, v));
    }
    return attacks && g.targetsFor(pi).some(t => !t.isLeader && pw < (g.house.damagePersists ? g.hpLeft(t) : t.card.hp));
  }

  // ---------- [On Summon] ----------
  NS.ON_SUMMON = {
    'N-003': async c => {
      if (!space(c)) return;
      const P = c.g.p(c.pi);
      const pool = P.deck.concat(P.trash).filter(x => x.card.name === 'Naruto Uzumaki' && x.card.type !== 'leader'); // any [Naruto Uzumaki], EX included
      if (!pool.length) return;
      const pick = await c.g.choose({ player: c.pi, kind: 'card', options: pool, prompt: 'Summon up to 1 [Naruto Uzumaki] from your deck or trash (effects negated)', optional: true, ai: x => x.card.pow + x.card.hp });
      if (!pick) return;
      const fromDeck = P.deck.includes(pick);
      await c.g.emit('jutsu', { id: 'N-003', player: c.pi, src: c.self });
      await c.g.summon(c.pi, pick, fromDeck ? 'deck' : 'trash', { negated: true });
      if (fromDeck) { NS.shuffle(P.deck, c.g.rng); P.known = [0, 0]; }
    },
    'N-005': async c => {
      if (!space(c)) return;
      const P = c.g.p(c.pi);
      const pool = P.trash.filter(x => x.card.type === 'character' && ['Naruto Uzumaki', 'Jiraiya', 'Minato Namikaze'].includes(x.card.name));
      const pick = await c.g.choose({ player: c.pi, kind: 'card', options: pool, prompt: 'Gamabunta: summon a non-EX Naruto, Jiraiya or Minato from your trash', optional: false, ai: x => x.card.pow + x.card.hp });
      if (pick) { await c.g.emit('jutsu', { id: 'N-005', player: c.pi, src: c.self }); await c.g.summon(c.pi, pick, 'trash'); }
    },
    'N-013': async c => {
      const g = c.g;
      const opts = [g.p(c.opp).leader].concat(allChars(g));
      const t = await pickUnit(c, opts, 'Itachi: choose a Leader or Character (it may be unable to attack next turn)', { must: true, sensible: u => u.owner !== c.pi, ai: u => (u.owner !== c.pi ? 1 : -2) * (u.isLeader ? 2 : val(g, u)) });
      const top = await revealTop(c);
      if (t && top && hasTrait(top.card, 'Uchiha Clan')) {
        t.flags.cantAttackTurn = g.turn + 1;
        g.say(`Tsukuyomi! ${g.unitName(t)} cannot attack during the next turn.`, 'support');
        await g.emit('genjutsu', { unit: t, by: c.self });
      } else if (top) g.say(`Not an Uchiha — the genjutsu fails.`, 'sys');
    },
    'N-014': async c => {
      const t = await pickUnit(c, allChars(c.g).filter(u => u !== c.self), 'EX Sasuke: choose 1 Character to K.O.', { must: false });
      if (t) { await c.g.emit('jutsu', { id: 'N-014', player: c.pi, src: c.self, targets: [t] }); await c.g.ko(t, null); }
    },
    'N-022': async c => {
      const top = await revealTop(c);
      if (top && top.card.type === 'character' && space(c)) { await c.g.emit('jutsu', { id: 'N-022', player: c.pi, src: c.self }); await c.g.summon(c.pi, top, 'deck'); }
    },
  };

  // ---------- [When Attacking] ----------
  NS.WHEN_ATTACKING = {
    'N-019': async c => {
      const top = await revealTop(c);
      if (top && top.card.type !== 'ex' && (top.card.name === 'Sasuke Uchiha' || hasTrait(top.card, 'The Taka')) && space(c)) await c.g.summon(c.pi, top, 'deck');
    },
  };

  // ---------- Leader [Activate: Main] ----------
  NS.LEADER = {
    'N-001': {
      label: '+3 Power (flip 1 Chakra)',
      usable: (g, pi) => g.faceUpChakra(pi) >= 1 && allChars(g).length > 0,
      sensible: (g, pi) => g.p(pi).chars.some(u => boostMatters(g, pi, u)),
      run: async c => {
        const g = c.g;
        const ai = u => help(g, c.pi)(u) + (u.owner === c.pi && g.pow(u) < 10 && g.pow(u) + 3 >= 10 ? 6 : 0) + (u.owner === c.pi && g.canAttack(u) ? 3 : 0);
        const t = await pickUnit(c, allChars(g), 'Naruto: choose 1 Character to get +3 power this turn', { must: true, cancel: true, ai, sensible: u => boostMatters(g, c.pi, u) });
        if (!t) return false; // cancelled: nothing paid
        await c.g.payChakra(c.pi, 1, c.g.p(c.pi).leader.uid);
        await c.g.emit('jutsu', { id: 'N-001', player: c.pi, src: c.g.p(c.pi).leader, targets: [t] });
        t.buffs.push({ pow: 3, until: 'turn' });
        c.g.say(`${t.card.name} gets +3 power!`, 'power');
        await c.g.emit('buff', { unit: t, text: '+3 POW' });
      },
    },
    // retail Leaders (ST-01 / ST-02 / ST-03): each ability costs 1 Chakra and can be used once per turn
    'ST01-001': {
      label: '+3 Power (flip 1 Chakra, once per turn)',
      usable: (g, pi) => !g.p(pi).once['ST01-001'] && g.faceUpChakra(pi) >= 1 && allChars(g).length > 0,
      sensible: (g, pi) => g.p(pi).chars.some(u => boostMatters(g, pi, u)),
      run: async c => { const r = await NS.LEADER['N-001'].run(c); if (r !== false) c.g.p(c.pi).once['ST01-001'] = true; return r; },
    },
    'ST02-001': {
      label: 'Draw 1, then exile 1 from hand (flip 1 Chakra, once per turn)',
      usable: (g, pi) => !g.p(pi).once['ST02-001'] && g.faceUpChakra(pi) >= 1 && g.p(pi).deck.length > 0,
      run: async c => {
        const g = c.g, P = g.p(c.pi);
        P.once['ST02-001'] = true;
        await g.payChakra(c.pi, 1, P.leader.uid);
        await g.emit('jutsu', { id: 'N-012', player: c.pi, src: P.leader });
        await g.draw(c.pi, 1);
        const k = await g.choose({ player: c.pi, kind: 'card', options: P.hand.slice(), prompt: 'Exile 1 card from your hand', optional: false, zone: 'hand', ai: x => -NS.AI.cardValue(g, c.pi, x) });
        if (k) { P.hand.splice(P.hand.indexOf(k), 1); P.exclusion.push(k); g.say(`${P.name} exiles ${k.card.name} from their hand.`, 'sys'); await g.emit('exile', { player: c.pi, card: k }); }
      },
    },
    'ST03-001': {
      label: 'Stand the Summon card up (flip 1 Chakra, once per turn)',
      usable: (g, pi) => { const P = g.p(pi); return !P.once['ST03-001'] && g.faceUpChakra(pi) >= 1 && P.summonRested && P.chars.length <= 1; },
      run: async c => {
        const g = c.g, P = g.p(c.pi);
        P.once['ST03-001'] = true;
        await g.payChakra(c.pi, 1, P.leader.uid);
        if (P.chars.length <= 1) { P.summonRested = false; g.say(`${P.name}'s Summon card is active again.`, 'sys'); }
        await g.emit('refresh', { player: c.pi });
      },
    },
    'N-012': {
      label: 'Draw 1, then put 1 on top (once per turn)',
      usable: (g, pi) => !g.p(pi).once['N-012'] && g.p(pi).deck.length > 0,
      run: async c => {
        const P = c.g.p(c.pi);
        P.once['N-012'] = true;
        await c.g.emit('jutsu', { id: 'N-012', player: c.pi, src: P.leader });
        await c.g.draw(c.pi, 1);
        const k = await c.g.choose({ player: c.pi, kind: 'card', options: P.hand.slice(), prompt: 'Place 1 card from your hand on top of your deck', optional: false, zone: 'hand', ai: x => -NS.AI.cardValue(c.g, c.pi, x) });
        if (k) { P.hand.splice(P.hand.indexOf(k), 1); P.deck.unshift(k); P.known = P.known.map((n, i) => i === c.pi ? n + 1 : 0); await c.g.emit('toDeck', { player: c.pi }); }
      },
    },
  };

  // ---------- Character [Activate: Main] ----------
  NS.ABILITY = {
    'N-011': {
      label: 'Ino-Shika-Cho formation',
      usable: (g, pi, u) => !g.p(pi).once['N-011:' + u.uid] && g.hasName(pi, 'Shikamaru Nara') && g.hasName(pi, 'Choji Akimichi'),
      run: async c => {
        c.g.p(c.pi).once['N-011:' + c.self.uid] = true;
        const team = c.g.p(c.pi).chars.filter(u => TEAM10.includes(u.card.name));
        await c.g.emit('jutsu', { id: 'N-011', player: c.pi, src: c.self, targets: team });
        for (const u of team) {
          u.buffs.push({ pow: 5, dmg: 1, rush: true, until: 'turn' });
          await c.g.emit('buff', { unit: u, text: '+5 POW +1 DMG RUSH' });
        }
        c.g.say('Ino-Shika-Cho! Team 10 gains [Rush] and +5 power/+1 damage.', 'power');
      },
    },
  };

  // ---------- [Support] effects ----------
  const koRested = {
    usable: (g, pi, s, w) => !!w.attack && allChars(g).some(u => u.rested),
    resolve: async c => {
      const g = c.g; const done = [];
      for (let i = 0; i < 2; i++) {
        const t = await pickUnit(c, allChars(g).filter(u => u.rested && !done.includes(u)), `Choose up to 2 rested Characters to K.O. (${i + 1}/2)`);
        if (!t) break;
        done.push(t);
      }
      if (done.length) await g.emit('jutsu', { id: c.sup.card.id, player: c.pi, sup: c.sup, targets: done }); // UI: the technique is aimed at the chosen cards
      for (const t of done) await g.ko(t, c.pi);
    },
  };
  const koAll = {
    usable: (g, pi, s, w) => w.kind === 'main' && allChars(g).length > 0,
    resolve: async c => {
      const all = allChars(c.g).slice();
      if (all.length) await c.g.emit('jutsu', { id: c.sup.card.id, player: c.pi, sup: c.sup, targets: all });
      for (const u of all) await c.g.ko(u, c.pi);
    },
  };
  const negate = extra => ({
    usable: (g, pi, s, w) => w.kind === 'support' && w.link && w.link.pi !== pi,
    resolve: async c => { if (c.win && c.win.link) { c.win.link.negated = true; await c.g.emit('jutsu', { id: c.sup.card.id, player: c.pi, sup: c.sup, link: c.win.link }); } await extra(c); },
  });

  NS.SUPPORTS = {
    'N-004': koAll,
    'N-015': koAll,
    'N-006': koRested,
    'N-017': koRested,
    'N-008': {
      usable: (g, pi, s, w) => !!w.attack,
      resolve: async c => {
        if (c.g.p(c.pi).chars.length < c.g.house.charLimit) await c.g.summon(c.pi, c.sup, 'support');
        const atk = c.win && c.win.attack;
        if (atk && c.g.immune(atk.attacker, c.pi)) { // shielded by Suigetsu: the attack goes on
          c.g.say(`${atk.attacker.card.name} is unaffected by the opponent's Support: the attack goes on!`, 'sys');
          await c.g.emit('immune', { unit: atk.attacker });
        } else if (atk) atk.interrupted = true;
      },
    },
    'N-010': {
      usable: (g, pi, s, w) => !!w.attack,
      resolve: async c => {
        const u = c.g.p(c.pi).chars.length < c.g.house.charLimit ? await c.g.summon(c.pi, c.sup, 'support') : null;
        await c.g.emit('jutsu', { id: 'N-010', player: c.pi, src: u, sup: c.sup, targets: [c.g.p(c.pi).leader] });
        await c.g.changeLife(c.pi, 2);
      },
    },
    'N-020': {
      usable: (g, pi, s, w) => !!w.attack && allChars(g).length > 0,
      resolve: async c => { const t = await pickUnit(c, allChars(c.g), 'Cha! Return 1 Character to its owner\'s hand', { must: true }); if (t) { await c.g.emit('jutsu', { id: 'N-020', player: c.pi, sup: c.sup, targets: [t] }); await c.g.bounce(t, c.pi); } },
    },
    'N-018': {
      usable: (g, pi, s, w) => !!w.attack && allChars(g).some(u => u.card.type !== 'ex'),
      resolve: async c => { const t = await pickUnit(c, allChars(c.g).filter(u => u.card.type !== 'ex'), 'Air Palm: choose 1 non-EX Character to K.O.', { must: true }); if (t) { await c.g.emit('jutsu', { id: 'N-018', player: c.pi, sup: c.sup, targets: [t] }); await c.g.ko(t, c.pi); } },
    },
    'N-002': {
      usable: (g, pi) => allChars(g).length > 0 && g.p(pi).chars.length < g.house.charLimit,
      resolve: async c => {
        const t = await pickUnit(c, allChars(c.g), 'Expansion Jutsu: choose 1 Character to double its power', { must: true, ai: help(c.g, c.pi) });
        const u = await c.g.summon(c.pi, c.sup, 'support');
        if (t) {
          await c.g.emit('jutsu', { id: 'N-002', player: c.pi, src: u, sup: c.sup, targets: [t] });
          if (c.g.immune(t, c.pi)) { c.g.say(`${t.card.name} is unaffected by the opponent's Support!`, 'sys'); await c.g.emit('immune', { unit: t }); }
          else { t.buffs.push({ double: true, until: 'turn' }); await c.g.emit('buff', { unit: t, text: 'POW ×2' }); }
        }
      },
    },
    'N-021': {
      usable: (g, pi) => g.p(pi).chars.length < g.house.charLimit,
      resolve: async c => {
        const opts = allChars(c.g);
        const t = opts.length ? await pickUnit(c, opts, "Water Transformation: choose 1 Character to shield from your opponent's Supports this turn", { must: true, ai: help(c.g, c.pi) }) : null;
        const u = await c.g.summon(c.pi, c.sup, 'support');
        const target = t || u;
        if (target) {
          await c.g.emit('jutsu', { id: 'N-021', player: c.pi, src: u, sup: c.sup, targets: [target] });
          target.flags.immuneSupportTurn = c.g.turn; target.flags.immuneFrom = c.opp;
          await c.g.emit('buff', { unit: target, text: 'SHIELDED' });
        }
      },
    },
    'N-009': negate(async c => c.g.changeLife(c.pi, -2)),
    'N-016': negate(async c => {
      const g = c.g;
      c.g.p(c.pi).chakraLockUntil = g.active === c.pi ? g.turn + 2 : g.turn + 1;
      g.say(`${g.p(c.pi).name} cannot flip Chakra face-up until the end of their next turn.`, 'sys');
    }),
  };
})();
