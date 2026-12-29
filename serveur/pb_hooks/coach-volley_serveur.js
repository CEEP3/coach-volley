// Coach volley : les routes /api/coachvolley/<fonction>, appelées par coach-volley.pb.js.
// - moi : le compte et son abonnement (formule, statut, jours d'essai restants).
// - choisir : prendre ou changer de formule. Le premier choix payant ouvre un essai gratuit (une fois par compte) ;
//   ensuite le statut passe à « attente_paiement » (le paiement en ligne n'existe pas encore).
// - annuler : arrêter l'abonnement (on revient à Découverte, gratuite). Un fondateur perd alors sa place.
// - contact, contact_maj : l'adresse e-mail de contact (obligatoire pour une formule payante) et l'accord « nouveautés ».
// - charger : les données de l'appli gardées pour ce compte (joueurs, équipes, séances…) et leur version.
// - sauver : enregistrer les données de l'appli. L'appli dit sur quelle version elle s'appuie (version_base) :
//   si le serveur a entre-temps reçu une version plus récente (autre tablette), rien n'est écrasé, on répond
//   « conflit » avec les données du serveur, et l'appli les réunit avec les siennes avant de renvoyer.
// - club, club_… , equipe_…, joueur_…, evenement_…, evenement_public, repondre : l'espace club (coach-volley_club.js).
// Mêmes formules que site/formules.js : changer les deux ensemble.

const FORMULES = {
  decouverte: { prixMois: 0, prixAn: 0, essaiJours: 0 },
  entraineur: { prixMois: 4, prixAn: 35, essaiJours: 30 },
  club: { prixMois: 0, prixAn: 99, essaiJours: 30 },        // à la saison seulement
  structure: { prixMois: null, prixAn: null, essaiJours: 30 }, // sur devis
};
// Lancement : tout essai court au moins jusqu'à cette date (minuit, heure de Paris). Les 100 premiers sont « fondateurs ».
const FIN_LANCEMENT = Date.parse('2027-08-31T22:00:00Z');
const FONDATEURS = 100;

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
// L'essai fini sans paiement : le statut passe tout seul à « attente_paiement ».
function aJour(app, r) {
  if (r && r.getString('statut') === 'essai') {
    const fin = r.getDateTime('fin_essai');
    if (!fin.isZero() && fin.time().unix() * 1000 < Date.now()) { r.set('statut', 'attente_paiement'); app.save(r); }
  }
  return r;
}
function resume(r) {
  if (!r || r.getString('statut') === 'annule') return { formule: 'decouverte', statut: 'gratuit', essai_utilise: !!(r && r.getBool('essai_utilise')) };
  const fin = r.getDateTime('fin_essai');
  const finMs = fin.isZero() ? 0 : fin.time().unix() * 1000;
  const statut = r.getString('statut');
  return {
    formule: r.getString('formule'),
    periodicite: r.getString('periodicite'),
    statut,
    club: r.getString('club'),
    fin_essai: finMs ? new Date(finMs).toISOString() : null,
    jours_restants: statut === 'essai' && finMs ? Math.max(0, Math.ceil((finMs - Date.now()) / 864e5)) : 0,
    essai_utilise: r.getBool('essai_utilise'),
    fondateur: r.getBool('fondateur'),
    rang_fondateur: r.getBool('fondateur') ? r.getInt('rang_fondateur') : 0,
    lancement: finMs >= FIN_LANCEMENT - 864e5,
    depuis: r.getString('created'),
  };
}

// La synchronisation est gratuite pour tous pendant le lancement.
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

// ---------- Fondateurs ----------
// Les 100 premiers comptes qui activent la formule Entraîneur avant la fin du lancement reçoivent une place (1 à 100),
// dans l'ordre d'activation. Une place perdue (abonnement arrêté) n'est pas redonnée : le compte est simple et vérifiable.
function placeFondateur(app, r) {
  if (r.getString('formule') !== 'entraineur' || r.getInt('rang_fondateur') > 0 || Date.now() > FIN_LANCEMENT) return;
  const prises = rows(app, 'SELECT COUNT(*) AS n FROM coachvolley_abonnements WHERE rang_fondateur > 0', {}, { n: 0 })[0].n;
  if (prises >= FONDATEURS) return;
  r.set('fondateur', true);
  r.set('rang_fondateur', prises + 1);
}

function synchroPermise(app, uid) {
  return true;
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
  if (!synchroPermise(app, a.id)) throw new ForbiddenError('La synchronisation n\'est pas comprise dans ta formule.');
}

const F = {
  // Sans compte : la page « mot de passe oublié » demande si l'envoi d'e-mails est en service.
  config(e, app) {
    return { reinitialisation: !!app.settings().smtp.enabled };
  },
  moi(e, app) {
    const a = compte(e);
    return { pseudo: a.getString('pseudo'), abonnement: resume(aJour(app, abonnementDe(app, a.id))), contact: resumeContact(contactDe(app, a.id)) };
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
      if (r) { r.set('statut', 'annule'); r.set('fondateur', false); app.save(r); }
      return { abonnement: resume(r) };
    }
    if (!r) {
      r = new Record(app.findCollectionByNameOrId('coachvolley_abonnements'));
      r.set('user', a.id);
    }
    const statutAvant = r.getString('statut');
    r.set('formule', id);
    if (id !== 'entraineur') r.set('fondateur', false);   // le prix fondateur ne vaut que pour Entraîneur : changer de formule fait perdre la place
    r.set('periodicite', periodicite);
    r.set('club', club);
    if (statutAvant === 'actif') {
      // Déjà payé : on garde « actif », le changement de prix se règle à la main.
    } else if (statutAvant === 'essai') {
      // Changer de formule pendant l'essai ne le rallonge pas.
    } else if (!r.getBool('essai_utilise')) {
      r.set('statut', 'essai');
      r.set('essai_utilise', true);
      const fin = Math.max(Date.now() + f.essaiJours * 864e5, FIN_LANCEMENT);
      r.set('fin_essai', new Date(fin).toISOString().replace('T', ' '));
    } else {
      r.set('statut', 'attente_paiement');
    }
    if (r.getString('statut') !== 'annule') placeFondateur(app, r);
    app.save(r);
    return { abonnement: resume(r) };
  }),
  annuler(e, app) {
    const a = compte(e);
    const r = abonnementDe(app, a.id);
    if (r) { r.set('statut', 'annule'); r.set('fondateur', false); app.save(r); }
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
