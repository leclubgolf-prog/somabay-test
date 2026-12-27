/* SOMABAY WORLD CUP 2027 – page d'une finale : la même pour la finale régionale (Finale.html) et la finale nationale (Nationale.html, S12).
   F : la finale de la page (SB.F ou SB.N) ; ses textes propres sont dans F.tx (finale.js, nationale.js). */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var c = SB.compte(); if (!c) { return; }
  var Q = SB.Q; var nat = SB.PAGE === 'Nationale'; var F = nat ? SB.N : SB.F; var X = F.tx; var L = SB.L; var E = window.GreencutEngine; var esc = SB.esc;
  F.regler(); SB.cadre({}); Q.cadreTest($('test')); F.cadreTest($('testF'));
  $('dates').textContent = F.DATES_TXT; $('duree').textContent = F.DUREE;
  $('regleTable').textContent = SB.MULTI ? 'Vous jouez avec les autres finalistes ' + (nat ? 'des 13 régions, mélangés,' : 'de votre région') + ' au même tour : 6 places, 30 secondes d’attente au plus, les places libres sont tenues par des joueurs simulés. Deux joueurs dont l’un a l’autre en favori ne sont jamais ensemble. Pas de discussion à la table.' : 'Version de secours : vous jouez face à des joueurs simulés, et vos cartes restent sur cet appareil.';
  var golf = F.golf(c.region); var nomG = golf ? golf.nom : ''; var presents = 0; var nS = 0;
  var voir = function (id) { ['pret', 'avant', 'salle'].forEach(function (k) { $(k).classList.toggle('cache', k !== id); }); };
  var conseilHTML = function () { var t = F.conseil(c.region); return t ? '<div class="conseil"><span aria-hidden="true">💡</span><div>' + esc(t) + '</div></div>' : ''; };
  var presentsHTML = function () { var t = SB.MULTI ? F.presentsTxt(presents) : ''; return t ? '<p class="presents">' + esc(t) + '</p>' : ''; };
  var gardeHTML = function () { return '<div class="garde" role="note"><span aria-hidden="true">⚠️ </span>' + esc(F.GARDER) + '</div>'; };
  // ---------- ma situation ----------
  var draw = function () {
    var e = F.etat(); var M = F.moi(); var r = M.r; var C = M.C; var cp = F.compte(); var clos = F.pret(); var h;
    // joueur éliminé ou non qualifié : jamais « jusqu’à ce soir » ; salle d'attente : ni conseil d'horaire, ni nombre de présents
    var suit = clos && e.phase !== 'avant' && (!r || r.hors || r.st === 'a' || (C.topDef && r.st !== 'q'));
    h = '<span class="tag ' + (e.phase === 'tour' ? '' : 'off') + '">' + (!clos || e.phase === 'avant' ? 'Bientôt' : (e.phase === 'tour' ? 'Tour ' + e.n : (e.phase === 'pause' ? 'Entre deux tours' : 'Terminée'))) + '</span>' +
      '<p style="margin:10px 0 4px"><b>' + esc(suit ? F.suivreTxt(r) : cp.txt) + '</b>' + (cp.reste && !suit ? ' ' + esc(cp.reste) : '') + '</p>' +
      '<p style="margin:0 0 4px">' + X.ou(c.region, nomG) + '</p>';
    if (!clos) { h += '<p class="sb-mu" style="margin:0">' + esc(X.quand()) + '</p>'; }
    else if (!r) { var NQ = F.nonQualifie(); h += '<p class="resultat ' + NQ.cl + '">' + esc(NQ.titre) + '</p>' + (NQ.txt ? '<p style="margin:0">' + esc(NQ.txt) + '</p>' : ''); }
    else {
      if (C.topDef || r.hors || r.st === 'a') { h += F.resultatHTML(r); if (!nat && r.st === 'q' && SB.N) { h += '<div class="btns" style="margin:0 0 8px"><a class="btn alt" href="Nationale.html">Ma finale nationale ▶︎</a></div>'; } }
      h += e.phase === 'avant' ? '<p style="margin:0"><b>Vous êtes qualifié.</b> ' + X.depart(C) + '</p>' :
        F.statsHTML(M) + '<p style="margin:8px 0 0">' + Q.statutHTML(r) + '</p><p class="note">' + esc(F.lignesTxt(C)) + '</p>';
    }
    h += clos && r && r.st !== 'a' && !r.hors && !nS ? conseilHTML() + (e.phase === 'tour' ? presentsHTML() : '') : '';
    $('etat').innerHTML = h;
    $('cartes').innerHTML = F.mesCartesHTML() || '<p class="sb-mu" style="margin:0">Aucune carte de finale pour l’instant.</p>';
    if ($('testF').maj) { $('testF').maj(); }
    // boutons
    var P = clos ? F.possible() : { ok: false, motif: 'qualif' }; var b = '';
    if (P.ok) {
      b = '<p style="margin:0">' + (P.deja ? 'Il vous reste <b>une possibilité</b> au tour ' + P.n + '. ' : 'Vous avez <b>deux possibilités</b> au tour ' + P.n + ' : une carte, plus un rejeu si vous le voulez. ') + F.PHRASE + '</p>' +
        gardeHTML() + '<button type="button" class="btn plein" id="go">' + (P.deja ? 'Rejouer ma carte (1 seule fois)' : 'Jouer ma carte du tour ' + P.n) + '</button><p class="note">18 trous, environ ' + F.DUREE + ' minutes, 10 000 jetons offerts.</p>';
    } else {
      var T = { qualif: X.pasPret, pas: e.phase === 'apres' ? X.finie + '.' : 'Seuls les joueurs qualifiés jouent la finale.', avant: 'Le tour 1 ouvre le ' + F.tour(1).date + ' à 0 h (heure de Paris).', pause: 'Le prochain tour n’est pas encore ouvert.', apres: X.finie + '.', abandon: 'Vous n’avez pas terminé de carte sur un tour : la finale s’arrête ici pour vous.', hors: 'Vous n’avez pas passé le cut : la finale s’arrête ici pour vous.',
        cours: 'Une de vos cartes est en cours dans une autre fenêtre. Si vous l’avez fermée, cette carte est perdue.', deux: 'Vos deux possibilités du tour ' + e.n + ' sont utilisées.' + (e.n < F.NB ? ' Rendez-vous au tour ' + (e.n + 1) + ', le ' + F.tour(e.n + 1).date + '.' : '') };
      b = '<p style="margin:0">' + esc(T[P.motif] || '') + '</p>' + (P.motif === 'pas' || P.motif === 'avant' || P.motif === 'qualif' ? '<div class="btns"><a class="btn alt" href="' + (P.motif === 'qualif' ? X.pasPretLien : (P.motif === 'pas' ? X.lienClassement + '">' + F.nonQualifie().bouton : 'Practice.html">Practice')) + '</a></div>' : '');
    }
    $('pret').innerHTML = b; if ($('go')) { $('go').onclick = preparer; }
  };
  // ---------- avant la carte : ce qu'il faut savoir, et l'avertissement du soir (jamais bloquant) ----------
  var preparer = function () {
    var P = F.possible(); if (!P.ok) { draw(); return; } var a = F.alerte();
    $('avant').innerHTML = '<p style="margin:0"><b>Tour ' + P.n + ' · ' + (P.deja ? 'rejeu (1 seule fois)' : 'première carte') + '</b><br>' + esc(nomG) + ' · environ ' + F.DUREE + ' minutes</p>' +
      gardeHTML() + (a ? '<div class="alerte" role="alert">' + esc(a.txt) + '<b>' + esc(a.reste) + '</b></div>' : '') +
      '<button type="button" class="btn plein" id="oui">' + (a ? 'Jouer quand même' : (SB.MULTI ? 'Entrer dans la salle d’attente' : 'Commencer ma carte')) + '</button><div class="btns"><button type="button" class="btn alt plein" id="non">Retour</button></div>';
    voir('avant'); $('non').onclick = function () { voir('pret'); draw(); }; $('oui').onclick = entrer; $('oui').focus();
    try { $('jeu').scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (x) { /* ancien navigateur */ }
  };
  var aTable = function (code, seat) {
    E.courseSave(golf.id); try { localStorage.removeItem('greencut.partie'); localStorage.removeItem('greencut.abandon'); } catch (x) { /* rien */ }
    location.href = code ? 'TableMobile.html?mp=' + code + '&seat=' + seat : 'TableMobile.html';
  };
  // ---------- salle d'attente (site normal) ----------
  var salle = null; var etatS = null; var ad0 = null; var reg = L ? F.slug(c.region) : ''; var stop = '';
  var sec = function (ms) { return '0:' + String(Math.ceil(ms / 1000)).padStart(2, '0'); };
  var montre = function (S) {
    if (etatS && etatS.phase === 'depart') { return; } etatS = S; var b = $('salle'); var H = S.humains || []; var n = H.length;
    var trouve = n <= 1 ? 'Aucun autre finaliste pour l’instant.' : (n - 1) + ' autre' + (n > 2 ? 's' : '') + ' finaliste' + (n > 2 ? 's' : '') + ' trouvé' + (n > 2 ? 's' : '') + ' : ' + esc(H.filter(function (p) { return p !== c.pseudo; }).join(', ')) + '.';
    var liste = '';
    if (nat && n > 1) { // finale nationale : la région de chaque finaliste
      trouve = (n - 1) + ' autre' + (n > 2 ? 's' : '') + ' finaliste' + (n > 2 ? 's' : '') + ' trouvé' + (n > 2 ? 's' : '') + ' :';
      liste = '<ul class="sl-l">' + H.map(function (p, i) { var u = (S.uids || [])[i]; if (u === L.uid) { return ''; } var f = L.finalistes('nationale')[u] || {}; return '<li><b>' + esc(p) + '</b> <span>' + esc(F.nomRegion(f.r)) + '</span></li>'; }).join('') + '</ul>';
    }
    if (S.phase === 'depart') {
      // la carte utilise une possibilité dès le départ de la table
      if (!F.commencer(S.code, n)) { sortir('Le tour ' + nS + ' est terminé : cette table ne peut plus commencer.'); return; }
      b.innerHTML = '<p class="sl-h">C’est parti !</p><p class="sl-g"><span>Tour ' + nS + ' :</span> <b>' + esc(nomG) + '</b></p><p class="sl-n"><b>' + n + ' finaliste' + (n > 1 ? 's' : '') + X.deRegion + '</b> · ' + S.simules + ' place' + (S.simules > 1 ? 's' : '') + ' tenue' + (S.simules > 1 ? 's' : '') + ' par des joueurs simulés</p>' + liste + gardeHTML() + '<p class="note">Ouverture de la table… Bonne carte !</p>';
      setTimeout(function () { if (salle) { salle.fin(); } aTable(S.code, S.seat); }, L.DEPART_MS); return;
    }
    if (S.phase === 'erreur') { b.innerHTML = '<p class="err">Connexion impossible pour le moment : réessayez dans un instant.</p><div class="btns"><button type="button" class="btn alt" id="slx">Retour</button></div>'; $('slx').onclick = function () { sortir(); }; return; }
    var ms = S.phase === 'assis' ? S.reste : F.ATTENTE;
    b.innerHTML = '<p class="sl-h"><span class="sl-sp" aria-hidden="true"></span>' + X.recherche + '</p>' +
      '<p class="sl-c" aria-label="Départ dans ' + Math.ceil(ms / 1000) + ' secondes au plus">' + sec(ms) + '</p><p class="sl-n">' + trouve + '</p>' + liste +
      '<p class="sl-g"><span>Tour ' + nS + ' :</span> <b>' + esc(nomG) + '</b></p>' + gardeHTML() +
      '<p class="note">6 places par table. À la fin du compte à rebours, ou dès que la table est pleine, les places libres sont tenues par des joueurs simulés.</p>' +
      '<div class="btns"><button type="button" class="btn alt" id="slx">Quitter la salle d’attente</button></div><p class="note">Vous pouvez partir avant le départ : vous gardez votre possibilité.</p>';
    $('slx').onclick = function () { sortir(); };
  };
  var sortir = function (msg) {
    var s = salle; salle = null; etatS = null; nS = 0; if (s) { s.quitter(); } if (ad0) { L.absent(ad0, reg); } voir('pret'); draw();
    if (msg) { $('pret').insertAdjacentHTML('afterbegin', '<p class="err" role="alert">' + esc(msg) + '</p>'); }
  };
  addEventListener('pagehide', function () { if (nS && !(etatS && etatS.phase === 'depart')) { if (salle) { salle.quitter(); } if (ad0) { L.absent(ad0, reg); } } });
  var entrer = function () {
    var P = F.possible(); if (!P.ok) { voir('pret'); draw(); return; }
    if (!SB.MULTI) { if (F.commencer('', 1)) { aTable('', 0); } return; }
    nS = P.n; etatS = null; draw(); voir('salle'); montre({ phase: 'recherche', humains: [c.pseudo] }); var essai = {}; stop = essai;
    F.sync(true).then(function () { return L.connecter(); }).then(function (ad) {
      if (!ad || !L.inscrit) { montre({ phase: 'erreur', humains: [] }); return; }
      ad0 = ad;
      return L.present(ad, reg, P.n, 'attente').then(function () { return Promise.all((nat ? SB.regions : [c.region]).map(function (x) { var s = L.slug(x); return ad.get('qr/' + s).then(function (v) { L.cache.joueurs[s] = v || {}; }); })); }).then(function () {
        if (!nS || stop !== essai) { return; }
        salle = L.salle(ad, { region: reg, golfs: [golf.id], pseudo: c.pseudo, favs: L.favoris(nat ? SB.regions : c.region), att: window.SB_TEST_ATTENTE || F.ATTENTE, finale: P.n }, montre); salle.entrer();
      });
    }).catch(function () { montre({ phase: 'erreur', humains: [] }); });
  };
  draw();
  var calme = function () { return !nS && $('avant').classList.contains('cache'); };
  if (SB.MULTI && L) {
    F.sync(); F.suivre(c.region, function () { if (calme()) { draw(); } });
    L.suivrePresents(reg, function () { return F.etat().n; }, function (n) { presents = n; if (calme()) { draw(); } });
  }
  // temps restant, passage d'un tour au suivant (heure de Paris)
  setInterval(function () {
    if (nS && !(etatS && etatS.phase === 'depart') && F.etat().n + F.etat().phase !== nS + 'tour') { sortir('Le tour ' + nS + ' est terminé (23 h 59, heure de Paris) : vous avez quitté la salle d’attente.'); return; }
    if (calme()) { F.regler(); draw(); }
  }, 10000);
})();
