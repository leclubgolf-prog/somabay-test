/* GREENCUT – table multijoueur de TEST (Firebase Realtime Database).
   Principe : l'appareil de l'hôte fait tourner le jeu ; les autres joueurs envoient leurs actions et reçoivent
   une « vue » de leur point de vue (cartes des autres non incluses dans l'écran). Limite assumée : l'hôte voit tout ; pas pour la production.
   V88 : passage de relais : l'hôte enregistre la partie complète (etat, lisible par lui seul) ; s'il part, le remplaçant (meta/rem) reprend la main.
   Données : tables/{code}/meta (host, hs = place de l'hôte, rem, vie), seats/{n}, view/{n} (texte JSON, lisible par son joueur seul), act/{id}, ready/{n}, vie/{n}, etat. */
(function () {
  const TURN_MS = 60000;
  const AI_NAMES = ['Fairway_Fox', 'BirdieBandit', 'Dune_Queen', 'Sunset_Sam', 'Caddy_Kid', 'Links_Lou', 'Mulligan_Max'];
  // ---------- base simulée (tests) ----------
  function memAdapter(bus, uid) {
    bus.store = bus.store || {}; bus.ls = bus.ls || []; bus.n = bus.n || 0;
    const get = (p) => p.split('/').filter(Boolean).reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), bus.store);
    const put = (p, v) => { const ks = p.split('/').filter(Boolean); let o = bus.store; ks.slice(0, -1).forEach((k) => { if (typeof o[k] !== 'object' || o[k] === null) { o[k] = {}; } o = o[k]; }); if (v === null || v === undefined) { delete o[ks[ks.length - 1]]; } else { o[ks[ks.length - 1]] = JSON.parse(JSON.stringify(v)); } };
    const fire = () => { bus.ls.slice().forEach((l) => { const v = get(l.p); const j = JSON.stringify(v === undefined ? null : v); if (l.kind === 'value' && j !== l.last) { l.last = j; l.cb(v === undefined ? null : JSON.parse(j)); } if (l.kind === 'child' && v) { Object.keys(v).forEach((k) => { if (!l.seen[k]) { l.seen[k] = 1; l.cb(k, JSON.parse(JSON.stringify(v[k]))); } }); } }); };
    return {
      uid: () => uid, kind: 'mem', now: () => Date.now(), ts: () => Date.now(), online: () => !(bus.off && bus.off[uid]),
      onDisconnect: (p, v) => { bus.od = bus.od || []; const e = { uid, p, v }; bus.od.push(e); return () => { bus.od = bus.od.filter((x) => x !== e); }; },
      set: (p, v) => { if (bus.off && bus.off[uid]) { return Promise.resolve(); } put(p, v); Promise.resolve().then(fire); return Promise.resolve(); },
      get: (p) => { const v = get(p); return Promise.resolve(v === undefined ? null : JSON.parse(JSON.stringify(v))); },
      on: (p, cb) => { const l = { p, kind: 'value', cb, last: undefined }; bus.ls.push(l); Promise.resolve().then(() => { const v = get(p); l.last = JSON.stringify(v === undefined ? null : v); cb(v === undefined ? null : JSON.parse(l.last)); }); return () => { bus.ls = bus.ls.filter((x) => x !== l); }; },
      onChildAdded: (p, cb) => { const l = { p, kind: 'child', cb, seen: {} }; bus.ls.push(l); Promise.resolve().then(fire); return () => { bus.ls = bus.ls.filter((x) => x !== l); }; },
      push: (p, v) => { if (bus.off && bus.off[uid]) { return Promise.resolve(null); } const id = 'k' + String(++bus.n).padStart(6, '0'); put(p + '/' + id, v); Promise.resolve().then(fire); return Promise.resolve(id); },
      transaction: (p, fn) => { if (bus.off && bus.off[uid]) { return Promise.resolve(false); } const cur = get(p); const nv = fn(cur === undefined ? null : JSON.parse(JSON.stringify(cur))); if (nv === undefined) { return Promise.resolve(false); } put(p, nv); Promise.resolve().then(fire); return Promise.resolve(true); },
      remove: (p) => { put(p, null); Promise.resolve().then(fire); return Promise.resolve(); }
    };
  }
  // tests : la page d'un joueur se ferme (ses écritures « à la déconnexion » sont faites, comme sur Firebase)
  function memDrop(bus, uid) { (bus.od || []).filter((e) => e.uid === uid).forEach((e) => { memAdapter(bus, '__srv').set(e.p, e.v); }); bus.od = (bus.od || []).filter((e) => e.uid !== uid); bus.off = bus.off || {}; bus.off[uid] = true; }
  // ---------- Firebase réel ----------
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('chargement ' + src)); document.head.appendChild(s); }); }
  async function fbAdapter() {
    const cfg = window.GREENCUT_FIREBASE; if (!cfg || !cfg.databaseURL) { throw new Error('Configuration Firebase absente'); }
    const v = '10.12.5'; const base = 'https://www.gstatic.com/firebasejs/' + v + '/';
    // V80 : chargement partagé avec presence.js (favoris en ligne), pour ne pas charger Firebase deux fois
    if (!window.__gcFbLoad) { window.__gcFbLoad = window.firebase ? Promise.resolve() : loadScript(base + 'firebase-app-compat.js').then(() => loadScript(base + 'firebase-auth-compat.js')).then(() => loadScript(base + 'firebase-database-compat.js')); }
    await window.__gcFbLoad;
    if (!firebase.apps.length) { firebase.initializeApp(cfg); }
    const user = firebase.auth().currentUser || (await firebase.auth().signInAnonymously()).user; const db = ((d) => ({ ref: (x) => d.ref(/^\./.test(x) ? x : 'somabay/' + x) }))(firebase.database()); const uid = user.uid;
    // V88 : heure du serveur (signe de vie de l'hôte) et état de la connexion
    let fbOff = 0; let fbOn = true; db.ref('.info/serverTimeOffset').on('value', (s) => { fbOff = s.val() || 0; }); db.ref('.info/connected').on('value', (s) => { fbOn = s.val() !== false; });
    try { localStorage.setItem('greencut.uid', uid); } catch (x) { /* stockage */ }
    return {
      uid: () => uid, kind: 'firebase', now: () => Date.now() + fbOff, ts: () => ((firebase.database.ServerValue && firebase.database.ServerValue.TIMESTAMP) || Date.now()), online: () => fbOn,
      onDisconnect: (p, v) => { const r = db.ref(p); if (!r.onDisconnect) { return () => {}; } const od = r.onDisconnect(); od.set(v); return () => { try { od.cancel(); } catch (x) { /* hors ligne */ } }; },
      set: (p, v) => db.ref(p).set(v),
      get: (p) => db.ref(p).get().then((s) => s.val()),
      on: (p, cb) => { const r = db.ref(p); const f = r.on('value', (s) => cb(s.val())); return () => r.off('value', f); },
      onChildAdded: (p, cb) => { const r = db.ref(p); const f = r.on('child_added', (s) => cb(s.key, s.val())); return () => r.off('child_added', f); },
      push: (p, v) => { const r = db.ref(p).push(); return r.set(v).then(() => r.key); },
      transaction: (p, fn) => db.ref(p).transaction(fn).then((r) => r.committed),
      remove: (p) => db.ref(p).remove()
    };
  }
  const T = (code) => 'tables/' + code;
  const genCode = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 5; i++) { c += a[Math.floor(Math.random() * a.length)]; } return c; };
  // V94 : golf et balle de mon profil, envoyés avec ma place (création, arrivée, ou ouverture de la table) ; texte court, affiché comme du texte simple
  const court = (x) => { const E = window.GreencutEngine; return E && E.texteCourt ? E.texteCourt(x) : ''; };
  const carte = (o) => { const E = window.GreencutEngine; const p = (o && (o.golf || o.ball) ? o : (E && E.maCarte ? E.maCarte() : null)) || {}; const r = {}; if (court(p.golf)) { r.golf = court(p.golf); } if (court(p.ball)) { r.ball = court(p.ball); } return r; };
  // ---------- salon ----------
  async function createTable(ad, o) {
    for (let k = 0; k < 8; k++) {
      const nPc = Math.max(4, Math.min(6, Math.round(o.nP) || 6)); const code = genCode(); const ok = await ad.transaction(T(code) + '/meta', (cur) => (cur ? undefined : { host: ad.uid(), nP: nPc, course: o.course, state: 'lobby', created: Date.now(), hs: 0 }));
      if (ok) { await ad.set(T(code) + '/seats/0', Object.assign({ uid: ad.uid(), pseudo: o.pseudo, av: o.av || 0 }, carte(o))); return code; }
    }
    throw new Error('Impossible de créer une table');
  }
  async function joinTable(ad, code, o) {
    code = String(code || '').trim().toUpperCase(); const meta = await ad.get(T(code) + '/meta');
    if (!meta) { return { error: 'Table introuvable. Vérifiez le code.' }; }
    if (meta.state !== 'lobby') { return { error: 'La partie a déjà commencé.' }; }
    const seats = (await ad.get(T(code) + '/seats')) || {};
    for (const k of Object.keys(seats)) { if (seats[k] && seats[k].uid === ad.uid()) { return { seat: Number(k), code, meta }; } }
    for (let n = 1; n < Math.min(6, meta.nP); n++) { const ok = await ad.transaction(T(code) + '/seats/' + n, (cur) => (cur ? undefined : Object.assign({ uid: ad.uid(), pseudo: o.pseudo, av: o.av || 0 }, carte(o)))); if (ok) { return { seat: n, code, meta }; } }
    return { error: 'La table est complète.' };
  }
  function watchLobby(ad, code, cb) {
    let meta = null; let seats = null; let bets = {}; const push = () => { if (meta) { const list = []; Object.keys(seats || {}).sort().forEach((k) => { if (seats[k]) { list.push(Object.assign({ seat: Number(k), bet: !!(bets && bets[k] && bets[k] === seats[k].uid) }, seats[k])); } }); cb({ meta, seats: list }); } };
    const u1 = ad.on(T(code) + '/meta', (v) => { meta = v; push(); }); const u2 = ad.on(T(code) + '/seats', (v) => { seats = v; push(); });
    const u3 = ad.on(T(code) + '/bet', (v) => { bets = v || {}; push(); });
    return () => { u1(); u2(); u3(); };
  }
  // V83 (EVO 18) : chacun confirme sa propre mise de 10 000 pts dans le salon (tables/{code}/bet/{place} = mon identifiant).
  // La mise est prise sur mon solde au lancement ; mes jetons restants sont recrédités à la fin (ou à l'abandon), une seule fois.
  const STAKE = 10000; const BK = (code) => 'greencut.mpbet.' + code;
  const W = () => (window.GreencutEngine && window.GreencutEngine.wallet) || null;
  function setBet(ad, code, seat) { return ad.set(T(code) + '/bet/' + seat, ad.uid()); }
  function payStake(code, seat) { const w = W(); if (!w) { return false; } try { const k = localStorage.getItem(BK(code)); if (k) { return true; } } catch (x) { /* stockage */ }
    const v = w.get(); if (v.pts < STAKE) { return false; } v.pts -= STAKE; w.set(v); try { localStorage.setItem(BK(code), JSON.stringify({ seat, stake: STAKE, t: Date.now(), done: false })); } catch (x) { /* stockage */ } return true; }
  function credit(code, chips) { const w = W(); let k = null; try { k = JSON.parse(localStorage.getItem(BK(code)) || 'null'); } catch (x) { k = null; } if (!w || !k || k.done) { return null; }
    const v = w.get(); v.pts += Math.max(0, Math.round(chips || 0)); w.set(v); k.done = true; k.chips = Math.max(0, Math.round(chips || 0)); try { localStorage.setItem(BK(code), JSON.stringify(k)); } catch (x) { /* stockage */ } return v; }
  function doneStake(code) { try { const k = JSON.parse(localStorage.getItem(BK(code)) || 'null'); if (k && !k.done) { k.done = true; localStorage.setItem(BK(code), JSON.stringify(k)); } } catch (x) { /* stockage */ } }
  function startGame(ad, code) { return ad.get(T(code) + '/meta').then((m) => ad.set(T(code) + '/meta', Object.assign({}, m, { state: 'playing', started: Date.now() }))); }
  // ---------- jeu ----------
  // V53 : passage au trou suivant en multijoueur : décompte de 10 s, « Je suis prêt » pour aller plus vite,
  // pause tant qu'un joueur consulte la carte de score ou l'aide (60 s de pause au plus par trou), jamais compté comme inactivité.
  const NEXT_MS = 10000; const PAUSE_MAX = 60000;
  const isReading = (s) => !!(s && ((s.screen && s.screen !== 'table') || ['help', 'why', 'rank', 'hole', 'tuto'].indexOf(s.sheet) >= 0));
  const startTick = (eng, ctl) => { const i = setInterval(() => { const s = eng.state; if (eng._mpNext && s.h && s.h.phase === 'done') { eng.setState({ mpTick: Date.now() }); } }, 1000); ctl.stop.push(() => clearInterval(i)); };
  // V88 : passage de relais. L'appareil qui fait tourner la table (l'« hôte ») enregistre la partie complète en ligne
  // (tables/{code}/etat, lisible par l'hôte seul) et donne signe de vie toutes les 4 s (meta/vie). S'il se tait
  // (page fermée, réseau perdu, téléphone en veille), le remplaçant désigné (meta/rem) reprend la main après 15 s,
  // ou n'importe quel vrai joueur restant après 30 s ; la place du joueur parti est tenue par un joueur simulé.
  const HB_MS = 4000; const STALE_MS = 15000;
  const RELAY_TXT = 'Reprise de la table… Un autre joueur reprend la main : la partie continue dans un instant.';
  const GONE_TXT = 'Vous avez quitté la table pendant la partie (page fermée, réseau perdu ou mise en veille) : abandon. Votre place reste vide et votre partie ne compte pas. Vous regardez la fin de la partie.';
  // V94 (décisions de Cédric du 30/12/2026) : joueur sans jetons : « Éliminé », son score est gardé, il reste classé (jamais « Abandon »).
  // Page fermée, réseau perdu ou veille pendant un tapis : on attend la fin du trou. Perdu : « Éliminé ». Gagné : il a des jetons, c'est un « Abandon ».
  const PARTI_TXT = (net) => 'Éliminé : vous avez quitté la table (page fermée, réseau perdu ou mise en veille) sans jetons. Votre score est gardé' + (net ? ' : net ' + net : '') + '. Vous regardez la fin de la partie.';
  const PARTI_BAN = 'Éliminé : votre score est gardé'; const ATT_BAN = 'Votre tapis se joue encore : vous regardez';
  const ATT_TXT = 'Vous avez quitté la table pendant votre tapis (page fermée, réseau perdu ou mise en veille). Trou perdu : vous serez « Éliminé », votre score est gardé. Trou gagné : ce sera un « Abandon ». Vous regardez la partie.';
  const STOP_TXT = 'Partie interrompue : plus aucun joueur ne peut faire tourner la table. Cette partie ne compte pas : vous pouvez en rejouer une.';
  // bandeau du tour (visible pendant les mises, sur ordinateur et téléphone) : textes courts
  const NOTE_MS = 8000; const RELAY_BAN = '⏳ Reprise de la table…'; const GONE_BAN = 'Abandon : vous avez quitté la table'; const STOP_BAN = 'Partie interrompue : elle ne compte pas';
  const CAS = { abd: 'abandon', elim: 'éliminé', att: 'son tapis se joue encore' };
  const noteBan = (n, cas) => '⏳ Reprise de la table… ' + n + ' a quitté la partie (' + (CAS[cas] || CAS.abd) + ')';
  const relayNote = (n, cas) => 'Reprise de la table : ' + n + ' a quitté la partie (' + (CAS[cas] || CAS.abd) + ')' + (cas === 'att' ? '' : ', sa place reste vide') + '. La partie continue. ';
  const hostSeat = (m) => (m && typeof m.hs === 'number' ? m.hs : 0);
  const SETUP = ['setState', 'advance', 'heroAct'];
  async function attach(eng, o) {
    const ad = o.adapter; const code = o.code; const me = o.seat; const myUid = ad.uid(); const meta = await ad.get(T(code) + '/meta'); const seatsObj = (await ad.get(T(code) + '/seats')) || {};
    const humans = Object.keys(seatsObj).map(Number).filter((k) => seatsObj[k]).sort((a, b) => a - b);
    const nP = Math.max(4, Math.min(6, meta.nP)); const names = []; let ai = 0; for (let i = 0; i < nP; i++) { names[i] = seatsObj[i] ? seatsObj[i].pseudo : AI_NAMES[ai++ % AI_NAMES.length]; }
    const hbMs = o.hbMs || HB_MS; const stale1 = o.staleMs || STALE_MS; const stale2 = 2 * stale1; const lostMs = 4 * stale1;
    const now = () => (ad.now ? ad.now() : Date.now()); const ts = () => (ad.ts ? ad.ts() : Date.now());
    const ctl = { code, seat: me, nP, humans, names, stop: [], turnTimer: null, role: '' };
    eng._mpCtl = ctl; eng._mpWallet = true;
    const own = {}; SETUP.forEach((k) => { own[k] = Object.prototype.hasOwnProperty.call(eng, k) ? eng[k] : null; });
    const reset = () => { ctl.stop.forEach((f) => { try { f(); } catch (x) { /* déjà arrêté */ } }); ctl.stop.length = 0; clearTimeout(ctl.turnTimer);
      SETUP.forEach((k) => { if (own[k]) { eng[k] = own[k]; } else { delete eng[k]; } }); eng._mpSend = null; eng._mpOn = false; eng._mpQuit = null; eng._mpNext = null; eng._humans = {}; };
    const base = []; ctl.halt = () => { reset(); base.forEach((f) => { try { f(); } catch (x) { /* déjà arrêté */ } }); base.length = 0; ctl.role = ''; };
    const wSync = () => { const w = W(); if (w) { const v = w.get(); eng.setState({ pts: v.pts, fees: v.fees }); } };
    // V80 (EVO 18) : vrais joueurs de la table (étoile ☆/★ sur leur place) ; retenus pour « + Ajouter un favori »
    try { const FV = window.GreencutEngine && window.GreencutEngine.fav; eng._mpReal = humans.filter((k) => k !== me && seatsObj[k] && seatsObj[k].uid).map((k) => ({ uid: seatsObj[k].uid, name: seatsObj[k].pseudo }));
      if (FV) { eng._mpReal.forEach((p) => FV.remember(p.uid, p.name)); } } catch (x) { eng._mpReal = []; }
    // V94 : golf et balle des vrais joueurs (eng._mpProf, tourné dans mon repère) ; ma place est complétée si elle ne les a pas encore
    const profs = (S) => { const p = []; for (let i = 0; i < nP; i++) { const x = S && S[(i + me) % nP]; p[i] = x ? { golf: court(x.golf), ball: court(x.ball) } : null; } eng._mpProf = p; };
    profs(seatsObj);
    { const m0 = seatsObj[me]; const c0 = carte(null); if (m0 && m0.uid === myUid && !m0.golf && !m0.ball && (c0.golf || c0.ball)) { Promise.resolve().then(() => ad.set(T(code) + '/seats/' + me, Object.assign({}, m0, c0))).catch(() => { /* place inchangée */ }); } }
    // historique du compte : une seule ligne par partie, écrite en même temps que les jetons rendus
    const noteHist = (n, fin, abd) => { setTimeout(() => { try { const l = abd ? { a: 'Partie à plusieurs abandonnée au trou ' + (abd.hole || n.hole), t: 'À l’instant', d: fin > 0 ? '+' + eng.fmt(fin) + ' pts recrédités' : '0 pt rendu', e: '', cls: fin > 0 ? 'hp' : 'hf' } : eng.histFin(eng.state, fin); eng.setState({ hist: [l].concat(eng.state.hist || []) }); } catch (x) { /* historique */ } }, 0); };
    const HI = () => { const E = window.GreencutEngine; return E && E.hist ? E.hist.get() : []; };
    const QK = 'greencut.mpq.' + code + '.' + me; const isQuit = () => { try { return !!localStorage.getItem(QK); } catch (x) { return false; } };
    const markQuit = () => { try { localStorage.setItem(QK, '1'); } catch (x) { /* stockage */ } doneStake(code); };
    let metaNow = meta;

    // ----- joueur invité : reçoit sa vue, envoie ses actions ; reprend la main si l'hôte se tait -----
    function asGuest(fresh) {
      ctl.role = 'guest';
      if (fresh) { eng.setState(eng.initial({ nP, course: meta.course, pseudo: names[me], pseudoDraft: names[me], hist: HI() })); wSync(); }
      eng._mpSend = (a) => { ad.push(T(code) + '/act', { seat: me, kind: a.kind, to: a.to || 0, hole: eng.state.hole, t: Date.now() }); };
      eng._opp = []; for (let i = 1; i < nP; i++) { eng._opp.push(names[(i + me) % nP]); }
      const realAdvance = eng.advance.bind(eng); eng._mpRealAdvance = realAdvance;
      eng.advance = () => { ad.set(T(code) + '/ready/' + me, eng.state.hole); };
      let quitted = isQuit(); let left = false;
      eng._mpQuit = (c) => { quitted = true; left = true; credit(code, c || 0); markQuit(); ad.push(T(code) + '/act', { seat: me, kind: 'quit', to: 0, hole: eng.state.hole, t: Date.now() }); reset(); };
      ctl.stop.push(ad.on(T(code) + '/next', (txt) => { let n = null; try { n = txt ? JSON.parse(txt) : null; } catch (x) { n = null; } eng._mpNext = n ? Object.assign({ end: n.paused ? 0 : Date.now() + n.left }, n) : null; eng.setState({ mpTick: Date.now() }); }));
      let readSent = 0; const gSet = eng.setState.bind(eng); eng.setState = (u) => { gSet(u); const t = eng.state; const r = t.h && t.h.phase === 'done' && isReading(t) ? t.hole : 0; if (r !== readSent && !quitted) { readSent = r; ad.set(T(code) + '/read/' + me, r); } };
      // V83 : fin de partie (vue reçue de l'hôte) : mes jetons restants me sont recrédités une seule fois
      eng._mpEnd = (n) => { if (!ctl.abdDone && !ctl.abdSeen && !ctl.stopped && credit(code, n.stacks[0])) { noteHist(n, n.stacks[0]); setTimeout(wSync, 0); } };
      startTick(eng, ctl);
      let last = -1; ctl.stop.push(ad.on(T(code) + '/view/' + me, (txt) => { if (!txt) { return; } let v; try { v = JSON.parse(txt); } catch (x) { return; } if (left || v.seq <= last) { return; } last = v.seq; if (v.abd || v.parti || v.att) { ctl.abdSeen = true; } if (ctl.pausing) { ctl.pausing = false; eng._mpRelay = null; }
        if (v.relay && ctl.relaySeen !== v.relay + '|' + v.relayAt) { ctl.relaySeen = v.relay + '|' + v.relayAt; showNote(v.relay, v.relayCas); }
        eng.mpApplyView(v);
        // V94 : le message correspond au cas : tapis encore en jeu, « Éliminé » (score gardé) ou « Abandon »
        if (quitted) { if (v.abd || v.parti) { eng.setState({ mpParti: true, mpElim: !!v.parti, tableMsg: v.parti ? 'Éliminé : vous avez quitté la table, votre score est gardé : net ' + v.parti.net + '. Vous regardez la fin de la partie.' : 'Abandon : vous avez quitté la table, la partie ne compte pas pour vous. Vous regardez la fin de la partie.' }); } return; }
        if (v.att && !ctl.abdDone && !ctl.att) { ctl.att = true; eng._mpRelay = { txt: ATT_BAN, pause: true }; eng.setState({ mpAtt: true, depart: false }); }
        if (v.parti && !ctl.abdDone) { ctl.abdDone = true; ctl.parti = v.parti; eng._mpRelay = { txt: PARTI_BAN, pause: true }; if (credit(code, 0)) { noteHist(eng.state, 0); } eng.setState({ mpAbd: true, mpElim: true, mpAtt: false, depart: false }); wSync(); }
        if (v.abd && !ctl.abdDone) { ctl.abdDone = true; ctl.gone = !!v.abd.gone; if (ctl.gone) { eng._mpRelay = { txt: GONE_BAN, pause: true }; } const c = Math.max(0, v.abd.chips || 0); if (credit(code, c)) { noteHist(eng.state, c, v.abd); } eng.setState({ mpAbd: true, mpAtt: false, depart: false }); wSync(); }
        if (ctl.parti) { eng.setState({ tableMsg: PARTI_TXT(ctl.parti.net) }); }
        else if (ctl.abdDone) { eng.setState({ tableMsg: ctl.gone ? GONE_TXT : 'Vous avez été retiré de la partie après 3 tours sans action. En Practice, rien n’est perdu : la partie ne compte pas. Vous regardez la fin de la partie.' }); }
        else if (ctl.att) { eng.setState({ tableMsg: ATT_TXT }); } }));
      // signe de vie de ma place (le remplaçant est choisi parmi les vrais joueurs encore là)
      const beat = () => { if (!quitted && !ctl.abdDone && !ctl.att) { ad.set(T(code) + '/vie/' + me, ts()); } }; beat(); const bi = setInterval(beat, hbMs); ctl.stop.push(() => clearInterval(bi)); if (ad.onDisconnect) { ctl.stop.push(ad.onDisconnect(T(code) + '/vie/' + me, 0)); }
      // surveillance de l'hôte : courte pause « Reprise de la table… », puis reprise de la main
      const watch = () => {
        const t0 = Date.now(); if (t0 - ctl.lastTick > 3000) { ctl.wokeAt = t0; } ctl.lastTick = t0; // réveil après une veille : on attend des nouvelles fraîches avant de décider
        if (t0 - ctl.wokeAt < stale1 / 2 || (ad.online && !ad.online())) { return; }
        const m = metaNow; if (!m || m.state !== 'playing' || quitted || ctl.abdDone || ctl.att || ctl.claiming || ctl.stopped || ctl.role !== 'guest') { return; }
        const t = eng.state; if (t.h && t.h.hole >= 18 && t.h.phase === 'done') { return; }
        const age = now() - vieAt(m); const silent = m.vie === 0 || age > stale1 * 0.6; // V89 : avant le 1er signe de vie de l'hôte, le départ de la partie en tient lieu
        if (!silent) { ctl.silentSince = 0; } else if (!ctl.silentSince) { ctl.silentSince = t0; }
        if (silent && !ctl.pausing) { ctl.pausing = true; eng._mpRelay = { txt: RELAY_BAN, pause: true }; eng.setState({ tableMsg: RELAY_TXT, mpTick: Date.now() }); }
        if (mayClaim(m, ctl.silentSince && t0 - ctl.silentSince > stale2)) { claim(m); }
        if (ctl.silentSince && t0 - ctl.silentSince > lostMs && !ctl.claiming && ctl.role === 'guest' && !ctl.stopped) { interrupted(); } };
      ctl.lastTick = Date.now(); ctl.wokeAt = 0; const wi = setInterval(watch, Math.max(50, Math.round(hbMs / 4))); ctl.stop.push(() => clearInterval(wi)); ctl.watch = watch;
    }
    // V89 : qui peut reprendre la table. Le remplaçant : page de l'hôte fermée (vie = 0) ou 15 s de silence. Un autre vrai joueur :
    // 30 s de silence ; page fermée : 30 s après l'avoir vue fermée (le remplaçant passe d'abord). Avant le 1er signe de vie, le départ de la partie compte.
    function vieAt(m) { return typeof m.vie === 'number' ? m.vie : (m.started || 0); }
    function mayClaim(m, waited) { const age = now() - vieAt(m); return (m.rem === myUid && (m.vie === 0 || age > stale1)) || (m.vie !== 0 && age > stale2) || (m.vie === 0 && !!waited); }
    async function claim(m) {
      ctl.claiming = true; const oldUid = m.host; const oldHs = hostSeat(m);
      try {
        const ok = await ad.transaction(T(code) + '/meta', (cur) => { if (!cur || cur.host !== oldUid || cur.state !== 'playing') { return undefined; } if (!mayClaim(cur, ctl.silentSince && Date.now() - ctl.silentSince > stale2)) { return undefined; } return Object.assign({}, cur, { host: myUid, hs: me, rem: '', vie: now() }); });
        if (!ok) { return; }
        let et = null; try { et = JSON.parse((await ad.get(T(code) + '/etat')) || 'null'); } catch (x) { et = null; }
        if (!et || !et.s || !et.s.h) { interrupted(); return; }
        reset(); asHost(et, oldHs);
      } catch (x) { /* nouvel essai au prochain contrôle */ } finally { ctl.claiming = false; }
    }
    function showNote(n, cas) { eng._mpRelay = { txt: noteBan(n, cas), until: Date.now() + NOTE_MS }; eng.setState({ mpTick: Date.now() }); const tm = setTimeout(() => { eng.setState({ mpTick: Date.now() }); }, NOTE_MS + 100); ctl.stop.push(() => clearTimeout(tm)); }
    function interrupted() {
      ctl.stopped = true; reset(); const c = Math.max(0, (eng.state.stacks || [0])[0] || 0); if (credit(code, c)) { setTimeout(wSync, 0); } markQuit();
      eng._mpRelay = { txt: STOP_BAN, pause: true }; eng.setState({ tableMsg: STOP_TXT, mpStop: true, turnSeat: -1 });
    }

    // ----- hôte : fait tourner la partie (dans son repère : sa place est la place 0 du moteur) -----
    function asHost(et, oldHs) {
      ctl.role = 'host'; const E = (w) => (w - me + nP) % nP; const Wd = (e) => (e + me) % nP;
      const namesE = eng.mpRot(names, me);
      const idle = (et && et.idle) || {}; const abd = (et && et.abd) || {}; const quitReq = (et && et.quitReq) || {}; const ready = (et && et.ready) || {};
      // V94 : parti = joueur sans jetons qui a quitté (« Éliminé », classé, bonus fixé) ; att = joueur absent dont le tapis se joue encore
      const parti = (et && et.parti) || {}; const att = (et && et.att) || {}; const hors = (k) => !!(abd[k] || parti[k]); const absent = (k) => !!(hors(k) || att[k]);
      ctl.idle = idle; ctl.abd = abd; ctl.parties = parti; ctl.attente = att; ctl.auto = false; ctl.quitReq = quitReq;
      const relayed = !!(et && oldHs !== undefined && oldHs !== me);
      eng._mpOn = true; eng._mpSend = null; eng._humans = {}; eng._opp = namesE.slice(1);
      // V89 (décision de Cédric du 22/12/2026) : le joueur qui part abandonne, sa place reste vide (plus de joueur simulé à sa place)
      const syncAbd = () => { const a = []; Object.keys(abd).forEach((k) => { a[E(Number(k))] = abd[k].hole || 1; }); eng._abdSeats = a; };
      // cas de l'hôte parti : des jetons = abandon ; tapis en cours = on attend la fin du trou ; plus de jetons = éliminé
      let cas = '';
      if (relayed && !hors(oldHs)) { const S0 = et.s; const o0 = (oldHs - et.H + nP) % nP; const riche = (S0.stacks[o0] || 0) > 0; const joue = S0.h.phase !== 'done' && !S0.h.folded[o0] && !(S0.h.out && S0.h.out[o0]);
        cas = riche ? 'abd' : (joue ? 'att' : 'elim'); if (cas === 'abd') { abd[oldHs] = { chips: 0, self: false, gone: true, hole: et.hole || 1 }; } if (cas === 'att') { att[oldHs] = { gone: true }; } }
      syncAbd();
      humans.forEach((w) => { if (w !== me && !hors(w)) { eng._humans[E(w)] = true; } });
      let seq = et ? (et.seq || 0) + 10 : 0; const doneIds = {}; if (et && et.hole && Array.isArray(et.done)) { et.done.forEach((k) => { doneIds[k] = et.hole; }); } let lastKey = ''; let pending = false; let note = '';
      if (!et) { eng.setState(eng.initial({ nP, course: meta.course, pseudo: names[me], pseudoDraft: names[me], hist: HI() })); wSync(); }
      else {
        // reconstruction de la partie enregistrée, tournée dans le repère du nouvel hôte
        const r = (me - et.H + nP) % nP; const R = (a) => eng.mpRot(a, r); const ri = (x) => (x - r + nP) % nP; const S = et.s;
        const mk = (h) => { const g = JSON.parse(JSON.stringify(h)); ['out', 'hands', 'rb', 'tot', 'folded', 'allin', 'acted', 'status', 'tag', 'rec', 'reveal', 'gains', 'wk', 'ab', 'bf', 'eh'].forEach((f) => { if (Array.isArray(g[f])) { g[f] = R(g[f]); } }); g.dealer = ri(g.dealer); g.turn = ri(g.turn);
          if (Array.isArray(g.status)) { g.status = g.status.map((x) => (x === 'À VOUS' || x === 'À JOUER' ? 'EN JEU' : x)); } return g; };
        if (!eng.state || !eng.state.h) { eng.setState(eng.initial({ nP, course: meta.course, pseudo: names[me], pseudoDraft: names[me], hist: HI() })); }
        if (relayed) { note = relayNote(names[oldHs], cas); ctl.relayAt = Date.now(); }
        const eo = relayed ? E(oldHs) : -1; const mark = (h) => { if (!Array.isArray(h.ab)) { h.ab = new Array(nP).fill(0); } h.ab[eo] = et.hole || 1; return h; };
        const pace = eng._pace; let out;
        if (S.h.phase === 'done' && S.pre) { out = eng.showdown(mk(S.pre.h), R(S.pre.st), [], R(S.pre.strokes)); }
        else if (S.h.phase === 'done') { out = { h: mk(S.h), stacks: R(S.stacks), strokes: R(S.strokes), log: [], tableMsg: '', why: '', aiPending: false }; }
        else { const hh = mk(S.h); const st0 = R(S.stacks);
          // trou en cours : le joueur parti abandonne tout de suite (couché, ses mises restent au pot, ses jetons quittent la table)
          if (cas === 'abd') { abd[oldHs].chips = Math.max(0, st0[eo] || 0); st0[eo] = 0; mark(hh); hh.folded[eo] = true; hh.status[eo] = 'ABANDON'; }
          eng._pace = pace; out = eng.run(hh, st0, [], R(S.strokes)); }
        if (cas === 'abd' && S.h.phase === 'done') { abd[oldHs].chips = Math.max(0, out.stacks[eo] || 0); out.stacks = out.stacks.slice(); out.stacks[eo] = 0; mark(out.h); }
        ctl.resumedAt = et.hole; out.hole = et.hole; if (out.turnSeat === undefined) { out.turnSeat = -1; } if (note) { out.tableMsg = note + (out.tableMsg || ''); }
        eng.setState(out); wSync(); if (relayed) { eng._mpRelay = null; showNote(names[oldHs], cas || (parti[oldHs] ? 'elim' : 'abd')); }
      }
      const rawSet = eng.setState.bind(eng);
      const reading = {}; let nx = null; const nextMs = o.nextMs || NEXT_MS; const pauseMax = o.pauseMax || PAUSE_MAX;
      const others = () => humans.filter((w) => w !== me);
      const readers = () => humans.filter((k) => !absent(k) && nx && reading[k] === nx.hole);
      const nxPub = () => { if (!nx) { return; } const t0 = Date.now(); const paused = !nx.runSince; const left = paused ? nx.remain : Math.max(0, nx.remain - (t0 - nx.runSince)); const rd = readers();
        const info = { hole: nx.hole, left, paused, who: rd.length ? names[rd[0]] : '', ready: humans.filter((k) => ready[k] === nx.hole || absent(k)), wait: humans.filter((k) => ready[k] !== nx.hole && !absent(k)).map((k) => names[k]) };
        eng._mpNext = Object.assign({ end: paused ? 0 : t0 + left }, info); ad.set(T(code) + '/next', JSON.stringify(info)); rawSet({ mpTick: t0 }); };
      const nxUpdate = () => { const s = eng.state; if (ctl.role !== 'host') { return; }
        if (!s.h || s.h.phase !== 'done' || s.h.hole >= 18) { if (nx) { clearTimeout(nx.t); clearTimeout(nx.pt); nx = null; eng._mpNext = null; ad.set(T(code) + '/next', ''); } return; }
        if (!nx || nx.hole !== s.hole) { if (nx) { clearTimeout(nx.t); clearTimeout(nx.pt); } nx = { hole: s.hole, remain: nextMs, runSince: 0, pauseStart: 0, pausedTotal: 0, noPause: false }; }
        const t0 = Date.now(); const pause = !nx.noPause && readers().length > 0;
        if (pause) { if (nx.runSince) { nx.remain = Math.max(0, nx.remain - (t0 - nx.runSince)); nx.runSince = 0; clearTimeout(nx.t); }
          if (!nx.pauseStart) { nx.pauseStart = t0; nx.pt = setTimeout(() => { if (nx) { nx.noPause = true; nxUpdate(); } }, Math.max(0, pauseMax - nx.pausedTotal)); } }
        else { if (nx.pauseStart) { nx.pausedTotal += t0 - nx.pauseStart; nx.pauseStart = 0; clearTimeout(nx.pt); }
          if (!nx.runSince) { nx.runSince = t0; clearTimeout(nx.t); const h = nx.hole; nx.t = setTimeout(() => { const t = eng.state; if (t.hole !== h || !t.h || t.h.phase !== 'done') { return; } humans.forEach((k) => { if (!hors(k)) { ready[k] = h; } }); tryNext(); }, nx.remain); } }
        nxPub(); };
      ctl.stop.push(() => { if (nx) { clearTimeout(nx.t); clearTimeout(nx.pt); } nx = null; });
      ctl.nextState = () => nx;
      // V83 : fin de partie : les jetons restants de l'hôte lui sont recrédités une seule fois (pas après un abandon, déjà recrédités)
      eng._mpEnd = (n) => { if (!abd[me] && credit(code, n.stacks[0])) { noteHist(n, n.stacks[0]); setTimeout(wSync, 0); } };
      const realHuman = (e) => e === 0 || !!eng._humans[e];
      const origAct = eng.heroAct.bind(eng); eng.heroAct = (k, to, st) => { const who = st === undefined ? me : Wd(st); if (!ctl.auto) { idle[who] = 0; } return origAct(k, to, st); };
      // V94 : départ d'un vrai joueur, quel que soit le moyen (bouton, page fermée, réseau perdu, veille)
      const departSeat = (who, gone) => { if (hors(who) || !eng.state || !eng.state.h) { return; } const s = eng.state; const e = E(who); const h = s.h; if (h.hole >= 18 && h.phase === 'done') { return; } // partie finie : tout le monde est classé
        if (s.stacks[e] > 0) { abandonSeat(who, gone); return; }
        if (h.phase !== 'done' && !h.folded[e] && !(h.out && h.out[e])) { if (!att[who]) { att[who] = { gone: !!gone }; lastKey = ''; publish(); } return; } // tapis en cours : à la fin du trou
        elimSeat(who, gone || !!(att[who] && att[who].gone)); };
      const elimSeat = (who, gone) => { if (hors(who)) { return; } const s = eng.state; const e = E(who); const b = eng.bilanDepart(s, e); const upd = { h: JSON.parse(JSON.stringify(s.h)) }; eng.fixeBonus(upd.h, e, b.bonus);
        if (s.pre) { upd.pre = JSON.parse(JSON.stringify(s.pre)); eng.fixeBonus(upd.pre.h, e, b.bonus); }
        parti[who] = { hole: b.trou, net: eng.signed(b.net), bonus: b.bonus, gone: !!gone }; delete att[who]; delete eng._humans[e]; lastKey = ''; eng.setState(upd); tryNext(); nxUpdate(); };
      const abandonSeat = (who, gone) => { if (hors(who)) { return; } const s = eng.state; const st = s.stacks.slice(); const e = E(who); const hole = s.hole || 1;
        delete att[who]; abd[who] = { chips: Math.max(0, st[e]), self: !!quitReq[who], gone: !!gone, hole }; st[e] = 0; syncAbd(); lastKey = ''; const upd = { stacks: st }; // V94 : envoyé tout de suite, même en fin de trou
        let h = null; let live = false; if (s.h) { h = JSON.parse(JSON.stringify(s.h)); if (!Array.isArray(h.ab)) { h.ab = new Array(nP).fill(0); } h.ab[e] = hole; if (h.phase !== 'done') { live = !h.folded[e]; h.folded[e] = true; h.status[e] = 'ABANDON'; } upd.h = h; }
        if (s.pre) { const pre = JSON.parse(JSON.stringify(s.pre)); if (!Array.isArray(pre.h.ab)) { pre.h.ab = new Array(nP).fill(0); } pre.h.ab[e] = hole; upd.pre = pre; }
        if (who === me) { const nv = credit(code, abd[me].chips); if (nv) { upd.pts = nv.pts; noteHist(s, abd[me].chips, abd[me]); } upd.tableMsg = 'Vous avez été retiré de la partie après 3 tours sans action. En Practice, rien n’est perdu : la partie ne compte pas.'; }
        if (who !== me) { delete eng._humans[e]; }
        if (live && h.phase === 'bet') { eng.setState(Object.assign({}, eng.run(h, st, (s.log || []).slice(), s.strokes), who === me ? { pts: upd.pts, tableMsg: upd.tableMsg } : {})); } else { eng.setState(upd); }
        tryNext(); nxUpdate(); };
      const holeKey = () => { const s = eng.state; return s.hole + '|' + s.h.phase + '|' + s.h.turn + '|' + s.h.round + '|' + s.h.pot + '|' + (s.turnSeat === undefined ? '' : s.turnSeat); };
      const save = () => { const s = eng.state; try { ad.set(T(code) + '/etat', JSON.stringify({ v: 1, H: me, seq, done: Object.keys(doneIds).filter((k) => doneIds[k] === s.hole), hole: s.hole, s: { h: s.h, stacks: s.stacks, strokes: s.strokes, pre: s.pre || null, turnSeat: s.turnSeat === undefined ? -1 : s.turnSeat }, abd, parti, att, idle, quitReq, ready, t: Date.now() })); } catch (x) { /* réseau */ } };
      ctl.save = save;
      const publish = () => {
        pending = false; if (ctl.role !== 'host') { return; } const s = eng.state; if (!s.h) { return; } const key = holeKey() + '|' + s.h.status.join(','); if (key === lastKey) { return; } lastKey = key; seq++;
        const fresh = ctl.relayAt && Date.now() - ctl.relayAt < 8000 && note;
        others().forEach((w) => { const v = eng.mpViewFor(E(w), namesE); v.seq = seq; if (abd[w]) { v.abd = abd[w]; } else if (parti[w]) { v.parti = parti[w]; } else if (att[w]) { v.att = true; } else if (fresh) { if (v.tableMsg.indexOf(note) !== 0) { v.tableMsg = note + v.tableMsg; } v.relay = names[oldHs]; v.relayCas = cas; v.relayAt = ctl.relayAt; } ad.set(T(code) + '/view/' + w, JSON.stringify(v)); });
        save();
        const qk = Object.keys(quitReq).map(Number).find((k) => !hors(k) && (s.h.phase === 'done' || (s.h.folded && s.h.folded[E(k)]))); if (qk !== undefined && !(s.h.hole >= 18 && s.h.phase === 'done')) { departSeat(qk); return; }
        const ak = s.h.phase === 'done' ? Object.keys(att).map(Number).find((k) => !hors(k)) : undefined; if (ak !== undefined) { if (s.stacks[E(ak)] > 0) { abandonSeat(ak, att[ak].gone); } else { elimSeat(ak, att[ak].gone); } return; } // fin du tapis d'un joueur absent
        clearTimeout(ctl.turnTimer);
        nxUpdate();
        if (s.h.phase === 'bet' && s.turnSeat >= 0 && realHuman(s.turnSeat) && !hors(Wd(s.turnSeat))) { const e = s.turnSeat; const who = Wd(e); const hk = holeKey(); ctl.turnTimer = setTimeout(() => { const t = eng.state; if (ctl.role === 'host' && holeKey() === hk) { const toCall = t.h.cur - t.h.rb[e]; ctl.auto = true; try { eng.heroAct(quitReq[who] || toCall > 0 ? 'fold' : 'call', 0, e); } finally { ctl.auto = false; } idle[who] = (idle[who] || 0) + 1; if (idle[who] >= 3 || quitReq[who]) { abandonSeat(who); } } }, quitReq[who] ? 0 : (o.turnMs || TURN_MS)); }
      };
      const origSet = eng.setState.bind(eng); eng.setState = (u) => { origSet(u); if (u && (u.h || u.stacks) && !pending) { pending = true; Promise.resolve().then(publish); } const t = eng.state; const r = t.h && t.h.phase === 'done' && isReading(t) ? t.hole : 0; if (r !== (reading[me] || 0)) { reading[me] = r; nxUpdate(); } };
      ctl.stop.push(ad.onChildAdded(T(code) + '/act', (id, a) => { if (ctl.role !== 'host' || !a || a.done || doneIds[id]) { return; } doneIds[id] = a.kind === 'quit' ? -1 : a.hole; // actions déjà jouées (horloges des appareils différentes : on ne se fie pas à l'ordre des clés)
        const w = Number(a.seat); if (w === me || humans.indexOf(w) < 0) { return; }
        if (a.kind === 'quit') { if (!hors(w)) { quitReq[w] = true; const t = eng.state; if (t.h && (t.h.phase === 'done' || (t.h.folded && t.h.folded[E(w)]))) { departSeat(w); } else { lastKey = ''; publish(); } } return; }
        if (hors(w) || a.hole !== eng.state.hole) { return; } eng.heroAct(a.kind, a.to, E(w)); }));
      const realAdvance = eng.advance.bind(eng);
      others().forEach((k) => { ctl.stop.push(ad.on(T(code) + '/read/' + k, (v) => { reading[k] = v || 0; nxUpdate(); })); });
      startTick(eng, ctl);
      const tryNext = () => { const s = eng.state; if (ctl.role !== 'host' || !s.h || s.h.phase !== 'done' || s.h.hole >= 18) { return; } if (humans.every((k) => ready[k] === s.hole || absent(k))) { realAdvance(false); } };
      others().forEach((k) => { ctl.stop.push(ad.on(T(code) + '/ready/' + k, (v) => { ready[k] = v; tryNext(); nxUpdate(); })); });
      eng.advance = () => { ready[me] = eng.state.hole; tryNext(); nxUpdate(); };
      ctl.hostReadyState = () => ready;
      // signe de vie de l'hôte, choix du remplaçant (le premier vrai joueur encore là), départ volontaire
      const vie = {}; others().forEach((k) => { ctl.stop.push(ad.on(T(code) + '/vie/' + k, (v) => { vie[k] = v || 0; if (v === 0 && ctl.role === 'host' && !hors(k)) { departSeat(k, true); } })); });
      const pickRem = () => { const c = others().filter((k) => !absent(k) && seatsObj[k] && now() - (vie[k] || 0) < stale1)[0]; const u = c === undefined ? '' : seatsObj[c].uid; if (metaNow && metaNow.host === myUid && (metaNow.rem || '') !== u) { metaNow = Object.assign({}, metaNow, { rem: u }); ad.set(T(code) + '/meta/rem', u); } };
      const beat = () => { if (ctl.role === 'host' && metaNow && metaNow.host === myUid) { ad.set(T(code) + '/meta/vie', ts()); pickRem(); } };
      ad.set(T(code) + '/meta/hs', me); beat(); const bi = setInterval(beat, hbMs); ctl.stop.push(() => clearInterval(bi)); ctl.pickRem = pickRem;
      if (ad.onDisconnect) { ctl.stop.push(ad.onDisconnect(T(code) + '/meta/vie', 0)); }
      eng._mpQuit = (c) => { save(); credit(code, c || 0); markQuit(); ctl.role = ''; ad.set(T(code) + '/meta/vie', 0); reset(); };
      if (cas === 'elim') { elimSeat(oldHs, true); }
      pending = true; Promise.resolve().then(publish);
    }

    // l'hôte qui a perdu la main (veille, réseau) ne la reprend pas : il regarde la fin de la partie
    base.push(ad.on(T(code) + '/seats', (S) => { if (S) { profs(S); if (eng.state && eng.state.h) { eng.setState({ mpTick: Date.now() }); } } }));
    base.push(ad.on(T(code) + '/meta', (m) => { metaNow = m; if (m && ctl.role === 'host' && m.host !== myUid) { reset(); asGuest(false); } }));
    if (meta.host === myUid) {
      let et = null; try { et = JSON.parse((await ad.get(T(code) + '/etat')) || 'null'); } catch (x) { et = null; }
      asHost(et && et.H === me && et.s && et.s.h ? et : null);
    } else { asGuest(true); }
    return ctl;
  }
  // V90 (décision de Cédric du 22/12/2026) : pendant une partie à plusieurs, l'écran du téléphone ne se met pas en veille tout seul
  // (si le navigateur le permet). Arrêt : fin des 18 trous, joueur parti ou retiré, partie interrompue. L'hôte garde l'écran allumé
  // jusqu'au bout, même retiré : son appareil fait tourner la table. Les règles d'abandon (V89) ne changent pas.
  // Somabay a déjà sa propre protection (SB.eveil) : rien ici, pour ne pas la demander deux fois.
  function eveil(eng, ctl) {
    if (window.SB || !navigator.wakeLock || !navigator.wakeLock.request) { return; }
    let lock = null; let busy = false; let retry = 0; const QK = 'greencut.mpq.' + ctl.code + '.' + ctl.seat;
    const wants = () => { const s = eng.state; if (!eng._mpQuit || !s || !s.h || s.mpStop || (s.h.hole >= 18 && s.h.phase === 'done')) { return false; }
      if (ctl.role === 'guest' && (ctl.abdDone || s.mpAbd)) { return false; } try { return !localStorage.getItem(QK); } catch (x) { return true; } };
    const drop = () => { const l = lock; lock = null; if (l) { Promise.resolve(l.release()).catch(() => { /* déjà rendu */ }); } };
    const check = () => {
      if (!wants()) { drop(); return; } if (lock || busy || document.visibilityState !== 'visible' || Date.now() < retry) { return; }
      busy = true; Promise.resolve().then(() => navigator.wakeLock.request('screen')).then((l) => { lock = l; l.addEventListener('release', () => { if (lock === l) { lock = null; } }); if (!wants()) { drop(); } })
        .catch(() => { retry = Date.now() + 15000; /* refusé (batterie faible…) : nouvel essai plus tard, la partie continue */ }).then(() => { busy = false; }); };
    setInterval(check, 1000); document.addEventListener('visibilitychange', () => { retry = 0; check(); }); check();
  }
  async function autoAttach(eng) {
    const q = new URLSearchParams(location.search); const code = q.get('mp'); const seat = Number(q.get('seat') || 0);
    try { const ad = await fbAdapter(); eveil(eng, await attach(eng, { adapter: ad, code, seat })); eng.setState({ mpCode: code, mpSeat: seat, mpError: '' }); }
    catch (e) { eng.setState({ mpError: String(e && e.message || e) }); }
  }
  window.GreencutMP = { carte, memAdapter, fbAdapter, createTable, joinTable, watchLobby, startGame, attach, autoAttach, TURN_MS, STAKE, setBet, payStake, credit, memDrop, HB_MS, STALE_MS };
})();
