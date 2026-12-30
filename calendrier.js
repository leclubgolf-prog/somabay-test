/* SOMABAY WORLD CUP 2027 – calendrier de la compétition (un seul fichier à changer pour déplacer les dates).
   Toutes les dates sont en heure de Paris : +02:00 l'été (heure d'été, d'avril à octobre), +01:00 l'hiver.
   Décision de Cédric du 20/12/2026 (étape 2a) : qualifications du 1er avril 2027 à 0 h au 31 août 2027 à 23 h 59, heure de Paris.
   Plus tard, l'administrateur pourra régler ces dates ici sans toucher au reste du jeu. */
window.SB_CALENDRIER = {
  // Qualifications (étape 2) : début et fin, comprises
  qualifDebut: '2027-04-01T00:00:00+02:00',
  qualifFin: '2027-08-31T23:59:59+02:00',
  // Textes affichés (toujours avec « heure de Paris »)
  qualifDebutTxt: '1er avril 2027 à 0 h',
  qualifFinTxt: '31 août 2027 à 23 h 59',
  // Finales régionales (étape 3, S09, décisions 20 et 21 du 22/12/2026) : les 13 finales en même temps, un tour par jour.
  // Chaque tour est ouvert de 0 h à 23 h 59, heure de Paris, sauf le tour 3 : 0 h 15, après la vérification du cut (Cédric, 29/12/2026, S19). Changer un jour ici suffit : les textes des écrans suivent.
  finaleTours: ['2027-09-16', '2027-09-17', '2027-09-18', '2027-09-19'],
  finaleOuvertures: { 3: '0:15' }, // tours qui n'ouvrent pas à 0 h (heure de Paris)
  // Parcours de la finale : celui en jaune dans la liste des golfs. Pour en changer un : { 'Bretagne': 'identifiant du golf (golfs.js)' }
  finaleParcours: {},
  finaleTop: 5,                 // après le dernier tour : les 5 premiers et ex æquo vont en finale nationale
  finaleAttente: 30,            // salle d'attente des finales : durée au plus, en secondes (à revoir après les tests de Cédric)
  finaleConseilDe: 18,          // créneau conseillé pour croiser plus de vrais joueurs : de 18 h…
  finaleConseilA: 21,           // … à 21 h (heure de Paris)
  finaleConseilJusqua: 18,      // ce conseil n'est affiché qu'avant cette heure (Paris), les jours de finale et la veille
  finaleConseilSauf: ['Outre-Mer'], // régions où ce conseil n'est pas affiché (décalage horaire)
  finaleDuree: 25,              // durée d'une carte de 18 trous, en minutes (affichée avant chaque carte)
  verifMinutes: 15,             // après minuit : une carte retardée par le réseau peut encore arriver ; ensuite les résultats ne changent plus (accord du 29/12/2026)
  finaleAlerte: '23:15',        // à partir de cette heure (Paris), avertissement avant de lancer une carte, jamais bloquant
  // Finale nationale (étape 4, S12, décision 23 du 26/12/2026) : du jeudi 14 au dimanche 17 octobre 2027, au Golf de Belle Dune, sans cut.
  // Durée d'attente, conseil d'horaire, durée d'une carte et avertissement du soir : les mêmes réglages que les finales régionales, ci-dessus.
  nationaleTours: ['2027-10-14', '2027-10-15', '2027-10-16', '2027-10-17'],
  nationaleParcours: '',        // vide : Golf de Belle Dune (golfs.js) ; sinon, identifiant d'un golf
  nationaleTop: 2,              // après le dernier tour : les 2 premiers sont invités à la finale internationale
  // Règlement : la mention « Texte provisoire » reste affichée tant que ce réglage est à false. Le passer à true le jour où le règlement définitif est publié
  reglementDefinitifPublie: false,
  // Mois affichés dans les étapes
  finalesRegionales: 'septembre 2027',
  finaleNationale: 'octobre 2027',
  finaleEgypte: 'décembre 2027',
  // Qualifiés de chaque région : Top 50 et ex æquo, ou Top 25 et ex æquo si la région compte moins de 50 inscrits
  top: 50,
  topPetiteRegion: 25,
  seuilPetiteRegion: 50,
  // Cartes qui comptent : les 4 meilleures au net
  cartesComptees: 4
};
