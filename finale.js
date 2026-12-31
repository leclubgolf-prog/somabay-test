/* SOMABAY WORLD CUP 2027 – les 13 finales régionales (étape 3, version S09, décisions 20 et 21 du 22/12/2026).
   Chargé après qualif.js et enligne.js, avant engine.js, sur toutes les pages du jeu Somabay.
   Depuis la S12, le même code sert à la finale nationale (nationale.js).
   Contenu :
   1. dates : un tour par jour, de 0 h à 23 h 59, heure de Paris (calendrier.js) ;
   2. mes cartes de finale (sur l'appareil, envoyées en ligne sur le site normal) : 2 possibilités par tour ;
   3. calcul : meilleure des deux cartes, cut après le tour 2, Top 5 après le tour 4, « Abandon » ;
   4. finalistes : qualifiés de la région (simulés, vrais joueurs, « Me qualifier » du cadre TEST) ;
   5. table : carte de finale (badge, textes, dépôt, abandon, page fermée, veille, partie interrompue) ;
   6. affichage commun et cadre TEST.
   Le calcul (1 à 4) ne dépend pas du navigateur : il est testé par outils/somabay/test_finale.js. */
(function () {
  'use strict';
  var W = window; var SB = W.SB = W.SB || {}; var Q = SB.Q; var K = W.SB_CALENDRIER || {};
  // S12 : le même code sert aux deux finales. O décrit une finale : dates, cut ou non, clés de l'appareil, page, textes.
  // SB.F = finales régionales (à la fin de ce fichier) ; SB.N = finale nationale (nationale.js, avec son départage).
  var creer = SB.finaleDe = function (O) {
  var F = { O: O, tx: O.tx }; var X = O.tx;
  var get = function (k) { try { return JSON.parse(W.localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  var put = function (k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage */ } };

  // ---------- 1. dates (heure de Paris) ----------
  // heure de Paris -> instant : le décalage (été ou hiver) est lu pour le jour demandé
  F.paris = function (jour, h, m, s) {
    var p = String(jour).split('-').map(Number); var u = Date.UTC(p[0], p[1] - 1, p[2], h || 0, m || 0, s || 0);
    var dec = function (t) {
      var o = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t)).forEach(function (x) { o[x.type] = Number(x.value); });
      return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - t;
    };
    var t1 = u - dec(u); return u - dec(t1);
  };
  var fmt = function (t, o) { return new Intl.DateTimeFormat('fr-FR', Object.assign({ timeZone: 'Europe/Paris' }, o)).format(new Date(t)).replace(/(^| )1(?= [a-zéû]|$)/, function (x) { return x + 'er'; }); }; // « 1er avril », « vendredi 1er »
  F.TOURS = O.tours.map(function (j, i) {
    var d = F.paris(j, 0, 0, 0); var ou = String((O.ouvertures || {})[i + 1] || '0:00').split(':').map(Number); return { n: i + 1, jour: j, debut: F.paris(j, ou[0], ou[1], 0), ouvre: ou[0] + ' h' + (ou[1] ? ' ' + String(ou[1]).padStart(2, '0') : ''), tard: !!(ou[0] || ou[1]), fin: F.paris(j, 23, 59, 59) + 999, nom: fmt(d, { weekday: 'long' }), date: fmt(d, { weekday: 'long', day: 'numeric' }), mois: fmt(d, { month: 'long', year: 'numeric' }) };
  });
  F.NB = F.TOURS.length; F.CUT_APRES = 2; F.TOP = O.top; F.CUT = O.cut; F.ESSAIS = 2;
  F.ATTENTE = (K.finaleAttente || 30) * 1000;
  F.VEILLE = 15000; // page arrêtée (veille) ou réseau perdu depuis 15 s : abandon (même durée que le passage de relais)
  var T1 = F.TOURS[0], TN = F.TOURS[F.NB - 1]; var long = function (x) { return x.date + ' ' + x.mois; };
  F.DATES_TXT = 'du ' + (T1.mois === TN.mois ? T1.date : long(T1)) + ' au ' + long(TN);
  F.TOURS_TXT = 'Un tour par jour : ' + F.TOURS.map(function (x) { return 'tour ' + x.n + ' le ' + (T1.mois === TN.mois && x !== TN ? x.date : long(x)); }).join(', ') + '.';
  F.CUT_TXT = F.TOURS[F.CUT_APRES - 1].nom + ' 23 h 59 (heure de Paris)';
  F.tour = function (n) { return F.TOURS[n - 1] || null; };
  // phase à l'instant t : avant | tour (n ouvert) | pause (entre deux tours, si les jours ne se suivent pas) | apres
  F.etat = function (t) {
    t = t == null ? Q.maintenant() : t; var ouverts = 0, clos = 0;
    F.TOURS.forEach(function (x) { if (t >= x.debut) { ouverts++; } if (t > x.fin) { clos++; } });
    var ph = !ouverts ? 'avant' : (clos >= F.NB ? 'apres' : (ouverts > clos ? 'tour' : 'pause'));
    return { phase: ph, n: ouverts, clos: clos, t: t };
  };
  // S18 (A2) : tour qui vient de se terminer et dont les résultats sont encore vérifiés (jusqu'à 0 h 15) ; 0 sinon
  F.verif = function (t) { t = t == null ? Q.maintenant() : t; var x = F.TOURS.filter(function (y) { return t > y.fin && t <= y.fin + Q.VERIF; })[0]; return x ? x.n : 0; };
  F.verifTxt = function (t) { var n = F.verif(t); return n ? Q.VERIF_TXT.replace('Résultats', 'Résultats du tour ' + n) : ''; };
  // S19 : de 0 h à 0 h 15, le cut est vérifié et le tour suivant n'est pas encore ouvert : phrase de Cédric ; vide sinon
  F.cutTxtVerif = function (t) { t = t == null ? Q.maintenant() : t; var a = F.tour(F.CUT_APRES), b = F.tour(F.CUT_APRES + 1); return F.CUT && b && b.tard && t > a.fin && t < b.debut ? 'Cut en cours de vérification. Le tour ' + b.n + ' ouvre à ' + b.ouvre + ' (heure de Paris).' : ''; };
  // S19 : tous les finalistes, comptés une seule fois : classés + à jouer (parties en cours comprises) + hors du cut + abandons
  F.totalTxt = function (C) {
    var p = function (n, un, des) { return n ? [(n + ' ' + (n > 1 ? des : un)).replace(/ /g, '\u00a0')] : []; /* jamais coupé en fin de ligne */ };
    return [].concat(p(C.cours.length, 'classé', 'classés'), p(C.attente.length, 'à jouer', 'à jouer'), p(C.hors.length, 'hors du cut', 'hors du cut'), p(C.abandon.length, 'abandon', 'abandons')).join(' · ');
  };
  var fiables = function (cartes, region) {
    var vues = null; return cartes.filter(function (c) {
      if (c.e !== 'fini' || !Q.tropTard(O.slug ? 'nationale' : 'finale', region, F.tour(c.n).fin)) { return true; }
      vues = vues || SB.L.cartesFinale(O.slug || region, SB.L.uid); return vues.some(function (x) { return x.n === c.n && x.k === c.k && x.e === 'fini'; });
    });
  };
  F.mesCartes = function () { var c = SB.compte && SB.compte(); return fiables(F.reg.cartes(), c && c.region); };
  F.etatTxt = function (t) { var e = F.etat(t); return e.phase === 'avant' ? X.nom + ' pas encore ' + X.commencee : (e.phase === 'tour' ? X.nom + ' : tour ' + e.n : (e.phase === 'pause' ? X.nom + ' : tour ' + e.n + ' terminé' : X.nom + ' ' + X.terminee)); };
  F.duree = function (ms) { var mn = Math.max(0, Math.floor(ms / 60000)); var j = Math.floor(mn / 1440), h = Math.floor((mn % 1440) / 60), m = mn % 60; return j >= 2 ? j + ' jours' : (j === 1 ? '1 jour et ' + h + ' h' : (h ? h + ' h' + (m ? ' et ' + m + ' min' : '') : (mn < 1 ? 'moins d’une minute' : m + ' min'))); };
  F.compte = function (t) {
    t = t == null ? Q.maintenant() : t; var e = F.etat(t);
    if (e.phase === 'avant') { return { txt: X.lieu + F.DATES_TXT + '.', reste: 'Tour 1 dans ' + F.duree(T1.debut - t) + ', le ' + T1.date + ' à 0 h (heure de Paris).' }; }
    if (e.phase === 'tour') { return { txt: 'Tour ' + e.n + ' : jusqu’à ce soir 23 h 59, heure de Paris.', reste: 'Encore ' + F.duree(F.tour(e.n).fin - t) + ' pour terminer votre carte.' }; }
    if (F.cutTxtVerif(t)) { return { txt: F.cutTxtVerif(t), reste: '' }; }
    if (e.phase === 'pause') { var s = F.tour(e.n + 1); return { txt: 'Le tour ' + e.n + ' est terminé.', reste: 'Tour ' + s.n + ' le ' + s.date + ' à ' + s.ouvre + ' (heure de Paris).' }; }
    return { txt: X.finie + (F.verif(t) ? '. ' + F.verifTxt(t) : ' : les résultats sont définitifs.'), reste: '' };
  };
  // avertissement du soir (à partir de 23 h 15) : jamais bloquant
  F.alerte = function (t) {
    t = t == null ? Q.maintenant() : t; var e = F.etat(t); if (e.phase !== 'tour') { return null; }
    var a = String(K.finaleAlerte || '23:15').split(':').map(Number); var x = F.tour(e.n);
    if (t < F.paris(x.jour, a[0], a[1], 0)) { return null; }
    return { txt: 'Votre carte doit être terminée avant 23 h 59 (heure de Paris). Une carte non terminée à cette heure ne compte pas.', reste: 'Il reste ' + F.duree(x.fin - t) + '.' };
  };
  F.GARDER = 'Gardez cette page ouverte jusqu’au trou 18 : si vous la fermez ou si votre téléphone se met en veille, cette carte est perdue.';
  F.PHRASE = 'La meilleure de vos deux cartes compte.';
  // S15 : phrases toujours visibles sur la page de la finale, jamais repliées
  F.GARDER_COURT = 'Gardez cette page ouverte jusqu’au trou 18, sinon la carte est perdue.'; F.ELIMINE = 'Sans carte terminée ce soir, vous êtes éliminé.';
  // conseil d'horaire : les jours de finale et la veille, avant 18 h seulement ; site normal, jamais en Outre-Mer
  F.conseil = function (region, t) {
    if (!SB.MULTI || (K.finaleConseilSauf || ['Outre-Mer']).indexOf(region) >= 0) { return ''; } t = t == null ? Q.maintenant() : t;
    var h = K.finaleConseilJusqua == null ? 18 : K.finaleConseilJusqua; var avant = function (jour) { return t >= F.paris(jour) && t < F.paris(jour, h); };
    if (!F.TOURS.some(function (x) { return avant(x.jour) || avant(new Date(Date.parse(x.jour + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10)); })) { return ''; }
    return 'Pour affronter plus de vrais joueurs, jouez plutôt entre ' + (K.finaleConseilDe || 18) + ' h et ' + (K.finaleConseilA || 21) + ' h (heure de Paris). Vous restez libre de jouer à l’heure que vous voulez, jusqu’à 23 h 59.';
  };
  F.presentsTxt = function (n) { return n > 0 ? n + ' finaliste' + (n > 1 ? 's' : '') + X.deRegion + ' ' + (n > 1 ? 'sont' : 'est') + ' là en ce moment' : ''; };
  // la finale peut-elle avoir ses finalistes ? (l'étape précédente est terminée)
  F.pret = O.pret; F.slug = function (region) { return O.slug || SB.L.slug(region); };
  F.sync = function (force) { return SB.L && SB.MULTI && SB.L.finaleSync ? SB.L.finaleSync(force, F) : Promise.resolve(false); };
  F.golf = O.golf || function (region) { var id = (K.finaleParcours || {})[region] || (SB.finales || {})[region]; return SB.golf ? SB.golf(id) : null; };
  // horloge de test : repères des finales
  var repere = function (k, lbl, t) { Q.REPERES.push({ k: k, lbl: lbl, t: new Date(t).toISOString() }); };
  var court = function (x) { return long(x).replace(/ \d{4}$/, ''); }; // « jeudi 16 septembre »
  repere(O.pfx + '0', X.veille + ' · ' + fmt(T1.debut - 12 * 3600000, { day: 'numeric', month: 'long' }), T1.debut - 12 * 3600000); // midi : le conseil d'horaire est affiché
  F.TOURS.forEach(function (x) {
    if (x.tard) { repere(O.pfx + 'c', X.court + ', tour ' + x.n + ' · ' + court(x) + ', 0 h 05 (heure de Paris)', F.paris(x.jour, 0, 5)); } // cut en cours de vérification
    repere(O.pfx + x.n, X.court + ', tour ' + x.n + ' · ' + court(x) + ' au soir', F.paris(x.jour, 18, 30));
    if (x.n === 1) { repere(O.pfx + 's', X.court + ', tour 1 · ' + court(x) + ', juste avant 23 h 15 (heure de Paris)', F.paris(T1.jour, 23, 14)); }
  });
  repere(O.pfx + 'v', X.apres + ' · 0 h 05 (heure de Paris), résultats en cours de vérification', TN.fin + 5 * 60000);
  repere(O.pfx + '9', X.apres + ' · ' + fmt(TN.fin + 10 * 3600000, { day: 'numeric', month: 'long' }), TN.fin + 10 * 3600000);

  // ---------- 2. mes cartes de finale ----------
  // Carte : { id, s (série de test), n (tour), k (possibilité 1 ou 2), tb (code de la table), golf, d (début), r0 (début, heure réelle),
  //   e : cours | fini | ab (abandonnée) | rendue, at (fin), brut, bonus, net, nP, vj (vrais joueurs), du (durée réelle, s), te (carte TEST) }
  var RK = O.cle, TK = O.cle + 'Table';
  var moiH = function () { var c = SB.compte && SB.compte(); return c ? String(c.h).slice(0, 16) : ''; };
  F.reg = {
    lire: function () { var a = get(RK) || {}; var r = a[moiH()]; if (!(r && Array.isArray(r.cartes))) { return { serie: 1, te: false, cartes: [] }; }
      return SB.TEST ? r : { serie: 1, te: false, cartes: r.cartes.filter(function (c) { return !c.te && c.s === 1; }) }; }, // version réelle : aucune carte TEST, jamais « Me qualifier », une seule série (« Recommencer » n’existe pas)
    ecrire: function (r) { var a = get(RK) || {}; a[moiH()] = r; put(RK, a); return r; },
    cartes: function () { var r = this.lire(); return r.cartes.filter(function (c) { return c.s === r.serie; }); },
    maj: function (id, o) { var r = this.lire(); var x = r.cartes.filter(function (c) { return c.id === id; })[0]; if (!x) { return null; } Object.assign(x, o); this.ecrire(r); F.sync(); return x; }
  };
  F.utilisees = function (cartes, n) { return (cartes || []).filter(function (c) { return c.n === n && c.e !== 'rendue'; }); };
  F.enCours = function () { return F.reg.cartes().filter(function (c) { return c.e === 'cours'; })[0] || null; };
  // une carte commencée dont la page n'existe plus (fermée, veille, panne) est abandonnée ; une carte qui se joue dans une autre fenêtre reste en cours
  F.regler = function () {
    var c = F.enCours(); if (!c || F.table === c.id) { return c; }
    if (Math.abs(Date.now() - (c.vie || c.r0)) > (c.vie ? F.VEILLE : 20000)) { F.abandonner(c.id, 'fermee'); return null; }
    return c;
  };
  // puis-je jouer maintenant ? { ok, n, k, deja, motif }
  F.possible = function (t) {
    var e = F.etat(t); var M = F.moi(t); if (!M || !M.finaliste) { return { ok: false, motif: 'pas' }; }
    if (e.phase !== 'tour') { return { ok: false, motif: e.phase }; }
    if (M.r.st === 'a' || M.r.hors) { return { ok: false, motif: M.r.hors ? 'hors' : 'abandon' }; }
    var U = F.utilisees(F.reg.cartes(), e.n); if (U.some(function (c) { return c.e === 'cours'; })) { return { ok: false, motif: 'cours', n: e.n }; }
    if (U.length >= F.ESSAIS) { return { ok: false, motif: 'deux', n: e.n, deja: U.length }; }
    return { ok: true, n: e.n, k: U.some(function (c) { return c.k === 1; }) ? 2 : 1, deja: U.length };
  };
  // départ de la table : la carte utilise une possibilité dès maintenant (fermer la page ne la rend pas)
  F.commencer = function (code, vj, t) {
    t = t == null ? Q.maintenant() : t; var P = F.possible(t); if (!P.ok) { return null; } var c = SB.compte(); var g = F.golf(c.region); if (!g) { return null; }
    Q.arreter(); var r = F.reg.lire();
    var k = { id: O.pfx + r.serie + '-' + P.n + '-' + P.k + '-' + Date.now().toString(36) + r.cartes.length, s: r.serie, n: P.n, k: P.k, tb: code || '', golf: g.id, d: t, r0: Date.now(), e: 'cours', vj: vj || 1 };
    r.cartes.push(k); F.reg.ecrire(r); put(TK, k.id); F.sync(); return k;
  };
  F.arreter = function () { try { W.localStorage.removeItem(TK); } catch (e) { /* stockage */ } };
  var enCoursId = function (id) { return F.reg.cartes().filter(function (c) { return c.id === id && c.e === 'cours'; })[0] || null; };
  F.finir = function (id, o, t) {
    var c = enCoursId(id); if (!c) { return null; } t = t == null ? Q.maintenant() : t;
    // finale nationale : le brut trou par trou est gardé avec la carte (tr), avec le par du parcours (pa)
    return F.reg.maj(id, Object.assign({ e: 'fini', at: t, brut: o.brut, bonus: o.bonus, net: o.brut + o.bonus, nP: o.nP || 6, du: Math.max(0, Math.round((Date.now() - (c.ouvert || c.r0)) / 1000)) /* depuis l’ouverture de la table */ }, o.tr ? { tr: o.tr, pa: o.pa } : {}));
  };
  F.abandonner = function (id, motif) { // S22 : sj = le joueur n'avait plus de jetons et n'a pas touché « Quitter »
    var c = enCoursId(id); if (!c) { return null; } var o = { e: 'ab', at: Q.maintenant(), motif: motif || 'abandon' }; if (motif !== 'bouton') { var sj = F.inst ? SB.sansJetons(F.inst) : (c.sj || 0); if (sj) { o.sj = sj; } } return F.reg.maj(id, o); };
  // partie arrêtée : rendue si le joueur était encore là, avec d'autres vrais joueurs ; seul vrai joueur : abandon, jamais rendue
  F.interrompue = function (id) { var c = enCoursId(id); if (!c) { return null; } return c.vj > 1 ? F.reg.maj(id, { e: 'rendue', at: Q.maintenant() }) : F.abandonner(id, 'fermee'); };

  // ---------- 3. calcul ----------
  // cartes qui comptent pour le tour n : terminées pendant ce tour, avant 23 h 59 min 59 s (heure de Paris)
  F.valables = function (cartes, n, t) { var x = F.tour(n); return (cartes || []).filter(function (c) { return c.n === n && c.e === 'fini' && typeof c.net === 'number' && c.at >= x.debut && c.at <= x.fin && (t == null || c.at <= t); }); };
  F.meilleure = function (cartes, n, t) { return F.valables(cartes, n, t).sort(function (a, b) { return a.net - b.net || (F.egal ? F.egal(a, b) : 0) || a.at - b.at; })[0] || null; };
  F.places = function (champ) { return Math.ceil(champ / 2); };
  var ligneDe = function (L, N) { return N > 0 && L.length >= N ? L[N - 1].total : null; };
  // dernier tour joué par un joueur éliminé : tour manqué (« Abandon ») ou tour du cut ; aucune carte n'est montrée ensuite
  F.dernierTour = function (r) { return r && r.ab ? r.ab : (r && r.hors ? F.CUT_APRES : F.NB); };
  // joueurs : [{ id, pseudo, golf, me, reel, cartes }] ; rend les groupes cours (ont joué), attente (tour à jouer), hors (cut manqué), abandon
  // fige : classement arrêté à la fin du tour n (tour n + 1 pas encore compté)
  F.classer = function (joueurs, t, fige) {
    t = t == null ? Q.maintenant() : t; var e = fige ? { phase: 'pause', n: fige, clos: fige, t: t } : F.etat(t); var champ = joueurs.length; var base = function (L) { return F.CUT ? Q.base(L) : L; }; var N = F.places(base(joueurs).length); // S18 (A1) : finales régionales du site de test : lignes calculées avec les joueurs simulés
    var tb = joueurs.some(function (j) { return !j.me && !j.reel; }); var pourLigne = function (L) { return F.CUT && SB.TEST && tb ? L.filter(function (r) { return !r.me && !r.reel; }) : L; };
    var par = function (a, b) { return a.total - b.total || (a.me ? -1 : (b.me ? 1 : 0)) || String(a.pseudo).localeCompare(String(b.pseudo), 'fr'); };
    var rows = joueurs.map(function (j) {
      // S08 : l'horloge de test est propre à chaque appareil : les cartes des vrais joueurs comptent dès que leur tour est ouvert ici
      var b = []; for (var i = 1; i <= F.NB; i++) { b[i] = i <= e.n ? F.meilleure(j.cartes, i, j.me || j.reel ? null : t) : null; }
      return { id: j.id, pseudo: j.pseudo, golf: j.golf, region: j.region || '', me: !!j.me, reel: !!j.reel, cartes: j.cartes, b: b, ab: 0, hors: false };
    });
    var somme = function (r, n) { var s = 0; for (var i = 1; i <= n; i++) { if (r.b[i]) { s += r.b[i].net; } } return s; };
    var manque = function (r, n) { for (var i = 1; i <= n; i++) { if (!r.b[i]) { return i; } } return 0; };
    var rang = function (L) { L.forEach(function (r) { var p = 1 + L.filter(function (x) { return x.total < r.total; }).length; r.pos = p; r.posTxt = (L.filter(function (x) { return x.total === r.total; }).length > 1 ? 'T' : '') + p; }); };
    var C = { t: t, etat: e, champ: champ, N: N, cutDef: !F.CUT || (e.clos >= F.CUT_APRES && !F.cutTxtVerif(t)) /* S19 : le cut est définitif à 0 h 15 */, topDef: e.clos >= F.NB, cut: null, top: null, cours: [], attente: [], hors: [], abandon: [] };
    var enJeu = rows;
    // tours terminés jusqu'au cut : sans carte = « Abandon »
    var clos1 = F.CUT ? Math.min(e.clos, F.CUT_APRES) : e.clos;
    enJeu.forEach(function (r) { r.ab = manque(r, clos1); });
    if (F.CUT && C.cutDef) {
      var el = enJeu.filter(function (r) { return !r.ab; }); el.forEach(function (r) { r.total = somme(r, F.CUT_APRES); }); el.sort(par); rang(el);
      C.cut = ligneDe(pourLigne(el), N); el.forEach(function (r) { r.hors = C.cut !== null && r.total > C.cut; });
      C.hors = el.filter(function (r) { return r.hors; }); C.gardes = el.length - C.hors.length;
      C.hors.forEach(function (r) { r.ecart = r.total - C.cut; r.st = 'h'; r.statut = 'Hors du cut · ' + Q.coups(r.ecart); });
      enJeu.forEach(function (r) { if (!r.ab && !r.hors) { r.ab = manque(r, e.clos); } });
    }
    // éliminé (vrai joueur ou simulé) : plus aucune carte aux tours suivants, dans tous les affichages (général, par tour, détail)
    rows.forEach(function (r) { var m = F.dernierTour(r); if (m >= F.NB) { return; } for (var i = m + 1; i <= F.NB; i++) { r.b[i] = null; } r.cartes = (r.cartes || []).filter(function (c) { return c.n <= m; }); });
    C.abandon = rows.filter(function (r) { return r.ab; }); C.abandon.forEach(function (r) { r.st = 'a'; r.statut = 'Abandon' + (F.verif(t) === r.ab ? ' (provisoire)' : ''); r.total = null; r.pos = null; r.posTxt = ''; });
    C.abandon.sort(function (a, b) { return b.ab - a.ab || String(a.pseudo).localeCompare(String(b.pseudo), 'fr'); });
    enJeu = rows.filter(function (r) { return !r.ab && !r.hors; });
    enJeu.forEach(function (r) { r.total = somme(r, e.n); r.aJouer = !e.n ? 1 : manque(r, e.n); });
    C.cours = enJeu.filter(function (r) { return !r.aJouer; }).sort(par); rang(C.cours);
    C.attente = enJeu.filter(function (r) { return r.aJouer; }).sort(par);
    C.attente.forEach(function (r) { r.pos = null; r.posTxt = ''; r.st = 'n'; r.statut = 'Tour ' + r.aJouer + ' à jouer'; });
    var L = C.cours; var LB = pourLigne(L); C.nBase = LB.length; var ligne = ligneDe(LB, C.cutDef ? F.TOP : N); var att = C.topDef && F.verif(); if (C.cutDef) { C.top = ligne; } else { C.cut = ligne; }
    var nom = C.cutDef ? 'Top ' + F.TOP : 'cut'; var pv = F.cutTxtVerif(t) ? ' (provisoire)' : '';
    L.forEach(function (r) {
      r.q = ligne === null || r.total <= ligne; r.ecart = ligne === null ? null : r.total - ligne;
      if (C.topDef) { r.st = r.q ? 'q' : 'h'; r.statut = (r.q ? 'Qualifié' : 'Non qualifié') + (att ? ' (provisoire)' : ''); }
      else if (ligne === null) { r.st = 'c'; r.statut = 'Classé'; }
      else if (r.total < ligne) { r.st = 'q'; r.statut = 'Dans le ' + nom + pv; }
      else if (r.total === ligne) { r.st = 'l'; r.statut = 'Sur la ligne du ' + nom + pv; }
      else { r.st = 'h'; r.statut = 'Hors du ' + nom + pv + ' · ' + Q.coups(r.ecart); }
    });
    C.ligne = ligne; C.nLigne = L.filter(function (r) { return r.q; }).length;
    if (F.departager && C.topDef) { F.departager(C); if (att) { L.forEach(function (r) { r.statut += ' (provisoire)'; }); } }
    return C;
  };
  // classement d'un seul tour : meilleure carte au net du tour
  F.parTour = function (C, n) {
    var L = C.cours.concat(C.attente, C.hors, C.abandon).filter(function (r) { return r.b[n]; }).map(function (r) { return { r: r, id: r.id, pseudo: r.pseudo, net: r.b[n].net }; }).sort(function (a, b) { return a.net - b.net || (a.r.me ? -1 : (b.r.me ? 1 : 0)) || String(a.pseudo).localeCompare(String(b.pseudo), 'fr'); });
    L.forEach(function (x) { var p = 1 + L.filter(function (y) { return y.net < x.net; }).length; x.posTxt = (L.filter(function (y) { return y.net === x.net; }).length > 1 ? 'T' : '') + p; });
    return L;
  };

  // ---------- 4. finalistes ----------
  var graine = function (s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  var alea = function (a) { return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // cartes d'un finaliste simulé (toujours les mêmes) : 1 ou 2 cartes par tour, plutôt le soir ; quelques cartes abandonnées
  var cartesSim = function (id, golf) {
    var rnd = alea(graine(O.graine + id)); var niveau = (rnd() + rnd() - 1) * 3; var out = [];
    F.TOURS.forEach(function (x) {
      var mn = rnd() < 0.6 ? 17 * 60 + rnd() * 270 : 8 * 60 + rnd() * 540; var nb = rnd() < 0.55 ? 2 : 1;
      for (var k = 1; k <= nb; k++) {
        var du = 14 + rnd() * 11; var fin = Math.min(mn + du, 23 * 60 + 50); var brut = Math.max(-14, Math.min(24, Math.round(1 + niveau + (rnd() + rnd() + rnd() + rnd() - 2) * 7))); var nP = 6; var bonus = [-4, -2, -1, 2, 2, 2][Math.floor(rnd() * nP)];
        var ab = k === 1 && nb === 2 && rnd() < 0.12; var at = F.paris(x.jour, 0, 0) + Math.round(fin * 60000);
        out.push(ab ? { id: id + '-' + x.n + k, n: x.n, k: k, e: 'ab', at: at, golf: golf } : { id: id + '-' + x.n + k, n: x.n, k: k, e: 'fini', at: at, golf: golf, brut: brut, bonus: bonus, net: brut + bonus, nP: nP });
        mn = fin + 5 + rnd() * 60; if (mn > 23 * 60 + 25) { break; }
      }
    });
    return arret(out);
  };
  // un tour sans carte terminée : le joueur est éliminé, il n'a plus aucune carte aux tours suivants
  var arret = function (cartes) {
    var m = 0; F.TOURS.forEach(function (x) { if (!m && !F.meilleure(cartes, x.n)) { m = x.n; } });
    return m ? cartes.filter(function (c) { return c.n <= m; }) : cartes;
  };
  F.outils = { graine: graine, alea: alea, cartesSim: cartesSim, arret: arret, fmt: fmt };
  var SIMF = {};
  // finalistes simulés d'une région : ex æquo au cut et à la 5e place, et 4 « Abandon » (un par tour)
  F.simules = function (reg) {
    if (SIMF[reg]) { return SIMF[reg]; }
    var g = F.golf(reg); var gid = g ? g.id : ''; var S = Q.simules()[reg] || [];
    var J = Q.classer(S, Q.FIN + 1000, S.length).classes.filter(function (r) { return r.q; }).map(function (r) { return { id: r.id, pseudo: r.pseudo, golf: r.golf, cartes: cartesSim(r.id, gid) }; });
    var par = {}; J.forEach(function (j) { par[j.id] = j.cartes; });
    var sans = function (j, n) { par[j.id] = j.cartes = arret(j.cartes.filter(function (c) { return c.n !== n; })); };
    // baisse la meilleure carte du tour n : le joueur rejoint exactement le total voulu
    var ajuste = function (id, n, d) { var c = F.meilleure(par[id], n); if (c && d) { c.brut -= d; c.net -= d; } };
    if (J.length > 12) {
      sans(J[3], 1); sans(J[7], 2);
      var L = F.classer(J, F.tour(F.CUT_APRES).fin).cours; var N = F.places(J.length);
      if (L.length > N) { ajuste(L[N].id, F.CUT_APRES, L[N].total - L[N - 1].total); }
      var qui = function (id) { return J.filter(function (j) { return j.id === id; })[0]; };
      L = F.classer(J, F.tour(3).fin).cours; if (L.length > 9) { sans(qui(L[8].id), 3); }
      L = F.classer(J, TN.fin).cours; if (L.length > 9) { sans(qui(L[7].id), F.NB); }
      L = F.classer(J, TN.fin).cours; if (L.length > F.TOP) { ajuste(L[F.TOP].id, F.NB, L[F.TOP].total - L[F.TOP - 1].total); }
    }
    SIMF[reg] = par; return par;
  };
  // finalistes d'une région : qualifiés du classement des qualifications, plus « Me qualifier » (TEST), qui s'ajoute sans remplacer personne
  F.joueurs = function (reg) {
    var c = SB.compte && SB.compte(); var mien = !!(c && c.region === reg); var g = F.golf(reg); var gid = g ? g.id : ''; var S = F.simules(reg); var R = F.reg.lire(); var L = SB.MULTI ? SB.L : null;
    var fq = L && L.finalistes ? L.finalistes(reg) : {}; var vu = {};
    var J = Q.classement(reg, Q.FIN + 1000).classes.filter(function (r) { return r.q; }).map(function (r) {
      vu[r.id] = 1; var uid = /^u-/.test(r.id) ? r.id.slice(2) : '';
      return { id: r.id, pseudo: r.pseudo, golf: r.golf, me: r.me, reel: !!uid, cartes: r.me ? F.mesCartes() : (uid ? L.cartesFinale(reg, uid) : (S[r.id] || cartesSim(r.id, gid))) };
    });
    if (mien && R.te && !vu.moi) { J.push({ id: 'moi', pseudo: c.pseudo, golf: c.golf || '', me: true, cartes: F.mesCartes() }); }
    Object.keys(fq).forEach(function (u) { if (fq[u].te && !vu['u-' + u] && !(L && u === L.uid)) { J.push({ id: 'u-' + u, pseudo: fq[u].p, golf: fq[u].g || '', reel: true, cartes: L.cartesFinale(reg, u) }); } });
    return J;
  };
  F.classement = function (reg, t) { return F.classer(F.joueurs(reg), t); };
  F.moi = function (t) {
    var c = SB.compte && SB.compte(); if (!c) { return null; } var J = F.joueurs(c.region); var C = F.classer(J, t);
    var r = C.cours.concat(C.attente, C.hors, C.abandon).filter(function (x) { return x.me; })[0] || null; var av = null; var CA = null;
    // tour du jour pas encore joué : rang, total et ligne à la fin du tour précédent, tous les trois pris dans le même classement (CA)
    if (r && r.aJouer && C.etat.n > 1) { CA = F.classer(J, F.tour(C.etat.n - 1).fin, C.etat.n - 1); av = CA.cours.filter(function (x) { return x.me; })[0] || null; }
    return { C: C, r: r, finaliste: !!r, avant: av, avantC: av ? CA : null, region: c.region, golf: F.golf(c.region) };
  };

  // ---------- 5. table : carte de finale ----------
  var codeTable = function () { try { var x = /[?&]mp=([A-Z0-9]{5})/.exec(W.location.search || ''); return x ? x[1] : ''; } catch (e) { return ''; } };
  var maCarte = function () { return F.table ? F.reg.lire().cartes.filter(function (c) { return c.id === F.table; })[0] || null : null; };
  var quitterPage = function () { W.location.replace(O.page); };
  // ouverture de la table : la carte ne peut être ouverte qu'une fois (page fermée ou rechargée = carte perdue)
  F.ouvrir = function () {
    var id = get(TK); if (!id || /[?&]go=/.test(W.location.search || '')) { return; }
    var c = F.reg.lire().cartes.filter(function (x) { return x.id === id; })[0]; if (!c || c.tb !== codeTable()) { return; }
    if (c.e !== 'cours' || c.ouvert) { if (c.e === 'cours') { F.regler(); } quitterPage(); return; }
    F.table = id; F.reg.maj(id, { ouvert: Date.now(), vie: Date.now() });
    var veille = (SB.TEST && W.SB_TEST_VEILLE) || F.VEILLE; var dernier = Date.now(); var coupe = 0; var enligne = true;
    F.horsLigne = function () { return !!c.tb && (!enligne || (W.navigator && W.navigator.onLine === false)); };
    if (c.tb && SB.L) {
      SB.L.connecter().then(function (ad) {
        if (!ad) { return; } SB.L.present(ad, F.slug(SB.compte().region), c.n, 'table').catch(function () { /* présence */ });
        try { W.firebase.database().ref('.info/connected').on('value', function (s) { enligne = s.val() !== false; }); } catch (e) { /* rien */ }
      });
    }
    var tic = setInterval(function () {
      var m = maCarte(); if (!m || m.e !== 'cours') { clearInterval(tic); if (c.tb && SB.L && SB.L.ad) { SB.L.absent(SB.L.ad, F.slug(SB.compte().region)); } return; }
      var t = Date.now(); var trou = t - dernier; dernier = t;
      if (trou >= veille) { F.perdre('veille'); return; }
      if (F.horsLigne()) { coupe = coupe || t; if (t - coupe >= veille) { F.perdre('reseau'); return; } } else { coupe = 0; }
      m.vie = t; var r = F.reg.lire(); r.cartes.forEach(function (x) { if (x.id === m.id) { x.vie = t; x.sj = F.inst ? SB.sansJetons(F.inst) : 0; } }); F.reg.ecrire(r);
    }, 1000);
    W.addEventListener('pagehide', function () {
      var m = maCarte(); if (m && m.e === 'cours') { F.abandonner(m.id, 'fermee'); }
      if (!c.tb) { try { W.localStorage.removeItem('greencut.partie'); W.localStorage.removeItem('greencut.abandon'); } catch (e) { /* stockage */ } }
    });
    W.addEventListener('pageshow', function (e) { if (e.persisted) { quitterPage(); } });
    W.addEventListener('beforeunload', function (e) { var m = maCarte(); if (m && m.e === 'cours') { e.preventDefault(); e.returnValue = ''; } });
  };
  // téléphone en veille ou réseau perdu : abandon, même pour le seul vrai joueur de la table
  F.perdre = function (motif) {
    var id = F.table; if (!F.abandonner(id, motif)) { return; } var i = F.inst; if (!i) { return; }
    try { if (i._mpQuit) { i._mpQuit(); } } catch (e) { /* réseau */ }
    i.setState({ askQuit: false, quit: true, sheet: '', screen: 'table', gate: true });
  };
  // brut de la carte (écart au par) et brut trou par trou : un trou non joué vaut par + 2
  var brutDe = function (inst, n) {
    var P = inst.pars ? inst.pars() : null; var st = n.strokes[0].slice(0, 18); var o = { brut: 0, tr: [], pa: 0 };
    for (var i = 0; i < 18; i++) { var p = P ? P[i] : 4; var v = st[i]; var c = typeof v === 'number' && isFinite(v) ? v : p + 2; o.tr.push(c); o.pa += p; o.brut += c - p; } return o;
  };
  // appelé à chaque changement de l'état de la table
  var terminer = function (inst, n) {
    var c = maCarte(); if (!c || c.e !== 'cours') { return false; } var br = brutDe(inst, n);
    F.finir(c.id, Object.assign({ brut: br.brut, bonus: SB.bonusTable(inst, n), nP: n.nP || 6 }, O.trous ? { tr: br.tr, pa: br.pa } : {})); return true;
  };
  F.partir = function (inst, n) { return terminer(inst, n); }; // S16 : plus de jetons, le joueur quitte la table (SB.partir)
  F.crochet = function (inst, p, n) {
    if (!F.table || !n || inst._sbParti) { return; } F.inst = inst; var c = maCarte(); if (!c || c.e !== 'cours') { return; }
    // partie arrêtée : si c'est mon réseau qui est coupé, c'est un abandon (point A) ; sinon la carte m'est rendue
    if (n.mpStop) { if (F.horsLigne && F.horsLigne()) { F.abandonner(c.id, 'reseau'); } else { F.interrompue(c.id); } return; }
    var abd = !!(n.mpAbd || n.mpAtt || n.mpParti || (n.h && Array.isArray(n.h.ab) && n.h.ab[0]));
    if (abd || (n.quit && p && !p.quit)) { F.abandonner(c.id, abd ? 'absent' : 'bouton'); return; }
    if (n.h && n.h.hole >= 18 && n.h.phase === 'done' && n.strokes && n.strokes[0] && n.strokes[0].length >= 18) {
      terminer(inst, n); inst.setState({ sbFinale: Date.now() });
    }
  };
  F.MOTIFS = { fermee: 'La page a été fermée pendant la partie.', veille: 'Votre téléphone s’est mis en veille pendant la partie.', reseau: 'Le réseau a été perdu pendant la partie.', absent: 'Vous n’étiez plus à la table.', bouton: 'Vous avez abandonné cette carte.' };
  F.sansTxt = function (c) { return c.motif === 'fermee' ? SB.SANS_QUITTER[c.sj] : (F.MOTIFS[c.motif] || '').replace(/\.$/, '') + (c.sj === 2 ? ', pendant votre tapis' : ', et vous n’aviez plus de jetons : sans « Quitter », votre score n’est pas enregistré'); };
  F.RENDUE = 'Partie interrompue : cette carte ne compte pas, elle vous est rendue.';
  // ce qu'il reste à faire après une carte
  F.resteTxt = function (n) {
    var e = F.etat(); if (e.phase !== 'tour' || e.n !== n) { return 'Le tour ' + n + ' est terminé.'; } var U = F.utilisees(F.reg.cartes(), n).length;
    return U >= F.ESSAIS ? 'Vos deux possibilités du tour ' + n + ' sont utilisées.' : (U ? 'Vous pouvez encore jouer une carte au tour ' + n + ', jusqu’à ce soir 23 h 59 (heure de Paris).' : 'Vous avez toujours vos deux possibilités au tour ' + n + '.');
  };
  // textes de la table pendant une carte de finale
  F.vue = function (inst, v) {
    var c = maCarte(); if (!c) { return v; } F.inst = inst; var k = inst.state || {}; var g = SB.golf(c.golf); var nom = g ? g.nom : '';
    v.modeBadge = X.badge + ' · TOUR ' + c.n; v.sbEtqOn = true; v.sbEtq = X.titre + ' · Tour ' + c.n; v.leagueHref = O.page; v.tourHref = O.page; v.sbChgLbl = X.ma;
    v.sbFinTxt = 'Carte terminée : les jetons disparaissent, rien n’est crédité.'; v.sbReplayLbl = 'Retour à ma finale';
    var retour = function () { W.location.href = O.page; }; v.replay = retour;
    if (v.quitTour && typeof v.quitTourTxt === 'string') { v.quitTourTxt = 'Cette carte sera perdue : elle ne comptera pas et elle utilise une de vos deux possibilités du jour (tour ' + c.n + '). Les jetons disparaissent, rien n’est crédité.'; SB.quitterCarte(v); }
    if (k.mpStop || c.e === 'rendue') { if (typeof v.tableMsg === 'string') { v.tableMsg = F.RENDUE; } if (typeof v.turnTxt === 'string') { v.turnTxt = c.e === 'rendue' ? 'Partie interrompue : carte rendue' : 'Partie interrompue : cette carte ne compte pas'; } }
    else if (c.e === 'ab' && typeof v.tableMsg === 'string' && !k.quit) { v.tableMsg = (c.sj && c.motif !== 'bouton' ? 'Éliminé : ' : 'Abandon : ') + 'cette carte ne compte pas et utilise une de vos deux possibilités. ' + F.resteTxt(c.n); }
    var x = F.tour(c.n); var tard = c.e === 'fini' && c.at > x.fin; var dep = '';
    if (c.e === 'fini') {
      var b = F.meilleure(F.reg.cartes(), c.n); dep = tard ? 'Carte terminée après 23 h 59 (heure de Paris) : elle ne compte pas.' :
        'Carte de finale déposée : net ' + Q.sg(c.net) + (b && b.id === c.id ? ' (votre meilleure carte du tour ' + c.n + ').' : ' : votre autre carte du tour ' + c.n + ' est meilleure, c’est elle qui compte.');
      if (typeof v.finalTxt === 'string' && v.finalTxt.indexOf(dep) < 0) { v.finalTxt = (v.finalTxt ? v.finalTxt + ' ' : '') + dep; }
    }
    if (!k.gate) { return v; }
    if (c.e === 'cours' && !k.quit) {
      v.gateTitle = X.titre + ' · tour ' + c.n; v.gateIntro = nom + '. 18 trous. ' + F.GARDER_COURT; v.startLabel = 'Jouer avec 10 000 jetons offerts';
      if (typeof v.turnTxt === 'string' && /^(Partie|Carte) en attente/.test(v.turnTxt)) { v.turnTxt = 'Carte en attente : touchez « ' + v.startLabel + ' »'; } return v;
    }
    v.startGame = retour; v.startLabel = 'Retour à ma finale'; v.startCls = '';
    if (c.e === 'fini') { v.gateTitle = tard ? 'Carte trop tardive' : 'Carte déposée · tour ' + c.n; v.gateIntro = 'Net ' + Q.sg(c.net) + ' (brut ' + Q.sg(c.brut) + ', bonus de jetons ' + Q.sg(c.bonus) + '). ' + dep + ' ' + F.resteTxt(c.n); }
    else { v.gateTitle = c.sj && c.motif !== 'bouton' ? 'Carte non enregistrée' : 'Carte abandonnée'; v.gateIntro = (c.sj && c.motif !== 'bouton' ? F.sansTxt(c) + '.' : F.MOTIFS[c.motif] || '') + ' Cette carte ne compte pas et utilise une de vos deux possibilités. ' + F.resteTxt(c.n); }
    if (typeof v.turnTxt === 'string') { v.turnTxt = 'Carte terminée : touchez « Retour à ma finale »'; }
    return v;
  };

  // ---------- 6. affichage commun ----------
  var joueursTxt = function (n) { return n + ' joueur' + (n > 1 ? 's' : ''); };
  F.TOUS = 'tous ceux qui ont une carte à chaque tour';
  F.cutTxt = function (C) {
    if (!F.CUT) { return ''; }
    if (C.cutDef) { return C.cut === null ? 'Cut : moins de ' + C.N + ' joueurs en course, ' + F.TOUS + ' sont gardés' : 'Cut : ' + Q.sg(C.cut) + ' · ' + joueursTxt(C.gardes) + ' gardés'; }
    return C.cut === null ? 'Ligne du cut provisoire : pas encore fixée (' + joueursTxt(C.nBase) + ' sur ' + C.N + ' ' + (C.nBase > 1 ? 'ont' : 'a') + ' joué)' : 'Ligne du cut provisoire : ' + Q.sg(C.cut) + ' · ' + joueursTxt(C.nLigne) + ' dans le cut';
  };
  F.topTxt = function (C) {
    var T = 'Top ' + F.TOP; if (!C.cutDef) { return ''; }
    if (C.topDef) { return C.top === null ? T + ' : moins de ' + F.TOP + ' joueurs en course, ' + F.TOUS + ' sont qualifiés' : T + ' : ' + Q.sg(C.top) + ' · ' + C.nLigne + ' qualifiés'; }
    return C.top === null ? 'Ligne du ' + T + ' provisoire : pas encore fixée (' + joueursTxt(C.cours.length) + ' ' + (C.cours.length > 1 ? 'ont' : 'a') + ' joué le tour ' + C.etat.n + ')' : 'Ligne du ' + T + ' provisoire : ' + Q.sg(C.top) + ' · ' + joueursTxt(C.nLigne);
  };
  // les lignes utiles, l'une après l'autre : cut (finales régionales), Top
  F.lignesTxt = function (C) { return [F.cutTxt(C), F.topTxt(C)].filter(Boolean).map(function (t) { return t + '.'; }).join(' '); };
  // la ligne à côté de ma position : celle du classement qui donne mon rang et mon total. Tour du jour pas encore joué : fin du tour
  // précédent (jamais la ligne provisoire du tour du jour) ; cut manqué : le cut, sans la ligne du Top des tours suivants
  F.maLigneTxt = function (M) {
    var v = F.verif() && !F.cutTxtVerif() && !(M.r && M.r.hors) && !M.C.topDef ? ' ' + F.verifTxt() : ''; // S18 (A2)
    if (M.avantC) { return 'Après le tour ' + M.avantC.etat.n + '. ' + F.lignesTxt(M.avantC) + v; }
    return (M.r && M.r.hors ? F.cutTxt(M.C) + '.' : F.lignesTxt(M.C)) + v;
  };
  F.ecartTxt = function (r, C) {
    if (!r || r.st === 'a' || r.aJouer) { return '—'; } var nom = C.cutDef && !r.hors ? 'Top ' + F.TOP : 'cut';
    if (r.ecart == null) { return (nom === 'cut' ? 'Cut' : nom) + ' pas encore fixé'; }
    return r.ecart < 0 ? Q.coups(-r.ecart) + ' d’avance' : (r.ecart === 0 ? 'Sur la ligne du ' + nom : Q.coups(r.ecart) + ' de retard');
  };
  F.pastille = function (r) { return r && r.st && r.st !== 'n' ? '<span class="pas ' + r.st + '" role="img" aria-label="' + SB.esc(r.statut) + '" title="' + SB.esc(r.statut) + '"></span>' : ''; };
  F.legende = function (C) {
    var p = function (st, t) { return '<span class="lg"><span class="pas ' + st + '" aria-hidden="true"></span>' + t + '</span>'; }; var T = 'Top ' + F.TOP;
    return '<p class="legende" aria-label="Légende des pastilles">' + (C.topDef ? p('q', 'Qualifié') + p('h', 'Non qualifié ou hors du cut') : C.ligne === null ? p('c', 'Classé') + (C.hors.length ? p('h', 'Hors du cut') : '') : (C.cutDef ? p('q', 'Dans le ' + T) + p('l', 'Sur la ligne du ' + T) + p('h', 'Hors du ' + T + ' ou du cut') : p('q', 'Dans le cut') + p('l', 'Sur la ligne du cut') + p('h', 'Hors du cut'))) + p('a', 'Abandon') + '</p>';
  };
  F.minutes = function (s) { return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0'); };
  // état d'une carte du joueur, en mots simples
  F.carteTxt = function (c, compte) {
    if (c.e === 'cours') { return 'carte en cours'; } if (c.e === 'ab') { return (c.sj && c.motif !== 'bouton' ? F.sansTxt(c) : 'carte abandonnée') + ' · ne compte pas'; } if (c.e === 'rendue') { return 'partie interrompue · carte rendue'; }
    if (!fiables([c], (SB.compte && SB.compte() || {}).region).length) { return 'reçue après 0 h 15 · ne compte pas'; }
    var x = F.tour(c.n); if (c.at > x.fin || c.at < x.debut) { return 'terminée après 23 h 59 · ne compte pas'; }
    return 'brut ' + Q.sg(c.brut) + ' · bonus de jetons ' + Q.sg(c.bonus) + (compte == null ? '' : ' · ' + (compte ? 'compte' : 'ne compte pas'));
  };
  F.carteLi = function (c, compte) {
    var ko = c.e !== 'fini' || compte === false; var bon = c.e === 'fini' && c.at <= F.tour(c.n).fin;
    return '<li' + (ko ? ' class="ko"' : '') + '><span class="g">Tour ' + c.n + (c.k && c.e !== 'rendue' ? ' · carte ' + c.k : '') + '</span><small>' + SB.esc(F.carteTxt(c, compte)) + (c.at ? ' · ' + SB.esc(fmt(c.at, { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')) + ' (heure de Paris)' : '') + (SB.TEST && c.te ? ' · carte TEST' : '') + '</small><span class="nt">' + (bon ? Q.sg(c.net) + '<small>net</small>' : '—') + '</span></li>';
  };

  // tour en cours, pour un joueur qui ne joue pas (plus) : jamais « jusqu'à ce soir », qui laisserait croire qu'il peut encore jouer
  F.suivre = O.suivre || function (region, cb) { SB.L.suivreFinale(region, cb); };
  F.suivreTxt = function (r) {
    var e = F.etat(); var v = F.verif(); var fini = e.phase === 'apres' ? X.finie + (v ? '. ' + F.verifTxt() : ' : les résultats sont définitifs.') : ''; if (v && r && (r.hors || r.ab === v)) { return F.cutTxtVerif() || fini || F.verifTxt(); }
    if (!r) { return F.cutTxtVerif() || fini || X.encours /* S20 : de 0 h à 0 h 15, même phrase que pour les finalistes */ + ' : tour ' + e.n + ' sur ' + F.NB + '.'; }
    return (r.hors ? 'Vous n’avez pas passé le cut. ' : (r.ab ? 'Vous n’avez pas terminé de carte au tour ' + r.ab + '. ' : '')) + (fini || 'Vous pouvez suivre la suite de la finale dans le classement.');
  };
  // S12 : joueur ajouté à la finale nationale par le bouton TEST (ses blocs « finale régionale » et « qualifications » ne le disent pas éliminé)
  F.AJOUTE = 'Ajouté à la finale nationale par le bouton TEST.';
  F.ajouteTest = function () { return SB.TEST && !O.slug && !!(SB.N && SB.N.pret() && SB.N.reg.lire().te); };
  // joueur qui n'est pas finaliste : { cl, titre, txt, bouton } ; « suivre en direct » seulement tant que la finale n'est pas terminée
  F.nonQualifie = function () {
    var fini = F.pret() && F.etat().phase === 'apres';
    if (F.ajouteTest()) { return { cl: 'q', titre: F.AJOUTE, txt: '', bouton: 'Voir le classement' }; }
    return fini ? { cl: 'h', titre: 'Vous n’étiez pas qualifié pour cette finale.', txt: 'Les résultats sont dans le classement.', bouton: 'Voir le classement' } : { cl: 'h', titre: 'Vous n’êtes pas qualifié pour cette finale.', txt: X.pasQualifie, bouton: X.suivre };
  };
  F.resultatTxt = function (r) {
    if (r && r.st !== 'q' && F.ajouteTest()) { return F.AJOUTE; }
    var g = SB.golf(SB.nationale); return r && r.st === 'q' ? 'Qualifié pour la finale nationale au ' + (g ? g.nom : 'Golf de Belle Dune') + ', ' + (SB.N ? SB.N.DATES_TXT : 'en ' + (K.finaleNationale || 'octobre 2027')) + '.' : 'Votre parcours s’arrête ici : merci d’avoir joué !';
  };
  // S18 (A2) : pas de résultat annoncé avant la fin de la vérification (la phrase « en cours de vérification » est déjà écrite au-dessus)
  F.attendRes = function (r) { var v = F.verif(); return !!v && !(r && r.ab && r.ab < v); };
  F.resultatHTML = function (r) { return F.attendRes(r) ? '' : '<p class="resultat ' + (r.st === 'q' || F.ajouteTest() ? 'q' : 'h') + '">' + SB.esc(F.resultatTxt(r)) + '</p>'; };
  // ma situation : 4 cases (région, rang, total, écart), partagées par la page « Finale régionale » et « Mon parcours »
  F.statsHTML = function (M) {
    var r = M.r; var C = M.C; var av = M.avant; var x = r.aJouer && av ? av : r; var ap = r.hors ? ' après le tour ' + F.CUT_APRES : (r.aJouer && av ? ' après le tour ' + (C.etat.n - 1) : ''); var joue = x.st !== 'a' && (x === av || !r.aJouer || r.b.some(Boolean));
    var nom = C.cutDef && !r.hors ? 'Top ' + F.TOP : 'cut'; var c = function (a, b) { return '<div class="stat"><small>' + a + '</small><b>' + SB.esc(b) + '</b></div>'; };
    return '<div class="stats">' + c('Mon rang' + ap, joue && x.posTxt ? x.posTxt + ' / ' + C.champ : '—') + c('Mon total' + ap, joue ? Q.sg(x.total) : '—') + (function (x) { var m = /^(.*) (d’avance|de retard)$/.exec(x); return m ? c((m[2] === 'de retard' ? 'Retard' : 'Avance') + ' sur le ' + nom, m[1]) : (x === '—' ? '' : c('Écart avec le ' + nom, x)); })(r.aJouer ? '—' : F.ecartTxt(r, C)) + '</div>';
  };
  // toutes mes cartes de finale, tour par tour
  F.mesCartesHTML = function (n0) {
    var M = F.moi(); var fin = F.dernierTour(M && M.r); var L = F.reg.cartes().filter(function (c) { return c.n <= fin; }); var bonnes = fiables(L, M && M.region); var h = '';
    F.TOURS.forEach(function (t) {
      if (n0 && t.n !== n0) { return; } var T = L.filter(function (c) { return c.n === t.n; }).sort(function (a, b) { return a.r0 - b.r0; }); var m = F.meilleure(T.filter(function (c) { return bonnes.indexOf(c) >= 0; }), t.n);
      h += T.map(function (c) { return F.carteLi(c, c.e === 'fini' ? !!(m && m.id === c.id) : null); }).join('');
    });
    return h ? '<ul class="cartes">' + h + '</ul>' : '';
  };
  // cadre TEST des finales : se qualifier, compléter ses tours, recommencer ; durée réelle des cartes, vrais joueurs par table.
  // N'existe pas dans la version réelle (réglage SB.TEST).
  F.qualifierTest = function () { if (!SB.TEST) { return Promise.resolve(false); } var r = F.reg.lire(); r.te = true; F.reg.ecrire(r); if (!F.pret()) { Q.regler(O.pfx + '1'); } return F.sync(true); };
  F.completerTest = function () {
    if (!SB.TEST) { return Promise.resolve(0); }
    var c = SB.compte(); var e = F.etat(); var fait = 0; if (!c) { return Promise.resolve(0); }
    var autres = F.joueurs(c.region).filter(function (j) { return !j.me; });
    for (var n = 1; n <= e.clos; n++) {
      var r = F.reg.lire(); var mes = F.reg.cartes(); if (F.meilleure(mes, n)) { continue; } var U = F.utilisees(mes, n); if (U.length >= F.ESSAIS) { break; }
      // assez bon pour rester dans le cut, puis près du Top 5
      var L = F.classer(autres, F.tour(n).fin).cours; var but = L.length ? L[Math.min(L.length - 1, n <= F.CUT_APRES ? 9 : 3)].total : 0; var s = 0; for (var i = 1; i < n; i++) { var b = F.meilleure(mes, i); s += b ? b.net : 0; }
      var net = Math.max(-14, Math.min(20, but - s)); var x = F.tour(n); var at = F.paris(x.jour, 19, 0);
      r.cartes.push({ id: 'te' + r.serie + '-' + n + '-' + Date.now().toString(36), s: r.serie, n: n, k: U.length + 1, tb: 'TEST' + n, golf: F.golf(c.region).id, d: at - 20 * 60000, r0: at - 20 * 60000, e: 'fini', at: at, brut: net - 2, bonus: 2, net: net, nP: 6, vj: 1, du: 0, te: true });
      F.reg.ecrire(r); fait++;
    }
    return F.sync(true).then(function () { return fait; });
  };
  F.recommencerTest = function () { if (!SB.TEST) { return Promise.resolve(false); } var r = F.reg.lire(); F.reg.ecrire({ serie: r.serie + 1, te: r.te, cartes: [] }); F.arreter(); return F.sync(true); };
  F.cadreTest = function (el) {
    if (!el || !SB.TEST) { return; } var c = SB.compte(); var M = F.moi(); var e = F.etat(); if (!c || !M) { return; }
    el.innerHTML = '<section class="sb-test" aria-label="' + X.titre + ' : boutons de test (testeurs uniquement)"><div class="sb-test-h"><span class="tag off">TEST</span><b>' + X.ma + '</b></div>' +
      '<div class="sb-test-b">' + (M.finaliste ? '' : '<button type="button" class="chip" data-ft="q">' + X.meQualifier + '</button>') +
      (M.finaliste && e.clos ? (F.completerHTML || '<button type="button" class="chip" data-ft="c">Compléter mes tours précédents</button>') : '') + (M.finaliste ? '<button type="button" class="chip" data-ft="r">' + X.recommencer + '</button>' : '') + '</div>' +
      '<p class="note">« Me qualifier » vous ajoute aux finalistes, sans remplacer personne. « Compléter » pose une carte TEST aux tours déjà terminés que vous n’avez pas joués. Ces boutons n’existeront pas dans la version réelle.</p>' +
      '<button type="button" class="plus" id="sbFp" aria-expanded="false">Durée réelle des cartes' + (SB.MULTI ? ' et vrais joueurs par table' : '') + '</button><div id="sbFx" class="cache"><div class="jr" id="sbFd"></div>' + (SB.MULTI ? '<div class="jr" id="sbFt"><h3>Vrais joueurs par table de finale</h3><p class="note" style="margin:0">Chargement…</p></div>' : '') + '</div></section>';
    el.querySelector('#sbFp').onclick = function () { var x = el.querySelector('#sbFx'); x.classList.toggle('cache'); this.setAttribute('aria-expanded', String(!x.classList.contains('cache'))); };
    var durees = function () {
      var b = el.querySelector('#sbFd'); if (!b) { return; } var L = [];
      F.joueurs(c.region).filter(function (j) { return j.me || j.reel; }).forEach(function (j) { (j.cartes || []).forEach(function (k) { if (k.e === 'fini' && !k.te && k.du) { L.push({ p: j.pseudo, n: k.n, du: k.du, vj: k.vj || 1, d: k.d }); } }); });
      L.sort(function (a, z) { return z.d - a.d; }); var moy = L.length ? Math.round(L.reduce(function (s, x) { return s + x.du; }, 0) / L.length) : 0;
      b.innerHTML = '<h3>Durée réelle des cartes de finale · ' + L.length + '</h3>' + (L.length ? '<p class="note" style="margin:0 0 6px">Moyenne : <b>' + F.minutes(moy) + '</b>.</p><ul>' + L.slice(0, 20).map(function (x) { return '<li>' + SB.esc(x.p) + ' · tour ' + x.n + ' : <b>' + F.minutes(x.du) + '</b> · ' + x.vj + ' vrai' + (x.vj > 1 ? 's' : '') + ' joueur' + (x.vj > 1 ? 's' : '') + '</li>'; }).join('') + '</ul>' : '<p class="note" style="margin:0">Aucune carte terminée pour l’instant.</p>');
    };
    durees(); el.maj = durees;
    if (SB.MULTI && SB.L) {
      SB.L.suivreTablesFinale(function (v) {
        var b = el.querySelector('#sbFt'); if (!b) { return; } var T = Object.keys(v || {}).map(function (k) { return v[k]; }).filter(Boolean); var Tt = SB.L.moyenne(T); var P = SB.L.moyenne(T.filter(function (x) { return x.r === F.slug(c.region); }));
        var f = function (x) { return x.tables ? '<b>' + String(Math.round(x.moyenne * 10) / 10).replace('.', ',') + '</b> en moyenne sur ' + x.tables + ' table' + (x.tables > 1 ? 's' : '') : 'aucune table'; };
        b.innerHTML = '<h3>Vrais joueurs par table de finale</h3>' + (v === null ? '<p class="note" style="margin:0">Connexion impossible : liste indisponible.</p>' : (O.slug ? '<ul><li>' + f(Tt) + '</li></ul>' : '<ul><li>Ma région : ' + f(P) + '</li><li>Toutes les régions : ' + f(Tt) + '</li></ul>'));
      }, F);
    }
    el.onclick = function (ev) {
      var b = ev.target.closest('[data-ft]'); if (!b || b.disabled) { return; } b.disabled = true; var k = b.getAttribute('data-ft');
      var fin = function () { W.location.reload(); }; setTimeout(fin, 4000); (k === 'q' ? F.qualifierTest() : (k === 'r' ? F.recommencerTest() : F.completerTest(k))).then(fin, fin);
    };
  };

  // table de finale : la carte est ouverte avant l'affichage de la table
  F.demarrer = function () { if (/^(TableMobile|TableMobilePaysage|Prototype)$/.test(SB.PAGE || '')) { try { F.ouvrir(); } catch (e) { if (W.console) { console.error('Somabay finale', e); } } } };
  return F;
  };

  // ---------- les 13 finales régionales ----------
  SB.F = creer({
    cle: 'sb.finale', pfx: 'f', page: 'Finale.html', tours: K.finaleTours || ['2027-09-16', '2027-09-17', '2027-09-18', '2027-09-19'], top: K.finaleTop || 5, cut: true, ouvertures: K.finaleOuvertures, graine: 'somabay-finale-2027|',
    pret: function () { return Q.etat() === 'clos' && !Q.verif(); }, // S18 (A2) : finalistes connus à 0 h 15, une fois les cartes vérifiées
    tx: {
      nom: 'finales régionales', commencee: 'commencées', terminee: 'terminées', titre: 'Finale régionale', ma: 'Ma finale régionale', badge: 'FINALE', court: 'Finale régionale', veille: 'Veille de la finale régionale', apres: 'Après la finale régionale',
      lieu: 'Les finales régionales ont lieu ', finie: 'Les finales régionales sont terminées', encours: 'Finales régionales en cours', deRegion: ' de votre région', recherche: 'Recherche de finalistes de votre région…',
      meQualifier: 'Me qualifier pour la finale de ma région', recommencer: 'Recommencer ma finale', pasPret: 'Les qualifications ne sont pas encore terminées.', pasPretLien: 'Qualifications.html">Qualifications', suivre: 'Suivre les finales', lienClassement: 'Classement.html?f=1',
      quand: function () { return 'Les finalistes seront connus à la fin des qualifications, le ' + Q.FIN_TXT + '.'; },
      ou: function (region, golf) { return 'Finale de la région <b>' + SB.esc(region) + '</b> · ' + SB.esc(golf) + ', le même parcours aux 4 tours.'; },
      pasQualifie: 'Vous pouvez la suivre en direct, comme toutes les autres régions, sur le classement. Le Practice reste ouvert.',
      depart: function (C) { return C.champ + ' finalistes au départ ; après le tour 2, les ' + C.N + ' premiers et ex æquo continuent.'; }
    }
  });
  SB.F.demarrer();
})();
