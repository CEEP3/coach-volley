// Coach volley : les routes /api/coachvolley/<fonction>, appelées par coach-volley.pb.js.
// - moi : le compte et son abonnement (formule, statut, accès offert, prix réservé).
// - choisir : prendre ou changer de formule. Pas d'essai gratuit : une formule payante passe « attente_paiement »
//   (le paiement en ligne n'existe pas encore). Seul le gérant ouvre l'accès : statut « offert » jusqu'à une date,
//   donné à la main ou par un code (coach-volley_gerant.js, routes code_utiliser et gerant_…).
// - annuler : résilier (on revient à Découverte, gratuite). L'accès offert et le prix réservé sont perdus.
// - contact, contact_maj : l'adresse e-mail de contact (obligatoire pour une formule payante) et l'accord « nouveautés ».
// - charger : les données de l'appli gardées pour ce compte (joueurs, équipes, séances…) et leur version.
// - sauver : enregistrer les données de l'appli. L'appli dit sur quelle version elle s'appuie (version_base) :
//   si le serveur a entre-temps reçu une version plus récente (autre tablette), rien n'est écrasé, on répond
//   « conflit » avec les données du serveur, et l'appli les réunit avec les siennes avant de renvoyer.
// - club, club_… , equipe_…, joueur_…, evenement_…, evenement_public, repondre : l'espace club (coach-volley_club.js).
// - code_utiliser, gerant_… : les codes et l'espace du gérant (coach-volley_gerant.js).
// Mêmes formules que site/formules.js : changer les deux ensemble.

const FORMULES = {
  decouverte: { prixMois: 0, prixAn: 0 },
  entraineur: { prixMois: 4, prixAn: 35 },
  club: { prixMois: 0, prixAn: 99 },        // à la saison seulement
  structure: { prixMois: null, prixAn: null }, // sur devis
};
// Statuts qui ouvrent la formule choisie (« essai » : ancien statut, plus donné mais encore compris).
const OUVERTS = ['actif', 'offert', 'essai'];

class ErreurSite extends Error {}

function rows(app, sql, params, modele) {
  const out = arrayOf(new DynamicModel(modele));
  app.db().newQuery(sql).bind(params || {}).all(out);
  return out.map((m) => { const o = {}; for (const k in modele) o[k] = m[k]; return o; });
}

function compte(e) {
  const a = e.auth;
  if (!a || a.collection().name !== 'users') throw new UnauthorizedError('Connecte-toi d\'abord.');
  return a;
}
function abonnementDe(app, uid) {
  try { return app.findFirstRecordByFilter('coachvolley_abonnements', 'user = {:u}', { u: uid }); } catch (_) { return null; }
}
// Un accès offert (ou un ancien essai) arrivé à sa fin : le statut passe tout seul à « attente_paiement ».
function aJour(app, r) {
  const s = r ? r.getString('statut') : '';
  if (s === 'essai' || s === 'offert') {
    const fin = r.getDateTime(s === 'essai' ? 'fin_essai' : 'offert_jusqua');
    if (!fin.isZero() && fin.time().unix() * 1000 < Date.now()) { r.set('statut', 'attente_paiement'); app.save(r); }
  }
  return r;
}
function resume(r) {
  if (!r || r.getString('statut') === 'annule' || r.getString('formule') === 'decouverte') return { formule: 'decouverte', statut: 'gratuit', ouvert: true };
  const statut = r.getString('statut');
  const fin = r.getDateTime(statut === 'essai' ? 'fin_essai' : 'offert_jusqua');
  const finMs = fin.isZero() ? 0 : fin.time().unix() * 1000;
  return {
    formule: r.getString('formule'),
    periodicite: r.getString('periodicite'),
    statut,
    ouvert: OUVERTS.includes(statut),
    club: r.getString('club'),
    offert_jusqua: (statut === 'offert' || statut === 'essai') && finMs ? new Date(finMs).toISOString() : null,
    jours_restants: (statut === 'offert' || statut === 'essai') && finMs ? Math.max(0, Math.ceil((finMs - Date.now()) / 864e5)) : 0,
    a_vie: statut === 'offert' && !finMs,
    prix_reserve: r.getFloat('prix_reserve') || 0,
    code: r.getString('code'),
    depuis: r.getString('created'),
  };
}

