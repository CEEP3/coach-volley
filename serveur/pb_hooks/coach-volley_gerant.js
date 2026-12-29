// Coach volley : l'espace du gérant (site/gerant.html) et les codes. Module chargé par coach-volley_serveur.js,
// qui ajoute ces fonctions à la route POST /api/coachvolley/<fonction>.
//
// - code_utiliser (compte connecté) : un entraîneur entre un code reçu du gérant ;
// - gerant_… (réservé aux comptes de coachvolley_gerants, ajoutés à la main dans l'administration PocketBase) :
//   tableau (comptes Coach volley, codes, journal, chiffres), accorder / retirer (accès offert, prix réservé),
//   code_creer / code_basculer.
// RGPD : le gérant voit ce qu'il faut pour gérer les abonnements (pseudo, e-mail, formule, club, dates), jamais
// les joueurs ni les données d'entraînement. Chaque action est notée dans coachvolley_journal (gardé 1 an).

const SORTES = ['offert', 'prix'];
const CODE = /^[A-Z0-9-]{4,32}$/;

function installer(F, o) {
  const { ErreurSite, compte, resume, aJour, abonnementDe, contactDe, FORMULES } = o;
  const PAYANTES = Object.keys(FORMULES).filter((k) => k !== 'decouverte');

  const trouver = (app, coll, id) => { try { return app.findRecordById(coll, id); } catch (_) { return null; } };
  const premier = (app, coll, filtre, p) => { try { return app.findFirstRecordByFilter(coll, filtre, p); } catch (_) { return null; } };
  const pourPb = (ms) => new Date(ms).toISOString().replace('T', ' ');
  const iso = (r, champ) => { const d = r.getDateTime(champ); return d.isZero() ? null : new Date(d.time().unix() * 1000).toISOString(); };
  const ms = (r, champ) => { const d = r.getDateTime(champ); return d.isZero() ? 0 : d.time().unix() * 1000; };
  const texte = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const pseudoDe = (app, uid) => { const u = trouver(app, 'users', uid); return u ? u.getString('pseudo') : '?'; };

  function estGerant(app, uid) { return !!premier(app, 'coachvolley_gerants', 'user = {:u}', { u: uid }); }
  function gerant(e, app) {
    const a = compte(e);
    if (!estGerant(app, a.id)) throw new ForbiddenError('Page réservée au gérant de Coach volley.');
    return a;
  }
  function noter(app, qui, action, cible, detail) {
    const j = new Record(app.findCollectionByNameOrId('coachvolley_journal'));
    j.set('gerant', qui); j.set('action', action); j.set('cible', String(cible || '').slice(0, 60)); j.set('detail', String(detail || '').slice(0, 300));
    app.save(j);
  }
  function abonnementOuNouveau(app, uid) {
    let r = aJour(app, abonnementDe(app, uid));
    if (!r) {
      r = new Record(app.findCollectionByNameOrId('coachvolley_abonnements'));
      r.set('user', uid); r.set('statut', 'attente_paiement'); r.set('periodicite', 'saison'); r.set('formule', 'decouverte');
    }
    return r;
  }
  // Donne la formule pendant N mois (prolonge si c'est déjà la même formule offerte),
  // ou à vie (mois = 'vie' : offert sans date de fin). Une formule déjà offerte à vie le reste.
  function offrir(r, formule, mois) {
    const meme = r.getString('formule') === formule && r.getString('statut') === 'offert';
    const dejaAVie = meme && !ms(r, 'offert_jusqua');
    r.set('formule', formule); r.set('statut', 'offert');
    if (mois === 'vie' || dejaAVie) r.set('offert_jusqua', '');
    else {
      const depart = Math.max(Date.now(), meme ? ms(r, 'offert_jusqua') : 0);
      const fin = new Date(depart); fin.setMonth(fin.getMonth() + mois);
      r.set('offert_jusqua', pourPb(fin.getTime()));
    }
    if (!FORMULES[formule].prixMois) r.set('periodicite', 'saison');
  }
  // Prix réservé pour une formule : l'accès s'ouvrira au paiement (ou tout de suite si déjà offert ou payé).
  function reserver(r, formule, prix) {
    const garde = r.getString('formule') === formule && ['actif', 'offert'].includes(r.getString('statut'));
    r.set('formule', formule);
    if (!garde) r.set('statut', 'attente_paiement');
    r.set('prix_reserve', prix);
    r.set('periodicite', 'saison');
  }

  // ---------- « moi » dit si le compte est gérant (pour afficher le lien) ----------
  const moiAvant = F.moi;
  F.moi = (e, app, b) => Object.assign(moiAvant(e, app, b), { gerant: estGerant(app, compte(e).id) });

  // ---------- Un entraîneur utilise un code ----------
  F.code_utiliser = (e, app, b) => {
    const a = compte(e);
    const saisi = String(b.code || '').toUpperCase().replace(/\s+/g, '');
    const c = CODE.test(saisi) && premier(app, 'coachvolley_codes', 'code = {:c}', { c: saisi });
    const exp = c ? ms(c, 'expire') : 0;
    if (!c || !c.getBool('actif') || (exp && exp < Date.now()) || c.getInt('utilisations') >= c.getInt('max_utilisations')) {
      throw new ErreurSite('Ce code ne marche pas (ou plus). Vérifie l\'orthographe, ou demande-en un nouveau.');
    }
    if (!contactDe(app, a.id)) throw new ErreurSite('Indique d\'abord ton adresse e-mail (juste au-dessus) : c\'est par elle qu\'on te prévient avant la fin de l\'accès.');
    const r = abonnementOuNouveau(app, a.id);
    if (r.getString('code') === saisi) throw new ErreurSite('Tu as déjà utilisé ce code.');
    const formule = c.getString('formule');
    if (c.getString('sorte') === 'offert') offrir(r, formule, c.getInt('mois') || 'vie');
    else reserver(r, formule, c.getFloat('prix'));
    if (formule === 'club' || formule === 'structure') { if (!r.getString('club') && b.club) r.set('club', texte(b.club, 80)); }
    r.set('code', saisi);
    app.save(r);
    c.set('utilisations', c.getInt('utilisations') + 1);
    app.save(c);
    noter(app, '', 'code utilisé', a.getString('pseudo'), saisi);
    return { abonnement: resume(r) };
  };

  // ---------- Tableau du gérant ----------
  F.gerant_tableau = (e, app) => {
    const g = gerant(e, app);
    // Journal gardé 1 an ; une consultation notée au plus une fois par heure.
    app.db().newQuery('DELETE FROM coachvolley_journal WHERE created < {:d}').bind({ d: pourPb(Date.now() - 365 * 864e5) }).execute();
    const cle = 'coachvolley:gerant-vu:' + g.id, heure = Math.floor(Date.now() / 3600e3);
    if (app.store().get(cle) !== heure) { app.store().set(cle, heure); noter(app, g.getString('pseudo'), 'consultation', '', 'tableau des comptes'); }

    // Les comptes Coach volley = ceux qui ont un abonnement, une adresse, des données ou un club (pas les joueurs des autres jeux).
    const ids = arrayOf(new DynamicModel({ u: '' }));
    app.db().newQuery(`SELECT user AS u FROM coachvolley_abonnements UNION SELECT user FROM coachvolley_contacts
      UNION SELECT user FROM coachvolley_donnees UNION SELECT user FROM coachvolley_membres LIMIT 5000`).all(ids);
    const comptes = [];
    for (const x of ids) {
      const u = trouver(app, 'users', x.u);
      if (!u) continue;
      const ab = aJour(app, abonnementDe(app, u.id));
      const ct = contactDe(app, u.id);
      const m = premier(app, 'coachvolley_membres', 'user = {:u}', { u: u.id });
      const club = m && trouver(app, 'coachvolley_clubs', m.getString('club'));
      const d = premier(app, 'coachvolley_donnees', 'user = {:u}', { u: u.id });
      const s = resume(ab);
      comptes.push({
        id: u.id, pseudo: u.getString('pseudo'), inscrit: u.getString('created'),
        email: ct ? ct.getString('email') : '', nouveautes: ct ? ct.getBool('nouveautes') : false,
        formule: s.formule, statut: s.statut, periodicite: s.periodicite || '', offert_jusqua: s.offert_jusqua || null, a_vie: !!s.a_vie,
        prix_reserve: s.prix_reserve || 0, code: s.code || '', note: ab ? ab.getString('note_gerant') : '',
        club: club ? club.getString('nom') : (s.club || ''), role: m ? m.getString('role') : '',
        synchro: d ? d.getString('updated') : null,
      });
    }
    comptes.sort((p, q) => (q.inscrit > p.inscrit ? 1 : -1));
    const codes = app.findRecordsByFilter('coachvolley_codes', 'id != ""', '-created', 500, 0).map((c) => ({
      id: c.id, code: c.getString('code'), formule: c.getString('formule'), sorte: c.getString('sorte'), mois: c.getInt('mois'),
      prix: c.getFloat('prix'), max: c.getInt('max_utilisations'), utilisations: c.getInt('utilisations'), expire: iso(c, 'expire'),
      actif: c.getBool('actif'), note: c.getString('note'), cree: c.getString('created'),
    }));
    const journal = app.findRecordsByFilter('coachvolley_journal', 'id != ""', '-created', 100, 0).map((j) => ({
      quand: j.getString('created'), gerant: j.getString('gerant'), action: j.getString('action'), cible: j.getString('cible'), detail: j.getString('detail'),
    }));
    return { comptes, codes, journal, formules: PAYANTES };
  };

  // Offrir un accès (mois > 0) et/ou réserver un prix (prix >= 0, à la saison), avec une note.
  F.gerant_accorder = (e, app, b) => {
    const g = gerant(e, app);
    const u = trouver(app, 'users', String(b.user || ''));
    if (!u) throw new ErreurSite('Compte introuvable.');
    const formule = String(b.formule || '');
    if (!PAYANTES.includes(formule)) throw new ErreurSite('Choisis une formule payante.');
    const aVie = b.a_vie === true;
    const mois = aVie ? 'vie' : Math.max(0, Math.min(36, parseInt(b.mois, 10) || 0));
    const prix = b.prix === '' || b.prix == null ? null : Math.max(0, Math.min(10000, Number(String(b.prix).replace(',', '.')) || 0));
    if (!mois && prix === null) throw new ErreurSite('Indique un nombre de mois offerts (ou « à vie »), un prix réservé, ou les deux.');
    const r = abonnementOuNouveau(app, u.id);
    if (prix !== null) reserver(r, formule, prix);
    if (mois) offrir(r, formule, mois);
    if (b.note !== undefined) r.set('note_gerant', texte(b.note, 200));
    app.save(r);
    noter(app, g.getString('pseudo'), 'accord', u.getString('pseudo'), `${formule}${aVie ? ', offert à vie' : mois ? `, ${mois} mois offerts` : ''}${prix !== null ? `, prix réservé ${prix} €/saison` : ''}`);
    return { abonnement: resume(r) };
  };
  F.gerant_retirer = (e, app, b) => {
    const g = gerant(e, app);
    const u = trouver(app, 'users', String(b.user || ''));
    const r = u && abonnementDe(app, u.id);
    if (!r) throw new ErreurSite('Ce compte n\'a pas d\'abonnement.');
    if (b.quoi === 'prix') r.set('prix_reserve', 0);
    else { if (r.getString('statut') === 'offert') r.set('statut', 'attente_paiement'); r.set('offert_jusqua', ''); }
    app.save(r);
    noter(app, g.getString('pseudo'), b.quoi === 'prix' ? 'prix retiré' : 'accès retiré', u.getString('pseudo'), '');
    return { abonnement: resume(r) };
  };

  // ---------- Codes ----------
  F.gerant_code_creer = (e, app, b) => {
    const g = gerant(e, app);
    let code = String(b.code || '').toUpperCase().replace(/\s+/g, '');
    if (!code) code = 'CV-' + $security.randomStringWithAlphabet(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
    if (!CODE.test(code)) throw new ErreurSite('Le code : 4 à 32 lettres sans accent, chiffres ou tirets.');
    if (premier(app, 'coachvolley_codes', 'code = {:c}', { c: code })) throw new ErreurSite('Ce code existe déjà.');
    const formule = String(b.formule || '');
    if (!PAYANTES.includes(formule)) throw new ErreurSite('Choisis une formule payante.');
    const sorte = SORTES.includes(b.sorte) ? b.sorte : '';
    if (!sorte) throw new ErreurSite('Choisis : accès offert ou prix réservé.');
    const aVie = sorte === 'offert' && b.a_vie === true;   // gardé avec mois = 0
    const mois = aVie ? 0 : Math.max(0, Math.min(36, parseInt(b.mois, 10) || 0));
    const prix = Math.max(0, Math.min(10000, Number(String(b.prix || 0).replace(',', '.')) || 0));
    if (sorte === 'offert' && !mois && !aVie) throw new ErreurSite('Indique combien de mois sont offerts (ou « à vie »).');
    const max = Math.max(1, Math.min(10000, parseInt(b.max, 10) || 1));
    const exp = b.expire ? Date.parse(String(b.expire)) : 0;
    if (b.expire && !isFinite(exp)) throw new ErreurSite('Date de fin du code illisible.');
    const c = new Record(app.findCollectionByNameOrId('coachvolley_codes'));
    c.set('code', code); c.set('formule', formule); c.set('sorte', sorte); c.set('mois', sorte === 'offert' ? mois : 0);
    c.set('prix', sorte === 'prix' ? prix : 0); c.set('max_utilisations', max); c.set('utilisations', 0); c.set('actif', true);
    if (exp) c.set('expire', pourPb(exp));
    c.set('note', texte(b.note, 200));
    app.save(c);
    noter(app, g.getString('pseudo'), 'code créé', code, `${formule}, ${sorte === 'offert' ? (aVie ? 'offert à vie' : mois + ' mois offerts') : 'prix ' + prix + ' €/saison'}, ${max} utilisation(s)`);
    return { ok: true, code };
  };
  F.gerant_code_basculer = (e, app, b) => {
    const g = gerant(e, app);
    const c = trouver(app, 'coachvolley_codes', String(b.id || ''));
    if (!c) throw new ErreurSite('Code introuvable.');
    c.set('actif', !!b.actif);
    app.save(c);
    noter(app, g.getString('pseudo'), b.actif ? 'code réactivé' : 'code désactivé', c.getString('code'), '');
    return { ok: true };
  };

  return { estGerant };
}

module.exports = { installer };
