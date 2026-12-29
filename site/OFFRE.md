# Offre Coach volley : analyse de l'appli et formules pour les clubs

> Analyse écrite par le développeur d'applications du studio (29/12/2026). Le site vitrine (`site/`) reprend ces formules dans `formules.js`.

```json
[
  {"id":"decouverte","nom":"Découverte","pour":"L'entraîneur bénévole qui veut essayer, ou un petit groupe loisir","prixMois":0,"prixAn":0,"essaiJours":0,
   "points":["Les 38 exercices par poste et par thème, avec fiches complètes","Les 12 séances clés en main et le générateur de séance (60, 90, 120 min)","L'ardoise tactique 4-2 : réception, défense, couverture, adversaire","1 équipe et jusqu'à 14 joueurs, équipes d'entraînement équilibrées","Fonctionne sans internet, données gardées sur la tablette, sauvegarde en fichier"],
   "aVenir":[],"misEnAvant":false},
  {"id":"entraineur","nom":"Entraîneur","pour":"L'entraîneur d'une ou deux équipes (seniors, jeunes, loisir) qui prépare chaque semaine","prixMois":4,"prixAn":36,"essaiJours":30,
   "points":["Tout Découverte, sans limite d'équipes ni de joueurs","Séances types personnelles illimitées","Compte Coach volley : retrouver ses données sur la tablette, le téléphone et l'ordinateur","Toujours utilisable sans internet au gymnase"],
   "aVenir":["Synchronisation automatique entre appareils","Présences aux entraînements et suivi par joueur","Exercices personnels (créer ses propres fiches)","Séance imprimable ou en PDF à partager"],"misEnAvant":true},
  {"id":"club","nom":"Club","pour":"L'association qui veut que tous ses entraîneurs partagent séances, équipes et méthode","prixMois":15,"prixAn":120,"essaiJours":30,
   "points":["Tout Entraîneur pour 10 entraîneurs du club","Jusqu'à 15 équipes (jeunes, seniors, loisir)","Un responsable technique qui invite les entraîneurs","Remise de 20 % pour les clubs affiliés FFVB et les associations"],
   "aVenir":["Bibliothèque de séances et d'exercices commune au club","Partage d'une équipe entre l'entraîneur et son adjoint","Planning de saison (cycles, matchs) partagé","Tableau de bord du responsable technique (séances faites, présences)"],"misEnAvant":false},
  {"id":"structure","nom":"Structure","pour":"Les clubs de haut niveau régional ou national, pôles, comités et centres de formation","prixMois":39,"prixAn":350,"essaiJours":30,
   "points":["Tout Club, entraîneurs et équipes illimités","Accompagnement à la mise en place (import des effectifs, séances du club)","Réponse prioritaire aux demandes d'amélioration"],
   "aVenir":["Ardoise et placements en 5-1 (avec pointu)","Statistiques de match simples (service, réception, attaque, bloc) au bord du terrain","Plans de jeu par adversaire","Export des données (tableur) pour le staff"],"misEnAvant":false}
]
```

Prix TTC indicatifs, à confirmer quand le patron du studio aura un statut pour vendre. L'abonnement annuel correspond à
une saison (septembre à juin) : il coûte environ 9 mois, soit 2 à 3 mois offerts par rapport au mensuel.

---

## 1. Ce que l'appli fait aujourd'hui (lecture de `index.html`, version `coach-volley-v9`)

Une seule page HTML/JS (892 lignes), 4 onglets, aucun serveur, données dans `localStorage` (clé `coach-volley-v1`).

| Onglet | Ce qui existe vraiment |
|---|---|
| **Exercices** | 38 exercices écrits (id 1 à 38) : nom, postes (P, R4, C, L), thème (10 thèmes : échauffement, passe, réception, attaque, bloc, défense, service, transition, placement, jeu), durée, nombre de joueurs, niveau (débutant/intermédiaire/confirmé), matériel, but, déroulé, points clés, variante. Filtre en touchant les postes sur un mini-terrain, modes « au moins un poste » / « tous ensemble » (exercices combinés). Certains exercices ont une **animation pas à pas sur l'ardoise** (bouton qui ouvre l'exercice sur le terrain). |
| **Séance** | 12 séances clés en main (réception/side-out, attaque, bloc-défense, transition, placements 4-2, spécial passeurs, service, reprise, veille de match, express, petit effectif, 2 h) avec barre de répartition par thème et points clés. Générateur 60/90/120 min selon les postes choisis (échauffement, technique par poste, combinés, jeu). Réordonner, retirer, choisir l'équipe, enregistrer comme « séance type » personnelle. Minutage cumulé (0′, 10′, 18′…). |
| **Ardoise** | Terrain SVG plein écran, pions déplaçables au doigt, ballon. Mode « le ballon guide l'équipe » : replacement automatique (réception, défense, couverture, ombre du bloc, flèches de déplacement). Libéro ou central arrière. Adversaire affichable (5-1 avec pointu, 4-2, passe au centre) avec ses joueurs. Situations prédéfinies (réception, défense, autres), « ▶ Après le service », dessin à main levée, plein écran, explications écrites. Noms des joueurs de l'équipe choisie sur les pions (composition auto ou manuelle). |
| **Équipes** | Joueurs (nom, numéro, poste, niveau /10), équipes « club » ou « entraînement », équipes d'entraînement **équilibrées** (2 à 4 équipes, par poste puis par niveau global et poste à poste), données d'exemple. Sauvegarde : export texte/fichier JSON, import. |
| **Technique** | Application installable (manifeste, service worker « réseau d'abord, cache si pas d'internet »), tablette d'abord, gros boutons. Récupération des données de l'ancienne adresse GitHub Pages. |

