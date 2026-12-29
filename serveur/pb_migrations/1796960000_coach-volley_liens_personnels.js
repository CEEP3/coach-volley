/// <reference path="../pb_data/types.d.ts" />
// Coach volley : un lien de réponse personnel par joueur (repondre.html#j=<clé>).
// Chaque joueur du club reçoit une clé secrète de 40 caractères ; les joueurs déjà saisis en reçoivent une ici.
migrate((app) => {
  const joueurs = app.findCollectionByNameOrId("coachvolley_joueurs");
  joueurs.fields.add(new TextField({ name: "cle", max: 64 }));
  joueurs.indexes.push("CREATE UNIQUE INDEX idx_coachvolley_joueurs_cle ON coachvolley_joueurs (cle) WHERE cle != ''");
  app.save(joueurs);
  app.findRecordsByFilter("coachvolley_joueurs", "cle = ''", "", 0, 0).forEach((j) => {
    j.set("cle", $security.randomString(40));
    app.save(j);
  });
}, (app) => {
  const joueurs = app.findCollectionByNameOrId("coachvolley_joueurs");
  joueurs.indexes = joueurs.indexes.filter((i) => i.indexOf("idx_coachvolley_joueurs_cle") < 0);
  joueurs.fields.removeByName("cle");
  app.save(joueurs);
});
