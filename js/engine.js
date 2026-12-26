/* ============================================================
   ENGINE — NARUTO CARD GAME (Bandai) pre-release rules
   Confirmed: 15 Life leaders, 5 Chakra flipped face-down to pay,
   [Recovery] rests the Leader to flip all Chakra face-up, Summon card
   rested to summon, face-down Support Area (max 5) activated with
   Chakra, EX Characters via [Summon Requirements], 4 phases
   (Refresh/Draw/Main/End), no attacking the turn a Character is played.
   Everything else comes from the House Rules (NS.HOUSE_DEFAULTS).
   Controllers: { takeMain(g, pi, actions), choose(g, req), respond(g, pi, window) }
   ============================================================ */
(function () {
  const NS = window.NTCG = window.NTCG || {};
  let UID = 1;
  // seeded PRNG with readable/writable state, so games can be replayed exactly
  function mulberry32(seed) {
    let s = seed >>> 0;
    const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.get = () => s; f.set = v => { s = v >>> 0; };
    return f;
  }
  const shuffle = (a, rng) => { rng = rng || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const isAbort = e => e && e.message === 'aborted';
  const sameAct = (x, a) => x.kind === a.kind && x.card === a.card && x.sup === a.sup && x.unit === a.unit && x.attacker === a.attacker && x.target === a.target;
  // plain-data (de)serialisation of cards and units; card definitions travel as ids
  const instS = c => ({ iid: c.iid, id: c.card.id, owner: c.owner, setTurn: c.setTurn, pub: c.pub });
  const instL = o => { const c = { iid: o.iid, card: NS.Cards.byId[o.id], owner: o.owner }; if (o.setTurn != null) c.setTurn = o.setTurn; if (o.pub) c.pub = true; return c; };
  const unitS = u => { const o = Object.assign({}, u, { card: u.card.id, buffs: (u.buffs || []).map(b => Object.assign({}, b)), flags: Object.assign({}, u.flags) }); return o; };
  const unitL = o => Object.assign({}, o, { card: NS.Cards.byId[o.card], buffs: o.buffs.map(b => Object.assign({}, b)), flags: Object.assign({}, o.flags) });

  class Game {
    constructor(o) {
      this.opts = o;
      this.house = Object.assign({}, NS.HOUSE_DEFAULTS, o.house || {});
      this.ui = o.ui || null;
      this.seed = o.seed != null ? o.seed : (Math.random() * 4294967296) >>> 0;
      this.rng = mulberry32(this.seed);
      this.log = []; this.replay = o.replay || null; this.rp = 0;
      this.snap = null; this.snapLog = 0;
      this.players = [0, 1].map(i => ({
        idx: i, name: o.names[i], controller: o.controllers[i],
        leader: { uid: 'L' + i, card: o.leaders[i], life: o.leaders[i].life || 15, rested: false, isLeader: true, owner: i, buffs: [], flags: {} },
        summonRested: false,
        chakra: [true, true, true, true, true],
        chakraLockUntil: -1,
        deck: (o.noShuffle ? x => x : x => shuffle(x, this.rng))((o.decks[i] || []).map(c => ({ iid: 'c' + (UID++), card: c, owner: i }))),
        hand: [], trash: [], exclusion: [],
        chars: [], supports: [],
        setThisTurn: 0, once: {}, turns: 0,
        known: [0, 0], // how many cards from the top of this deck each player has seen
      }));
      this.turn = 0;
      this.active = 0;
      this.first = 0;
      this.phase = 'setup';
      this.over = false;
      this.winner = null;
      this.aborted = false;
      this.chain = []; this.chainOpen = false;
    }
    p(i) { return this.players[i]; }
    abort() { this.aborted = true; }

    async emit(type, d) {
      if (this.aborted) throw new Error('aborted');
      if (this.ui && this.ui.onEvent) await this.ui.onEvent(type, d || {}, this);
    }
    say(msg, cls) { if (this.ui && this.ui.onLog) this.ui.onLog(msg, cls); }
    async choose(req) {
      if (this.aborted) throw new Error('aborted');
      if (!req.options || !req.options.length) return null;
      return this.decide(req.options, () => this.p(req.player).controller.choose(this, req), r => req.options.indexOf(r), null, { kind: 'choose', pi: req.player, x: req });
    }
    // every controller decision goes through here: logged as an option index, or replayed from a log.
    // ctx = { kind, pi, x }: what the controller would be asked (main / respond / choose), for the replay viewer
    async decide(options, ask, toIdx, fromIdx, ctx) {
      if (this.aborted) throw new Error('aborted');
      if (this.replay && this.rp < this.replay.length) {
        if (this.onStep) await this.onStep(ctx); // replay viewer: step-by-step playback
        const k = this.replay[this.rp++];
        this.log.push(k);
        return fromIdx ? fromIdx(k) : (k < 0 ? null : options[k]);
      }
      const r = await ask();
      const k = r == null ? -1 : toIdx(r);
      this.log.push(k);
      if (this.onDecision) this.onDecision(k); // online play forwards local decisions from here
      return r;
    }

    // ---------------- snapshots (taken at every turn start) ----------------
    snapshot() { return this.state(); } // turn starts only: the replay viewer and its test count these
    state() {
      return {
        turn: this.turn, active: this.active, first: this.first, rng: this.rng.get(),
        players: this.players.map(P => ({
          leader: unitS(P.leader), summonRested: P.summonRested, chakra: P.chakra.slice(), chakraLockUntil: P.chakraLockUntil,
          deck: P.deck.map(instS), hand: P.hand.map(instS), trash: P.trash.map(instS), exclusion: P.exclusion.map(instS),
          chars: P.chars.map(unitS), supports: P.supports.map(instS),
          setThisTurn: P.setThisTurn, once: Object.assign({}, P.once), turns: P.turns, known: P.known.slice(),
        })),
      };
    }
    load(s) {
      this.turn = s.turn; this.active = s.active; this.first = s.first; this.rng.set(s.rng);
      this.over = false; this.winner = null; this.chain = []; this.chainOpen = false; this.phase = 'refresh';
      s.players.forEach((q, i) => Object.assign(this.players[i], {
        leader: unitL(q.leader), summonRested: q.summonRested, chakra: q.chakra.slice(), chakraLockUntil: q.chakraLockUntil,
        deck: q.deck.map(instL), hand: q.hand.map(instL), trash: q.trash.map(instL), exclusion: q.exclusion.map(instL),
        chars: q.chars.map(unitL), supports: q.supports.map(instL),
        setThisTurn: q.setThisTurn, once: Object.assign({}, q.once), turns: q.turns, known: (q.known || [0, 0]).slice(),
      }));
    }
    // everything a search worker needs to rebuild the current decision point
    spec() {
      return { snap: this.snap, log: this.log.slice(this.snapLog), house: this.house, leaders: this.players.map(P => P.leader.card.id) };
    }
    // continue a game from a turn-start snapshot, replaying the decisions made since
    async resume(snap, replay) {
      try {
        this.load(snap);
        this.replay = replay || []; this.rp = 0;
        if (snap.opening) await this.mulligan();
        await this.loop();
      } catch (e) { if (isAbort(e)) return; throw e; }
    }

    // ---------------- stats ----------------
    pow(u) {
      if (!u) return 0;
      let p = u.card.pow || 0;
      (u.buffs || []).forEach(b => { if (b.pow) p += b.pow; });
      if ((u.buffs || []).some(b => b.double)) p *= 2;
      return Math.max(0, p);
    }
    dmg(u) {
      let d = u.card.dmg || 0;
      (u.buffs || []).forEach(b => { if (b.dmg) d += b.dmg; });
      return Math.max(0, d);
    }
    hasRush(u) {
      if ((u.buffs || []).some(b => b.rush)) return true;
      if (u.isLeader || u.negated) return false;
      if ((u.card.text || []).some(x => x.startsWith('[Rush]'))) return true;
      if (u.card.id === 'N-007' && this.active === u.owner && this.pow(u) >= 10) return true;
      return false;
    }
    canAttack(u, rush) { // rush: as if u had [Rush]
      if (this.active !== u.owner || this.phase !== 'main' || this.over) return false;
      if (u.rested) return false;
      if (u.flags.cantAttackTurn === this.turn) return false;
      if (this.p(u.owner).turns <= 1 && !this.house.firstRoundAttacks) return false;
      if (u.isLeader) return !!this.house.leaderCanAttack;
      if (u.summonedTurn === this.turn && !rush && !this.hasRush(u)) return false;
      return true;
    }
    targetsFor(pi) {
      const O = this.p(1 - pi);
      return [O.leader].concat(O.chars.filter(c => !this.house.attackRestedOnly || c.rested));
    }
    faceUpChakra(pi) { return this.p(pi).chakra.filter(Boolean).length; }
    async payChakra(pi, n, to) { // `to`: key of the card being paid for (UI only)
      const P = this.p(pi);
      let paid = 0;
      for (let i = 4; i >= 0 && paid < n; i--) if (P.chakra[i]) { P.chakra[i] = false; paid++; }
      if (paid) await this.emit('chakra', { player: pi, amount: -paid, to });
      return paid === n;
    }
    hpLeft(u) { return u.isLeader ? u.life : Math.max(0, (u.card.hp || 0) - (u.damage || 0)); }
    unitName(u) { return u.isLeader ? `${u.card.name} (Leader)` : u.card.name; }
    hasName(pi, name) { return this.p(pi).chars.some(u => u.card.name === name); }

    // ---------------- legal main actions ----------------
    mainActions(pi) {
      const P = this.p(pi), H = this.house, out = [];
      const space = P.chars.length < H.charLimit;
      for (const c of P.hand) {
        if (c.card.type === 'character' && !P.summonRested && space) out.push({ kind: 'summon', card: c });
        if (c.card.type === 'ex' && (!H.exUsesSummonCard || !P.summonRested) && this.exTributeSets(pi, c.card).length) out.push({ kind: 'ex', card: c });
        if (c.card.support && P.supports.length < 5 && (!H.setLimitPerTurn || P.setThisTurn < H.setLimitPerTurn)) out.push({ kind: 'set', card: c });
      }
      for (const s of P.supports) {
        const sp = s.card.support;
        if ((sp.timing === 'main' || sp.timing === 'quick') && this.faceUpChakra(pi) >= sp.cost && this.supportUsable(pi, s, { kind: 'main' })) out.push({ kind: 'support', sup: s });
      }
      if (H.handSupports) for (const c of P.hand) {
        const sp = c.card.support;
        if (sp && (sp.timing === 'main' || sp.timing === 'quick') && this.faceUpChakra(pi) >= sp.cost && this.supportUsable(pi, c, { kind: 'main' })) out.push({ kind: 'support', sup: c, card: c, fromHand: true });
      }
      const L = P.leader;
      if (NS.LEADER[L.card.id] && NS.LEADER[L.card.id].usable(this, pi)) out.push({ kind: 'leaderAbility' });
      if (!L.rested && P.turns >= 2 && this.turn > P.chakraLockUntil && this.faceUpChakra(pi) < 5) out.push({ kind: 'recovery' });
      for (const u of P.chars) if (NS.ABILITY[u.card.id] && !u.negated && NS.ABILITY[u.card.id].usable(this, pi, u)) out.push({ kind: 'charAbility', unit: u });
      for (const a of [L].concat(P.chars)) if (this.canAttack(a)) for (const t of this.targetsFor(pi)) out.push({ kind: 'attack', attacker: a, target: t });
      out.push({ kind: 'end' });
      return out;
    }
    supportUsable(pi, s, win) {
      const def = NS.SUPPORTS[s.card.id];
      if (def && def.usable) return def.usable(this, pi, s, win || {});
      return true;
    }
    // EX summon requirements -> list of valid tribute arrays
    exTributeSets(pi, card) {
      const reqs = NS.EX_REQ[card.id] || [];
      const chars = this.p(pi).chars;
      const out = [];
      const rec = (i, used) => {
        if (out.length > 40) return;
        if (i === reqs.length) { out.push(used.slice()); return; }
        for (const u of chars) if (!used.includes(u) && reqs[i](this, u)) { used.push(u); rec(i + 1, used); used.pop(); }
      };
      if (reqs.length) rec(0, []);
      return out;
    }

    // ---------------- flow ----------------
    async start() {
      try {
        const H = this.house;
        this.first = this.opts.first != null ? this.opts.first : (this.rng() < 0.5 ? 0 : 1);
        this.say(`${this.p(this.first).name} goes first.`, 'sys');
        await this.emit('coin', { player: this.first });
        for (const i of [0, 1]) await this.draw(i, H.handSize, true);
        await this.emit('dealt');
        if (!this.noSnap) { this.snap = Object.assign(this.state(), { opening: true }); this.snapLog = this.log.length; } // so bots can search the mulligan
        await this.mulligan();
        await this.loop();
      } catch (e) {
        if (isAbort(e)) return;
        console.error(e); throw e;
      }
    }
    async mulligan() {
      if (this.house.mulligan) for (const i of [1 - this.first]) {
        const r = await this.choose({ player: i, kind: 'mulligan', options: ['keep', 'mulligan'], prompt: 'Keep this hand or mulligan?', ai: o => o === 'keep' ? NS.AI.handScore(this, i) : 5 });
        if (r === 'mulligan') {
          const P = this.p(i);
          P.deck.push(...P.hand); P.hand = []; shuffle(P.deck, this.rng); P.known = [0, 0];
          this.say(`${P.name} redraws their hand.`, 'sys');
          await this.draw(i, this.house.handSize, true);
          await this.emit('mulligan', { player: i });
        }
      }
      this.active = this.first;
    }
    async loop() {
      while (!this.over && this.turn < 200) {
        if (!this.noSnap) { this.snap = this.snapshot(); this.snapLog = this.log.length; }
        this.turn++;
        await this.playTurn(this.active);
        if (this.over) break;
        this.active = 1 - this.active;
      }
      this.phase = 'over';
      await this.emit('gameOver', { winner: this.winner });
    }

    async playTurn(pi) {
      const P = this.p(pi);
      P.once = {}; P.setThisTurn = 0; P.turns++;
      this.phase = 'refresh';
      await this.emit('turn', { player: pi, turn: this.turn });
      P.leader.rested = false; P.summonRested = false;
      P.chars.forEach(u => { u.rested = false; });
      await this.emit('refresh', { player: pi });
      this.phase = 'draw';
      const n = (this.turn === 1) ? (this.house.firstPlayerDraws ? this.house.firstTurnDraw : 0) : this.house.drawPerTurn;
      if (n > 0) {
        await this.draw(pi, n);
        if (this.over) return;
      }
      this.phase = 'main';
      await this.emit('phase', { phase: 'main', player: pi });
      let guard = 0;
      while (!this.over && guard++ < 150) {
        const acts = this.mainActions(pi);
        const endIdx = acts.length - 1;
        const a = await this.decide(acts, () => P.controller.takeMain(this, pi, acts),
          r => { if (r.kind === 'end') return endIdx; const k = acts.findIndex(x => sameAct(x, r)); return k < 0 ? -2 : k; },
          k => k === -1 ? null : k === -2 || !acts[k] ? { kind: 'illegal' } : acts[k], { kind: 'main', pi, x: acts });
        if (a && a.kind === 'illegal') { this.say('That action is no longer legal.', 'sys'); continue; }
        if (!a || a.kind === 'end') break;
        await this.doAction(pi, a);
      }
      if (this.over) return;
      this.phase = 'end';
      for (const pl of this.players) for (const u of [pl.leader].concat(pl.chars)) { u.buffs = (u.buffs || []).filter(b => b.until !== 'turn'); u.damage = 0; }
      await this.emit('phase', { phase: 'end', player: pi });
    }

    async draw(pi, n, silent) {
      const P = this.p(pi);
      let k = 0;
      for (; k < n; k++) {
        if (!P.deck.length) {
          if (this.house.deckOutLoses && !silent) { this.say(`${P.name} cannot draw — deck out!`, 'ko'); await this.lose(pi); }
          break;
        }
        const c = P.deck.shift();
        c.pub = P.known[1 - pi] > 0; // the opponent saw this card on top, so it stays known in hand
        P.known = P.known.map(n => Math.max(0, n - 1));
        P.hand.push(c);
        await this.emit('draw', { player: pi, card: c, silent });
      }
      if (!silent) await this.checkLife();
      if (!silent && k) this.say(`${P.name} draws ${k}.`, 'draw');
      return k;
    }
    async lose(pi) { if (this.over) return; this.over = true; this.winner = 1 - pi; }

    // ---------------- actions ----------------
    async doAction(pi, a) {
      const P = this.p(pi);
      const legal = this.mainActions(pi).find(x => x.kind === a.kind && x.card === a.card && x.sup === a.sup && x.unit === a.unit && x.attacker === a.attacker && x.target === a.target);
      if (!legal) { this.say('That action is no longer legal.', 'sys'); return; }
      switch (a.kind) {
        case 'summon':
          P.summonRested = true;
          await this.emit('summonCard', { player: pi });
          await this.summon(pi, a.card, 'hand');
          await this.responseWindow(1 - pi, { kind: 'summon' });
          break;
        case 'ex': {
          const reqs = NS.EX_REQ[a.card.card.id];
          const chosen = [];
          for (let i = 0; i < reqs.length; i++) {
            const sets = this.exTributeSets(pi, a.card.card).filter(s => chosen.every((c, j) => s[j] === c));
            const uniq = [...new Set(sets.map(s => s[i]))];
            const u = uniq.length === 1 ? uniq[0] : await this.choose({ player: pi, kind: 'unit', options: uniq, prompt: `Summon Requirements for ${a.card.card.name}: choose Character ${i + 1}/${reqs.length} to place in your trash`, must: true, cancel: true, ai: x => -NS.AI.unitValue(this, x) });
            if (!u) { this.say(`${P.name} cancels the EX summon.`, 'sys'); return; } // nothing has been placed in the trash yet
            chosen.push(u);
          }
          if (this.house.exUsesSummonCard) { P.summonRested = true; await this.emit('summonCard', { player: pi }); }
          this.say(`${P.name} fulfils the Summon Requirements of ${a.card.card.name}!`, 'ex');
          for (const u of chosen) await this.toTrash(u, 'tribute');
          await this.summon(pi, a.card, 'hand', { ex: true });
          await this.responseWindow(1 - pi, { kind: 'summon' });
          break;
        }
        case 'set':
          P.hand.splice(P.hand.indexOf(a.card), 1);
          a.card.setTurn = this.turn;
          P.supports.push(a.card);
          P.setThisTurn++;
          this.say(`${P.name} sets a card face-down in the Support Area.`, 'set');
          await this.emit('set', { player: pi, sup: a.card });
          break;
        case 'support': await this.activateSupport(pi, a.sup, { kind: 'main' }); break;
        case 'leaderAbility': {
          let used = true; // false: the player cancelled it before paying anything, so there is nothing to respond to
          await this.safe(async () => { used = (await NS.LEADER[P.leader.card.id].run(this.ctx(pi, P.leader))) !== false; });
          if (used) await this.responseWindow(1 - pi, { kind: 'effect' });
          else this.say(`${P.name} cancels.`, 'sys');
          break;
        }
        case 'recovery':
          P.leader.rested = true;
          P.chakra = [true, true, true, true, true];
          this.say(`${P.name} uses [Recovery] — all Chakra flipped face-up!`, 'chakra');
          await this.emit('recovery', { player: pi });
          break;
        case 'charAbility': await this.safe(() => NS.ABILITY[a.unit.card.id].run(this.ctx(pi, a.unit))); await this.responseWindow(1 - pi, { kind: 'effect' }); break;
        case 'attack': await this.attack(pi, a.attacker, a.target); break;
      }
      await this.checkLife();
    }
    ctx(pi, self, extra) { return Object.assign({ g: this, pi, opp: 1 - pi, self }, extra || {}); }
    async safe(fn) { try { await fn(); } catch (e) { if (isAbort(e)) throw e; console.error(e); } }

    // put a card into the Character Area
    async summon(pi, ci, from, o) {
      o = o || {};
      const P = this.p(pi);
      if (P.chars.length >= this.house.charLimit) { this.say('The Character Area is full.', 'sys'); return null; }
      const inDeck = P.deck.indexOf(ci);
      if (inDeck >= 0) P.known = P.known.map(n => inDeck < n ? n - 1 : n);
      [P.hand, P.deck, P.trash, P.supports].forEach(z => { const i = z.indexOf(ci); if (i >= 0) z.splice(i, 1); });
      const u = { uid: 'U' + (UID++), card: ci.card, iid: ci.iid, owner: pi, rested: false, summonedTurn: this.turn, buffs: [], flags: {}, negated: !!o.negated };
      P.chars.push(u);
      const where = { support: ' from the Support Area', trash: ' from the trash', deck: ' from the deck' }[from] || '';
      this.say(`${P.name} summons ${u.card.name}${where}${o.negated ? ' (effects negated)' : ''}!`, o.ex ? 'ex' : 'summon');
      await this.emit('summon', { player: pi, unit: u, from, ex: !!o.ex, sup: from === 'support' ? ci : null });
      if (!u.negated && NS.ON_SUMMON[u.card.id]) await this.safe(() => NS.ON_SUMMON[u.card.id](this.ctx(pi, u)));
      return u;
    }
    async toTrash(u, how) {
      const P = this.p(u.owner);
      if (!P.chars.includes(u)) return false;
      // the card is in the trash before the UI is told, so it can show it there straight away
      P.chars.splice(P.chars.indexOf(u), 1);
      P.trash.push({ iid: u.iid, card: u.card, owner: u.owner });
      await this.emit(how === 'tribute' ? 'tribute' : 'ko', { unit: u });
      return true;
    }
    // Suigetsu's shield: unaffected this turn by Support effects of player `immuneFrom` (the opponent of whoever shielded it)
    immune(u, viaSupportOf) { return viaSupportOf != null && u.flags.immuneSupportTurn === this.turn && viaSupportOf === (u.flags.immuneFrom != null ? u.flags.immuneFrom : 1 - u.owner); }
    async ko(u, viaSupportOf) {
      if (!u || !this.p(u.owner).chars.includes(u)) return false;
      if (this.immune(u, viaSupportOf)) { this.say(`${u.card.name} is unaffected by the opponent's Support!`, 'sys'); await this.emit('immune', { unit: u }); return false; }
      this.say(`${u.card.name} is K.O.'d!`, 'ko');
      return this.toTrash(u, 'ko');
    }
    async bounce(u, viaSupportOf) {
      const P = this.p(u.owner);
      if (!P.chars.includes(u)) return false;
      if (this.immune(u, viaSupportOf)) { await this.emit('immune', { unit: u }); return false; }
      await this.emit('bounce', { unit: u });
      P.chars.splice(P.chars.indexOf(u), 1);
      P.hand.push({ iid: u.iid, card: u.card, owner: u.owner, pub: true });
      this.say(`${u.card.name} returns to its owner's hand.`, 'move');
      return true;
    }
    async changeLife(pi, n, source) {
      const L = this.p(pi).leader;
      L.life = Math.max(0, L.life + n);
      this.say(`${this.p(pi).name} ${n < 0 ? 'loses' : 'gains'} ${Math.abs(n)} Life (${L.life} left).`, n < 0 ? 'dmg' : 'heal');
      await this.emit('life', { player: pi, amount: n, source });
    }
    async checkLife() {
      if (this.house.deckOutLoses) for (const i of [0, 1]) if (!this.over && this.p(i).deck.length === 0 && this.turn > 0) { this.say(`${this.p(i).name}'s deck is empty!`, 'ko'); await this.lose(i); }
      for (const i of [0, 1]) if (this.p(i).leader.life <= 0 && !this.over) { this.say(`${this.p(i).name}'s Leader has fallen!`, 'win'); await this.lose(i); }
    }

    // ---------------- supports & chain ----------------
    // Cut-ins chain: the opponent of whoever activated the newest Support may answer it with one Support, the other
    // player may answer that, and so on. Once the player to answer passes, the whole chain resolves from last to first,
    // and nobody can cut in again until it has finished.
    async activateSupport(pi, s, win) {
      const P = this.p(pi), sp = s.card.support;
      const fromHand = P.hand.includes(s);
      if (!P.supports.includes(s) && !(fromHand && this.active === pi)) return;
      if (this.chain.some(l => l.sup === s)) return;
      await this.payChakra(pi, sp.cost, s.iid);
      const link = { pi, sup: s, negated: false, win };
      this.chain.push(link);
      this.say(`${P.name} ${fromHand ? 'activates from hand' : 'flips'} ${s.card.name}: ${sp.name}!`, 'support');
      await this.emit('supportFlip', { player: pi, sup: s, attack: win && win.attack, fromHand });
      if (this.chainOpen) return; // an answer to a chain that is still being built: it resolves with that chain
      const base = this.chain.length - 1;
      this.chainOpen = true;
      try {
        for (let top = link; !this.over; top = this.chain[this.chain.length - 1]) {
          const n = this.chain.length;
          await this.cutIn(1 - top.pi, { kind: 'support', link: top, attack: win && win.attack });
          if (this.chain.length === n) break;
        }
      } finally { this.chainOpen = false; }
      while (this.chain.length > base) await this.resolveLink(this.chain.pop());
    }
    async resolveLink(link) {
      const { pi, sup: s } = link, P = this.p(pi), sp = s.card.support;
      const toTrash = () => { for (const z of [P.supports, P.hand]) { const i = z.indexOf(s); if (i >= 0) { z.splice(i, 1); P.trash.push(s); } } };
      if (this.over) return toTrash();
      if (link.negated) {
        this.say(`${sp.name} is negated!`, 'ko');
        toTrash();
        await this.emit('supportEnd', { player: pi, sup: s, negated: true });
        return;
      }
      const def = NS.SUPPORTS[s.card.id];
      if (def && def.resolve) await this.safe(() => def.resolve(this.ctx(pi, null, { sup: s, link, win: link.win })));
      toTrash();
      await this.emit('supportEnd', { player: pi, sup: s });
      await this.checkLife();
    }
    // the Supports `pi` may cut in with. [During Your Opponent's Attack] ones work at any point of that attack,
    // including in answer to a Support the attacker played
    cutIns(pi, win) {
      const P = this.p(pi);
      const pool = P.supports.concat(this.house.handSupports && this.active === pi ? P.hand.filter(c => c.card.support) : []);
      return pool.filter(s => {
        if (this.chain.some(l => l.sup === s)) return false; // already activated and waiting to resolve
        const t = s.card.support.timing;
        if (this.faceUpChakra(pi) < s.card.support.cost) return false;
        const okT = t === 'quick' || (t === 'supportActivated' && win.kind === 'support') || (t === 'oppAttack' && !!win.attack && this.active !== pi);
        return okT && this.supportUsable(pi, s, win);
      });
    }
    // one chance to cut in: activates at most one Support
    async cutIn(pi, win) {
      const opts = this.cutIns(pi, win);
      if (!opts.length) return null;
      const P = this.p(pi);
      const ask = Object.assign({ options: opts }, win);
      const pick = await this.decide(opts, () => P.controller.respond(this, pi, ask), r => opts.indexOf(r), null, { kind: 'respond', pi, x: ask });
      if (pick) await this.activateSupport(pi, pick, win);
      return pick;
    }
    // a player may start chains during a window, one after another
    async responseWindow(pi, win) {
      for (let guard = 0; guard < 6 && !this.over; guard++) {
        if (win.kind === 'attack' && !this.attackLive(win.attack)) return; // nothing left to answer
        if (!await this.cutIn(pi, win)) return;
      }
    }
    // An attack can still be answered while it is going ahead: not interrupted, its attacker still on the field and its
    // target still there. Once one of them is gone it fizzles, so no more response windows open for it.
    attackLive(atk) {
      return !atk.interrupted && (atk.attacker.isLeader || this.p(atk.pi).chars.includes(atk.attacker)) && (atk.target.isLeader || this.p(atk.target.owner).chars.includes(atk.target));
    }

    // ---------------- battle ----------------
    async attack(pi, attacker, target) {
      const P = this.p(pi);
      attacker.rested = true;
      const atk = { attacker, target, pi, interrupted: false };
      this.say(`${P.name}: ${this.unitName(attacker)} attacks ${this.unitName(target)}!`, 'attack');
      await this.emit('attack', { attacker, target, player: pi });
      if (!attacker.isLeader && !attacker.negated && NS.WHEN_ATTACKING[attacker.card.id]) await this.safe(() => NS.WHEN_ATTACKING[attacker.card.id](this.ctx(pi, attacker, { attack: atk })));
      await this.responseWindow(1 - pi, { kind: 'attack', attack: atk });
      if (!this.over && this.attackLive(atk)) await this.responseWindow(pi, { kind: 'attack', attack: atk });
      const alive = attacker.isLeader || P.chars.includes(attacker);
      if (atk.interrupted) { this.say('The attack is interrupted!', 'support'); await this.emit('interrupted', { attack: atk }); return; }
      if (!alive) { await this.emit('fizzle', { attack: atk }); return; }
      if (target.isLeader) {
        const d = this.dmg(attacker);
        await this.emit('hit', { attacker, target, amount: d });
        await this.changeLife(target.owner, -d, attacker);
      } else {
        if (!this.p(target.owner).chars.includes(target)) { await this.emit('fizzle', { attack: atk }); return; }
        const pw = this.pow(attacker);
        await this.emit('hit', { attacker, target, amount: pw });
        target.damage = (this.house.damagePersists ? (target.damage || 0) : 0) + pw;
        const left = (target.card.hp || 0) - target.damage;
        if (left <= 0) await this.ko(target, null);
        else { this.say(`${target.card.name} takes ${pw} damage (${left} HP left this turn).`, 'sys'); await this.emit('withstand', { target, left }); }
      }
      await this.checkLife();
    }
  }

  NS.Game = Game;
  NS.shuffle = shuffle;
  NS.mulberry32 = mulberry32;
})();