### Forces pour un club
- **Contenu volley juste et concret** : les fiches sont écrites comme un vrai entraîneur (consignes, points clés,
  variantes), c'est rare et c'est ce qui manque au bénévole qui n'a pas de diplôme d'entraîneur.
- **Prêt au bord du terrain** : hors ligne, tablette, zéro compte obligatoire, ouverture instantanée.
- **Ardoise intelligente 4-2** : le replacement automatique sert à expliquer les placements aux jeunes et aux
  équipes loisir/départementales, qui jouent justement en 4-2.
- **Équipes équilibrées** : très utile pour les fins de séance et les créneaux loisir.
- **Respect de la vie privée** : les noms des joueurs (souvent mineurs) ne quittent pas l'appareil.

### Manques pour un club
1. **Tout est sur un seul appareil** : changer de tablette = sauvegarde manuelle ; aucun partage entre entraîneurs.
2. **Pas de compte** dans l'appli, donc rien à relier à un abonnement.
3. **Système 4-2 seulement** : dès la régionale et au niveau national, presque tout le monde joue en 5-1. C'est le
   frein n°1 pour les clubs ambitieux et le staff pro.
4. **Pas d'exercices personnels** (on compose avec les 38 fiches, on ne peut pas en écrire).
5. **Pas de suivi** : présences, séances réellement faites, progression d'un joueur, planning de saison.
6. **Rien pour le match** : feuille de composition, rotations de départ, statistiques simples.
7. **Pas d'impression/partage** d'une séance (l'adjoint ou le remplaçant ne la voit pas).
8. Compte du studio **sans e-mail** : impossible de récupérer un mot de passe oublié ou d'envoyer une facture.

Point technique à surveiller : le service worker de `/coach-volley/` a la portée `./`, il interceptera donc aussi
`/coach-volley/site/` (réseau d'abord, mise en cache). Sans danger, mais le site sera mis en cache dans le cache de
l'appli ; on peut exclure `site/` dans `sw.js` (`if (new URL(e.request.url).pathname.includes('/site/')) return;`)
et ne jamais mettre en cache les appels `../pb/api/` (déjà le cas : seuls les GET sont mis en cache… mais un GET
vers `/pb/api/` serait mis en cache : à exclure aussi).

---

## 2. L'offre

### Logique
- **Le gratuit doit rester vraiment utile** : c'est ce qui fait connaître l'appli de club en club (bouche-à-oreille
  entre entraîneurs, comités départementaux). On limite le *volume* (1 équipe, 14 joueurs), jamais le contenu volley.
- **On fait payer ce qui coûte ou ce qui fait gagner du temps à plusieurs** : comptes, synchronisation, partage,
  suivi. C'est aussi ce qui n'existe pas encore : il faut l'afficher honnêtement comme « à venir ».
- **Prix bas** : un club amateur français vit des licences et des subventions ; un outil à plus de 150 €/an doit
  passer en bureau. Un entraîneur bénévole paie de sa poche jusqu'à ~5 €/mois. Les outils de gestion de club
  généralistes se situent en général entre 0 et quelques dizaines d'euros par mois ; on reste en bas de fourchette
  car l'appli est spécialisée et jeune.

### Résumé des formules

| | Découverte | **Entraîneur** | Club | Structure |
|---|---|---|---|---|
| Public | essai, loisir | 1 entraîneur | association | haut niveau, pôles, comités |
| Entraîneurs | 1 | 1 | 10 | illimité |
| Équipes / joueurs | 1 / 14 | illimité | 15 équipes | illimité |
| Mensuel | 0 € | 4 € | 15 € | 39 € |
| Saison (annuel) | 0 € | 36 € | 120 € (96 € FFVB) | 350 € (280 € FFVB) |
| Essai | — | 30 jours | 30 jours | 30 jours |

Remarque : la limite 1 équipe / 14 joueurs de Découverte n'existe pas aujourd'hui (tout est illimité). Ne
l'activer **qu'en même temps** que le compte et la synchronisation, sinon on retire quelque chose aux
utilisateurs actuels sans rien leur donner. Les données déjà présentes ne doivent jamais être bloquées
(lecture et sauvegarde toujours possibles, seul l'ajout est limité).

### Saisonnalité et remises
- Saison = **1er septembre → 30 juin**. L'abonnement « saison » acheté en cours d'année court jusqu'au 30 juin
  suivant (au prorata au-delà de janvier, ex. moitié prix à partir de février).
- **Essai de 30 jours** sans carte bancaire ; mettre en avant fin août / septembre (reprise) et janvier (2e phase).
- Juillet-août : abonnement mensuel **mis en pause** automatiquement ou sur demande (rien n'est effacé).
- **−20 % pour les clubs affiliés FFVB** et toute association loi 1901 (justificatif : numéro d'affiliation ou
  RNA), cumulable avec le tarif saison. Paiement par virement / facture au nom de l'association pour Club et
  Structure (les trésoriers ne paient pas par carte perso).
- Offre de lancement possible : première saison Club à 60 € pour les 20 premiers clubs, en échange de retours.

### Arguments par public
**Bénévole de club amateur (départemental, régional, jeunes, loisir)**
- « Une séance prête en 2 minutes, même si tu n'as pas de diplôme d'entraîneur. »
- Fiches claires : but, consignes, points clés, variante. Adaptées au petit effectif et au créneau d'une heure.
- L'ardoise montre aux joueurs où se placer en 4-2 : fini le tableau blanc effacé.
- Marche dans les gymnases sans réseau. Les noms des jeunes restent sur la tablette (formule gratuite).
- Pour le club : quand un entraîneur part, ses séances et équipes restent au club (formule Club).

**Staff de haut niveau (N2 à Élite, centres de formation, pôles)**
- Honnêteté : aujourd'hui l'appli couvre la **préparation de séance** et la pédagogie des placements ; le 5-1 et
  les statistiques sont **à venir**. Vendre la formule Structure seulement quand le 5-1 est fait, ou comme
  « partenaire de développement » (prix réduit, demandes prioritaires).
- Arguments réels : bibliothèque commune du staff, banque de séances par cycle, partage avec les adjoints et
  les équipes jeunes du club (cohérence de la formation).

### Questions fréquentes à prévoir (FAQ)
1. Est-ce que ça marche sans internet ? Oui, toujours, même abonné ; la synchro se fait au retour du réseau.
2. Que deviennent mes données si j'arrête l'abonnement ? Rien n'est effacé ; on repasse en Découverte, on garde
   la lecture et la sauvegarde en fichier.
3. Faut-il une carte bancaire pour l'essai ? Non.
4. Mes joueurs sont mineurs, où vont leurs noms ? Sur l'appareil en Découverte ; sur le serveur du studio en France
   (sur le serveur du studio), jamais revendus, si on active la synchro. Possibilité de n'entrer que les prénoms ou initiales.
5. Mon club joue en 5-1, l'appli est-elle utile ? Les exercices oui ; l'ardoise 5-1 est à venir (formule Structure
   d'abord, puis pour tous).
6. Peut-on payer par virement / avoir une facture au nom de l'association ? Oui pour Club et Structure (dès que le
   paiement sera ouvert).
7. Combien d'appareils par compte ? Illimité pour l'entraîneur connecté.
8. Puis-je changer de formule en cours de saison ? Oui, au prorata.
9. Mot de passe oublié ? Aujourd'hui le compte n'a pas d'e-mail : prévoir une adresse de récupération (voir
   chantier 2) ou une réinitialisation par le responsable du club.
10. Le paiement est-il ouvert ? Pas encore : l'essai est gratuit et sans engagement ; on préviendra avant la fin.

---

## 3. Lien entre l'appli et le site

### Principe
- **Le site** (`/coach-volley/site/`) : présentation, création de compte, choix de formule, page « Mon abonnement ».
- **L'appli** (`/coach-volley/`) : reste utilisable **sans compte**. Un bouton « Se connecter » (dans Équipes →
  nouveau panneau « Compte », et une petite pastille dans l'en-tête) utilise le même compte studio.
- Même origine (`serveur.tail43c9a7.ts.net`) : le site et l'appli peuvent **partager le jeton** dans
  `localStorage` (clé commune `coachvolley-site-session` = `{token, id, pseudo, quand}`, déjà écrite par le site). Se connecter sur le site =
  connecté dans l'appli, sans retaper le mot de passe.

### Côté serveur (PocketBase, dossier `serveur/` du dépôt)
- `coachvolley_abonnements` (fermée, règles nulles) : `user`, `formule`, `statut` (essai/actif/expiré/pause),
  `fin_essai`, `fin_periode`, `club` (relation facultative).
- Route `GET /coach-volley/abonnement` (authentifiée) → `{formule, statut, fin, droits:{equipesMax, joueursMax,
  synchro, club}}`. **Les droits sont calculés par le serveur**, l'appli ne fait que les lire.
- Route `POST /coach-volley/essai` : active l'essai une seule fois par compte.
- Plus tard : `coachvolley_clubs` (nom, responsable, numéro FFVB, places), `coachvolley_membres` (club, user,
  rôle : responsable/entraîneur/adjoint), `coachvolley_donnees` (un enregistrement par compte ou par équipe, champ
  JSON + `maj` horodaté), invitations par code à 6 caractères (comme les salons de La Tablée).

### Côté appli : garder le hors ligne
- Au démarrage : on affiche tout de suite les données locales ; **en arrière-plan** on lit l'abonnement et on le
  garde en cache local avec sa date (`droits` valables 30 jours sans réseau, pour ne jamais bloquer un entraîneur
  au gymnase).
- Le service worker **ne met jamais en cache** `/pb/api/` ni `/coach-volley/abonnement`.
- Synchronisation simple d'abord : « le plus récent gagne » par bloc (joueurs, équipes, séances types,
  compositions), avec `maj` par élément et une **copie de sécurité locale** avant chaque fusion (règle du studio :
  ne jamais perdre les données). Envoi à chaque `save()` si réseau, sinon file d'attente.
- Fonctions débloquées par formule :
  - Découverte : tout le contenu, 1 équipe, 14 joueurs, pas de synchro.
  - Entraîneur : illimité + synchro de ses données.
  - Club : + espace club (séances et équipes partagées, rôle adjoint en lecture/écriture sur une équipe).
  - Structure : + 5-1, statistiques, export (quand construits).

### Chantiers par ordre de priorité

| # | Chantier | Effort | Coût |
|---|---|---|---|
| 1 | **Panneau « Compte » dans l'appli** : se connecter / se déconnecter, jeton partagé avec le site, lecture de `GET /coach-volley/abonnement`, affichage « Formule : Entraîneur, essai jusqu'au … ». Aucune fonction bloquée encore. + exclusion `site/` et `/pb/api/` du service worker | petit | 0 € |
| 2 | **Synchronisation des données du compte** (collection `coachvolley_donnees`, copie de sécurité, file hors ligne) : la vraie raison de payer. + e-mail de récupération facultatif sur le compte (ou réinitialisation par le patron du studio depuis l'administration PocketBase en attendant) | moyen | 0 € |
| 3 | **Espace club** : création du club, invitations par code, bibliothèque de séances commune, équipe partagée avec l'adjoint | gros | 0 € |
| 4 | Exercices personnels + séance imprimable/PDF (via l'impression du navigateur) | moyen | 0 € |
| 5 | Présences et séances réalisées (historique par équipe), planning de saison | moyen | 0 € |
| 6 | Ardoise et placements **5-1** (passeur, pointu, 2 R4, 2 centraux, libéro) : condition pour le haut niveau | gros | 0 € |
| 7 | Statistiques de match simples au bord du terrain + export tableur | gros | 0 € |
| 8 | Limites de la formule Découverte (à activer seulement après 1 et 2) | petit | 0 € |
| 9 | **Paiement réel** : le patron du studio ouvre une micro-entreprise (déclaration gratuite) et un compte Stripe ou équivalent ; le serveur reçoit les notifications de paiement et met `coachvolley_abonnements` à jour. Factures, CGV, mentions légales, RGPD (données de mineurs) | moyen | frais par paiement (~1,5 % + 0,25 € par transaction en général chez ces services), pas d'abonnement |

### Points de vigilance
- Règle zéro euro du studio : tout tient dans PocketBase du serveur maison ; seul le paiement aura des frais par
  transaction (à valider par le patron du studio le moment venu).
- Le serveur s'éteint la nuit (2 h 30 → 12 h 30) : l'appli doit le supporter (hors ligne d'abord) et le site doit
  l'annoncer (« inscription indisponible la nuit ») ; pas grave pour des entraîneurs qui préparent en soirée, mais
  gênant pour des clubs qui comptent sur un service payant : à dire honnêtement avant d'encaisser.
- Données de joueurs mineurs sur un serveur : demander le minimum (prénom, poste, niveau), permettre la
  suppression complète (la suppression du compte studio supprime déjà tout en cascade).
- Ne jamais afficher un prix « payé » tant que le paiement n'est pas branché : boutons « Commencer l'essai
  gratuit », et un message « le paiement ouvrira plus tard, on vous préviendra avant la fin de l'essai ».
