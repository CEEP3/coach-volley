# Coach volley

Application web pour l'entraîneur de volley (systèmes 4-2 et 5-1), installable sur tablette et utilisable sans internet.

- **Exercices** : 38 exercices filtrables par poste (passeur, R4, central, libéro) et par thème, dont des exercices combinés.
- **Séance** : construire ou générer une séance (60, 90 ou 120 min) avec minutage.
- **Mes situations** (options de l'ardoise) : enregistrer l'ardoise telle qu'elle est (système, rotation, adversaire, pions, ballon, flèches, dessins) dans `S.situations`, synchronisé et exporté comme les joueurs ; « Voir » la remet en placement libre. Image PNG de l'ardoise (partage du téléphone ou téléchargement). Lien d'une situation : tout est dans l'adresse (`#situation=z.…`, JSON compressé en gzip), rien sur le serveur ; l'ouvrir ne demande pas de compte.
- **Espace club dans l'appli** : les équipes dont le compte est entraîneur (toutes pour le gestionnaire) et leurs joueurs arrivent en lecture seule (identifiants `c_…`, marque `club`) à chaque lecture des droits (`club_effectif`). « 📚 Bibliothèque du club » (Séance, Exercices, options de l'ardoise) : partager une séance type (avec ses exercices perso), un exercice ou une situation, ou en prendre une copie. « ✅ Séance faite » (Séance) : notée pour le suivi. Côté site (club.html) : entraîneurs d'une équipe, onglets Planning (cycles + matchs), Suivi des séances, Bibliothèque. Serveur : `coach-volley_club_suite.js`, migration `1796970000_coach-volley_club_suite.js`.
- **Mes exercices** : `S.myDrills` (identifiants `p…`), ajoutés au tableau `D` par `majPerso()` pour les filtres, la séance et le générateur. **Séance imprimable** : page `#impr` et `@media print` (imprimer ou « Enregistrer en PDF »). Créer un exercice, imprimer, faire un lien : droits `exercices`, `impression`, `lien` (formules payantes).
- **Ardoise** : terrain tactique où l'on déplace joueurs et ballon ; en mode « Le ballon guide l'équipe », l'équipe se replace en temps réel (réception, défense, couverture, balle facile, notre service). Notre équipe en 4-2 ou en 5-1 (passeur, pointu « Po », 2 R4, 2 centraux, libéro ; 6 rotations, réception à 3 avec pénétration du passeur, placements conformes à la règle de chevauchement). L'adversaire a les mêmes options : système (5-1, 4-2, passe au centre), rotation, libéro ou central, noms ; il réceptionne quand nous servons. Le 5-1 est réservé aux formules payantes (voir « Droits des formules » plus bas).
- **Équipes** : liste des joueurs, équipes du club, équipes d'entraînement équilibrées, sauvegarde/import.
- **Match** (formule Structure, droits `stats`, `plans`, `export`) : statistiques au bord du terrain dans `S.matchs` (on touche le joueur, puis service ace/en jeu/faute, réception 3-2-1-0, attaque point/défendue/faute/contrée, bloc point/touché/faute ; score automatique, annuler, sets), bilan par joueur et par set (moyenne de réception, efficacité d'attaque = (points − fautes − contrées) ÷ attaques). **Plans de jeu** dans `S.plansJeu` : système de l'adversaire, forces, faiblesses, joueurs à surveiller, consignes, cibles au service, situations d'ardoise liées, matchs déjà joués contre lui ; imprimable. **Export tableur** (CSV `;` avec BOM, pour Excel) : matchs, joueurs, et suivi des séances du club (`club.html`). Synchronisés comme le reste ; sans le droit, les données déjà notées restent lisibles.

## Le site vitrine (`site/`)

Servi à `/coach-volley/site/` : accueil, l'appli, guide pas à pas, pour les clubs, tarifs, questions fréquentes, compte, espace club,
confidentialité, mentions légales. Pages HTML sans construction, script commun `site/site.js`, style `site/style.css`,
formules dans `site/formules.js`. Polices Barlow (comme l'appli) et Caveat hébergées dans
`site/polices/` (licence OFL), vraies captures de l'appli dans `site/captures/` (à refaire quand l'appli change).
**Mentions légales et confidentialité : les passages surlignés `[à compléter]` sont à remplir par l'éditeur.**

- **Compte** : le compte unique du studio (PocketBase, pseudo + mot de passe). Session gardée dans `localStorage`
  (`coachvolley-site-session`), partagée avec l'appli (panneau « Compte » de l'en-tête).
