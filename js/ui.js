/* ============================================================
   UI — official-style cards, playmat board, animations, input
   ============================================================ */
(function () {
  const NS = window.NTCG = window.NTCG || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const S = () => (NS.settings ? NS.settings.speedMul() : 1);
  const wait = ms => new Promise(r => setTimeout(r, ms * S()));

  // ---------------- card rendering ----------------
  function artCSS(src) {
    if (src && src.full) return `background-image:url('${src.url}');background-size:cover;background-position:center`;
    if (!src) return `background-image:url('${NS.ASSETS.swirl}');background-size:cover;background-position:50% 50%`;
    const [x, y, w, h] = src.box;
    const sx = src.w / w * 100, sy = src.h / h * 100;
    const px = src.w === w ? 0 : x / (src.w - w) * 100, py = src.h === h ? 0 : y / (src.h - h) * 100;
    return `background-image:url('${src.url}');background-size:${sx}% ${sy}%;background-position:${px}% ${py}%`;
  }
  // art for cut-ins / avatars: upper part of the illustration
  function portraitCSS(card, zoom) {
    const src = card.art;
    if (!src) return `background-image:url('${NS.ASSETS.swirl}');background-size:cover;background-position:center`;
    if (src.full) return `background-image:url('${src.url}');background-size:${(zoom || 1.6) * 100}% auto;background-position:50% 22%`;
    const [x, y, w, h] = src.box;
    const z = zoom || 1.6;
    const sx = src.w / w * 100 * z;
    const cx = x + w / 2, cy = y + h * 0.28;
    return `background-image:url('${src.url}');background-size:${sx}% auto;background-position:${(cx / src.w) * 100}% ${(cy / src.h) * 100}%`;
  }
  const KW = [
    [/\[Activate: Main\]/g, 'act', 'Activate: Main'], [/\[Once Per Turn\]/g, 'once', 'Once Per Turn'], [/\[Rush\]/g, 'rush', 'Rush'],
    [/\[On Summon\]/g, 'on', 'On Summon'], [/\[When Attacking\]/g, 'on', 'When Attacking'], [/\[Your Turn\]/g, 'on', 'Your Turn'],
    [/\[Summon Requirements\]/g, 'req', 'Summon Requirements'], [/\[Recovery\]/g, 'rec', 'Recovery'],
  ];
  function kwHTML(t, cls) {
    let s = esc(t);
    KW.forEach(([re, c, l]) => { s = s.replace(re, `<span class="${cls || 'kwd'} ${c}">${l}</span>`); });
    return s;
  }
  function cardHTML(card, o) {
    o = o || {};
    const w = o.w || 150;
    let face;
    if (card.type === 'chakra') face = `<div class="nc" data-card="chakra" style="--w:${w}px"><div class="nc-art" style="${artCSS(card.face || NS.ASSETS.chakraFace)}"></div></div>`;
    else if (card.type === 'summoncard') face = `<div class="nc" data-card="summon" style="--w:${w}px"><div class="nc-art" style="${artCSS(card.face || NS.ASSETS.summonFace)}"></div></div>`;
    else if (card.mode === 'plain') face = `<div class="nc m-plain" data-card="${card.id}" style="--w:${w}px;background-image:url('${NS.ASSETS.swirl}')"><div class="pend"><img src="${NS.ASSETS.logo}" alt=""><b>${esc(card.name)}</b><small>Art not yet revealed</small></div></div>`;
    else face = `<div class="nc r-${card.rarity}${card.type === 'ex' ? ' ex' : ''}" data-card="${card.id}" style="--w:${w}px"><div class="nc-art" style="${artCSS(card.art)}"></div>${card.type === 'ex' ? '<div class="ex-rim"></div>' : ''}${card.updated && !card.minor && w >= 120 ? '<span class="nc-upd" title="Text updated in Dec 2026: the picture shows the earlier printing">Updated</span>' : ''}</div>`;
    if (!o.statbar || card.type === 'chakra' || card.type === 'summoncard') return face;
    const live = o.live || { pow: card.pow, dmg: card.dmg };
    const cls = (a, b) => a > b ? 'up' : a < b ? 'dn' : '';
    const hp = live.hp != null ? live.hp : card.hp;
    return `<div class="card-wrap">${face}<div class="statbar"><span class="${cls(live.dmg, card.dmg)}">DMG <b>${live.dmg}</b></span><span class="${cls(live.pow, card.pow)}">POW <b>${live.pow}</b></span>${card.hp != null ? `<span class="${hp < card.hp ? 'dn' : ''}">HP <b>${hp}</b></span>` : `<span>LIFE <b>${o.life != null ? o.life : card.life}</b></span>`}</div></div>`;
  }
  function backHTML(kind, w) {
    return `<div class="nback ${kind || ''}" style="--w:${w || 150}px;background-image:url('${NS.ASSETS.swirl}')"><div class="lg"><img src="${NS.ASSETS.logo}" alt="" draggable="false"></div></div>`;
  }
  function textPanel(card, extra) {
    const conf = card.retail ? `Retail card (${card.retail}, June 2027): image and text from naruto-cardgame.com`
      : card.conf === 'trailer' ? `Text as updated in Bandai's Dec 19, 2026 reveal trailer (the worldwide demo decks). The picture is the earlier Gen Con printing${card.dmgNote ? ". The new DMG is ExBurst's reading: the trailer hides that corner" : ''}`
      : card.id && card.type !== 'chakra' ? `Card image via ExBurst database · text ${card.conf === 'official' ? 'from naruto-cardgame.com' : 'from the Gen Con 2026 English demo cards'}` : '';
    const stats = card.type === 'leader' ? `<span>DMG ${card.dmg}</span><span>POW ${card.pow}</span><span>LIFE ${card.life}</span>` : card.type === 'chakra' || card.type === 'summoncard' ? '' : `<span>DMG ${card.dmg}</span><span>POW ${card.pow}</span><span>HP ${card.hp}</span>`;
    let body = (card.text || []).map(t => `<p>${kwHTML(t, 'kw')}</p>`).join('');
    if (card.support) body += `<p><span class="kw sup">SUPPORT ${esc(card.support.name)}</span> <span class="kw tim">${esc(NS.TIMING[card.support.timing])}</span> Cost ${card.support.cost} Chakra — ${esc(card.support.text)}</p>`;
    if (card.type === 'chakra') body = '<p>When using Chakra, turn this card face-down. Refilled by your Leader\'s <span class="kw rec">Recovery</span>.</p>';
    if (!body && card.type === 'character') body = '<p class="vanilla">No ability (a vanilla Character).</p>';
    if (card.updated) body += `<p class="upd"><b>Updated Dec 2026:</b> ${esc(card.updated)}</p>`;
    if (card.type === 'summoncard') body = '<p>You may rest this card to summon a Character card. Stands up again in your Refresh Phase.</p>';
    return `<div class="pv-text"><h4>${esc(card.name)}</h4><div class="meta">${card.type === 'ex' ? 'EX Character' : card.type === 'leader' ? 'Leader' : card.type === 'character' ? 'Character' : ''} ${card.color ? '· ' + card.color.toUpperCase() : ''} ${card.id && card.type !== 'chakra' ? '· ' + (card.unnumbered ? 'demo (no number)' : card.id) : ''} ${card.traits ? '· ' + esc(card.traits.join(' / ')) : ''}</div>${stats ? `<div class="st">${stats}</div>` : ''}${body}${extra ? `<p>${extra}</p>` : ''}${conf ? `<div class="conf">${conf}. Pre-release — details may change.</div>` : ''}</div>`;
  }
  // The card inspector is docked: a fixed column at the left edge (or the right edge when the pointer is over the
  // left side of the screen). It never follows the pointer. The action menu opens above the clicked card.
  const DOCK_W = 300;
  // Small screens (phones) get a compact inspector: the card with its text beside it, in the half of the screen away
  // from the finger (upright phone) or at the side away from it (phone on its side).
  const compactDock = () => window.innerWidth < 640 || window.innerHeight < 560;
  function showPreview(card, ev, extra, live, force) {
    const pv = $('#preview');
    if (pv._lock && !force) return; // an action menu is open: keep showing the card it belongs to
    const W = window.innerWidth, H = window.innerHeight, small = compactDock(), tall = H > W;
    const w = small ? Math.round(Math.min(W * (tall ? .4 : .2), H * (tall ? .4 : .62) / 1.397, 230)) : Math.round(Math.max(180, Math.min(DOCK_W, H * .4 * 600 / 831)));
    const tw = small ? Math.round(tall ? W - w - 26 : Math.min(300, W * .34)) : DOCK_W;
    // where the card is: the element under the pointer, else the pointer (a scripted click has no position)
    const src = ev.target && ev.target.closest ? ev.target.closest('[data-k],[data-pile],[data-ck],.pickable') : null, sr = src ? src.getBoundingClientRect() : null;
    const px = sr ? sr.left + sr.width / 2 : ev.clientX, py = sr ? sr.top + sr.height / 2 : ev.clientY;
    const right = small && tall ? false : px < W * .27, low = small && tall && py < H / 2; // low: shown in the bottom half
    const key = (card.id || card.type) + '|' + (extra || '') + '|' + w + '|' + tw;
    const fresh = pv._key !== key || pv._right !== right || pv._low !== low || !pv.classList.contains('show');
    if (pv._key !== key) { pv._key = key; pv.innerHTML = cardHTML(card, { w }) + textPanel(card, extra); const t = pv.querySelector('.pv-text'); if (t && small) t.style.width = tw + 'px'; }
    pv.classList.toggle('compact', small);
    pv._right = right; pv._low = low; pv._src = sr ? { top: sr.top, bottom: sr.bottom } : { top: py, bottom: py }; pv.classList.add('show');
    if (fresh) layoutDock();
    const n = pv.querySelector('.nc');
    if (n) { const fx = (ev.clientX || px) / W, fy = (ev.clientY || py) / H; n.style.setProperty('--ry', ((fx - .5) * 16) + 'deg'); n.style.setProperty('--rx', ((.5 - fy) * 10) + 'deg'); n.style.setProperty('--gx', fx * 100 + '%'); n.style.setProperty('--gy', fy * 100 + '%'); }
  }
  function layoutDock() {
    const pv = $('#preview'), show = pv.classList.contains('show'), ph = show ? pv.offsetHeight : 0, pw = show ? pv.offsetWidth : DOCK_W;
    const W = window.innerWidth, H = window.innerHeight, small = pv.classList.contains('compact');
    let x = pv._right ? W - (small ? pw : DOCK_W) - 12 : 12, y = Math.max(8, Math.round((H - ph) / 2));
    if (small && H > W) {
      // upright phone: a card in the upper half gets its inspector just below it; one lower down, at the top. Either
      // way it stays above your hand, so your hand, deck and Leader are never hidden.
      const hand = $('#screen-game.active .hand'), floor = hand ? hand.getBoundingClientRect().top : H, src = pv._src || { bottom: 0 };
      x = 8; y = pv._low ? Math.round(Math.min(src.bottom + 8, floor - ph - 8)) : 8;
      y = Math.max(8, Math.min(y, H - ph - 8));
    }
    pv.style.transform = `translate(${x}px,${y}px)`;
  }
  // Move a fixed, centred element (the attack badge) up or down until it no longer covers any of `sel`: the text
  // there is what the player has to read right now.
  function clearOf(el, sel) {
    const boxes = sel.map(s => $(s)).filter(e => e && e.offsetParent !== null).map(e => e.getBoundingClientRect());
    if (!boxes.length) return;
    const hit = (r, b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
    const y0 = parseFloat(el.style.top) || 0, r0 = el.getBoundingClientRect(), h = r0.height;
    const cands = [y0].concat(...boxes.map(b => [b.top - h / 2 - 8, b.bottom + h / 2 + 8])).filter(y => y - h / 2 >= 4 && y + h / 2 <= innerHeight - 4);
    cands.sort((a, b) => Math.abs(a - y0) - Math.abs(b - y0));
    for (const y of cands) { const r = { left: r0.left, right: r0.right, top: y - h / 2, bottom: y + h / 2 }; if (!boxes.some(b => hit(r, b))) { el.style.top = y + 'px'; return; } }
  }
  function hidePreview(force) { const pv = $('#preview'); if (pv._lock && !force) return; pv._lock = false; pv.classList.remove('show'); }
  function modal(html, onMount, cls) {
    const back = $('#modalBack'), m = $('#modal');
    m.innerHTML = html;
    back.className = 'modal-back show' + (cls ? ' ' + cls : '');
    if (onMount) onMount(m);
    return () => { back.className = 'modal-back'; m.innerHTML = ''; };
  }
  // ---- in-place board update (see GameUI.sync) ----
  // Two nodes are the same when a fresh copy of one could not be told from the other: same tag, same attributes
  // (class lists compare as sets, because classList rewrites the attribute) and the same children.
  function sameClass(p, q) {
    if (p === q) return true;
    const a = p.split(/\s+/).filter(Boolean), b = q.split(/\s+/).filter(Boolean), s = new Set(a);
    return s.size === new Set(b).size && b.every(c => s.has(c));
  }
  function sameTag(a, b) {
    if (a.nodeType !== b.nodeType) return false;
    if (a.nodeType !== 1) return a.nodeValue === b.nodeValue;
    if (a.tagName !== b.tagName) return false;
    const x = a.attributes;
    if (x.length !== b.attributes.length) return false;
    for (let i = 0; i < x.length; i++) {
      const v = b.getAttribute(x[i].name);
      if (v === null || (x[i].name === 'class' ? !sameClass(x[i].value, v) : x[i].value !== v)) return false;
    }
    return true;
  }
  function sameNode(a, b) {
    if (!sameTag(a, b) || a.childNodes.length !== b.childNodes.length) return false;
    for (let c = a.firstChild, d = b.firstChild; c; c = c.nextSibling, d = d.nextSibling) if (!sameNode(c, d)) return false;
    return true;
  }
  // children of `a` become the children of `b`: equal ones stay, a block whose own tag is unchanged is gone through
  // once more (a row keeps the slots that did not change), anything else is replaced by the new node
  function patchKids(a, b, deep) {
    let x = a.firstChild, y = b.firstChild;
    while (y) {
      const ny = y.nextSibling;
      if (!x) a.appendChild(y);
      else if (sameNode(x, y)) x = x.nextSibling;
      else if (deep && x.nodeType === 1 && sameTag(x, y)) { patchKids(x, y, false); x = x.nextSibling; }
      else { const nx = x.nextSibling; a.replaceChild(y, x); x = nx; }
      y = ny;
    }
    while (x) { const nx = x.nextSibling; a.removeChild(x); x = nx; }
  }
  const CHAKRA_CARD = { type: 'chakra', name: 'Chakra Card', id: 'C-001' };
  const SUMMON_CARD = { type: 'summoncard', name: 'Summon Card', id: 'S-001' };
  // Which art each Chakra / Summon card shows (Settings). Your side shows your pick; the opponent's Chakra follows
  // their Leader (Naruto C-001, Sasuke C-002) unless you picked the first sample, which both sides then share.
  // 'leader' does that for both sides, 'mix' lays out C-001 to C-005 across the five cards.
  const artCards = {};
  function artCard(type, art) {
    const k = type + '|' + art.id;
    return artCards[k] || (artCards[k] = { type, name: type === 'chakra' ? 'Chakra Card' : 'Summon Card', id: art.id === 'sample' ? (type === 'chakra' ? 'C-001' : 'S-001') : art.id, face: art.face });
  }
  function chakraCard(g, pi, i, mine) {
    const A = NS.CHAKRA_ARTS || [], pick = (NS.settings && NS.settings.chakraArt) || 'sample', by = id => A.find(a => a.id === id) || A[0];
    if (!A.length) return CHAKRA_CARD;
    let art;
    if (pick === 'sample') art = A[0];
    else if (pick === 'mix') art = A[1 + (i % 5)];
    else if (pick !== 'leader' && mine) art = by(pick);
    else art = by(g && g.p(pi).leader.card.id === 'N-012' ? 'C-002' : 'C-001');
    return artCard('chakra', art);
  }
  function summonCard() {
    const A = NS.SUMMON_ARTS || [], pick = (NS.settings && NS.settings.summonArt) || 'sample';
    return A.length ? artCard('summoncard', A.find(a => a.id === pick) || A[0]) : SUMMON_CARD;
  }

  // ---------------- board geometry ----------------
  // Landscape is the original 1600 x 900 playmat. Portrait (phones held upright) stacks the same zones in a column
  // 760 wide and NS.stageH tall: opponent's Leader strip, Supports, Characters, the turn band, then the same for you,
  // a free band (online clock, replay controls) and your hand. Index 0 of each pair is the opponent's side (top).
  const LAND = {
    W: 1600, zx: 230, zw: 1090, supZ: [14, 570], chrZ: [132, 380], lineY: 348, cgap: 34, csz: 120, ssz: 76,
    ckZ: [{ x: 1340, y: 232, w: 248, h: 72 }, { x: 1340, y: 596, w: 248, h: 72 }],
    side: [
      { leader: { x: 1436, y: 8, w: 140 }, life: { x: 1348, y: 14 }, sum: { x: 1356, y: 140 }, ck: { x: 1348, y: 238 }, deck: { x: 16, y: 14 }, trash: { x: 122, y: 14 }, pw: 96, ohand: { x: 16, y: 176, w: 64, lbl: 272 } },
      { leader: { x: 1436, y: 684, w: 140 }, life: { x: 1348, y: 790 }, sum: { x: 1356, y: 684 }, ck: { x: 1348, y: 602 }, deck: { x: 16, y: 740 }, trash: { x: 122, y: 740 }, pw: 96 },
    ],
    hand: null, // the stylesheet's place: along the bottom edge, half below it
    clock: { x: 1340, y: 352, corner: 10, cols: 1 },
  };
  function boardLayout() {
    if (!NS.portrait) return LAND;
    const H = NS.stageH || 1300, e = Math.max(0, H - 1280); // 1280: everything at its smallest, the hand band 200
    const top = 10 + e * .15, strip = 158, gA = 8 + e * .08, gB = 6 + e * .04, band = 70 + e * .25, aux = 64 + e * .2;
    let y = top;
    const s0 = y; y += strip + gA;
    const sup0 = y; y += 112 + gB;
    const chr0 = y; y += 184;
    const bandY = y; y += band;
    const chr1 = y; y += 184 + gB;
    const sup1 = y; y += 112 + gA;
    const s1 = y; y += strip;
    const auxY = y; y += aux;
    const stripAt = sy => ({ leader: { x: 646, y: sy + 2, w: 100 }, life: { x: 560, y: sy + 22 }, sum: { x: 176, y: sy + 76 }, ck: { x: 176, y: sy + 6 }, deck: { x: 12, y: sy + 22 }, trash: { x: 90, y: sy + 22 }, pw: 70 });
    const opp = Object.assign(stripAt(s0), { ohand: { x: 262, y: s0 + 82, w: 40, lbl: s0 + 140 } });
    return {
      W: 760, H, portrait: true, zx: 10, zw: 740, supZ: [sup0, sup1], chrZ: [chr0, chr1], lineY: bandY + band / 2, cgap: 22, csz: 120, ssz: 76,
      ckZ: [{ x: 168, y: s0, w: 250, h: 70 }, { x: 168, y: s1, w: 250, h: 70 }],
      side: [opp, stripAt(s1)], bandY, band, auxY, aux,
      hand: { top: y, h: H - y },
      clock: { x: 128, y: auxY + (aux - 66) / 2, corner: 10, cols: 2 },
    };
  }
  NS.boardLayout = boardLayout;

  // =====================================================================
  class GameUI {
    constructor(opts) {
      this.opts = opts;           // {humans:[bool,bool], hotseat, online} or, watching a replay, {humans:[false,false], view, replay, reveal}
      this.root = $('#gb');
      this.viewPi = opts.view != null ? opts.view : opts.humans[0] ? 0 : 1;
      this.state = 'idle';
      this.acts = [];
      NS.activeUI = this; // the board's input and the window's resize handler talk to the newest match only
      this.build();
    }
    setGame(g) {
      this.g = g; this.t0 = Date.now(); this.stats = [0, 1].map(() => ({ dmg: 0, sum: 0, lost: 0, sup: 0, atk: 0 }));
      if (this.opts.practice) {
        this.snaps = this.snaps || []; this.marks = this.marks || [];
        const snap = g.snapshot, ui = this;
        g.snapshot = function () { const s = snap.call(this); const at = this.log.length; if (!ui.snaps.some(x => x.at === at)) ui.snaps.push({ s: JSON.parse(JSON.stringify(s)), at }); return s; };
      }
      // get the light layer ready (shaders, buffers, card art) while the opening banner plays, not during the first effect
      if (NS.FXGL && NS.FXGL.warm) setTimeout(() => { if (this.g === g) NS.FXGL.warm([...new Set(g.players.flatMap(P => P.deck.concat(P.hand).map(c => c.card).concat(P.leader.card)))]); }, 500);
    }
    // match tally shown on the result screen
    tally(type, d) {
      const s = this.stats; if (!s) return;
      if (type === 'hit' && d.target.isLeader) s[d.attacker.owner].dmg += d.amount;
      else if (type === 'summon') s[d.player].sum++;
      else if (type === 'ko') s[d.unit.owner].lost++;
      else if (type === 'supportFlip') s[d.player].sup++;
      else if (type === 'attack') s[d.player].atk++;
    }
    me() { return this.viewPi; }
    sc() { return NS.stageScale || 1; }
    toStage(x, y) { const r = $('#stage').getBoundingClientRect(); return { x: (x - r.left) / this.sc(), y: (y - r.top) / this.sc() }; }

    build() {
      this.root.innerHTML = `
        <div class="mat-swirl" style="background-image:url('${NS.ASSETS.swirl}')"></div><div class="emblem"></div><div class="vignette"></div><div class="lowlife"></div>
        <div class="zone" data-z="sup0"><span class="zl" style="left:16px;top:6px">Support Area</span></div>
        <div class="zone" data-z="chr0"><span class="zl" style="left:16px;top:6px">Character Area</span></div>
        <div class="zone center-line" data-z="line"></div>
        <div class="zone" data-z="chr1"><span class="zl" style="left:16px;bottom:6px">Character Area <i>※Characters cannot attack the turn they are played</i></span></div>
        <div class="zone" data-z="sup1"><span class="zl" style="left:16px;bottom:6px">Support Area <i>※Up to 5 face-down</i></span></div>
        <div class="zone ck-zone" data-z="ck0"><span class="zl" style="left:8px;bottom:-20px;font-size:11px">Chakra Area</span></div>
        <div class="zone ck-zone" data-z="ck1"><span class="zl" style="left:8px;top:-20px;font-size:11px">Chakra Area</span></div>
        <div id="layer"></div>
        <div class="center-band"><div class="turn-chip" id="turnChip">—</div><div class="phase-dots" id="phaseDots"><span data-p="refresh">REFRESH</span><span data-p="draw">DRAW</span><span data-p="main">MAIN</span><span data-p="end">END</span></div><button class="end-btn" id="endBtn" disabled>End Turn</button></div>
        <div class="topbtns"><button class="iconbtn" id="logBtn" title="Battle log">${NS.icon('menu')}</button><button class="iconbtn" id="sndBtn" title="Music">${NS.icon('music')}</button><button class="iconbtn" id="spdBtn" title="Animation speed">${NS.icon('fast')}</button><button class="iconbtn" id="quitBtn" title="Quit">${NS.icon('close')}</button></div>
        <div class="practice-btns" id="practiceBtns" hidden><button class="btn small" id="undoBtn" title="Take back your last action (Ctrl+Z)">${NS.icon('undo')} Undo</button><button class="btn small" id="hintBtn" title="What would the Hokage bot do here? (H)">${NS.icon('bulb')} Hint</button></div>
        <div class="logpanel panel" id="logPanel"><h3>Battle Log</h3><div class="logbody" id="logBody"></div></div>
        <div class="toast-log" id="toastLog"></div>
        <div class="prompt" id="prompt"></div>`;
      $('#endBtn').onclick = () => {
        if (this.g && this.g.phase === 'over') { NS.Audio.play('click'); return NS.Screens.reopenResult(); } // looking at the board after the match
        if (this.state === 'main' && this.acts.some(a => a.kind === 'end')) { NS.Audio.play('pass'); this.resolveMain({ kind: 'end' }); }
      };
      $('#logBtn').onclick = () => $('#logPanel').classList.toggle('open');
      $('#practiceBtns').hidden = !this.opts.practice;
      $('#undoBtn').onclick = () => this.undo();
      $('#hintBtn').onclick = () => this.hintMove();
      $('#sndBtn').onclick = () => { NS.Audio.setMusic(!NS.Audio.musicOn); NS.settings.save({ music: NS.Audio.musicOn }); };
      $('#spdBtn').onclick = () => { NS.settings.cycleSpeed(); this.toast(`Animation speed: ${NS.settings.speed}`); };
      $('#quitBtn').onclick = () => this.opts.replay ? this.opts.replay.exit() : NS.Screens.confirmQuit();
      this.root.classList.toggle('replay', !!this.opts.replay);
      this.placeChrome();
      // one set of listeners on the board element for the whole session, always passed to the current match
      // (each match used to add its own, so earlier matches' handlers kept running)
      if (!this.root._wired) {
        this.root._wired = true;
        const R = this.root, ui = () => NS.activeUI;
        R.addEventListener('mousemove', e => {
          const u = ui(); if (!u) return;
          u._hv = e;
          if (u._hvq) return;
          u._hvq = true;
          requestAnimationFrame(() => { u._hvq = false; u.onHover(u._hv); });
        });
        R.addEventListener('mouseleave', hidePreview);
        R.addEventListener('click', e => { const u = ui(); if (u) u.onClick(e); });
        R.addEventListener('contextmenu', e => { e.preventDefault(); const u = ui(); if (u) u.cancel(); });
        document.addEventListener('keydown', e => {
          const u = ui(); if (!u || !u.opts.practice || !$('#screen-game.active') || /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); u.undo(); }
          else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'h') u.hintMove();
        });
      }
    }
    // put the playmat zones and the turn band where the current layout has them (see boardLayout)
    placeChrome() {
      const L = boardLayout(), R = this.root, put = (el, x, y, w, h) => { if (!el) return; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px'; };
      const z = k => R.querySelector(`[data-z="${k}"]`);
      put(z('sup0'), L.zx, L.supZ[0], L.zw, 112); put(z('sup1'), L.zx, L.supZ[1], L.zw, 112);
      put(z('chr0'), L.zx, L.chrZ[0], L.zw, 184); put(z('chr1'), L.zx, L.chrZ[1], L.zw, 184);
      put(z('line'), L.zx, L.lineY, L.zw, 0);
      L.ckZ.forEach((c, i) => put(z('ck' + i), c.x, c.y, c.w, c.h));
      // the band, prompt, toasts, log and replay bar read these in portrait (see the stylesheet)
      const host = R.parentElement || R, v = (k, n) => host.style.setProperty(k, n == null ? '' : Math.round(n) + 'px'); // on the game screen: the replay bar sits beside the board
      v('--band-y', L.portrait ? L.bandY + (L.band - 64) / 2 : null);
      v('--line-y', L.portrait ? L.lineY : null);
      v('--toast-y', L.portrait ? L.bandY + L.band + 4 : null);
      v('--aux-y', L.portrait ? L.auxY + (L.aux - 46) / 2 : null);
      v('--log-top', L.portrait ? L.supZ[0] : null);
      v('--log-bottom', L.portrait ? L.H - L.supZ[1] - 112 : null);
    }
    // the window changed shape (a phone turned, a window resized across the portrait / landscape line)
    relayout() {
      if (NS.activeUI !== this || !this.root.querySelector('#layer')) return;
      this.closePop(); hidePreview(true);
      this.placeChrome();
      if (this.g) { this.render({ noFlip: true }); this.updateArrow(); }
    }
    toast(msg) {
      const t = document.createElement('div');
      t.innerHTML = msg;
      const box = $('#toastLog');
      box.appendChild(t);
      while (box.children.length > 3) box.firstChild.remove();
      setTimeout(() => t.remove(), 3100);
    }
    // Card names in the battle log can be hovered (or tapped) to see the card. When two cards share a name (three
    // Naruto Uzumaki, two Sasuke Uchiha), the link goes to the one most recently involved in what happened.
    linkNames(msg) {
      const g = this.g, html = esc(msg);
      if (!g) return html;
      if (!this.nameRe || this.nameRe.g !== g) {
        const ids = {}; for (const P of g.players) for (const c of [P.leader.card].concat(P.deck.map(x => x.card), P.hand.map(x => x.card), P.trash.map(x => x.card), P.chars.map(u => u.card), P.supports.map(x => x.card), P.exclusion.map(x => x.card))) if (c && c.id && !(c.name in ids)) ids[c.name] = c.id;
        const names = Object.keys(ids).sort((a, b) => b.length - a.length).map(n => esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        this.nameRe = { g, ids, re: names.length ? new RegExp(names.join('|'), 'g') : null };
      }
      const N = this.nameRe; if (!N.re) return html;
      return html.replace(N.re, m => { const name = m.replace(/&amp;/g, '&'), id = (this.seen && this.seen.get(name)) || N.ids[name]; return id ? `<span class="lc" data-cid="${id}">${m}</span>` : m; });
    }
    // remember which card of each name was last involved in an event (for the log's links)
    noteCards(d) {
      const seen = this.seen || (this.seen = new Map());
      const one = x => { const c = x && (x.card || null); if (c && c.id && c.name) seen.set(c.name, c.id); };
      if (d) { one(d.card); one(d.unit); one(d.attacker); one(d.target); one(d.sup); one(d.by); if (Array.isArray(d.targets)) d.targets.forEach(one); }
    }
    onLog(msg, cls) {
      if (this.quiet) return;
      const b = $('#logBody'); if (!b) return;
      const d = document.createElement('div'); d.className = cls || ''; d.innerHTML = this.linkNames(msg);
      b.appendChild(d); b.scrollTop = b.scrollHeight;
      if (['ko', 'ex', 'support', 'dmg', 'heal', 'win', 'chakra'].includes(cls)) this.toast(esc(msg));
    }

    // =====================================================================
    // RENDER
    // =====================================================================
    el(key) { return this.root.querySelector(`[data-k="${key}"]`); }
    render(o) {
      o = o || {};
      const g = this.g; if (!g) return;
      const before = new Map();
      if (!o.noFlip) $$('[data-k]', this.root).forEach(e => before.set(e.dataset.k, e.getBoundingClientRect()));
      const me = this.viewPi, op = 1 - me;
      this.sync($('#layer'), this.sideHTML(op, true) + this.sideHTML(me, false));
      // FLIP
      if (!o.noFlip) $$('[data-k]', this.root).forEach(e => {
        const b = before.get(e.dataset.k);
        if (!b) return;
        const a = e.getBoundingClientRect();
        const dx = (b.left + b.width / 2 - a.left - a.width / 2) / this.sc(), dy = (b.top + b.height / 2 - a.top - a.height / 2) / this.sc();
        if (Math.abs(dx) + Math.abs(dy) < 3) return;
        e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'translate(0,0)' }], { duration: 450 * S(), easing: 'cubic-bezier(.3,.8,.3,1.1)', composite: 'add' });
      });
      this.renderChrome();
      this.highlight();
      this.updateArrow();
    }
    // Bring the board to new markup. Blocks that come out exactly as they already are stay in the page, so the browser
    // has nothing to redraw for them; everything else is replaced by fresh elements, exactly as a full rebuild did.
    sync(layer, html) {
      let anims = null;
      try { anims = layer.getAnimations({ subtree: true }); } catch (e) { /* older browser: full rebuild below */ }
      if (!anims || !layer.firstChild) { layer.innerHTML = html; return; }
      const t = document.createElement('template');
      t.innerHTML = html;
      this.highlight(t.content); // the glow classes are part of what is compared
      // a rebuilt element never carried a scripted animation over; a kept one must not either (CSS ones just go on)
      for (const a of anims) if (!(a instanceof CSSAnimation) && !(a instanceof CSSTransition)) a.cancel();
      patchKids(layer, t.content, true);
    }
    // ---------- attack targeting overlay ----------
    showArrow(att, tgt, label, kind) {
      this.hideArrow();
      const o = document.createElement('div');
      o.className = 'atk-overlay ' + (kind || '');
      o.innerHTML = `<svg><defs><linearGradient id="atkGrad" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd23a"/><stop offset="1" stop-color="#ff2a2a"/></linearGradient><marker id="atkHead" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 Z" fill="#ff3a2a"/></marker></defs><path class="atk-glow"/><path class="atk-line" marker-end="url(#atkHead)"/></svg><div class="atk-reticle"><i></i><i></i><i></i><i></i></div><div class="atk-chip">${label}</div>`;
      document.body.appendChild(o);
      this.arrow = { el: o, a: att.uid, t: tgt.uid };
      this.updateArrow();
    }
    updateArrow() {
      const A = this.arrow; if (!A) return;
      const ae = this.el(A.a), te = this.el(A.t);
      if (!ae || !te) return;
      const p = this.center(ae), q = this.center(te);
      const mx = (p.x + q.x) / 2 + (q.y - p.y) * 0.12, my = (p.y + q.y) / 2 - Math.abs(q.x - p.x) * 0.12 - 30;
      const d = `M${p.x},${p.y} Q${mx},${my} ${q.x},${q.y}`;
      A.el.querySelectorAll('path.atk-line, path.atk-glow').forEach(x => x.setAttribute('d', d));
      const grad = A.el.querySelector('#atkGrad'); grad.setAttribute('x1', p.x); grad.setAttribute('y1', p.y); grad.setAttribute('x2', q.x); grad.setAttribute('y2', q.y);
      const r = A.el.querySelector('.atk-reticle'); const tr = te.getBoundingClientRect();
      r.style.left = q.x + 'px'; r.style.top = q.y + 'px'; r.style.width = r.style.height = Math.max(tr.width, tr.height) * 0.9 + 'px';
      const chip = A.el.querySelector('.atk-chip'); chip.style.left = mx + 'px'; chip.style.top = (my + (q.y > p.y ? 10 : -10)) + 'px';
      clearOf(chip, ['#prompt.show', '#modalBack.show #modal', '.resp-pill', '.popover']);
    }
    // the attack marker goes as soon as the attacker or its target has left the field
    dropArrow(uid) { if (this.arrow && (this.arrow.a === uid || this.arrow.t === uid)) this.hideArrow(); if (this.atkUid === uid) this.atkUid = null; }
    // an activated support is shown large in the middle of the screen, flying in from the hand or the Support Area
    async handReveal(d, g) {
      const card = d.sup.card, src = this.el(d.sup.iid), st = $('#stage').getBoundingClientRect(), own = d.player === this.viewPi;
      const from = src ? this.center(src) : { x: st.left + st.width / 2, y: own ? st.bottom + 80 : st.top - 80 };
      if (src) src.style.visibility = 'hidden';
      const w = Math.round(Math.max(190, Math.min(330, innerHeight * .46 * 600 / 831)));
      const o = document.createElement('div');
      o.className = 'hand-reveal';
      o.innerHTML = `<div class="hr-veil"></div><div class="hr-box"><div class="hr-cap">${esc(g.p(d.player).name)} <em>${d.fromHand ? 'activates from hand' : 'activates a Support'}</em></div><div class="hr-card"><i></i>${cardHTML(card, { w })}</div><div class="hr-name">${esc(card.support.name)}</div></div>`;
      document.body.appendChild(o);
      const cd = o.querySelector('.hr-card'), r = cd.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      cd.animate([{ transform: `translate(${from.x - cx}px,${from.y - cy}px) scale(.22) rotate(${own ? -14 : 14}deg)`, opacity: .4 }, { transform: 'scale(1.07)', opacity: 1, offset: .72 }, { transform: 'none' }], { duration: 380 * S(), easing: 'cubic-bezier(.2,.9,.3,1)' });
      await wait(300);
      if (!(NS.FXGL && NS.FXGL.activate && NS.FXGL.activate({ x: cx, y: cy }, 2.3, 76))) { NS.FX.burst(cx, cy, { colors: ['#ffb347', '#fff', '#ffd23a'], count: 46, speed: 9 }); NS.FX.shock(cx, cy, { color: '255,170,60', max: 320 }); }
      await wait(900);
      o.classList.add('out');
      await wait(220);
      o.remove();
      return { x: cx, y: cy };
    }
    hideArrow() { if (this.arrow) { const el = this.arrow.el; el.classList.add('out'); setTimeout(() => el.remove(), 250); this.arrow = null; } }
    outcome(el, text, cls) {
      if (!el) return;
      const c = this.center(el);
      const kind = cls === 'ko' ? 'ko' : cls === 'dmg' ? 'dmg' : 'cut';
      const sub = cls === 'ko' ? '撃破' : cls === 'dmg' ? '直撃' : /INTERRUPT/.test(text) ? '阻止' : '耐';
      NS.FX.auraText(c.x, c.y, text, kind, { size: cls === 'ko' ? 66 : cls === 'dmg' ? 54 : 40, sub, hold: 1150 });
    }
    afterimages(a, t) {
      if (NS.FX.off()) return;
      const p = this.center(a), q = this.center(t), r = a.getBoundingClientRect();
      [0.2, 0.4, 0.6].forEach((k, i) => setTimeout(() => {
        const gh = document.createElement('div'); gh.className = 'afterimage'; gh.innerHTML = a.innerHTML;
        gh.style.left = (r.left + (q.x - p.x) * k * 0.8) + 'px'; gh.style.top = (r.top + (q.y - p.y) * k * 0.8) + 'px';
        gh.style.width = r.width + 'px'; gh.style.height = r.height + 'px';
        document.body.appendChild(gh); setTimeout(() => gh.remove(), 380);
      }, i * 45 * S()));
    }
    sideHTML(pi, top) {
      const g = this.g, P = g.p(pi), H = g.house;
      const side = top ? 'side-opp' : 'side-me';
      const L = boardLayout(), Q = L.side[top ? 0 : 1], k = top ? 0 : 1;
      let h = '';
      // supports
      const supY = L.supZ[k] + 6, charY = L.chrZ[k] + 8;
      h += `<div class="row ${side}" data-zone="support-${pi}" style="left:${L.zx}px;width:${L.zw}px;top:${supY}px;height:106px">`;
      for (let i = 0; i < 5; i++) {
        const s = P.supports[i];
        if (!s) { h += `<div class="slot" style="width:76px;height:106px;border:1px dashed rgba(240,124,20,.18);border-radius:4px"></div>`; continue; }
        const mine = pi === this.viewPi;
        if (g.chain.some(l => l.sup === s)) { h += `<div class="slot ${side} sup live" data-k="${s.iid}" data-sup="${s.iid}">${cardHTML(s.card, { w: 76 })}</div>`; continue; }
        if (this.opts.reveal) { h += `<div class="slot ${side} sup rv" data-k="${s.iid}" data-sup="${s.iid}">${cardHTML(s.card, { w: 76 })}</div>`; continue; }
        h += `<div class="slot ${side} sup" data-k="${s.iid}" data-sup="${s.iid}">${backHTML('', 76)}${mine ? `<div class="peek">${cardHTML(s.card, { w: 64 })}</div>` : ''}</div>`;
      }
      h += `</div>`;
      // characters
      h += `<div class="row ${side}" data-zone="chars-${pi}" style="left:${L.zx}px;width:${L.zw}px;top:${charY}px;height:168px;gap:${L.cgap}px">`;
      this.slotMap = this.slotMap || [[], []];
      const sm = this.slotMap[pi]; sm.length = H.charLimit;
      for (let i = 0; i < H.charLimit; i++) if (sm[i] && !P.chars.some(u => u.uid === sm[i])) sm[i] = null;
      for (const u of P.chars) if (!sm.includes(u.uid)) { const k = sm.findIndex(x => !x); if (k >= 0) sm[k] = u.uid; }
      for (let i = 0; i < H.charLimit; i++) {
        const u = sm[i] ? P.chars.find(x => x.uid === sm[i]) : null;
        if (!u) { h += `<div class="slot" style="width:120px;height:168px;border:1px dashed rgba(240,124,20,.14);border-radius:6px"></div>`; continue; }
        const sick = u.summonedTurn === g.turn && g.active === pi && !g.hasRush(u);
        const flag = u.flags.cantAttackTurn >= g.turn ? "CAN'T ATTACK" : u.flags.immuneSupportTurn === g.turn ? 'SHIELDED' : u.negated ? 'NEGATED' : '';
        const rush = u.summonedTurn === g.turn && g.active === pi && g.hasRush(u) && !u.rested;
        h += `<div class="slot ${side} ${u.rested ? 'rested' : ''} ${this.atkUid === u.uid ? 'atk' : ''}" data-k="${u.uid}" data-unit="${u.uid}">${cardHTML(u.card, { w: 120, statbar: true, live: { pow: g.pow(u), dmg: g.dmg(u), hp: g.hpLeft(u) } })}${flag ? `<div class="flag">${flag}</div>` : ''}${rush && !flag ? `<div class="flag rush">${NS.icon('fast')} RUSH</div>` : ''}</div>`;
      }
      h += `</div>`;
      // leader, life, summon, chakra
      const Ld = P.leader, lw = Q.leader.w;
      h += `<div class="leader-box ${g.active === pi ? 'active' : ''}" style="left:${Q.leader.x}px;top:${Q.leader.y}px;width:${lw}px"><div class="slot ${side} ${Ld.rested ? 'rested' : ''} ${this.atkUid === Ld.uid ? 'atk' : ''}" data-k="${Ld.uid}" data-unit="${Ld.uid}">${cardHTML(Ld.card, { w: lw, statbar: true, life: Ld.life, live: { pow: g.pow(Ld), dmg: g.dmg(Ld) } })}${Ld.flags && Ld.flags.cantAttackTurn >= g.turn ? `<div class="flag">CAN'T ATTACK</div>` : ''}</div></div>`;
      h += `<div class="leader-box" style="left:${Q.life.x}px;top:${Q.life.y}px;width:72px"><div class="life ${Ld.life <= 5 ? 'low' : ''}" style="position:static;width:72px" data-life="${pi}" data-zone="life-${pi}"><small>LIFE</small><b>${Ld.life}</b></div><div class="pname" style="font-size:13px">${esc(P.name)}</div></div>`;
      h += `<div class="slot ${P.summonRested ? 'rested' : ''} ${side}" data-k="SUM${pi}" style="position:absolute;left:${Q.sum.x}px;top:${Q.sum.y}px">${cardHTML(summonCard(), { w: 58 })}</div>`;
      h += `<div class="chakra-row" data-zone="chakra-${pi}" style="left:${Q.ck.x}px;top:${Q.ck.y}px">${P.chakra.map((up, i) => `<div class="ck" data-ck="${pi}-${i}">${up ? cardHTML(chakraCard(g, pi, i, pi === this.viewPi), { w: 42 }) : backHTML('chakra', 42)}</div>`).join('')}</div>`;
      // deck / trash / hand
      const pw = Q.pw, ph = Math.round(pw * 1.397);
      h += `<div class="pile" data-pile="deck-${pi}" style="left:${Q.deck.x}px;top:${Q.deck.y}px">${P.deck.length ? backHTML('', pw) : `<div class="empty" style="width:${pw}px;height:${ph}px"></div>`}<div class="cnt">DECK ${P.deck.length}</div></div>`;
      const tt = P.trash[P.trash.length - 1];
      h += `<div class="pile trash" data-pile="trash-${pi}" style="left:${Q.trash.x}px;top:${Q.trash.y}px">${tt ? cardHTML(tt.card, { w: pw }) : `<div class="empty" style="width:${pw}px;height:${ph}px">TRASH</div>`}<div class="cnt">TRASH ${P.trash.length}</div></div>`;
      if (top) {
        const rv = this.opts.reveal, O = Q.ohand, n = P.hand.length, ov = Math.round(O.w * (n > 8 && L.portrait ? .8 : .69)); // overlap: the fan stays inside its strip
        h += `<div style="position:absolute;left:${O.x}px;top:${O.y}px;display:flex">${P.hand.map((c, i) => `<div data-k="${c.iid}"${rv ? ` data-ohand="${c.iid}" class="ohand"` : ''} style="margin-right:-${ov}px;transform:rotate(${(i - n / 2) * 3}deg)">${rv ? cardHTML(c.card, { w: O.w }) : backHTML('', O.w)}</div>`).join('')}</div><div class="ohand-lbl" style="position:absolute;left:${O.x}px;top:${O.lbl}px;font-size:12px;font-weight:900;color:var(--dim);letter-spacing:2px">HAND ${n}</div>`;
      } else {
        const n = P.hand.length;
        const can = new Set(this.state === 'main' ? this.acts.filter(a => a.card).map(a => a.card.iid) : []);
        // portrait: the whole hand shows in its own band, overlapping more when it would not fit the width
        const hb = L.hand, room = L.zw - 20, cw = 128, gap = hb && n > 1 ? Math.min(-14, Math.floor((room - n * cw) / (n - 1) / 2)) : -14;
        const box = hb ? ` style="left:${L.zx}px;right:auto;width:${L.zw}px;top:${Math.round(hb.top)}px;bottom:auto;height:${Math.round(hb.h)}px;--hgap:${gap}px"` : '';
        h += `<div class="hand" data-zone="hand"${box}>${P.hand.map((c, i) => { const rot = (i - (n - 1) / 2) * Math.min(4, 30 / Math.max(1, n)); return `<div class="hc ${can.has(c.iid) ? 'can-act' : this.state === 'main' ? 'dim' : ''}" data-k="${c.iid}" data-hand="${c.iid}" style="--r:${rot}deg;--ty:${Math.abs(i - (n - 1) / 2) * 4}px"><div class="lift">${cardHTML(c.card, { w: cw })}</div></div>`; }).join('')}</div>`;
      }
      return h;
    }
    renderChrome() {
      const g = this.g;
      const chip = $('#turnChip');
      const mine = g.active === this.viewPi && this.opts.humans[this.viewPi];
      chip.className = 'turn-chip ' + (mine ? 'mine' : 'theirs');
      chip.textContent = g.phase === 'over' ? 'Game over' : `Turn ${g.turn} · ${mine ? 'Your turn' : g.p(g.active).name}`;
      $$('#phaseDots span').forEach(s => s.classList.toggle('on', s.dataset.p === g.phase));
      const eb = $('#endBtn'), over = g.phase === 'over';
      eb.textContent = over ? 'Results' : 'End Turn';
      eb.disabled = !over && (this.state !== 'main' || !this.acts.some(a => a.kind === 'end'));
      const myLife = g.p(this.viewPi).leader.life;
      this.root.classList.toggle('opp-turn', g.active !== this.viewPi);
      this.root.classList.toggle('danger', myLife <= 5 && g.phase !== 'over');
      if (g.phase !== 'over' && NS.Audio.musicOn) NS.Audio.playTrack(myLife <= 5 || g.p(1 - this.viewPi).leader.life <= 5 ? 'tension' : 'battle');
    }
    highlight(next) { // next: markup that is about to be shown (see sync); without it, the board itself
      const R = next || $('#layer'), q = k => R.querySelector(`[data-k="${k}"]`);
      if (!next) $$('.can-act, .targetable', R).forEach(e => { if (!e.classList.contains('hc')) e.classList.remove('can-act', 'targetable'); });
      if (this.state === 'main') {
        const actors = new Set();
        this.acts.forEach(a => {
          if (a.kind === 'attack') actors.add(a.attacker.uid);
          if (a.kind === 'charAbility') actors.add(a.unit.uid);
          if (a.kind === 'leaderAbility' || a.kind === 'recovery') actors.add(this.g.p(this.viewPi).leader.uid);
          if (a.kind === 'support') actors.add(a.sup.iid);
        });
        actors.forEach(k => { const e = q(k); if (e) e.classList.add('can-act'); });
      }
      if (this.state === 'target') this.targets.forEach(t => { const e = q(t.uid); if (e) e.classList.add('targetable'); });
      if (this.state === 'choose' && this.req && this.req.kind === 'unit') this.req.options.forEach(u => { const e = q(u.uid); if (e) e.classList.add('targetable'); });
      if (!next) this.renderChrome();
    }

    // =====================================================================
    // INPUT
    // =====================================================================
    findUnit(uid) { const g = this.g; return [0, 1].map(i => [g.p(i).leader].concat(g.p(i).chars)).flat().find(u => u.uid === uid); }
    findSup(iid) { const g = this.g; return g.p(0).supports.concat(g.p(1).supports).find(s => s.iid === iid); }
    onHover(e) {
      const g = this.g; if (!g) return;
      // on a touch screen a tap while picking a target is the pick itself: no inspector over the prompt
      if (NS.touch && (this.state === 'target' || (this.state === 'choose' && this.req && this.req.kind === 'unit'))) return hidePreview();
      const hc = e.target.closest('.hc');
      $$('.hc.tilt', this.root).forEach(x => { if (x !== hc) { x.classList.remove('tilt'); const n = x.querySelector('.nc'); if (n) n.style.transform = ''; } });
      if (hc) {
        const n = hc.querySelector('.nc'), r = n.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        hc.classList.add('tilt');
        n.style.transform = `perspective(700px) rotateY(${(px - .5) * 18}deg) rotateX(${(.5 - py) * 14}deg)`;
        n.style.setProperty('--gx', px * 100 + '%'); n.style.setProperty('--gy', py * 100 + '%');
      }
      const lc = e.target.closest('[data-cid]');
      if (lc && NS.Cards.byId[lc.dataset.cid]) return showPreview(NS.Cards.byId[lc.dataset.cid], e, 'From the battle log');
      const hand = e.target.closest('[data-hand]'), unit = e.target.closest('[data-unit]'), sup = e.target.closest('[data-sup]'), pile = e.target.closest('[data-pile^=trash]');
      if (hand) { const c = g.p(this.viewPi).hand.find(x => x.iid === hand.dataset.hand); if (c) return showPreview(c.card, e, this.handHint(c)); }
      const oh = e.target.closest('[data-ohand]');
      if (oh) { const P = g.p(1 - this.viewPi), c = P.hand.find(x => x.iid === oh.dataset.ohand); if (c) return showPreview(c.card, e, `In ${esc(P.name)}'s hand`); }
      if (unit) {
        const u = this.findUnit(unit.dataset.unit);
        if (u) {
          const bits = [];
          if (u.isLeader) bits.push(`<b>Life ${u.life}</b>${u.rested ? ' · rested' : ''}`);
          else bits.push(`Current <b>POW ${g.pow(u)}</b> · <b>DMG ${g.dmg(u)}</b> · HP ${u.card.hp}${u.rested ? ' · <b>rested</b> (can be attacked)' : ''}${u.negated ? ' · effects negated' : ''}`);
          return showPreview(u.card, e, bits.join('<br>'), { pow: g.pow(u), dmg: g.dmg(u) });
        }
      }
      if (sup) { const s = this.findSup(sup.dataset.sup); if (s && g.chain.some(l => l.sup === s)) return showPreview(s.card, e, 'Activated. Waiting to resolve.'); if (s && this.opts.reveal) return showPreview(s.card, e, `Face-down in ${esc(g.p(s.owner).name)}'s Support Area. Activates for <b>${s.card.support.cost}</b> Chakra.`); if (s && s.owner === this.viewPi) return showPreview(s.card, e, `Face-down in your Support Area. Activate for <b>${s.card.support.cost}</b> Chakra.`); }
      if (pile) { const pi = +pile.dataset.pile.split('-')[1]; const t = g.p(pi).trash; if (t.length) return showPreview(t[t.length - 1].card, e, `Trash: ${t.length} cards (${NS.touch ? 'tap' : 'click'} to view)`); }
      const ck = e.target.closest('[data-ck]'); if (ck) { const [cp, ci] = ck.dataset.ck.split('-').map(Number); return showPreview(chakraCard(g, cp, ci, cp === this.viewPi), e, `Face-up Chakra: <b>${g.faceUpChakra(cp)}</b>/5`); }
      if (e.target.closest('[data-k^=SUM]')) return showPreview(summonCard(), e);
      hidePreview();
    }
    handHint(c) {
      if (this.state !== 'main') return '';
      const a = this.acts.filter(x => x.card === c);
      if (!a.length) return '<span style="color:#ff9a8a">No legal action for this card right now.</span>';
      return (NS.touch ? 'Tap' : 'Click') + ' to ' + a.map(x => ({ summon: 'summon', ex: 'EX summon', set: 'set as Support', support: 'activate from hand' }[x.kind])).join(' / ') + '.';
    }
    onClick(e) {
      if (e.target.closest('.popover')) return;
      this.closePop();
      const g = this.g; if (!g) return;
      const pile = e.target.closest('[data-pile^=trash]');
      if (pile) return this.showTrash(+pile.dataset.pile.split('-')[1]);
      if (this.state === 'main') {
        const hand = e.target.closest('[data-hand]');
        if (hand) { const acts = this.acts.filter(a => a.card && a.card.iid === hand.dataset.hand); if (acts.length) return this.pop(acts, e, acts[0].card.card.name, acts[0].card.card); return; }
        const unit = e.target.closest('[data-unit]');
        if (unit) {
          const u = this.findUnit(unit.dataset.unit);
          const acts = this.acts.filter(a => (a.kind === 'attack' && a.attacker === u) || (a.kind === 'charAbility' && a.unit === u) || (u.isLeader && u.owner === this.viewPi && (a.kind === 'leaderAbility' || a.kind === 'recovery')));
          if (acts.length) {
            const menu = [];
            const atk = acts.filter(a => a.kind === 'attack');
            if (atk.length) menu.push({ kind: '_attack', attacker: u, list: atk });
            acts.filter(a => a.kind !== 'attack').forEach(a => menu.push(a));
            return this.pop(menu, e, u.isLeader ? 'Leader' : u.card.name, u.card);
          }
        }
        const sup = e.target.closest('[data-sup]');
        if (sup) { const acts = this.acts.filter(a => a.kind === 'support' && a.sup.iid === sup.dataset.sup); if (acts.length) return this.pop(acts, e, 'Support', acts[0].sup.card); }
      }
      if (this.state === 'target') {
        const unit = e.target.closest('[data-unit]');
        if (unit) {
          const t = this.targets.find(x => x.uid === unit.dataset.unit);
          if (t) { const a = this.pendingAttack.find(x => x.target === t); this.state = 'main'; return this.resolveMain(a); }
          const u = this.findUnit(unit.dataset.unit);
          if (u && u.owner === this.viewPi) return this.hint('Pick one of your opponent\'s cards: the ones glowing red.');
          if (u && !u.isLeader && !u.rested && g.house.attackRestedOnly) return this.hint(`${u.card.name} is standing. Only rested Characters can be attacked.`);
          return this.hint('That card cannot be attacked right now. Pick one glowing red.');
        }
        return this.cancel(); // empty space: back out of the attack
      }
      if (this.state === 'choose' && this.req && this.req.kind === 'unit') {
        const unit = e.target.closest('[data-unit]');
        if (unit) { const u = this.req.options.find(x => x.uid === unit.dataset.unit); if (u) return this.resolveChoice(u); return this.hint('That card is not one of the choices. Pick one glowing red.'); }
      }
    }
    label(a) {
      const g = this.g, P = g.p(this.viewPi);
      switch (a.kind) {
        case 'summon': return ['Summon (rest Summon card)', ''];
        case 'ex': return ['EX Summon (trash requirements)', ''];
        case 'set': return ['Set face-down as Support', ''];
        case 'support': return [`${a.fromHand ? 'Activate from hand' : 'Activate'}: ${a.sup.card.support.name}`, a.sup.card.support.cost];
        case 'leaderAbility': return [NS.LEADER[P.leader.card.id].label, P.leader.card.id === 'N-001' ? 1 : ''];
        case 'recovery': return ['[Recovery] — rest Leader, refill all Chakra', ''];
        case 'charAbility': return [NS.ABILITY[a.unit.card.id].label, ''];
        case '_attack': return ['Attack', ''];
      }
      return [a.kind, ''];
    }
    pop(acts, e, title, card) {
      const pv = document.createElement('div');
      pv.className = 'popover';
      pv.innerHTML = `<div class="pv-title">${esc(title)}</div>` + acts.map((a, i) => { const [l, c] = this.label(a); return `<button data-i="${i}"><span>${esc(l)}</span>${c !== '' ? `<span class="cost">${c}</span>` : ''}</button>`; }).join('') + `<button class="cancel">Cancel</button>`;
      document.body.appendChild(pv);
      // the menu sits just above the clicked card (below it when there is no room); the inspector stays on that card
      const P = $('#preview');
      if (card && !P.classList.contains('show')) showPreview(card, e, '', null, true);
      P._lock = true;
      const src = e.target.closest && e.target.closest('[data-hand],[data-unit],[data-sup]'), r = src ? src.getBoundingClientRect() : { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY, width: 0 };
      const w = pv.offsetWidth, h = pv.offsetHeight, top = r.top - h - 10;
      pv.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))) + 'px';
      pv.style.top = Math.round(top >= 8 ? top : Math.min(window.innerHeight - h - 8, r.bottom + 10)) + 'px';
      pv.addEventListener('click', ev => {
        ev.stopPropagation();
        const b = ev.target.closest('button'); if (!b) return;
        this.closePop();
        if (b.classList.contains('cancel')) return;
        const a = acts[+b.dataset.i];
        NS.Audio.play('click');
        if (a.kind === '_attack') {
          this.state = 'target';
          this.pendingAttack = a.list;
          this.targets = a.list.map(x => x.target);
          this.showPrompt(`Choose a target for ${a.attacker.isLeader ? 'your Leader' : a.attacker.card.name} (${NS.touch ? 'tap anywhere else' : 'right-click'} to cancel)`);
          return this.highlight();
        }
        this.resolveMain(a);
      });
      this.popEl = pv;
    }
    closePop() { if (this.popEl) { this.popEl.remove(); this.popEl = null; hidePreview(true); } }
    cancel() {
      this.closePop();
      if (this.state === 'target') { this.state = 'main'; this.hidePrompt(); this.highlight(); }
      else if (this.state === 'choose' && this.req && this.req.cancel) this.resolveChoice(null); // backing out of a Leader effect or EX summon
    }
    showPrompt(t, optional, onSkip, skipLabel) {
      const p = $('#prompt');
      p.className = 'prompt show';
      p.innerHTML = `<span class="p-lead">${NS.icon('target')} ${esc(t)}</span>${optional ? `<button class="btn small" id="pSkip">${skipLabel || 'Skip'}</button>` : ''}`;
      if (optional) $('#pSkip').onclick = ev => { ev.stopPropagation(); onSkip(); };
      this.updateArrow();
    }
    hidePrompt() { $('#prompt').className = 'prompt'; this.updateArrow(); }
    // a short line under the prompt saying why that click did nothing
    hint(msg) {
      const p = $('#prompt'); if (!p.classList.contains('show')) return this.toast(esc(msg));
      let h = $('.p-hint', p);
      if (!h) { h = document.createElement('span'); h.className = 'p-hint'; p.appendChild(h); }
      h.textContent = msg; p.classList.remove('nudge'); void p.offsetWidth; p.classList.add('nudge');
      clearTimeout(this._hintT); this._hintT = setTimeout(() => { if (h.isConnected) h.remove(); }, 3200);
      NS.Audio.play('pass');
    }
    resolveMain(a) {
      const r = this.mainResolve; this.mainResolve = null;
      this.state = 'idle'; this.acts = []; this.hidePrompt(); this.closePop();
      this.render({ noFlip: true });
      if (r) r(a);
    }
    resolveChoice(v) {
      const r = this.chooseResolve; this.chooseResolve = null; this.chooseClose = null;
      this.state = 'idle'; this.req = null; this.hidePrompt(); this.highlight();
      if (r) r(v);
    }
    // Time ran out (online clock): whatever is being asked is answered with its default. Returns what was done.
    autoResolve() {
      if (this.respDone) { this.respDone(); return 'No response'; }
      if (this.chooseResolve) {
        const q = this.req, cl = this.chooseClose;
        if (cl) cl();
        this.resolveChoice(NS.Net.defaultChoice(q));
        return q.kind === 'mulligan' ? 'Hand kept' : 'Choice made for you';
      }
      if (this.mainResolve) { this.cancel(); this.resolveMain({ kind: 'end' }); return 'Turn ended'; }
      return '';
    }
    // The match was stopped from outside (time, opponent gone): close every open question without answering it
    dismiss() {
      if (this.respClose) this.respClose();
      if (this.chooseClose) this.chooseClose();
      this.closePop(); this.hidePrompt(); this.hideArrow();
      this.mainResolve = this.chooseResolve = this.chooseClose = this.respDone = this.respClose = null;
      this.state = 'idle'; this.acts = []; this.req = null; this.atkUid = null;
    }
    showTrash(pi) {
      const P = this.g.p(pi);
      const close = modal(`<h2>${esc(P.name)} — Trash (${P.trash.length})</h2><div class="cards-row">${P.trash.slice().reverse().map(c => cardHTML(c.card, { w: 150 })).join('') || '<i>Empty</i>'}</div><div class="row-btns"><button class="btn small" id="mc">Close</button></div>`, m => { $('#mc', m).onclick = () => close(); });
    }

    async ensureView(pi, main) {
      if (this.opts.practice) { if (main && this.viewPi !== pi) { this.viewPi = pi; hidePreview(); this.render({ noFlip: true }); } return; }
      if (!this.opts.hotseat || this.viewPi === pi) return;
      hidePreview();
      const h = $('#handoff');
      h.innerHTML = `<h1>${esc(this.g.p(pi).name)}</h1><p style="font-size:18px;color:#ccc">Pass the device — hide your face-down Supports!</p><button class="btn primary" id="hgo" style="text-align:center">Ready ${NS.icon('play')}</button>`;
      h.classList.add('show');
      await new Promise(r => { $('#hgo').onclick = r; });
      h.classList.remove('show');
      this.viewPi = pi;
      this.render({ noFlip: true });
    }

    // a human is being asked something: remember what (for hints), and end a quiet rebuild
    wake(cur) {
      this.cur = cur; this.closeAdvice();
      if (this.quiet) { this.quiet = false; this.render({ noFlip: true }); }
    }
    // Practice: take back the last main-phase action (and everything answered since). The game is rebuilt from the
    // position at the start of that turn and the decisions before the action are played again without animation.
    async undo() {
      const g = this.g;
      if (!g || !this.opts.practice || this.quiet) return;
      if (g.over) return this.toast('The game is over. Start a new one from the menu.');
      const here = g.log.length, marks = this.marks.filter(m => m < here);
      if (!marks.length) return this.toast('Nothing to undo yet');
      const target = marks[marks.length - 1], log = g.log.slice(0, target);
      const base = this.snaps.filter(x => x.at <= target).pop() || null;
      this.marks = marks.slice(0, -1);
      this.snaps = this.snaps.filter(x => base && x.at <= base.at);
      this.dismiss(); this.hideArrow(); g.abort();
      const ng = new NS.Game(Object.assign({}, g.opts, { ui: this, replay: base ? log.slice(base.at) : log.slice() }));
      if (base) ng.log = log.slice(0, base.at);
      this.quiet = true;
      this.setGame(ng); NS.Screens.setGame(ng, this);
      const d = document.createElement('div'); d.className = 'sys'; d.textContent = '— Undone: back to before the last action —';
      const lb = $('#logBody'); if (lb) { lb.appendChild(d); lb.scrollTop = lb.scrollHeight; }
      NS.Audio.play('pass');
      (base ? ng.resume(JSON.parse(JSON.stringify(base.s)), log.slice(base.at)) : ng.start()).catch(() => { });
    }
    // Practice: ask the Hokage bot what it would do at the decision in front of you
    async hintMove() {
      const c = this.cur, g = this.g;
      if (!g || !c || g.over || !NS.AZ || !NS.AZ.advise) return;
      const id = this.adviceId = (this.adviceId || 0) + 1;
      this.showAdvice({ pending: true });
      const r = await NS.AZ.advise(g, c.kind, c.pi, c.x, 1500);
      if (id !== this.adviceId || this.cur !== c) return;
      if (!r) return this.showAdvice({ error: 'The Hokage bot could not run in this browser.' });
      this.showAdvice({ res: r, cur: c, act: c.kind === 'main' && this.state === 'main' ? a => { this.closeAdvice(); this.resolveMain(a); } : null });
    }
    // a readable name for one option of a decision
    optLabel(cur, o) {
      const g = this.g, pi = cur.pi, nm = u => (u.isLeader ? `${g.p(u.owner).name}'s Leader` : u.card.name) + (u.owner !== pi && !u.isLeader ? ' (opponent)' : '');
      if (cur.kind === 'main') {
        const a = o; if (!a) return 'End turn';
        switch (a.kind) {
          case 'summon': return `Summon ${a.card.card.name}`;
          case 'ex': return `EX summon ${a.card.card.name}`;
          case 'set': return `Set ${a.card.card.name} face-down`;
          case 'support': return `${a.sup.card.support.name} (${a.sup.card.name}${a.fromHand ? ', from hand' : ''})`;
          case 'leaderAbility': return `Leader: ${NS.LEADER[g.p(pi).leader.card.id].label}`;
          case 'recovery': return 'Recovery (refill Chakra)';
          case 'charAbility': return `${a.unit.card.name}: ${NS.ABILITY[a.unit.card.id].label}`;
          case 'attack': return `${nm(a.attacker)} attacks ${nm(a.target)}`;
          case 'end': return 'End turn';
        }
        return a.kind;
      }
      if (cur.kind === 'respond') return o ? `${o.card.support.name} (${o.card.name})` : 'No response';
      if (o == null) return 'None';
      if (o === 'keep') return 'Keep hand';
      if (o === 'mulligan') return 'Mulligan';
      if (typeof o === 'object' && (o.uid || o.isLeader)) return nm(o);
      if (typeof o === 'object' && o.card) return o.card.name;
      return String(o);
    }
    // the advice panel: o = { pending } | { error } | { res, cur, act, played }
    showAdvice(o) {
      let el = $('#advice');
      if (!el) { el = document.createElement('div'); el.id = 'advice'; el.className = 'advice'; document.body.appendChild(el); }
      const head = (t, w) => `<div class="adv-head">${NS.icon('bulb')}<span>${t}</span>${w != null ? `<em title="The bot's estimate for this option">Win chance ${Math.round(w * 100)}%</em>` : ''}<button class="adv-x" aria-label="Close">${NS.icon('close')}</button></div>`;
      if (o.pending) el.innerHTML = head('The Hokage bot is thinking…') + '<div class="adv-wait"><i></i><i></i><i></i></div>';
      else if (o.error) el.innerHTML = head(esc(o.error));
      else {
        const { res, cur } = o, top = res.cands[0], merged = [];
        for (const c of res.cands) { const l = this.optLabel(cur, c.ret), m = merged.find(x => x.label === l); if (m) { m.share += c.share; m.rets.push(c.ret); } else merged.push({ label: l, share: c.share, rets: [c.ret] }); }
        merged.sort((a, b) => b.share - a.share);
        const rows = merged.slice(0, 4), playedIdx = o.played !== undefined ? merged.findIndex(c => c.rets.includes(o.played)) : -1;
        el.innerHTML = head(res.cands.length < 2 ? 'Only one choice here' : 'The Hokage bot would play', top && top.win)
          + `<div class="adv-list">${rows.map((c, i) => `<div class="adv-row ${i === 0 ? 'top' : ''} ${i === playedIdx ? 'played' : ''}"><i style="width:${(c.share * 100).toFixed(1)}%"></i><span>${esc(c.label)}</span><em>${Math.round(c.share * 100)}%</em></div>`).join('')}</div>`
          + (o.played !== undefined ? `<div class="adv-played">${playedIdx === 0 ? `${NS.icon('check')} The move played was the bot's first choice.` : `Played: <b>${esc(this.optLabel(cur, o.played))}</b>${playedIdx > 0 ? ` (${Math.round(merged[playedIdx].share * 100)}%)` : ' (the bot did not consider it)'}`}</div>` : '')
          + (o.act && top && res.cands.length > 1 ? `<div class="adv-foot"><button class="btn small primary" id="advDo">Play it</button><small>${res.sims ? res.sims.toLocaleString() + ' simulations' : ''}</small></div>` : '');
        const b = $('#advDo', el); if (b) b.onclick = () => o.act(merged[0].rets[0]);
      }
      $('.adv-x', el).onclick = () => this.closeAdvice();
      el.classList.add('show');
    }
    closeAdvice() { this.adviceId = (this.adviceId || 0) + 1; const el = $('#advice'); if (el) el.classList.remove('show'); }

    // ---------------- human controller ----------------
    controllerFor(pi) {
      const ui = this;
      return {
        async takeMain(g, p, acts) {
          ui.wake({ kind: 'main', pi: p, x: acts });
          if (ui.opts.practice && ui.marks[ui.marks.length - 1] !== g.log.length) ui.marks.push(g.log.length);
          await ui.ensureView(p, true);
          ui.state = 'main'; ui.acts = acts;
          ui.render({ noFlip: true });
          return new Promise(res => { ui.mainResolve = res; });
        },
        async respond(g, p, win) {
          ui.wake({ kind: 'respond', pi: p, x: win });
          await ui.ensureView(p);
          return ui.responseModal(win);
        },
        async choose(g, req) {
          ui.wake({ kind: 'choose', pi: req.player, x: req });
          await ui.ensureView(req.player);
          return ui.humanChoose(req);
        },
      };
    }
    // A choice window with the eye button: it tucks the window away behind a small pill so the whole board (trash piles
    // included) can be inspected, and the pill brings it back. o.cls: window style; o.label: the pill's button;
    // o.pill: extra markup above it; o.skip: { text, fn } for a second pill button. Returns close(), which also drops the pill.
    peekModal(html, onMount, o) {
      o = o || {};
      let close = null, pill = null;
      const drop = () => { if (pill) { pill.remove(); pill = null; } };
      const show = () => {
        drop();
        close = modal(`<button class="resp-eye" title="Hide this window to look at the board">${NS.icon('eye')}</button>${html}`, m => {
          $('.resp-eye', m).onclick = hide;
          if (onMount) onMount(m);
        }, o.cls);
      };
      const hide = () => {
        if (close) { close(); close = null; }
        hidePreview(true);
        pill = document.createElement('div');
        pill.className = 'resp-pill';
        pill.innerHTML = `${o.pill || ''}<button class="rp-show">${NS.icon('eyeOff')}<span>${o.label || 'Show choice'}</span></button>${o.skip ? `<button class="rp-skip">${o.skip.text}</button>` : ''}`;
        pill.querySelector('.rp-show').onclick = e => { e.stopPropagation(); NS.Audio.play('click'); show(); };
        if (o.skip) pill.querySelector('.rp-skip').onclick = e => { e.stopPropagation(); o.skip.fn(); };
        document.body.appendChild(pill);
      };
      show();
      return () => { drop(); if (close) { close(); close = null; } };
    }
    responseModal(win) {
      const g = this.g;
      let ctx;
      if (win.kind === 'attack') {
        const a = win.attack;
        ctx = a.pi === this.viewPi ? `Your ${esc(g.unitName(a.attacker))} is attacking ${esc(g.unitName(a.target))}. Use a [Quick] Support?` : `<b style="color:#ff6a6a">${esc(g.unitName(a.attacker))}</b> attacks your <b>${esc(g.unitName(a.target))}</b> (${a.target.isLeader ? `${g.dmg(a.attacker)} damage` : `${g.pow(a.attacker)} POW vs ${a.target.card.hp} HP`}). Respond with a Support?`;
      } else if (win.kind === 'summon') ctx = 'Your opponent summoned a Character. Cut in with a [Quick] Support?';
      else if (win.kind === 'effect') ctx = 'Your opponent activated an effect. Cut in with a [Quick] Support?';
      else ctx = `Opponent activated <b style="color:#ffb86a">${esc(win.link.sup.card.support.name)}</b> (${esc(win.link.sup.card.name)}). Respond?`;
      NS.Audio.play('edge');
      return new Promise(res => {
        let close;
        this.render({ noFlip: true }); // activated Supports show face-up on the board while you decide
        const trig = win.kind === 'support' ? win.link.sup.card : null;
        const trigHTML = trig ? `<div class="resp-trig">${cardHTML(trig, { w: 86 })}<span>Opponent's card<br><b>${esc(trig.support.name)}</b><br><i>hover to read</i></span></div>` : '';
        const P = g.p(this.viewPi), anyHand = win.options.some(s => P.hand.includes(s));
        const zone = s => { const h = P.hand.includes(s), slot = P.supports.indexOf(s) + 1; return { k: h ? 'hand' : 'sup', t: h ? 'From hand' : 'Support Area', note: h ? 'This copy is in your <b>hand</b>.' : `This copy is face-down in your <b>Support Area</b>${slot ? ` (slot ${slot})` : ''}.` }; };
        let open = true;
        const done = v => { if (!open) return; open = false; this.respDone = null; close(); res(v); };
        this.respDone = () => done(win.noSkip ? win.options[0] : null); // out of time (online clock)
        this.respClose = () => { if (!open) return; open = false; this.respDone = null; close(); };
        close = this.peekModal(`<h2>${win.kind === 'attack' ? (win.attack.pi === this.viewPi ? 'Your Attack' : 'Incoming Attack!') : win.kind === 'support' ? 'Support Activated!' : 'Support Cut-in'}</h2><p>${ctx}</p>${trigHTML}<div class="cards-row">${win.options.map((s, i) => { const z = zone(s); return `<div class="pickable" data-i="${i}" data-note="${esc(z.note)}">${cardHTML(s.card, { w: 170 })}${anyHand ? `<div class="lbl src z-${z.k}">${z.t}</div>` : ''}<div class="lbl">${esc(s.card.support.name)} · ${s.card.support.cost} Chakra<br><span class="tim">${esc(NS.TIMING[s.card.support.timing])}</span></div></div>`; }).join('')}</div><div class="row-btns">${win.noSkip ? '' : '<button class="btn" id="noResp">No response</button>'}</div>`, m => {
          $$('.pickable', m).forEach(b => b.onclick = () => { NS.Audio.play('click'); done(win.options[+b.dataset.i]); });
          const nr = $('#noResp', m); if (nr) nr.onclick = () => done(null);
        }, { cls: 'resp', label: 'Show response', pill: trigHTML, skip: win.noSkip ? null : { text: 'No response', fn: () => done(null) } });
      });
    }
    humanChoose(req) {
      return new Promise(res => {
        this.chooseResolve = res;
        this.req = req;
        if (req.kind === 'unit') {
          this.state = 'choose';
          this.showPrompt(req.prompt + (req.cancel ? ` (${NS.touch ? 'tap anywhere else' : 'right-click'} to cancel)` : ''), req.optional || req.cancel, () => this.resolveChoice(null), req.cancel && !req.optional ? 'Cancel' : 'Skip');
          this.highlight();
          return;
        }
        this.state = 'modal';
        if (req.kind === 'mulligan') {
          const close = this.chooseClose = this.peekModal(`<h2>Opening Hand</h2><p>${esc(req.prompt)}</p><div class="cards-row">${this.g.p(req.player).hand.map(c => cardHTML(c.card, { w: 170 })).join('')}</div><div class="row-btns"><button class="btn primary" data-v="keep">Keep</button><button class="btn" data-v="mulligan">Mulligan</button></div>`, m => {
            $$('button[data-v]', m).forEach(b => b.onclick = () => { close(); this.resolveChoice(b.dataset.v); });
          }, { label: 'Show hand' });
          return;
        }
        if (req.kind === 'card') {
          const Q = this.g.p(req.player);
          const from = c => Q.trash.includes(c) ? ['trash', 'From trash'] : Q.deck.includes(c) ? ['deck', 'From deck'] : Q.hand.includes(c) ? ['hand', 'From hand'] : ['', ''];
          const close = this.chooseClose = this.peekModal(`<h2>${esc(req.title || 'Choose a Card')}</h2><p>${esc(req.prompt)}</p><div class="cards-row">${req.options.map((c, i) => { const [k, t] = from(c); return `<div class="pickable" data-i="${i}"${k ? ` data-note="This copy is in your <b>${k}</b>."` : ''}>${cardHTML(c.card, { w: 170 })}${t ? `<div class="lbl src z-${k}">${t}</div>` : ''}</div>`; }).join('')}</div><div class="row-btns">${req.pickLabel ? `<button class="btn primary" id="pk">${esc(req.pickLabel)}</button>` : ''}${req.optional ? `<button class="btn" id="sk">${esc(req.skipLabel || 'Skip')}</button>` : ''}</div>`, m => {
            $$('.pickable', m).forEach(b => b.onclick = () => { close(); this.resolveChoice(req.options[+b.dataset.i]); });
            const sk = $('#sk', m); if (sk) sk.onclick = () => { close(); this.resolveChoice(null); };
            const pk = $('#pk', m); if (pk) pk.onclick = () => { close(); this.resolveChoice(req.options[0]); };
          }, { label: 'Show choice' }); // no Skip on the tab: it sat right under Show choice, and a misclick lost the effect
          return;
        }
        this.resolveChoice(req.optional ? null : req.options[0]);
      });
    }

    // =====================================================================
    // EVENTS → ANIMATION
    // =====================================================================
    center(el) { return NS.FX.centerOf(el); }
    fxj() { return !!(NS.FXJ && NS.FXGL && NS.FXGL.ready()); }
    // A card effect's own animation, played when the effect resolves: after its targets are chosen and before the result is applied
    async jutsu(d, g) {
      if (d.id === 'N-005') { this.sumFx = 'toad'; return; } // Gamabunta and Manda: the card they summon arrives by Summoning Jutsu
      if (d.id === 'N-022') { this.sumFx = 'snake'; return; }
      if (!this.fxj()) return;
      const J = NS.FXJ, u = this.sc() * .8, st = $('#stage').getBoundingClientRect(), mine = d.player === this.viewPi;
      const cen = { x: st.left + st.width / 2, y: st.top + st.height / 2 };
      const se = (d.src && this.el(d.src.uid)) || (d.sup && this.el(d.sup.iid)), from = se ? this.center(se) : { x: cen.x, y: mine ? st.bottom - 120 : st.top + 120 };
      const els = (d.targets || []).map(x => this.el(x.uid)).filter(Boolean), pts = els.map(e => this.center(e)), to = pts[0];
      const struck = (el, f) => { if (el && el.isConnected) el.animate([{ filter: 'brightness(2.6)' }, { filter: f || 'brightness(.35)' }], { duration: 260 * S(), fill: 'forwards' }); }; // stays marked until it is K.O.'d
      let r = null;
      switch (d.id) {
        case 'N-015': case 'N-004': if (!pts.length) break; r = d.id === 'N-015' ? J.chidoriStream(from, pts, u) : J.rasengan(from, pts, cen, u); if (r) { await wait(r.hit); els.forEach(e => struck(e)); await wait(240); } break;
        case 'N-017': if (!pts.length) break; r = J.shadowSnake(from, pts, u); if (r) { for (let i = 0; i < els.length; i++) { await wait(i ? r.gap : r.hit); NS.FX.shake(8); struck(els[i], 'brightness(.4) hue-rotate(240deg)'); } await wait(320); } break;
        case 'N-010': case 'N-014': if (!to) break; r = d.id === 'N-010' ? J.airPalm(from, to, u) : J.chidori(from, to, u); if (r) { await wait(r.hit); struck(els[0]); await wait(240); } break;
        case 'N-020': if (!to) break; r = J.innerSakura(from, to, cen, u); if (r) await wait(r.hit + 80); break;
        case 'N-009': case 'N-016': { // the opposing support that is being negated
          const le = d.link && this.el(d.link.sup.iid), tp = le ? this.center(le) : { x: cen.x, y: mine ? st.top + st.height * .3 : st.top + st.height * .7 };
          r = d.id === 'N-009' ? J.lightningBlade(from, tp, u) : J.kotoAmatsukami(from, tp, u);
          if (r) { await wait(r.hit); if (le && le.isConnected) le.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(.4) grayscale(1)' }], { duration: 320 * S(), fill: 'forwards' }); await wait(d.id === 'N-009' ? 300 : 520); }
          break;
        }
        case 'N-002': if (!to) break; r = J.expansion(to, u); if (r) { els[0].animate([{ scale: 1 }, { scale: 1.5, offset: .3 }, { scale: 1.3, offset: .75 }, { scale: 1 }], { duration: 1100 * S(), easing: 'ease-out' }); await wait(560); } break;
        case 'N-021': if (!to) break; r = J.waterTransform(from, to, u); if (r) await wait(r.hit); break;
        case 'N-018': if (!to) break; r = J.biteMe(from, to, u); if (r) await wait(r.hit - 200); break;
        case 'N-001': if (!to) break; r = J.chakraShare(from, to, u); if (r) await wait(r.hit); break;
        case 'N-012': { const dk = $(`[data-pile="deck-${d.player}"]`); if (!dk) break; r = J.foresight(this.center(dk), u); if (r) await wait(r.hit); break; }
        case 'N-011': if (!pts.length) break; r = J.formation(pts, d.targets.filter(x => this.el(x.uid)).map(x => ({ 'Ino Yamanaka': '猪', 'Shikamaru Nara': '鹿', 'Choji Akimichi': '蝶' })[x.card.name]), u); if (r) await wait(r.hit); break;
        case 'N-003': this.sumFx = 'clone'; r = J.crossSeal(from, u); if (r) await wait(r.hit); break;
      }
    }
    // Minato: Flying Thunder God the first time in a turn that he has the 10 power that gives him [Rush]
    async minato(g) {
      if (!this.fxj()) return;
      this.ftg = this.ftg || new Set();
      for (const m of g.p(g.active).chars) {
        if (m.card.id !== 'N-007' || m.negated || this.ftg.has(m.uid) || g.pow(m) < 10) continue;
        this.ftg.add(m.uid);
        const el = this.el(m.uid); if (!el) continue;
        const c = this.center(el), st = $('#stage').getBoundingClientRect(), u = this.sc() * .8, dx = c.x > st.left + st.width / 2 ? -230 : 230;
        const r = NS.FXJ.thunderGod(c, { x: c.x + dx * u, y: Math.min(st.bottom - 60, c.y + 150 * u) }, u); if (!r) return;
        await wait(r.out);
        const hide = el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: (r.back - r.out) * S(), fill: 'forwards' });
        await wait(r.back - r.out); hide.cancel();
        if (el.isConnected) el.animate([{ filter: 'brightness(3)' }, { filter: 'none' }], { duration: 260 * S() });
        NS.FX.floatText(c.x, c.y - 40, 'RUSH', '#ffe066', 34, 'pow', '飛雷神');
        await wait(380);
      }
    }
    async onEvent(type, d, g) {
      this.noteCards(d);
      if (this.quiet) { this.tally(type, d); return; } // rebuilding the position after an undo
      const snd = n => NS.Audio.play(n);
      const mine = pi => pi === this.viewPi;
      if (this.opts.replay) await this.opts.replay.gate(type, g);
      this.tally(type, d);
      switch (type) {
        case 'coin': this.render({ noFlip: true }); snd('taiko'); await NS.FX.banner(esc(g.p(d.player).name), 'goes first', { hold: 1000 }); break;
        case 'dealt': this.render(); snd('draw'); await wait(400); break;
        case 'mulligan': this.render(); break;
        case 'turn': {
          this.ftg = new Set(); this.sumFx = null;
          this.render({ noFlip: true });
          if (g.p(d.player).turns <= 1 && !g.house.firstRoundAttacks && this.opts.humans[d.player] && d.player === this.viewPi) setTimeout(() => this.toast('First turn: neither player can attack on their first turn, even with Rush'), 900 * S());
          snd('taiko');
          if (mine(d.player) && this.opts.humans[d.player]) NS.Audio.jingle('turn');
          await NS.FX.banner(mine(d.player) && this.opts.humans[d.player] ? 'Your Turn' : `${esc(g.p(d.player).name)}'s Turn`, `Turn ${d.turn}`, { hold: 750, cls: mine(d.player) ? '' : 'blue' });
          await this.minato(g);
          break;
        }
        case 'refresh': this.render(); await wait(250); break;
        case 'draw': {
          if (d.silent) break;
          this.render();
          snd('draw');
          const el = this.el(d.card.iid), from = $(`[data-pile="deck-${d.player}"]`);
          if (el && from) { const a = this.center(from), b = this.center(el); el.animate([{ transform: `translate(${(a.x - b.x) / this.sc()}px,${(a.y - b.y) / this.sc()}px) scale(.6)`, opacity: .3 }, { opacity: 1 }], { duration: 420 * S(), easing: 'cubic-bezier(.3,.8,.3,1)', composite: 'add' }); }
          await wait(200);
          break;
        }
        case 'phase': this.render({ noFlip: true }); break;
        case 'summonCard': this.render(); snd('card'); await wait(200); break;
        case 'summon': {
          this.render();
          const el = this.el(d.unit.uid);
          const sf = this.sumFx; this.sumFx = null;
          if (el && sf && this.fxj()) { // summoned by a card effect: it arrives the way that effect brings it in
            const c = this.center(el), r = sf === 'clone' ? NS.FXJ.poof(c, this.sc() * .8) : NS.FXJ.summonSeal(c, this.sc() * .8, sf === 'snake');
            if (r) { const hide = el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: r.hit * S(), fill: 'forwards' }); await wait(r.hit); hide.cancel(); if (el.isConnected) el.animate([{ transform: 'scale(.6)', filter: 'brightness(3)' }, { transform: 'none', filter: 'none' }], { duration: 300 * S(), easing: 'cubic-bezier(.2,1.3,.4,1)' }); await wait(520); break; }
          }
          // signature summon (WebGL light layer); falls through to the standard seal when unavailable
          if (el && NS.FXGL && NS.FXGL.has(d.unit.card)) { const fxp = NS.FXGL.summon(d.unit.card, el); if (fxp) { await fxp; if (d.ex && NS.settings.cutins) await NS.FX.cutIn({ title: d.unit.card.name, sub: 'EX Summon', color: '#ffd23a', artStyle: portraitCSS(d.unit.card), side: mine(d.player) ? 'left' : 'right', hold: 1000 }); await wait(260); break; } }
          if (el) {
            el.animate([{ transform: 'translateY(-60px) scale(1.4)', opacity: 0, filter: 'brightness(3)' }, { transform: 'none', opacity: 1, filter: 'none' }], { duration: 480 * S(), easing: 'cubic-bezier(.2,1.3,.4,1)' });
            const c = this.center(el);
            NS.FX.summonSeal(c.x, c.y + 50, { traits: d.unit.card.traits, gold: d.ex });
            NS.FX.shock(c.x, c.y, { color: d.ex ? '255,210,60' : '255,150,60', max: d.ex ? 240 : 140 });
            if (d.ex) { NS.FX.sparks(c.x, c.y, { colors: ['#fff', '#ffe27a', '#ffb347'], count: 50, speed: 11 }); NS.FX.chroma(160); }
            if (d.ex) { NS.FX.pillar(c.x, c.y + 80, '#ffd23a'); NS.FX.punch(c.x, c.y, 0.05); }
          }
          snd('seal'); snd('hit');
          if (d.ex && NS.settings.cutins) {
            NS.FX.flash('#ffb347'); NS.FX.shake(12);
            await NS.FX.cutIn({ title: d.unit.card.name, sub: 'EX Summon', color: '#ffd23a', artStyle: portraitCSS(d.unit.card), side: mine(d.player) ? 'left' : 'right', hold: 1000 });
          }
          await wait(d.ex ? 300 : 350);
          break;
        }
        case 'tribute': {
          const el = this.el(d.unit.uid);
          if (el) { const c = this.center(el); NS.FX.chakra(c.x, c.y, { color: '#b86aff', count: 40 }); el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.6) translateY(-30px)', filter: 'brightness(3) hue-rotate(200deg)' }], { duration: 450 * S(), fill: 'forwards' }); }
          snd('chakra');
          await wait(420);
          break;
        }
        case 'set': { // Seal Stamp: the card lifts out of the hand, is pressed onto its slot, and a sealing ring spreads under it
          const src = this.el(d.sup.iid), from = src ? this.center(src) : null; // still in the hand until the redraw
          this.render();
          const el = this.el(d.sup.iid);
          snd('hidden');
          if (el) {
            el.getAnimations().forEach(a => a.cancel()); // drop the redraw's own slide so the slot is measured where it really is
            const c = this.center(el), sc = this.sc() || 1, f = from || { x: c.x, y: c.y + (mine(d.player) ? 300 : -300) * sc };
            const [dx, dy] = this.local(el, (f.x - c.x) / sc, (f.y - c.y) / sc), [lx, ly] = this.local(el, 0, -30);
            el.style.zIndex = 40;
            el.animate([{ transform: `translate(${dx}px,${dy}px)`, opacity: from ? 1 : 0 }, { transform: `translate(${lx}px,${ly}px) scale(1.5)`, opacity: 1, offset: .75, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'none' }], { duration: 480 * S(), easing: 'cubic-bezier(.4,0,.2,1)' });
            await wait(480);
            el.style.zIndex = '';
            if (!(NS.FXGL && NS.FXGL.seal && NS.FXGL.seal(c, sc * 76 / 128))) NS.FX.smoke(c.x, c.y, { count: 8, color: '#888' });
            NS.FX.shake(4);
            await wait(160);
          } else await wait(300);
          break;
        }
        case 'supportFlip': {
          const el = this.el(d.sup.iid);
          this.lastSup = d.sup.card.id;
          let shown = null;
          snd('reveal');
          shown = await this.handReveal(d, g);
          if (!d.fromHand && el && el.isConnected) { el.innerHTML = cardHTML(d.sup.card, { w: 76 }); el.style.visibility = ''; } // back in its slot, face-up
          if (el || shown) {
            const from = shown || this.center(el);
            let to = from;
            if (d.attack && d.attack.attacker) { const ae = this.el(d.attack.attacker.uid); if (ae) to = this.center(ae); }
            else if (['N-004', 'N-015'].includes(d.sup.card.id)) { const r = $('#stage').getBoundingClientRect(); to = { x: r.left + r.width * .48, y: r.top + r.height * .39 }; }
            if (d.sup.card.id === 'N-018') { const le = this.el(g.p(d.player).leader.uid); if (le) to = this.center(le); }
            // Shikamaru's Checkmate plays when the attack is interrupted, so his old shadow effect is only the Low FX fallback
            // these play once the effect resolves and its targets are known (see 'jutsu'); the old effects here are the Low FX fallback
            const later = d.sup.card.id === 'N-006' || (this.fxj() && ['N-004', 'N-015', 'N-017', 'N-010', 'N-020', 'N-009', 'N-016', 'N-002', 'N-021', 'N-018'].includes(d.sup.card.id));
            const own = later || (d.sup.card.id === 'N-008' && d.attack && NS.FXGL && NS.FXGL.has(d.sup.card));
            if (!own) { const ms = NS.FX.jutsuFX(d.sup.card.id, d.sup.card.id === 'N-018' ? to : from, to); await wait(ms); }
          }
          await wait(150);
          break;
        }
        case 'jutsu': { // a technique aimed at chosen cards, played after the choice and before they are K.O.'d
          if (d.id !== 'N-006') { await this.jutsu(d, g); break; }
          const se = this.el(d.sup.iid), st = $('#stage').getBoundingClientRect(), from = se ? this.center(se) : { x: st.left + st.width / 2, y: mine(d.player) ? st.bottom - 120 : st.top + 120 };
          const els = d.targets.map(u => this.el(u.uid)).filter(Boolean), pts = els.map(e => this.center(e));
          if (!pts.length) break;
          const jet = NS.FXGL && NS.FXGL.flameJet ? NS.FXGL.flameJet(from, pts, this.sc() * 120 / 140) : null;
          for (let i = 0; i < els.length; i++) {
            if (jet) await wait(i ? jet.gap : jet.hit); else { NS.FX.fireball(from.x, from.y, pts[i].x, pts[i].y); snd('fire'); await wait(650); }
            NS.FX.shake(9);
            if (els[i].isConnected) els[i].animate([{ filter: 'brightness(2.6)' }, { filter: 'brightness(.3) sepia(.6)' }], { duration: 260 * S(), fill: 'forwards' }); // scorched until it is K.O.'d
          }
          await wait(jet ? 340 : 200);
          break;
        }
        case 'supportEnd': this.render(); await wait(200); break;
        case 'chakra': {
          if (d.amount < 0) {
            snd('chakra');
            // the newly spent cards are the lowest-numbered face-down ones; they are spent from the right
            const P = g.p(d.player), first = P.chakra.indexOf(false), cards = [];
            for (let i = Math.min(4, first - d.amount - 1); i >= first && first >= 0; i--) { const e = this.root.querySelector(`[data-ck="${d.player}-${i}"]`); if (e) { const r = e.getBoundingClientRect(); cards.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }); } }
            const dest = () => (d.to && this.el(d.to)) || this.el(P.leader.uid), te = dest();
            const st = cards.length && te && NS.FXGL && NS.FXGL.chakra ? NS.FXGL.chakra(cards, this.center(te)) : null;
            if (st) { // chakra streams from the spent cards into the card being paid for
              await wait(140); this.render({ noFlip: true });
              await wait(st.hit - 140 + (cards.length - 1) * st.gap);
              const t2 = dest(); if (t2) t2.animate([{ filter: 'brightness(1.75) saturate(1.3)' }, { filter: 'none' }], { duration: 420 * S(), easing: 'ease-out' });
              await wait(160);
              break;
            }
            this.render({ noFlip: true });
            cards.forEach(c => NS.FX.burst(c.x, c.y, { colors: ['#f07c14', '#ffd23a'], count: 10, speed: 3 }));
          } else this.render({ noFlip: true });
          await wait(220);
          break;
        }
        case 'recovery': {
          this.render();
          const el = this.el(g.p(d.player).leader.uid);
          if (el) { const c = this.center(el); NS.FX.chakra(c.x, c.y, { color: '#f07c14', count: 70 }); NS.FX.shock(c.x, c.y, { color: '255,170,60', max: 220 }); NS.FX.sparks(c.x, c.y, { colors: ['#ffe27a', '#ffb347'], count: 30, speed: 8 }); }
          for (let i = 0; i < 5; i++) { const e = this.root.querySelector(`[data-ck="${d.player}-${i}"]`); if (e) e.animate([{ transform: 'rotateY(180deg)' }, { transform: 'none' }], { duration: 500 * S(), delay: i * 70 * S() }); }
          snd('upgrade');
          await NS.FX.banner('Recovery', 'All Chakra restored', { hold: 700 });
          break;
        }
        case 'buff': {
          this.render({ noFlip: true });
          const el = this.el(d.unit.uid);
          if (el) { const c = this.center(el); NS.FX.floatText(c.x, c.y - 40, d.text, '#ffd23a', 34, 'pow', '強化'); el.animate([{ filter: 'brightness(1.9) saturate(1.35)' }, { filter: 'none' }], { duration: 460, easing: 'ease-out' }); }
          snd('power');
          await wait(420);
          await this.minato(g);
          break;
        }
        case 'attack': {
          const a = this.el(d.attacker.uid), t = this.el(d.target.uid);
          this.atkUid = d.attacker.uid; // marks the attacker; it turns to rested as soon as the attack is declared
          this.render({ noFlip: true });
          const a2 = this.el(d.attacker.uid);
          const t2 = this.el(d.target.uid);
          let label, kind = '';
          if (d.target.isLeader) label = `${NS.icon('swords')} <b>${g.dmg(d.attacker)} DMG</b> ${NS.icon('arrow')} Leader`;
          else { const pw = g.pow(d.attacker), hp = g.hpLeft(d.target); kind = pw >= hp ? 'lethal' : 'weak'; label = `${NS.icon('swords')} POW <b>${pw}</b> vs HP <b>${hp}</b> ${NS.icon('arrow')} ${pw >= hp ? '<b class="ko">K.O.</b>' : `${NS.icon('shield')} survives`}`; }
          if (a2 && t2) {
            // turn from standing to rested as a wind-up instead of snapping sideways
            const tf = getComputedStyle(a2).transform;
            if (tf && tf !== 'none') { a2.style.zIndex = 40; await a2.animate([{ transform: 'none' }, { transform: tf + ' scale(1.1)', offset: .7 }, { transform: tf }], { duration: 280 * S(), easing: 'cubic-bezier(.3,.7,.3,1)' }).finished.catch(() => { }); a2.style.zIndex = ''; }
            const p = this.center(a2);
            this.showArrow(d.attacker, d.target, label, kind);
            t2.classList.add('targeted');
            NS.FX.floatText(p.x, p.y - 60, 'ATTACK!!', '#ff5a3a', 42, 'dmg', '攻撃');
            NS.FX.speedLines(500, '#ffffff');
            snd('whoosh');
            await this.lunge(a2, t2, 0.45);
          }
          void a;
          await wait(200);
          break;
        }
        case 'interrupted': {
          if (this.lastSup === 'N-008' && NS.FXGL && NS.FXGL.checkmate) { // Shadow Possession: a shogi piece lands in the attacker's path
            const ae = this.el(d.attack.attacker.uid), te = this.el(d.attack.target.uid);
            const sh = g.p(1 - d.attack.attacker.owner).chars.filter(u => u.card.id === 'N-008').pop(), se = sh && this.el(sh.uid);
            if (ae && te) {
              const a = this.center(ae), tg = this.center(te), land = NS.FXGL.checkmate(a, tg, se ? this.center(se) : null, ae.getBoundingClientRect().width / 150);
              if (land) {
                // the attacker charges while the piece falls, then is thrown back to its slot when it lands
                const sc = this.sc() || 1, [ux, uy] = this.local(ae, (tg.x - a.x) / sc, (tg.y - a.y) / sc), mv = (f, rot, s) => `translate(${ux * f}px,${uy * f}px) rotate(${rot}deg) scale(${s})`;
                ae.style.zIndex = 40;
                ae.animate([{ transform: mv(0, 0, 1) }, { transform: mv(.36, 0, 1.12), offset: .3, easing: 'cubic-bezier(.2,.9,.3,1)' }, { transform: mv(-.16, 16, 1.04), offset: .5 }, { transform: mv(.04, -6, 1), offset: .74 }, { transform: mv(0, 0, 1) }], { duration: land / .3 * S(), easing: 'cubic-bezier(.5,0,.8,.4)', composite: 'add' }).finished.catch(() => { }).then(() => { ae.style.zIndex = ''; });
                await wait(land);
                this.hideArrow(); NS.FX.shake(11);
                await wait(land / .3 - land);
              }
            }
          }
          this.lastSup = null;
          this.hideArrow();
          { const te = this.el(d.attack.target.uid); this.outcome(te, 'INTERRUPTED', 'blocked'); }
          NS.FX.shake(6);
          await NS.FX.banner('Attack Cancel!!', 'Interrupted by a Support', { hold: 800, cls: 'red' });
          this.atkUid = null;
          this.render();
          break;
        }
        case 'hit': {
          const a = this.el(d.attacker.uid), t = this.el(d.target.uid);
          this.hideArrow();
          if (a && t) { this.afterimages(a, t); await this.lunge(a, t, 0.8, true); }
          this.atkUid = null; if (a) a.classList.remove('atk');
          if (t) {
            const c = this.center(t);
            if (a) { const p = this.center(a); NS.FX.slashLine(p.x, p.y, c.x + (c.x - p.x) * 0.3, c.y + (c.y - p.y) * 0.3, '#ffb347'); }
            snd('impact');
            await NS.FX.impactFrame(c.x, c.y, d.amount >= 3 || !d.target.isLeader);
            NS.FX.burst(c.x, c.y, { colors: ['#fff', '#ffb347', '#ff5a3a'], count: 30, speed: 7 });
            NS.FX.sparks(c.x, c.y, { count: 45, speed: 12, dir: a ? Math.atan2(c.y - this.center(a).y, c.x - this.center(a).x) : null, spread: 1.6 });
            NS.FX.shock(c.x, c.y, { max: 200 });
            if (d.amount >= 3 || !d.target.isLeader) NS.FX.chroma(150);
            NS.FX.punch(c.x, c.y, 0.035);
            const ang = a ? Math.atan2(c.y - this.center(a).y, c.x - this.center(a).x) : 0, kx = Math.cos(ang) * 22, ky = Math.sin(ang) * 22;
            t.classList.remove('hitflash'); void t.offsetWidth; t.classList.add('hitflash');
            const [lx, ly] = this.local(t, kx, ky);
            t.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${lx}px,${ly}px) rotate(${kx > 0 ? 4 : -4}deg)`, offset: .25 }, { transform: `translate(${-lx * .2}px,${-ly * .2}px)`, offset: .6 }, { transform: 'translate(0,0)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)', composite: 'add' });
            if (d.target.isLeader) this.outcome(t, `−${d.amount} LIFE`, 'dmg');
          }
          NS.FX.shake(d.target.isLeader ? 12 : 8);
          await wait(150);
          break;
        }
        case 'life': {
          this.ghost = this.ghost || {};
          if (d.amount < 0) this.ghost[d.player] = g.p(d.player).leader.life - d.amount; else this.ghost[d.player] = null;
          this.render({ noFlip: true });
          setTimeout(() => { if (this.ghost) this.ghost[d.player] = null; const gb = this.root.querySelector(`[data-lb="${d.player}"] .ghost`); if (gb) gb.style.width = Math.max(0, g.p(d.player).leader.life / 15 * 100) + '%'; }, 650 * S());
          { const lb = this.root.querySelector(`[data-lb="${d.player}"]`); if (lb) { lb.classList.remove('hurt', 'healed'); void lb.offsetWidth; lb.classList.add(d.amount < 0 ? 'hurt' : 'healed'); } }
          const el = this.root.querySelector(`[data-life="${d.player}"]`);
          if (el) { const c = this.center(el); if (!(d.amount < 0 && d.source)) NS.FX.damage(c.x - 60, c.y, `${d.amount > 0 ? '+' : ''}${d.amount}`, d.amount < 0 ? '#ff4a3a' : '#5aff8a', d.amount > 0); el.animate([{ transform: 'scale(1.7)' }, { transform: 'none' }], { duration: 500 }); }
          if (d.amount < 0) NS.FX.flash('#ff2a2a');
          snd(d.amount < 0 ? 'defeat' : 'win');
          await wait(420);
          break;
        }
        case 'ko': { // the card leaves its slot at once and flies to the trash
          const el = this.el(d.unit.uid);
          this.dropArrow(d.unit.uid);
          let fly = null;
          if (el) {
            const c = this.center(el), face = el.querySelector('.nc') || el;
            NS.FX.burst(c.x, c.y, { colors: ['#ff4a4a', '#fff', '#555'], count: 36, speed: 7 });
            NS.FX.sparks(c.x, c.y, { colors: ['#fff', '#ff6a4a', '#ffd23a'], count: 30, speed: 11 });
            NS.FX.shock(c.x, c.y, { color: '255,80,60', max: 180 });
            this.outcome(el, 'K.O.!', 'ko');
            fly = { r: face.getBoundingClientRect(), html: face.outerHTML };
          }
          NS.FX.shake(9); snd('shatter'); snd('defeat');
          this.render();
          const pile = this.root.querySelector(`[data-pile="trash-${d.unit.owner}"]`), top = pile && pile.querySelector('.nc');
          if (fly && pile) {
            const r = fly.r, pr = (top || pile).getBoundingClientRect(), gh = document.createElement('div');
            gh.className = 'shard'; gh.innerHTML = fly.html;
            gh.style.left = r.left + 'px'; gh.style.top = r.top + 'px'; gh.style.width = r.width + 'px'; gh.style.height = r.height + 'px';
            document.body.appendChild(gh);
            if (top) top.style.visibility = 'hidden';
            const dx = pr.left + pr.width / 2 - (r.left + r.width / 2), dy = pr.top + pr.height / 2 - (r.top + r.height / 2);
            await gh.animate([{ transform: 'none', filter: 'brightness(2.4) saturate(.4)' }, { transform: `translate(${dx}px,${dy}px) scale(${pr.width / r.width},${pr.height / r.height})`, filter: 'brightness(.8)' }], { duration: 230 * S(), easing: 'cubic-bezier(.5,0,.3,1)' }).finished.catch(() => { });
            gh.remove();
            if (top && top.isConnected) top.style.visibility = '';
            if (pile.isConnected) pile.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
          } else await wait(120);
          break;
        }
        case 'bounce': {
          this.dropArrow(d.unit.uid);
          const el = this.el(d.unit.uid);
          if (el) { const c = this.center(el); NS.FX.smoke(c.x, c.y, { count: 20 }); el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(80px) scale(.6)' }], { duration: 380 * S(), fill: 'forwards' }); }
          snd('poof'); await wait(380); this.render();
          break;
        }
        case 'immune': { const el = this.el(d.unit.uid); if (el) { const c = this.center(el); NS.FX.ring(c.x, c.y, { color: '#6ac8ff', max: 110, width: 10 }); NS.FX.floatText(c.x, c.y - 30, 'NO EFFECT', '#6ac8ff', 34, 'cut', '無効'); } await wait(400); break; }
        case 'withstand': { this.render({ noFlip: true }); const el = this.el(d.target.uid); this.outcome(el, `${d.left} HP LEFT`, 'blocked'); await wait(450); break; }
        case 'fizzle': this.hideArrow(); this.atkUid = null; this.render(); await wait(200); break;
        case 'genjutsu': {
          const el = this.el(d.unit.uid);
          if (el && d.by && this.fxj()) { // Tsukuyomi: the board becomes a black-and-white negative under a red moon
            const st = $('#stage'), be = this.el(d.by.uid), to = this.center(el), r = NS.FXJ.tsukuyomi(be ? this.center(be) : to, to, st.getBoundingClientRect(), this.sc() * .8);
            if (r) { const neg = 'grayscale(1) invert(.88)', a = r.on / r.dur, z = r.off / r.dur; st.animate([{ filter: 'none', offset: 0 }, { filter: 'none', offset: a - .001 }, { filter: neg, offset: a }, { filter: neg, offset: z }, { filter: 'none', offset: z + .001 }, { filter: 'none', offset: 1 }], { duration: r.dur * S() }); await wait(r.hit); NS.FX.shake(8); this.render({ noFlip: true }); await wait(r.dur - r.hit - 200); break; }
          }
          if (el) { const c = this.center(el); NS.FX.ring(c.x, c.y, { color: '#ff2a2a', max: 180, width: 12 }); NS.FX.burst(c.x, c.y, { colors: ['#ff2a2a', '#1a0000'], count: 40 }); }
          snd('lightning'); this.render({ noFlip: true }); await wait(500);
          break;
        }
        case 'revealTop': {
          if (d.by && d.by.card.id === 'N-019' && this.fxj()) { // Jugo's curse mark calls the card out of the deck
            const el = this.el(d.by.uid), dk = $(`[data-pile="deck-${d.player}"]`);
            if (el && dk) { const b = el.getBoundingClientRect(), r = NS.FXJ.curseMark(this.center(el), { w: b.width, h: b.height }, this.center(dk), this.sc() * .8); if (r) await wait(r.hit); }
          }
          await this.flashCard(d.card.card, `${esc(g.p(d.player).name)} reveals the top card`);
          break;
        }
        case 'toDeck': this.render(); break;
        case 'gameOver': this.render({ noFlip: true }); await wait(500); if (this.opts.replay) this.opts.replay.finish(d); else NS.Screens.showResult(g, d, this); break;
        default: this.render();
      }
    }
    // Screen-space offset -> the element's own (possibly rotated/scaled) space. Animations here use
    // composite:'add', which applies the offset after the element's base transform (rested = rotated 90deg).
    local(el, x, y) {
      const m = new DOMMatrix(getComputedStyle(el).transform);
      const det = m.a * m.d - m.b * m.c;
      if (!det) return [x, y];
      return [(m.d * x - m.c * y) / det, (-m.b * x + m.a * y) / det];
    }
    async lunge(a, t, frac, back) {
      const p = this.center(a), q = this.center(t);
      const [dx, dy] = this.local(a, (q.x - p.x) / this.sc() * frac, (q.y - p.y) / this.sc() * frac);
      a.style.zIndex = 40;
      const kf = back ? [{ transform: 'translate(0,0)' }, { transform: `translate(${dx}px,${dy}px) scale(1.12)`, offset: .45 }, { transform: 'translate(0,0)' }] : [{ transform: 'translate(0,0)' }, { transform: `translate(${-dx * 0.15}px,${-dy * 0.15}px) scale(1.08)` }, { transform: 'translate(0,0)' }];
      await a.animate(kf, { duration: (back ? 420 : 300) * S(), easing: 'cubic-bezier(.4,0,.2,1)', composite: 'add' }).finished.catch(() => { });
      a.style.zIndex = '';
    }
    flashCard(card, title) {
      return new Promise(res => {
        const close = modal(`<h2>${title}</h2><div class="cards-row">${cardHTML(card, { w: 220 })}</div>`);
        hidePreview();
        setTimeout(() => { close(); res(); }, 1300 * Math.max(0.4, S()));
      });
    }
  }

  // hover any card inside a pop-up (mulligan, choices, trash, responses) to inspect it
  document.addEventListener('mousemove', e => {
    const m = e.target.closest && (e.target.closest('#modal') || e.target.closest('.resp-pill'));
    if (!m) { if (e.target.closest && e.target.closest('#modalBack')) hidePreview(); return; }
    const el = e.target.closest('[data-card]');
    if (!el) return hidePreview();
    const id = el.dataset.card;
    const card = id === 'chakra' ? CHAKRA_CARD : id === 'summon' ? SUMMON_CARD : NS.Cards.byId[id];
    const pk = el.closest('[data-note]');
    if (card) showPreview(card, e, pk ? pk.dataset.note : '');
  });
  NS.View = { cardHTML, backHTML, artCSS, portraitCSS, textPanel, kwHTML, showPreview, hidePreview, modal, esc, CHAKRA_CARD, SUMMON_CARD, chakraCard, summonCard };
  NS.GameUI = GameUI;
})();
