/// <reference path="../pb_data/types.d.ts" />
// Coach volley : « mot de passe oublié ».
// - l'adresse e-mail déjà donnée (coachvolley_contacts) est recopiée sur le compte (champ email de users, caché),
//   car c'est là que PocketBase cherche l'adresse pour envoyer le lien ;
// - l'e-mail envoyé mène à la page du site qui choisit le nouveau mot de passe (et non à l'administration).
// L'envoi lui-même ne marche que quand le serveur d'envoi (SMTP) est réglé dans les paramètres de PocketBase.
const PAGE = "https://serveur.tail43c9a7.ts.net/coach-volley/site/mot-de-passe.html";

migrate((app) => {
  const contacts = arrayOf(new DynamicModel({ user: "", email: "" }));
  app.db().newQuery("SELECT user, email FROM coachvolley_contacts ORDER BY created").all(contacts);
  const prises = {};
  for (const c of contacts) {
    const m = String(c.email).toLowerCase();
    if (prises[m]) continue;                 // une adresse ne peut aller que sur un seul compte
    try {
      const u = app.findRecordById("users", c.user);
      if (u.email()) { prises[u.email().toLowerCase()] = true; continue; }
      const deja = arrayOf(new DynamicModel({ id: "" }));
      app.db().newQuery("SELECT id FROM users WHERE LOWER(email) = {:m} LIMIT 1").bind({ m }).all(deja);
      if (deja.length) { prises[m] = true; continue; }
      u.setEmail(m);
      u.setEmailVisibility(false);
      app.save(u);
      prises[m] = true;
    } catch (_) { /* compte introuvable : on passe */ }
  }

  const users = app.findCollectionByNameOrId("users");
  users.resetPasswordTemplate.subject = "Ton nouveau mot de passe";
  users.resetPasswordTemplate.body =
    "<p>Bonjour,</p>" +
    "<p>Quelqu'un (toi, normalement) a demandé un nouveau mot de passe pour ton compte du studio CEEP3 (Coach volley).</p>" +
    "<p><a href=\"" + PAGE + "?jeton={TOKEN}\" target=\"_blank\" rel=\"noopener\">Choisir un nouveau mot de passe</a></p>" +
    "<p>Le lien marche pendant 30 minutes. Si tu n'as rien demandé, ignore ce message : ton mot de passe ne change pas.</p>" +
    "<p>Coach volley, studio CEEP3</p>";
  users.passwordResetToken.duration = 1800;
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.resetPasswordTemplate.subject = "Reset your {APP_NAME} password";
  users.resetPasswordTemplate.body =
    "<p>Hello,</p><p>Click on the button below to reset your password.</p>" +
    "<p><a class=\"btn\" href=\"{APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}\" target=\"_blank\" rel=\"noopener\">Reset password</a></p>" +
    "<p><i>If you didn't ask to reset your password, you can ignore this email.</i></p><p>Thanks,<br/>{APP_NAME} team</p>";
  app.save(users);
  // Les adresses recopiées restent sur les comptes : elles sont aussi dans coachvolley_contacts, rien n'est perdu.
});
