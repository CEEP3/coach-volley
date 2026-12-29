// Site de Coach volley : menu, pied de page, compte (PocketBase du serveur), animations et démonstrations.
// Aucune bibliothèque : tout est ici, en chemins relatifs.
(() => {
'use strict';
const PB = '../../pb/api';           // le site est servi à /coach-volley/site/
const CLE = 'coachvolley-site-session';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const echap = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Session ----------
const session = {
  lire() { try { return JSON.parse(localStorage.getItem(CLE)) || null; } catch (_) { return null; } },
  ecrire(s) { s ? localStorage.setItem(CLE, JSON.stringify(s)) : localStorage.removeItem(CLE); },
};
async function api(chemin, corps, avecJeton = true) {
  const s = session.lire();
  const h = { 'Content-Type': 'application/json' };
  if (avecJeton && s?.token) h.Authorization = s.token;
  let r;
  try {
    r = await fetch(PB + chemin, { method: 'POST', headers: h, body: JSON.stringify(corps || {}) });
  } catch (_) { throw new Error('Pas de connexion au serveur. Vérifie ton internet et réessaie.'); }
  const j = await r.json().catch(() => ({}));
  if (r.status >= 502) throw new Error('Le serveur ne répond pas pour l\'instant (il s\'éteint la nuit, de 2 h 30 à 12 h 30). Réessaie un peu plus tard.');
  if (!r.ok) {
    if (r.status === 401 && avecJeton) session.ecrire(null);
    const champ = j?.data && Object.values(j.data)[0];
    const msg = champ?.message || j?.message || 'Une erreur est survenue.';
    throw new Error(traduire(msg, champ?.code));
  }
  return j;
}
function traduire(msg, code) {
  if (code === 'validation_not_unique' || /unique/i.test(msg)) return 'Ce pseudo est déjà pris. Choisis-en un autre.';
  if (/Failed to authenticate/i.test(msg)) return 'Pseudo ou mot de passe incorrect.';
  if (/too many|rate/i.test(msg)) return 'Trop d\'essais d\'un coup. Patiente une minute.';
  if (/Invalid format|regex/i.test(msg)) return 'Pseudo : 3 à 20 caractères, lettres sans accent, chiffres, - ou _.';
  if (/at least|min/i.test(msg) && code) return 'Le mot de passe doit faire au moins 6 caractères.';
  return msg;
}
const compte = {
  async creer(pseudo, password) {
    await api('/collections/users/records', { pseudo, password, passwordConfirm: password }, false);
    return compte.connecter(pseudo, password);
  },
  async connecter(identity, password) {
    const j = await api('/collections/users/auth-with-password', { identity, password }, false);
    session.ecrire({ token: j.token, id: j.record.id, pseudo: j.record.pseudo, quand: Date.now() });
    return j.record;
  },
  async prolonger() {
    const s = session.lire();
    if (!s || Date.now() - (s.quand || 0) < 864e5) return;
    try { const j = await api('/collections/users/auth-refresh'); session.ecrire({ ...s, token: j.token, quand: Date.now() }); } catch (_) {}
  },
  deconnecter() { session.ecrire(null); },
  moi: () => api('/coachvolley/moi').then((r) => { retenirClub(r.club); return r; }),
  choisir: (formule, periodicite, club) => api('/coachvolley/choisir', { formule, periodicite, club }),
  annuler: () => api('/coachvolley/annuler'),
};
// Espace club : appel d'une fonction du serveur (club, joueur_sauver, evenement_public…). Sans compte : avecJeton = false.
const club = (fn, corps, avecJeton = true) => api('/coachvolley/' + fn, corps, avecJeton);
// Le club du compte est gardé dans la session pour afficher « Mon club » dans l'en-tête sans appel à chaque page.
function retenirClub(c) {
  const s = session.lire();
  if (!s) return;
  session.ecrire({ ...s, club: c ? { nom: c.nom, role: c.role } : null, clubVu: Date.now() });
  lienClub();
}
window.CoachSite = { compte, session, club, retenirClub, echap, $, $$ };

// ---------- En-tête et pied de page ----------
const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#ffd23f" stroke="#1f5fa8" stroke-width="2.4"/><path d="M4 13q12 2 22-7M6 24q8-10 22-8M16 2q-4 14 4 28" fill="none" stroke="#1f5fa8" stroke-width="2.2"/></svg>';
const PAGES = [
  ['fonctionnalites.html', 'L\'appli'], ['guide.html', 'Guide'], ['clubs.html', 'Pour les clubs'],
  ['tarifs.html', 'Tarifs'], ['faq.html', 'Questions'],
];
const ici = location.pathname.split('/').pop() || 'index.html';
function entete() {
  const s = session.lire();
  const el = document.createElement('header');
  el.className = 'entete';
  el.innerHTML = `<div class="cadre">
    <a class="logo" href="index.html">${LOGO}Coach volley</a>
    <button class="burger" aria-label="Ouvrir le menu" aria-expanded="false"><span></span><span></span><span></span></button>
    <nav class="nav" aria-label="Menu principal">
      ${PAGES.map(([h, t]) => `<a href="${h}"${h === ici ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
      <a href="club.html" class="lien-club cache"${ici === 'club.html' ? ' aria-current="page"' : ''}>Mon club</a>
      <a href="compte.html"${ici === 'compte.html' ? ' aria-current="page"' : ''}>${s ? echap(s.pseudo) : 'Se connecter'}</a>
      <a class="bouton plein petit" href="../">Ouvrir l'appli</a>
    </nav></div>`;
  document.body.prepend(el);
  const b = $('.burger', el), n = $('.nav', el);
  b.onclick = () => { const o = n.classList.toggle('ouvert'); b.setAttribute('aria-expanded', o); b.setAttribute('aria-label', o ? 'Fermer le menu' : 'Ouvrir le menu'); };
  addEventListener('scroll', () => el.classList.toggle('defile', scrollY > 8), { passive: true });
}
function lienClub() {
  const l = $('.entete .lien-club');
  if (l) l.classList.toggle('cache', !session.lire()?.club);
}
// Toutes les 10 minutes au plus, on vérifie si le compte est (encore) membre d'un club.
function verifierClub() {
  const s = session.lire();
  lienClub();
  if (s && Date.now() - (s.clubVu || 0) > 6e5) compte.moi().catch(() => {});
}
function pied() {
  const el = document.createElement('footer');
  el.className = 'pied';
  el.innerHTML = `<div class="cadre">
    <div><a class="logo" href="index.html">${LOGO}Coach volley</a><p>L'assistant de l'entraîneur de volley, au bord du terrain.<br>Fait en France par le studio CEEP3.</p></div>
    <div><h4>L'appli</h4><a href="fonctionnalites.html">Ce qu'elle fait</a><a href="guide.html">Guide pas à pas</a><a href="../">Ouvrir l'appli</a></div>
    <div><h4>Offre</h4><a href="tarifs.html">Tarifs</a><a href="clubs.html">Pour les clubs</a><a href="compte.html">Mon compte</a></div>
    <div><h4>Aide</h4><a href="faq.html">Questions fréquentes</a><a href="confidentialite.html">Confidentialité</a><a href="mentions-legales.html">Mentions légales</a></div>
    <div class="bas"><span>© ${new Date().getFullYear()} Coach volley · studio CEEP3</span><span>Pas de publicité, pas de pisteur, polices hébergées ici.</span></div>
  </div>`;
  document.body.append(el);
}

// ---------- Apparition au défilement et compteurs ----------
function animations() {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('vu');
    if (e.target.dataset.compte) compter(e.target);
    io.unobserve(e.target);
  }), { threshold: .15 });
  $$('.apparait, [data-compte]').forEach((el) => io.observe(el));
}
function compter(el) {
  const fin = +el.dataset.compte, t0 = performance.now(), d = 1100;
  const pas = (t) => { const k = Math.min(1, (t - t0) / d); el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))) + (el.dataset.suffixe || ''); if (k < 1) requestAnimationFrame(pas); };
  requestAnimationFrame(pas);
}

// ---------- Démo : l'ardoise où l'équipe suit le ballon (version simplifiée de celle de l'appli) ----------
// Demi-terrain vu de derrière : filet en haut (y = 0), ligne de fond en bas (y = 100). Système 4-2 avec libéro.
// Ballon près du filet = attaque adverse : bloc à deux côté ballon, le troisième avant recule, défense arrière en arc.
// Ballon dans le fond = service adverse : réception à trois en W (R4 avant, libéro, R4 arrière), le passeur file au filet.
const EQUIPE = [
  { p: 'R4', c: 'var(--r4)', n: 'Réceptionneur-attaquant avant' }, { p: 'C', c: 'var(--c)', n: 'Central' },
  { p: 'P', c: 'var(--p)', n: 'Passeur avant' }, { p: 'P', c: 'var(--p)', n: 'Passeur arrière' },
  { p: 'L', c: 'var(--l)', n: 'Libéro' }, { p: 'R4', c: 'var(--r4)', n: 'Réceptionneur-attaquant arrière' },
];
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
function placement(bx, by) {
  if (by < 36) {                                   // défense
    const droite = bx >= 50;
    const bloc = borne(bx, 16, 84);
    const pos = droite
      ? [[20, 40], [bloc - 8, 7], [bloc + 8, 7], [86, 68], [48 + (bx - 50) * .2, 86], [14, 62]]
      : [[bloc - 8, 7], [bloc + 8, 7], [78, 40], [86, 62], [52 + (bx - 50) * .2, 86], [14, 68]];
    return { pos, titre: `Défense : bloc à deux ${droite ? 'côté droit' : 'côté gauche'}` };
  }
  const c = borne(30 + bx * .4, 36, 64);           // réception : le W suit le service
  return {
    pos: [[c - 30, 52], [46, 15], [64, 9], [88, 86], [c, 64], [c + 27, 56 + (by > 70 ? 8 : 0)]],
    titre: 'Réception à trois en W',
  };
}
function ardoise(boite) {
  const terrain = $('.terrain', boite), titre = $('.situation b', boite);
  terrain.innerHTML = '<div class="filet"></div><div class="ligne3"></div>' +
    [[4, 15, 16], [3, 50, 16], [2, 85, 16], [5, 15, 70], [6, 50, 70], [1, 85, 70]].map(([z, x, y]) => `<span class="zone" style="left:${x}%;top:${y}%">${z}</span>`).join('');
  const pions = EQUIPE.map((j) => { const d = document.createElement('div'); d.className = 'joueur'; d.style.background = j.c; d.textContent = j.p; d.title = j.n; terrain.append(d); return d; });
  const ballon = document.createElement('div');
  ballon.className = 'ballon invite'; ballon.tabIndex = 0; ballon.setAttribute('role', 'slider');
  ballon.setAttribute('aria-label', 'Ballon : déplace-le avec la souris, le doigt ou les flèches du clavier');
  terrain.append(ballon);
  let bx = 70, by = 20;
  const poser = () => {
    ballon.style.left = bx + '%'; ballon.style.top = by + '%';
    const { pos, titre: t } = placement(bx, by);
    pos.forEach(([x, y], i) => { pions[i].style.left = borne(x, 7, 93) + '%'; pions[i].style.top = borne(y, 7, 93) + '%'; });
    if (titre) titre.textContent = t;
  };
  poser();
  let tire = false;
  const bouge = (ev) => {
    const r = terrain.getBoundingClientRect();
    bx = borne((ev.clientX - r.left) / r.width * 100, 4, 96);
    by = borne((ev.clientY - r.top) / r.height * 100, 4, 96);
    poser();
  };
  const main = () => { arreterAuto(); ballon.classList.remove('invite'); };
  ballon.addEventListener('pointerdown', (e) => { tire = true; ballon.setPointerCapture(e.pointerId); main(); });
  ballon.addEventListener('pointermove', (e) => tire && bouge(e));
  ballon.addEventListener('pointerup', () => { tire = false; });
  terrain.addEventListener('click', (e) => { if (e.target !== ballon) { main(); bouge(e); } });
  ballon.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
    if (!d) return; e.preventDefault(); main();
    bx = borne(bx + d[0], 4, 96); by = borne(by + d[1], 4, 96); poser();
  });
  // Démonstration toute seule tant que personne ne touche (et seulement quand le terrain est visible)
  const chemin = [[70, 20], [28, 20], [50, 88], [24, 80], [78, 18], [70, 84]];
  let k = 1, minuteur = null;
  const lancer = () => { if (!minuteur) minuteur = setInterval(() => { [bx, by] = chemin[k++ % chemin.length]; poser(); }, 2200); };
  function arreterAuto() { clearInterval(minuteur); minuteur = 'stop'; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  new IntersectionObserver((es) => es.forEach((e) => { if (minuteur === 'stop') return; if (e.isIntersecting) lancer(); else { clearInterval(minuteur); minuteur = null; } })).observe(terrain);
}

// ---------- Démo : générer une séance ----------
// Les noms viennent des vrais exercices de l'appli.
const BLOCS = {
  echauffement: ['Pepper à deux', 'Épaules et attaques au mur', 'Roi du terrain en 2 contre 2'],
  technique: ['Réception en trois couloirs', 'Passe sur cible en zone 4', 'Services sur cibles', 'Lecture du serveur en réception'],
  attaque: ['Attaque ligne et diagonale en 4', 'Croisée central et R4', 'Course du central et courte', 'Réception-attaque enchaînée'],
  defense: ['Défense sur attaque coach', 'Fermeture du bloc à deux', 'Positionnement défensif selon le bloc', 'Balle facile et contre-attaque'],
  jeu: ['Side-out à 6 contre 6', 'Wash : marquer deux fois de suite', 'Match à thème : bonus au centre', '3 contre 3 au filet'],
  retour: ['Retour au calme et étirements'],
};
function seanceDemo(zone) {
  const sortie = $('.seance-demo', zone);
  let duree = 90, theme = 'reception';
  const tirer = (l) => l[Math.floor(Math.random() * l.length)];
  const generer = () => {
    const parts = duree === 60 ? [['Échauffement', 'echauffement', 10], ['Technique', 'technique', 15], ['Situation', theme === 'attaque' ? 'attaque' : 'defense', 15], ['Jeu', 'jeu', 15], ['Retour', 'retour', 5]]
      : duree === 90 ? [['Échauffement', 'echauffement', 15], ['Technique', 'technique', 20], ['Situation', theme === 'attaque' ? 'attaque' : 'defense', 20], ['Combiné', theme === 'attaque' ? 'defense' : 'attaque', 15], ['Jeu', 'jeu', 15], ['Retour', 'retour', 5]]
      : [['Échauffement', 'echauffement', 20], ['Technique', 'technique', 25], ['Situation', 'attaque', 20], ['Situation', 'defense', 20], ['Jeu', 'jeu', 30], ['Retour', 'retour', 5]];
    let t = 0;
    sortie.innerHTML = parts.map(([n, b, d], i) => { const deb = t; t += d; return `<div class="bloc-seance" data-t="${deb}′" style="animation-delay:${i * 60}ms"><span><small>${n}</small><b>${tirer(BLOCS[b])}</b></span><span class="duree">${d} min</span></div>`; }).join('');
  };
  $$('[data-duree]', zone).forEach((b) => b.onclick = () => { duree = +b.dataset.duree; $$('[data-duree]', zone).forEach((x) => x.setAttribute('aria-pressed', x === b)); generer(); });
  $$('[data-theme]', zone).forEach((b) => b.onclick = () => { theme = b.dataset.theme; $$('[data-theme]', zone).forEach((x) => x.setAttribute('aria-pressed', x === b)); generer(); });
  $('[data-generer]', zone)?.addEventListener('click', generer);
  generer();
}

// ---------- Démarrage ----------
document.addEventListener('DOMContentLoaded', () => {
  entete(); pied(); animations(); compte.prolonger(); verifierClub();
  $$('[data-ardoise]').forEach(ardoise);
  $$('[data-seance-demo]').forEach(seanceDemo);
});
})();
