/* SOMABAY WORLD CUP 2027 – page d'une finale : la même pour la finale régionale (Finale.html) et la finale nationale (Nationale.html, S12).
   F : la finale de la page (SB.F ou SB.N) ; ses textes propres sont dans F.tx (finale.js, nationale.js). */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var c = SB.compte(); if (!c) { return; }
  var Q = SB.Q; var nat = SB.PAGE === 'Nationale'; var F = nat ? SB.N : SB.F; var X = F.tx; var L = SB.L; var E = window.GreencutEngine; var esc = SB.esc;
  F.regler(); SB.cadre({}); Q.cadreTest($('test')); F.cadreTest($('testF')); var charge = function () { return F.pret() ? SB.charge(nat ? 'nationale' : 'finale') : 'ok'; }; var chV = charge();
  var golf = F.golf(c.region); var nomG = golf ? golf.nom : ''; var presents = 0; var nS = 0;
  $('but').textContent = (nat ? 'Au ' + nomG : c.region + ' : ' + nomG) + '. ' + F.DATES_TXT.charAt(0).toUpperCase() + F.DATES_TXT.slice(1) + '.';
  // S15 : 3 idées, puis des questions à ouvrir ; les avertissements restent toujours visibles au-dessus (voir draw)
  $('idees').innerHTML = SB.idees([['encore', 'Une carte par jour', 'Un seul rejeu possible : la meilleure des deux compte.'],
    nat ? ['continue', 'Pas de cut', 'Avec une carte à chaque tour, vous jouez les 4 tours.'] : ['descend', 'Passez le cut', 'Après le tour 2, la moitié des joueurs continue.'],
    nat ? ['coupe', 'Visez le Top 2', 'Il invite à la finale internationale en Égypte, après vérification de l’identité.'] : ['coupe', 'Visez le Top 5', 'Il ouvre la finale nationale, au Golf de Belle Dune.']]);
  $('questions').innerHTML = SB.questions([['Que se passe-t-il si je quitte ?', 'Page fermée, réseau perdu ou téléphone en veille : la carte est abandonnée. Elle utilise une de vos deux possibilités du jour. Si la partie s’arrête alors que vous étiez encore là, elle vous est rendue.'],
    ['Contre qui je joue ?', SB.MULTI ? 'D’autres finalistes ' + (nat ? 'des 13 régions, mélangés,' : 'de votre région,') + ' au même tour. 6 places par table, 30 secondes d’attente au plus. Des joueurs simulés prennent les places libres. Deux joueurs dont l’un a l’autre en favori ne sont jamais ensemble. Pas de discussion à la table.' : 'Version de secours : vous jouez face à des joueurs simulés, et vos cartes restent sur cet appareil.', 'regleTable'],
    ['Et en cas d’égalité ?', nat ? 'Le classement est au net. Une égalité sur les 3 premières places après le tour 4 est départagée au total brut, puis sur les derniers trous du tour 4. Les autres places restent ex æquo.' : 'Les ex æquo sont gardés, au cut comme au Top 5.']]
    .concat(nat ? [['Que se passe-t-il si un invité renonce ?', 'Si l’un des 2 premiers renonce ou si son identité n’est pas confirmée, le 3e est invité à sa place.']] : [], [SB.JETONS_Q]));
  // salle d'attente : pas de barre en bas (S15)
  var voir = function (id) { ['pret', 'avant', 'salle'].forEach(function (k) { $(k).classList.toggle('cache', k !== id); }); document.body.classList.toggle('sb-attente', id === 'salle'); };
  var conseilHTML = function () { var t = F.conseil(c.region); return t ? '<div class="conseil"><span aria-hidden="true">💡</span><div>' + esc(t) + '</div></div>' : ''; };
  var presentsHTML = function () { var t = SB.MULTI ? F.presentsTxt(presents) : ''; return t ? '<p class="presents">' + esc(t) + '</p>' : ''; };
  var gardeHTML = function () { return '<div class="garde" role="note"><span aria-hidden="true">⚠️ </span>' + esc(F.GARDER) + '</div>'; };
  // ---------- ma situation ----------
  var draw = function () {
    var ch = charge(); if (ch !== chV) { chV = ch; if (ch === 'ok') { F.cadreTest($('testF')); } } // boutons de test : redessinés une fois toutes les données reçues
    var e = F.etat(); var cp = F.compte(); var clos = F.pret(); var h; var tour = clos && e.phase === 'tour';
    // S18 : tant qu'une donnée manque, ni rang, ni total, ni ligne, ni « non qualifié »
    if (ch !== 'ok') {
      $('t2').textContent = e.phase === 'avant' ? 'Bientôt' : (tour ? 'Tour ' + e.n + ' en cours' : (e.phase === 'pause' ? 'Entre deux tours' : 'Finale terminée')); $('compte').textContent = '';
      $('etat').innerHTML = '<h2>Ma position</h2>' + SB.chargeHTML(ch); $('blocCartes').classList.add('cache'); $('pret').innerHTML = ch === 'attente' ? SB.chargeHTML(ch) : '<p style="margin:0">Vous pourrez jouer dès que la connexion revient.</p>'; return;
    }
    var M = F.moi(); var r = M.r; var C = M.C;
    // joueur éliminé ou non qualifié : jamais « jusqu’à ce soir » ; salle d'attente : ni conseil d'horaire, ni nombre de présents
    var suit = clos && e.phase !== 'avant' && (!r || r.hors || r.st === 'a' || (C.topDef && r.st !== 'q'));
    var joue = tour && r && !suit; // il joue ce tour
    $('t2').textContent = joue ? 'Tour ' + e.n + ' · jusqu’à ce soir 23 h 59' : (!clos || e.phase === 'avant' ? 'Bientôt' : (tour ? 'Tour ' + e.n + ' en cours' : (e.phase === 'pause' ? (F.cutTxtVerif() ? 'Tour ' + (e.n + 1) : 'Entre deux tours') : 'Finale terminée')));
    $('compte').innerHTML = joue ? 'Heure de Paris. ' + esc(cp.reste) : esc(suit ? F.suivreTxt(r) : cp.txt) + (cp.reste && !suit ? ' ' + esc(cp.reste) : '');
    document.querySelector('.deux').classList.toggle('fini', !!(clos && r && e.phase === 'apres')); // finale terminée : le résultat d'abord
    // ma position
    h = '<h2>Ma position' + (r && clos && e.phase !== 'avant' ? ' ' + Q.statutHTML(r) : '') + '</h2>';
    if (!clos) { h += '<p class="sb-mu" style="margin:6px 0">' + esc(X.quand()) + '</p>'; }
    else if (!r) { var NQ = F.nonQualifie(); h += '<p class="resultat ' + NQ.cl + '">' + esc(NQ.titre) + '</p>' + (NQ.txt ? '<p style="margin:0 0 6px">' + esc(NQ.txt) + '</p>' : ''); }
    else {
      if (C.topDef || r.hors || r.st === 'a') { h += F.resultatHTML(r); if (!nat && r.st === 'q' && SB.N && SB.N.pret()) { h += '<div class="btns" style="margin:0 0 8px"><a class="btn alt" href="Nationale.html">Ma finale nationale</a></div>'; } }
      h += e.phase === 'avant' ? '<p style="margin:6px 0"><b>Vous êtes qualifié.</b> ' + X.depart(C) + '</p>' :
        (r.st !== 'a' && !r.b.some(Boolean) ? '<p class="sb-mu" style="margin:6px 0">Elle s’affichera après votre première carte.</p>' : F.statsHTML(M)) + '<p class="note">' + esc(F.maLigneTxt(M)) + '</p>';
    }
    $('etat').innerHTML = h + (clos && e.phase !== 'avant' ? '<div class="btns"><a class="btn alt plein" href="' + X.lienClassement + '">' + (r ? 'Voir le classement' : F.nonQualifie().bouton) + '</a></div>' : '');
    var K = F.mesCartesHTML(); $('cartes').innerHTML = K; $('nbCartes').textContent = String((K.match(/<li/g) || []).length); $('blocCartes').classList.toggle('cache', !K);
    if ($('testF') && $('testF').maj) { $('testF').maj(); }
    // boutons, et phrases toujours visibles
    var P = clos ? F.possible() : { ok: false, motif: 'qualif' }; var b = '';
    // « Sans carte terminée ce soir… » : tant qu'aucune carte n'est terminée ce jour-là, même si une carte a été abandonnée (décision 24)
    var elim = joue && !F.meilleure(F.reg.cartes(), e.n) ? '<p class="elimine"><b>' + F.ELIMINE + '</b></p>' : '';
    var al = joue && P.ok ? F.alerte() : null;
    if (P.ok) {
      b = (P.deja ? '<p style="margin:0 0 8px"><b>Il vous reste une possibilité</b> au tour ' + P.n + '. ' + F.PHRASE + '</p>' : '') + '<div class="garde" role="note">' + F.GARDER_COURT + '</div>' +
        (al ? '<div class="alerte" role="alert">' + esc(al.txt) + '<b>' + esc(al.reste) + '</b></div>' : '') +
        '<button type="button" class="btn plein" id="go">' + (P.deja ? 'Rejouer ma carte (1 seule fois)' : 'Jouer ma carte') + '</button>' + elim + '<p class="note">18 trous, environ ' + F.DUREE + ' minutes, 10 000 jetons offerts.</p>';
    } else {
      var T = { qualif: X.pasPret, pas: e.phase === 'apres' ? X.finie + '.' : 'Seuls les joueurs qualifiés jouent la finale.', avant: 'Le tour 1 ouvre le ' + F.tour(1).date + ' à 0 h (heure de Paris).', pause: F.cutTxtVerif() ? '' : 'Le prochain tour n’est pas encore ouvert.', apres: X.finie + '.', abandon: 'Vous n’avez pas terminé de carte sur un tour : la finale s’arrête ici pour vous.', hors: 'Vous n’avez pas passé le cut : la finale s’arrête ici pour vous.',
        cours: 'Une de vos cartes est en cours dans une autre fenêtre. Si vous l’avez fermée, cette carte est perdue.', deux: 'Vos deux possibilités du tour ' + e.n + ' sont utilisées.' + (e.n < F.NB && !elim ? ' Rendez-vous au tour ' + (e.n + 1) + ', le ' + F.tour(e.n + 1).date + (F.tour(e.n + 1).tard ? ' à ' + F.tour(e.n + 1).ouvre + ' (heure de Paris)' : '') + '.' : '') };
      if (P.motif === 'pause' && F.cutTxtVerif() && r && !(r.ab && r.ab < F.CUT_APRES)) { b = '<button type="button" class="btn plein" id="attendCut" disabled>Jouer ma carte</button>'; } // S19 : bloqué jusqu'à 0 h 15 ; la phrase est juste au-dessus
      else { b = (P.motif === 'apres' || P.motif === 'abandon' || P.motif === 'hors' || (P.motif === 'pas' && e.phase === 'apres') ? '' : '<p style="margin:0">' + esc(T[P.motif] || '') + '</p>') + elim + (P.motif === 'pas' || P.motif === 'avant' || P.motif === 'qualif' ? '<div class="btns"><a class="btn alt" href="' + (P.motif === 'qualif' ? X.pasPretLien : 'Practice.html">Practice') + '</a></div>' : ''); }
    }
    b += clos && r && r.st !== 'a' && !r.hors && !nS && !F.cutTxtVerif() ? conseilHTML() + (e.phase === 'tour' ? presentsHTML() : '') : '';
    var act = document.activeElement && document.activeElement.id === 'go'; $('pret').innerHTML = b; if ($('go')) { $('go').onclick = preparer; if (act) { $('go').focus(); } } SB.nav.maj();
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
        salle = L.salle(ad, { region: reg, golfs: [golf.id], pseudo: c.pseudo, favs: L.favoris(nat ? SB.regions : c.region), att: (SB.TEST && window.SB_TEST_ATTENTE) || F.ATTENTE, finale: P.n }, montre); salle.entrer();
      });
    }).catch(function () { montre({ phase: 'erreur', humains: [] }); });
  };
  draw(); addEventListener('sb-charge', function () { if (calme()) { draw(); } });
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
