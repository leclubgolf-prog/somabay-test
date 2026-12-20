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
  // Étapes suivantes (mois seulement pour l'instant)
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
