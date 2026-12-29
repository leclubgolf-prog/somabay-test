/* SOMABAY WORLD CUP 2027 – qualifications en ligne entre vrais joueurs (étape 2b, version S08, décision 19).
   Chargé après qualif.js sur toutes les pages du jeu Somabay. Dans la version de secours (sans Firebase), rien n'est en ligne :
   les cartes restent sur l'appareil et la carte se joue face à des joueurs simulés (fonctionnement de la S04).
   Contenu :
   1. connexion à la base Somabay (projet somabay-test, données rangées sous « somabay/ ») ;
   2. inscription en ligne (qj : région, écrite une fois ; qr : pseudo et golf, publics) ;
   3. cartes terminées (qc), classement de chaque région mis à jour sans recharger la page ;
   4. coffre des favoris (qfav) : lisible par son joueur seul, il sert seulement au placement (les règles Firebase le lisent) ;
   5. salle d'attente (qo, tables) : placement à une table ouverte de la région tirée au sort, sinon nouvelle table ;
      30 s au plus, 6 places, parcours tiré au sort parmi ceux de la région ;
   6. composition des tables (qt) : journal des tables et signalements (cadre TEST) ;
   7. finales régionales (S09, décisions 20 et 21) : finalistes (fq), cartes (fc), finalistes présents (fp), tables (fo, ft) ;
   8. finale nationale (S12, décision 23) : les mêmes fonctions, avec ses propres données (nq, nc, np, no, nt), sans séparation par région.
   Le placement (5) ne dépend pas du navigateur : il est testé avec le simulateur Firebase (outils/somabay/firebase/test_salle.mjs). */
