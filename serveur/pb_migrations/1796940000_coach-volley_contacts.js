/// <reference path="../pb_data/types.d.ts" />
// Coach volley :
// - coachvolley_contacts : l'adresse e-mail de contact du compte (pour prévenir avant l'ouverture du paiement et avant
//   chaque renouvellement), et l'accord pour recevoir les nouveautés. Propre à Coach volley : le compte du studio,
//   lui, reste sans e-mail. Fermée (règles nulles) : routes /api/coachvolley/contact et contact_maj.
// - rang_fondateur : la place (1 à 100) des fondateurs, dans l'ordre d'activation de la formule Entraîneur.
//   Remise en ordre des fondateurs déjà enregistrés : seuls ceux en formule Entraîneur le restent.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const contacts = new Collection({
    type: "base", name: "coachvolley_contacts",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, cascadeDelete: true, maxSelect: 1 },
      { name: "email", type: "email", required: true },
      { name: "nouveautes", type: "bool" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_coachvolley_contacts_user ON coachvolley_contacts (user)"],
  });
  app.save(contacts);

  const ab = app.findCollectionByNameOrId("coachvolley_abonnements");
  ab.fields.add(new NumberField({ name: "rang_fondateur", min: 0, max: 1000, onlyInt: true }));
  app.save(ab);

  let rang = 0;
  const tous = app.findRecordsByFilter("coachvolley_abonnements", "fondateur = true", "created", 0, 0);
  for (const r of tous) {
    if (r.getString("formule") === "entraineur" && r.getString("statut") !== "annule" && rang < 100) {
      rang++;
      r.set("rang_fondateur", rang);
    } else {
      r.set("fondateur", false);
    }
    app.save(r);
  }
}, (app) => {
  app.delete(app.findCollectionByNameOrId("coachvolley_contacts"));
  const ab = app.findCollectionByNameOrId("coachvolley_abonnements");
  ab.fields.removeByName("rang_fondateur");
  app.save(ab);
});
