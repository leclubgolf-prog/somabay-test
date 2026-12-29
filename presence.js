/* GREENCUT – état en ligne des favoris (EVO 18, V80), version de TEST (Firebase Realtime Database, projet somabay-test).
   Principe (décision de Cédric du 13/12/2026) : un joueur ne voit mon état que si je l'ai moi-même dans mes favoris.
   Chaque appareil écrit son état dans la « boîte » de chacun de ses favoris : pres/{favori}/{moi} = { n: pseudo, s: on|game|off, w: où, t: heure }.
   Chacun ne lit que sa propre boîte pres/{moi} (règle Firebase : lecture réservée à son propriétaire, écriture réservée à l'auteur).
   Réglage « personne » : mes entrées sont effacées et rien n'est plus écrit.
   À la fermeture du jeu, Firebase écrit lui-même « off » avec l'heure (onDisconnect) : « Hors ligne · vu il y a … ».
   V82 : la même connexion porte les invitations « Viens me rejoindre » (boîte inv/{favori}, lue puis effacée par son propriétaire).
   V83 : invitations à une table à plusieurs (boîte tinv/{invité}, et réponses « oui / non » dans tinv/{hôte}) ; bandeau « Accepter / Refuser »
   affiché par cette page sur les écrans du jeu (jamais pendant une partie à plusieurs), l'invitation expire au bout de 2 minutes.
   Absent de la variante solo (sans Firebase) : les favoris y sont tous « Hors ligne », les invitations ne partent qu'aux joueurs simulés (notées « prévenu »). */
