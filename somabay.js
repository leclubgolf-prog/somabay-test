/* SOMABAY WORLD CUP 2027 – couche propre au jeu Somabay (étape 1, version S01).
   Chargé sur toutes les pages du jeu Somabay, APRÈS golfs.js et fiches.js et AVANT engine.js.
   Le moteur de Greencut (engine.js) n'est pas modifié par ce fichier : il est adapté au moment où il se déclare
   (liens, textes de la table, Practice, profil). Rien ici ne touche au jeu Greencut.
   Décisions de Cédric : docs/somabay/decisions_somabay.md ; cahier des charges : docs/somabay/cahier_des_charges.md. */
(function () {
  'use strict';
  var W = window;
  var SB = W.SB = W.SB || {};
  SB.NOM = 'Somabay World Cup 2027';
  SB.ORGA = 'LeClub Golf';
  SB.LIENS = { leclub: 'https://www.leclub-golf.com', somabay: 'https://somabaygolf.com/' };
  SB.MULTI = !!W.SB_MULTI; // variante multijoueur (Firebase) ou version de secours
  SB.JETONS = 10000;
  SB.FIN_COMPETITION = 'la fin de la compétition (finale nationale, octobre 2027)';
  SB.ETAPES = [
    { n: 1, titre: 'Inscription et Practice', quand: 'Dès maintenant', txt: 'Inscrivez-vous, choisissez votre région et découvrez la table en Practice, sur tous les parcours du réseau.' },
    { n: 2, titre: 'Qualifications', quand: 'Avril → août 2027', txt: 'Cartes illimitées sur les parcours de votre région. Vos 4 meilleures cartes au net comptent. Le Top 50 de chaque région se qualifie (Top 25 sous 50 inscrits), ex æquo compris.' },
    { n: 3, titre: 'Finales régionales', quand: 'Septembre 2027', txt: '13 finales, une par région, en même temps. Un tour par jour pendant 4 jours, à l’heure que vous voulez. Cut après le tour 2. Les 5 premiers (ex æquo compris) vont en finale nationale.' },
    { n: 4, titre: 'Finale nationale', quand: 'Octobre 2027', txt: 'Au Golf de Belle Dune. Un tour par jour pendant 4 jours, à l’heure que vous voulez, sans cut. Les 2 premiers sont invités à la finale internationale.' }
  ];
  SB.EGYPTE = { titre: 'Finale internationale en Égypte', quand: 'Décembre 2027', txt: 'À Somabay, en Égypte. Les 2 premiers de la finale nationale y sont invités, après vérification de leur identité.' };
  // Cartes LeClub Golf de démonstration (site de test) : numéro -> golf de rattachement et date de fin de validité
  SB.CARTES = {
    '10010001': { golf: 'sb-ugolf-mionnay', fin: '2027-12-31' },
    '10010002': { golf: 'sb-golf-bourbon-la-reunion', fin: '2027-12-31' },
    '10010003': { golf: 'sb-golf-de-saint-cast-cote-demeraude', fin: '2027-06-30' },
    '10010004': { golf: 'sb-golf-de-belle-dune', fin: '2026-10-31' }
  };
  SB.CODE_TEST = '123456';

  // ---------- liste des golfs ----------
  var G = W.SB_GOLFS || { regions: [], finales: {}, nationale: '', golfs: [] };
  var BY = {}; G.golfs.forEach(function (g) { BY[g.id] = g; });
  SB.golfs = G.golfs; SB.regions = G.regions; SB.finales = G.finales; SB.nationale = G.nationale;
  SB.golf = function (id) { return BY[id] || null; };
  SB.estFinale = function (id) { return Object.keys(G.finales).some(function (r) { return G.finales[r] === id; }); };
  SB.norm = function (t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  // Fiche de démonstration (par 72) tant que la vraie fiche n'est pas fournie (fiches.js)
  var DEMO = { pars: [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 5, 4],
    m: [345, 325, 150, 465, 360, 335, 165, 370, 480, 350, 140, 355, 470, 380, 330, 175, 490, 365],
    idx: [7, 11, 17, 3, 1, 9, 15, 5, 13, 8, 18, 4, 2, 10, 12, 16, 6, 14] };
  SB.DEMO = DEMO;
  SB.fiche = function (id) { var f = (W.SB_FICHES || {})[id]; return f && Array.isArray(f.pars) && f.pars.length === 18 ? f : null; };
  SB.courses = function () {
    var out = {};
    G.golfs.forEach(function (g) {
      var f = SB.fiche(g.id); var d = f || DEMO; var m = d.m || (d.yards ? d.yards.map(function (y) { return Math.round(y * 0.9144); }) : DEMO.m);
      var role = g.id === G.nationale ? 'Parcours de la finale nationale. ' : (SB.estFinale(g.id) ? 'Parcours de la finale régionale ' + g.region + '. ' : '');
      out[g.id] = { id: g.id, name: g.nom, short: g.nom.replace(/^(Golf (Club )?(de |du |des |d’|d')?)/, '').trim() || g.nom, place: g.ville + ' (' + g.cp + ') · ' + g.region, country: 'France',
        tee: f ? (f.tee || 'fiche du parcours') : 'fiche de démonstration', plays: 0, status: 'ok', pars: d.pars.slice(), m: m.slice(), idx: (d.idx || DEMO.idx).slice(), names: Array(18).fill(''),
        demoDist: !f, sb: true, tip: role + (f ? 'Fiche réelle du parcours.' : 'Fiche de démonstration (par 72) en attendant la vraie fiche du parcours.') };
    });
    return out;
  };
  W.SB_COURSES = SB.courses();

  // ---------- heure de Paris ----------
  SB.heureParis = function (d) { try { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(d || new Date()).replace(':', ' h ') + ' (heure de Paris)'; } catch (e) { return ''; } };
  SB.dateParis = function (d) { try { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric' }).format(d || new Date()); } catch (e) { return ''; } };
  SB.dateCourte = function (iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };

  // ---------- compte du joueur ----------
  var CK = 'sb.compte', NK = 'sb.numeros';
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage */ } };
  SB.compte = function () { var c = get(CK); if (!(c && c.h && c.region)) { return null; } try { var p = localStorage.getItem('greencut.pseudo'); if (p) { c.pseudo = p; } } catch (e) { /* stockage */ } return c; };
  SB.enregistrer = function (c) { put(CK, c); try { localStorage.setItem('greencut.pseudo', c.pseudo); } catch (e) { /* stockage */ } return c; };
  SB.deconnecter = function () { try { localStorage.removeItem(CK); } catch (e) { /* stockage */ } };
  // S10 : bouton TEST « Nouvelle inscription » (accueil). L'appareil repart de zéro : compte et cartes de qualification retirés
  // de l'appareil (les cartes de finale sont déjà rangées par compte), nouvel identifiant en ligne. Rien n'est effacé dans la base.
  SB.reinscrire = function () {
    SB.deconnecter();
    ['sb.cartes', 'sb.qualif', 'sb.finaleTable', 'sb.nationaleTable', 'greencut.partie', 'greencut.abandon', 'greencut.uid'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* stockage */ } });
    // 06 39 98 xx xx : numéros réservés à la fiction, attribués à personne
    var go = function () { location.href = 'Inscription.html?sbtest=nouveau&n=063998' + String(Math.floor(Math.random() * 10000)).padStart(4, '0'); };
    avecDelai(SB.fb().then(function (f) { return f ? W.firebase.auth().signOut() : null; }), 4000).then(go, go);
  };
  // Numéro de mobile : format français (06 / 07) ou international (+33, +262, +687, +689…). Rend le numéro au format +XX… ou null.
  SB.numero = function (t) {
    var s = String(t || '').replace(/[\s.\-()]/g, '');
    if (/^00\d+$/.test(s)) { s = '+' + s.slice(2); }
    if (/^0[67]\d{8}$/.test(s)) { return '+33' + s.slice(1); }
    if (/^\+33[67]\d{8}$/.test(s)) { return s; }
    if (/^\+(262|269|590|594|596|508|681|687|689)\d{6,9}$/.test(s)) { return s; }
    return null;
  };
  SB.masque = function (n) { return n ? n.slice(0, 3) + ' ' + n.slice(3, 4) + ' •• •• ' + n.slice(-4, -2) + ' ' + n.slice(-2) : ''; };
  // Le numéro n'est jamais gardé en clair : seule une empreinte (SHA-256) sert à vérifier « un seul compte par numéro ».
  SB.empreinte = function (n) {
    var txt = 'somabay-2027|' + n;
    if (W.crypto && W.crypto.subtle && W.TextEncoder) {
      return W.crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
    }
    var h = 5381; for (var i = 0; i < txt.length; i++) { h = ((h << 5) + h + txt.charCodeAt(i)) >>> 0; } return Promise.resolve('d' + h.toString(16));
  };
  SB.carte = function (num) {
    var n = String(num || '').replace(/\D/g, ''); var c = SB.CARTES[n];
    if (!c) { return { ok: false, why: 'Carte introuvable. Vérifiez le numéro, ou continuez sans carte et choisissez votre région.' }; }
    var g = SB.golf(c.golf); var today = new Date().toISOString().slice(0, 10);
    if (c.fin < today) { return { ok: false, expiree: true, why: 'Cette carte a expiré le ' + SB.dateCourte(c.fin) + ' : elle ne donne pas de région. Continuez sans carte et choisissez votre région.' }; }
    return { ok: true, num: n, golf: g.id, region: g.region, fin: c.fin };
  };
  SB.carteTexte = function (n) { n = String(n || ''); return n.slice(0, 4) + ' ' + n.slice(4); };

  // Registre des numéros : version normale = base Somabay (Firebase, compartiment « somabay ») ; secours = cet appareil seulement
  SB.fb = function () {
    if (!SB.MULTI || !W.GREENCUT_FIREBASE) { return Promise.resolve(null); }
    var cfg = W.GREENCUT_FIREBASE; var base = 'https://www.gstatic.com/firebasejs/10.12.5/';
    var load = function (u) { return new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); };
    if (!W.__gcFbLoad) { W.__gcFbLoad = W.firebase ? Promise.resolve() : load(base + 'firebase-app-compat.js').then(function () { return load(base + 'firebase-auth-compat.js'); }).then(function () { return load(base + 'firebase-database-compat.js'); }); }
    return W.__gcFbLoad.then(function () {
      if (!W.firebase.apps.length) { W.firebase.initializeApp(cfg); }
      var a = W.firebase.auth(); return (a.currentUser ? Promise.resolve({ user: a.currentUser }) : a.signInAnonymously()).then(function (r) { return { uid: r.user.uid, db: W.firebase.database() }; });
    });
  };
  var avecDelai = function (p, ms) { return Promise.race([p, new Promise(function (ok) { setTimeout(function () { ok('delai'); }, ms); })]); };
  // Rend { etat: 'nouveau' } ou { etat: 'connu', fiche: {p, r, g} } (compte déjà créé avec ce numéro)
  SB.chercherNumero = function (h) {
    var local = get(NK) || {}; var loc = local[h] ? { etat: 'connu', fiche: local[h], ou: 'appareil' } : { etat: 'nouveau' };
    return avecDelai(SB.fb().then(function (f) {
      if (!f) { return loc; }
      return f.db.ref('somabay/num/' + h).get().then(function (s) { var v = s.val(); return v ? { etat: 'connu', fiche: v, ou: 'base' } : loc; });
    }).catch(function () { return loc; }), 6000).then(function (r) { return r === 'delai' ? loc : r; });
  };
  SB.reserverNumero = function (h, fiche) {
    var local = get(NK) || {}; local[h] = fiche; put(NK, local);
    return avecDelai(SB.fb().then(function (f) {
      if (!f) { return { ok: true, ou: 'appareil' }; }
      return f.db.ref('somabay/num/' + h).transaction(function (cur) { return cur ? undefined : fiche; }).then(function (r) { return r.committed ? { ok: true, ou: 'base' } : { ok: false, fiche: r.snapshot && r.snapshot.val ? r.snapshot.val() : null }; });
    }).catch(function () { return { ok: true, ou: 'appareil' }; }), 6000).then(function (r) { return r === 'delai' ? { ok: true, ou: 'appareil' } : r; });
  };

  // ---------- pages ----------
  var file = (location.pathname.split('/').pop() || '').replace(/\.html$/, '').replace(/\.dc$/, '');
  SB.PAGE = file;
  var LIBRES = ['', 'index', 'Ouverture', 'OuvertureMobile', 'OuvertureMobilePaysage', 'Inscription', 'Reglement'];
  if (LIBRES.indexOf(file) < 0 && !SB.compte() && !/[?&]sbtest=libre/.test(location.search)) { location.replace('OuvertureMobile.html'); }
  SB.lien = function (k) {
    return { accueil: 'Accueil.html', practice: 'Practice.html', qualif: 'Qualifications.html', finale: 'Finale.html', nationale: 'Nationale.html', classement: 'Classement.html', reglement: 'Reglement.html', apprendre: 'ParcoursMobile.html',
      profil: 'TableMobile.html?go=profil&from=mode', favoris: 'TableMobile.html?go=profil&tab=fav&from=mode', table: 'TableMobile.html', salon: 'SalonMobile.html?m=create' }[k] || 'Accueil.html';
  };

  // ---------- adaptation du moteur (engine.js) ----------
  var TXT = {
    gateTitle: 'Practice · partie libre',
    gateIntro: '10 000 jetons offerts pour cette partie. Elle ne compte pour rien : à la fin, les jetons disparaissent, rien n’est crédité.',
    start: 'Jouer avec 10 000 jetons offerts',
    quit: 'Quitter la partie : rien n’est perdu, cette partie de Practice ne compte pas. Les jetons disparaissent, rien n’est crédité. Les autres joueurs continuent sans vous.'
  };
  // Somabay n'a ni fees, ni points, ni solde (décisions de Cédric du 19/12/2026 et du 20/12/2026) : tout texte affiché par les
  // pages de jeu reprises de Greencut passe par ce dictionnaire. Les mots du poker restent pour les jetons à la table
  // (miser, mise, relancer, suivre, pot, tapis : des jetons de compétition sans valeur) ; « mise de départ » et « mise perdue »
  // restent interdits. Le test outils/somabay/e2e_mots.py échoue si un mot interdit reste visible.
  var NBSP = '[\\d\u00a0\u202f ]';
  var MOTS = [
    // quitter une partie de Practice : rien n'est perdu, la partie ne compte pas
    [/Quitter et perdre ma mise/g, 'Quitter la partie'],
    [/Partie (\d+) abandonnée : mise perdue(, jetons restants recrédités)?/g, 'Partie $1 quittée : elle ne compte pas'],
    [/Partie abandonnée/g, 'Partie quittée'],
    [new RegExp('[+−-]?' + NBSP + '+ pts recrédités', 'g'), ''], [/[+−-]?0 pt rendu/g, ''],
    [/ ?Votre score est enregistré tout de suite et vos [\d\u00a0\u202f ]+ pts de jetons sont recrédités\. Ce n’est pas un abandon\./g, ' Votre score est enregistré tout de suite. Ce n’est pas un abandon.'],
    [/Vous avez quitté la table : la mise de départ \(10 000 pts\) est perdue ; [^.]*\./g, 'Vous avez quitté la partie : rien n’est perdu, cette partie de Practice ne compte pas.'],
    [/Vous avez quitté la table : les 10 000 pts engagés dans cette partie sont perdus\./g, 'Vous avez quitté la partie : rien n’est perdu, cette partie de Practice ne compte pas.'],
    [/^Vos jetons ont été recrédités\.$/g, 'Les jetons de cette partie disparaissent : en Practice, rien n’est crédité.'],
    [/Partie (\d+) : mise de départ/g, 'Partie $1 : 10 000 jetons offerts'],
    [/Partie (\d+) : retour des jetons/g, 'Partie $1 : jetons rendus au jeu'],
    [/ · recrédités sur votre solde à la fin de la partie/g, ''],
    [/Vous n’avez plus de jetons\. Recharger 10 000 pts contre 100 fees \?[^]*$/g, 'Vous n’avez plus de jetons.'],
    // pénalité au golf : un coup, jamais un « point »
    [/(\d+) points? de pénalité/g, function (m, n) { return n + (n === '1' ? ' coup' : ' coups') + ' de pénalité'; }],
    // leçons « Apprendre »
    [/(\d[\d\u00a0\u202f ]*) points de jetons/g, '$1 jetons'],
    [/(\d+) points? à cocher/g, function (m, n) { return n + (n === '1' ? ' élément' : ' éléments') + ' à cocher'; }],
    [/Points cochés/g, 'Éléments cochés'], [/un point vous paraît flou/g, 'un élément vous paraît flou'], [/les points ci-dessus/g, 'les éléments ci-dessus'],
    // dernier filet : pts -> jetons
    [new RegExp('(\\d' + NBSP + '*?)[\\s\u00a0\u202f]*pts\\b', 'g'), '$1 jetons'], [/\bpts\b/g, 'jetons'], [/\bpt\b/g, 'jeton']
  ];
  // ce qui parle encore d'argent après le dictionnaire n'a pas de sens dans Somabay : le texte n'est pas affiché
  var ARGENT = /\b(fees?|FEES|[Ss]oldes?|SOLDE|[Cc]onversions?|[Cc]onverti\w*|[Rr]econverti\w*|recrédit\w*|prélev\w*|débit\w*|points? du jeu|Points? du jeu)\b/;
  SB.reecrire = function (t) {
    if (typeof t !== 'string' || !t) { return t; }
    for (var i = 0; i < MOTS.length; i++) { t = t.replace(MOTS[i][0], MOTS[i][1]); }
    return ARGENT.test(t) ? '' : t;
  };
  // S12, point 8 : « tour 4 », « 4 tours » et une heure (« 18 h 30 ») ne sont jamais coupés en fin de ligne
  var UNI = /\d+ (?:derniers )?tours?(?![\wà-ÿ])|(?:tours?|Tours?|TOURS?) \d+|\d{1,2} h(?: \d{2}(?!\d))?(?![\wà-ÿ])/g;
  SB.uni = function (t) { return typeof t === 'string' ? t.replace(UNI, function (m) { return m.replace(/ /g, '\u00a0'); }) : t; };
  // pages de texte : ces mots sont mis dans <span class="sb-uni"> (le texte lui-même ne change pas), y compris dans ce qui s'affiche ensuite
  var uniNoeud = function (n) {
    var p = n.parentElement; if (!p || p.closest('script,style,textarea,option,title,.sb-uni')) { return; }
    UNI.lastIndex = 0; if (!UNI.test(n.data)) { return; } UNI.lastIndex = 0;
    if (/flex|grid/.test(W.getComputedStyle(p).display)) { n.data = SB.uni(n.data); return; } // un <span> y deviendrait une colonne
    var f = document.createDocumentFragment(); var i = 0;
    n.data.replace(UNI, function (m, k) { if (k > i) { f.appendChild(document.createTextNode(n.data.slice(i, k))); } var s = document.createElement('span'); s.className = 'sb-uni'; s.textContent = m; f.appendChild(s); i = k + m.length; return m; });
    if (i < n.data.length) { f.appendChild(document.createTextNode(n.data.slice(i))); } p.replaceChild(f, n);
  };
  var uniDans = function (x) {
    if (x.nodeType === 3) { if (x.isConnected) { uniNoeud(x); } return; } if (x.nodeType !== 1 || !x.isConnected) { return; }
    var w = document.createTreeWalker(x, 4); var L = []; while (w.nextNode()) { L.push(w.currentNode); } L.forEach(uniNoeud);
  };
  SB.uniPage = function () {
    uniDans(document.body);
    if (W.MutationObserver) { new W.MutationObserver(function (L) { L.forEach(function (m) { if (m.type === 'characterData') { uniDans(m.target); } else { [].forEach.call(m.addedNodes, uniDans); } }); }).observe(document.body, { childList: true, subtree: true, characterData: true }); }
  };
  // toutes les valeurs d'un écran (listes et fiches comprises), recopiées sans toucher l'état du jeu
  SB.nettoie = function (v, d) {
    d = d || 0;
    if (typeof v === 'string') { return SB.uni(SB.reecrire(v)); }
    if (!v || typeof v !== 'object' || d > 5 || v.nodeType) { return v; }
    if (Array.isArray(v)) { return v.map(function (x) { return SB.nettoie(x, d + 1); }); }
    if (Object.getPrototypeOf(v) !== Object.prototype) { return v; }
    var o = {}; Object.keys(v).forEach(function (k) { o[k] = typeof v[k] === 'function' ? v[k] : SB.nettoie(v[k], d + 1); }); return o;
  };
  // pages de jeu reprises de Greencut (table, Apprendre, ouverture) : chaque affichage passe par le dictionnaire
  (function () {
    var mount = W.GCMount;
    var pose = function (m) {
      return function (tpls, C, root) {
        if (C && C.prototype && C.prototype.renderVals && !C.prototype.renderVals.__sb) {
          var rv = C.prototype.renderVals; C.prototype.renderVals = function () { return SB.nettoie(rv.apply(this, arguments)); }; C.prototype.renderVals.__sb = true;
        }
        return m(tpls, C, root);
      };
    };
    if (typeof mount === 'function') { W.GCMount = pose(mount); } else {
      Object.defineProperty(W, 'GCMount', { configurable: true, enumerable: true, get: function () { return mount; }, set: function (f) { mount = typeof f === 'function' ? pose(f) : f; } });
    }
  })();
  function patchView(v) {
    if (!v || typeof v !== 'object') { return v; }
    var c = SB.compte() || {}; var g = c.golf ? SB.golf(c.golf) : null; var k = this && this.state ? this.state : {};
    // les textes passent ensuite par SB.nettoie (dictionnaire), après les remplacements ci-dessous
    v.modeBadge = 'PRACTICE'; v.sbEtqOn = false; v.sbEtq = ''; v.modeCls = 'classicmode'; v.tourOn = false; v.leagueOn = false; v.lowFunds = false; if ('leagueTitle' in v) { v.leagueTitle = 'Classement de la partie'; }
    v.tourHref = SB.lien('accueil'); v.tourBackLbl = 'Mon parcours vers l’Égypte'; v.leagueHref = SB.lien('practice');
    v.classicHref = SB.lien('practice'); v.modeHref = SB.lien('accueil');
    if (k.gate && !k.quit && !(k.h && k.h.hole >= 18 && k.h.phase === 'done' && k.games > 1)) { v.gateTitle = k.fresh ? TXT.gateTitle : v.gateTitle; if (k.fresh) { v.gateIntro = TXT.gateIntro; } }
    if (typeof v.startLabel === 'string') { v.startLabel = TXT.start; }  // jamais « Je confirme : 10 000 pts » ni conversion
    if (typeof v.gateTxt === 'string' && /pts|fees|solde/i.test(v.gateTxt)) { v.gateTxt = ''; }
    if (v.quitTour && !k.tour && typeof v.quitTourTxt === 'string') { v.quitTourTxt = TXT.quit; }
    if (k.gate && k.fresh && typeof v.startLabel === 'string') { v.startLabel = TXT.start; }
    v.golfName = g ? g.nom : (c.region || 'Ma région');
    v.sbPseudo = c.pseudo || ''; v.sbRegion = c.region || ''; v.sbHasGolf = !!g; v.sbNoGolf = !g; v.sbGolf = g ? g.nom + ' · ' + g.ville : '';
    v.sbRegionNote = 'Région bloquée jusqu’à ' + SB.FIN_COMPETITION + '. ' + (g ? 'Elle vient de votre carte LeClub Golf.' : 'Vous l’avez choisie à l’inscription.');
    v.sbCarte = c.carte ? 'Carte LeClub Golf n° ' + SB.carteTexte(c.carte.num) + (c.carte.expiree ? ' · expirée le ' + SB.dateCourte(c.carte.fin) + ' : vous continuez sans changement (région et golf gardés).' : ' · valable jusqu’au ' + SB.dateCourte(c.carte.fin) + '.') : 'Pas de carte LeClub Golf : le jeu est gratuit et ouvert à tous.';
    v.sbCanExp = !!(c.carte && !c.carte.expiree);
    v.sbExp = function () { var x = SB.compte(); if (x && x.carte) { x.carte.expiree = true; SB.enregistrer(x); } try { this.setState({ sbTick: Date.now() }); } catch (e) { /* rien */ } }.bind(this);
    v.favSentence = typeof v.favSentence === 'string' ? v.favSentence : v.favSentence;
    v.sbReplayLbl = 'Rejouer une partie';
    // carte de qualification (qualif.js) : badge, textes de départ, d'abandon et de fin de carte
    if (SB.Q && SB.Q.vue) { v = SB.Q.vue(this, v) || v; }
    // carte de finale régionale (finale.js, S09) ou nationale (nationale.js, S12)
    if (SB.F && SB.F.vue) { v = SB.F.vue(this, v) || v; }
    if (SB.N && SB.N.vue) { v = SB.N.vue(this, v) || v; }
    return v;
  }
  // S09 (décision 21, point A) : pendant une carte, l'écran du téléphone ne se met pas en veille tout seul (si le navigateur le permet).
  // Somabay seulement pour l'instant : le code commun avec Greencut n'est pas touché.
  var verrou = null; var veut = false;
  var allume = function () {
    if (!veut || verrou || !W.navigator || !W.navigator.wakeLock || document.visibilityState !== 'visible') { return; }
    verrou = 'demande'; W.navigator.wakeLock.request('screen').then(function (l) { if (!veut) { verrou = null; l.release(); return; } verrou = l; l.addEventListener('release', function () { verrou = null; }); }).catch(function () { verrou = null; });
  };
  SB.eveil = function (oui) { veut = oui; if (oui) { allume(); } else if (verrou && verrou.release) { var l = verrou; verrou = null; l.release().catch(function () { /* déjà */ }); } };
  if (typeof document !== 'undefined' && document.addEventListener) { document.addEventListener('visibilitychange', allume); }
  function adapteMoteur(E) {
    if (!E || E.__sb) { return; } E.__sb = true;
    // aucun solde dans Somabay : le solde interne du moteur est remis à sa valeur de départ à chaque page (jamais rien de crédité)
    try { if (E.wallet && E.wallet.set) { E.wallet.set(E.wallet.demo); } } catch (e) { /* rien */ }
    try { localStorage.removeItem('greencut.tourgo'); localStorage.removeItem('greencut.leaguego'); } catch (e) { /* rien */ }
    var inst = E.install;
    E.install = function (C) {
      var r = inst.call(E, C); var P = C.prototype;
      var link = P.tourLink, tp = P.tourPatch;
      P.tourLink = function (kind) {
        if (kind === 'mode' || kind === 'tour' || kind === 'league') { return SB.lien('accueil'); }
        if (kind === 'classic') { return SB.lien('practice'); }
        if (kind === 'learn') { return SB.lien('apprendre'); }
        var u = link.call(this, kind); return /go=/.test(u) && !/from=/.test(u) && LIBRES.indexOf(file) < 0 && !/^(TableMobile|TableMobilePaysage|Prototype)$/.test(file) ? u + '&from=mode' : u;
      };
      P.tourPatch = function (v) { return patchView.call(this, tp.call(this, v)); };
      // carte de qualification terminée ou abandonnée : déposée dans le registre des cartes (qualif.js)
      var th = P.tourHook;
      P.tourHook = function (p, n) { th.call(this, p, n); if (SB.Q && SB.Q.crochet) { try { SB.Q.crochet(this, p, n); } catch (e) { if (W.console) { console.error('Somabay qualification', e); } } }
        [SB.F, SB.N].forEach(function (f) { if (f && f.crochet) { try { f.crochet(this, p, n); } catch (e) { if (W.console) { console.error('Somabay finale', e); } } } }, this);
        SB.eveil(!!(n && n.h && !n.gate && !n.quit && !n.mpAbd && !n.mpStop && !(n.h.hole >= 18 && n.h.phase === 'done'))); };
      return r;
    };
    var saved = E.courseSaved;
    E.courseSaved = function () { var q = saved.call(E); return W.SB_COURSES[q] ? q : (SB.compte() && SB.finales[SB.compte().region]) || SB.nationale; };
    if (SB.Q && SB.Q.adapte) { SB.Q.adapte(E); }
    E.courseCatalog = function () { return Object.keys(W.SB_COURSES).map(function (k) { var c = W.SB_COURSES[k]; return { id: c.id, name: c.name, short: c.short, place: c.place, country: c.country, par: 72, status: 'ok' }; }); };
  }
  var real = W.GreencutEngine;
  if (real) { adapteMoteur(real); } else {
    Object.defineProperty(W, 'GreencutEngine', { configurable: true, enumerable: true, get: function () { return real; }, set: function (v) { real = v; try { adapteMoteur(v); } catch (e) { if (W.console) { console.error('Somabay', e); } } } });
  }

  // ---------- cadre des pages Somabay (en-tête, menu, bas de page) ----------
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]; }); };
  SB.esc = esc;
  SB.initiales = function (p) { p = String(p || '?').trim(); return (p.slice(0, 2) || '?').toUpperCase(); };
  SB.favLigne = function () { try { var F = W.GreencutEngine && W.GreencutEngine.fav; var n = F && F.count ? F.count() : 0; return n ? n + ' favori' + (n > 1 ? 's' : '') : 'Aucun favori pour l’instant'; } catch (e) { return 'Vos joueurs suivis'; } };
  SB.MENU = [
    ['accueil', 'Mon parcours vers l’Égypte', 'Mon statut, mes cartes, les 4 étapes'],
    ['practice', 'Practice', 'Parties libres pour découvrir la table'],
    ['qualif', 'Qualifications', 'Jouer une carte de qualification'],
    ['finale', 'Finale régionale', 'Mes cartes de finale, le tour du jour'],
    ['nationale', 'Finale nationale', 'Au Golf de Belle Dune, 4 tours'],
    ['classement', 'Classement', 'Qualifications, finales régionales, finale nationale'],
    ['apprendre', 'Apprendre à jouer', 'Les règles pas à pas'],
    ['profil', 'Mon profil', 'Pseudo, avatar, région'],
    ['favoris', 'Favoris ★', 'Les joueurs que vous suivez'],
    ['reglement', 'Règlement', 'Les règles de la compétition']
  ];
  SB.pied = function () {
    return '<footer class="sb-pied"><p><b>' + SB.NOM + '</b> et <b>' + SB.ORGA + '</b></p><p><a href="' + SB.LIENS.leclub + '" target="_blank" rel="noopener">leclub-golf.com</a> · <a href="' + SB.LIENS.somabay + '" target="_blank" rel="noopener">somabaygolf.com</a></p>' +
      '<p class="sb-mu">Jeu en ligne gratuit et ouvert à tous, avec ou sans carte LeClub Golf.</p></footer>';
  };
  SB.cadre = function (o) {
    o = o || {}; var c = SB.compte(); var root = document.getElementById('sb-app') || document.body;
    var h = document.createElement('header'); h.className = 'sb-tete';
    h.innerHTML = '<a class="sb-nom" href="' + (c ? SB.lien('accueil') : 'OuvertureMobile.html') + '">' + SB.NOM + '</a>' +
      (c ? '<a class="sb-moi" href="' + SB.lien('profil') + '" aria-label="Mon profil : ' + esc(c.pseudo) + '"><span class="av">' + esc(SB.initiales(c.pseudo)) + '</span><span class="sb-moi-t"><b>' + esc(c.pseudo) + '</b><small>' + esc(c.region) + '</small></span></a>' +
        '<button class="mnb" type="button" aria-label="Ouvrir le menu général" title="Menu" aria-expanded="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' : '');
    root.insertBefore(h, root.firstChild); SB.uniPage();
    if (o.pied !== false) { root.insertAdjacentHTML('beforeend', SB.pied()); }
    if (!c) { return; }
    var btn = h.querySelector('.mnb'); var box = null;
    var close = function () { if (box) { box.remove(); box = null; btn.setAttribute('aria-expanded', 'false'); } };
    btn.onclick = function () {
      if (box) { close(); return; }
      box = document.createElement('div');
      box.innerHTML = '<div class="gm-scrim"></div><nav class="gm" aria-label="Menu général"><div class="gm-h"><b>Menu</b><button class="gm-x" type="button" aria-label="Fermer le menu">✕</button></div>' +
        '<div class="gm-l">' + SB.MENU.map(function (m) { var on = SB.lien(m[0]).split('?')[0].replace('.html', '') === file && m[0] !== 'favoris' && m[0] !== 'profil'; return '<a class="gm-i' + (on ? ' on' : '') + '" href="' + SB.lien(m[0]) + '"' + (on ? ' aria-current="page"' : '') + '><b>' + m[1] + '</b><small>' + (m[0] === 'favoris' ? SB.favLigne() : m[2]) + '</small></a>'; }).join('') + '</div>' +
        '<div class="gm-pied">' + SB.pied() + '</div></nav>';
      document.body.appendChild(box); btn.setAttribute('aria-expanded', 'true');
      box.querySelector('.gm-scrim').onclick = close; box.querySelector('.gm-x').onclick = close;
    };
    addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); } });
  };
  SB.secours = 'Version de secours : le Practice se joue seul, face à des joueurs simulés, et l’état « en ligne » de vos favoris n’est pas affiché.';
})();
