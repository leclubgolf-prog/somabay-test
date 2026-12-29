/* SOMABAY WORLD CUP 2027 – la finale nationale (étape 4, version S12, décision 23 du 26/12/2026).
   Chargé après finale.js, avant engine.js, sur toutes les pages du jeu Somabay.
   Tout ce qui est commun avec les finales régionales est dans finale.js (cartes, rejeu, abandon, veille, table, cadre TEST).
   Ici, seulement les différences :
   1. dates (14 au 17 octobre 2027), Golf de Belle Dune, pas de cut, Top 2 ;
   2. brut trou par trou, gardé avec chaque carte, et départage des places 1, 2 et 3 après le tour 4 ;
   3. finalistes : les 5 premiers et ex æquo des 13 finales régionales ;
   4. textes (invité, 3e, non retenu) et boutons du cadre TEST.
   Le classement est au net ; le brut sert seulement en cas d'égalité. Le calcul ne dépend pas du navigateur :
   il est testé par outils/somabay/test_nationale.js. */
(function () {
  'use strict';
  var W = window; var SB = W.SB; var Q = SB.Q; var K = W.SB_CALENDRIER || {}; var F = SB.F;
  var get = function (k) { try { return JSON.parse(W.localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  var put = function (k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage */ } };
  var golf = function () { return SB.golf(K.nationaleParcours || SB.nationale); };
  var N = SB.N = SB.finaleDe({
    cle: 'sb.nationale', pfx: 'n', page: 'Nationale.html', slug: 'nationale', trous: true, cut: false, top: K.nationaleTop || 2, graine: 'somabay-nationale-2027|',
    tours: K.nationaleTours || ['2027-10-14', '2027-10-15', '2027-10-16', '2027-10-17'], golf: golf,
    pret: function () { return Q.etat() === 'clos' && F.etat().phase === 'apres' && !F.verif(); },
    suivre: function (region, cb) { SB.L.suivreNationale(cb); },
    tx: {
      nom: 'finale nationale', commencee: 'commencée', terminee: 'terminée', titre: 'Finale nationale', ma: 'Ma finale nationale', badge: 'FINALE NATIONALE', court: 'Finale nationale', veille: 'Veille de la finale nationale', apres: 'Après la finale nationale',
      lieu: 'La finale nationale a lieu ', finie: 'La finale nationale est terminée', encours: 'Finale nationale en cours', deRegion: '', recherche: 'Recherche de finalistes nationaux…',
      meQualifier: 'Me qualifier pour la finale nationale', recommencer: 'Recommencer ma finale nationale', pasPret: 'Les finales régionales ne sont pas encore terminées.', pasPretLien: 'Finale.html">Finale régionale', suivre: 'Suivre la finale nationale', lienClassement: 'Classement.html?f=2',
      quand: function () { return 'Les finalistes seront connus à la fin des finales régionales, le ' + F.tour(F.NB).date + ' ' + F.tour(F.NB).mois + ' à 23 h 59 (heure de Paris).'; },
      ou: function (region, nom) { return 'Au <b>' + SB.esc(nom) + '</b>, le même parcours aux 4 tours.'; },
      pasQualifie: 'Vous pouvez la suivre en direct sur le classement. Le Practice reste ouvert.',
      depart: function (C) { return C.champ + ' finalistes au départ, venus des 13 régions. Tous ceux qui ont une carte à chaque tour jouent les 4 tours.'; }
    }
  });
  // dates exactes, partout où l'étape 4 est annoncée
  SB.FIN_COMPETITION = 'la fin de la compétition (finale nationale, ' + N.DATES_TXT + ')';
  if (SB.ETAPES) { SB.ETAPES.forEach(function (x) { if (x.n === 4) { x.quand = N.DATES_TXT.charAt(0).toUpperCase() + N.DATES_TXT.slice(1); } }); }

  // ---------- 2. brut trou par trou et départage ----------
  var pars = function () { var g = golf(); var c = g && (W.SB_COURSES || {})[g.id]; return c && c.pars && c.pars.length === 18 ? c.pars : [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 5, 4]; };
  var somme = function (L) { return L.reduce(function (s, x) { return s + x; }, 0); };
  // contrôle : la somme des 18 trous correspond au brut de la carte
  N.trousOk = function (c) { return !!(c && Array.isArray(c.tr) && c.tr.length === 18 && c.tr.every(function (x) { return typeof x === 'number' && x >= 1; }) && typeof c.pa === 'number' && somme(c.tr) - c.pa === c.brut); };
  // coups joués sur les n derniers trous d'une carte ; coups de toute la carte (n = 18)
  N.derniers = function (c, n) { return N.trousOk(c) ? somme(c.tr.slice(18 - n)) : Infinity; };
  // deux cartes du même tour avec le même net : la plus favorable au départage (moins de brut, puis les derniers trous)
  N.egal = function (a, b) {
    if (a.brut !== b.brut) { return a.brut - b.brut; }
    var L = [9, 6, 3, 1]; for (var i = 0; i < L.length; i++) { var x = N.derniers(a, L[i]), y = N.derniers(b, L[i]); if (x !== y) { return x < y ? -1 : 1; } } return 0;
  };
  // les niveaux de départage, dans l'ordre (décision 23) : le plus petit score passe devant
  N.NIVEAUX = [
    { lbl: 'au total brut', v: function (r) { var s = 0; for (var i = 1; i <= N.NB; i++) { s += N.derniers(r.b[i], 18); } return s; } },
    { lbl: 'sur les 9 derniers trous du tour 4', v: function (r) { return N.derniers(r.b[N.NB], 9); } },
    { lbl: 'sur les 6 derniers trous du tour 4', v: function (r) { return N.derniers(r.b[N.NB], 6); } },
    { lbl: 'sur les 3 derniers trous du tour 4', v: function (r) { return N.derniers(r.b[N.NB], 3); } },
    { lbl: 'sur le dernier trou du tour 4', v: function (r) { return N.derniers(r.b[N.NB], 1); } }
  ];
  // premier niveau qui sépare deux joueurs : { i, a, b } ; null : égalité parfaite
  N.separe = function (x, y) { for (var i = 0; i < x.dv.length; i++) { if (x.dv[i] !== y.dv[i]) { return { i: i, a: x.dv[i], b: y.dv[i] }; } } return null; };
  // égalité parfaite : « vous contactera » seulement pour le joueur qui regarde ; 1er et 2e parfaitement à égalité : les deux sont invités
  var PARF = 'Égalité parfaite jusqu’au dernier trou : ';
  N.PARFAIT = PARF + 'LeClub Golf vous contactera.'; N.PARFAIT_AUTRE = PARF + 'LeClub Golf décidera.'; N.PARFAIT_INVITES = PARF + 'les deux sont invités.';
  var ord = function (p) { return p === 1 ? '1re' : p + 'e'; };
  var phrase = function (s) { return N.NIVEAUX[s.i].lbl + ' : ' + s.a + ' contre ' + s.b; };
  // après le tour 4 : départage des places 1, 2 et 3 ; les places suivantes restent ex æquo
  N.departager = function (C) {
    var L = C.cours; var i = 0; var DEP = 3;
    while (i < L.length && i < DEP) {
      var g = L.filter(function (r) { return r.total === L[i].total; }); // jshint ignore:line
      if (g.length > 1) {
        g.forEach(function (r) { r.dv = N.NIVEAUX.map(function (n) { return n.v(r); }); });
        g.sort(function (a, b) { var s = N.separe(a, b); return s ? (s.a < s.b ? -1 : 1) : (a.me ? -1 : (b.me ? 1 : 0)) || String(a.pseudo).localeCompare(String(b.pseudo), 'fr'); });
        g.forEach(function (r) { r.pos = i + 1 + g.filter(function (x) { var s = N.separe(x, r); return s && s.a < s.b; }).length; }); // jshint ignore:line
        g.forEach(function (r) { if (r.pos > DEP) { r.pos = DEP + 1; } });
        g.forEach(function (r) {
          var m = g.filter(function (x) { return x.pos === r.pos; }).length; r.posTxt = (m > 1 ? 'T' : '') + r.pos; r.parfait = m > 1 && r.pos <= DEP;
          var dev = g.filter(function (x) { return x.pos < r.pos; }).pop(); var der = r.pos <= DEP ? g.filter(function (x) { return x.pos > r.pos; })[0] : null; var P = [];
          if (dev) { P.push({ p: dev.pos, s: N.separe(r, dev) }); } if (der) { P.push({ p: r.pos, s: N.separe(r, der) }); }
          r.dep = P.length === 1 ? 'Départagé ' + phrase(P[0].s) + '.' : (P.length ? 'Départagé pour la ' + ord(P[0].p) + ' place ' + phrase(P[0].s) + ', puis pour la ' + ord(P[1].p) + ' place ' + phrase(P[1].s) + '.' : '');
          if (r.parfait) { r.dep = (r.dep ? r.dep + ' ' : '') + (r.pos + m - 1 <= N.TOP ? N.PARFAIT_INVITES : (r.me ? N.PARFAIT : N.PARFAIT_AUTRE)); }
        });
        g.forEach(function (r, k) { L[i + k] = r; }); // jshint ignore:line
      }
      i += g.length;
    }
    // les 2 premiers sont invités ; le 3e remplace celui qui renonce ; égalité parfaite sur une place décisive : LeClub Golf décide en dehors du jeu
    L.forEach(function (r) {
      var m = L.filter(function (x) { return x.pos === r.pos; }).length; var bas = r.pos + m - 1;
      r.fin = r.pos <= N.TOP && bas <= N.TOP ? 'invite' : (r.pos <= DEP && m > 1 ? 'parfait' : (r.pos === DEP ? 'troisieme' : 'non'));
      r.q = r.fin === 'invite'; r.st = r.q ? 'q' : (r.fin === 'non' ? 'h' : 'l');
      r.statut = { invite: 'Invité en Égypte', parfait: 'Égalité parfaite', troisieme: '3e : remplaçant', non: 'Non retenu' }[r.fin];
    });
    C.nLigne = L.filter(function (r) { return r.q; }).length;
  };

  // ---------- 3. finalistes nationaux ----------
  // brut trou par trou d'une carte simulée ou d'une carte TEST : les écarts au par sont répartis au hasard (toujours les mêmes pour la même carte)
  N.repartir = function (brut, cle) {
    var P = pars(); var rnd = F.outils.alea(F.outils.graine('trous|' + cle)); var tr = P.slice(); var d = brut;
    for (var k = 0; k < 6; k++) { var a = Math.floor(rnd() * 18), b = Math.floor(rnd() * 18); if (a !== b && tr[a] < P[a] + 2 && tr[b] > P[b] - 1) { tr[a]++; tr[b]--; } }
    for (var n = 0; d && n < 5000; n++) { var i = Math.floor(rnd() * 18); if (d > 0 && tr[i] < P[i] + 4) { tr[i]++; d--; } else if (d < 0 && tr[i] > (n > 400 ? 1 : P[i] - 1)) { tr[i]--; d++; } }
    return tr;
  };
  var trous = function (c) { if (c.e === 'fini') { c.tr = N.repartir(c.brut, c.id); c.pa = somme(pars()); } return c; };
  // qualifiés d'une région : les 5 premiers et ex æquo de sa finale. Le résultat est gardé (il ne change que si une carte de la région change).
  var MEMO = {}; var MK = 'sb.finalistesNat';
  var signature = function (reg) {
    var s = ''; var L = SB.L; var c = SB.compte && SB.compte(); var r = L && L.slug ? L.slug(reg) : reg;
    if (SB.MULTI && L && L.cache) { var X = L.cache; s = JSON.stringify([(X.joueurs || {})[r], (X.cartes || {})[r], (X.fq || {})[r], (X.fc || {})[r], L.uid]); }
    if (c && c.region === reg) { var G = F.reg.lire(); s += JSON.stringify([c.h, c.pseudo, c.golf, Q.registre.lire().map(function (k) { return [k.id, k.net, k.at, k.ab]; }), G.serie, G.te, G.cartes.map(function (k) { return [k.id, k.e, k.net, k.at]; })]); }
    return 'S12' + F.outils.graine(s) + '.' + s.length;
  };
  N.qualifies = function (reg) {
    var g = signature(reg); if (!Object.keys(MEMO).length) { MEMO = get(MK) || {}; } var m = MEMO[reg]; if (m && m.g === g) { return m.L; }
    var L = F.classer(F.joueurs(reg), F.tour(F.NB).fin + 1000).cours.filter(function (r) { return r.q; }).map(function (r) { return { id: r.id, pseudo: r.pseudo, golf: r.golf, region: reg, me: r.me, reel: r.reel }; });
    MEMO[reg] = { g: g, L: L }; put(MK, MEMO); return L;
  };
  var SIMN = null; var SIMK = '';
  // cartes des finalistes simulés : 4 « Abandon » (un par tour) et trois joueurs à égalité à la 2e place :
  // le 2e passe au total brut, le 3e sur ses 9 derniers trous (décision 23)
  N.simules = function () {
    // S18 : gardées tant que les finalistes sont les mêmes ; un premier calcul fait avant la fin du chargement n'est jamais réutilisé
    var cle = SB.regions.map(function (reg) { return N.qualifies(reg).map(function (r) { return r.id; }).join(); }).join('|'); if (SIMN && SIMK === cle) { return SIMN; } SIMK = cle; var g = golf(); var gid = g ? g.id : ''; var J = []; var par = {};
    SB.regions.forEach(function (reg) {
      var S = Q.simules()[reg] || []; var q = {}; S.forEach(function (x) { q[x.id] = 1; });
      N.qualifies(reg).forEach(function (r) { if (q[r.id]) { J.push({ id: r.id, pseudo: r.pseudo, cartes: N.outils.cartesSim(r.id, gid) }); } });
    });
    J.forEach(function (j) { par[j.id] = j; j.cartes.forEach(trous); });
    var sans = function (r, n) { var j = par[r.id]; j.cartes = N.outils.arret(j.cartes.filter(function (c) { return c.n !== n; })); };
    var L = N.classer(J, N.tour(4).fin).cours;
    if (L.length > 30) {
      [1, 2, 3, 4].forEach(function (n) { sans(L[20 + 2 * n], n); });
      var T = L.slice(1, 4); var but = L[1].total; var BON = [[2, 2, -1, 2], [2, 2, -1, -1], [2, 2, -1, -1]];
      T.forEach(function (r, k) {
        var j = par[r.id]; var d = r.total - but;
        for (var n = 1; n <= 4; n++) {
          var c = N.meilleure(j.cartes, n); j.cartes = j.cartes.filter(function (x) { return x.n !== n || x === c || x.e !== 'fini' || x.net > c.net; }); // jshint ignore:line
          if (n === 4) { c.net -= d; } c.bonus = BON[k][n - 1]; c.brut = c.net - c.bonus; trous(c);
        }
      });
      // 2e et 3e de l'exemple : même total brut, un coup d'écart sur les 9 derniers trous du tour 4
      var x = N.meilleure(par[T[1].id].cartes, 4), y = N.meilleure(par[T[2].id].cartes, 4); var P = pars();
      var cale = function (c, but9) { var i, n = 0; while (N.derniers(c, 9) !== but9 && n++ < 2000) { var plus = N.derniers(c, 9) < but9; i = 9 + (n * 5) % 9; var k = (n * 7) % 9; if (plus ? (c.tr[i] < P[i] + 4 && c.tr[k] > 1) : (c.tr[i] > 1 && c.tr[k] < P[k] + 4)) { c.tr[i] += plus ? 1 : -1; c.tr[k] -= plus ? 1 : -1; } } };
      cale(y, N.derniers(x, 9) + 1);
    }
    SIMN = {}; J.forEach(function (j) { SIMN[j.id] = j.cartes; }); return SIMN;
  };
  // finalistes : les qualifiés des 13 régions, plus « Me qualifier » (TEST), qui s'ajoute sans remplacer personne
  N.joueurs = function () {
    if (!N.pret()) { return []; } var c = SB.compte && SB.compte(); var R = N.reg.lire(); var L = SB.MULTI ? SB.L : null; var S = N.simules(); var g = golf(); var gid = g ? g.id : ''; var vu = {}; var J = [];
    // une carte en ligne dont les 18 trous ne correspondent pas au brut n'est pas retenue
    var enLigne = function (uid) { return L && L.cartesFinale ? L.cartesFinale('nationale', uid).filter(function (k) { return k.e !== 'fini' || N.trousOk(k); }) : []; };
    SB.regions.forEach(function (reg) {
      N.qualifies(reg).forEach(function (r) {
        vu[r.id] = 1; var uid = /^u-/.test(r.id) ? r.id.slice(2) : '';
        J.push({ id: r.id, pseudo: r.pseudo, golf: r.golf, region: reg, me: r.me, reel: !!uid, cartes: r.me ? N.mesCartes() : (uid ? enLigne(uid) : (S[r.id] || N.outils.cartesSim(r.id, gid).map(trous))) });
      });
    });
    if (c && R.te && !J.some(function (j) { return j.me; })) { J.push({ id: 'moi', pseudo: c.pseudo, golf: c.golf || '', region: c.region, me: true, cartes: N.mesCartes() }); }
    var nq = L && L.finalistes ? L.finalistes('nationale') : {};
    Object.keys(nq).forEach(function (u) { if (nq[u].te && !vu['u-' + u] && u !== L.uid) { J.push({ id: 'u-' + u, pseudo: nq[u].p, golf: nq[u].g || '', region: N.nomRegion(nq[u].r), reel: true, cartes: enLigne(u) }); } });
    return J;
  };
  N.nomRegion = function (slug) { return SB.regions.filter(function (r) { return SB.L && SB.L.slug(r) === slug; })[0] || ''; };

  // ---------- 4. textes et cadre TEST ----------
  N.INVITE = 'Félicitations ! Vous êtes invité à la finale internationale en Égypte, en ' + (K.finaleEgypte || 'décembre 2027') + ', après vérification de votre identité. LeClub Golf vous contactera.';
  N.TROISIEME = 'Vous êtes 3e : si l’un des deux premiers renonce ou si son identité n’est pas confirmée, vous serez invité à sa place.';
  N.STOP = 'Votre parcours s’arrête ici : merci d’avoir joué !';
  N.resultatTxt = function (r) { return !r || r.fin === 'non' || r.st === 'a' ? N.STOP : (r.fin === 'invite' ? N.INVITE : (r.fin === 'troisieme' ? N.TROISIEME : N.PARFAIT)); };
  N.resultatHTML = function (r) {
    if (N.attendRes(r)) { return ''; }
    var t = N.resultatTxt(r); var d = r && r.dep ? r.dep.replace(t, '').trim() : '';
    return '<p class="resultat ' + (r && r.st !== 'a' && r.fin !== 'non' ? 'q' : 'h') + '">' + SB.esc(t) + '</p>' + (d ? '<p class="depart">' + SB.esc(d) + '</p>' : '');
  };
  // case « Écart avec le Top 2 » : après le tour 4, le départage compte (décision 23)
  var ecartAvant = N.ecartTxt;
  N.ecartTxt = function (r, C) {
    if (!C.topDef || !r || r.st === 'a' || !r.fin) { return ecartAvant(r, C); }
    if (r.fin === 'invite') { return 'Dans le Top ' + N.TOP; }
    if (r.fin === 'parfait' && r.pos <= N.TOP) { return 'Égalité parfaite'; }
    return r.ecart === 0 ? 'À égalité, départagé' : ecartAvant(r, C);
  };
  var topAvant = N.topTxt;
  N.topTxt = function (C) {
    if (!C.topDef) { return topAvant(C); }
    if (C.cours.some(function (r) { return r.fin === 'parfait' && r.pos <= N.TOP; })) { return 'Top 2 : égalité parfaite, LeClub Golf contactera les joueurs'; }
    return 'Top 2 : ' + (C.nLigne > 1 ? C.nLigne + ' joueurs invités' : C.nLigne + ' joueur invité') + ' à la finale internationale';
  };
  N.legende = function (C) {
    var p = function (st, t) { return '<span class="lg"><span class="pas ' + st + '" aria-hidden="true"></span>' + t + '</span>'; };
    return '<p class="legende" aria-label="Légende des pastilles">' + (C.topDef ? p('q', 'Invité en Égypte') + p('l', C.cours.some(function (r) { return r.fin === 'parfait'; }) ? 'Égalité parfaite' : '3e : remplaçant') + p('h', 'Non retenu') : p('q', 'Dans le Top 2') + p('l', 'Sur la ligne du Top 2') + p('h', 'Hors du Top 2')) + p('a', 'Abandon') + '</p>';
  };
  // « Compléter mes tours précédents » : le testeur choisit sa place finale
  N.completerHTML = '<span class="note" style="margin:0;grid-column:1/-1">Compléter mes tours précédents, et finir :</span>' + [['c1', 'dans les 2 premiers'], ['c2', '3e'], ['c3', 'plus loin']].map(function (x) { return '<button type="button" class="chip" data-ft="' + x[0] + '">' + x[1] + '</button>'; }).join('');
  N.completerTest = function (but) {
    if (!SB.TEST) { return Promise.resolve(0); }
    var e = N.etat(); var fait = 0; var r = N.reg.lire(); but = but || 'c1'; var J = N.joueurs(); var autres = J.filter(function (j) { return !j.me; }); var moi = J.filter(function (j) { return j.me; })[0]; if (!moi) { return Promise.resolve(0); }
    var carte = function (n, net, bonus, k) { var at = N.paris(N.tour(n).jour, 19, 0); return trous({ id: 'te' + r.serie + '-' + n + '-' + k, s: r.serie, n: n, k: k, tb: 'TEST' + n, golf: golf().id, d: at - 20 * 60000, r0: at - 20 * 60000, e: 'fini', at: at, brut: net - bonus, bonus: bonus, net: net, nP: 6, vj: 1, du: 0, te: true }); };
    var borne = function (x) { return Math.max(-20, Math.min(24, x)); };
    for (var n = 1; n <= e.clos; n++) {
      var mes = N.reg.cartes(); if (N.meilleure(mes, n)) { continue; } var U = N.utilisees(mes, n); if (U.length >= N.ESSAIS) { break; }
      var s = 0; for (var i = 1; i < n; i++) { var b = N.meilleure(mes, i); s += b ? b.net : 0; }
      var L = N.classer(autres, N.tour(n).fin).cours; var vise = L.length ? L[Math.min(L.length - 1, but === 'c3' ? 20 : 1)].total : 0; var choix = carte(n, borne(vise - s), 2, U.length + 1);
      if (n === N.NB) {
        // dernier tour : on cherche une carte qui donne exactement la place voulue
        var veut = { c1: 'invite', c2: 'troisieme', c3: 'non' }[but]; var ok = false; var B = [2, -1, -2, -4];
        for (var net = borne(vise - s + 6); !ok && net >= borne(vise - s - 6); net--) { for (var q = 0; !ok && q < 4; q++) {
          var x = carte(n, net, B[q], U.length + 1); var me = N.classer(autres.concat([Object.assign({}, moi, { cartes: mes.concat([x]) })]), N.tour(n).fin + 1).cours.filter(function (y) { return y.me; })[0]; // jshint ignore:line
          if (me && me.fin === veut) { choix = x; ok = true; }
        } }
      }
      r = N.reg.lire(); r.cartes.push(choix); N.reg.ecrire(r); fait++;
    }
    return N.sync(true).then(function () { return fait; });
  };
  N.demarrer();
})();