(function () {
  const HEART_MS = 60000;
  // ---------- base simulée (tests) ----------
  function memAdapter(bus, uid) {
    bus.store = bus.store || {}; bus.ls = bus.ls || []; bus.dc = bus.dc || {};
    const get = (p) => p.split('/').filter(Boolean).reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), bus.store);
    const put = (p, v) => { const ks = p.split('/').filter(Boolean); let o = bus.store; ks.slice(0, -1).forEach((k) => { if (typeof o[k] !== 'object' || o[k] === null) { o[k] = {}; } o = o[k]; }); if (v === null || v === undefined) { delete o[ks[ks.length - 1]]; } else { o[ks[ks.length - 1]] = JSON.parse(JSON.stringify(v)); } };
    const fire = () => { bus.ls.slice().forEach((l) => { const v = get(l.p); const j = JSON.stringify(v === undefined ? null : v); if (j !== l.last) { l.last = j; l.cb(JSON.parse(j)); } }); };
    const dc = () => { bus.dc[uid] = bus.dc[uid] || {}; return bus.dc[uid]; };
    return {
      uid: () => uid, kind: 'mem', now: () => Date.now(), serverTime: () => Date.now(),
      set: (p, v) => { put(p, v); Promise.resolve().then(fire); return Promise.resolve(); },
      remove: (p) => { put(p, null); Promise.resolve().then(fire); return Promise.resolve(); },
      on: (p, cb) => { const l = { p, cb, last: undefined }; bus.ls.push(l); Promise.resolve().then(fire); return () => { bus.ls = bus.ls.filter((x) => x !== l); }; },
      onDisconnect: (p, v) => { dc()[p] = v; return Promise.resolve(); },
      cancelDisconnect: (p) => { delete dc()[p]; return Promise.resolve(); },
      disconnect: () => { const d = dc(); Object.keys(d).forEach((p) => put(p, Object.assign({}, d[p], { t: Date.now() }))); bus.dc[uid] = {}; Promise.resolve().then(fire); return Promise.resolve(); }
    };
  }
  // ---------- Firebase réel (même projet et même identifiant anonyme que les tables multijoueur) ----------
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('chargement ' + src)); document.head.appendChild(s); }); }
  function loadSdk() {
    if (window.firebase && window.firebase.database) { return Promise.resolve(); }
    if (!window.__gcFbLoad) { const base = 'https://www.gstatic.com/firebasejs/10.12.5/';
      window.__gcFbLoad = loadScript(base + 'firebase-app-compat.js').then(() => loadScript(base + 'firebase-auth-compat.js')).then(() => loadScript(base + 'firebase-database-compat.js')); }
    return window.__gcFbLoad;
  }
  async function fbAdapter() {
    const cfg = window.GREENCUT_FIREBASE; if (!cfg || !cfg.databaseURL) { throw new Error('Configuration Firebase absente'); }
    await loadSdk(); if (!firebase.apps.length) { firebase.initializeApp(cfg); }
    const user = firebase.auth().currentUser || (await firebase.auth().signInAnonymously()).user; const db = ((d) => ({ ref: (x) => d.ref(/^\./.test(x) ? x : 'somabay/' + x) }))(firebase.database()); const uid = user.uid;
    let skew = 0; db.ref('.info/serverTimeOffset').on('value', (s) => { skew = s.val() || 0; });
    return {
      uid: () => uid, kind: 'firebase', now: () => Date.now() + skew, serverTime: () => { const SV = firebase.database && firebase.database.ServerValue; return SV && SV.TIMESTAMP ? SV.TIMESTAMP : Date.now() + skew; },
      set: (p, v) => db.ref(p).set(v), remove: (p) => db.ref(p).remove(),
      on: (p, cb) => { const r = db.ref(p); const f = r.on('value', (s) => cb(s.val()), () => cb(null)); return () => r.off('value', f); },
      onDisconnect: (p, v) => { const r = db.ref(p); return r.onDisconnect ? r.onDisconnect().set(v) : null; }, cancelDisconnect: (p) => { const r = db.ref(p); return r.onDisconnect ? r.onDisconnect().cancel() : null; },
      disconnect: () => { try { firebase.database().goOffline(); } catch (x) { /* rien */ } return Promise.resolve(); }
    };
  }
  // ---------- publication de mon état et lecture de ma boîte ----------
  function start(ad, getMe, onInbox) {
    const me = ad.uid(); let box = {}; let sent = {}; let last = ''; let get = getMe;
    const off = ad.on('pres/' + me, (v) => { box = v && typeof v === 'object' ? v : {}; if (onInbox) { onInbox(box); } });
    const clean = (x) => String(x || '').slice(0, 40);
    async function publish(force) {
      const m = get() || {}; const to = m.vis === 'fav' ? (m.favs || []).filter((u) => u && u !== me && /^[A-Za-z0-9_-]{1,64}$/.test(u)) : [];
      const st = { n: String(m.name || 'Joueur').slice(0, 24), s: m.s === 'game' ? 'game' : 'on', w: m.s === 'game' ? clean(m.w) : '' };
      const key = JSON.stringify([to, st]); if (!force && key === last) { return; } last = key;
      const jobs = []; try {
      Object.keys(sent).forEach((u) => { if (to.indexOf(u) < 0) { jobs.push(ad.cancelDisconnect('pres/' + u + '/' + me)); jobs.push(ad.remove('pres/' + u + '/' + me)); delete sent[u]; } });
      to.forEach((u) => { const p = 'pres/' + u + '/' + me; jobs.push(ad.set(p, Object.assign({}, st, { t: ad.serverTime() }))); if (!sent[u]) { jobs.push(ad.onDisconnect(p, { n: st.n, s: 'off', w: '', t: ad.serverTime() })); } sent[u] = 1; });
      } catch (x) { /* rien : l'état sera republié au prochain battement */ }
      await Promise.all(jobs.map((j) => Promise.resolve(j).catch(() => null)));
    }
    return {
      publish: (force) => publish(force).catch(() => null), inbox: () => box, set: (g) => { get = g; },
      beat: () => publish(true).catch(() => null),
      stop: async () => { off(); await ad.disconnect(); }
    };
  }
  // ---------- V82 : invitations « Viens me rejoindre » entre testeurs ----------
  // inv/{favori}/{moi}_{tournoi} = { f: moi, n: pseudo, k: tour|league, id: tournoi, ti: titre, t: heure } ; je lis puis j'efface ma boîte inv/{moi}
  function wireInvites(ad, INV) { if (!INV) { return null; } const me = ad.uid(); const ok = (u) => /^[A-Za-z0-9_-]{1,64}$/.test(String(u || ''));
    INV.send = (to, p) => { if (!ok(to) || to === me) { return null; } const k = me + '_' + String(p.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
      return Promise.resolve(ad.set('inv/' + to + '/' + k, { f: me, n: String(p.n).slice(0, 24), k: p.k === 'league' ? 'league' : 'tour', id: String(p.id).slice(0, 40), ti: String(p.ti).slice(0, 60), t: ad.serverTime() })).catch(() => null); };
    return ad.on('inv/' + me, (v) => { if (!v || typeof v !== 'object') { return; } Object.keys(v).forEach((k) => { try { INV.receive(v[k]); } catch (x) { /* rien */ } Promise.resolve(ad.remove('inv/' + me + '/' + k)).catch(() => null); }); }); }
  // ---------- V83 : invitations à une table à plusieurs ----------
  // tinv/{invité}/{hôte}_{code} = { f: hôte, n: pseudo, k: 'inv', c: code, co: parcours, p: places libres, np: places, t: heure }
  // tinv/{hôte}/{invité}_{code}_r = { f: invité, n: pseudo, k: 'oui' | 'non', c: code, t: heure } ; chacun lit puis efface sa boîte
  function wireTables(ad, TV) { if (!TV) { return null; } const me = ad.uid(); const ok = (u) => /^[A-Za-z0-9_-]{1,64}$/.test(String(u || '')); const cd = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    TV.send = (to, p) => { if (!ok(to) || to === me) { return null; } const c = cd(p.c);
      return Promise.resolve(ad.set('tinv/' + to + '/' + me + '_' + c, { f: me, n: String(p.n).slice(0, 24), k: 'inv', c, co: String(p.co || SB.parcoursDefaut()).slice(0, 80), p: Math.max(0, Math.min(5, Number(p.p) || 0)), np: Math.max(4, Math.min(6, Number(p.np) || 6)), t: ad.serverTime() })).catch(() => null); };
    TV.reply = (to, p) => { if (!ok(to) || to === me) { return null; } const c = cd(p.c);
      return Promise.resolve(ad.set('tinv/' + to + '/' + me + '_' + c + '_r', { f: me, n: String(p.n).slice(0, 24), k: p.r === 'oui' ? 'oui' : 'non', c, t: ad.serverTime() })).catch(() => null); };
    return ad.on('tinv/' + me, (v) => { if (!v || typeof v !== 'object') { return; } Object.keys(v).forEach((k) => { const x = v[k];
      try { if (x && x.k === 'inv') { TV.receive(x); } else if (x && TV.onAnswer) { TV.onAnswer({ f: x.f, n: x.n, c: x.c, r: x.k }); } } catch (e) { /* rien */ }
      Promise.resolve(ad.remove('tinv/' + me + '/' + k)).catch(() => null); }); }); }
  // Bandeau de l'invité, sur les écrans du jeu (pas à une table à plusieurs : adresse avec ?mp=)
  function banner(TV) { if (!TV || typeof document === 'undefined' || /[?&]mp=/.test(location.search || '') || document.getElementById('gc-tinv')) { return null; }
    const st = document.createElement('style'); st.textContent = '#gc-tinv{position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);width:min(560px,calc(100% - 20px));z-index:2147483000;background:#120a24;color:#f3eefc;border:2px solid #5eead4;border-radius:14px;box-shadow:0 10px 30px #000a;padding:12px 14px;font:16px/1.35 "Titillium Web",system-ui,sans-serif}'
      + '#gc-tinv b{color:#5eead4}#gc-tinv .tv-sub{color:#d9cff0;font-size:15px;margin-top:2px}#gc-tinv .tv-left{color:#ffd166;font-size:14px;margin-top:4px}#gc-tinv .tv-pause{color:#b9acd6;font-size:14px;margin-top:4px}'
      + '#gc-tinv .tv-act{display:flex;gap:10px;margin-top:10px}#gc-tinv button{flex:1;min-height:46px;border-radius:999px;font:700 17px "Titillium Web",system-ui,sans-serif;cursor:pointer;border:2px solid #5eead4}'
      + '#gc-tinv .tv-yes{background:#5eead4;color:#0e0626}#gc-tinv .tv-no{background:transparent;color:#f3eefc;border-color:#ffffff66}#gc-tinv button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}#gc-tinv .tv-msg{color:#5eead4;font-size:15px}'
      + '@media (max-height:700px){#gc-tinv{top:6px;padding:7px 12px;font-size:15px;line-height:1.22}#gc-tinv .tv-sub,#gc-tinv .tv-left,#gc-tinv .tv-pause{font-size:13px;margin-top:1px}#gc-tinv .tv-act{margin-top:6px}#gc-tinv button{min-height:44px;font-size:16px}}';
    document.head.appendChild(st); const el = document.createElement('div'); el.id = 'gc-tinv'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-live', 'polite'); el.hidden = true; document.body.appendChild(el);
    let cur = ''; let msg = ''; let msgT = 0;
    const draw = () => { if (msg) { el.hidden = false; el.innerHTML = '<div class="tv-msg"></div>'; el.firstChild.textContent = msg; cur = ''; return; }
      const L = TV.pending(); const g = L[0]; if (!g) { el.hidden = true; cur = ''; el.innerHTML = ''; return; } el.hidden = false; const left = TV.clock(TV.left(g.t));
      if (cur !== g.key) { cur = g.key; el.innerHTML = '<div class="tv-txt">✉ <b></b></div><div class="tv-sub"></div><div class="tv-left"></div><div class="tv-pause"></div><div class="tv-act"><button type="button" class="tv-yes">Accepter</button><button type="button" class="tv-no">Refuser</button></div>';
        el.querySelector('b').textContent = TV.text(g); el.querySelector('.tv-sub').textContent = TV.sub(g); const pz = TV.pauseTxt(); const pe = el.querySelector('.tv-pause'); pe.textContent = pz; pe.hidden = !pz;
        el.querySelector('.tv-yes').onclick = () => { const r = TV.answer(g.key, true); if (r && r.href) { location.href = r.href; } else if (r && r.msg) { msg = r.msg; clearTimeout(msgT); msgT = setTimeout(() => { msg = ''; draw(); }, 5000); draw(); } };
        el.querySelector('.tv-no').onclick = () => { TV.answer(g.key, false); draw(); }; }
      el.querySelector('.tv-left').textContent = 'Expire dans ' + left + (L.length > 1 ? ' · ' + (L.length - 1) + ' autre' + (L.length > 2 ? 's' : '') + ' invitation' + (L.length > 2 ? 's' : '') : ''); };
    TV.on(draw); window.addEventListener('storage', (e) => { if (!e.key || /tinvit/.test(e.key)) { draw(); } }); setInterval(draw, 1000); draw(); return { draw }; }
  // ---------- démarrage automatique dans le jeu (variante multijoueur) ----------
  function auto() {
    const G = window.GreencutEngine; if (!G || !G.fav || !window.GREENCUT_FIREBASE || window.__gcPres) { return; } window.__gcPres = true;
    const F = G.fav; try { banner(G.tinv); } catch (x) { /* rien */ }
    const getMe = () => { const X = F.load(); const w = G.playWhere ? G.playWhere() : ''; return { name: G.tour.heroName(), vis: X.vis, favs: X.list.map((f) => f.uid).filter(Boolean), s: w ? 'game' : 'on', w }; };
    fbAdapter().then((ad) => {
      try { if (localStorage.getItem('greencut.uid') !== ad.uid()) { localStorage.setItem('greencut.uid', ad.uid()); } } catch (x) { /* rien */ }
      F.presOn = true; F.now = ad.now;
      const P = start(ad, getMe, (box) => { F.pres = box; F.notify(); });
      window.GreencutPresence.live = P;
      wireInvites(ad, G.inv); wireTables(ad, G.tinv);
      P.publish(true); F.watch(() => { P.publish(false); }); setInterval(() => { P.beat(); }, HEART_MS);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { P.beat(); } });
      F.notify();
    }).catch(() => { F.presOn = false; F.presErr = true; F.notify(); });
  }
  window.GreencutPresence = { memAdapter, fbAdapter, start, auto, wireInvites, wireTables, banner, HEART_MS };
  if (typeof document !== 'undefined' && document.addEventListener && typeof navigator !== 'undefined' && !/jsdom|node/i.test(navigator.userAgent || '')) {
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', () => setTimeout(auto, 300)); } else { setTimeout(auto, 300); }
  }
})();
