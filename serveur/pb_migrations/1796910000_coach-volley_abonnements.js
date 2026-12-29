/// <reference path="../pb_data/types.d.ts" />
// Coach volley : l'abonnement de chaque compte (un par compte). Collection fermée (règles nulles) :
// le site passe par les routes /api/coachvolley/… de coach-volley.pb.js, qui calculent l'essai côté serveur.
// Le paiement n'est pas branché : le statut « actif » se met à la main dans l'administration de PocketBase.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const abonnements = new Collection({
    type: "base", name: "coachvolley_abonnements",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, cascadeDelete: true, maxSelect: 1 },
      { name: "formule", type: "text", required: true, max: 20 },
      { name: "periodicite", type: "select", required: true, maxSelect: 1, values: ["mois", "saison"] },
      { name: "statut", type: "select", required: true, maxSelect: 1, values: ["essai", "attente_paiement", "actif", "annule"] },
      { name: "club", type: "text", max: 80 },
      { name: "fin_essai", type: "date" },
      { name: "essai_utilise", type: "bool" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_coachvolley_abonnements_user ON coachvolley_abonnements (user)"],
  });
  app.save(abonnements);
}, (app) => {
  app.delete(app.findCollectionByNameOrId("coachvolley_abonnements"));
});
