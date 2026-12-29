/// <reference path="../pb_data/types.d.ts" />
// Coach volley : la suite de l'espace club. Collections fermées, comme le reste (routes /api/coachvolley/…).
// - equipes.entraineurs : les entraîneurs de l'équipe (l'entraîneur et son adjoint, ou plus) ; ils la
//   retrouvent dans leur appli avec ses joueurs.
// - biblio : la bibliothèque du club (séances, exercices, situations d'ardoise partagés par les entraîneurs).
// - cycles : le planning de saison (périodes avec un objectif, pour une équipe ou tout le club).
// - faites : les séances faites, notées depuis l'appli (tableau de bord du responsable technique).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const clubs = app.findCollectionByNameOrId("coachvolley_clubs");
  const equipes = app.findCollectionByNameOrId("coachvolley_equipes");
  const ferme = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };
  const dates = [
    { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ];

  equipes.fields.add(new RelationField({ name: "entraineurs", collectionId: users.id, cascadeDelete: false, maxSelect: 30 }));
  app.save(equipes);

  app.save(new Collection(Object.assign({
    type: "base", name: "coachvolley_biblio",
    fields: [
      { name: "club", type: "relation", required: true, collectionId: clubs.id, cascadeDelete: true, maxSelect: 1 },
      { name: "auteur", type: "relation", required: false, collectionId: users.id, cascadeDelete: false, maxSelect: 1 },
      { name: "sorte", type: "select", required: true, maxSelect: 1, values: ["seance", "exercice", "situation"] },
      { name: "nom", type: "text", required: true, min: 1, max: 80 },
      { name: "contenu", type: "json", maxSize: 300000 },
    ].concat(dates),
    indexes: ["CREATE INDEX idx_coachvolley_biblio_club ON coachvolley_biblio (club)"],
  }, ferme)));

  app.save(new Collection(Object.assign({
    type: "base", name: "coachvolley_cycles",
    fields: [
      { name: "club", type: "relation", required: true, collectionId: clubs.id, cascadeDelete: true, maxSelect: 1 },
      { name: "equipe", type: "relation", required: false, collectionId: equipes.id, cascadeDelete: true, maxSelect: 1 },
      { name: "titre", type: "text", required: true, min: 2, max: 80 },
      { name: "debut", type: "date", required: true },
      { name: "fin", type: "date", required: true },
      { name: "objectif", type: "text", max: 300 },
    ].concat(dates),
    indexes: ["CREATE INDEX idx_coachvolley_cycles_club ON coachvolley_cycles (club)"],
  }, ferme)));

  app.save(new Collection(Object.assign({
    type: "base", name: "coachvolley_faites",
    fields: [
      { name: "club", type: "relation", required: true, collectionId: clubs.id, cascadeDelete: true, maxSelect: 1 },
      { name: "user", type: "relation", required: true, collectionId: users.id, cascadeDelete: true, maxSelect: 1 },
      { name: "equipe", type: "relation", required: false, collectionId: equipes.id, cascadeDelete: false, maxSelect: 1 },
      { name: "nom", type: "text", max: 80 },
      { name: "duree", type: "number", onlyInt: true, min: 0, max: 600 },
      { name: "themes", type: "json", maxSize: 4000 },
      { name: "exercices", type: "json", maxSize: 8000 },
    ].concat(dates),
    indexes: ["CREATE INDEX idx_coachvolley_faites_club ON coachvolley_faites (club, created)"],
  }, ferme)));
}, (app) => {
  for (const n of ["coachvolley_faites", "coachvolley_cycles", "coachvolley_biblio"]) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  }
  const equipes = app.findCollectionByNameOrId("coachvolley_equipes");
  equipes.fields.removeByName("entraineurs");
  app.save(equipes);
});
