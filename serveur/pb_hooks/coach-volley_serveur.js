// Coach volley : les routes /api/coachvolley/<fonction>, appelées par coach-volley.pb.js.
// - moi : le compte et son abonnement (formule, statut, jours d'essai restants).
// - choisir : prendre ou changer de formule. Le premier choix payant ouvre un essai gratuit (une fois par compte) ;
//   ensuite le statut passe à « attente_paiement » (le paiement en ligne n'existe pas encore).
// - annuler : arrêter l'abonnement (on revient à Découverte, gratuite).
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
    lancement: finMs >= FIN_LANCEMENT - 864e5,
    depuis: r.getString('created'),
  };
}

const F = {
  moi(e, app) {
    const a = compte(e);
    return { pseudo: a.getString('pseudo'), abonnement: resume(aJour(app, abonnementDe(app, a.id))) };
  },
  choisir(e, app, b) {
    const a = compte(e);
    const id = String(b.formule || '');
    const f = FORMULES[id];
    if (!f) throw new ErreurSite('Formule inconnue.');
    const periodicite = (b.periodicite === 'saison' || !f.prixMois) ? 'saison' : 'mois';
    const club = (id === 'club' || id === 'structure') ? String(b.club || '').trim().slice(0, 80) : '';
    if ((id === 'club' || id === 'structure') && club.length < 2) throw new ErreurSite('Indique le nom du club.');
    let r = aJour(app, abonnementDe(app, a.id));
    if (id === 'decouverte') {
      if (r) { r.set('statut', 'annule'); app.save(r); }
      return { abonnement: resume(r) };
    }
    if (!r) {
      r = new Record(app.findCollectionByNameOrId('coachvolley_abonnements'));
      r.set('user', a.id);
    }
    const statutAvant = r.getString('statut');
    r.set('formule', id);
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
      const deja = rows(app, 'SELECT COUNT(*) AS n FROM coachvolley_abonnements WHERE fondateur = TRUE', {}, { n: 0 })[0].n;
      if (deja < FONDATEURS) r.set('fondateur', true);
    } else {
      r.set('statut', 'attente_paiement');
    }
    app.save(r);
    return { abonnement: resume(r) };
  },
  annuler(e, app) {
    const a = compte(e);
    const r = abonnementDe(app, a.id);
    if (r) { r.set('statut', 'annule'); app.save(r); }
    return { abonnement: resume(r) };
  },
};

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
