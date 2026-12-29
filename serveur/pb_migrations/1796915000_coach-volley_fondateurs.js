/// <reference path="../pb_data/types.d.ts" />
// Coach volley : l'offre fondateur (les 100 premiers abonnés gardent un prix réduit à vie).
migrate((app) => {
  const c = app.findCollectionByNameOrId("coachvolley_abonnements");
  c.fields.add(new BoolField({ name: "fondateur" }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("coachvolley_abonnements");
  c.fields.removeByName("fondateur");
  app.save(c);
});
