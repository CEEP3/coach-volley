/// <reference path="../pb_data/types.d.ts" />
// Coach volley : l'espace club (page site/club.html). Toutes les collections sont fermées (règles nulles) :
// le site passe par les routes /api/coachvolley/club… de coach-volley_serveur.js, qui vérifient les droits
// (seul un membre voit son club, seul le gestionnaire invite ou retire des entraîneurs).
// - clubs : le club, son gestionnaire (si son compte est supprimé, le club passe à l'entraîneur le plus ancien,
//   sinon il est supprimé avec tout ce qu'il contient : suppression en cascade).
// - membres : un compte appartient à un seul club, comme gestionnaire ou entraîneur.
// - invitations : codes à usage unique, valables 14 jours, créés par le gestionnaire.
// - equipes, joueurs (prénom ou initiales, numéro, poste, niveau), evenements (match, entraînement, autre,
//   avec un jeton public long pour le lien de réponse) et reponses (présent, absent, peut-être, petit mot).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const ferme = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };
  const dates = [
    { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ];

  const clubs = new Collection(Object.assign({
    type: "base", name: "coachvolley_clubs",
    fields: [
      { name: "nom", type: "text", required: true, min: 2, max: 80 },
      { name: "gestionnaire", type: "relation", required: true, collectionId: users.id, cascadeDelete: true, maxSelect: 1 },
    ].concat(dates),
    indexes: ["CREATE INDEX idx_coachvolley_clubs_gestionnaire ON coachvolley_clubs (gestionnaire)"],
  }, ferme));
  app.save(clubs);

  const membres = new Collection(Object.assign({
    type: "base", name: "coachvolley_membres",
    fields: [
      { name: "club", type: "relation", required: true, collectionId: clubs.id, cascadeDelete: true, maxSelect: 1 },
      { name: "user", type: "relation", required: true, collectionId: users.id, cascadeDelete: true, maxSelect: 1 },
      { name: "role", type: "select", required: true, maxSelect: 1, values: ["gestionnaire", "entraineur"] },
    ].concat(dates),
    indexes: [
      "CREATE UNIQUE INDEX idx_coachvolley_membres_user ON coachvolley_membres (user)",
      "CREATE INDEX idx_coachvolley_membres_club ON coachvolley_membres (club)",
    ],
  }, ferme));
  app.save(membres);

  const invitations = new Collection(Object.assign({
    type: "base", name: "coachvolley_invitations",
    fields: [
      { name: "club", type: "relation", required: true, collectionId: clubs.id, cascadeDelete: true, maxSelect: 1 },
      { name: "code", type: "text", required: true, min: 20, max: 40 },
      { name: "expire", type: "date", required: true },
    ].concat(dates),
    indexes: [
      "CREATE UNIQUE INDEX idx_coachvolley_invitations_code ON coachvolley_invitations (code)",
      "CREATE INDEX idx_coachvolley_invitations_club ON coachvolley_invitations (club)",
    ],
  }, ferme));
  app.save(invitations);

  const equipes = new Collection(Object.assign({
    type: "base", name: "coachvolley_equipes",
    fields: [
      { name: "club", type: "relation", required: true, collectionId: clubs.id, cascadeDelete: true, maxSelect: 1 },
      { name: "nom", type: "text", required: true, min: 1, max: 40 },
      { name: "categorie", type: "text", max: 40 },
    ].concat(dates),
    indexes: ["CREATE INDEX idx_coachvolley_equipes_club ON coachvolley_equipes (club)"],
  }, ferme));
  app.save(equipes);

  const joueurs = new Collection(Object.assign({
    type: "base", name: "coachvolley_joueurs",
    fields: [
      { name: "club", type: "relation", required: true, collectionId: clubs.id, cascadeDelete: true, maxSelect: 1 },
      // Sans équipe si vide (le serveur vide ce champ avant de supprimer une équipe).
      { name: "equipe", type: "relation", required: false, collectionId: equipes.id, cascadeDelete: false, maxSelect: 1 },
      { name: "nom", type: "text", required: true, min: 1, max: 30 },
      { name: "numero", type: "number", onlyInt: true, min: 0, max: 99 },
      { name: "poste", type: "text", max: 3 },
      { name: "niveau", type: "number", onlyInt: true, min: 0, max: 10 },
    ].concat(dates),
    indexes: ["CREATE INDEX idx_coachvolley_joueurs_club ON coachvolley_joueurs (club)"],
  }, ferme));
  app.save(joueurs);

  const evenements = new Collection(Object.assign({
    type: "base", name: "coachvolley_evenements",
    fields: [
      { name: "club", type: "relation", required: true, collectionId: clubs.id, cascadeDelete: true, maxSelect: 1 },
      { name: "equipe", type: "relation", required: true, collectionId: equipes.id, cascadeDelete: true, maxSelect: 1 },
      { name: "type", type: "select", required: true, maxSelect: 1, values: ["match", "entrainement", "autre"] },
      { name: "titre", type: "text", required: true, min: 2, max: 80 },
      { name: "debut", type: "date", required: true },
      { name: "lieu", type: "text", max: 120 },
      { name: "note", type: "text", max: 300 },
      { name: "jeton", type: "text", required: true, min: 32, max: 64 },
    ].concat(dates),
    indexes: [
      "CREATE UNIQUE INDEX idx_coachvolley_evenements_jeton ON coachvolley_evenements (jeton)",
      "CREATE INDEX idx_coachvolley_evenements_club ON coachvolley_evenements (club, debut)",
    ],
  }, ferme));
  app.save(evenements);

  const reponses = new Collection(Object.assign({
    type: "base", name: "coachvolley_reponses",
    fields: [
      { name: "evenement", type: "relation", required: true, collectionId: evenements.id, cascadeDelete: true, maxSelect: 1 },
      { name: "joueur", type: "relation", required: true, collectionId: joueurs.id, cascadeDelete: true, maxSelect: 1 },
      { name: "reponse", type: "select", required: true, maxSelect: 1, values: ["present", "absent", "peutetre"] },
      { name: "mot", type: "text", max: 140 },
    ].concat(dates),
    indexes: ["CREATE UNIQUE INDEX idx_coachvolley_reponses_paire ON coachvolley_reponses (evenement, joueur)"],
  }, ferme));
  app.save(reponses);
}, (app) => {
  ["coachvolley_reponses", "coachvolley_evenements", "coachvolley_joueurs", "coachvolley_equipes",
    "coachvolley_invitations", "coachvolley_membres", "coachvolley_clubs"].forEach((n) => {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  });
});
