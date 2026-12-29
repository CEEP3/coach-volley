/// <reference path="../pb_data/types.d.ts" />
// Coach volley dans PocketBase : l'abonnement du compte (site /coach-volley/site/) et les données de l'appli. Le calcul est dans coach-volley_serveur.js.
// Chaque fonction d'une route s'exécute à part : elle recharge donc son module avec require().

// POST /api/coachvolley/<fonction> : moi, choisir, annuler (abonnement) ; charger, sauver (données de l'appli) ;
// club… (espace club, dont joueur_public et repondre, sans compte, pour le lien personnel de réponse)
routerAdd("POST", "/api/coachvolley/{fn}", (e) => require(`${__hooks}/coach-volley_serveur.js`).appel(e));

// Suppression d'un compte : s'il gère un club, le club passe à l'entraîneur le plus ancien (sinon il part avec le compte).
// Une erreur ici ne doit jamais bloquer la suppression du compte (commun à tous les jeux du studio).
onRecordDelete((e) => {
  try { require(`${__hooks}/coach-volley_club.js`).avantSuppressionCompte(e.app, e.record.id); } catch (err) { console.log('coach-volley club, suppression du compte : ' + err); }
  return e.next();
}, "users");
