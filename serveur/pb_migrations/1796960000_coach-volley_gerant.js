/// <reference path="../pb_data/types.d.ts" />
// Coach volley : l'espace du gérant (site/gerant.html) et les codes.
// - coachvolley_gerants : les comptes qui ont accès à l'espace gérant (à remplir à la main dans l'administration
//   PocketBase, :8443/pb/_/ : une ligne avec le compte du gérant) ;
// - coachvolley_codes : codes créés par le gérant (accès offert pendant N mois, ou prix réservé à la saison) ;
// - coachvolley_journal : trace des actions du gérant (qui a vu, offert, créé quoi), gardée 1 an ;
// - abonnements : nouveau statut « offert » (accès donné par le gérant ou par un code, jusqu'à offert_jusqua),
//   prix réservé (prix_reserve, € la saison, 0 = prix normal), code utilisé et note du gérant.
// Plus d'essai gratuit ni de période de lancement : l'ancien statut « essai » reste lisible mais n'est plus donné.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const ferme = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };
  const dates = [
    { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ];

  app.save(new Collection(Object.assign({
    type: "base", name: "coachvolley_gerants",
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, cascadeDelete: true, maxSelect: 1 },
      { name: "note", type: "text", max: 200 },
    ].concat(dates),
    indexes: ["CREATE UNIQUE INDEX idx_coachvolley_gerants_user ON coachvolley_gerants (user)"],
  }, ferme)));

  app.save(new Collection(Object.assign({
    type: "base", name: "coachvolley_codes",
    fields: [
      { name: "code", type: "text", required: true, min: 4, max: 32 },
      { name: "formule", type: "text", required: true, max: 20 },
      { name: "sorte", type: "select", required: true, maxSelect: 1, values: ["offert", "prix"] },
      { name: "mois", type: "number", onlyInt: true, min: 0, max: 36 },
      { name: "prix", type: "number", min: 0, max: 10000 },
      { name: "max_utilisations", type: "number", onlyInt: true, min: 1, max: 10000 },
      { name: "utilisations", type: "number", onlyInt: true, min: 0 },
      { name: "expire", type: "date" },
      { name: "actif", type: "bool" },
      { name: "note", type: "text", max: 200 },
    ].concat(dates),
    indexes: ["CREATE UNIQUE INDEX idx_coachvolley_codes_code ON coachvolley_codes (code)"],
  }, ferme)));

  app.save(new Collection(Object.assign({
    type: "base", name: "coachvolley_journal",
    fields: [
      { name: "gerant", type: "text", max: 40 },
      { name: "action", type: "text", required: true, max: 40 },
      { name: "cible", type: "text", max: 60 },
      { name: "detail", type: "text", max: 300 },
    ].concat(dates),
    indexes: ["CREATE INDEX idx_coachvolley_journal_created ON coachvolley_journal (created)"],
  }, ferme)));

  const abos = app.findCollectionByNameOrId("coachvolley_abonnements");
  abos.fields.getByName("statut").values = ["essai", "attente_paiement", "actif", "annule", "offert"];
  abos.fields.add(new DateField({ name: "offert_jusqua" }));
  abos.fields.add(new NumberField({ name: "prix_reserve", min: 0, max: 10000 }));
  abos.fields.add(new TextField({ name: "code", max: 32 }));
  abos.fields.add(new TextField({ name: "note_gerant", max: 200 }));
  app.save(abos);
}, (app) => {
  for (const n of ["coachvolley_journal", "coachvolley_codes", "coachvolley_gerants"]) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  }
  const abos = app.findCollectionByNameOrId("coachvolley_abonnements");
  app.findRecordsByFilter("coachvolley_abonnements", "statut = 'offert'", "", 0, 0).forEach((r) => { r.set("statut", "attente_paiement"); app.save(r); });
  for (const n of ["offert_jusqua", "prix_reserve", "code", "note_gerant"]) abos.fields.removeByName(n);
  abos.fields.getByName("statut").values = ["essai", "attente_paiement", "actif", "annule"];
  app.save(abos);
});
