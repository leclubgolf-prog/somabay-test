/* SOMABAY WORLD CUP 2027 – qualifications (étape 2a, version S04).
   Chargé après calendrier.js et somabay.js, avant engine.js, sur toutes les pages du jeu Somabay.
   Contenu :
   1. horloge de test (cadre TEST) : avant, pendant ou après les qualifications ;
   2. registre de mes cartes (gardé sur l'appareil en S04, décision de Cédric du 20/12/2026) : une seule porte d'entrée
      (Q.registre.lire / Q.registre.deposer), pour brancher plus tard la base en ligne et les tables tirées au sort (étape 2b) ;
   3. joueurs simulés de démonstration : 6 inscrits par golf, cartes réparties d'avril à août, toujours les mêmes ;
   4. calcul du classement de chaque région : somme des 4 meilleures cartes au net, classé à partir de la 4e carte,
      ex æquo « T », ligne du cut : Top 50 et ex æquo (Top 25 et ex æquo sous 50 inscrits) ;
   5. table : carte de qualification (badge, textes, dépôt de la carte terminée, carte abandonnée = ne compte pas).
   Règles et décisions : docs/somabay/cahier_des_charges.md et docs/somabay/decisions_somabay.md. */
(function () {
  'use strict';
  var W = window;
  var SB = W.SB = W.SB || {};
  var K = W.SB_CALENDRIER || {};
  var Q = SB.Q = {};
  Q.DEBUT = Date.parse(K.qualifDebut || '2027-04-01T00:00:00+02:00');
  Q.FIN = Date.parse(K.qualifFin || '2027-08-31T23:59:59+02:00');
  Q.N = K.cartesComptees || 4;
  Q.TOP = K.top || 50; Q.TOP_PETITE = K.topPetiteRegion || 25; Q.SEUIL = K.seuilPetiteRegion || 50;
  Q.DEBUT_TXT = (K.qualifDebutTxt || '1er avril 2027 à 0 h') + ' (heure de Paris)';
  Q.FIN_TXT = (K.qualifFinTxt || '31 août 2027 à 23 h 59') + ' (heure de Paris)';
  Q.PHRASE = 'Seules vos 4 meilleures cartes comptent : rejouez autant que vous voulez pour les améliorer.';
  Q.STOP_TXT = 'Partie interrompue : cette carte ne compte pas, vous pouvez en rejouer une.';
  Q.PAR_GOLF = 6; // inscrits simulés par golf (décision de Cédric du 20/12/2026)

  var get = function (k) { try { return JSON.parse(W.localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  var put = function (k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage */ } };
  var del = function (k) { try { W.localStorage.removeItem(k); } catch (e) { /* stockage */ } };

  // ---------- 1. horloge de test ----------
  var HK = 'sb.horloge';
  Q.REPERES = [
    { k: 'reel', lbl: 'Heure réelle' },
    { k: 'avant', lbl: 'Avant l’ouverture · 15 mars 2027', t: '2027-03-15T10:00:00+01:00' },
    { k: 'debut', lbl: 'Début · 10 avril 2027', t: '2027-04-10T18:00:00+02:00' },
    { k: 'milieu', lbl: 'Milieu · 15 juin 2027', t: '2027-06-15T18:00:00+02:00' },
    { k: 'fin', lbl: 'Dernier jour · 31 août 2027, 22 h', t: '2027-08-31T22:00:00+02:00' },
    { k: 'apres', lbl: 'Après la clôture, avant les finales · 5 septembre 2027', t: '2027-09-05T12:00:00+02:00' }
  ];
  Q.horloge = function () { if (!SB.TEST) { return { k: 'reel' }; } var h = get(HK); return h && h.k && typeof h.t === 'number' ? h : { k: 'reel' }; };
  Q.regler = function (k) {
    if (!SB.TEST) { return Q.horloge(); } // version réelle : la date du jeu est toujours la vraie date
    var r = Q.REPERES.filter(function (x) { return x.k === k; })[0];
    if (!r || r.k === 'reel') { del(HK); return Q.horloge(); }
    var h = { k: r.k, t: Date.parse(r.t), pose: Date.now() }; put(HK, h); return h;
  };
  // l'horloge de test avance avec le temps réel à partir du repère choisi (les cartes jouées ont ainsi des heures différentes)
  Q.maintenant = function () { var h = Q.horloge(); return h.k === 'reel' ? Date.now() : h.t + Math.max(0, Date.now() - (h.pose || Date.now())); };
  // S18 (A2) : pendant 15 minutes après la fin (jusqu'à 0 h 15), les résultats sont « en cours de vérification » ; ensuite ils ne changent plus
  Q.VERIF = (K.verifMinutes || 15) * 60000; Q.VERIF_TXT = 'Résultats en cours de vérification jusqu’à 0 h 15 (heure de Paris).';
  Q.verif = function (t) { t = t == null ? Q.maintenant() : t; return t > Q.FIN && t <= Q.FIN + Q.VERIF; };
  // version réelle : une carte restée sur l'appareil et jamais reçue en ligne à temps ne compte pas, sur cet appareil non plus
  Q.tropTard = function (quoi, region, fin) { return !SB.TEST && !!SB.MULTI && !!(SB.L && SB.L.uid && SB.L.complet) && Q.maintenant() > fin + Q.VERIF && SB.L.complet(quoi, region); };
  // S18 (A1) : site de test : les lignes (cut, Top) sont calculées avec les joueurs simulés seulement. Un testeur est classé par rapport à elles, sans jamais les déplacer
  Q.base = function (L) { var S = SB.TEST ? L.filter(function (j) { return !j.me && !j.reel; }) : []; return S.length ? S : L; };
  Q.etat = function (t) { t = t == null ? Q.maintenant() : t; return t < Q.DEBUT ? 'avant' : (t > Q.FIN ? 'clos' : 'ouvert'); };
  Q.compteARebours = function (t) {
    t = t == null ? Q.maintenant() : t; var e = Q.etat(t);
    var ms = e === 'avant' ? Q.DEBUT - t : (e === 'ouvert' ? Q.FIN - t : 0); var mn = Math.floor(ms / 60000);
    var j = Math.floor(mn / 1440), h = Math.floor((mn % 1440) / 60), m = mn % 60;
    var txt = j >= 2 ? j + ' jours' : (j === 1 ? '1 jour et ' + h + ' h' : (h ? h + ' h ' + String(m).padStart(2, '0') : m + ' min'));
    if (e === 'avant') { return { etat: e, txt: 'Les qualifications ouvrent le ' + Q.DEBUT_TXT + '.', reste: 'Ouverture dans ' + txt + '.' }; }
    if (e === 'ouvert') { return { etat: e, txt: 'Fin des qualifications le ' + Q.FIN_TXT + '.', reste: 'Encore ' + txt + ' pour jouer.' }; }
    return { etat: e, txt: 'Les qualifications sont terminées depuis le ' + Q.FIN_TXT + (Q.verif(t) ? '. ' + Q.VERIF_TXT : ' : les résultats sont définitifs.'), reste: '' };
  };

  // ---------- outils d'affichage ----------
  Q.sg = function (n) { return n == null ? '—' : (n === 0 ? 'E' : (n > 0 ? '+' + n : '−' + Math.abs(n))); };
  Q.coups = function (n) { return n + (n > 1 ? ' coups' : ' coup'); };
  Q.jour = function (t) { try { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long' }).format(new Date(t)).replace(/^1 /, '1er '); } catch (e) { return ''; } };
  Q.jourHeure = function (t) {
    try { return Q.jour(t) + ' à ' + new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(t)).replace(':', ' h ') + ' (heure de Paris)'; } catch (e) { return ''; }
  };
  Q.encore = function (n) { return 'Encore ' + n + ' carte' + (n > 1 ? 's' : '') + ' à jouer'; };

  // ---------- 2. registre de mes cartes ----------
  // Carte : { id, at (heure de dépôt), golf, brut, bonus, net, ab (abandonnée : ne compte pas), nP (joueurs à la table) }
  // S04 : sur l'appareil. Étape 2b : la même porte d'entrée enverra la carte à la base en ligne (tables tirées au sort).
  var RK = 'sb.cartes';
  Q.registre = {
    lire: function () { var L = get(RK); return Array.isArray(L) ? L.filter(function (c) { return c && typeof c.at === 'number'; }) : []; },
    // S08 : une carte terminée part aussi dans la base en ligne (site normal) ; une carte abandonnée reste sur l'appareil
    deposer: function (c) { var L = this.lire(); if (L.some(function (x) { return x.id === c.id; })) { return null; } L.push(c); put(RK, L); if (!c.ab && SB.L && SB.MULTI) { c.envoi = SB.L.deposer(c); } return c; },
    vider: function () { del(RK); }
  };

  // ---------- 3. calcul (sans affichage : testé par outils/somabay/test_somabay.py) ----------
  // cartes qui comptent à l'instant t : terminées, déposées pendant les qualifications et avant t (résultats figés après la clôture)
  Q.valides = function (cartes, t) {
    var fin = Math.min(t == null ? Q.maintenant() : t, Q.FIN);
    return (cartes || []).filter(function (c) { return !c.ab && typeof c.net === 'number' && c.at >= Q.DEBUT && c.at <= fin; });
  };
  Q.meilleures = function (cartes) { return cartes.slice().sort(function (a, b) { return a.net - b.net || a.at - b.at; }).slice(0, Q.N); };
  Q.bilan = function (cartes, t) {
    var v = Q.valides(cartes, t); var b = Q.meilleures(v);
    return { n: v.length, meilleures: b, classe: v.length >= Q.N, total: v.length >= Q.N ? b.reduce(function (s, c) { return s + c.net; }, 0) : null, manque: Math.max(0, Q.N - v.length) };
  };
  // joueurs : [{ id, pseudo, golf, me, cartes }] ; inscrits : nombre d'inscrits de la région
  // mes cartes sont toujours déposées « maintenant » : elles comptent toutes (seulement celles des qualifications)
  Q.classer = function (joueurs, t, inscrits) {
    t = t == null ? Q.maintenant() : t; inscrits = inscrits == null ? joueurs.length : inscrits;
    var petite = (SB.TEST ? Math.min(inscrits, Q.base(joueurs).length) : inscrits) < Q.SEUIL; var N = petite ? Q.TOP_PETITE : Q.TOP; var clos = Q.etat(t) === 'clos';
    // S08 : les cartes des vrais joueurs (moi compris) ont été vérifiées à leur dépôt : elles comptent toutes, quelle que soit l'horloge de test de cet appareil
    var rows = joueurs.map(function (j) { var b = Q.bilan(j.cartes, j.me || j.reel ? Q.FIN : t); return { id: j.id, pseudo: j.pseudo, golf: j.golf, me: !!j.me, reel: !!j.reel, n: b.n, total: b.total, classe: b.classe, manque: b.manque, meilleures: b.meilleures }; });
    var cl = rows.filter(function (r) { return r.classe; }).sort(function (a, b) { return a.total - b.total || (a.me ? -1 : (b.me ? 1 : 0)) || String(a.pseudo).localeCompare(String(b.pseudo), 'fr'); });
    var non = rows.filter(function (r) { return !r.classe; }).sort(function (a, b) { return a.manque - b.manque || (a.me ? -1 : (b.me ? 1 : 0)) || String(a.pseudo).localeCompare(String(b.pseudo), 'fr'); });
    var cb = Q.base(rows).filter(function (r) { return r.classe; }).map(function (r) { return r.total; }).sort(function (a, b) { return a - b; }); var ligne = cb.length >= N ? cb[N - 1] : null; var att = clos && Q.verif();
    cl.forEach(function (r) {
      var pos = 1 + cl.filter(function (x) { return x.total < r.total; }).length; var tie = cl.filter(function (x) { return x.total === r.total; }).length > 1;
      r.pos = pos; r.posTxt = (tie ? 'T' : '') + pos; r.q = ligne === null || r.total <= ligne; r.ecart = ligne === null ? null : r.total - ligne;
      if (clos) { r.statut = (r.q ? 'Qualifié' : 'Non qualifié') + (att ? ' (provisoire)' : ''); r.st = r.q ? 'q' : 'h'; }
      else if (ligne === null) { r.statut = 'Classé'; r.st = 'c'; } // cut pas encore fixé : ni dedans ni dehors
      else if (r.total < ligne) { r.statut = 'Dans le cut'; r.st = 'q'; }
      else if (r.total === ligne) { r.statut = 'Sur la ligne du cut'; r.st = 'l'; }
      else { r.statut = 'Hors du cut · ' + Q.coups(r.total - ligne); r.st = 'h'; }
    });
    non.forEach(function (r) { r.pos = null; r.posTxt = ''; r.q = false; r.ecart = null; r.statut = clos ? 'Non classé (moins de 4 cartes)' : Q.encore(r.manque); r.st = 'n'; });
    return { inscrits: inscrits, petite: petite, N: N, ligne: ligne, nQual: cl.filter(function (r) { return r.q; }).length, classes: cl, non: non, clos: clos, etat: Q.etat(t), t: t };
  };

  // ---------- 4. joueurs simulés (démonstration) ----------
  var graine = function (s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  var alea = function (a) { return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  var PRENOMS = ['Camille', 'Hugo', 'Léa', 'Lucas', 'Chloé', 'Louis', 'Manon', 'Jules', 'Inès', 'Gabriel', 'Sarah', 'Arthur', 'Jade', 'Paul', 'Emma', 'Nathan', 'Alice', 'Tom',
    'Clara', 'Théo', 'Zoé', 'Maxime', 'Lina', 'Antoine', 'Julie', 'Victor', 'Anaïs', 'Romain', 'Margot', 'Hélène', 'Pierre', 'Sophie', 'Marc', 'Claire', 'Nicolas', 'Isabelle',
    'Thomas', 'Laure', 'Olivier', 'Nadia', 'Éric', 'Mathilde', 'Yann', 'Elsa', 'Bruno', 'Agathe', 'Karim', 'Océane', 'Denis', 'Lucie', 'Franck', 'Amandine', 'Rémi', 'Célia',
    'Loïc', 'Maëlle', 'Kevin', 'Noémie', 'Damien', 'Pauline', 'Gilles', 'Elodie', 'Mehdi', 'Justine', 'Fabrice', 'Coralie', 'Sacha', 'Yasmine', 'Mathis', 'Eva'];
  var MOTS_GOLF = ['Birdie', 'Eagle', 'Fairway', 'Green', 'Bogey', 'Putt', 'Drive', 'Swing', 'Wedge', 'Albatros', 'Links', 'Tee'];
  var SIM = null;
  Q.simules = function () {
    if (SIM) { return SIM; }
    SIM = {}; var vus = {};
    if (!SB.TEST) { SB.regions.forEach(function (r) { SIM[r] = []; }); return SIM; } // version réelle : seulement de vrais joueurs dans les classements
    (SB.regions || []).forEach(function (reg) {
      var rnd = alea(graine('somabay-qualif-2027|' + reg)); var golfs = (SB.golfs || []).filter(function (g) { return g.region === reg; });
      var n = golfs.length * Q.PAR_GOLF; var L = [];
      for (var i = 0; i < n; i++) {
        var p = '';
        for (var essai = 0; essai < 50 && (!p || vus[p.toLowerCase()]); essai++) {
          var pr = PRENOMS[Math.floor(rnd() * PRENOMS.length)]; var u = rnd();
          p = u < 0.45 ? pr + ' ' + String.fromCharCode(65 + Math.floor(rnd() * 26)) + '.' : (u < 0.8 ? pr + (10 + Math.floor(rnd() * 90)) : MOTS_GOLF[Math.floor(rnd() * MOTS_GOLF.length)] + pr);
        }
        vus[p.toLowerCase()] = 1;
        var golf = golfs[i % golfs.length]; var skill = (rnd() + rnd() + rnd() - 1.5) * 4; var r = rnd();
        var nc = r < 0.04 ? 0 : (r < 0.17 ? 1 + Math.floor(rnd() * 3) : 4 + Math.floor(Math.pow(rnd(), 1.6) * 14));
        var cartes = [];
        for (var c = 0; c < nc; c++) {
          var at = Q.DEBUT + Math.floor(rnd() * (Q.FIN - Q.DEBUT)); var gc = rnd() < 0.5 ? golf : golfs[Math.floor(rnd() * golfs.length)];
          var g1 = rnd() + rnd() + rnd() + rnd() - 2; var brut = Math.max(-16, Math.min(30, Math.round(2 + skill + g1 * 7)));
          var nP = 4 + Math.floor(rnd() * 3); var bonus = [-4, -2, -1, 2, 2, 2][Math.min(nP - 1, Math.floor(Math.max(0, Math.min(0.999, rnd() + (skill > 0 ? 0.1 : -0.1))) * nP))];
          cartes.push({ id: 's' + i + '-' + c, at: at, golf: gc.id, brut: brut, bonus: bonus, net: brut + bonus, nP: nP });
        }
        L.push({ id: 'sim-' + graine(reg) + '-' + i, pseudo: p, golf: golf.id, region: reg, cartes: cartes });
      }
      SIM[reg] = L;
    });
    return SIM;
  };
  // joueurs d'une région à l'instant t (moi compris si c'est ma région)
  Q.joueurs = function (reg) {
    var L = (Q.simules()[reg] || []).slice(); var c = SB.compte && SB.compte();
    // S08 : vrais joueurs inscrits en ligne dans la région, avec leurs cartes (site normal)
    if (SB.L && SB.L.reels) { L = SB.L.reels(reg).concat(L); }
    if (c && c.region === reg) {
      var mes = Q.registre.lire(); var vus = {}; mes.forEach(function (x) { vus[SB.L ? SB.L.idCarte(x.id) : x.id] = 1; });
      if (Q.tropTard('qualif', reg, Q.FIN)) { var recues = {}; SB.L.mesCartesEnLigne(reg).forEach(function (x) { recues[x.id] = 1; }); mes = mes.filter(function (x) { return recues[SB.L.idCarte(x.id)]; }); }
      if (SB.L && SB.L.mesCartesEnLigne) { SB.L.mesCartesEnLigne(reg).forEach(function (x) { if (!vus[x.id]) { mes.push(x); } }); }
      L.unshift({ id: 'moi', pseudo: c.pseudo, golf: c.golf || '', region: reg, me: true, ins: SB.L && SB.L.monInscription ? SB.L.monInscription(reg) : 0, cartes: mes });
    }
    return L;
  };
  // inscrits : ceux d'avant la fin des qualifications (S18) ; une inscription plus tard ne change ni le Top 25 ou 50, ni les finalistes
  Q.classement = function (reg, t) { var J = Q.joueurs(reg); return Q.classer(J, t, J.filter(function (j) { return !(j.ins > Q.FIN); }).length); };
  Q.moi = function (t) {
    var c = SB.compte && SB.compte(); if (!c) { return null; }
    var C = Q.classement(c.region, t); var r = C.classes.concat(C.non).filter(function (x) { return x.me; })[0];
    return { C: C, r: r, region: c.region, finale: SB.finales && SB.finales[c.region] ? SB.golf(SB.finales[c.region]) : null };
  };
  Q.golfsRegion = function (reg) { return (SB.golfs || []).filter(function (g) { return g.region === reg; }); };
  // S08 (décision 19) : en qualification, le parcours de la table est tiré au sort parmi ceux de la région
  Q.tirerParcours = function (reg, rnd) { var G = Q.golfsRegion(reg); return G.length ? G[Math.floor((rnd || Math.random)() * G.length)].id : ''; };

  // ---------- 5. table : carte de qualification ----------
  var MK = 'sb.qualif';
  // code : table de qualification en ligne (salle d'attente, S08) ; sans code : table face à des joueurs simulés (version de secours)
  Q.commencer = function (golf, code) {
    var c = SB.compte && SB.compte(); var g = SB.golf && SB.golf(golf);
    if (!c || !g || g.region !== c.region) { return false; }
    [SB.F, SB.N].forEach(function (f) { if (f && f.arreter) { f.arreter(); } });
    var m = { golf: golf, region: c.region, debut: Date.now() }; if (code) { m.code = code; } put(MK, m); return true;
  };
  var codeTable = function () { try { var x = /[?&]mp=([A-Z0-9]{5})/.exec(W.location.search || ''); return x ? x[1] : ''; } catch (e) { return ''; } };
  Q.arreter = function () { del(MK); [SB.F, SB.N].forEach(function (f) { if (f && f.arreter) { f.arreter(); } }); };
  // carte de qualification en cours à cette table (seul face à des joueurs simulés ; jamais à une table de Practice à plusieurs)
  // S08 : ou à la table en ligne tirée dans la salle d'attente (même code de table)
  Q.enCours = function (k, inst) {
    var m = get(MK); var c = SB.compte && SB.compte(); var cd = codeTable();
    if (!m || !c) { return null; }
    // site normal : une carte de qualification se joue toujours à une table de la salle d'attente (jamais seul)
    if (m.code ? m.code !== cd : (SB.MULTI || cd || (inst && (inst._mpOn || inst._mpSend)))) { return null; }
    var g = SB.golf && SB.golf(m.golf);
    if (!g || g.region !== c.region || (k && k.course && k.course !== m.golf)) { return null; }
    return m;
  };
  var brutDe = function (inst, n) {
    var P = inst.pars ? inst.pars() : null; var st = n.strokes[0].slice(0, 18); var s = 0;
    for (var i = 0; i < 18; i++) { var p = P ? P[i] : 4; var v = st[i]; s += (typeof v === 'number' && isFinite(v) ? v : p + 2) - p; }
    return s;
  };
  // appelé à chaque changement de l'état de la table (après le crochet des tournois de Greencut, inutilisé dans Somabay)
  Q.partir = function (inst, n) { // S16 : plus de jetons, le joueur quitte la table (SB.partir) : la carte est déposée tout de suite
    var m = Q.enCours(n, inst); if (!m) { return false; } Q.quitter = false; var id = m.debut + ':' + (n.games || 1); var t = Q.maintenant();
    if (Q.etat(t) !== 'ouvert' || Q.registre.lire().some(function (x) { return x.id === id; })) { return false; } inst._sbQ = id;
    var brut = brutDe(inst, n); var bonus = SB.bonusTable(inst, n);
    return !!Q.registre.deposer({ id: id, at: t, golf: m.golf, brut: brut, bonus: bonus, net: brut + bonus, ab: false, nP: n.nP || 6, tb: m.code || '' });
  };
  Q.crochet = function (inst, p, n) {
    if (!n || inst._sbParti) { return; } Q.inst = inst;
    var m = Q.enCours(n, inst); if (!m) { return; }
    // carte jouée en ligne : fermer ou quitter la page la fait perdre, le navigateur demande donc une confirmation (comme en finale)
    Q.quitter = !!(m.code && n.h && !n.gate && !n.quit && !n.mpAbd && !n.mpStop && !(n.h.hole >= 18 && n.h.phase === 'done'));
    var g = n.games || 1; var t = Q.maintenant();
    // carte terminée (18 trous, y compris « Me coucher pour le reste » et plus de jetons) : déposée une seule fois
    // S08 : jamais pour une carte abandonnée (3 tours sans action, page fermée : place vide) ni pour une partie interrompue
    var abd = !!(n.mpAbd || n.mpAtt || n.mpParti || n.mpStop || (n.h && Array.isArray(n.h.ab) && n.h.ab[0]));
    if (n.h && n.h.hole >= 18 && n.h.phase === 'done' && n.strokes && n.strokes[0] && n.strokes[0].length >= 18 && !n.quit && !abd) {
      var id = m.debut + ':' + g; if (inst._sbQ === id) { return; } inst._sbQ = id;
      if (Q.registre.lire().some(function (x) { return x.id === id; })) { return; }
      if (Q.etat(t) !== 'ouvert') { inst.setState({ sbCarte: { g: g, refus: Q.etat(t) } }); return; }
      var brut = brutDe(inst, n); var bonus = SB.bonusTable(inst, n); // S22 : bonus fixé au départ (« Me coucher », « Terminer maintenant »)
      var carte = Q.registre.deposer({ id: id, at: t, golf: m.golf, brut: brut, bonus: bonus, net: brut + bonus, ab: false, nP: n.nP || 6, tb: m.code || '' });
      if (carte) { var b = Q.bilan(Q.registre.lire(), Q.FIN); inst.setState({ sbCarte: { g: g, net: carte.net, brut: brut, bonus: bonus, at: t, compte: b.meilleures.some(function (x) { return x.id === id; }), n: b.n, total: b.total, manque: b.manque } }); }
      return;
    }
    // carte abandonnée (« Abandonner cette carte » pendant la partie) : gardée dans « Mes cartes », elle ne compte pas
    if ((n.quit && p && !p.quit && p.h && !p.gate) || (abd && m.code && !(p && (p.mpAbd || p.mpAtt || p.mpParti || p.mpStop || (p.h && Array.isArray(p.h.ab) && p.h.ab[0]))))) {
      var ida = m.debut + ':' + g + ':ab'; if (inst._sbQ === ida) { return; } inst._sbQ = ida;
      Q.registre.deposer({ id: ida, at: t, golf: m.golf, brut: null, bonus: null, net: null, ab: true, nP: n.nP || 6 });
    }
  };
  // S22 (choix 2 de Cédric) : page fermée sans jetons sans toucher « Quitter » : la carte ne compte pas, et « Mes cartes » dit pourquoi
  W.addEventListener && W.addEventListener('pagehide', function () {
    var i = Q.inst; var sj = Q.quitter && i && !i._sbParti ? SB.sansJetons(i) : 0; var m = sj && Q.enCours(i.state, i); if (!m) { return; }
    Q.registre.deposer({ id: m.debut + ':' + (i.state.games || 1) + ':ab', at: Q.maintenant(), golf: m.golf, brut: null, bonus: null, net: null, ab: true, nP: i.state.nP || 6, sj: sj });
  });
  W.addEventListener && W.addEventListener('beforeunload', function (e) { if (Q.quitter) { e.preventDefault(); e.returnValue = ''; } });
  // textes de la table pendant une carte de qualification (les autres textes restent ceux du Practice)
  Q.vue = function (inst, v) {
    var k = inst.state || {};
    v.sbFinTxt = 'Practice terminé : les jetons disparaissent, rien n’est crédité.'; v.sbChgLbl = 'Practice · changer de parcours';
    var m = Q.enCours(k, inst); if (!m) { return v; }
    var g = SB.golf(m.golf); var nom = g ? g.nom : ''; var e = Q.etat(); var reg = m.region;
    v.modeBadge = 'QUALIFICATION'; v.sbEtqOn = true; v.sbEtq = 'Qualification'; v.leagueHref = 'Qualifications.html'; v.tourHref = 'Qualifications.html'; v.sbChgLbl = 'Qualifications · changer de parcours';
    v.sbFinTxt = 'Carte terminée : les jetons disparaissent, rien n’est crédité.';
    if (v.quitTour && typeof v.quitTourTxt === 'string') {
      v.quitTourTxt = 'Cette carte sera perdue : elle ne comptera pas pour le classement. Rien d’autre n’est perdu : les jetons disparaissent, rien n’est crédité. Vous pouvez rejouer une carte jusqu’au ' + Q.FIN_TXT + '.';
      SB.quitterCarte(v);
    }
    // S08 : nouvelle carte = nouveau parcours tiré au sort (en ligne : retour à la salle d'attente de la région)
    v.sbReplayLbl = 'Rejouer une carte';
    var rejouer = function () {
      if (m.code) { Q.arreter(); W.location.href = 'Qualifications.html'; return; }
      var co = Q.tirerParcours(reg); if (!co || !Q.commencer(co)) { W.location.href = 'Qualifications.html'; return; }
      try { W.GreencutEngine.courseSave(co); localStorage.removeItem('greencut.partie'); localStorage.removeItem('greencut.abandon'); } catch (e) { /* rien */ }
      W.location.reload();
    };
    if (m.code) { v.replay = rejouer; }
    // S08 : table de qualification en ligne (salle d'attente) : abandon et partie interrompue = carte qui ne compte pas
    if (m.code) {
      v.sbChgLbl = 'Qualifications · nouvelle carte';
      if (typeof v.tableMsg === 'string') {
        if (k.mpStop) { v.tableMsg = Q.STOP_TXT; }
        else if (/après 3 tours sans action/.test(v.tableMsg)) { v.tableMsg = 'Abandon après 3 tours sans action : cette carte ne compte pas. Vous regardez la fin de la partie ; rejouez une carte depuis la page Qualifications.'; }
      }
      if (typeof v.turnTxt === 'string' && k.mpStop) { v.turnTxt = 'Partie interrompue : cette carte ne compte pas'; }
    }
    var d = k.sbCarte && k.sbCarte.g === (k.games || 1) ? k.sbCarte : null;
    if (typeof v.finalTxt === 'string' && d && !d.refus && v.finalTxt.indexOf('Carte de qualification déposée') < 0) { v.finalTxt = (v.finalTxt ? v.finalTxt + ' ' : '') + 'Carte de qualification déposée : net ' + Q.sg(d.net) + (d.compte ? ' (parmi vos 4 meilleures).' : '.'); }
    if (!k.gate) { return v; }
    var off = function (lbl) { v.startCls = 'off'; v.startGame = function () {}; v.startLabel = lbl; };
    if (k.quit) {
      v.gateTitle = 'Carte abandonnée';
      v.gateIntro = 'Cette carte ne compte pas. ' + (e === 'ouvert' ? 'Rejouez quand vous voulez, jusqu’au ' + Q.FIN_TXT + '.' : '');
      v.startLabel = 'Rejouer avec 10 000 jetons offerts'; v.startGame = rejouer;
    } else if (d && d.refus) {
      v.gateTitle = 'Carte non déposée';
      v.gateIntro = d.refus === 'avant' ? 'Les qualifications ne sont pas encore ouvertes : cette carte ne compte pas. Ouverture le ' + Q.DEBUT_TXT + '.' : 'Les qualifications sont terminées : cette carte ne compte pas. Les résultats sont définitifs.';
    } else if (d) {
      v.gateTitle = 'Carte déposée · ' + nom;
      v.gateIntro = 'Net ' + Q.sg(d.net) + ' (brut ' + Q.sg(d.brut) + ', bonus ' + Q.sg(d.bonus) + '). ' +
        (d.compte ? 'Elle compte dans vos 4 meilleures. ' : 'Elle ne compte pas dans vos 4 meilleures pour l’instant. ') +
        (d.total != null ? 'Votre total : ' + Q.sg(d.total) + '.' : Q.encore(d.manque) + ' pour être classé.');
      v.startLabel = 'Rejouer avec 10 000 jetons offerts'; v.startGame = rejouer;
    } else {
      v.gateTitle = 'Carte de qualification · ' + reg;
      v.gateIntro = 'Parcours : ' + nom + '. 18 trous, 10 000 jetons offerts. Terminez la carte, sinon elle ne compte pas.';
      v.startLabel = 'Jouer avec 10 000 jetons offerts';
    }
    // bandeau du bas quand la fenêtre est fermée : même libellé que le bouton de départ
    if (typeof v.turnTxt === 'string' && /^Partie en attente/.test(v.turnTxt)) { v.turnTxt = 'Carte en attente : touchez « ' + (/jetons offerts$/.test(v.startLabel || '') ? v.startLabel : 'Jouer avec 10 000 jetons offerts') + ' »'; }
    if (e === 'avant') { off('Ouverture le ' + Q.DEBUT_TXT); v.gateIntro = 'Les qualifications ouvrent le ' + Q.DEBUT_TXT + '. En attendant, entraînez-vous au Practice.'; }
    else if (e === 'clos') { off('Qualifications terminées'); if (!d) { v.gateIntro = 'Les qualifications sont terminées depuis le ' + Q.FIN_TXT + ' : les résultats sont définitifs.'; } }
    return v;
  };
  // joueurs des classements de qualification : proposés dans la recherche « + Ajouter un favori »
  Q.adapte = function (E) {
    var F = E && E.fav; if (!F || F.__sbq) { return; } F.__sbq = true; var kn = F.known;
    F.known = function () {
      var out = kn.call(F).filter(function (p) { return /multijoueur/i.test(p.src || ''); }); var vus = {}; out.forEach(function (p) { vus[F.norm(p.name)] = 1; });
      // S08 : vrais joueurs inscrits en ligne (avec leur identifiant : ils comptent pour séparer les tables, décision 17 D)
      if (SB.L && SB.L.reels) { (SB.regions || []).forEach(function (r) { SB.L.reels(r).forEach(function (j) { var n = F.norm(j.pseudo); if (!vus[n]) { vus[n] = 1; out.push({ name: j.pseudo, src: 'Joueur inscrit · ' + r, uid: j.uid }); } }); }); }
      var S = Q.simules(); Object.keys(S).forEach(function (r) { S[r].forEach(function (j) { var n = F.norm(j.pseudo); if (!vus[n]) { vus[n] = 1; out.push({ name: j.pseudo, src: 'Qualifications · ' + r, uid: '' }); } }); });
      return out;
    };
  };

  // ---------- affichage commun des cartes (Mon parcours, Classement) ----------
  // o.etiq : « compte » / « ne compte pas » ; o.ko : carte grisée
  Q.carteLi = function (c, o) {
    o = o || {}; var g = SB.golf && SB.golf(c.golf); var nom = SB.esc(g ? g.nom : 'Parcours');
    if (c.ab) { return '<li class="ko"><span class="g">' + nom + '</span><small>' + SB.esc(Q.jour(c.at)) + ' · ' + (c.sj ? SB.esc(SB.SANS_QUITTER[c.sj]) + ' : cette carte ne compte pas' : 'carte abandonnée · ne compte pas') + '</small><span class="nt">—</span></li>'; }
    return '<li' + (o.ko ? ' class="ko"' : '') + '><span class="g">' + nom + '</span><small>' + SB.esc(Q.jour(c.at)) + ' · brut ' + Q.sg(c.brut) + ' · bonus de jetons ' + Q.sg(c.bonus) +
      (o.etiq ? ' · <b>' + o.etiq + '</b>' : '') + '</small><span class="nt">' + Q.sg(c.net) + '<small>net</small></span></li>';
  };
  // pastille de couleur du classement (S04) : turquoise dans le cut ou qualifié, dorée sur la ligne du cut, grise hors du cut ou non qualifié
  Q.pastille = function (r) { return r && r.classe ? '<span class="pas ' + r.st + '" role="img" aria-label="' + SB.esc(r.statut) + '" title="' + SB.esc(r.statut) + '"></span>' : ''; };
  Q.legende = function (C) {
    var p = function (st, t) { return '<span class="lg"><span class="pas ' + st + '" aria-hidden="true"></span>' + t + '</span>'; };
    return '<p class="legende" aria-label="Légende des pastilles">' + (C.clos ? p('q', 'Qualifié') + p('h', 'Non qualifié') : C.ligne === null ? p('c', 'Classé') : p('q', 'Dans le cut') + p('l', 'Sur la ligne du cut') + p('h', 'Hors du cut')) + '</p>';
  };
  Q.statutHTML = function (r) { return r ? '<span class="st ' + r.st + '">' + SB.esc(String(r.statut).replace(/ · \d+\s?coups?$/, '')) + '</span>' : ''; }; // S18 : le nombre de coups est écrit une seule fois, dans la case « Retard »
  Q.regleTop = function (C) { return C.petite ? 'Top ' + C.N + ' et ex æquo (la région compte moins de ' + Q.SEUIL + ' inscrits)' : 'Top ' + C.N + ' et ex æquo'; };
  Q.ligneTxt = function (C) {
    if (C.ligne === null && C.clos) { return 'Cut : moins de ' + C.N + ' joueurs classés, tous les classés sont qualifiés'; }
    if (C.ligne === null) { return 'Ligne du cut provisoire : pas encore fixée. Moins de ' + C.N + ' joueurs classés.'; }
    return (C.clos ? 'Cut : ' : 'Ligne du cut provisoire : ') + Q.sg(C.ligne) + ' · ' + C.nQual + (C.clos ? ' qualifié' : ' joueur') + (C.nQual > 1 ? 's' : '') + (C.clos ? '' : ' dans le cut');
  };
  Q.ecartTxt = function (r, C) {
    if (!r || !r.classe) { return '—'; }
    if (C.ligne === null) { return 'Cut pas encore fixé'; }
    return r.ecart < 0 ? Q.coups(-r.ecart) + ' d’avance' : (r.ecart === 0 ? 'Sur la ligne du cut' : Q.coups(r.ecart) + ' de retard');
  };

  // S15 : mon rang, mon total, mon écart (Mon parcours, Qualifications)
  Q.statsHTML = function (r, C) {
    var x = Q.ecartTxt(r, C); var m = /^(.*) (d’avance|de retard)$/.exec(x); var k = function (a, b) { return '<div class="stat"><small>' + a + '</small><b>' + SB.esc(b) + '</b></div>'; };
    return '<div class="stats">' + k('Mon rang', r.classe ? r.posTxt + ' / ' + C.classes.length : '—') + k('Mon total', Q.sg(r.total)) + (m ? k(m[2] === 'de retard' ? 'Retard sur le cut' : 'Avance sur le cut', m[1]) : k('Écart avec le cut', x)) + '</div>';
  };

  // ---------- cadre TEST (horloge) ----------
  // S08 : o.tables : journal des tables de qualification et liste « Signalements » (site normal)
  Q.cadreTest = function (el, o) {
    if (!el || !SB.TEST) { return; } var h = Q.horloge(); var e = Q.etat(); o = o || {};
    el.innerHTML = '<section class="sb-test" aria-label="Horloge de test (testeurs uniquement)"><div class="sb-test-h"><span class="tag off">TEST</span><b>Horloge de test</b></div>' +
      '<p class="note">Maintenant pour le jeu : <b>' + SB.esc(Q.jourHeure(Q.maintenant())) + '</b> · ' +
      (e === 'avant' ? 'qualifications pas encore ouvertes' : (e === 'ouvert' ? 'qualifications ouvertes' : 'qualifications terminées' + (SB.F ? ', ' + (SB.N && SB.N.pret() ? SB.N : SB.F).etatTxt() : ''))) + '.</p>' +
      // S15 : tout le cadre est dans le bloc replié « Outils de test » ; la date du jeu est aussi écrite en haut de page (SB.cadre)
      '<div id="sbHx"><p class="note">Pour vérifier la compétition sans attendre : placez-vous avant, pendant ou après les qualifications et les finales.</p><div class="sb-test-b">' + Q.REPERES.map(function (r) { return '<button type="button" class="chip' + (h.k === r.k ? ' on' : '') + '" data-h="' + r.k + '" aria-pressed="' + (h.k === r.k) + '">' + r.lbl + '</button>'; }).join('') + '</div></div>' +
      (o.tables && SB.L ? '<div class="jr" id="sbSig" aria-live="polite"></div><button type="button" class="plus cache" id="sbJp" aria-expanded="false" aria-controls="sbJr"></button><div class="jr cache" id="sbJr"></div>' : '') + '</section>';
    var plier = function (b, x) { b.onclick = function () { x.classList.toggle('cache'); b.setAttribute('aria-expanded', String(!x.classList.contains('cache'))); }; };
    if (o.tables && SB.L) {
      // S14 : le journal est replié ; il reste ouvert ou fermé quand une nouvelle table arrive
      plier(el.querySelector('#sbJp'), el.querySelector('#sbJr'));
      SB.L.suivreTables(function (compos) {
        var sg = el.querySelector('#sbSig'); var jr = el.querySelector('#sbJr'); var jp = el.querySelector('#sbJp'); if (!sg || !jr) { return; } jp.classList.toggle('cache', compos === null);
        if (compos === null) { sg.innerHTML = '<h3>Signalements</h3><p class="note" style="margin:0">Connexion impossible : liste indisponible.</p>'; jr.innerHTML = ''; jr.classList.add('cache'); jp.setAttribute('aria-expanded', 'false'); return; }
        var S = SB.L.signalements(compos); var J = SB.L.journal(compos);
        sg.innerHTML = '<h3>Signalements · ensemble à ' + SB.L.SEUIL + ' tables de qualification ou plus</h3>' + (S.length ? '<ul>' + S.map(function (x) { return '<li class="al">' + SB.esc(x.na) + ' et ' + SB.esc(x.nb) + ' : ' + x.n + ' tables ensemble (' + SB.esc(x.tables.join(', ')) + ')</li>'; }).join('') + '</ul>' :
          '<p class="note" style="margin:0">Aucune paire de vrais joueurs ensemble à ' + SB.L.SEUIL + ' tables ou plus.</p>') + '<p class="note">À vérifier avant la qualification.</p>';
        jp.textContent = 'Journal des tables de qualification · ' + J.length;
        jr.innerHTML = (J.length ? '<ul>' + J.slice(0, 30).map(function (x) { var g = SB.golf(x.c); return '<li><b>' + SB.esc(x.code) + '</b> · ' + SB.esc(Q.jourHeure(x.t)) + ' · ' + SB.esc(g ? g.region + ' · ' + g.nom : x.r) + ' · ' + x.u.length + ' vrai' + (x.u.length > 1 ? 's' : '') + ' joueur' + (x.u.length > 1 ? 's' : '') + ' : ' + SB.esc(x.u.join(', ')) + '</li>'; }).join('') + '</ul>' :
          '<p class="note" style="margin:0">Aucune table de qualification pour l’instant.</p>');
      });
    }
    el.onclick = function (ev) { var b = ev.target.closest('[data-h]'); if (!b) { return; } Q.regler(b.getAttribute('data-h')); location.reload(); };
  };
})();
