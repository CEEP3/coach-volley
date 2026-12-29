// Les formules d'abonnement de Coach volley (affichées par tarifs.html et compte.html).
// Les mêmes identifiants, prix et durées d'essai sont dans serveur/pb_hooks/coach-volley_serveur.js : changer les deux ensemble.
window.FORMULES = [
 {
  "id": "decouverte",
  "nom": "Découverte",
  "pour": "L'entraîneur bénévole qui veut essayer, ou un petit groupe loisir",
  "prixMois": 0,
  "prixAn": 0,
  "essaiJours": 0,
  "points": [
   "Les 38 exercices par poste et par thème, avec fiches complètes",
   "Les 12 séances clés en main et le générateur de séance (60, 90, 120 min)",
   "L'ardoise tactique 4-2 : réception, défense, couverture, adversaire",
   "1 équipe et jusqu'à 14 joueurs, équipes d'entraînement équilibrées",
   "Fonctionne sans internet, données gardées sur la tablette, sauvegarde en fichier"
  ],
  "aVenir": [],
  "misEnAvant": false
 },
 {
  "id": "entraineur",
  "nom": "Entraîneur",
  "pour": "L'entraîneur d'une ou deux équipes (seniors, jeunes, loisir) qui prépare chaque semaine",
  "prixMois": 4,
  "prixAn": 36,
  "essaiJours": 30,
  "points": [
   "Tout Découverte, sans limite d'équipes ni de joueurs",
   "Séances types personnelles illimitées",
   "Compte Coach volley : retrouver ses données sur la tablette, le téléphone et l'ordinateur",
   "Toujours utilisable sans internet au gymnase"
  ],
  "aVenir": [
   "Synchronisation automatique entre appareils",
   "Présences aux entraînements et suivi par joueur",
   "Exercices personnels (créer ses propres fiches)",
   "Séance imprimable ou en PDF à partager"
  ],
  "misEnAvant": true
 },
 {
  "id": "club",
  "nom": "Club",
  "pour": "L'association qui veut que tous ses entraîneurs partagent séances, équipes et méthode",
  "prixMois": 15,
  "prixAn": 120,
  "essaiJours": 30,
  "points": [
   "Tout Entraîneur pour 10 entraîneurs du club",
   "Jusqu'à 15 équipes (jeunes, seniors, loisir)",
   "Un responsable technique qui invite les entraîneurs",
   "Remise de 20 % pour les clubs affiliés FFVB et les associations"
  ],
  "aVenir": [
   "Bibliothèque de séances et d'exercices commune au club",
   "Partage d'une équipe entre l'entraîneur et son adjoint",
   "Planning de saison (cycles, matchs) partagé",
   "Tableau de bord du responsable technique (séances faites, présences)"
  ],
  "misEnAvant": false
 },
 {
  "id": "structure",
  "nom": "Structure",
  "pour": "Les clubs de haut niveau régional ou national, pôles, comités et centres de formation",
  "prixMois": 39,
  "prixAn": 350,
  "essaiJours": 30,
  "points": [
   "Tout Club, entraîneurs et équipes illimités",
   "Accompagnement à la mise en place (import des effectifs, séances du club)",
   "Réponse prioritaire aux demandes d'amélioration"
  ],
  "aVenir": [
   "Ardoise et placements en 5-1 (avec pointu)",
   "Statistiques de match simples (service, réception, attaque, bloc) au bord du terrain",
   "Plans de jeu par adversaire",
   "Export des données (tableur) pour le staff"
  ],
  "misEnAvant": false
 }
];
