# Coach volley

Application web pour l'entraîneur de volley (système 4-2), installable sur tablette et utilisable sans internet.

- **Exercices** : 38 exercices filtrables par poste (passeur, R4, central, libéro) et par thème, dont des exercices combinés.
- **Séance** : construire ou générer une séance (60, 90 ou 120 min) avec minutage.
- **Ardoise** : terrain tactique où l'on déplace joueurs et ballon ; en mode « Le ballon guide l'équipe », l'équipe se replace en temps réel (réception, défense, couverture).
- **Équipes** : liste des joueurs, équipes du club, équipes d'entraînement équilibrées, sauvegarde/import.

## Le site vitrine (`site/`)

Servi à `/coach-volley/site/` : accueil, l'appli, guide pas à pas, pour les clubs, tarifs, questions fréquentes, compte,
confidentialité, mentions légales. Pages HTML sans construction, script commun `site/site.js`, style `site/style.css`,
formules et période de lancement dans `site/formules.js`. Polices Barlow (comme l'appli) et Caveat hébergées dans
`site/polices/` (licence OFL), vraies captures de l'appli dans `site/captures/` (à refaire quand l'appli change).
**Mentions légales et confidentialité : les passages surlignés `[à compléter]` sont à remplir par l'éditeur.**

- **Compte** : le compte unique du studio (PocketBase, pseudo + mot de passe). Session gardée dans `localStorage`
  (`coachvolley-site-session`), lue aussi par l'appli (lien « Compte et formules » de l'en-tête).
- **Abonnement** : collection fermée `coachvolley_abonnements` (`serveur/pb_migrations/`) et routes
  `POST /api/coachvolley/moi|choisir|annuler` (`serveur/pb_hooks/`). Premier choix payant = essai gratuit (au moins jusqu'à la fin du
  lancement), une fois par compte ; ensuite « en attente de paiement ». **Le paiement en ligne n'est pas branché** : le statut
  « actif » se met à la main dans l'administration de PocketBase.
- Les formules et prix sont à deux endroits : `site/formules.js` et `serveur/pb_hooks/coach-volley_serveur.js`.
- Analyses (pas servies en ligne) : l'appli et l'offre `site/OFFRE.md`, le marché et les concurrents `site/MARCHE.md`,
  le nom et la publication sur les magasins d'applis `site/MAGASINS.md`.
- Lancement : tout essai court jusqu'au 31/08/2027 (`FIN_LANCEMENT` du serveur) ; les 100 premiers sont « fondateurs ».

Les données (joueurs, équipes, séances) restent sur l'appareil (stockage du navigateur). Utiliser « Sauvegarde » pour les transférer.

## Mettre l'appli en ligne (GitHub Pages avec GitHub Actions)

Le fichier `.github/workflows/pages.yml` publie l'appli automatiquement à chaque modification de la branche `main`.

1. Le dépôt doit être public (sur un compte gratuit).
2. Settings → Pages → Source : « GitHub Actions ».
3. Onglet Actions : relancer « Mettre l'appli en ligne » (Run workflow) la première fois.
4. L'adresse sera `https://<compte>.github.io/coach-volley/`. Sur la tablette, l'ouvrir puis « Ajouter à l'écran d'accueil ».

Après une modification, changer `VERSION` dans `sw.js` pour que les tablettes récupèrent la nouvelle version.
