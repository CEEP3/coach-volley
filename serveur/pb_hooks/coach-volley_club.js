// Coach volley : l'espace club (site/club.html et site/repondre.html). Module chargé par coach-volley_serveur.js,
// qui ajoute ces fonctions à la route POST /api/coachvolley/<fonction>.
//
// Droits (tout est vérifié ici, les collections sont fermées) :
// - un compte appartient à un seul club (coachvolley_membres), comme gestionnaire ou entraîneur ;
// - seul un membre voit son club ; entraîneurs et gestionnaire gèrent équipes, joueurs et événements ;
// - seul le gestionnaire invite, retire un entraîneur, renomme, passe la main ou supprime le club ;
// - créer un club : formule Club ou Structure (essai ou payée) choisie sur la page Compte ;
// - limites : celles de la formule du gestionnaire (Club : 10 entraîneurs gestionnaire compris, 15 équipes ;
//   Structure : sans limite). Si le gestionnaire n'a plus de formule club, rien n'est effacé mais on ne peut
//   plus inviter ni créer d'équipe tant qu'il ne l'a pas reprise ;
// - routes publiques (sans compte) : joueur_public et repondre, avec la clé personnelle du joueur (40 caractères,
//   dans son lien repondre.html#j=<clé>), une limite par adresse et des textes courts. Un lien ne permet de répondre
//   que pour son joueur, aux convocations de son équipe ; il ne montre ni les autres joueurs ni leurs réponses.
//   L'ancien lien d'équipe (#<jeton de l'événement>) ne sert plus à répondre.
//
// Pour l'appli (lot suivant) : club_effectif renvoie les équipes et joueurs du club du compte connecté.

const LIMITES = { club: { entraineurs: 10, equipes: 15 }, structure: { entraineurs: null, equipes: null } };
const MAX = { joueurs: 600, evenements: 1500, invitations: 20 };
const INVITATION_JOURS = 14;
const ID = /^[a-z0-9]{15}$/;
const CLE = /^[A-Za-z0-9]{40}$/;
const CODE = /^[A-Za-z0-9]{24}$/;
const POSTES = ['', 'P', 'R4', 'C', 'L', 'Po'];   // mêmes codes que l'appli (Po = pointu)
const TYPES = ['match', 'entrainement', 'autre'];
const REPONSES = ['present', 'absent', 'peutetre'];

