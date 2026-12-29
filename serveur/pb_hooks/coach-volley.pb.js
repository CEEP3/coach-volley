/// <reference path="../pb_data/types.d.ts" />
// Coach volley dans PocketBase : l'abonnement du compte (site /coach-volley/site/) et les données de l'appli. Le calcul est dans coach-volley_serveur.js.
// Chaque fonction d'une route s'exécute à part : elle recharge donc son module avec require().

// POST /api/coachvolley/<fonction> : moi, choisir, annuler (abonnement) ; charger, sauver (données de l'appli)
routerAdd("POST", "/api/coachvolley/{fn}", (e) => require(`${__hooks}/coach-volley_serveur.js`).appel(e));
