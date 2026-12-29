// Espace club : tableau de bord du club (entraîneurs, équipes, joueurs, convocations avec lien de réponse).
// Tout passe par les routes /api/coachvolley/club… du serveur (coach-volley_club.js), qui vérifient les droits.
document.addEventListener('DOMContentLoaded', () => {
  const { session, club: appel, retenirClub, echap, $, $$ } = window.CoachSite;
  const POSTES = { P: ['Passeur', 'var(--p)'], R4: ['Réceptionneur-attaquant', 'var(--r4)'], C: ['Central', 'var(--c)'], Po: ['Pointu', '#1e7fa8'], L: ['Libéro', 'var(--l)'] };
  const TYPES = { match: 'Match', entrainement: 'Entraînement', autre: 'Autre' };
  const VUES = ['#vue-connexion', '#vue-invitation', '#vue-sans-club', '#vue-club'];
  let D = null;                // le tableau de bord renvoyé par le serveur
  let onglet = 'joueurs';

  const msg = (el, texte, ok) => { el.textContent = texte || ''; el.className = 'message' + (texte ? (ok ? ' ok' : ' erreur') : ''); };
  const voir = (id) => { $('#chargement').classList.add('cache'); VUES.forEach((v) => $(v).classList.toggle('cache', v !== id)); };
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const quand = (iso) => new Date(iso).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
  const pad = (n) => String(n).padStart(2, '0');
  const versChamp = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const lien = (chemin) => new URL(chemin, location.href).href;
  // Lien personnel du joueur (pour une convocation précise si ev est donné).
  const lienJoueur = (j, ev) => lien('repondre.html#j=' + j.cle + (ev ? '&e=' + ev : ''));
  const equipeNom = (id) => (D.equipes.find((e) => e.id === id) || {}).nom || 'Sans équipe';
  async function occupe(bouton, travail) {
    if (bouton) bouton.disabled = true;
    try { return await travail(); } finally { if (bouton) bouton.disabled = false; }
  }
  // Une action qui modifie le club : on recharge ensuite tout le tableau de bord.
  async function agir(bouton, fn, corps, zoneMsg) {
    try {
      const r = await occupe(bouton, () => appel(fn, corps));
      await charger();
      return r || true;
    } catch (e) {
      msg(zoneMsg || $('#m-club'), e.message);
      if (!session.lire()) voir('#vue-connexion');
      return null;
    }
  }
  async function copier(texte, bouton) {
    try { await navigator.clipboard.writeText(texte); } catch (_) { prompt('Copie ce lien :', texte); return; }
    if (bouton) { const t = bouton.textContent; bouton.textContent = 'Lien copié ✓'; setTimeout(() => { bouton.textContent = t; }, 1800); }
  }
  function partager(titre, texte, url) {
    if (navigator.share) navigator.share({ title: titre, text: texte, url }).catch(() => {});
    else copier(url);
  }

  // ---------- Chargement ----------
  async function charger() {
    D = await appel('club');
    retenirClub(D.club ? { nom: D.club.nom, role: D.role } : null);
    if (!D.club) return sansClub();
    voir('#vue-club');
    rendre();
  }
  function sansClub() {
    voir('#vue-sans-club');
    $('#creer-ok').classList.toggle('cache', !D.peut_creer);
    $('#creer-non').classList.toggle('cache', D.peut_creer);
    if (!$('#c-nom').value) $('#c-nom').value = D.nom_propose || '';
  }

  // ---------- Rendu du club ----------
  function rendre() {
    const g = D.role === 'gestionnaire', c = D.club;
    document.body.classList.toggle('est-gestion', g);
    $('#club-nom').textContent = c.nom;
    const lim = c.limites;
    $('#club-statut').innerHTML = c.active
      ? `Formule <b>${c.formule === 'structure' ? 'Structure' : 'Club'}</b> · tu es <b>${g ? 'gestionnaire' : 'entraîneur'}</b>`
      : `<span class="statut attente">Formule à reprendre</span> Le gestionnaire doit choisir la formule Club ou Structure sur la page Compte pour inviter des entraîneurs ou créer des équipes. Rien n'est effacé.`;
    $('#compte-equipes').textContent = lim.equipes === null ? pluriel(D.equipes.length, 'équipe') : `${D.equipes.length} / ${lim.equipes} équipes`;
    $('#compte-entraineurs').textContent = lim.entraineurs === null ? pluriel(D.membres.length, 'entraîneur') : `${D.membres.length} / ${lim.entraineurs} entraîneurs (invitations en cours : ${D.invitations.length})`;
    $('#formule-detail').textContent = c.active
      ? (c.formule === 'structure' ? 'Structure : entraîneurs et équipes sans limite.' : 'Club : 10 entraîneurs (gestionnaire compris) et 15 équipes.') + ' Elle suit l\'abonnement du gestionnaire.'
      : 'Le gestionnaire n\'a plus la formule Club ou Structure.';
    $('#r-nom').value = c.nom;
    $('#b-inviter').classList.toggle('cache', !g);
    rendreEquipes(); rendreEvenements(); rendreMembres();
  }

  function ligneJoueur(j) {
    const p = POSTES[j.poste];
    const options = [{ id: '', nom: 'Sans équipe' }].concat(D.equipes).filter((e) => e.id !== (j.equipe || ''))
      .map((e) => `<option value="${e.id}">${echap(e.nom)}</option>`).join('');
    return `<li class="ligne-joueur" draggable="true" data-joueur="${j.id}">
      <span class="maillot">${j.numero || '–'}</span>
      <span class="qui"><b>${echap(j.nom)}</b>${p ? ` <span class="poste" style="background:${p[1]}" title="${p[0]}">${j.poste}</span>` : ''}${j.niveau ? ` <small class="gris">niv. ${j.niveau}</small>` : ''}</span>
      <span class="gestes">
        <select class="deplacer" aria-label="Déplacer ${echap(j.nom)} vers une autre équipe"><option value="-">Déplacer vers…</option>${options}</select>
        <button class="bouton contour petit" data-modifier="${j.id}">Modifier</button>
      </span></li>`;
  }
  function rendreEquipes() {
    const colonnes = D.equipes.map((e) => ({ ...e, joueurs: D.joueurs.filter((j) => j.equipe === e.id) }));
    const sans = D.joueurs.filter((j) => !j.equipe || !D.equipes.some((e) => e.id === j.equipe));
    if (sans.length || !D.equipes.length) colonnes.push({ id: '', nom: 'Sans équipe', categorie: '', joueurs: sans });
    $('#equipes').innerHTML = colonnes.map((e) => `
      <div class="carte equipe" data-equipe="${e.id}">
        <div class="equipe-tete"><div><h3>${echap(e.nom)}</h3><small class="gris">${e.categorie ? echap(e.categorie) + ' · ' : ''}${pluriel(e.joueurs.length, 'joueur')}</small></div>
        ${e.id ? `<button class="bouton contour petit" data-equipe-modifier="${e.id}">Modifier</button>` : ''}</div>
        <ul class="liste-joueurs">${e.joueurs.map(ligneJoueur).join('') || `<li class="vide gris">${D.equipes.length ? 'Aucun joueur.' : 'Commence par créer une équipe, puis ajoute tes joueurs.'}</li>`}</ul>
      </div>`).join('');
    $$('#equipes .deplacer').forEach((s) => s.onchange = () => {
      if (s.value === '-') return;
      agir(null, 'joueur_deplacer', { id: s.closest('[data-joueur]').dataset.joueur, equipe: s.value });
    });
    $$('#equipes [data-modifier]').forEach((b) => b.onclick = () => ouvrirJoueur(D.joueurs.find((j) => j.id === b.dataset.modifier)));
    $$('#equipes [data-equipe-modifier]').forEach((b) => b.onclick = () => ouvrirEquipe(D.equipes.find((e) => e.id === b.dataset.equipeModifier)));
    // Glisser-déposer (souris ; au doigt, le menu « Déplacer vers… » fait la même chose)
    $$('#equipes [data-joueur]').forEach((li) => li.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/plain', li.dataset.joueur); li.classList.add('tire'); }));
    $$('#equipes [data-joueur]').forEach((li) => li.addEventListener('dragend', () => li.classList.remove('tire')));
    $$('#equipes [data-equipe]').forEach((col) => {
      col.addEventListener('dragover', (ev) => { ev.preventDefault(); col.classList.add('survol'); });
      col.addEventListener('dragleave', () => col.classList.remove('survol'));
      col.addEventListener('drop', (ev) => {
        ev.preventDefault(); col.classList.remove('survol');
        const id = ev.dataTransfer.getData('text/plain'), j = D.joueurs.find((x) => x.id === id);
        if (j && (j.equipe || '') !== col.dataset.equipe) agir(null, 'joueur_deplacer', { id, equipe: col.dataset.equipe });
      });
    });
  }

  function rendreEvenements() {
    const z = $('#evenements');
    if (!D.evenements.length) { z.innerHTML = `<p class="gris">Aucune convocation pour l'instant. ${D.equipes.length ? '' : 'Crée d\'abord une équipe (onglet Joueurs).'}</p>`; return; }
    const maintenant = Date.now();
    z.innerHTML = D.evenements.map((v) => {
      const joueurs = D.joueurs.filter((j) => j.equipe === v.equipe);
      const rep = Object.fromEntries(v.reponses.map((r) => [r.joueur, r]));
      const groupe = (cle, titre) => {
        const l = joueurs.filter((j) => (rep[j.id]?.reponse || 'sans') === cle);
        return l.length ? `<div class="groupe ${cle}"><h4>${titre} (${l.length})</h4><ul>${l.map((j) => `<li><b>${echap(j.nom)}</b>${rep[j.id]?.mot ? ` <span class="mot">« ${echap(rep[j.id].mot)} »</span>` : ''}</li>`).join('')}</ul></div>` : '';
      };
      const sansRep = joueurs.filter((j) => !rep[j.id]).length;
      const passe = new Date(v.debut).getTime() < maintenant - 3 * 3600e3;
      return `<article class="carte evenement${passe ? ' passe' : ''}" data-evenement="${v.id}">
        <div class="ev-tete"><span class="etiquette type-${v.type}">${TYPES[v.type]}</span>${passe ? '<span class="etiquette">passé</span>' : ''}</div>
        <h3>${echap(v.titre)}</h3>
        <p class="ev-infos"><b>${quand(v.debut)}</b>${v.lieu ? `<br>${echap(v.lieu)}` : ''}<br><span class="gris">${echap(equipeNom(v.equipe))}</span></p>
        ${v.note ? `<p class="gris">${echap(v.note)}</p>` : ''}
        <div class="compteurs"><span class="present">${v.compte.present} présent${v.compte.present > 1 ? 's' : ''}</span><span class="peutetre">${v.compte.peutetre} peut-être</span><span class="absent">${pluriel(v.compte.absent, 'absent')}</span><span class="sans">${sansRep} sans réponse</span></div>
        <div class="ev-gestes">
          <button class="bouton contour petit" data-modifier-ev>Modifier</button>
        </div>
        <details class="reponses liens-ev"${passe ? '' : ' open'}><summary>Envoyer la convocation (un lien par joueur)</summary>
          <p class="indice">Chaque joueur reçoit <b>son</b> lien : personne ne peut répondre à sa place. Envoie-le en message privé, pas dans le groupe de l'équipe.</p>
          ${joueurs.length ? `<ul class="liste-liens">${joueurs.map((j) => `<li data-j="${j.id}"><span><b>${echap(j.nom)}</b>${rep[j.id] ? ' <small class="gris">a répondu</small>' : ''}</span><span class="ev-gestes"><button class="bouton jaune petit" data-copier-j>Copier</button>${navigator.share ? '<button class="bouton plein petit" data-partager-j>Envoyer</button>' : ''}</span></li>`).join('')}</ul>` : '<p class="gris">Aucun joueur dans cette équipe.</p>'}
        </details>
        <details class="reponses"><summary>Voir les réponses</summary>${groupe('present', 'Présents')}${groupe('peutetre', 'Peut-être')}${groupe('absent', 'Absents')}${groupe('sans', 'Pas encore répondu')}${joueurs.length ? '' : '<p class="gris">Aucun joueur dans cette équipe.</p>'}</details>
      </article>`;
    }).join('');
    $$('#evenements [data-evenement]').forEach((a) => {
      const v = D.evenements.find((x) => x.id === a.dataset.evenement);
      $$('[data-j]', a).forEach((li) => {
        const j = D.joueurs.find((x) => x.id === li.dataset.j);
        const url = lienJoueur(j, v.id);
        const texte = `${j.nom.split(' ')[0]}, ${TYPES[v.type].toLowerCase()} : ${v.titre}, ${quand(v.debut)}. Réponds ici (présent, absent ou peut-être), c'est ton lien personnel :`;
        $('[data-copier-j]', li).onclick = (ev) => copier(texte + ' ' + url, ev.target);
        $('[data-partager-j]', li)?.addEventListener('click', () => partager(v.titre, texte, url));
      });
      $('[data-modifier-ev]', a).onclick = () => ouvrirEvenement(v);
    });
  }

  function rendreMembres() {
    const g = D.role === 'gestionnaire';
    $('#membres').innerHTML = D.membres.map((m) => `
      <div class="carte membre"><div><b>${echap(m.pseudo)}</b>${m.moi ? ' <small class="gris">(toi)</small>' : ''}<br>
        <span class="statut ${m.role === 'gestionnaire' ? 'actif' : 'essai'}">${m.role === 'gestionnaire' ? 'Gestionnaire' : 'Entraîneur'}</span></div>
        ${g && !m.moi ? `<div class="gestes"><button class="bouton contour petit" data-main="${m.id}">Passer la main</button><button class="bouton contour petit danger" data-retirer="${m.id}">Retirer</button></div>` : ''}
      </div>`).join('');
    $('#invitations').innerHTML = g && D.invitations.length ? `<h3 style="margin-top:26px">Invitations en attente</h3>` + D.invitations.map((i) => `
      <div class="carte membre"><div><b>Invitation</b> <small class="gris">valable jusqu'au ${new Date(i.expire).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</small></div>
      <div class="gestes"><button class="bouton jaune petit" data-copier-inv="${i.code}">Copier le lien</button><button class="bouton contour petit" data-annuler-inv="${i.code}">Annuler</button></div></div>`).join('') : '';
    $$('[data-retirer]').forEach((b) => b.onclick = () => {
      const m = D.membres.find((x) => x.id === b.dataset.retirer);
      if (confirm(`Retirer ${m.pseudo} du club ? Il garde son compte et ses données de l'appli.`)) agir(b, 'club_retirer', { membre: m.id });
    });
    $$('[data-main]').forEach((b) => b.onclick = () => {
      const m = D.membres.find((x) => x.id === b.dataset.main);
      if (confirm(`Faire de ${m.pseudo} le gestionnaire du club ? Tu deviendras entraîneur, et c'est son abonnement (formule Club ou Structure) qui comptera.`)) agir(b, 'club_transferer', { membre: m.id });
    });
    $$('[data-copier-inv]').forEach((b) => b.onclick = () => copier(lien('club.html#invitation=' + b.dataset.copierInv), b));
    $$('[data-annuler-inv]').forEach((b) => b.onclick = () => agir(b, 'club_invitation_annuler', { code: b.dataset.annulerInv }));
  }

  // ---------- Onglets ----------
  function choisirOnglet(o) {
    onglet = o;
    $$('[data-onglet]').forEach((b) => b.setAttribute('aria-selected', b.dataset.onglet === o));
    $$('[data-panneau]').forEach((p) => p.classList.toggle('cache', p.dataset.panneau !== o));
    msg($('#m-club'), '');
  }
  $$('[data-onglet]').forEach((b) => b.onclick = () => choisirOnglet(b.dataset.onglet));

  // ---------- Fenêtres (joueur, équipe, convocation) ----------
  $$('dialog [data-fermer]').forEach((b) => b.onclick = () => b.closest('dialog').close());
  const optionsEquipes = (sel, avecSans, valeur) => {
    sel.innerHTML = (avecSans ? '<option value="">Sans équipe</option>' : '') + D.equipes.map((e) => `<option value="${e.id}">${echap(e.nom)}</option>`).join('');
    sel.value = valeur ?? sel.options[0]?.value ?? '';
  };

  let joueurEnCours = null;
  function ouvrirJoueur(j) {
    joueurEnCours = j || null;
    $('#dj-titre').textContent = j ? 'Modifier le joueur' : 'Nouveau joueur';
    $('#j-nom').value = j?.nom || ''; $('#j-num').value = j?.numero || ''; $('#j-niv').value = j?.niveau || '';
    $('#j-poste').value = j?.poste || '';
    optionsEquipes($('#j-equipe'), true, j ? (j.equipe || '') : (D.equipes[0]?.id || ''));
    $('#j-suppr').classList.toggle('cache', !j);
    $('#j-lien').classList.toggle('cache', !j);
    $('#j-partager').classList.toggle('cache', !j || !navigator.share);
    msg($('#m-joueur'), '');
    $('#d-joueur').showModal(); $('#j-nom').focus();
  }
  $('#b-joueur').onclick = () => ouvrirJoueur(null);
  const texteLien = (j) => `${j.nom.split(' ')[0]}, voici ton lien personnel pour répondre aux convocations de ${D.club.nom} (garde-le, ne le partage pas) :`;
  $('#j-copier').onclick = (ev) => copier(texteLien(joueurEnCours) + ' ' + lienJoueur(joueurEnCours), ev.target);
  $('#j-partager').onclick = () => partager('Coach volley', texteLien(joueurEnCours), lienJoueur(joueurEnCours));
  $('#j-nouveau').onclick = async (ev) => {
    if (!confirm(`Changer le lien de ${joueurEnCours.nom} ? L'ancien ne marchera plus : il faudra lui envoyer le nouveau.`)) return;
    const r = await agir(ev.target, 'joueur_nouveau_lien', { id: joueurEnCours.id }, $('#m-joueur'));
    if (r) { joueurEnCours = r.joueur; msg($('#m-joueur'), 'Nouveau lien prêt : copie-le et envoie-le.', true); }
  };
  $('#f-joueur').onsubmit = async (ev) => {
    ev.preventDefault();
    const corps = { nom: $('#j-nom').value, numero: $('#j-num').value, niveau: $('#j-niv').value, poste: $('#j-poste').value, equipe: $('#j-equipe').value };
    if (!corps.nom.trim()) return msg($('#m-joueur'), 'Indique le prénom ou les initiales.');
    if (joueurEnCours) corps.id = joueurEnCours.id;
    const garder = !joueurEnCours;
    if (await agir(ev.submitter, 'joueur_sauver', corps, $('#m-joueur'))) {
      if (garder) {        // on enchaîne les ajouts : la fenêtre reste ouverte, prête pour le suivant
        msg($('#m-joueur'), `${corps.nom.trim()} ajouté. Tu peux en ajouter un autre.`, true);
        $('#j-nom').value = ''; $('#j-num').value = ''; $('#j-nom').focus();
      } else $('#d-joueur').close();
    }
  };
  $('#j-suppr').onclick = async (ev) => {
    if (!confirm(`Supprimer ${joueurEnCours.nom} du club ? Ses réponses aux convocations partent avec.`)) return;
    if (await agir(ev.target, 'joueur_supprimer', { id: joueurEnCours.id }, $('#m-joueur'))) $('#d-joueur').close();
  };

  let equipeEnCours = null;
  function ouvrirEquipe(e) {
    equipeEnCours = e || null;
    $('#de-titre').textContent = e ? 'Modifier l\'équipe' : 'Nouvelle équipe';
    $('#e-nom').value = e?.nom || ''; $('#e-cat').value = e?.categorie || '';
    $('#e-suppr').classList.toggle('cache', !e);
    msg($('#m-equipe'), '');
    $('#d-equipe').showModal(); $('#e-nom').focus();
  }
  $('#b-equipe').onclick = () => ouvrirEquipe(null);
  $('#f-equipe').onsubmit = async (ev) => {
    ev.preventDefault();
    const corps = { nom: $('#e-nom').value, categorie: $('#e-cat').value };
    if (!corps.nom.trim()) return msg($('#m-equipe'), 'Indique le nom de l\'équipe.');
    if (equipeEnCours) corps.id = equipeEnCours.id;
    if (await agir(ev.submitter, 'equipe_sauver', corps, $('#m-equipe'))) $('#d-equipe').close();
  };
  $('#e-suppr').onclick = async (ev) => {
    if (!confirm(`Supprimer l'équipe ${equipeEnCours.nom} ? Ses joueurs restent dans le club (sans équipe), mais ses convocations sont effacées.`)) return;
    if (await agir(ev.target, 'equipe_supprimer', { id: equipeEnCours.id }, $('#m-equipe'))) $('#d-equipe').close();
  };

  let evenementEnCours = null, typeEv = 'match';
  const choisirType = (t) => { typeEv = t; $$('[data-type]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === t)); };
  $$('[data-type]').forEach((b) => b.onclick = () => choisirType(b.dataset.type));
  function ouvrirEvenement(v) {
    if (!D.equipes.length) { choisirOnglet('evenements'); return msg($('#m-club'), 'Crée d\'abord une équipe (onglet Joueurs) : c\'est elle qu\'on invite.'); }
    evenementEnCours = v || null;
    $('#dv-titre').textContent = v ? 'Modifier la convocation' : 'Nouvelle convocation';
    choisirType(v?.type || 'match');
    $('#v-titre').value = v?.titre || ''; $('#v-lieu').value = v?.lieu || ''; $('#v-note').value = v?.note || '';
    if (v) $('#v-debut').value = versChamp(v.debut);
    else { const d = new Date(Date.now() + 864e5); d.setMinutes(0); $('#v-debut').value = versChamp(d); }
    optionsEquipes($('#v-equipe'), false, v?.equipe);
    $('#v-suppr').classList.toggle('cache', !v);
    msg($('#m-evenement'), '');
    $('#d-evenement').showModal(); $('#v-titre').focus();
  }
  $('#b-evenement').onclick = () => ouvrirEvenement(null);
  $('#f-evenement').onsubmit = async (ev) => {
    ev.preventDefault();
    const d = new Date($('#v-debut').value);
    if (!$('#v-titre').value.trim()) return msg($('#m-evenement'), 'Donne un titre (ex. « Match contre … »).');
    if (isNaN(d)) return msg($('#m-evenement'), 'Indique la date et l\'heure.');
    const corps = { type: typeEv, titre: $('#v-titre').value, debut: d.toISOString(), lieu: $('#v-lieu').value, note: $('#v-note').value, equipe: $('#v-equipe').value };
    if (evenementEnCours) {
      corps.id = evenementEnCours.id;
      if (corps.equipe !== evenementEnCours.equipe && evenementEnCours.reponses.length && !confirm('Changer d\'équipe efface les réponses déjà reçues. Continuer ?')) return;
    }
    if (await agir(ev.submitter, 'evenement_sauver', corps, $('#m-evenement'))) $('#d-evenement').close();
  };
  $('#v-suppr').onclick = async (ev) => {
    if (!confirm('Supprimer cette convocation et ses réponses ? Le lien ne marchera plus.')) return;
    if (await agir(ev.target, 'evenement_supprimer', { id: evenementEnCours.id }, $('#m-evenement'))) $('#d-evenement').close();
  };

  // ---------- Entraîneurs : inviter ----------
  $('#b-inviter').onclick = async (ev) => {
    const r = await agir(ev.target, 'club_inviter', {});
    if (!r) return;
    const url = lien('club.html#invitation=' + r.code);
    const z = $('#invitation-neuve');
    z.classList.remove('cache');
    z.innerHTML = `<h3>Invitation prête</h3><p class="gris">Envoie ce lien à <b>un</b> entraîneur (il sert une seule fois, pendant 14 jours). Il se connecte ou crée son compte, puis accepte.</p>
      <input readonly value="${echap(url)}" aria-label="Lien d'invitation" onclick="this.select()">
      <p style="display:flex;flex-wrap:wrap;gap:10px;margin-top:12px"><button class="bouton jaune" data-c>Copier le lien</button>${navigator.share ? '<button class="bouton plein" data-p>Partager</button>' : ''}</p>
      <p class="indice">Code seul (à coller dans l'espace club) : <b>${echap(r.code)}</b></p>`;
    $('[data-c]', z).onclick = (e) => copier(url, e.target);
    $('[data-p]', z)?.addEventListener('click', () => partager('Invitation Coach volley', `Rejoins le club ${D.club.nom} sur Coach volley :`, url));
  };

  // ---------- Le club : renommer, quitter, supprimer ----------
  $('#f-renommer').onsubmit = async (ev) => {
    ev.preventDefault();
    if (await agir(ev.submitter, 'club_renommer', { nom: $('#r-nom').value })) msg($('#m-club'), 'Nom enregistré.', true);
  };
  $('#b-quitter').onclick = async (ev) => {
    if (!confirm(`Quitter le club ${D.club.nom} ? Il faudra une nouvelle invitation pour revenir.`)) return;
    await agir(ev.target, 'club_quitter', {});
  };
  $('#b-supprimer-club').onclick = async (ev) => {
    const n = prompt(`Supprimer le club et tout ce qu'il contient (équipes, joueurs, convocations, réponses) ?\nÉcris le nom du club pour confirmer :\n${D.club.nom}`);
    if (n === null) return;
    await agir(ev.target, 'club_supprimer', { confirmation: n });
  };

  // ---------- Sans club : créer, ou entrer un code ----------
  $('#f-creer').onsubmit = async (ev) => {
    ev.preventDefault();
    if ($('#c-nom').value.trim().length < 2) return msg($('#m-creer'), 'Indique le nom du club.');
    await agir(ev.submitter, 'club_creer', { nom: $('#c-nom').value }, $('#m-creer'));
  };
  $('#f-code').onsubmit = (ev) => {
    ev.preventDefault();
    const v = $('#c-code').value.trim(), m = v.match(/invitation=([A-Za-z0-9]{24})/) || v.match(/^([A-Za-z0-9]{24})$/);
    if (!m) return msg($('#m-code'), 'Ce n\'est pas un lien ou un code d\'invitation : il fait 24 lettres et chiffres.');
    location.hash = 'invitation=' + m[1];
  };

  // ---------- Invitation reçue ----------
  const codeInvitation = () => (location.hash.match(/^#invitation=([A-Za-z0-9]{24})$/) || [])[1];
  async function invitation(code) {
    if (!session.lire()) {
      voir('#vue-connexion');
      const retour = encodeURIComponent('club.html#invitation=' + code);
      $('#l-connexion').href = `compte.html?retour=${retour}#connexion`;
      $('#l-inscription').href = `compte.html?retour=${retour}#inscription`;
      $('#vue-connexion .chapeau').textContent = 'Tu as reçu une invitation à rejoindre un club. Connecte-toi, ou crée ton compte Coach volley (un pseudo et un mot de passe, sans e-mail), puis tu pourras accepter.';
      return;
    }
    voir('#vue-invitation');
    const b = $('#b-rejoindre');
    msg($('#m-invitation'), '');
    try {
      const r = await appel('club_invitation_voir', { code });
      $('#inv-titre').textContent = r.club;
      $('#inv-texte').textContent = r.deja === 'ce club' ? 'Tu fais déjà partie de ce club.'
        : r.deja ? 'Tu fais déjà partie d\'un autre club : quitte-le d\'abord (onglet « Le club ») pour rejoindre celui-ci.'
        : `${r.gestionnaire} t'invite à rejoindre ce club comme entraîneur, avec le compte « ${session.lire().pseudo} ». Tu profiteras de la formule du club.`;
      b.classList.toggle('cache', !!r.deja);
      if (r.deja) { b.insertAdjacentHTML('afterend', '<a class="bouton plein" style="width:100%" href="club.html">Aller à mon club</a>'); }
    } catch (e) { $('#inv-titre').textContent = 'Invitation'; $('#inv-texte').textContent = ''; b.classList.add('cache'); msg($('#m-invitation'), e.message); return; }
    b.onclick = async () => {
      try {
        await occupe(b, () => appel('club_rejoindre', { code }));
        history.replaceState(null, '', location.pathname);
        await charger();
        msg($('#m-club'), 'Bienvenue dans le club !', true);
      } catch (e) { msg($('#m-invitation'), e.message); }
    };
  }

  // ---------- Démarrage ----------
  async function demarrer() {
    const code = codeInvitation();
    if (code) return invitation(code);
    if (!session.lire()) return voir('#vue-connexion');
    try { await charger(); } catch (e) {
      if (!session.lire()) return voir('#vue-connexion');
      $('#chargement').classList.add('cache');
      msg($('#m-general'), e.message);
    }
  }
  addEventListener('hashchange', () => { if (codeInvitation()) invitation(codeInvitation()); else if (!location.hash) demarrer(); });
  demarrer();
});
