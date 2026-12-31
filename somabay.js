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
  // S15, point 9 : LE réglage des éléments de test. Désactivé par défaut (version réelle) ; seule la construction du site de test
  // l'active (build_somabay.py … test). Il commande : bandeau TEST et date simulée, « Outils de test », « Me qualifier », cartes TEST,
  // code et cartes de démonstration, « Fiche de démonstration », joueurs simulés des classements. La même règle existe côté
  // serveur pour la version réelle : outils/somabay/firebase (règles « production »).
  SB.TEST = W.SB_TEST === true;
  SB.INSCRIPTION = SB.TEST; // version réelle : inscriptions fermées tant que l'envoi des SMS n'existe pas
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
  SB.CARTES = !SB.TEST ? {} : {
    '10010001': { golf: 'sb-ugolf-mionnay', fin: '2027-12-31' },
    '10010002': { golf: 'sb-golf-bourbon-la-reunion', fin: '2027-12-31' },
    '10010003': { golf: 'sb-golf-de-saint-cast-cote-demeraude', fin: '2027-06-30' },
    '10010004': { golf: 'sb-golf-de-belle-dune', fin: '2026-10-31' }
  };
  SB.CODE_TEST = SB.TEST ? '123456' : '';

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
  SB.courses = function () { // distances en mètres
    var out = {};
    G.golfs.forEach(function (g) {
      var f = SB.fiche(g.id); var d = f || DEMO; var m = d.m || (d.yards ? d.yards.map(function (y) { return Math.round(y * 0.9144); }) : DEMO.m);
      var role = g.id === G.nationale ? 'Parcours de la finale nationale. ' : (SB.estFinale(g.id) ? 'Parcours de la finale régionale ' + g.region + '. ' : '');
      out[g.id] = { id: g.id, name: g.nom, short: g.nom.replace(/^(Golf (Club )?(de |du |des |d’|d')?)/, '').trim() || g.nom, place: g.ville + ' (' + g.cp + ') · ' + g.region, country: 'France',
        tee: f ? (f.tee || 'fiche du parcours') : (SB.TEST ? 'fiche de démonstration' : ''), plays: 0, status: 'ok', pars: d.pars.slice(), m: m.slice(), idx: (d.idx || DEMO.idx).slice(), names: Array(18).fill(''),
        demoDist: !f, sb: true, unit: 'm', tip: (role + (!SB.TEST ? '' : (f ? 'Fiche réelle du parcours.' : 'Fiche de démonstration (par 72) en attendant la vraie fiche du parcours.'))).trim() };
    });
    return out;
  };
  W.SB_COURSES = SB.courses();
  // distances affichées, toujours en mètres : la vraie fiche, ou la fiche de démonstration sur le site de test. Jamais de distance inventée dans la version réelle
  SB.distances = function (id) { var c = W.SB_COURSES[id]; return !!(c && (!c.demoDist || SB.TEST)); };
  SB.metres = function (id, n) { return SB.distances(id) ? n + ' m' : ''; };

  // ---------- heure de Paris ----------
  SB.heureParis = function (d) { try { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(d || new Date()).replace(':', ' h ') + ' (heure de Paris)'; } catch (e) { return ''; } };
  // place en fin de partie : « 1er », « 2e », et « T2 » en cas d'égalité
  SB.placeTxt = function (p) { p = String(p); return /^\d+$/.test(p) ? p + (p === '1' ? 'er' : 'e') : p; };
  SB.dateParis = function (d) { try { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric' }).format(d || new Date()).replace(/^1 /, '1er '); } catch (e) { return ''; } };
  SB.dateCourte = function (iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };

  // ---------- compte du joueur ----------
  var CK = 'sb.compte', NK = 'sb.numeros';
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage */ } };
  SB.compte = function () { var c = get(CK); if (!(c && c.h && c.region)) { return null; } try { var p = localStorage.getItem('greencut.pseudo'); if (p) { c.pseudo = p; } } catch (e) { /* stockage */ } return c; };
  SB.enregistrer = function (c) { put(CK, c); try { localStorage.setItem('greencut.pseudo', c.pseudo); } catch (e) { /* stockage */ } return c; };
  SB.deconnecter = function () { try { localStorage.removeItem(CK); } catch (e) { /* stockage */ } };
  // parcours montré à la table quand aucun n'est choisi : celui de la finale de ma région (jamais un parcours de Greencut)
  SB.parcoursDefaut = function () { var c = SB.compte(); return (c && SB.finales[c.region]) || SB.nationale || (SB.golfs[0] || {}).id; };
  // marques de balles proposées. Une marque enregistrée qui n'y est plus n'est pas remplacée : le joueur en choisit une autre
  SB.MARQUES = ['Titleist', 'Callaway', 'TaylorMade', 'Srixon', 'Bridgestone'];
  SB.marque = function (m) { return SB.MARQUES.indexOf(m) >= 0 ? m.toUpperCase() : '—'; };
  SB.marqueARefaire = function () { var p = get('greencut.profil'); return !!(p && p.club && SB.MARQUES.indexOf(p.club) < 0); };
  SB.MARQUE_TXT = 'Votre marque de balle n’est plus proposée : choisissez-en une autre.';
  // le modèle suit la marque : un seul modèle proposé par marque. Un ancien profil mal assorti est gardé, avec un message pour choisir de nouveau
  SB.MODELES = { Titleist: ['Pro V1'], Callaway: ['Chrome Tour'], TaylorMade: ['TP5'], Srixon: ['Z-Star'], Bridgestone: ['Tour B'] };
  SB.modeles = function (m) { return SB.MODELES[m] || []; };
  SB.malAssorti = function (m, b) { return SB.MARQUES.indexOf(m) >= 0 && !!b && SB.modeles(m).indexOf(b) < 0; };
  SB.modeleARefaire = function () { var p = get('greencut.profil'); return !!(p && SB.malAssorti(p.club, p.ball)); };
  SB.MODELE_TXT = 'Votre modèle de balle ne va pas avec votre marque : choisissez de nouveau.';
  // golf montré dans le Leaderboard : mon golf de rattachement (carte LeClub Golf) ou, sans carte, ma région ; même règle pour les vrais joueurs
  SB.monGolf = function () { var c = SB.compte() || {}; var g = c.golf ? SB.golf(c.golf) : null; return g ? g.nom : (c.region || 'Ma région'); };
  // golf des joueurs simulés : qualification et finale régionale, des golfs de la région de la table ; finale nationale, des golfs de régions
  // différentes ; Practice, des golfs du réseau. Il dépend seulement du code de la table et du pseudo : le même sur tous les appareils, toute la partie
  var CLUBS_SIM = ['sb-ugolf-rosny-sous-bois', 'sb-le-golf-national', 'sb-ugolf-mionnay', 'sb-golf-pga-france-du-vaudreuil', 'sb-golf-bluegreen-saint-quentin-en-yvelines', 'sb-le-golf-national', 'sb-ugolf-rosny-sous-bois'];
  var NOMS_SIM = ['Fairway_Fox', 'BirdieBandit', 'Dune_Queen', 'Sunset_Sam', 'Caddy_Kid', 'Links_Lou', 'Mulligan_Max']; // mêmes pseudos que le moteur (engine.js, multiplayer.js)
  var graine = function (t) { var h = 2166136261; t = String(t); for (var i = 0; i < t.length; i++) { h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0; } return h; };
  var melange = function (L, cle) { return L.map(function (x, i) { return [graine(cle + '|' + (x.id || x) + '|' + i), i, x]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; }); };
  // genre : 'region' (region donnée), 'national' ou 'practice' ; cle : la même sur tous les appareils de la table
  SB.golfSimule = function (nom, i, T) {
    var n = NOMS_SIM.indexOf(nom); if (n < 0) { n = nom ? graine(nom) % 7 : (i - 1) % 7; } var g = null; T = T || {};
    if (T.genre === 'region') { var G = melange(SB.Q.golfsRegion(T.region), T.cle); g = G[n % (G.length || 1)]; }
    else if (T.genre === 'national') { var R = melange(SB.regions, T.cle); g = melange(SB.Q.golfsRegion(R[n % R.length]), T.cle)[0]; }
    return g || SB.golf(CLUBS_SIM[n]);
  };
  // la table ouverte sur cet appareil : finale nationale, finale régionale, qualification ou Practice
  SB.genreTable = function (inst) {
    var X = [[SB.N, 'national'], [SB.F, 'region']]; var code = (/[?&]mp=([A-Z0-9]{5})/.exec(location.search || '') || [])[1] || '';
    for (var i = 0; i < 2; i++) { var F = X[i][0]; if (F && F.table) { var c = F.reg.cartes().filter(function (k) { return k.id === F.table; })[0]; var g = c && SB.golf(c.golf); if (g) { return { genre: X[i][1], region: g.region, cle: c.tb || c.id }; } } }
    var m = SB.Q && SB.Q.enCours && SB.Q.enCours(inst && inst.state, inst); var q = m && SB.golf(m.golf); if (q) { return { genre: 'region', region: q.region, cle: m.code || m.debut }; }
    return { genre: 'practice', cle: code };
  };
  var E94 = function (x) { var E = W.GreencutEngine; return E && E.texteCourt ? E.texteCourt(x) : String(x).slice(0, 40); };
  SB.golfAdverse = function (i, nom, vrai, inst) {
    // un autre appareil de la table ne sait pas toujours qui est un vrai joueur : tout pseudo qui n'est pas celui d'un joueur simulé est un vrai joueur (jamais de golf inventé)
    vrai = vrai || (!!nom && NOMS_SIM.indexOf(nom) < 0) || !!(inst && inst._mpReal && inst._mpReal.some(function (r) { return r.name === nom; }));
    if (!vrai) { var s = SB.golfSimule(nom, i, SB.genreTable(inst)); return s ? s.nom : '–'; }
    var recu = inst && inst._mpProf && inst._mpProf[i]; if (recu && recu.golf) { return E94(recu.golf); } // S22 : golf envoyé avec sa place
    var t = null; if (SB.L && SB.L.reels) { SB.regions.some(function (r) { t = SB.L.reels(r).filter(function (j) { return j.pseudo === nom; })[0]; return !!t; }); }
    if (!t) { return '–'; } var g = t.golf ? SB.golf(t.golf) : null; return g ? g.nom : (t.region || '–');
  };
  // S10 : bouton TEST « Nouvelle inscription » (accueil). L'appareil repart de zéro : compte et cartes de qualification retirés
  // de l'appareil (les cartes de finale sont déjà rangées par compte), nouvel identifiant en ligne. Rien n'est effacé dans la base.
  SB.reinscrire = function () {
    if (!SB.TEST) { return; }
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
  if (LIBRES.indexOf(file) < 0 && !SB.compte() && !(SB.TEST && /[?&]sbtest=libre/.test(location.search))) { location.replace('OuvertureMobile.html'); }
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
    [/ et vos [\d\u00a0\u202f ]+ pts de jetons sont recrédités\. Ce n’est pas un abandon\./g, '. Ce n’est pas un abandon.'],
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
    // S15 : « Leaderboard » = les scores des joueurs de la table ; « Classement » = la compétition (qualifications et finales)
    [/Leaderboard projeté/g, 'Leaderboard'],
    [/votre carte de score et le classement/g, 'votre carte de score et le Leaderboard'], [/votre carte de score et votre classement/g, 'votre carte de score et votre place au Leaderboard'], [/\(carte de score et classement\)/g, '(carte de score et Leaderboard)'],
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
  // S15 : apostrophes courbes (’) dans tous les textes affichés ; les données enregistrées (« Provence-Alpes-Côte d'Azur ») ne changent pas
  var APO = /([A-Za-zÀ-ÿ])'(?=[A-Za-zÀ-ÿ0-9«])/g;
  SB.apos = function (t) { return typeof t === 'string' && t.indexOf('\'') >= 0 ? t.replace(APO, '$1’') : t; };
  SB.uni = function (t) { return typeof t === 'string' ? t.replace(UNI, function (m) { return m.replace(/ /g, '\u00a0'); }) : t; };
  // pages de texte : ces mots sont mis dans <span class="sb-uni"> (le texte lui-même ne change pas), y compris dans ce qui s'affiche ensuite
  var uniNoeud = function (n) {
    var p = n.parentElement; if (!p || p.closest('script,style,textarea')) { return; } var ap = SB.apos(n.data); if (ap !== n.data) { n.data = ap; }
    if (p.closest('option,title,.sb-uni')) { return; }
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
    if (typeof v === 'string') { return SB.uni(SB.apos(SB.reecrire(v))); }
    if (!v || typeof v !== 'object' || d > 5 || v.nodeType) { return v; }
    if (Array.isArray(v)) { return v.map(function (x) { return SB.nettoie(x, d + 1); }); }
    if (Object.getPrototypeOf(v) !== Object.prototype) { return v; }
    var o = {}; Object.keys(v).forEach(function (k) { o[k] = typeof v[k] === 'function' || k === 'pseudo' ? v[k] : SB.nettoie(v[k], d + 1); }); return o;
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
  // partie en cours : ni avant le départ, ni terminée, ni quittée, ni interrompue
  var enPartie = function (k) { return !!(k.h && !k.gate && !k.quit && !k.mpStop && !(k.h.hole >= 18 && k.h.phase === 'done')); };
  function patchView(v) {
    if (!v || typeof v !== 'object') { return v; }
    if (SB.horsPartie) { var hp = !!(this && this.state && this.state.screen === 'profil'); if (hp) { v.navDisp = 'none'; } setTimeout(function () { SB.siteProfil(hp); }, 0); }
    var c = SB.compte() || {}; var g = c.golf ? SB.golf(c.golf) : null; var k = this && this.state ? this.state : {};
    // les textes passent ensuite par SB.nettoie (dictionnaire), après les remplacements ci-dessous
    v.modeBadge = 'PRACTICE'; v.sbEtqOn = false; v.sbEtq = ''; v.modeCls = 'classicmode'; v.tourOn = false; v.leagueOn = false; v.lowFunds = false; if ('leagueTitle' in v) { v.leagueTitle = 'Leaderboard'; }
    v.tourHref = SB.lien('accueil'); v.tourBackLbl = 'Mon parcours vers l’Égypte'; v.leagueHref = SB.lien('practice');
    v.classicHref = SB.lien('practice'); v.modeHref = SB.lien('accueil');
    if (k.gate && !k.quit && !(k.h && k.h.hole >= 18 && k.h.phase === 'done' && k.games > 1)) { v.gateTitle = k.fresh ? TXT.gateTitle : v.gateTitle; if (k.fresh) { v.gateIntro = TXT.gateIntro; } }
    if (typeof v.startLabel === 'string') { v.startLabel = TXT.start; }  // jamais « Je confirme : 10 000 pts » ni conversion
    if (typeof v.gateTxt === 'string' && /pts|fees|solde/i.test(v.gateTxt)) { v.gateTxt = ''; }
    if (k.gate && k.fresh && typeof v.startLabel === 'string') { v.startLabel = TXT.start; }
    v.golfName = SB.monGolf(); var cid = this && this.crs ? this.crs().id : ''; var dist = SB.distances(cid);
    v.sbDist = dist && v.dist ? v.dist + ' · ' : ''; v.sbDistL = dist ? 'table-row' : 'none'; v.sbDistG = dist ? 'grid' : 'none';
    if (k.club && SB.MARQUES.indexOf(k.club) < 0) { v.club = 'À CHOISIR'; v.sbMarqueOn = true; } else { v.sbMarqueOn = false; } v.sbMarqueTxt = SB.MARQUE_TXT;
    v.sbModeleOn = v.sbMarqueOn || SB.malAssorti(k.club, k.ball); v.sbModeleTxt = v.sbMarqueOn ? 'Choisissez d’abord votre marque de balle.' : SB.MODELE_TXT;
    v.sbPseudo = c.pseudo || ''; v.sbRegion = c.region || ''; v.sbHasGolf = !!g; v.sbNoGolf = !g; v.sbGolf = g ? g.nom + ' · ' + g.ville : '';
    v.sbRegionNote = 'Région bloquée jusqu’à ' + SB.FIN_COMPETITION + '. ' + (g ? 'Elle vient de votre carte LeClub Golf.' : 'Vous l’avez choisie à l’inscription.');
    v.sbCarte = c.carte ? 'Carte LeClub Golf n° ' + SB.carteTexte(c.carte.num) + (c.carte.expiree ? ' · expirée le ' + SB.dateCourte(c.carte.fin) + ' : vous continuez sans changement (région et golf gardés).' : ' · valable jusqu’au ' + SB.dateCourte(c.carte.fin) + '.') : 'Pas de carte LeClub Golf : le jeu est gratuit et ouvert à tous.';
    v.sbCanExp = !!(c.carte && !c.carte.expiree);
    v.sbExp = function () { var x = SB.compte(); if (x && x.carte) { x.carte.expiree = true; SB.enregistrer(x); } try { this.setState({ sbTick: Date.now() }); } catch (e) { /* rien */ } }.bind(this);
    v.favSentence = typeof v.favSentence === 'string' ? v.favSentence : v.favSentence;
    v.sbReplayLbl = 'Rejouer une partie';
    // S22 : fenêtre « quitter avec des jetons » : textes de Somabay (Practice, puis carte de qualification ou de finale ci-dessous)
    if (v.qtOn) { v.quitTour = !k.mpAbd && !k.mpAtt && !k.mpParti && !k.mpStop; if (v.quitTour) { v.quitLead = ''; v.quitTourTxt = TXT.quit; v.quitBtnLbl = 'Quitter la partie'; } }
    // carte de qualification (qualif.js) : badge, textes de départ, d'abandon et de fin de carte
    if (SB.Q && SB.Q.vue) { v = SB.Q.vue(this, v) || v; }
    // carte de finale régionale (finale.js, S09) ou nationale (nationale.js, S12)
    if (SB.F && SB.F.vue) { v = SB.F.vue(this, v) || v; }
    if (SB.N && SB.N.vue) { v = SB.N.vue(this, v) || v; }
    if (this && this.state) { vueDepart(this, k, v); vueRetour(this, k, v); }
    // S15 : en-tête simple de la table sur ordinateur (le mobile garde le sien)
    var mo = String(v.roundName || ''); v.sbMoment = mo.charAt(0) + mo.slice(1).toLowerCase(); v.sbTrouOn = k.screen === 'table'; v.sbRetour = k.screen !== 'table';
    v.sbCarteCls = k.screen === 'card' ? 'on' : ''; v.sbBoardCls = k.screen === 'board' ? 'on' : ''; v.sbSon = k.soundOn === false ? 'Son coupé' : 'Son'; v.sbSonOn = String(k.soundOn !== false); v.sbTrouX = String(!!k.showHole);
    // téléphone : « Retour à la table » pendant une partie ; sans partie en cours, la barre du bas du site
    var moi = this; var joue = enPartie(k); v.sbRetourM = k.screen !== 'table' && joue;
    if (v.openMenu) { v.openMenu = function () { SB.menuTable(moi, [].filter.call(document.querySelectorAll('.mob [aria-label="Menu"]'), function (x) { return x.getClientRects().length; })[0], true); }; if (!SB.horsPartie) { var bas = k.screen !== 'table' && !joue && !k.sheet; setTimeout(function () { SB.barreTable(bas); }, 0); } }
    v.sbMenu = function (ev) { SB.menuTable(moi, ev && ev.currentTarget && ev.currentTarget.closest ? ev.currentTarget : document.querySelector('.sb-dh .sb-dm')); };
    v.sbAide = function () { if (k.screen !== 'table') { v.goTable(); } if (v.openTuto) { v.openTuto(); } };
    return v;
  }
  // S15 : quitter pendant une carte de compétition. Joueur sans jetons : ce n'est pas un abandon (le score est enregistré), le titre habituel reste
  SB.quitterCarte = function (v) { if (!v.quitTour || !v.qtOn) { return; } v.quitTitle = 'Abandonner cette carte ?'; v.hasLeave = true; v.leaveNote = 'Vous allez quitter la table : cette carte ne pourra pas être reprise.'; v.quitBtnLbl = 'Abandonner cette carte'; };
  // S16 puis S22 (modèle commun de Greencut V94) : joueur sans jetons qui quitte la table, la partie continue sans lui.
  // Son score ne peut plus changer (trous restants : par + 2, bonus fixé) : la carte est enregistrée tout de suite, puis retour à Mon parcours vers l'Égypte.
  var enLigne = function (i) { return !!(i._mpOn || i._mpSend); };
  var enCarte = function (k, inst) { return !!((SB.Q && SB.Q.enCours(k, inst)) || (SB.F && SB.F.table) || (SB.N && SB.N.table)); };
  // bonus de jetons du joueur : fixé à son départ, sinon selon les jetons de la table (un seul calcul, celui du moteur)
  SB.bonusTable = function (inst, n) { try { return inst.bonusDepart(n, 0) || 0; } catch (e) { return 0; } };
  // 0 : il a des jetons ; 1 : plus de jetons ; 2 : son tapis se joue encore
  SB.sansJetons = function (inst) { var k = inst && inst.state; return !k || !k.h || !k.stacks || k.stacks[0] > 0 ? 0 : (inst.mainEnJeu && inst.mainEnJeu(k) ? 2 : 1); };
  SB.SANS_QUITTER = ['', 'Vous n’aviez plus de jetons et la page a été fermée sans toucher « Quitter »', 'La page a été fermée pendant votre tapis'];
  SB.partir = function (inst, to) {
    if (inst._sbParti) { return; } var k = inst.state; to = to || SB.lien('accueil'); inst._sbParti = true;
    [SB.F, SB.N].forEach(function (f) { if (f && f.table) { f.partir(inst, k); } }); if (SB.Q && SB.Q.partir) { SB.Q.partir(inst, k); }
    try { if (inst._mpQuit) { inst._mpQuit(0); } } catch (e) { /* réseau */ }
    inst.setState({ askQuit: false, sheet: '', leaveTo: '', parti: true }); setTimeout(function () { W.location.href = to; }, 500); // le temps d'envoyer la carte
  };
  // fenêtres de départ : mots de Somabay (aucun mot d'argent ; en compétition, seul « Quitter » enregistre le score)
  var FERMER = function (b) { return 'Touchez « ' + b + ' » pour enregistrer votre score. Si vous fermez la page sans le faire, votre carte ne compte pas.'; };
  var vueDepart = function (inst, k, v) {
    var ligne = enLigne(inst); var carte = enCarte(k, inst); var m = SB.Q && SB.Q.enCours(k, inst); var perdue = !!((SB.F && SB.F.table) || (SB.N && SB.N.table) || (m && m.code));
    v.njNote = 'Votre bonus de jetons est fixé maintenant.' + (carte ? '' : ' Cette partie de Practice ne compte pas.'); v.njWarn = carte && perdue ? FERMER(ligne ? 'Quitter' : 'Terminer maintenant') : '';
    if (ligne) { v.njTxt = 'La partie continue sans vous.'; if (!carte) { v.njGoLbl = 'Quitter la partie'; } v.tpLose = carte ? 'vous quittez la table et votre score est gardé.' : 'vous quittez la partie.'; }
    v.quitTitle = v.quitTitle === 'Abandonner cette carte ?' ? v.quitTitle : 'Quitter la partie ?'; v.qtMoney = false; v.qtPot = v.qtPas = v.qtPerd = false; v.qtRows = []; v.qtPasTxt = v.qtPerte = v.qtAvant = v.qtApres = ''; v.foldLbl = 'Me coucher jusqu’à la fin';
    v.foldSub = (carte ? 'Votre carte est déposée' : 'La partie se termine') + ' · par + 2 par trou restant · bonus fixé';
  };
  var fermerSans = function (f) { return 'Éliminé : la page a été fermée' + (f === 2 ? ' pendant votre tapis' : ' sans toucher « Quitter »') + ', votre score n’est pas enregistré et votre carte ne compte pas. Vous regardez la fin de la partie.'; };
  var vueRetour = function (inst, k, v) { // revenu à la table après avoir fermé la page sans jetons : pourquoi la carte ne compte pas
    if (!enCarte(k, inst) || typeof v.tableMsg !== 'string') { return; }
    if (k.mpElim) { v.tableMsg = k.mpParti ? 'Éliminé : vous avez quitté la table, votre score est enregistré. Vous regardez la fin de la partie.' : fermerSans(1); }
    else if (k.mpAtt) { v.tableMsg = 'La page a été fermée pendant votre tapis : votre carte ne compte pas. Vous regardez la partie.'; }
  };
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
    E.maCarte = function () { var q = get('greencut.profil') || {}; return { golf: SB.compte() ? SB.monGolf() : '', ball: SB.MARQUES.indexOf(q.club) >= 0 ? q.club : '' }; };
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
      // S22 : après un abandon, Somabay garde sa fenêtre (aucun solde à montrer) ; départ sans jetons : SB.partir (la carte est déposée)
      P.apresAbandon = function () { return { screen: 'table', gate: true }; };
      var fin = P.partirFin; P.partirFin = function (to) {
        if (enLigne(this)) { SB.partir(this, to); return; } var carte = enCarte(this.state, this); fin.call(this, to);
        if (carte && !to && this.state.finishedEarly) { setTimeout(function () { W.location.href = SB.lien('accueil'); }, 300); }
      };
      // golf et balle des vrais joueurs, reçus avec leur place
      P.marqueRecue = function (b) { var x = SB.marque(b); return x === '—' ? '' : x; };
      // carte de qualification terminée ou abandonnée : déposée dans le registre des cartes (qualif.js)
      var th = P.tourHook;
      P.tourHook = function (p, n) { th.call(this, p, n); if (n) { SB.suivreTour(this, n); } if (SB.Q && SB.Q.crochet) { try { SB.Q.crochet(this, p, n); } catch (e) { if (W.console) { console.error('Somabay qualification', e); } } }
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
    ['qualif', 'Qualifications', 'Jouer ma carte de qualification'],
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
  // ---------- S15 : navigation toujours visible (décision 24) ----------
  var DESSINS = { maison: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', drapeau: 'M6 21V3l11 5-9 4M3 21h8', barres: 'M4 20v-7h4v7M10 20V5h4v15M16 20v-10h4v10', etoile: 'M12 3l2.7 6 6.3.6-4.8 4.2 1.5 6.4L12 16.8 6.3 20.2l1.5-6.4L3 9.6 9.3 9z', jouer: 'M8 5l11 7-11 7z', menu: 'M4 7h16M4 12h16M4 17h16',
    encore: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5', coupe: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8', descend: 'M6 6l6 6 6-6M6 13l6 6 6-6',
    'continue': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 12.2l2.8 2.8L16 9.5' };
  SB.icone = function (k, n) { return '<svg viewBox="0 0 24 24" width="' + (n || 24) + '" height="' + (n || 24) + '" fill="' + (k === 'jouer' ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' + DESSINS[k] + '"/></svg>'; };
  // finale que le joueur joue encore : son tour est ouvert ou entre deux tours, et il n'est ni éliminé ni hors du cut
  var enJeu = function (X) { if (!X || !X.pret()) { return false; } var ph = X.etat().phase; if (ph !== 'tour' && ph !== 'pause') { return false; } var M = X.moi(); return !!(M && M.r && !M.r.hors && M.r.st !== 'a'); };
  // où mène « Jouer » : qualifications ouvertes ; finale que je joue encore ; sinon le Practice
  SB.jouer = function () { try { if (SB.Q && SB.Q.etat() === 'ouvert') { return 'qualif'; } if (enJeu(SB.N)) { return 'nationale'; } if (enJeu(SB.F)) { return 'finale'; } } catch (e) { /* page sans calendrier */ } return 'practice'; };
  // étape montrée dans l'en-tête de l'ordinateur : les qualifications, puis la finale régionale, puis la finale nationale
  SB.etapeNav = function () { try { if (SB.Q && SB.Q.etat() === 'clos') { return SB.N && SB.N.pret() ? 'nationale' : 'finale'; } } catch (e) { /* rien */ } return 'qualif'; };
  var NOMS = { accueil: 'Mon parcours', qualif: 'Qualifications', finale: 'Finale régionale', nationale: 'Finale nationale', classement: 'Classement', practice: 'Practice', favoris: 'Favoris' };
  var PAGES = { Accueil: 'accueil', Practice: 'practice', Qualifications: 'qualif', Finale: 'finale', Nationale: 'nationale', Classement: 'classement', Reglement: 'reglement' };
  var ici = function () { return PAGES[file] || (/[?&]tab=fav/.test(location.search) ? 'favoris' : 'profil'); };
  // S18 : pendant un tour de finale, tant que la page n'a pas reçu toutes les données (ou en panne), « Jouer » ne mène nulle part
  var attendFinale = function () { try { if (!SB.charges || SB.Q.etat() !== 'clos') { return false; } var X = SB.N && SB.N.pret() ? SB.N : SB.F; if (!/tour|pause/.test(X.etat().phase)) { return false; } var k = X === SB.N ? 'nationale' : 'finale'; return !!SB.charges[k] && SB.charge(k) !== 'ok'; } catch (e) { return false; } };
  SB.nav = { maj: function () { var non = attendFinale(); var u = non ? '' : SB.lien(SB.jouer()); [].forEach.call(document.querySelectorAll('[data-jouer]'), function (a) {
    a.classList.toggle('attend', non); if (non) { a.removeAttribute('href'); a.setAttribute('role', 'link'); a.setAttribute('aria-disabled', 'true'); return; } a.removeAttribute('aria-disabled'); a.removeAttribute('role'); if (a.getAttribute('href') !== u) { a.setAttribute('href', u); } }); } };
  // panneau de droite (menu ☰), le même sur les pages du site et à la table de l'ordinateur
  SB.tiroir = function (btn, contenu) {
    var box = document.createElement('div'); box.className = 'gm-box'; var fond = [].filter.call(document.body.children, function (x) { return !/^(SCRIPT|STYLE)$/.test(x.tagName) && !x.inert; });
    box.innerHTML = '<div class="gm-scrim"></div><nav class="gm" aria-label="Menu général"><div class="gm-h"><b>Menu</b><button class="gm-x" type="button" aria-label="Fermer le menu">✕</button></div>' + contenu + '</nav>';
    var touche = function (e) { if (e.key === 'Escape') { fermer(); } };
    var fermer = function () { if (!box) { return; } box.remove(); box = null; W.__gcFerme = null; fond.forEach(function (x) { x.inert = false; }); removeEventListener('keydown', touche); if (btn && btn.isConnected) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); } };
    fond.forEach(function (x) { x.inert = true; }); document.body.appendChild(box); W.__gcFerme = fermer; /* S23 : Retour ferme le menu */ if (btn) { btn.setAttribute('aria-expanded', 'true'); } addEventListener('keydown', touche);
    box.querySelector('.gm-scrim').onclick = fermer; box.querySelector('.gm-x').onclick = fermer; box.querySelector('.gm-x').focus();
    return { box: box, fermer: fermer };
  };
  var menuSite = function (btn) {
    var p = ici(); var on = function (k) { return k === p; };
    SB.tiroir(btn, '<div class="gm-l">' + SB.MENU.map(function (m) { return '<a class="gm-i' + (on(m[0]) ? ' on' : '') + '" href="' + SB.lien(m[0]) + '"' + (on(m[0]) ? ' aria-current="page"' : '') + '><b>' + m[1] + '</b><small>' + (m[0] === 'favoris' ? SB.favLigne() : m[2]) + '</small></a>'; }).join('') + '</div><div class="gm-pied">' + SB.pied() + '</div>');
  };
  // clavier ouvert (téléphone) : la barre du bas et « ma ligne » s'effacent, puis reviennent
  var clavier = function () {
    var vv = W.visualViewport; var haut = vv ? vv.height : 0; var reduit = false; var att = 0; var pose = function (oui) { clearTimeout(att); document.body.classList.toggle('sb-clavier', oui); };
    var champ = function (x) { return !!(x && (x.tagName === 'TEXTAREA' || (x.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit)$/.test(x.type)))); };
    addEventListener('focusin', function (e) { if (champ(e.target)) { reduit = false; haut = vv ? vv.height : 0; pose(true); } }); 
    // la barre revient un peu après : sinon elle passerait sous le doigt qui touche un bouton, et le toucher serait perdu
    addEventListener('focusout', function () { clearTimeout(att); att = setTimeout(function () { pose(false); }, 400); });
    if (vv) { vv.addEventListener('resize', function () { if (!champ(document.activeElement)) { return; } if (vv.height < haut - 100) { reduit = true; pose(true); } else if (reduit) { reduit = false; pose(false); } }); }
  };
  // barre du bas (téléphone)
  var barreBas = function () {
    var p = ici(); var j = SB.jouer(); var cour = function (k) { return k === p ? ' class="on" aria-current="page"' : ''; };
    var b = document.createElement('nav'); b.className = 'sb-barre'; b.setAttribute('aria-label', 'Accès rapide');
    b.innerHTML = [['accueil', 'Mon parcours', 'maison'], ['practice', 'Practice', 'drapeau'], ['', 'Jouer', 'jouer'], ['classement', 'Classement', 'barres'], ['favoris', 'Favoris', 'etoile']].map(function (x) {
      return x[0] ? '<a href="' + SB.lien(x[0]) + '"' + cour(x[0]) + '>' + SB.icone(x[2]) + '<span>' + x[1] + '</span></a>' : '<a class="j" data-jouer href="' + SB.lien(j) + '"' + (j === p && p !== 'practice' ? ' aria-current="page"' : '') + '><i>' + SB.icone('jouer', 26) + '</i><span>Jouer</span></a>'; }).join('');
    document.body.appendChild(b); return b;
  };
  // à la table, sans partie en cours : la barre du bas sous Carte de score, Leaderboard et Mon profil
  var barreT = null;
  SB.barreTable = function (oui) {
    if (!document.body || (!oui && !barreT)) { return; } if (oui && !barreT) { if (!SB.compte()) { return; } barreT = barreBas(); [].forEach.call(barreT.querySelectorAll('.on'), function (a) { a.classList.remove('on'); a.removeAttribute('aria-current'); }); clavier(); }
    barreT.hidden = !oui; document.body.classList.toggle('sb-barre-t', !!oui);
  };
  // en-tête du site et barre du bas ; rend l'en-tête
  SB.habiller = function (c) {
    var p = ici(); var et = SB.etapeNav(); var h = document.createElement('header'); h.className = 'sb-tete'; var cour = function (k) { return k === p ? ' class="on" aria-current="page"' : ''; };
    h.innerHTML = '<div class="sb-tete-i"><a class="sb-nom" href="' + (c ? SB.lien('accueil') : 'OuvertureMobile.html') + '">' + SB.NOM + '</a>' +
      (c ? '<nav class="sb-nav" aria-label="Pages principales">' + ['accueil', et, 'classement', 'practice', 'favoris'].map(function (k) { return '<a href="' + SB.lien(k) + '"' + cour(k) + '>' + NOMS[k] + '</a>'; }).join('') + '</nav><a class="btn sb-jouer" data-jouer href="' + SB.lien('practice') + '">Jouer</a>' +
        '<a class="sb-moi" href="' + SB.lien('profil') + '" aria-label="Mon profil : ' + esc(c.pseudo) + ', ' + esc(c.region) + '"' + (p === 'profil' ? ' aria-current="page"' : '') + '><span class="av">' + esc(SB.initiales(c.pseudo)) + '</span></a>' +
        '<button class="mnb" type="button" aria-label="Ouvrir le menu général" title="Menu" aria-expanded="false">' + SB.icone('menu', 22) + '</button>' : '') + '</div>';
    document.body.insertBefore(h, document.body.firstChild); if (!c) { return h; }
    barreBas(c); document.body.classList.add('sb-nav-ici'); h.querySelector('.mnb').onclick = function () { menuSite(this); }; clavier(); SB.nav.maj();
    [].forEach.call(document.querySelectorAll('[data-jouer]'), function (a) { a.addEventListener('click', function () { SB.nav.maj(); }); }); // l'étape a pu changer depuis l'ouverture de la page
    return h;
  };
  SB.cadre = function (o) {
    // S18 (A2), S19 : page restée ouverte, même en veille : elle se met à jour toute seule à la fin d'une étape, à 0 h 15, et à l'ouverture d'un tour
    try {
      var Li = [SB.Q.FIN, SB.Q.FIN + SB.Q.VERIF]; [SB.F, SB.N].forEach(function (X) { if (X) { X.TOURS.forEach(function (x) { Li.push(x.debut - 1, x.fin, x.fin + SB.Q.VERIF); }); } });
      var passees = function () { var t = SB.Q.maintenant(); return Li.filter(function (l) { return t > l; }).length; }; var nL = passees();
      setInterval(function () { var n = passees(); if (n !== nL) { nL = n; var d = document.querySelector('.sb-date'); if (d) { d.innerHTML = '<b>TEST</b> · ' + esc(SB.Q.jourHeure(SB.Q.maintenant())); } dispatchEvent(new Event('sb-charge')); } }, 1000);
    } catch (e) { /* page sans calendrier */ }
    o = o || {}; var c = SB.compte(); var root = document.getElementById('sb-app') || document.body;
    SB.habiller(o.nav === false ? null : c); SB.uniPage();
    // S15 : horloge de test réglée : la date du jeu est écrite en une ligne, en haut de chaque page
    if (c && SB.Q && SB.Q.horloge().k !== 'reel') { var m = root.querySelector('main'); if (m) { m.insertAdjacentHTML('afterbegin', '<p class="sb-date" role="note"><b>TEST</b> · ' + esc(SB.Q.jourHeure(SB.Q.maintenant())) + '</p>'); } }
    if (o.pied !== false) { root.insertAdjacentHTML('beforeend', SB.pied()); }
  };
  // « Mon profil » et « Favoris » ouverts depuis le site (jamais pendant une partie) : ces écrans sont dans la page de la table
  var HORS = /^(TableMobile|TableMobilePaysage|Prototype)$/.test(file) && /[?&]go=profil/.test(location.search) && /[?&]from=mode/.test(location.search); var tete = null;
  SB.siteProfil = function (oui) {
    if (!HORS || !document.body) { return; } if (oui && !tete) { tete = SB.habiller(SB.compte()); tete.classList.add('sb-fixe'); } if (tete) { document.body.classList.toggle('sb-site', !!oui); }
  };
  SB.horsPartie = HORS;
  // téléphone : une liste simple ; tout en bas, séparés du reste, « Me coucher pour le reste de la partie » et « Quitter »
  var menuMobile = function (inst, btn, carte, joue, quitter) {
    var k = inst.state || {}; var v = inst.renderVals(); var on = function (s) { return k.screen === s && !(s === 'profil' && k.pTab) ? ' on' : ''; };
    var li = function (id, t, u, x, p) { return (u ? '<a href="' + u + '" data-page="1"' : '<button type="button"') + ' class="gm-i' + (x || '') + '" id="' + id + '"><b>' + t + '</b>' + (p ? '<small>' + p + '</small>' : '') + '</' + (u ? 'a' : 'button') + '>'; };
    var son = function () { return inst.state.soundOn === false ? 'Son coupé' : 'Son activé'; };
    var bas = (v.canFoldRest ? li('sbmCoucher', 'Me coucher pour le reste de la partie') : '') + quitter.replace(/<small>.*?<\/small>/, '');
    var T = SB.tiroir(btn, '<div class="gm-l gm-mob">' + li('sbmTable', 'Retour à la table', '', on('table')) + li('sbmCarte', 'Carte de score', '', on('card')) + li('sbmBoard', 'Leaderboard', '', on('board'), 'les joueurs de cette table') + (carte ? li('sbmClasse', 'Classement de la compétition', '', '', joue ? 'la partie reste en cours' : 'sans quitter la table') : '') + li('sbmRegles', 'Règles') +
      '<div class="gm-i gm-son"><b id="sbmSonT">Son et volume</b><button type="button" id="sbmSon" aria-pressed="' + (k.soundOn !== false) + '">' + son() + '</button><input type="range" id="sbmVol" min="0" max="100" aria-label="Volume" value="' + esc(v.sndVol) + '"></div>' +
      li('sbmProfil', 'Mon profil', '', on('profil')) + li('sbmFav', 'Mes favoris') + li('sbmParcours', 'Mon parcours vers l’Égypte', SB.lien('accueil')) + (carte ? '' : li('sbmGolf', 'Changer de parcours', SB.lien('practice'))) + '</div>' +
      (bas ? '<div class="gm-l gm-mob gm-fin">' + bas + '</div>' : ''));
    var g = function (i) { return T.box.querySelector('#' + i); }; var va = function (id, f) { if (g(id)) { g(id).onclick = function () { T.fermer(); f(inst.renderVals()); }; } };
    va('sbmTable', function (w) { w.goTable(); }); va('sbmCarte', function (w) { w.goCard(); }); va('sbmBoard', function (w) { w.goBoard(); }); va('sbmClasse', function () { SB.ouvrirClassement(inst, btn); }); va('sbmRegles', function (w) { w.mOpenTuto(); });
    va('sbmProfil', function (w) { w.mGoProfil(); }); va('sbmFav', function (w) { w.mGoFav(); }); va('sbmCoucher', function (w) { w.mFoldRest(); }); va('sbmQuitter', function (w) { w.mAskQuit(); });
    g('sbmVol').oninput = function () { inst.renderVals().onVol({ target: this }); };
    g('sbmSon').onclick = function () { inst.renderVals().toggleSound(); g('sbmSon').textContent = son(); g('sbmSon').setAttribute('aria-pressed', String(inst.state.soundOn !== false)); };
    fermeAuDepart(T);
  };
  // S15 : menu ☰ de la table, sur ordinateur et sur téléphone (mob : liste simple, avec les boutons que l'en-tête du téléphone n'a pas). Les confirmations sont celles du jeu
  SB.menuTable = function (inst, btn, mob) {
    var k = inst.state || {}; var v = inst.renderVals(); var carte = !!((SB.Q && SB.Q.enCours(k, inst)) || (SB.F && SB.F.table) || (SB.N && SB.N.table));
    var fini = !!(k.h && k.h.hole >= 18 && k.h.phase === 'done'); var joue = !k.gate && !k.quit && !k.mpAbd && !k.mpStop && !fini;
    var sur = 'Une confirmation est demandée'; var li = function (id, a, b, u) { return (u ? '<a href="' + u + '" data-page="1"' : '<button type="button"') + ' class="gm-i" id="' + id + '"><b>' + a + '</b><small>' + b + '</small></' + (u ? 'a' : 'button') + '>'; };
    var quitter = k.quit || !joue ? '' : li('sbmQuitter', carte && !(k.stacks && k.stacks[0] <= 0) ? 'Abandonner cette carte' : 'Quitter la partie', sur);
    if (mob) { menuMobile(inst, btn, carte, joue, quitter); return; }
    var T = SB.tiroir(btn, '<div class="gm-l">' + (carte ? li('sbmBoard', 'Leaderboard', 'Les joueurs de cette table') + li('sbmClasse', 'Classement de la compétition', joue ? 'La partie reste en cours' : 'Sans quitter la table') : '') + li('sbmProfil', 'Mon profil', 'La partie reste en cours') + li('sbmParcours', 'Mon parcours vers l’Égypte', joue ? sur : 'Mon statut, mes cartes, les étapes', SB.lien('accueil')) +
      (carte ? '' : li('sbmGolf', 'Changer de parcours', joue ? sur : 'Retour à la page Practice', SB.lien('practice'))) +
      '<div class="gm-i"><label for="sbmVol"><b>Volume</b></label><input type="range" id="sbmVol" min="0" max="100" value="' + esc(v.sndVol) + '"></div>' +
      quitter + '</div>');
    var g = function (i) { return T.box.querySelector('#' + i); };
    g('sbmProfil').onclick = function () { T.fermer(); v.goProfil(); }; g('sbmVol').oninput = function () { v.onVol({ target: this }); };
    if (carte) { g('sbmBoard').onclick = function () { T.fermer(); v.goBoard(); }; g('sbmClasse').onclick = function () { T.fermer(); SB.ouvrirClassement(inst, btn); }; }
    if (g('sbmQuitter')) { g('sbmQuitter').onclick = function () { T.fermer(); if (k.screen !== 'table') { v.goTable(); } v.askQuit(); }; }
    fermeAuDepart(T);
  };
  // le jeu demande lui-même la confirmation quand on quitte la table pour une autre page : le menu se ferme pour la montrer
  // écoute placée avant celle du jeu, qui arrête l'événement
  var fermeAuDepart = function (T) {
    var sort = function (e) { if (!T.box.isConnected) { removeEventListener('click', sort, true); return; } if (e.target.closest && e.target.closest('.gm [data-page]')) { removeEventListener('click', sort, true); setTimeout(T.fermer, 0); } }; addEventListener('click', sort, true);
  };
  // ---------- S18 : aucun rang, total ni ligne avant la fin du chargement ----------
  // « ok », « attente » ou « panne » ; version de secours : tout est sur l'appareil, donc toujours « ok »
  SB.charge = function (quoi, region) {
    var c = SB.compte && SB.compte(); var mien = !region || (c && region === c.region); var x = SB.MULTI && SB.L && SB.L.chargement ? SB.L.chargement(quoi, region || (c && c.region)) : 'ok';
    var C = SB.charges = SB.charges || {}; if (mien && C[quoi] !== x) { C[quoi] = x; if (SB.nav && document.body) { setTimeout(SB.nav.maj, 0); } } return x;
  };
  SB.chargeHTML = function (e) { return e === 'panne' ? '<p class="sb-charge" role="alert"><b>Les données ne se chargent pas.</b><br>Vérifiez votre connexion, puis réessayez.</p><div class="btns milieu"><button type="button" class="btn alt" onclick="location.reload()">Réessayer</button></div>' : '<p class="sb-charge" role="status">Chargement…</p>'; };

  // ---------- S17 : classement de la compétition, dans une fenêtre par-dessus la table ----------
  // La page ne change pas : la partie continue derrière, son délai aussi (aucune pause, aucun signe « consulte » envoyé à la table).
  SB.plier = function (n, m, coupe) {
    var vu = []; var i, j; for (i = 0; i < n; i++) { vu[i] = i < 5 || (m >= 0 && Math.abs(i - m) <= 2); }
    var B = []; var dedans = coupe >= 0; // blocs : { t: 'vu' | 'cache' | 'ligne', de, a, k }
    for (i = 0; i < n; i = j) {
      if (i === coupe) { B.push({ t: 'ligne' }); }
      for (j = i + 1; j < n && vu[j] === vu[i] && j !== coupe; j++) { /* même bloc */ }
      var x = { t: vu[i] ? 'vu' : 'cache', de: i, a: j };
      if (x.t === 'cache') {
        // jusque : du dernier joueur montré à la ligne ; hors : de la ligne à la fin ; reste : la fin, quand des joueurs hors du cut sont déjà montrés
        x.k = dedans && j === coupe ? 'jusque' : (j === n ? (dedans && i >= coupe ? (i === coupe ? 'hors' : 'reste') : 'suite') : (dedans && i === coupe ? 'apres' : (dedans && i > coupe ? 'entre2' : 'entre')));
        if (j - i <= 2) { x.t = 'vu'; } // 1 ou 2 joueurs cachés : autant les montrer
      }
      B.push(x);
    }
    if (n && coupe === n) { B.push({ t: 'ligne' }); } // tous les joueurs classés sont dedans
    return B;
  };
  // nombre de joueurs dans le cut ou dans le Top, compté dans le classement affiché ; ligne pas encore fixée : tous les classés sont dedans ; -1 : aucun classé
  SB.placeLigne = function (C, L) { return !L.length ? -1 : (C.ligne === null ? L.length : L.filter(function (r) { return r.q; }).length); };
  // début de mon tour, retenu à chaque changement de l'état de la table : la table laisse 60 s à partir de là (multiplayer.js)
  var monTour = function (k) { return !!(k && k.h && k.h.phase === 'bet' && k.turnSeat === 0 && !k.aiPending && !(k.h.folded && k.h.folded[0]) && !k.gate && !k.quit && !k.mpAbd && !k.mpStop); };
  SB.suivreTour = function (inst, n) { var h = n.h; var c = monTour(n) ? [n.hole, h.round, h.pot, h.cur].join('|') : ''; if ((inst._sbTour || {}).c !== c) { inst._sbTour = { c: c, t: Date.now() }; } };
  // secondes qu'il me reste pour jouer ; null : pas de délai (version de secours, seul face à des joueurs simulés). Invité : 1 s de moins, le temps du réseau
  SB.resteTour = function (inst) { if (!enLigne(inst) || !inst._sbTour || !inst._sbTour.c) { return null; } var d = (W.GreencutMP && W.GreencutMP.TURN_MS) || 60000; return Math.max(0, Math.ceil((d - (inst._mpSend ? 1000 : 0) - (Date.now() - inst._sbTour.t)) / 1000)); };
  // même condition que la fenêtre « Vous n’avez plus de jetons » de la table (elimOver)
  var plusDeJetons = function (k) { return !!(k.stacks && k.stacks[0] <= 0 && k.h && k.h.phase === 'done' && k.hole < 18 && !k.watch && !k.gate && !k.quit && !k.reload); };
  SB.FERME_A = 15; // ouverte pendant mon tour, la fenêtre se ferme toute seule à 15 s de la fin
  // finale ou qualification de la carte jouée à cette table ; null : Practice
  var competition = function (inst) { return SB.N && SB.N.table ? 'nationale' : (SB.F && SB.F.table ? 'finale' : (SB.Q && SB.Q.enCours(inst.state || {}, inst) ? 'qualif' : null)); };
  // ce que la fenêtre montre : mon rang, mon total et la ligne portent toujours sur le même classement (le même tour)
  SB.classementTable = function (quoi, t) {
    var Q = SB.Q; var c = SB.compte(); var o = { heure: t }; var C, r, L, F;
    if (quoi === 'qualif') {
      C = Q.classement(c.region, t); L = C.classes; r = L.concat(C.non).filter(function (x) { return x.me; })[0]; o.titre = 'Qualifications · ' + c.region; o.moment = C.clos && !Q.verif() ? 'Classement final' : 'Classement provisoire';
      o.nom = 'cut'; o.barre = Q.ligneTxt(C); o.def = C.clos; if (r && !r.classe) { o.cas = 'Pas encore classé : il faut 4 cartes. ' + Q.encore(r.manque) + '.'; }
    } else {
      F = quoi === 'nationale' ? SB.N : SB.F; var M = F.moi(t); r = M.r; C = M.C; o.titre = quoi === 'nationale' ? 'Finale nationale' : 'Finale régionale · ' + c.region;
      if (r && r.aJouer && M.avant) { o.cas = 'Tour ' + r.aJouer + ' à jouer : votre rang est celui de la fin du tour ' + M.avantC.etat.n + '.'; r = M.avant; C = M.avantC; o.moment = 'Après le tour ' + C.etat.n; }
      else { o.moment = C.topDef ? (F.verif() ? 'Classement provisoire' : 'Classement final') : (C.etat.phase === 'pause' ? 'Après le tour ' + C.etat.n : 'Tour ' + C.etat.n + ' en cours'); if (r && r.aJouer) { o.cas = 'Tour ' + r.aJouer + ' à jouer : vous aurez un rang après votre première carte.'; } }
      if (F.verif()) { o.cas = (o.cas ? o.cas + ' ' : '') + F.verifTxt(); }
      L = C.cours; o.nom = C.cutDef ? 'Top ' + F.TOP : 'cut'; o.barre = C.cutDef ? F.topTxt(C) : F.cutTxt(C); o.def = C.topDef;
    }
    var classe = !!(r && r.posTxt); o.C = C; o.L = L; o.moi = r || null; o.rang = classe ? r.posTxt + ' / ' + (quoi === 'qualif' ? L.length : C.champ) : '—'; o.total = classe ? Q.sg(r.total) : '—'; o.ligne = C.ligne === null ? 'Pas fixée' : Q.sg(C.ligne);
    o.coupe = SB.placeLigne(C, L); o.blocs = SB.plier(L.length, L.map(function (x) { return !!x.me; }).indexOf(true), o.coupe); return o;
  };
  var classementHTML = function (o, nat) {
    var Q = SB.Q; var ligne = function (r) { var g = r.golf ? SB.golf(r.golf) : null; return '<li class="' + (r.me ? 'me' : '') + '"' + (r.me ? ' id="ctMoi"' : '') + '><span class="ct-p">' + (r.posTxt || '–') + '</span><span class="ct-n"><b>' + esc(r.pseudo) + (r.me ? ' (vous)' : '') + '</b><small>' + esc(!r.posTxt ? r.statut : (nat ? r.region : (g ? g.nom : ''))) + '</small></span><span class="ct-t">' + (r.posTxt ? Q.sg(r.total) : '') + '</span></li>'; };
    var barre = '<li class="ct-l' + (o.def ? ' def' : '') + '">' + esc(o.barre) + '</li>'; var st = function (a, b) { return '<div class="stat"><small>' + a + '</small><b>' + esc(b) + '</b></div>'; };
    return '<p class="ct-mo">' + esc(o.moment) + '</p><div class="stats">' + st('Mon rang', o.rang) + st('Mon total', o.total) + st('Ligne du ' + o.nom, o.ligne) + '</div>' + (o.cas ? '<p class="ct-cas">' + esc(o.cas) + '</p>' : '') +
      '<ul class="ct">' + (o.coupe < 0 ? barre : '') + o.blocs.map(function (b) { var n = b.a - b.de; return b.t === 'ligne' ? barre : (b.t === 'vu' ? o.L.slice(b.de, b.a).map(ligne).join('') : '<li class="ct-c">' + n + ' joueur' + (n > 1 ? 's masqués' : ' masqué') + '</li>'); }).join('') + (o.moi && !o.moi.posTxt ? ligne(o.moi) : '') + '</ul>' +
      '<p class="ct-h">Classement lu le ' + esc(Q.jourHeure(o.heure)) + '.</p>';
  };
  // bouton Retour du téléphone : une étape ajoutée à l'historique, sans changer d'adresse ; elle est retirée quand la fenêtre se ferme autrement
  var etape = { pose: false, rend: false };
  var poseEtape = function () { if (etape.rend) { return; } try { W.history.pushState({ sbClassement: 1 }, ''); etape.pose = true; } catch (e) { /* sans historique */ } };
  W.addEventListener && W.addEventListener('popstate', function () {
    if (etape.rend) { etape.rend = false; if (fenetre) { poseEtape(); } return; } if (!etape.pose) { return; } etape.pose = false; if (fenetre) { fenetre.fermer(); }
  });
  var fenetre = null;
  SB.ouvrirClassement = function (inst, btn) {
    var quoi = competition(inst); if (!quoi || fenetre) { return null; }
    var box = document.createElement('div'); box.className = 'gm-box ct-box'; var fond = [].filter.call(document.body.children, function (x) { return !/^(SCRIPT|STYLE)$/.test(x.tagName) && !x.inert; });
    box.innerHTML = '<div class="gm-scrim"></div><section class="ct-f" role="dialog" aria-modal="true" aria-labelledby="ctT"><div class="ct-e"><div><h2 id="ctT">Classement de la compétition</h2><p id="ctS"></p></div><button class="gm-x" type="button" aria-label="Fermer le classement">✕</button></div>' +
      '<div class="ct-tour" id="ctTour" hidden><b role="alert" id="ctTx"></b><span id="ctSec"></span></div><p class="ct-enc" id="ctEnc"></p><div class="ct-corps" id="ctCorps" tabindex="0" aria-live="polite"></div><div class="ct-bas"><button type="button" class="ct-b" id="ctB">Retour à la table</button></div></section>';
    var g = function (i) { return box.querySelector('#' + i); }; var f = fenetre = {}; var cle0 = (inst._sbTour || {}).c || ''; var auto = false; var minut = 0;
    var libre = function () { fond.forEach(function (x) { x.inert = false; }); if (btn && btn.isConnected) { btn.focus({ preventScroll: true }); } };
    // fermée toute seule : les boutons de jeu ne répondent pas pendant 1 seconde (un doigt posé sur la fenêtre ne joue pas)
    f.fermer = function (seule, msg) {
      if (fenetre !== f) { return; } fenetre = null; clearInterval(minut); box.remove(); W.removeEventListener('keydown', touche, true); if (etape.pose) { etape.pose = false; etape.rend = true; W.history.back(); }
      if (!seule) { libre(); return; } var v = document.createElement('div'); v.className = 'gm-box ct-voile'; v.innerHTML = '<p role="status">' + (msg || 'C’est à vous de jouer') + '</p>'; document.body.appendChild(v); setTimeout(function () { v.remove(); libre(); }, 1000);
    };
    var touche = function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); f.fermer(); } };
    // toutes les 0,2 s : mon tour, les secondes, la fin de la partie. Le classement, lui, n'est pas relu
    var veille = function () {
      var k = inst.state || {}; if (k.mpStop || k.mpAbd) { f.fermer(); return; } var c = (inst._sbTour || {}).c || ''; var s = SB.resteTour(inst);
      if (plusDeJetons(k)) { f.fermer(true, 'Vous n’avez plus de jetons'); return; } // le jeu pose une question à la table : elle ne doit pas rester cachée
      if (c && c !== cle0) { f.fermer(true); return; } if (!c) { cle0 = ''; auto = false; } // le tour des autres : la fenêtre se fermera au début du mien
      if (c && auto && s <= SB.FERME_A) { f.fermer(true); return; }
      g('ctTour').hidden = !c; if (c && !g('ctTx').textContent) { g('ctTx').textContent = 'C’est à vous de jouer'; } if (!c) { g('ctTx').textContent = ''; } var ts = c && s !== null ? s + ' s' : ''; if (g('ctSec').textContent !== ts) { g('ctSec').textContent = ts; }
      var enc = enPartie(k) ? 'Votre carte en cours n’est pas encore comptée.' : (f.enc ? 'Votre partie est terminée : fermez puis rouvrez ce classement pour voir votre carte.' : ''); if (enPartie(k)) { f.enc = true; } if (g('ctEnc').textContent !== enc) { g('ctEnc').textContent = enc; }
    };
    var lire = function () {
      var P = SB.MULTI && SB.L ? SB.L.lireUneFois(quoi, SB.compte().region) : Promise.resolve(true); g('ctCorps').innerHTML = '<p class="ct-att">Chargement…</p>';
      P.then(function (ok) { if (fenetre !== f) { return; } if (!ok) { throw new Error('classement'); } var o = SB.classementTable(quoi, SB.Q.maintenant()); g('ctS').textContent = o.titre; g('ctCorps').innerHTML = classementHTML(o, quoi === 'nationale'); f.vue = o; })
        .catch(function () { if (fenetre !== f) { return; } g('ctCorps').innerHTML = '<p class="ct-att" role="alert"><b>Le classement ne se charge pas.</b><br>Votre partie continue. Vous pouvez réessayer ou retourner à la table.</p><button type="button" class="ct-b alt" id="ctR">Réessayer</button>'; g('ctR').onclick = lire; });
    };
    fond.forEach(function (x) { x.inert = true; }); document.body.appendChild(box); W.addEventListener('keydown', touche, true); poseEtape();
    box.querySelector('.gm-scrim').onclick = g('ctB').onclick = box.querySelector('.gm-x').onclick = function () { f.fermer(); }; box.querySelector('.gm-x').focus();
    var s0 = SB.resteTour(inst); auto = !!cle0 && s0 !== null && s0 > SB.FERME_A; veille(); if (fenetre !== f) { return null; } minut = setInterval(veille, 200); lire(); return f;
  };
  // S15 : 3 idées avec une icône, puis des questions à ouvrir (Qualifications, finales, Practice)
  SB.idees = function (L) { return '<h2>Comment ça marche ?</h2><ul class="ccm">' + L.map(function (x) { return '<li><i>' + SB.icone(x[0]) + '</i><b>' + x[1] + '</b><span>' + x[2] + '</span></li>'; }).join('') + '</ul>'; };
  SB.questions = function (L) { return L.map(function (q) { return '<details' + (q[2] ? ' id="' + q[2] + '"' : '') + '><summary>' + q[0] + '</summary>' + (/^</.test(q[1]) ? q[1] : '<p>' + q[1] + '</p>') + '</details>'; }).join(''); };
  SB.JETONS_Q = ['À quoi servent les jetons ?', '10 000 jetons sont offerts à chaque partie et à chaque carte. Ils servent seulement pendant la partie : ils ne sont jamais crédités.'];
  SB.secours = 'Version de secours : le Practice se joue seul, face à des joueurs simulés, et l’état « en ligne » de vos favoris n’est pas affiché.';
})();
