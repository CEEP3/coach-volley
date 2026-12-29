# Coach volley

Application web pour l'entraîneur de volley (systèmes 4-2 et 5-1), installable sur tablette et utilisable sans internet.

- **Exercices** : 38 exercices filtrables par poste (passeur, R4, central, libéro) et par thème, dont des exercices combinés.
- **Séance** : construire ou générer une séance (60, 90 ou 120 min) avec minutage.
- **Ardoise** : terrain tactique où l'on déplace joueurs et ballon ; en mode « Le ballon guide l'équipe », l'équipe se replace en temps réel (réception, défense, couverture, balle facile, notre service). Notre équipe en 4-2 ou en 5-1 (passeur, pointu « Po », 2 R4, 2 centraux, libéro ; 6 rotations, réception à 3 avec pénétration du passeur, placements conformes à la règle de chevauchement). L'adversaire a les mêmes options : système (5-1, 4-2, passe au centre), rotation, libéro ou central, noms ; il réceptionne quand nous servons. Le 5-1 est ouvert à tous pendant le lancement ; pour le réserver plus tard à la formule Entraîneur, il suffit de changer `ouvert51()` dans `index.html`.
- **Équipes** : liste des joueurs, équipes du club, équipes d'entraînement équilibrées, sauvegarde/import.

## Le site vitrine (`site/`)

Servi à `/coach-volley/site/` : accueil, l'appli, guide pas à pas, pour les clubs, tarifs, questions fréquentes, compte,
confidentialité, mentions légales. Pages HTML sans construction, script commun `site/site.js`, style `site/style.css`,
formules et période de lancement dans `site/formules.js`. Polices Barlow (comme l'appli) et Caveat hébergées dans
`site/polices/` (licence OFL), vraies captures de l'appli dans `site/captures/` (à refaire quand l'appli change).
**Mentions légales et confidentialité : les passages surlignés `[à compléter]` sont à remplir par l'éditeur.**

- **Compte** : le compte unique du studio (PocketBase, pseudo + mot de passe). Session gardée dans `localStorage`
  (`coachvolley-site-session`), partagée avec l'appli (panneau « Compte » de l'en-tête).
- **Abonnement** : collection fermée `coachvolley_abonnements` (`serveur/pb_migrations/`) et routes
  `POST /api/coachvolley/moi|choisir|annuler` (`serveur/pb_hooks/`). Premier choix payant = essai gratuit (au moins jusqu'à la fin du
  lancement), une fois par compte ; ensuite « en attente de paiement ». **Le paiement en ligne n'est pas branché** : le statut
  « actif » se met à la main dans l'administration de PocketBase.
- Les formules et prix sont à deux endroits : `site/formules.js` et `serveur/pb_hooks/coach-volley_serveur.js`.
- Analyses (pas servies en ligne) : l'appli et l'offre `site/OFFRE.md`, le marché et les concurrents `site/MARCHE.md`,
  le nom et la publication sur les magasins d'applis `site/MAGASINS.md`.
- Lancement : tout essai court jusqu'au 31/08/2027 (`FIN_LANCEMENT` du serveur) ; les 100 premiers sont « fondateurs ».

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
- La synchro est **gratuite pour tous pendant le lancement**. Pour la réserver plus tard à certaines formules :
  fonction `synchroPermise` de `serveur/pb_hooks/coach-volley_serveur.js` (l'appli affiche alors le message d'erreur).
- Les comptes et la synchro ne marchent que sur le serveur (adresse `/coach-volley/`, PocketBase à `../pb/api`).

## Mettre l'appli en ligne (GitHub Pages avec GitHub Actions)

Le fichier `.github/workflows/pages.yml` publie l'appli automatiquement à chaque modification de la branche `main`.

1. Le dépôt doit être public (sur un compte gratuit).
2. Settings → Pages → Source : « GitHub Actions ».
3. Onglet Actions : relancer « Mettre l'appli en ligne » (Run workflow) la première fois.
4. L'adresse sera `https://<compte>.github.io/coach-volley/`. Sur la tablette, l'ouvrir puis « Ajouter à l'écran d'accueil ».

Après une modification, changer `VERSION` dans `sw.js` pour que les tablettes récupèrent la nouvelle version.