function installer(F, o) {
  const { ErreurSite, compte, resume, aJour, abonnementDe } = o;

  // ---------- Outils ----------
  const texte = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const iso = (r, champ) => { const d = r.getDateTime(champ); return d.isZero() ? null : new Date(d.time().unix() * 1000).toISOString(); };
  const pourPb = (ms) => new Date(ms).toISOString().replace('T', ' ');
  const trouver = (app, coll, id) => { try { return app.findRecordById(coll, id); } catch (_) { return null; } };
  const premier = (app, coll, filtre, p) => { try { return app.findFirstRecordByFilter(coll, filtre, p); } catch (_) { return null; } };
  const tous = (app, coll, filtre, tri, p) => app.findRecordsByFilter(coll, filtre, tri || '', 0, 0, p);
  const nombre = (app, coll, filtre, p) => tous(app, coll, filtre, '', p).length;
  const membreDe = (app, uid) => premier(app, 'coachvolley_membres', 'user = {:u}', { u: uid });
  const pseudo = (app, uid) => { const u = trouver(app, 'users', uid); return u ? u.getString('pseudo') : '?'; };

  // Formule du club = celle de son gestionnaire.
  function formuleClub(app, club) {
    const a = resume(aJour(app, abonnementDe(app, club.getString('gestionnaire'))));
    const ok = (a.formule === 'club' || a.formule === 'structure') && (a.statut === 'essai' || a.statut === 'actif');
    return { formule: ok ? a.formule : null, limites: ok ? LIMITES[a.formule] : { entraineurs: 0, equipes: 0 }, active: ok };
  }
  function ctx(e, app) {
    const a = compte(e);
    const m = membreDe(app, a.id);
    const club = m && trouver(app, 'coachvolley_clubs', m.getString('club'));
    if (!club) throw new ForbiddenError('Tu ne fais partie d\'aucun club.');
    return { a, m, club, cid: club.id, gestionnaire: m.getString('role') === 'gestionnaire' };
  }
  function exigerGestionnaire(c) {
    if (!c.gestionnaire) throw new ForbiddenError('Seul le gestionnaire du club peut faire ça.');
  }
  function duClub(app, coll, id, cid) {
    const r = ID.test(String(id || '')) ? trouver(app, coll, String(id)) : null;
    if (!r || r.getString('club') !== cid) throw new NotFoundError('Introuvable dans ce club.');
    return r;
  }
  function invitationsValides(app, cid) {
    return tous(app, 'coachvolley_invitations', 'club = {:c} && expire > {:t}', 'created', { c: cid, t: pourPb(Date.now()) });
  }

  // Limite par adresse pour les routes publiques (en mémoire, remise à zéro chaque minute).
  function limiter(e, app, quoi, max) {
    let ip = '';
    try { ip = e.realIP(); } catch (_) {}
    const cle = `coachvolley:${quoi}:${ip}`;
    const minute = Math.floor(Date.now() / 60000);
    const v = String(app.store().get(cle) || '');
    const [m, n] = v.split('|').map(Number);
    const total = m === minute ? n + 1 : 1;
    app.store().set(cle, `${minute}|${total}`);
    if (total > max) throw new TooManyRequestsError('Trop de demandes d\'un coup. Patiente une minute.');
  }
  // Prénom seulement pour la page publique : « Léa Martin » devient « Léa M. »
  function prenom(nom) {
    const p = String(nom || '').trim().split(/\s+/);
    return p[0] + (p[1] ? ' ' + p[1][0].toUpperCase() + '.' : '');
  }

  // ---------- Lectures ----------
  const equipeJson = (r) => ({ id: r.id, nom: r.getString('nom'), categorie: r.getString('categorie') });
  const joueurJson = (r) => ({ id: r.id, nom: r.getString('nom'), numero: r.getInt('numero'), poste: r.getString('poste'), niveau: r.getInt('niveau'), equipe: r.getString('equipe'), cle: r.getString('cle') });
  function evenementJson(app, r) {
    const reps = tous(app, 'coachvolley_reponses', 'evenement = {:e}', 'created', { e: r.id }).map((x) => ({
      joueur: x.getString('joueur'), reponse: x.getString('reponse'), mot: x.getString('mot'), quand: iso(x, 'updated'),
    }));
    const compteRep = { present: 0, absent: 0, peutetre: 0 };
    reps.forEach((x) => { compteRep[x.reponse]++; });
    return {
      id: r.id, type: r.getString('type'), titre: r.getString('titre'), debut: iso(r, 'debut'), lieu: r.getString('lieu'),
      note: r.getString('note'), equipe: r.getString('equipe'), reponses: reps, compte: compteRep,
    };
  }
  function resumeClub(app, uid) {
    const m = membreDe(app, uid);
    const club = m && trouver(app, 'coachvolley_clubs', m.getString('club'));
    return club ? { id: club.id, nom: club.getString('nom'), role: m.getString('role') } : null;
  }
  // Ce qu'un membre du club profite comme formule (pour plus tard : synchroPermise, limites de l'appli).
  function formuleParLeClub(app, uid) {
    const m = membreDe(app, uid);
    const club = m && trouver(app, 'coachvolley_clubs', m.getString('club'));
    return club ? formuleClub(app, club).formule : null;
  }

  // ---------- Le compte : on ajoute le club à « moi » ----------
  const moiAvant = F.moi;
  F.moi = (e, app, b) => Object.assign(moiAvant(e, app, b), { club: resumeClub(app, compte(e).id) });

  // Tableau de bord complet du club (ou, sans club, de quoi en créer un).
  F.club = (e, app) => {
    const a = compte(e);
    const m = membreDe(app, a.id);
    if (!m) {
      const ab = resume(aJour(app, abonnementDe(app, a.id)));
      const peut = (ab.formule === 'club' || ab.formule === 'structure') && (ab.statut === 'essai' || ab.statut === 'actif');
      return { club: null, peut_creer: peut, formule: ab.formule, nom_propose: ab.club || '' };
    }
    const c = ctx(e, app);
    const f = formuleClub(app, c.club);
    const membres = tous(app, 'coachvolley_membres', 'club = {:c}', 'created', { c: c.cid }).map((x) => ({
      id: x.id, pseudo: pseudo(app, x.getString('user')), role: x.getString('role'), moi: x.getString('user') === a.id, depuis: iso(x, 'created'),
    }));
    const depuis = pourPb(Date.now() - 30 * 864e5);
    return {
      club: { id: c.cid, nom: c.club.getString('nom'), formule: f.formule, active: f.active, limites: f.limites },
      role: m.getString('role'),
      membres,
      invitations: c.gestionnaire ? invitationsValides(app, c.cid).map((x) => ({ code: x.getString('code'), expire: iso(x, 'expire') })) : [],
      equipes: tous(app, 'coachvolley_equipes', 'club = {:c}', 'created', { c: c.cid }).map(equipeJson),
      joueurs: tous(app, 'coachvolley_joueurs', 'club = {:c}', 'nom', { c: c.cid }).map(joueurJson),
      evenements: tous(app, 'coachvolley_evenements', 'club = {:c} && debut >= {:d}', 'debut', { c: c.cid, d: depuis }).slice(0, 150).map((r) => evenementJson(app, r)),
    };
  };
  // Pour l'appli (lot suivant) : seulement les équipes et les joueurs.
  F.club_effectif = (e, app) => {
    const c = ctx(e, app);
    return {
      club: { id: c.cid, nom: c.club.getString('nom') },
      equipes: tous(app, 'coachvolley_equipes', 'club = {:c}', 'created', { c: c.cid }).map(equipeJson),
      joueurs: tous(app, 'coachvolley_joueurs', 'club = {:c}', 'nom', { c: c.cid }).map(joueurJson),
    };
  };

  // ---------- Le club ----------
  F.club_creer = (e, app, b) => {
    const a = compte(e);
    if (membreDe(app, a.id)) throw new ErreurSite('Tu fais déjà partie d\'un club.');
    const ab = resume(aJour(app, abonnementDe(app, a.id)));
    if (!((ab.formule === 'club' || ab.formule === 'structure') && (ab.statut === 'essai' || ab.statut === 'actif'))) {
      throw new ForbiddenError('Pour créer un club, choisis d\'abord la formule Club ou Structure sur la page Compte (gratuite pendant le lancement).');
    }
    const nom = texte(b.nom || ab.club, 80);
    if (nom.length < 2) throw new ErreurSite('Indique le nom du club.');
    app.runInTransaction((tx) => {
      const club = new Record(tx.findCollectionByNameOrId('coachvolley_clubs'));
      club.set('nom', nom); club.set('gestionnaire', a.id);
      tx.save(club);
      const m = new Record(tx.findCollectionByNameOrId('coachvolley_membres'));
      m.set('club', club.id); m.set('user', a.id); m.set('role', 'gestionnaire');
      tx.save(m);
    });
    return F.club(e, app);
  };
  F.club_renommer = (e, app, b) => {
    const c = ctx(e, app); exigerGestionnaire(c);
    const nom = texte(b.nom, 80);
    if (nom.length < 2) throw new ErreurSite('Indique le nom du club.');
    c.club.set('nom', nom); app.save(c.club);
    return { ok: true };
  };
  F.club_supprimer = (e, app, b) => {
    const c = ctx(e, app); exigerGestionnaire(c);
    if (texte(b.confirmation, 80) !== c.club.getString('nom')) throw new ErreurSite('Écris le nom exact du club pour confirmer.');
    app.delete(c.club);   // membres, invitations, équipes, joueurs, événements et réponses partent avec (cascade)
    return { ok: true };
  };
  F.club_transferer = (e, app, b) => {
    const c = ctx(e, app); exigerGestionnaire(c);
    const cible = duClub(app, 'coachvolley_membres', b.membre, c.cid);
    if (cible.id === c.m.id) throw new ErreurSite('Tu es déjà le gestionnaire.');
    app.runInTransaction((tx) => {
      c.m.set('role', 'entraineur'); tx.save(c.m);
      cible.set('role', 'gestionnaire'); tx.save(cible);
      c.club.set('gestionnaire', cible.getString('user')); tx.save(c.club);
    });
    return { ok: true };
  };

  // ---------- Entraîneurs : invitations par code ou lien ----------
  F.club_inviter = (e, app) => {
    const c = ctx(e, app); exigerGestionnaire(c);
    const f = formuleClub(app, c.club);
    if (!f.active) throw new ForbiddenError('Ta formule ne comprend plus le club : reprends la formule Club ou Structure sur la page Compte pour inviter.');
    const membres = nombre(app, 'coachvolley_membres', 'club = {:c}', { c: c.cid });
    const enCours = invitationsValides(app, c.cid).length;
    if (f.limites.entraineurs !== null && membres + enCours >= f.limites.entraineurs) {
      throw new ErreurSite(`La formule Club compte ${f.limites.entraineurs} entraîneurs au plus (toi compris, invitations en cours comprises). Annule une invitation ou passe en Structure.`);
    }
    if (enCours >= MAX.invitations) throw new ErreurSite('Trop d\'invitations en cours : annule celles qui ne servent plus.');
    const r = new Record(app.findCollectionByNameOrId('coachvolley_invitations'));
    r.set('club', c.cid);
    r.set('code', $security.randomString(24));
    r.set('expire', pourPb(Date.now() + INVITATION_JOURS * 864e5));
    app.save(r);
    return { code: r.getString('code'), expire: iso(r, 'expire') };
  };
  F.club_invitation_annuler = (e, app, b) => {
    const c = ctx(e, app); exigerGestionnaire(c);
    const r = CODE.test(String(b.code || '')) && premier(app, 'coachvolley_invitations', 'code = {:k} && club = {:c}', { k: String(b.code), c: c.cid });
    if (r) app.delete(r);
    return { ok: true };
  };
  function invitationDe(app, code) {
    const r = CODE.test(String(code || '')) && premier(app, 'coachvolley_invitations', 'code = {:k}', { k: String(code) });
    if (!r) throw new NotFoundError('Cette invitation n\'existe pas ou a déjà servi.');
    const fin = r.getDateTime('expire');
    if (fin.isZero() || fin.time().unix() * 1000 < Date.now()) throw new NotFoundError('Cette invitation a expiré : demande-en une nouvelle au gestionnaire du club.');
    return r;
  }
  F.club_invitation_voir = (e, app, b) => {
    const a = compte(e);
    limiter(e, app, 'invitation', 30);
    const r = invitationDe(app, b.code);
    const club = trouver(app, 'coachvolley_clubs', r.getString('club'));
    const m = membreDe(app, a.id);
    return { club: club.getString('nom'), gestionnaire: pseudo(app, club.getString('gestionnaire')), deja: m ? (m.getString('club') === club.id ? 'ce club' : 'autre club') : null };
  };
  F.club_rejoindre = (e, app, b) => {
    const a = compte(e);
    limiter(e, app, 'invitation', 30);
    if (membreDe(app, a.id)) throw new ErreurSite('Tu fais déjà partie d\'un club. Quitte-le d\'abord pour en rejoindre un autre.');
    const r = invitationDe(app, b.code);
    const club = trouver(app, 'coachvolley_clubs', r.getString('club'));
    const f = formuleClub(app, club);
    if (!f.active) throw new ForbiddenError('Le club n\'a plus de formule Club ou Structure : demande à son gestionnaire de la reprendre.');
    const membres = nombre(app, 'coachvolley_membres', 'club = {:c}', { c: club.id });
    if (f.limites.entraineurs !== null && membres >= f.limites.entraineurs) throw new ErreurSite('Le club a déjà atteint le nombre d\'entraîneurs de sa formule.');
    app.runInTransaction((tx) => {
      const m = new Record(tx.findCollectionByNameOrId('coachvolley_membres'));
      m.set('club', club.id); m.set('user', a.id); m.set('role', 'entraineur');
      tx.save(m);
      tx.delete(tx.findRecordById('coachvolley_invitations', r.id));   // usage unique
    });
    return { club: club.getString('nom') };
  };
  F.club_retirer = (e, app, b) => {
    const c = ctx(e, app); exigerGestionnaire(c);
    const cible = duClub(app, 'coachvolley_membres', b.membre, c.cid);
    if (cible.id === c.m.id) throw new ErreurSite('Tu ne peux pas te retirer toi-même : passe la main à un entraîneur ou supprime le club.');
    app.delete(cible);
    return { ok: true };
  };
  F.club_quitter = (e, app) => {
    const c = ctx(e, app);
    if (c.gestionnaire) throw new ErreurSite('Le gestionnaire ne peut pas quitter le club : passe d\'abord la main à un entraîneur, ou supprime le club.');
    app.delete(c.m);
    return { ok: true };
  };

  // ---------- Équipes ----------
  F.equipe_sauver = (e, app, b) => {
    const c = ctx(e, app);
    const nom = texte(b.nom, 40), categorie = texte(b.categorie, 40);
    if (!nom) throw new ErreurSite('Indique le nom de l\'équipe.');
    let r;
    if (b.id) r = duClub(app, 'coachvolley_equipes', b.id, c.cid);
    else {
      const f = formuleClub(app, c.club);
      if (!f.active) throw new ForbiddenError('Le club n\'a plus de formule Club ou Structure : le gestionnaire doit la reprendre sur la page Compte.');
      const n = nombre(app, 'coachvolley_equipes', 'club = {:c}', { c: c.cid });
      if (f.limites.equipes !== null && n >= f.limites.equipes) throw new ErreurSite(`La formule Club compte ${f.limites.equipes} équipes au plus. Passe en Structure pour en avoir plus.`);
      r = new Record(app.findCollectionByNameOrId('coachvolley_equipes'));
      r.set('club', c.cid);
    }
    r.set('nom', nom); r.set('categorie', categorie);
    app.save(r);
    return { equipe: equipeJson(r) };
  };
  F.equipe_supprimer = (e, app, b) => {
    const c = ctx(e, app);
    const r = duClub(app, 'coachvolley_equipes', b.id, c.cid);
    app.runInTransaction((tx) => {
      // Les joueurs restent dans le club, sans équipe ; les événements de l'équipe partent (cascade).
      tx.findRecordsByFilter('coachvolley_joueurs', 'equipe = {:q}', '', 0, 0, { q: r.id }).forEach((j) => { j.set('equipe', ''); tx.save(j); });
      tx.delete(tx.findRecordById('coachvolley_equipes', r.id));
    });
    return { ok: true };
  };

  // ---------- Joueurs ----------
  function equipeOuVide(app, id, cid) {
    return id ? duClub(app, 'coachvolley_equipes', id, cid).id : '';
  }
  F.joueur_sauver = (e, app, b) => {
    const c = ctx(e, app);
    const nom = texte(b.nom, 30);
    if (!nom) throw new ErreurSite('Indique le prénom (ou les initiales) du joueur.');
    const poste = POSTES.includes(String(b.poste || '')) ? String(b.poste || '') : '';
    const numero = Math.max(0, Math.min(99, parseInt(b.numero, 10) || 0));
    const niveau = Math.max(0, Math.min(10, parseInt(b.niveau, 10) || 0));
    let r;
    if (b.id) r = duClub(app, 'coachvolley_joueurs', b.id, c.cid);
    else {
      if (nombre(app, 'coachvolley_joueurs', 'club = {:c}', { c: c.cid }) >= MAX.joueurs) throw new ErreurSite(`Un club compte ${MAX.joueurs} joueurs au plus.`);
      r = new Record(app.findCollectionByNameOrId('coachvolley_joueurs'));
      r.set('club', c.cid);
      r.set('cle', $security.randomString(40));
    }
    r.set('nom', nom); r.set('poste', poste); r.set('numero', numero); r.set('niveau', niveau);
    if (b.equipe !== undefined || !b.id) r.set('equipe', equipeOuVide(app, b.equipe, c.cid));
    app.save(r);
    return { joueur: joueurJson(r) };
  };
  F.joueur_deplacer = (e, app, b) => {
    const c = ctx(e, app);
    const r = duClub(app, 'coachvolley_joueurs', b.id, c.cid);
    r.set('equipe', equipeOuVide(app, b.equipe, c.cid));
    app.save(r);
    return { joueur: joueurJson(r) };
  };
  // Lien personnel perdu ou partagé par erreur : nouvelle clé, l'ancien lien ne marche plus.
  F.joueur_nouveau_lien = (e, app, b) => {
    const c = ctx(e, app);
    const r = duClub(app, 'coachvolley_joueurs', b.id, c.cid);
    r.set('cle', $security.randomString(40));
    app.save(r);
    return { joueur: joueurJson(r) };
  };
  F.joueur_supprimer = (e, app, b) => {
    const c = ctx(e, app);
    app.delete(duClub(app, 'coachvolley_joueurs', b.id, c.cid));   // ses réponses partent avec
    return { ok: true };
  };

  // ---------- Événements (match, entraînement, autre) ----------
  F.evenement_sauver = (e, app, b) => {
    const c = ctx(e, app);
    const type = TYPES.includes(b.type) ? b.type : 'autre';
    const titre = texte(b.titre, 80), lieu = texte(b.lieu, 120), note = texte(b.note, 300);
    const debut = Date.parse(String(b.debut || ''));
    if (titre.length < 2) throw new ErreurSite('Donne un titre à l\'événement (ex. « Match contre … »).');
    if (!isFinite(debut)) throw new ErreurSite('Indique la date et l\'heure.');
    if (debut < Date.now() - 30 * 864e5 || debut > Date.now() + 400 * 864e5) throw new ErreurSite('La date doit être dans l\'année qui vient.');
    const equipe = duClub(app, 'coachvolley_equipes', b.equipe, c.cid).id;
    let r;
    if (b.id) r = duClub(app, 'coachvolley_evenements', b.id, c.cid);
    else {
      if (nombre(app, 'coachvolley_evenements', 'club = {:c}', { c: c.cid }) >= MAX.evenements) throw new ErreurSite('Trop d\'événements : supprime les anciens.');
      r = new Record(app.findCollectionByNameOrId('coachvolley_evenements'));
      r.set('club', c.cid);
      r.set('jeton', $security.randomString(40));   // ancien lien d'équipe, gardé pour le champ obligatoire ; ne sert plus
    }
    if (b.id && r.getString('equipe') !== equipe) {
      // Autre équipe invitée : les réponses de l'ancienne n'ont plus de sens.
      tous(app, 'coachvolley_reponses', 'evenement = {:e}', '', { e: r.id }).forEach((x) => app.delete(x));
    }
    r.set('type', type); r.set('titre', titre); r.set('lieu', lieu); r.set('note', note);
    r.set('debut', pourPb(debut)); r.set('equipe', equipe);
    app.save(r);
    return { evenement: evenementJson(app, r) };
  };
  F.evenement_supprimer = (e, app, b) => {
    const c = ctx(e, app);
    app.delete(duClub(app, 'coachvolley_evenements', b.id, c.cid));
    return { ok: true };
  };

  // ---------- Public : la page de réponse (lien personnel du joueur, sans compte) ----------
  function joueurParCle(app, cle) {
    const j = CLE.test(String(cle || '')) && premier(app, 'coachvolley_joueurs', 'cle = {:k}', { k: String(cle) });
    if (!j) throw new NotFoundError('Ce lien ne marche pas (ou plus) : demande ton lien personnel à ton entraîneur.');
    return j;
  }
  const ouvert = (r) => r.getDateTime('debut').time().unix() * 1000 > Date.now() - 12 * 3600e3;
  // Ce que voit le joueur : son prénom, son équipe, et les convocations de son équipe (des 12 dernières heures
  // aux 120 prochains jours) avec sa propre réponse et le nombre de présents. Rien sur les autres joueurs.
  F.joueur_public = (e, app, b) => {
    limiter(e, app, 'public', 40);
    const j = joueurParCle(app, b.cle);
    const club = trouver(app, 'coachvolley_clubs', j.getString('club'));
    const equipe = j.getString('equipe') && trouver(app, 'coachvolley_equipes', j.getString('equipe'));
    const evs = equipe ? tous(app, 'coachvolley_evenements', 'equipe = {:q} && debut >= {:d} && debut <= {:f}', 'debut',
      { q: equipe.id, d: pourPb(Date.now() - 12 * 3600e3), f: pourPb(Date.now() + 120 * 864e5) }).slice(0, 40) : [];
    return {
      joueur: prenom(j.getString('nom')), club: club ? club.getString('nom') : '', equipe: equipe ? equipe.getString('nom') : '',
      evenements: evs.map((r) => {
        const x = premier(app, 'coachvolley_reponses', 'evenement = {:e} && joueur = {:j}', { e: r.id, j: j.id });
        return {
          id: r.id, type: r.getString('type'), titre: r.getString('titre'), debut: iso(r, 'debut'), lieu: r.getString('lieu'), note: r.getString('note'),
          presents: nombre(app, 'coachvolley_reponses', 'evenement = {:e} && reponse = "present"', { e: r.id }),
          reponse: x ? x.getString('reponse') : '', mot: x ? x.getString('mot') : '', ouvert: ouvert(r),
        };
      }),
    };
  };
  F.repondre = (e, app, b) => {
    limiter(e, app, 'repondre', 12);
    const j = joueurParCle(app, b.cle);
    const r = ID.test(String(b.evenement || '')) ? trouver(app, 'coachvolley_evenements', String(b.evenement)) : null;
    if (!r || !j.getString('equipe') || r.getString('equipe') !== j.getString('equipe')) throw new NotFoundError('Cette convocation n\'est pas pour ton équipe.');
    if (!ouvert(r)) throw new ErreurSite('Cet événement est passé : les réponses sont fermées.');
    if (!REPONSES.includes(b.reponse)) throw new ErreurSite('Choisis présent, absent ou peut-être.');
    let x = premier(app, 'coachvolley_reponses', 'evenement = {:e} && joueur = {:j}', { e: r.id, j: j.id });
    if (!x) {
      x = new Record(app.findCollectionByNameOrId('coachvolley_reponses'));
      x.set('evenement', r.id); x.set('joueur', j.id);
    }
    x.set('reponse', b.reponse); x.set('mot', texte(b.mot, 140));
    app.save(x);
    return { ok: true, presents: nombre(app, 'coachvolley_reponses', 'evenement = {:e} && reponse = "present"', { e: r.id }) };
  };

  return { resumeClub, formuleParLeClub };
}

// Suppression d'un compte : s'il gère un club, le club passe à l'entraîneur le plus ancien (qui devient
// gestionnaire et devra avoir la formule Club pour inviter de nouveaux entraîneurs). Sans entraîneur,
// le club est supprimé avec le compte (cascade), joueurs et événements compris.
function avantSuppressionCompte(app, uid) {
  const clubs = app.findRecordsByFilter('coachvolley_clubs', 'gestionnaire = {:u}', '', 0, 0, { u: uid });
  clubs.forEach((club) => {
    const autres = app.findRecordsByFilter('coachvolley_membres', 'club = {:c} && user != {:u}', 'created', 1, 0, { c: club.id, u: uid });
    if (!autres.length) return;
    const m = autres[0];
    m.set('role', 'gestionnaire'); app.save(m);
    club.set('gestionnaire', m.getString('user')); app.save(club);
  });
}

module.exports = { installer, avantSuppressionCompte };