- **Abonnement** : collection fermée `coachvolley_abonnements` (`serveur/pb_migrations/`) et routes
  `POST /api/coachvolley/moi|choisir|annuler` (`serveur/pb_hooks/`). Pas d'essai gratuit : une formule payante
  passe « en attente de paiement ». **Le paiement en ligne n'est pas branché** : seul le gérant ouvre une formule (statut
  « offert » jusqu'à une date, ou prix réservé), à la main ou par un code.
- Les formules et prix sont à deux endroits : `site/formules.js` et `serveur/pb_hooks/coach-volley_serveur.js`.
- Analyses (pas servies en ligne) : l'appli et l'offre `site/OFFRE.md`, le marché et les concurrents `site/MARCHE.md`,
  le nom et la publication sur les magasins d'applis `site/MAGASINS.md`.
- **Espace gérant** (`site/gerant.html`, `serveur/pb_hooks/coach-volley_gerant.js`, migration `1796960000`) : chiffres,
  comptes Coach volley (pseudo, e-mail, formule, club ; jamais les joueurs), codes (accès offert N mois ou prix réservé,
  nombre d'utilisations, date de fin), accorder / retirer, journal des actions (gardé 1 an). Accès : ajouter le compte du
  gérant dans la collection `coachvolley_gerants` (administration PocketBase, `:8443/pb/_/`). Les entraîneurs entrent
  un code sur `compte.html` (route `code_utiliser`, adresse e-mail obligatoire).

## Espace club (`site/club.html`, `site/repondre.html`)

Le panneau de contrôle d'un club (formule Club ou Structure), réservé à ses membres une fois connectés :

- **Créer le club** : compte en formule Club ou Structure (essai ou payée), bouton sur `club.html` ou depuis `compte.html`.
  Celui qui crée le club en est le **gestionnaire** (responsable technique). Un compte appartient à un seul club.
- **Entraîneurs** : le gestionnaire crée une **invitation** (lien `club.html#invitation=<code>` ou code de 24 caractères,
  usage unique, 14 jours). L'entraîneur se connecte ou crée son compte, puis accepte. Limites : celles de la formule du
  gestionnaire (Club : 10 entraîneurs gestionnaire et invitations en cours compris, 15 équipes ; Structure : sans limite).
  Le gestionnaire peut retirer un entraîneur, **passer la main**, renommer ou supprimer le club ; un entraîneur peut quitter.
- **Joueurs et équipes** : prénom ou initiales, numéro, poste (`P`, `R4`, `C`, `Po`, `L` : mêmes codes que l'appli),
  niveau ; « Déplacer vers… » ou glisser-déposer (souris). Supprimer une équipe laisse ses joueurs « sans équipe ».
- **Convocations** (match, entraînement, autre) : chaque événement a un **jeton public** de 40 caractères. Le lien
  `repondre.html#<jeton>` se partage (copier, partage natif). Le joueur choisit son prénom (affiché « Léa M. ») et répond
  présent / absent / peut-être avec un mot de 140 caractères, **sans compte** ; il ne voit que le nombre de présents.
  Réponses fermées 12 h après le début. Pages `noindex`, `no-referrer`.
- **Serveur** : migration `serveur/pb_migrations/1796930000_coach-volley_club.js` (collections fermées
  `coachvolley_clubs`, `_membres`, `_invitations`, `_equipes`, `_joueurs`, `_evenements`, `_reponses`, suppression en
  cascade) ; logique et droits dans `serveur/pb_hooks/coach-volley_club.js` (ajoutée à la route
  `POST /api/coachvolley/<fonction>`). Routes publiques `evenement_public` et `repondre` : jeton valide obligatoire,
  limite par adresse (40 et 12 par minute), textes bornés.
- **Suppression du compte du gestionnaire** : le club passe à l'entraîneur le plus ancien (qui devient gestionnaire) ;
  sans autre entraîneur, il est supprimé avec tout son contenu. Ainsi le travail des entraîneurs n'est pas perdu.
- **Pour l'appli (lot suivant)** : `club_effectif` renvoie les équipes et joueurs du club du compte connecté, et
  `moi` renvoie `club: {id, nom, role}`. `formuleParLeClub` (même module) dit quelle formule un membre tient du club.

## Compte et synchronisation (dans l'appli)

Le bouton **Compte** de l'en-tête ouvre un panneau : créer un compte ou se connecter (même compte et même session
que le site), état de la synchronisation, « Synchroniser maintenant », se déconnecter, copies de sécurité.

- **Sans compte, rien ne change** : les données restent sur l'appareil (stockage du navigateur), aucun appel au serveur.
  « Sauvegarde » (onglet Équipes) permet toujours de les transférer à la main.
- **Avec un compte**, les données (joueurs, équipes, compositions, séances, réglages de l'ardoise) partent sur le serveur
  **dès la création du compte ou la première connexion**, puis à l'ouverture, 4 s après chaque modification, au retour
  du réseau, au retour sur l'appli et toutes les 3 min. Hors ligne ou serveur éteint (la nuit, de 2 h 30 à 12 h 30) :
  l'appli marche normalement et affiche « hors ligne » ; l'envoi se fait au retour.
- **Serveur** : collection fermée `coachvolley_donnees` (une ligne par compte, `serveur/pb_migrations/1796920000_…`),
  routes `POST /api/coachvolley/charger` et `/sauver`. `sauver` dit sur quelle version il s'appuie : si le serveur a
  plus récent (autre appareil), il n'écrase rien et renvoie sa version (« conflit »).
- **Conflit entre deux appareils** : l'appli réunit les deux par identifiant (fusion à trois avec la dernière version
  commune) : ce qui a changé d'un seul côté est pris, un élément supprimé d'un côté mais modifié de l'autre est gardé,
  un élément modifié des deux côtés garde la version de l'appareil qui synchronise. Avant tout changement par la
  synchro, une **copie de sécurité** (les 3 dernières, avec les deux versions) est gardée sur l'appareil et peut être
  remise depuis le panneau. Première connexion d'un appareil qui a déjà des données : tout est réuni, rien n'est effacé.
- Stockage local : `coach-volley-v1` (données), `coach-volley-synchro` (version et dernière version commune),
  `coach-volley-copies` (copies de sécurité), `coachvolley-site-session` (session, partagée avec le site).
- **Droits des formules** : le serveur les calcule (`formuleEffective` et `droitsDe` dans
  `serveur/pb_hooks/coach-volley_serveur.js`) : la formule du compte si elle est ouverte (payée ou offerte par un code),
  sinon celle de son club payé, sinon Découverte ; le gérant a tout. `/coachvolley/moi` renvoie `droits`
  (`cinq_un`, `synchro`, `equipes` : 1 en Découverte, `situations` : 3 en Découverte, `image`, `null` = sans limite) ; l'appli les garde
  (`coach-volley-droits`) pour marcher sans internet, et sans compte c'est Découverte. Formules payantes : 5-1,
  synchronisation (refusée aussi par le serveur : `synchroPermise`), équipes du club sans limite (Découverte : 1 ;
  les équipes d'entraînement restent libres). Rien n'est effacé : au-delà de la limite, on ne peut plus en ajouter.
- Les comptes et la synchro ne marchent que sur le serveur (adresse `/coach-volley/`, PocketBase à `../pb/api`).

## Mettre l'appli en ligne (GitHub Pages avec GitHub Actions)

Le fichier `.github/workflows/pages.yml` publie l'appli automatiquement à chaque modification de la branche `main`.

1. Le dépôt doit être public (sur un compte gratuit).
2. Settings → Pages → Source : « GitHub Actions ».
3. Onglet Actions : relancer « Mettre l'appli en ligne » (Run workflow) la première fois.
4. L'adresse sera `https://<compte>.github.io/coach-volley/`. Sur la tablette, l'ouvrir puis « Ajouter à l'écran d'accueil ».

Après une modification, changer `VERSION` dans `sw.js` pour que les tablettes récupèrent la nouvelle version.
