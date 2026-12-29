/// <reference path="../pb_data/types.d.ts" />
// Coach volley : les données de l'appli (joueurs, équipes, séances…) gardées sur le serveur, une ligne par compte.
// Collection fermée (règles nulles) : l'appli passe par les routes /api/coachvolley/charger et /sauver
// (coach-volley_serveur.js), qui contrôlent la version pour ne jamais écraser des données plus récentes.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const donnees = new Collection({
    type: "base", name: "coachvolley_donnees",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, cascadeDelete: true, maxSelect: 1 },
      { name: "donnees", type: "json", maxSize: 2000000 },
      { name: "version", type: "number", onlyInt: true, min: 0 },
      { name: "appareil", type: "text", max: 80 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_coachvolley_donnees_user ON coachvolley_donnees (user)"],
  });
  app.save(donnees);
}, (app) => {
  app.delete(app.findCollectionByNameOrId("coachvolley_donnees"));
});