// La synchronisation est ouverte à tous pour l'instant.
// Pour la réserver plus tard à certaines formules, c'est ici (et seulement ici) : renvoyer false selon
// resume(aJour(app, abonnementDe(app, uid))).formule. L'appli affiche alors le message de l'erreur 403.
// ---------- Adresse e-mail de contact ----------
const RE_EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
function contactDe(app, uid) {
  try { return app.findFirstRecordByFilter('coachvolley_contacts', 'user = {:u}', { u: uid }); } catch (_) { return null; }
}
const resumeContact = (r) => ({ email: r ? r.getString('email') : '', nouveautes: r ? r.getBool('nouveautes') : false });
function enregistrerContact(app, uid, email, nouveautes) {
  email = String(email || '').trim().toLowerCase();
  let r = contactDe(app, uid);
  if (!email) { if (r) app.delete(r); adresseDuCompte(app, uid, ''); return resumeContact(null); }
  if (email.length > 254 || !RE_EMAIL.test(email)) throw new ErreurSite('Cette adresse e-mail ne semble pas valide.');
  const deja = rows(app, 'SELECT id FROM users WHERE LOWER(email) = {:m} AND id != {:u} LIMIT 1', { m: email, u: uid }, { id: '' });
  if (deja.length) throw new ErreurSite('Cette adresse e-mail est déjà liée à un autre compte. Utilise une autre adresse, ou connecte-toi à ce compte-là.');
  adresseDuCompte(app, uid, email);
  if (!r) { r = new Record(app.findCollectionByNameOrId('coachvolley_contacts')); r.set('user', uid); }
  r.set('email', email);
  r.set('nouveautes', !!nouveautes);
  app.save(r);
  return resumeContact(r);
}

// L'adresse est aussi posée sur le compte du studio (champ email de users, jamais visible des autres) :
// c'est elle que PocketBase utilise pour le lien « mot de passe oublié ».
function adresseDuCompte(app, uid, email) {
  const u = app.findRecordById('users', uid);
  if (u.email() === email) return;
  u.setEmail(email);
  u.setEmailVisibility(false);
  app.save(u);
}

// PocketBase invalide toutes les sessions d'un compte dont l'adresse e-mail change (nouvelle « tokenKey »).
// Les routes qui peuvent changer l'adresse renvoient donc un nouveau jeton (nouveau_jeton), que le site garde :
// sans ça, l'entraîneur serait déconnecté juste après avoir donné son adresse.
function avecNouveauJeton(fn) {
  return (e, app, b) => {
    const a = compte(e);
    const avant = a.tokenKey();
    const res = fn(e, app, b);
    const u = app.findRecordById('users', a.id);
    if (u.tokenKey() !== avant) res.nouveau_jeton = u.newAuthToken();
    return res;
  };
}

// La formule dont le compte profite vraiment : la sienne si elle est ouverte et payante (ou offerte),
// sinon celle de son club ; « decouverte » sinon. Le gérant a tout, pour montrer l'appli.
function formuleEffective(app, uid) {
  if (GERANT.estGerant(app, uid)) return 'structure';
  const a = resume(aJour(app, abonnementDe(app, uid)));
  if (a.ouvert && a.formule !== 'decouverte') return a.formule;
  return CLUB.formuleParLeClub(app, uid) || 'decouverte';
}
// Ce que l'appli ouvre selon la formule (l'appli le garde pour marcher sans internet).
function droitsDe(formule) {
  const payant = formule !== 'decouverte';
  const haut = formule === 'structure';   // statistiques de match, plans de jeu, tableur
  return { formule, cinq_un: payant, synchro: payant, equipes: payant ? null : 1, situations: payant ? null : 3, image: payant, lien: payant, impression: payant, exercices: payant, stats: haut, plans: haut, export: haut };
}
function synchroPermise(app, uid) {
  return formuleEffective(app, uid) !== 'decouverte';
}
const TAILLE_MAX = 1500000;   // caractères de JSON par compte (la collection accepte 2 Mo)
function donneesDe(app, uid) {
  try { return app.findFirstRecordByFilter('coachvolley_donnees', 'user = {:u}', { u: uid }); } catch (_) { return null; }
}
function lire(r) {
  if (!r) return null;
  try { const t = r.getString('donnees'); return t && t !== 'null' ? JSON.parse(t) : null; } catch (_) { return null; }
}
function etat(r) {
  return { version: r ? r.getInt('version') : 0, appareil: r ? r.getString('appareil') : '', maj: r ? r.getString('updated') : null };
}
function verifierSynchro(app, a) {
  if (!synchroPermise(app, a.id)) throw new ForbiddenError('La synchronisation entre appareils fait partie des formules payantes (Entraîneur, Club, Structure).');
}

