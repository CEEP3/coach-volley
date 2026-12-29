// Coach volley : la suite de l'espace club. Module chargé par coach-volley_serveur.js (route POST /api/coachvolley/<fonction>).
//
// - Bibliothèque du club : les entraîneurs y partagent des séances, des exercices et des situations d'ardoise
//   depuis l'appli ; tous les membres les voient et les prennent (copie dans leur appli). Supprimer : l'auteur
//   ou le gestionnaire.
// - Planning de saison : des cycles (du … au …, un titre, un objectif), pour une équipe ou tout le club, affichés
//   avec les matchs. Tous les membres gèrent le planning, comme les convocations.
// - Séances faites : l'appli note une séance (nom, durée, temps par thème, exercices) ; le gestionnaire voit
//   tout le club (tableau de bord du responsable technique), un entraîneur voit les siennes.
// Il faut un club dont la formule est active (Club ou Structure) pour ajouter quoi que ce soit ; rien n'est effacé
// sinon.

const SORTES = ['seance', 'exercice', 'situation'];
const MAX = { biblio: 500, cycles: 300, faitesJour: 20, taille: 200000 };
const JOURS_SUIVI = 120;

function installer(F, o) {
  const { ErreurSite, CLUB } = o;
  const { ctx, duClub, tous, trouver, nombre, texte, iso, pourPb, pseudo, formuleClub } = CLUB.outils;
  const actif = (app, c) => {
    if (!formuleClub(app, c.club).active) throw new ForbiddenError('Le club n\'a plus de formule Club ou Structure : le gestionnaire doit la reprendre sur la page Compte.');
  };
  const equipeDuClub = (app, id, cid) => (id ? duClub(app, 'coachvolley_equipes', id, cid).id : '');
  const jourDe = (v) => { const t = Date.parse(String(v || '').slice(0, 10) + 'T12:00:00Z'); return isFinite(t) ? t : NaN; };

  // ---------- Bibliothèque ----------
  const biblioJson = (app, r, moi, g) => ({
    id: r.id, sorte: r.getString('sorte'), nom: r.getString('nom'), auteur: pseudo(app, r.getString('auteur')),
    a_moi: r.getString('auteur') === moi, peut_supprimer: g || r.getString('auteur') === moi, quand: iso(r, 'created'),
  });
  F.biblio_liste = (e, app) => {
    const c = ctx(e, app);
    return { biblio: tous(app, 'coachvolley_biblio', 'club = {:c}', '-created', { c: c.cid }).map((r) => biblioJson(app, r, c.a.id, c.gestionnaire)) };
  };
  F.biblio_prendre = (e, app, b) => {
    const c = ctx(e, app);
    const r = duClub(app, 'coachvolley_biblio', b.id, c.cid);
    let contenu = null;
    try { contenu = JSON.parse(r.getString('contenu')); } catch (_) {}
    return { sorte: r.getString('sorte'), nom: r.getString('nom'), contenu };
  };
  F.biblio_ajouter = (e, app, b) => {
    const c = ctx(e, app); actif(app, c);
    const sorte = SORTES.includes(b.sorte) ? b.sorte : '';
    if (!sorte) throw new ErreurSite('Choisis ce que tu partages : séance, exercice ou situation.');
    const nom = texte(b.nom, 80);
    if (!nom) throw new ErreurSite('Il faut un nom.');
    if (!b.contenu || typeof b.contenu !== 'object' || Array.isArray(b.contenu)) throw new ErreurSite('Contenu illisible.');
    if (JSON.stringify(b.contenu).length > MAX.taille) throw new ErreurSite('Trop gros pour la bibliothèque (200 ko au plus).');
    if (nombre(app, 'coachvolley_biblio', 'club = {:c}', { c: c.cid }) >= MAX.biblio) throw new ErreurSite(`La bibliothèque est pleine (${MAX.biblio}) : supprimes-en d'abord.`);
    const r = new Record(app.findCollectionByNameOrId('coachvolley_biblio'));
    r.set('club', c.cid); r.set('auteur', c.a.id); r.set('sorte', sorte); r.set('nom', nom); r.set('contenu', b.contenu);
    app.save(r);
    return { element: biblioJson(app, r, c.a.id, c.gestionnaire) };
  };
  F.biblio_supprimer = (e, app, b) => {
    const c = ctx(e, app);
    const r = duClub(app, 'coachvolley_biblio', b.id, c.cid);
    if (!c.gestionnaire && r.getString('auteur') !== c.a.id) throw new ForbiddenError('Seuls son auteur et le gestionnaire peuvent l\'enlever.');
    app.delete(r);
    return { ok: true };
  };

  // ---------- Planning de saison ----------
  const cycleJson = (r) => ({
    id: r.id, equipe: r.getString('equipe'), titre: r.getString('titre'), debut: iso(r, 'debut'), fin: iso(r, 'fin'), objectif: r.getString('objectif'),
  });
  F.cycle_sauver = (e, app, b) => {
    const c = ctx(e, app); actif(app, c);
    const titre = texte(b.titre, 80), objectif = texte(b.objectif, 300);
    if (titre.length < 2) throw new ErreurSite('Indique un titre (ex. « Réception », « Préparation physique »).');
    const debut = jourDe(b.debut), fin = jourDe(b.fin);
    if (!isFinite(debut) || !isFinite(fin)) throw new ErreurSite('Indique les dates de début et de fin.');
    if (fin < debut) throw new ErreurSite('La fin doit être après le début.');
    if (fin - debut > 366 * 864e5) throw new ErreurSite('Un cycle dure un an au plus.');
    let r;
    if (b.id) r = duClub(app, 'coachvolley_cycles', b.id, c.cid);
    else {
      if (nombre(app, 'coachvolley_cycles', 'club = {:c}', { c: c.cid }) >= MAX.cycles) throw new ErreurSite('Trop de cycles : supprime les anciens.');
      r = new Record(app.findCollectionByNameOrId('coachvolley_cycles'));
      r.set('club', c.cid);
    }
    r.set('equipe', equipeDuClub(app, b.equipe, c.cid)); r.set('titre', titre); r.set('objectif', objectif);
    r.set('debut', pourPb(debut)); r.set('fin', pourPb(fin));
    app.save(r);
    return { cycle: cycleJson(r) };
  };
  F.cycle_supprimer = (e, app, b) => {
    const c = ctx(e, app);
    app.delete(duClub(app, 'coachvolley_cycles', b.id, c.cid));
    return { ok: true };
  };

  // ---------- Séances faites ----------
  const faiteJson = (app, r) => {
    const lire = (k, d) => { try { const v = JSON.parse(r.getString(k)); return v == null ? d : v; } catch (_) { return d; } };
    return { id: r.id, user: r.getString('user'), entraineur: pseudo(app, r.getString('user')), equipe: r.getString('equipe'), nom: r.getString('nom'),
      duree: r.getInt('duree'), themes: lire('themes', {}), exercices: lire('exercices', []), quand: iso(r, 'created') };
  };
  F.seance_faite = (e, app, b) => {
    const c = ctx(e, app); actif(app, c);
    const jour = pourPb(Date.now() - 864e5);
    if (nombre(app, 'coachvolley_faites', 'user = {:u} && created >= {:d}', { u: c.a.id, d: jour }) >= MAX.faitesJour) throw new ErreurSite('Beaucoup de séances notées aujourd\'hui : réessaie demain.');
    let equipe = '';
    try { equipe = equipeDuClub(app, b.equipe, c.cid); } catch (_) { equipe = ''; }
    const themes = {};
    if (b.themes && typeof b.themes === 'object') Object.keys(b.themes).slice(0, 12).forEach((k) => { const m = parseInt(b.themes[k], 10); if (/^[a-z]{2,12}$/.test(k) && m > 0) themes[k] = Math.min(600, m); });
    const exercices = (Array.isArray(b.exercices) ? b.exercices : []).slice(0, 40).map((x) => texte(x, 60)).filter(Boolean);
    const r = new Record(app.findCollectionByNameOrId('coachvolley_faites'));
    r.set('club', c.cid); r.set('user', c.a.id); r.set('equipe', equipe); r.set('nom', texte(b.nom, 80) || 'Séance');
    r.set('duree', Math.max(0, Math.min(600, parseInt(b.duree, 10) || 0))); r.set('themes', themes); r.set('exercices', exercices);
    app.save(r);
    return { faite: faiteJson(app, r) };
  };
  F.seance_faite_supprimer = (e, app, b) => {
    const c = ctx(e, app);
    const r = duClub(app, 'coachvolley_faites', b.id, c.cid);
    if (!c.gestionnaire && r.getString('user') !== c.a.id) throw new ForbiddenError('Tu ne peux enlever que tes séances.');
    app.delete(r);
    return { ok: true };
  };

  // ---------- Le tableau de bord du club reçoit le planning, les séances faites et la bibliothèque ----------
  const clubAvant = F.club;
  F.club = (e, app, b) => {
    const res = clubAvant(e, app, b);
    if (!res.club) return res;
    const c = ctx(e, app);
    const depuis = pourPb(Date.now() - JOURS_SUIVI * 864e5);
    res.cycles = tous(app, 'coachvolley_cycles', 'club = {:c} && fin >= {:d}', 'debut', { c: c.cid, d: pourPb(Date.now() - 60 * 864e5) }).map(cycleJson);
    res.faites = (c.gestionnaire
      ? tous(app, 'coachvolley_faites', 'club = {:c} && created >= {:d}', '-created', { c: c.cid, d: depuis })
      : tous(app, 'coachvolley_faites', 'club = {:c} && user = {:u} && created >= {:d}', '-created', { c: c.cid, u: c.a.id, d: depuis })).slice(0, 400).map((r) => faiteJson(app, r));
    res.biblio = tous(app, 'coachvolley_biblio', 'club = {:c}', '-created', { c: c.cid }).map((r) => biblioJson(app, r, c.a.id, c.gestionnaire));
    return res;
  };
}

module.exports = { installer };