(function (W) {
  'use strict';
  var SB = W.SB = W.SB || {};
  var L = SB.L = SB.L || {};
  L.ATTENTE = 30000;      // attente dans la salle, au plus (décision de Cédric du 21/12/2026)
  L.PLACES = 6;           // places par table de qualification, moi compris
  L.DEPART_MS = 4000;     // le message de départ reste affiché 4 s avant la table
  L.MORTE = 15000;        // table toujours en attente 15 s après l'heure de départ : son hôte est parti, on se replace
  L.SEUIL = 3;            // signalement : deux vrais joueurs ensemble à 3 tables de qualification ou plus
  L.slug = function (r) { return String(r || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  L.idCarte = function (id) { return 'c' + String(id || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 38); };
  var genCode = function (rnd) { var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; var c = ''; for (var i = 0; i < 5; i++) { c += a[Math.floor(rnd() * a.length)]; } return c; };
  var vals = function (o) { return Object.keys(o || {}).map(function (k) { return o[k]; }); };

  // rangement des données d'une finale : régionale (par région) ou nationale (une seule liste, toutes régions mélangées)
  L.NAT = 'nationale';
  L.ch = function (quoi, r) { return r === L.NAT ? 'n' + quoi : 'f' + quoi + '/' + r; };

  // ---------- 1. connexion ----------
  // Adaptateur : mêmes fonctions pour le navigateur (Firebase « compat ») et pour les tests (simulateur Firebase, Node).
  L.adaptateur = function (db, uid, decalage) {
    var R = function (p) { return db.ref('somabay/' + p); };
    return {
      uid: function () { return uid; },
      now: function () { return Date.now() + (decalage ? decalage() : 0); },
      get: function (p) { return R(p).get().then(function (s) { return s.val(); }); },
      set: function (p, v) { return R(p).set(v); },
      remove: function (p) { return R(p).remove(); },
      on: function (p, cb) { var r = R(p); var f = r.on('value', function (s) { cb(s.val()); }, function () { cb(null); }); return function () { r.off('value', f); }; },
      tx: function (p, fn) { return R(p).transaction(fn).then(function (r) { return r.committed; }); },
      od: function (p, v) { var o = R(p).onDisconnect(); o.set(v); return function () { try { o.cancel(); } catch (e) { /* hors ligne */ } }; }
    };
  };
  var connexion = null;
  L.connecter = function () {
    if (!SB.MULTI || !SB.fb) { return Promise.resolve(null); }
    if (connexion) { return connexion; }
    connexion = SB.fb().then(function (f) {
      if (!f) { connexion = null; return null; } // S17 : page pas encore prête (table de finale) : on réessaiera au prochain besoin
      var dec = 0; try { f.db.ref('.info/serverTimeOffset').on('value', function (s) { dec = s.val() || 0; }); } catch (e) { /* rien */ }
      // le lien « Ajoutez-moi en favori » et le multijoueur utilisent le même identifiant (favoris par lien, décision 17 D)
      try { localStorage.setItem('greencut.uid', f.uid); } catch (e) { /* stockage */ }
      L.ad = L.adaptateur(f.db, f.uid, function () { return dec; }); L.uid = f.uid; return L.ad;
    }).catch(function () { connexion = null; return null; });
    return connexion;
  };

  // ---------- 2. inscription en ligne ----------
  // La région est écrite une seule fois par appareil (qj). Un autre compte créé sur le même appareil avec une autre région
  // repart avec un nouvel identifiant (déconnexion de la base, puis nouvelle connexion).
  L.inscrire = function () {
    var c = SB.compte && SB.compte(); if (!c) { return Promise.resolve(null); }
    var r = L.slug(c.region);
    var essai = function (n) {
      return L.connecter().then(function (ad) {
        if (!ad) { return null; }
        return ad.get('qj/' + ad.uid()).then(function (j) {
          if (j && j.r !== r) {
            if (n > 0 || !W.firebase || !W.firebase.auth) { return null; }
            connexion = null; L.ad = null; return W.firebase.auth().signOut().then(function () { return essai(n + 1); });
          }
          return (j ? Promise.resolve() : ad.set('qj/' + ad.uid(), { r: r })).then(function () {
            var fiche = { p: String(c.pseudo || '').slice(0, 24), t: ad.now() }; if (c.golf) { fiche.g = c.golf; }
            // S18 : la date de la première inscription (t) est gardée : après la fin des qualifications, un nouvel inscrit ne change plus le nombre d'inscrits, donc ni le Top 25 ou 50, ni les finalistes
            var ch = 'qr/' + r + '/' + ad.uid();
            return ad.get(ch).then(function (v) {
              if (!v || !v.p || !v.t) { return ad.set(ch, fiche); } var A = [];
              if (v.p !== fiche.p) { A.push(ad.set(ch + '/p', fiche.p)); } if (fiche.g && v.g !== fiche.g) { A.push(ad.set(ch + '/g', fiche.g)); } return Promise.all(A);
            }).then(function () { L.inscrit = r; L.rattraper(ad); return ad; });
          });
        });
      }).catch(function () { return null; });
    };
    if (!L._insc || L._inscR !== r + '|' + (c.pseudo || '')) { L._inscR = r + '|' + (c.pseudo || ''); var p = L._insc = essai(0); p.then(function (ad) { if (!ad && L._insc === p) { L._insc = null; } }); }
    return L._insc;
  };

  // ---------- 3. cartes et classement ----------
  L.cache = { joueurs: {}, cartes: {}, regions: {} };
  // S18 : ce qui a déjà été reçu de la base. Un rang, un total ou une ligne ne s'affiche que si tout ce qui sert à le calculer est là :
  // qualification : inscrits et cartes de la région ; finale régionale : en plus, ses finalistes et leurs cartes ; finale nationale : les 13 régions, plus ses cartes
  L.recu = {}; L.CHARGE_MS = 10000; var attentes = {};
  L.complet = function (quoi, region) {
    var nat = quoi === 'nationale'; var ok = (nat ? SB.regions : [region]).every(function (reg) { var r = L.slug(reg); return L.recu['qr/' + r] && L.recu['qc/' + r] && (quoi === 'qualif' || (L.recu['fq/' + r] && L.recu['fc/' + r])); });
    return !!(ok && (!nat || (L.recu.nq && L.recu.nc)));
  };
  // « ok », « attente » ou « panne » (toujours incomplet après 10 s ; redevient « ok » si tout finit par arriver)
  L.chargement = function (quoi, region) {
    if (L.complet(quoi, region)) { return 'ok'; } var k = quoi === 'nationale' ? quoi : quoi + '|' + region;
    if (!attentes[k]) { attentes[k] = Date.now(); setTimeout(function () { try { W.dispatchEvent(new Event('sb-charge')); } catch (e) { /* ancien navigateur */ } }, L.CHARGE_MS + 50); }
    return Date.now() - attentes[k] >= L.CHARGE_MS ? 'panne' : 'attente';
  };
  // carte de qualification terminée : envoyée en ligne (Q.registre.deposer l'appelle ; une carte abandonnée n'est jamais envoyée)
  L.deposer = function (c) {
    if (!c || c.ab || typeof c.net !== 'number') { return Promise.resolve(false); }
    return L.inscrire().then(function (ad) {
      if (!ad || !L.inscrit) { return false; }
      var o = { at: c.at, g: c.golf, b: c.brut, bo: c.bonus, n: c.net, np: c.nP || 6 }; if (c.tb) { o.tb = c.tb; }
      return ad.set('qc/' + L.inscrit + '/' + ad.uid() + '/' + L.idCarte(c.id), o).then(function () { return true; }, function () { return false; });
    });
  };
  // rattrapage : une carte jouée à une table en ligne qui n'a pas pu partir (réseau coupé au mauvais moment) est renvoyée
  // à la page suivante. La base refuse les doublons (une carte déposée ne se réécrit pas).
  L.rattraper = function (ad) {
    var Q = SB.Q; if (!Q || !L.inscrit) { return Promise.resolve(0); }
    var mes = Q.registre.lire().filter(function (c) { return !c.ab && c.tb && typeof c.net === 'number'; }); if (!mes.length) { if (L.finaleSync) { L.finaleSync(); } return Promise.resolve(0); }
    if (L.finaleSync) { L.finaleSync(); }
    return ad.get('qc/' + L.inscrit + '/' + ad.uid()).then(function (v) {
      v = v || {}; var manque = mes.filter(function (c) { return !v[L.idCarte(c.id)]; });
      return Promise.all(manque.map(function (c) { return L.deposer(c); })).then(function () { return manque.length; });
    }).catch(function () { return 0; });
  };
  // inscrits et cartes d'une région, suivis en direct ; cb appelé à chaque changement
  var suivis = {};
  L.suivre = function (region, cb) {
    var r = L.slug(region);
    if (!suivis[r]) {
      suivis[r] = { cbs: [] };
      L.connecter().then(function (ad) {
        if (!ad) { return; }
        var go = function () { L.cache.regions[r] = true; suivis[r].cbs.forEach(function (f) { try { f(); } catch (e) { /* page */ } }); };
        ad.on('qr/' + r, function (v) { L.recu['qr/' + r] = 1; L.cache.joueurs[r] = v || {}; go(); });
        ad.on('qc/' + r, function (v) { L.recu['qc/' + r] = 1; L.cache.cartes[r] = v || {}; go(); });
      });
    }
    if (cb && suivis[r].cbs.indexOf(cb) < 0) { suivis[r].cbs.push(cb); }
  };
  // vrais joueurs d'une région pour le classement (qualif.js), moi exclu (mes cartes viennent de Q.registre)
  L.reels = function (region) {
    var r = L.slug(region); var J = L.cache.joueurs[r] || {}; var C = L.cache.cartes[r] || {};
    return Object.keys(J).filter(function (u) { return u !== L.uid && J[u] && J[u].p; }).map(function (u) {
      var cartes = Object.keys(C[u] || {}).map(function (id) { var k = C[u][id]; return { id: id, at: k.at, golf: k.g, brut: k.b, bonus: k.bo, net: k.n, nP: k.np, tb: k.tb || '' }; });
      return { id: 'u-' + u, uid: u, pseudo: J[u].p, golf: J[u].g || '', region: region, reel: true, ins: J[u].t || 0, cartes: cartes };
    });
  };
  L.monInscription = function (region) { var x = (L.cache.joueurs[L.slug(region)] || {})[L.uid]; return (x && x.t) || 0; };
  // mes cartes déposées en ligne depuis un autre appareil (même identifiant) : ajoutées à celles de cet appareil
  L.mesCartesEnLigne = function (region) {
    var r = L.slug(region); var C = (L.cache.cartes[r] || {})[L.uid] || {};
    return Object.keys(C).map(function (id) { var k = C[id]; return { id: id, at: k.at, golf: k.g, brut: k.b, bonus: k.bo, net: k.n, nP: k.np, tb: k.tb || '' }; });
  };

  // ---------- 4. coffre des favoris ----------
  // Tous les favoris qui sont de vrais joueurs comptent (rencontrés à une table, ajoutés par le lien ou par la recherche) :
  // ceux qui ont un identifiant, et ceux ajoutés par leur pseudo, retrouvés parmi les inscrits de la région.
  L.favoris = function (region) {
    var F = W.GreencutEngine && W.GreencutEngine.fav; if (!F) { return []; }
    var par = {}; // region : une région, ou une liste de régions (finale nationale)
    [].concat(region).forEach(function (reg) { var J = L.cache.joueurs[L.slug(reg)] || {}; Object.keys(J).forEach(function (u) { var n = F.norm(J[u] && J[u].p); if (n) { (par[n] = par[n] || []).push(u); } }); });
    var out = {};
    F.load().list.forEach(function (f) { if (f.demo) { return; } if (f.uid && !/^d/.test(f.uid)) { out[f.uid] = true; } (par[F.norm(f.name)] || []).forEach(function (u) { out[u] = true; }); });
    delete out[L.uid]; return Object.keys(out).filter(function (u) { return /^[A-Za-z0-9_-]{1,64}$/.test(u); });
  };
  L.envoyerFavoris = function (ad, liste) { var o = {}; (liste || []).forEach(function (u) { o[u] = true; }); return ad.set('qfav/' + ad.uid(), Object.keys(o).length ? o : null); };

  // ---------- 5. salle d'attente ----------
  // o : { region (slug), golfs (identifiants des parcours de la région), pseudo, favs (identifiants), rnd, att, auto, finale (n° du tour, S09) }
  // finale régionale : file d'attente à part pour chaque région ET chaque tour ; un seul parcours, celui de la finale
  // onEtat(e) : e.phase = recherche | assis | depart | erreur ; e.code, e.seat, e.hote, e.course, e.humains (pseudos), e.reste (ms)
  L.salle = function (ad, o, onEtat) {
    var rnd = o.rnd || Math.random; var ATT = o.att || L.ATTENTE; var me = ad.uid(); var FN = o.finale || 0; var OUV = FN ? L.ch('o', o.region) + '/t' + FN : 'qo/' + o.region;
    var S = { phase: 'recherche', code: '', seat: -1, hote: false, course: '', humains: [], uids: [], created: 0, reste: ATT, essais: 0 };
    var stop = []; var odx = []; var fini = false; var timer = null; var occupe = false;
    var emit = function () { if (onEtat) { try { onEtat(Object.assign({}, S, { humains: S.humains.slice() })); } catch (e) { /* page */ } } };
    var nettoie = function () { stop.forEach(function (f) { try { f(); } catch (e) { /* déjà */ } }); stop = []; };
    var sansOd = function () { odx.forEach(function (f) { try { f(); } catch (e) { /* déjà */ } }); odx = []; };
    var humains = function (seats) { var L2 = []; Object.keys(seats || {}).sort().forEach(function (k) { if (seats[k] && seats[k].uid) { L2.push(seats[k]); } }); return L2; };
    var suivreTable = function (code) {
      stop.push(ad.on('tables/' + code + '/seats', function (v) { if (fini || S.code !== code) { return; } S.seats = v || {}; S.humains = humains(v).map(function (x) { return x.pseudo; }); S.uids = humains(v).map(function (x) { return x.uid; }); emit(); verifier(); }));
      stop.push(ad.on('tables/' + code + '/meta', function (m) {
        if (fini || S.code !== code) { return; }
        if (!m || m.state === 'ferme') { replacer(); return; }
        S.meta = m;
        if (m.state === 'playing' && S.phase !== 'depart') { partir(m); }
      }));
    };
    var assis = function (code, seat, meta, hote) {
      S.code = code; S.seat = seat; S.hote = hote; S.course = meta.course; S.created = meta.created; S.meta = meta; S.phase = 'assis';
      if (hote) { odx.push(ad.od('tables/' + code + '/meta/state', 'ferme')); odx.push(ad.od(OUV + '/' + code, null)); }
      else { odx.push(ad.od('tables/' + code + '/seats/' + seat, null)); }
      suivreTable(code); emit();
    };
    // 1. une table ouverte de la région, tirée au sort parmi celles qui ont de la place (jamais avec un de mes favoris)
    var chercher = function () {
      return ad.get(OUV).then(function (ouv) {
        var t0 = ad.now(); var L2 = Object.keys(ouv || {}).filter(function (c) { var x = ouv[c]; return x && x.h !== me && t0 - x.t < ATT - 2000 && t0 - x.t > -60000; });
        for (var i = L2.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = L2[i]; L2[i] = L2[j]; L2[j] = tmp; }
        var k = 0;
        var suivant = function () {
          if (fini) { return Promise.resolve(true); }
          if (k >= L2.length) { return Promise.resolve(false); }
          var code = L2[k++];
          return ad.get('tables/' + code + '/meta').then(function (meta) {
            if (!meta || meta.state !== 'lobby' || meta.q !== o.region || (meta.f || 0) !== FN) { return suivant(); }
            var seat = -1;
            return ad.tx('tables/' + code + '/seats', function (cur) {
              // premier appel sans les données du serveur : une proposition, que le serveur refuse s'il a mieux (nouvel appel avec ses données)
              if (cur === null) { seat = 1; return { 1: { uid: me, pseudo: o.pseudo, av: 0 } }; }
              var H = humains(cur); seat = -1;
              if (H.length >= L.PLACES || !H.length) { return undefined; }
              if (H.some(function (x) { return (o.favs || []).indexOf(x.uid) >= 0; })) { return undefined; }
              for (var n = 1; n < L.PLACES; n++) { if (!cur[n]) { seat = n; break; } }
              if (seat < 0) { return undefined; }
              cur[seat] = { uid: me, pseudo: o.pseudo, av: 0 }; return cur;
            }).then(function (ok) { if (ok && seat > 0 && !fini) { assis(code, seat, meta, false); return true; } return suivant(); }, function () { return suivant(); });
          }, function () { return suivant(); });
        };
        return suivant();
      });
    };
    // 2. sinon, une nouvelle table : parcours tiré au sort parmi ceux de la région ; cet appareil la fera tourner
    var ouvrir = function () {
      var course = o.golfs[Math.floor(rnd() * o.golfs.length)]; var code = genCode(rnd); var t0 = ad.now();
      var meta = { host: me, hs: 0, nP: L.PLACES, course: course, state: 'lobby', created: t0, q: o.region }; if (FN) { meta.f = FN; }
      return ad.tx('tables/' + code + '/meta', function (cur) { return cur ? undefined : meta; }).then(function (ok) {
        if (!ok) { return ouvrir(); }
        return ad.set('tables/' + code + '/seats/0', { uid: me, pseudo: o.pseudo, av: 0 }).then(function () {
          return ad.set(OUV + '/' + code, { h: me, c: course, t: t0 });
        }).then(function () { if (!fini) { assis(code, 0, meta, true); } });
      });
    };
    var placer = function () {
      if (fini) { return Promise.resolve(); }
      S.phase = 'recherche'; S.code = ''; S.seat = -1; S.hote = false; S.course = ''; S.humains = []; S.essais++; emit();
      return chercher().then(function (ok) { return ok ? null : ouvrir(); }).catch(function (e) { S.phase = 'erreur'; S.err = String(e && e.message || e); emit(); });
    };
    // la table où j'étais s'est fermée (celui qui l'avait ouverte est parti avant le départ) : je suis replacé tout seul
    var replacer = function () {
      if (fini || occupe) { return; } occupe = true;
      var code = S.code; var seat = S.seat; nettoie(); sansOd();
      var p = !code || S.hote ? Promise.resolve() : ad.remove('tables/' + code + '/seats/' + seat).catch(function () { /* fermée */ });
      p.then(placer).then(function () { occupe = false; }, function () { occupe = false; });
    };
    var partir = function (meta) {
      sansOd(); S.phase = 'depart'; S.meta = meta; S.course = meta.course; var H = humains(S.seats);
      S.humains = H.map(function (x) { return x.pseudo; }); S.uids = H.map(function (x) { return x.uid; }); S.simules = L.PLACES - H.length;
      nettoie(); emit();
    };
    // contrôle régulier (toutes les 0,5 s dans le navigateur ; appelé à la main par les tests avec une horloge simulée)
    var verifier = function () {
      if (fini || S.phase !== 'assis') { return Promise.resolve(); }
      var t0 = ad.now(); S.reste = Math.max(0, S.created + ATT - t0);
      if (S.hote) {
        var H = humains(S.seats);
        if ((t0 >= S.created + ATT || H.length >= L.PLACES) && !S.lance) { S.lance = true; return demarrer(); }
      } else if (t0 > S.created + ATT + L.MORTE) { replacer(); }
      emit(); return Promise.resolve();
    };
    // départ (hôte) : plus personne ne s'assoit, la composition est gardée (signalements), la table quitte la salle d'attente
    var demarrer = function () {
      var code = S.code; var meta2 = null;
      return ad.tx('tables/' + code + '/meta', function (cur) { if (!cur || cur.state !== 'lobby') { return undefined; } meta2 = Object.assign({}, cur, { state: 'playing', started: ad.now() }); return meta2; }).then(function (ok) {
        if (!ok) { S.lance = false; return; }
        return ad.get('tables/' + code + '/seats').then(function (seats) {
          S.seats = seats || {}; var u = {}; humains(seats).forEach(function (x) { u[x.uid] = String(x.pseudo || '').slice(0, 24); });
          return Promise.all([ad.set((FN ? (o.region === L.NAT ? 'nt/' : 'ft/') : 'qt/') + code, Object.assign({ r: o.region, c: meta2.course, t: meta2.started, u: u }, FN ? { f: FN } : {})).catch(function () { /* journal */ }), ad.remove(OUV + '/' + code).catch(function () { /* rien */ })]);
        }).then(function () { if (S.phase !== 'depart') { partir(meta2); } });
      });
    };
    var api = {
      etat: S,
      entrer: function () {
        var p = o.favs ? L.envoyerFavoris(ad, o.favs).catch(function () { /* coffre */ }) : Promise.resolve();
        if (o.auto !== false) { timer = setInterval(verifier, 500); }
        return p.then(placer);
      },
      verifier: verifier,
      // quitter la salle avant le départ : sans conséquence
      quitter: function () {
        fini = true; clearInterval(timer); var code = S.code; var seat = S.seat; var hote = S.hote; var dep = S.phase === 'depart'; nettoie(); sansOd();
        if (!code || dep) { return Promise.resolve(); }
        if (hote) { return Promise.all([ad.set('tables/' + code + '/meta/state', 'ferme').catch(function () { /* fermée */ }), ad.remove(OUV + '/' + code).catch(function () { /* rien */ })]); }
        return ad.remove('tables/' + code + '/seats/' + seat).catch(function () { /* fermée */ });
      },
      // départ affiché : la page part à la table (les écritures « à la déconnexion » de la salle ont déjà été annulées)
      fin: function () { fini = true; clearInterval(timer); nettoie(); }
    };
    return api;
  };

  // ---------- 6. composition des tables : journal et signalements (cadre TEST) ----------
  // compos : { code: { r, c, t, u: { uid: pseudo } } } ; paires de vrais joueurs ensemble à au moins L.SEUIL tables
  L.signalements = function (compos, seuil) {
    seuil = seuil || L.SEUIL; var P = {};
    Object.keys(compos || {}).forEach(function (code) {
      var x = compos[code]; var us = Object.keys((x && x.u) || {}).sort();
      for (var i = 0; i < us.length; i++) { for (var j = i + 1; j < us.length; j++) { var k = us[i] + '|' + us[j]; var e = P[k] = P[k] || { a: us[i], b: us[j], na: x.u[us[i]], nb: x.u[us[j]], n: 0, tables: [] }; e.n++; e.tables.push(code); } }
    });
    return vals(P).filter(function (e) { return e.n >= seuil; }).sort(function (a, b) { return b.n - a.n || String(a.na).localeCompare(String(b.na), 'fr'); });
  };
  L.journal = function (compos) { return Object.keys(compos || {}).map(function (code) { var x = compos[code]; return { code: code, r: x.r, c: x.c, t: x.t, u: vals(x.u) }; }).sort(function (a, b) { return b.t - a.t; }); };
  L.suivreTables = function (cb) { return L.connecter().then(function (ad) { if (!ad) { cb(null); return; } ad.on('qt', function (v) { cb(v || {}); }); }); };

  // ---------- 7. finales régionales (S09) ----------
  // fq/{région}/{uid} : { p, g, s (série : « Recommencer ma finale », TEST), te (« Me qualifier », TEST), t }
  // fc/{région}/{uid}/{s1}/{t1..t4}/{c1|c2} : carte commencée { d, tb, vj }, puis terminée (at, b, bo, n, np, du) ou abandonnée (at, ab)
  L.finalistes = function (region) {
    var v = (L.cache.fq || {})[L.slug(region)] || {}; if (SB.TEST) { return v; }
    var o = {}; Object.keys(v).forEach(function (u) { if (v[u] && !v[u].te) { o[u] = v[u]; } }); return o; // version réelle : « Me qualifier » (TEST) n'est jamais lu
  };
  L.cartesFinale = function (region, uid) {
    var r = L.slug(region); var f = ((L.cache.fq || {})[r] || {})[uid] || {}; var v = (((L.cache.fc || {})[r] || {})[uid] || {})[f.s || 's1'] || {}; var out = [];
    Object.keys(v).forEach(function (t) { Object.keys(v[t] || {}).forEach(function (k) { var x = v[t][k]; if (!x || (x.te && !SB.TEST)) { return; }
      out.push({ id: uid + t + k, n: Number(t.slice(1)), k: Number(k.slice(1)), tb: x.tb, d: x.d, at: x.at, e: x.at == null ? 'cours' : (x.ab ? 'ab' : 'fini'), brut: x.b, bonus: x.bo, net: x.n, nP: x.np, vj: x.vj, du: x.du, te: !!x.te, tr: x.tr, pa: x.pa }); }); });
    return out;
  };
  var suivisF = {};
  L.suivreFinale = function (region, cb) {
    var r = L.slug(region); L.suivre(region, cb); L.cache.fq = L.cache.fq || {}; L.cache.fc = L.cache.fc || {};
    if (!suivisF[r]) {
      suivisF[r] = []; L.connecter().then(function (ad) {
        if (!ad) { return; } var go = function () { suivisF[r].forEach(function (f) { try { f(); } catch (e) { /* page */ } }); };
        ad.on('fq/' + r, function (v) { L.recu['fq/' + r] = 1; L.cache.fq[r] = v || {}; go(); }); ad.on('fc/' + r, function (v) { L.recu['fc/' + r] = 1; L.cache.fc[r] = v || {}; go(); });
      });
    }
    if (cb && suivisF[r].indexOf(cb) < 0) { suivisF[r].push(cb); }
  };
  // finale nationale : ses finalistes viennent des 13 finales régionales, donc les 13 régions sont suivies, plus ses propres cartes.
  // Les nouvelles arrivent par paquets : cb est appelé au plus toutes les 0,3 s.
  var natCbs = null; var natT = null;
  L.suivreNationale = function (cb) {
    var go = function () { if (natT) { return; } natT = setTimeout(function () { natT = null; (natCbs || []).forEach(function (f) { try { f(); } catch (e) { /* page */ } }); }, 300); };
    if (!natCbs) {
      natCbs = []; (SB.regions || []).forEach(function (reg) { L.suivreFinale(reg, go); });
      L.connecter().then(function (ad) {
        if (!ad) { return; }
        ad.on('nq', function (v) { L.recu.nq = 1; L.cache.fq[L.NAT] = v || {}; go(); }); ad.on('nc', function (v) { L.recu.nc = 1; L.cache.fc[L.NAT] = v || {}; go(); });
      });
    }
    if (cb && natCbs.indexOf(cb) < 0) { natCbs.push(cb); }
  };
  // S17 : classement ouvert à la table : lu une seule fois (aucun suivi). Vrai si tout est lu en moins de 8 s ; sinon rien n'est changé.
  L.LIRE_MS = 10000;
  L.lireUneFois = function (quoi, region) {
    var nat = quoi === 'nationale'; var X = L.cache; var P = []; var lu = function (ad, ch, boite, r) { P.push(ad.get(ch).then(function (v) { return [boite, r, v || {}, ch]; })); };
    var tout = L.connecter().then(function (ad) {
      if (!ad) { return false; }
      (nat ? SB.regions : [region]).forEach(function (reg) { var r = L.slug(reg); lu(ad, 'qr/' + r, 'joueurs', r); lu(ad, 'qc/' + r, 'cartes', r); if (quoi !== 'qualif') { lu(ad, 'fq/' + r, 'fq', r); lu(ad, 'fc/' + r, 'fc', r); } });
      if (nat) { lu(ad, 'nq', 'fq', L.NAT); lu(ad, 'nc', 'fc', L.NAT); }
      return Promise.all(P).then(function (T) { return T; });
    }).catch(function () { return false; });
    return Promise.race([tout, new Promise(function (ok) { setTimeout(function () { ok(false); }, L.LIRE_MS); })]).then(function (T) { if (!T) { return false; } T.forEach(function (x) { X[x[0]] = X[x[0]] || {}; X[x[0]][x[1]] = x[2]; L.recu[x[3]] = 1; }); return true; });
  };
  // envoi de mes cartes de finale : la base est mise au niveau de l'appareil (carte commencée, terminée, abandonnée ou rendue).
  // Rappelé à chaque page : une carte abandonnée en fermant la page est ainsi notée à la page suivante.
  // force : inscrire ma fiche de finaliste avant ma première carte (entrée dans la salle d'attente)
  // F : la finale concernée (SB.F régionale, SB.N nationale) ; sans F : les deux
  var envois = {};
  L.finaleSync = function (force, F) {
    if (!F) { return Promise.all([SB.F, SB.N].filter(Boolean).map(function (x) { return L.finaleSync(force, x); })).then(function (T) { return T.some(Boolean); }); }
    var nat = F === SB.N; var X = envois[nat ? 'n' : 'f'] = envois[nat ? 'n' : 'f'] || { envoi: null, encore: false, fiche1: false };
    if (force) { X.fiche1 = true; }
    if (!SB.MULTI) { return Promise.resolve(false); } if (X.envoi) { X.encore = true; return X.envoi; }
    X.envoi = L.inscrire().then(function (ad) {
      var R = F.reg.lire(); var c = SB.compte && SB.compte(); if (!ad || !L.inscrit || !c || (!R.te && !R.cartes.length && !X.fiche1)) { return false; } var ou = nat ? L.NAT : L.inscrit;
      var s = 's' + R.serie; var me = ad.uid(); var fiche = { p: String(c.pseudo || '').slice(0, 24), s: s, t: ad.now() }; if (c.golf) { fiche.g = c.golf; } if (R.te) { fiche.te = true; } if (nat) { fiche.r = L.inscrit; }
      var base = L.ch('c', ou) + '/' + me + '/' + s;
      return ad.set(L.ch('q', ou) + '/' + me, fiche).then(function () { return ad.get(base); }).then(function (v) {
        v = v || {}; var p = Promise.resolve();
        F.reg.cartes().forEach(function (k) {
          var ch = 't' + k.n + '/c' + k.k; var o = (v['t' + k.n] || {})['c' + k.k]; var x = null;
          if (k.e === 'rendue') { if (o && o.at == null && o.tb === k.tb) { p = p.then(function () { return ad.remove(base + '/' + ch); }); v['t' + k.n]['c' + k.k] = null; } return; }
          if (o && (o.at != null || o.tb !== k.tb || k.e === 'cours')) { return; }
          x = { d: o ? o.d : k.d, tb: k.tb, vj: k.vj || 1 }; if (k.te) { x.te = true; }
          if (k.e === 'fini') { Object.assign(x, { at: k.at, b: k.brut, bo: k.bonus, n: k.net, np: k.nP || 6, du: k.du || 0 }, nat ? { tr: k.tr, pa: k.pa } : {}); } else if (k.e === 'ab') { Object.assign(x, { at: k.at, ab: true }); }
          p = p.then(function () { return ad.set(base + '/' + ch, x); });
        });
        return p.then(function () { return true; });
      });
    }).catch(function () { return false; }).then(function (ok) { X.envoi = null; if (X.encore) { X.encore = false; return L.finaleSync(false, F); } return ok; });
    return X.envoi;
  };
  // finalistes de ma région en train de jouer ou en attente (même tour), moi non compris
  var annule = null;
  L.present = function (ad, r, n, e) { var p = L.ch('p', r) + '/' + ad.uid(); if (!annule) { annule = ad.od(p, null); } return ad.set(p, { n: n, e: e }); };
  L.absent = function (ad, r) { if (annule) { annule(); annule = null; } return ad.remove(L.ch('p', r) + '/' + ad.uid()).catch(function () { /* rien */ }); };
  L.compterPresents = function (v, uid, n) { return Object.keys(v || {}).filter(function (u) { return u !== uid && v[u] && v[u].n === n; }).length; };
  L.suivrePresents = function (region, n, cb) { L.connecter().then(function (ad) { if (ad) { ad.on(L.ch('p', L.slug(region)), function (v) { cb(L.compterPresents(v, ad.uid(), typeof n === 'function' ? n() : n)); }); } }); };
  L.suivreTablesFinale = function (cb, F) { return L.connecter().then(function (ad) { if (!ad) { cb(null); return; } ad.on(F && F === SB.N ? 'nt' : 'ft', function (v) { cb(v || {}); }); }); };
  // nombre moyen de vrais joueurs par table de finale (cadre TEST)
  L.moyenne = function (compos) { var T = vals(compos).filter(Boolean); var n = T.reduce(function (s, x) { return s + Object.keys(x.u || {}).length; }, 0); return { tables: T.length, moyenne: T.length ? n / T.length : 0 }; };
  // profil (onglet Favoris) : les vrais joueurs inscrits de ma région sont proposés dans la recherche, avec leur identifiant
  try { if (SB.MULTI && W.location && /[?&]go=profil/.test(W.location.search || '') && SB.compte && SB.compte()) { L.suivre(SB.compte().region); } } catch (e) { /* rien */ }
})(typeof window !== 'undefined' ? window : globalThis);