const F = {
  // Sans compte : la page « mot de passe oublié » demande si l'envoi d'e-mails est en service.
  config(e, app) {
    return { reinitialisation: !!app.settings().smtp.enabled };
  },
  moi(e, app) {
    const a = compte(e);
    return { pseudo: a.getString('pseudo'), abonnement: resume(aJour(app, abonnementDe(app, a.id))), contact: resumeContact(contactDe(app, a.id)), droits: droitsDe(formuleEffective(app, a.id)) };
  },
  contact(e, app) {
    return resumeContact(contactDe(app, compte(e).id));
  },
  contact_maj: avecNouveauJeton((e, app, b) => {
    const a = compte(e);
    return { contact: enregistrerContact(app, a.id, b.email, b.nouveautes) };
  }),
  choisir: avecNouveauJeton((e, app, b) => {
    const a = compte(e);
    const id = String(b.formule || '');
    const f = FORMULES[id];
    if (!f) throw new ErreurSite('Formule inconnue.');
    const periodicite = (b.periodicite === 'saison' || !f.prixMois) ? 'saison' : 'mois';
    const club = (id === 'club' || id === 'structure') ? String(b.club || '').trim().slice(0, 80) : '';
    if ((id === 'club' || id === 'structure') && club.length < 2) throw new ErreurSite('Indique le nom du club.');
    if (b.email !== undefined) enregistrerContact(app, a.id, b.email, b.nouveautes);
    if (id !== 'decouverte' && !contactDe(app, a.id)) throw new ErreurSite('Indique ton adresse e-mail : c\'est elle qui te préviendra avant l\'ouverture du paiement, et avant chaque renouvellement.');
    let r = aJour(app, abonnementDe(app, a.id));
    if (id === 'decouverte') {
      if (r) { r.set('statut', 'annule'); r.set('prix_reserve', 0); r.set('offert_jusqua', ''); app.save(r); }
      return { abonnement: resume(r) };
    }
    if (!r) {
      r = new Record(app.findCollectionByNameOrId('coachvolley_abonnements'));
      r.set('user', a.id);
    }
    // Même formule déjà ouverte (payée ou offerte) : on garde. Sinon : en attente du paiement, sans essai gratuit.
    const garde = r.getString('formule') === id && OUVERTS.includes(r.getString('statut'));
    if (r.getString('formule') !== id) r.set('prix_reserve', 0);   // un prix réservé ne vaut que pour sa formule
    r.set('formule', id);
    r.set('periodicite', periodicite);
    r.set('club', club);
    if (!garde) r.set('statut', 'attente_paiement');
    app.save(r);
    return { abonnement: resume(r) };
  }),
  annuler(e, app) {
    const a = compte(e);
    const r = abonnementDe(app, a.id);
    if (r) { r.set('statut', 'annule'); r.set('prix_reserve', 0); r.set('offert_jusqua', ''); app.save(r); }
    return { abonnement: resume(r) };
  },
  charger(e, app) {
    const a = compte(e);
    verifierSynchro(app, a);
    const r = donneesDe(app, a.id);
    return Object.assign(etat(r), { donnees: lire(r) });
  },
  sauver(e, app, b) {
    const a = compte(e);
    verifierSynchro(app, a);
    const d = b.donnees;
    if (!d || typeof d !== 'object' || Array.isArray(d) || !Array.isArray(d.players) || !Array.isArray(d.teams)) throw new ErreurSite('Données illisibles.');
    if (JSON.stringify(d).length > TAILLE_MAX) throw new ErreurSite('Trop de données à garder sur le serveur (1,5 Mo au plus).');
    const base = Math.max(0, parseInt(b.version_base, 10) || 0);
    let r = donneesDe(app, a.id);
    const actuelle = r ? r.getInt('version') : 0;
    // Une autre tablette a envoyé entre-temps : on n'écrase rien, l'appli réunit les deux et renvoie.
    if (actuelle !== base) return Object.assign(etat(r), { conflit: true, donnees: lire(r) });
    if (!r) {
      r = new Record(app.findCollectionByNameOrId('coachvolley_donnees'));
      r.set('user', a.id);
    }
    r.set('donnees', d);
    r.set('version', actuelle + 1);
    r.set('appareil', String(b.appareil || '').slice(0, 80));
    app.save(r);
    return Object.assign(etat(r), { conflit: false });
  },
};

// L'espace club ajoute ses fonctions à F (et le club du compte à « moi »).
const CLUB = require(`${__hooks}/coach-volley_club.js`).installer(F, { ErreurSite, compte, resume, aJour, abonnementDe });
// Les codes et l'espace du gérant ajoutent les leurs (et « gerant » à « moi »).
// La suite du club : bibliothèque, planning de saison, séances faites.
require(`${__hooks}/coach-volley_club_suite.js`).installer(F, { ErreurSite, CLUB });
const GERANT = require(`${__hooks}/coach-volley_gerant.js`).installer(F, { ErreurSite, compte, resume, aJour, abonnementDe, contactDe, FORMULES });

function appel(e) {
  const fn = e.request.pathValue('fn');
  if (!Object.prototype.hasOwnProperty.call(F, fn)) throw new NotFoundError('Fonction inconnue.');
  let b = {};
  try { b = e.requestInfo().body || {}; } catch (_) { b = {}; }
  try {
    const r = F[fn](e, e.app, b);
    return e.json(200, r === undefined ? null : r);
  } catch (err) {
    if (err instanceof ErreurSite) throw new BadRequestError(err.message);
    throw err;
  }
}

module.exports = { appel, FORMULES };
