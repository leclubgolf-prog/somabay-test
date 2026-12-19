/* SOMABAY - vraies fiches des 18 trous (par, distance, index), à remplir quand Cédric les fournit.
   Emplacement prévu pour les 13 parcours des finales régionales et Golf de Belle Dune (finale nationale).
   Tant qu'une fiche vaut null, le parcours utilise la fiche de démonstration (par 72), signalée au joueur.

   Format d'une fiche (18 valeurs par ligne, trou 1 à trou 18) :
   'sb-golf-de-belle-dune': {
     tee: 'départs jaunes',                          // repère affiché sous le nom du parcours
     pars: [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 5, 4],
     m:    [350, 330, 150, 470, 360, 340, 160, 370, 480, 350, 140, 360, 460, 380, 330, 170, 490, 370], // distances en mètres
     idx:  [7, 11, 17, 3, 1, 9, 15, 5, 13, 8, 18, 4, 2, 10, 12, 16, 6, 14]                               // index (1 à 18, chacun une fois)
   },
   Le test outils/somabay/test_somabay.py vérifie chaque fiche remplie (18 trous, index 1 à 18 sans doublon). */
window.SB_FICHES = {
  // UGOLF Mionnay · finale régionale (Auvergne-Rhône-Alpes)
  'sb-ugolf-mionnay': null,
  // Country Club Norges Golf Dijon Bourgogne · finale régionale (Bourgogne-Franche-Comté)
  'sb-country-club-norges-golf-dijon-bourgogne': null,
  // Golf de Saint-Cast Côte d’Emeraude · finale régionale (Bretagne)
  'sb-golf-de-saint-cast-cote-demeraude': null,
  // Golf d'Orléans Limère · finale régionale (Centre-Val de Loire)
  'sb-golf-d-orleans-limere': null,
  // Le Golf du Kempferhof · finale régionale (Grand Est)
  'sb-le-golf-du-kempferhof': null,
  // Golf de Dunkerque · finale régionale (Hauts-de-France)
  'sb-golf-de-dunkerque': null,
  // UGOLF Ozoir La Ferriere · finale régionale (Île-de-France)
  'sb-ugolf-ozoir-la-ferriere': null,
  // Golf PGA France du Vaudreuil · finale régionale (Normandie)
  'sb-golf-pga-france-du-vaudreuil': null,
  // UGOLF Lacanau · finale régionale (Nouvelle-Aquitaine)
  'sb-ugolf-lacanau': null,
  // Golf Club de La Barouge 1956 · finale régionale (Occitanie)
  'sb-golf-club-de-la-barouge-1956': null,
  // Golf Bourbon La Réunion · finale régionale (Outre-Mer)
  'sb-golf-bourbon-la-reunion': null,
  // Golf Bluegreen La Domangère · finale régionale (Pays de la Loire)
  'sb-golf-bluegreen-la-domangere': null,
  // Frégate Golf Club · finale régionale (Provence-Alpes-Côte d'Azur)
  'sb-fregate-golf-club': null,
  // Golf de Belle Dune · finale nationale (Hauts-de-France)
  'sb-golf-de-belle-dune': null
};
