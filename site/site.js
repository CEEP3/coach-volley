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
  if (/at least|min/i.test(msg)) return 'Le mot de passe doit faire au moins 6 caractères.';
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
  moi: () => api('/coachvolley/moi'),
  choisir: (formule, periodicite, club) => api('/coachvolley/choisir', { formule, periodicite, club }),
  annuler: () => api('/coachvolley/annuler'),
};
window.CoachSite = { compte, session, echap, $, $$ };

// ---------- En-tête et pied de page ----------
const PAGES = [
  ['index.html', 'Accueil'], ['fonctionnalites.html', 'Fonctionnalités'], ['guide.html', 'Guide'],
  ['tarifs.html', 'Tarifs'], ['faq.html', 'Questions'],
];
const ici = location.pathname.split('/').pop() || 'index.html';
function entete() {
  const s = session.lire();
  const el = document.createElement('header');
  el.className = 'entete';
  el.innerHTML = `<div class="conteneur">
    <a class="logo" href="index.html"><img src="../icon-192.png" alt="">Coach volley</a>
    <button class="burger" aria-label="Menu" aria-expanded="false">☰</button>
    <nav class="nav">
      ${PAGES.map(([h, t]) => `<a href="${h}"${h === ici ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
      <a href="compte.html"${ici === 'compte.html' ? ' aria-current="page"' : ''}>${s ? '👤 ' + echap(s.pseudo) : 'Se connecter'}</a>
      <a class="btn btn-plein btn-petit" href="../">Ouvrir l'appli</a>
    </nav></div>`;
  document.body.prepend(el);
  const b = $('.burger', el), n = $('.nav', el);
  b.onclick = () => { const o = n.classList.toggle('ouvert'); b.setAttribute('aria-expanded', o); };
  addEventListener('scroll', () => el.classList.toggle('defile', scrollY > 8), { passive: true });
}
function pied() {
  const el = document.createElement('footer');
  el.className = 'pied';
  el.innerHTML = `<div class="conteneur">
    <div><b>Coach volley</b><br>L'assistant de l'entraîneur, au bord du terrain.<br>Un outil du studio CEEP3.</div>
    <nav>${PAGES.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}<a href="compte.html">Mon compte</a><a href="../">L'appli</a></nav>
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

// ---------- Démo : l'ardoise où l'équipe suit le ballon (version simplifiée de l'appli) ----------
// Positions en % du demi-terrain (0 = filet, 100 = ligne de fond). Système 4-2 : passeur P, réceptionneurs-attaquants R4, centraux C.
const EQUIPE = [
  { p: 'P', c: '#1f5fa8' }, { p: 'R4', c: '#e9823a' }, { p: 'C', c: '#2e9d5b' },
  { p: 'P', c: '#1f5fa8' }, { p: 'R4', c: '#e9823a' }, { p: 'C', c: '#2e9d5b' },
];
function placement(bx, by) {
  // Défense : le bloc se décale vers le ballon, la défense arrière se place face à l'attaque adverse.
  const cote = (bx - 50) / 50;              // -1 à gauche, +1 à droite
  const prof = Math.min(1, by / 100);
  return [
    [82 + cote * 8, 14],                      // passeur avant (zone 2) : bloc côté droit
    [18 + cote * 8, 14],                      // R4 avant (zone 4)
    [50 + cote * 25, 10],                     // central avant (zone 3) : suit le ballon au bloc
    [80 + cote * 8, 68 + prof * 10],          // passeur arrière (zone 1)
    [20 + cote * 8, 68 + prof * 10],          // R4 arrière (zone 5)
    [50 + cote * 15, 84],                     // central arrière / libéro (zone 6)
  ];
}
function ardoise(terrain) {
  terrain.innerHTML = '<div class="filet"></div><div class="ligne3"></div><div class="aide">Fais glisser le ballon : l\'équipe se replace</div>';
  const pions = EQUIPE.map((j) => { const d = document.createElement('div'); d.className = 'joueur'; d.style.background = j.c; d.textContent = j.p; terrain.append(d); return d; });
  const ballon = document.createElement('div');
  ballon.className = 'ballon'; ballon.setAttribute('role', 'slider'); ballon.setAttribute('aria-label', 'Ballon'); ballon.tabIndex = 0;
  terrain.append(ballon);
  let bx = 30, by = 40;
  const poser = () => {
    ballon.style.left = bx + '%'; ballon.style.top = by + '%';
    placement(bx, by).forEach(([x, y], i) => { pions[i].style.left = Math.max(8, Math.min(92, x)) + '%'; pions[i].style.top = Math.max(8, Math.min(92, y)) + '%'; });
  };
  poser();
  let tire = false;
  const bouge = (ev) => {
    const r = terrain.getBoundingClientRect();
    bx = Math.max(4, Math.min(96, (ev.clientX - r.left) / r.width * 100));
    by = Math.max(4, Math.min(96, (ev.clientY - r.top) / r.height * 100));
    poser();
  };
  ballon.addEventListener('pointerdown', (e) => { tire = true; ballon.setPointerCapture(e.pointerId); arreterAuto(); });
  ballon.addEventListener('pointermove', (e) => tire && bouge(e));
  ballon.addEventListener('pointerup', () => { tire = false; });
  terrain.addEventListener('click', (e) => { if (e.target === terrain) { arreterAuto(); bouge(e); } });
  ballon.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
    if (!d) return; e.preventDefault(); arreterAuto();
    bx = Math.max(4, Math.min(96, bx + d[0])); by = Math.max(4, Math.min(96, by + d[1])); poser();
  });
  // Petite démonstration automatique tant que personne ne touche
  const chemin = [[20, 30], [80, 25], [70, 70], [30, 75], [50, 45]];
  let k = 0, minuteur = setInterval(() => { [bx, by] = chemin[k++ % chemin.length]; poser(); }, 1800);
  function arreterAuto() { clearInterval(minuteur); }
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
    sortie.innerHTML = parts.map(([n, b, d], i) => { const deb = t; t += d; return `<div class="bloc-seance" style="animation-delay:${i * 70}ms"><span class="mut">${deb}–${t} min</span><span><b>${n}</b> · ${tirer(BLOCS[b])}</span><span class="duree">${d}′</span></div>`; }).join('');
  };
  $$('[data-duree]', zone).forEach((b) => b.onclick = () => { duree = +b.dataset.duree; $$('[data-duree]', zone).forEach((x) => x.setAttribute('aria-pressed', x === b)); generer(); });
  $$('[data-theme]', zone).forEach((b) => b.onclick = () => { theme = b.dataset.theme; $$('[data-theme]', zone).forEach((x) => x.setAttribute('aria-pressed', x === b)); generer(); });
  $('[data-generer]', zone)?.addEventListener('click', generer);
  generer();
}

// ---------- Onglets de la tablette de l'accueil ----------
function tablette(t) {
  const vues = $$('[data-vue]', t);
  $$('.onglets-demo button', t).forEach((b) => b.onclick = () => {
    $$('.onglets-demo button', t).forEach((x) => x.setAttribute('aria-selected', x === b));
    vues.forEach((v) => v.classList.toggle('cache', v.dataset.vue !== b.dataset.cible));
  });
}

// ---------- Démarrage ----------
document.addEventListener('DOMContentLoaded', () => {
  entete(); pied(); animations(); compte.prolonger();
  $$('.terrain[data-ardoise]').forEach(ardoise);
  $$('[data-seance-demo]').forEach(seanceDemo);
  $$('.tablette').forEach(tablette);
});
})();
