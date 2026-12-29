// Les formules de Coach volley (tarifs.html, compte.html). D'après l'analyse de marché (site/MARCHE.md).
// prixMois 0 avec prixAn > 0 : à la saison seulement. prixAn null : sur devis.
// Mêmes identifiants et durées dans serveur/pb_hooks/coach-volley_serveur.js : changer les deux ensemble.
window.LANCEMENT = { fin: '2027-08-31', texte: "Lancement : tout est gratuit jusqu'au 31 août 2027", fondateurs: 100, prixFondateur: 25 };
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
   "L'ardoise tactique 4-2 complète : le ballon guide l'équipe en réception, défense et couverture, adversaire affiché",
   "1 équipe et jusqu'à 14 joueurs, équipes d'entraînement équilibrées",
   "Fonctionne sans internet, données gardées sur la tablette, sauvegarde en fichier"
  ],
  "aVenir": [
   "3 situations d'ardoise personnelles enregistrées"
  ],
  "misEnAvant": false
 },
 {
  "id": "entraineur",
  "nom": "Entraîneur",
  "pour": "L'entraîneur d'une ou deux équipes (seniors, jeunes, loisir) qui prépare chaque semaine",
  "prixMois": 4,
  "prixAn": 35,
  "essaiJours": 30,
  "points": [
   "Tout Découverte, sans limite d'équipes ni de joueurs",
   "Séances types personnelles illimitées",
   "Compte Coach volley : retrouver ses données sur la tablette, le téléphone et l'ordinateur",
   "Mensuel mis en pause en juillet-août",
   "Toujours utilisable sans internet au gymnase",
   "Ardoise et replacements en 5-1 : passeur, pointu, libéro, les 6 rotations (ouverte à tous pendant le lancement)"
  ],
  "aVenir": [
   "Situations d'ardoise personnelles illimitées et partage en image ou en lien",
   "Synchronisation automatique entre appareils",
   "Exercices personnels (créer ses propres fiches)",
   "Séance imprimable ou en PDF à partager"
  ],
  "misEnAvant": true
 },
 {
  "id": "club",
  "nom": "Club",
  "pour": "L'association qui veut que tous ses entraîneurs partagent séances, équipes et méthode",
  "prixMois": 0,
  "prixAn": 99,
  "essaiJours": 30,
  "points": [
   "Tout Entraîneur pour 10 entraîneurs du club",
   "Jusqu'à 15 équipes (jeunes, seniors, loisir)",
   "Espace club : le responsable technique invite les entraîneurs par lien",
   "Joueurs classés par équipe, déplacés en un geste",
   "Convocations aux matchs et entraînements : un lien à partager, les joueurs répondent sans compte",
   "Paiement à la saison, facture au nom de l'association",
   "Petits clubs (moins de 50 licenciés) : 69 € la saison"
  ],
  "aVenir": [
   "Bibliothèque de séances et d'exercices commune au club",
   "Partage d'une équipe entre l'entraîneur et son adjoint",
   "Planning de saison (cycles, matchs) partagé",
   "Joueurs du club directement dans l'appli de chaque entraîneur",
   "Tableau de bord du responsable technique (séances faites)"
  ],
  "misEnAvant": false
 },
 {
  "id": "structure",
  "nom": "Structure",
  "pour": "Clubs de haut niveau, pôles, comités et centres de formation : partenaires de développement",
  "prixMois": null,
  "prixAn": null,
  "essaiJours": 30,
  "points": [
   "Tout Club, entraîneurs et équipes illimités",
   "Accompagnement à la mise en place (import des effectifs, séances du club)",
   "Réponse prioritaire aux demandes d'amélioration",
   "Prix sur devis"
  ],
  "aVenir": [
   "Statistiques de match simples (service, réception, attaque, bloc) au bord du terrain",
   "Plans de jeu par adversaire",
   "Export des données (tableur) pour le staff"
  ],
  "misEnAvant": false
 }
];
