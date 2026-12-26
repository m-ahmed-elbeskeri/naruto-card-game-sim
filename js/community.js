/* ============================================================
   COMMUNITY DECKS — decks players publish for everyone to use
   Server: functions/api/decks (Cloudflare Pages Functions + D1).
   Authors are player profiles (js/ranked.js); anyone can browse,
   copy, play and share; a profile can also like decks.
   ============================================================ */
(function () {
  const NS = window.NTCG = window.NTCG || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => NS.UIx && NS.UIx.toast(m);
  const call = (p, o) => NS.Ranked.call(p, o);
  const st = { q: '', leader: '', sort: 'new', page: 0, decks: [], more: false, busy: false, run: 0 };
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : s < 86400 * 30 ? Math.round(s / 86400) + ' d ago' : new Date(t).toLocaleDateString(); };
  const total = d => Object.values(d.cards).reduce((a, b) => a + b, 0);
  const B = () => NS.Screens.builderApi;

  // ---------------- the Community Decks screen ----------------
  function open() {
    const leaders = NS.Cards.leaders().filter(l => NS.Cards.poolFor(l.color).length);
    $('#cTools').innerHTML = `<div class="fb-row"><div class="fb-search">${NS.icon('search')}<input type="search" id="cQ" value="${esc(st.q)}" placeholder="Search deck, author, card..." autocomplete="off" spellcheck="false" aria-label="Search community decks"></div>
        <div class="seg c-sort">${[['new', 'New'], ['top', 'Most liked'], ['copied', 'Most copied']].map(([k, l]) => `<button data-sort="${k}" class="${st.sort === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <button class="btn small primary c-pub" id="cPub">${NS.icon('plus')} Publish a deck</button></div>
      <div class="fb-leaders c-leaders"><span class="fb-lbl">Leader</span><button class="lead-chip ${st.leader ? '' : 'on'}" data-leader="" style="--cc:var(--orange)">All</button>${leaders.map(l => `<button class="lead-chip ${st.leader === l.id ? 'on' : ''}" data-leader="${l.id}" style="--cc:${l.color === 'red' ? 'var(--red)' : 'var(--blue)'}"><i style="${NS.View.portraitCSS(l, 1.7)}"></i>${esc(l.name)}<small>${l.retail ? 'retail' : 'demo'}</small></button>`).join('')}</div>`;
    let t = null;
    $('#cQ').oninput = e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; load(true); }, 250); };
    $$('[data-sort]', $('#cTools')).forEach(b => b.onclick = () => { st.sort = b.dataset.sort; $$('[data-sort]').forEach(x => x.classList.toggle('on', x === b)); load(true); });
    $$('[data-leader]', $('#cTools')).forEach(b => b.onclick = () => { st.leader = b.dataset.leader; $$('[data-leader]').forEach(x => x.classList.toggle('on', x === b)); load(true); });
    $('#cPub').onclick = () => pickToPublish();
    NS.Screens.show('community');
    load(true);
  }
  async function load(fresh) {
    const run = ++st.run;
    if (fresh) { st.page = 0; st.decks = []; }
    st.busy = true; paint();
    try {
      const qs = new URLSearchParams({ q: st.q, leader: st.leader, sort: st.sort, page: st.page });
      const d = await call('decks?' + qs);
      if (run !== st.run) return;
      st.decks = st.decks.concat(d.decks); st.more = d.more; st.error = '';
    } catch (e) { if (run !== st.run) return; st.error = e.down ? 'Community decks live on the online server, so they work on the published site (not on a local copy).' : e.message; }
    st.busy = false; paint();
  }
  function tile(d) {
    const L = NS.Cards.byId[d.leader]; if (!L) return '';
    const top = Object.entries(d.cards).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6).map(([id]) => NS.Cards.byId[id]).filter(Boolean);
    return `<div class="cdk" role="button" tabindex="0" data-deck="${esc(d.id)}" style="--cc:${L.color === 'red' ? 'var(--red)' : 'var(--blue)'}">
      <div class="cdk-acts"><button data-qa="copy" title="Copy to my decks" aria-label="Copy to my decks">${NS.icon('copy')}</button><button class="cdk-play" data-qa="play" title="Play this deck vs the AI" aria-label="Play this deck">${NS.icon('play')}</button></div>
      <div class="cdk-art" style="${NS.View.portraitCSS(L, 1.25)}"></div><div class="cdk-shade"></div>
      <div class="cdk-body"><b>${esc(d.name)}</b><small>by ${esc(d.author)} · ${ago(d.created)}</small>
        <div class="cdk-cards">${top.map(c => `<i style="${NS.View.artCSS(c.art)}" title="${esc(c.name)}"></i>`).join('')}</div>
        <div class="cdk-meta"><span class="${d.liked ? 'on' : ''}">${NS.icon('heart')} ${d.likes}</span><span>${NS.icon('copy')} ${d.copies}</span><span class="cdk-l">${esc(L.name)}${L.retail ? ' · retail' : ''}</span></div></div></div>`;
  }
  function paint() {
    const g = $('#cGrid'); if (!g) return;
    g.innerHTML = st.decks.map(tile).join('') || (st.busy ? '' : `<div class="pool-empty">${st.error ? esc(st.error) : st.q || st.leader ? 'No published decks match.' : 'No decks published yet. Be the first: <b>Publish a deck</b>.'}</div>`);
    $('#cMore').hidden = !st.more || st.busy;
    $('#cBusy').hidden = !st.busy;
  }

  // ---------------- one deck ----------------
  async function openDeck(id) {
    const m0 = NS.Screens.sheet('<div class="adv-wait"><i></i><i></i><i></i></div>', 'cd-sheet');
    let d;
    try { d = (await call('decks/' + encodeURIComponent(id))).deck; } catch (e) { m0.innerHTML = `<button class="sheet-x" data-x>${NS.icon('close')}</button><h2>Deck</h2><p>${esc(e.message)}</p>`; $('[data-x]', m0).onclick = () => NS.Screens.closeSheet(); return; }
    show(d);
  }
  function show(d) {
    const L = NS.Cards.byId[d.leader], C = NS.Cards.byId;
    const rows = Object.entries(d.cards).map(([id, n]) => [C[id], n]).filter(r => r[0]);
    const group = (title, list) => list.length ? `<div class="dl-head">${title} <b>${list.reduce((a, r) => a + r[1], 0)}</b></div>` + list.sort((a, b) => a[0].name.localeCompare(b[0].name)).map(([c, n]) => `<button class="cd-line" data-card="${c.id}"><i style="${NS.View.artCSS(c.art)}"></i><span>${esc(c.name)} <small>${c.id} · POW ${c.pow}${c.support ? ' · ' + esc(c.support.name) : ''}</small></span><b>×${n}</b></button>`).join('') : '';
    const legal = NS.Cards.validate({ leader: d.leader, cards: d.cards }, NS.house).length === 0;
    const m = NS.Screens.sheet(`<button class="sheet-x" data-x aria-label="Close">${NS.icon('close')}</button>
      <div class="cdp-head" style="--cc:${L.color === 'red' ? 'var(--red)' : 'var(--blue)'}"><i style="${NS.View.portraitCSS(L, 1.7)}"></i><div><h2>${esc(d.name)}</h2><small>by <b>${esc(d.author)}</b> · ${ago(d.created)} · ${esc(L.name)}${L.retail ? ' (retail)' : ''} · ${total(d)} cards</small></div></div>
      ${d.desc ? `<p class="cdp-desc">${esc(d.desc)}</p>` : ''}
      <div class="cdp-acts"><button class="btn small primary" data-a="copy">${NS.icon('save')} Copy to my decks</button><button class="btn small" data-a="edit">${NS.icon('folder')} Open in Deck Builder</button><button class="btn small" data-a="play" ${legal ? '' : `disabled title="Not legal under your House Rules"`}>${NS.icon('play')} Play vs AI</button>
        <button class="btn small ghost ${d.liked ? 'liked' : ''}" data-a="like">${NS.icon('heart')} ${d.likes}</button><button class="btn small ghost" data-a="link">${NS.icon('link')} Share</button>
        ${d.mine ? `<button class="btn small ghost" data-a="del">${NS.icon('bin')} Take down</button>` : `<button class="btn small ghost cdp-rep" data-a="report">Report</button>`}</div>
      <div class="cdp-cols"><div class="cdp-list">${group('Characters', rows.filter(r => r[0].type === 'character'))}${group('EX Characters', rows.filter(r => r[0].type === 'ex'))}</div>
      <div class="cdp-stats">${NS.Screens.builderApi.statsHTML(rows, total(d))}</div></div>`, 'cd-sheet');
    history.replaceState(null, '', '#cdeck=' + d.id);
    const hand = $('#dHand', m); if (hand) hand.onclick = () => B().sampleHand(d, $('#dHandCards', m));
    m.onclick = async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.x !== undefined) { NS.Screens.closeSheet(); return; }
      if (t.dataset.card) return NS.Screens.openCard(t.dataset.card);
      const a = t.dataset.a; if (!a) return;
      if (a === 'copy') { B().saveCopy(d); call('decks/' + d.id, { method: 'POST', body: JSON.stringify({ action: 'copy' }) }).catch(() => { }); toast(`"${d.name}" is in your decks`); }
      else if (a === 'edit') { NS.Screens.closeSheet(); call('decks/' + d.id, { method: 'POST', body: JSON.stringify({ action: 'copy' }) }).catch(() => { }); B().edit(d); }
      else if (a === 'play') { NS.Screens.closeSheet(); call('decks/' + d.id, { method: 'POST', body: JSON.stringify({ action: 'copy' }) }).catch(() => { }); B().play(d); }
      else if (a === 'link') NS.Screens.copyText(location.origin + location.pathname + '#cdeck=' + d.id, 'Link copied');
      else if (a === 'like') {
        const p = await NS.Ranked.ensureProfile(); if (!p) return;
        try { const r = await call('decks/' + d.id, { method: 'POST', body: JSON.stringify({ action: d.liked ? 'unlike' : 'like' }) }); Object.assign(d, r.deck); show(d); patch(d); } catch (err) { toast(err.message); }
      } else if (a === 'report') {
        if (!t.classList.contains('sure')) { t.classList.add('sure'); t.textContent = 'Report it?'; return; }
        try { await call('decks/' + d.id, { method: 'POST', body: JSON.stringify({ action: 'report' }) }); t.textContent = 'Reported'; t.disabled = true; } catch (err) { toast(err.message); }
      } else if (a === 'del') {
        if (!t.classList.contains('sure')) { t.classList.add('sure'); t.innerHTML = 'Take it down?'; return; }
        try { await call('decks/' + d.id, { method: 'DELETE' }); NS.Screens.closeSheet(); st.decks = st.decks.filter(x => x.id !== d.id); paint(); toast('Deck taken down'); } catch (err) { toast(err.message); }
      }
    };
  }
  function patch(d) { const i = st.decks.findIndex(x => x.id === d.id); if (i >= 0) { st.decks[i] = d; paint(); } }

  // ---------------- publishing ----------------
  // from the Deck Builder (the deck being edited) or the Community screen (one of your saved decks)
  async function publish(deck) {
    const errs = NS.Cards.validate(deck, NS.HOUSE_DEFAULTS);
    if (errs.length) return NS.Screens.alert('Not ready to publish', 'Published decks must be legal under the standard rules: ' + esc(errs[0]));
    const p = await NS.Ranked.ensureProfile(); if (!p) return;
    const close = NS.View.modal(`<h2>Publish to Community Decks</h2><p>Everyone will be able to see, copy and play this deck. It is published as <b>${esc(p.name)}</b>.</p>
      <div class="field"><label>Deck name</label><input id="pubName" maxlength="40" value="${esc(deck.name)}"></div>
      <div class="field"><label>Description <small>(optional: the plan, key combos, how to mulligan)</small></label><textarea class="rl-code pub-desc" id="pubDesc" maxlength="500" placeholder="How does this deck win?"></textarea></div>
      <p class="rl-note" id="pubErr"></p><div class="row-btns"><button class="btn primary" id="pubGo">${NS.icon('plus')} Publish</button><button class="btn" id="pubNo">Cancel</button></div>`, m => {
      $('#pubGo', m).onclick = async () => {
        $('#pubGo', m).disabled = true;
        try {
          const r = await call('decks', { method: 'POST', body: JSON.stringify({ name: $('#pubName', m).value, desc: $('#pubDesc', m).value, deck: { leader: deck.leader, cards: deck.cards } }) });
          close(); toast('Published'); st.decks.unshift(r.deck); show(r.deck);
        } catch (e) { $('#pubErr', m).textContent = e.message; $('#pubGo', m).disabled = false; }
      };
      $('#pubNo', m).onclick = () => close();
      $('#pubName', m).focus();
    });
  }
  function pickToPublish() {
    const mine = NS.Screens.decks().filter(d => d.kind === 'Custom');
    const cur = B().current();
    const list = (cur && Object.keys(cur.cards).length && !mine.some(d => d.id === cur.id) ? [Object.assign({ kind: 'Draft' }, cur)] : []).concat(mine);
    if (!list.length) return NS.Screens.alert('Publish a deck', 'Build a deck in the <b>Deck Builder</b> first, then publish it from here or from its <b>Share</b> button.');
    const close = NS.View.modal(`<h2>Publish a deck</h2><p>Pick one of your decks.</p><div class="lib-list">${list.map((d, i) => { const L = NS.Cards.byId[d.leader], ok = NS.Cards.validate(d, NS.HOUSE_DEFAULTS).length === 0; return `<div class="lib-row" style="--cc:${L.color === 'red' ? 'var(--red)' : 'var(--blue)'}"><i style="${NS.View.portraitCSS(L, 1.7)}"></i><div class="lib-info"><b>${esc(d.name)}</b><small>${d.kind === 'Draft' ? 'Open in the Deck Builder' : 'Your deck'} · ${esc(L.name)} · ${total(d)} cards${ok ? '' : ' · <span class="bad">not legal under the standard rules</span>'}</small></div><div class="lib-acts"><button class="btn small" data-i="${i}" ${ok ? '' : 'disabled'}>Publish</button></div></div>`; }).join('')}</div><div class="row-btns"><button class="btn ghost" id="ppX">Close</button></div>`, m => {
      $$('[data-i]', m).forEach(b => b.onclick = () => { close(); publish(list[+b.dataset.i]); });
      $('#ppX', m).onclick = () => close();
    }, 'lib');
  }

  window.addEventListener('DOMContentLoaded', () => {
    $('#cMore').onclick = () => { st.page++; load(false); };
    // a tile opens the deck; its buttons copy it or start a game with it straight away
    $('#cGrid').addEventListener('click', e => {
      const t = e.target.closest('[data-deck]'); if (!t) return;
      const qa = e.target.closest('[data-qa]'), d = st.decks.find(x => x.id === t.dataset.deck);
      if (!qa || !d) return openDeck(t.dataset.deck);
      call('decks/' + d.id, { method: 'POST', body: JSON.stringify({ action: 'copy' }) }).catch(() => { });
      if (qa.dataset.qa === 'copy') { B().saveCopy(d); toast(`"${d.name}" is in your decks`); }
      else B().play(d);
    });
    $('#cGrid').addEventListener('keydown', e => { const t = e.target.closest('[data-deck]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openDeck(t.dataset.deck); } });
    const fromLink = () => { const h = decodeURIComponent(location.hash || ''); if (h.startsWith('#cdeck=')) openDeck(h.slice(7)); };
    window.addEventListener('hashchange', fromLink); setTimeout(fromLink, 50);
  });
  NS.Community = { open, openDeck, publish };
})();
