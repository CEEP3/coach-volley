// Page Compte : inscription, connexion, abonnement (routes /api/coachvolley/… du serveur), déconnexion, suppression.
document.addEventListener('DOMContentLoaded', () => {
  const { compte, session, echap, $ } = window.CoachSite;
  const F = window.FORMULES;
  const param = new URLSearchParams(location.search);
  const nomDe = (id) => (F.find((f) => f.id === id) || {}).nom || id;
  const msg = (el, texte, ok) => { el.textContent = texte || ''; el.className = 'message' + (texte ? (ok ? ' ok' : ' erreur') : ''); };
  const occupe = (b, oui) => { b.disabled = oui; };

  // ---------- Entrée : créer un compte ou se connecter ----------
  let mode = location.hash === '#connexion' ? 'connexion' : 'inscription';
  const tI = $('#t-inscription'), tC = $('#t-connexion'), bC = $('#b-compte'), mC = $('#m-compte');
  const modeEntree = (m) => {
    mode = m;
    tI.setAttribute('aria-selected', m === 'inscription'); tC.setAttribute('aria-selected', m === 'connexion');
    $('#bloc-mdp2').classList.toggle('cache', m === 'connexion');
    $('#i-pseudo').classList.toggle('cache', m === 'connexion');
    $('#i-mdp').classList.toggle('cache', m === 'connexion');
    $('#l-oubli').classList.toggle('cache', m !== 'connexion');
    $('#mdp').autocomplete = m === 'connexion' ? 'current-password' : 'new-password';
    bC.textContent = m === 'connexion' ? 'Se connecter' : 'Créer mon compte';
    msg(mC, '');
  };
  tI.onclick = () => modeEntree('inscription');
  tC.onclick = () => modeEntree('connexion');
  $('#f-compte').onsubmit = async (ev) => {
    ev.preventDefault();
    const pseudo = $('#pseudo').value.trim(), mdp = $('#mdp').value;
    if (mode === 'inscription') {
      if (!/^[A-Za-z0-9_-]{3,20}$/.test(pseudo)) return msg(mC, 'Pseudo : 3 à 20 caractères, lettres sans accent, chiffres, - ou _.');
      if (mdp.length < 12) return msg(mC, 'Le mot de passe doit faire au moins 12 caractères (une petite phrase marche très bien).');
      if (mdp !== $('#mdp2').value) return msg(mC, 'Les deux mots de passe ne sont pas pareils.');
      const em = $('#email').value.trim();
      if (em && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(em)) return msg(mC, 'Cette adresse e-mail ne semble pas valide (ou laisse-la vide pour l\'instant).');
    } else if (!pseudo || !mdp) return msg(mC, 'Indique ton pseudo et ton mot de passe.');
    occupe(bC, true); msg(mC, mode === 'inscription' ? 'Création du compte…' : 'Connexion…', true);
    try {
      if (mode === 'inscription') {
        await compte.creer(pseudo, mdp);
        const em = $('#email').value.trim();
        if (em) await compte.contact(em, $('#nouveautes').checked).catch(() => {});   // le compte existe déjà : l'adresse pourra être redonnée plus tard
      } else await compte.connecter(pseudo, mdp);
      // Venu d'une autre page (ex. une invitation de club) : on y retourne.
      const retour = param.get('retour');
      if (retour && /^[a-z-]+\.html(#[A-Za-z0-9=_-]*)?$/.test(retour)) { location.href = retour; return; }
      location.hash = 'abonnement';
      location.reload();     // l'en-tête affiche alors le pseudo
    } catch (e) { msg(mC, e.message); } finally { occupe(bC, false); }
  };

  // ---------- Connecté : abonnement ----------
  const selF = $('#formule'), selP = $('#per'), bA = $('#b-abo'), mA = $('#m-abo');
  const prixCourt = (f) => f.prixAn === null ? 'sur devis' : !f.prixAn ? 'gratuit' : f.prixMois ? `${f.prixMois} €/mois` : `${f.prixAn} €/saison`;
  const prixLong = (f, per) => f.prixAn === null ? 'sur devis' : (per === 'mois' && f.prixMois) ? f.prixMois + ' € par mois' : f.prixAn + ' € la saison';
  selF.innerHTML = F.map((f) => `<option value="${f.id}">${echap(f.nom)} · ${prixCourt(f)}</option>`).join('');
  const majPrix = () => {
    const f = F.find((x) => x.id === selF.value);
    $('#bloc-club').classList.toggle('cache', !['club', 'structure'].includes(f.id));
    if (!f.prixMois) selP.value = 'saison';
    selP.disabled = !f.prixMois;
    $('#abo-prix').textContent = f.prixAn
      ? `Ensuite ${prixLong(f, selP.value)}. ${window.LANCEMENT.texte} : rien n'est prélevé.`
      : f.prixAn === null ? `Prix sur devis. ${window.LANCEMENT.texte}.` : 'Gratuit, pour toujours.';
  };
  selF.onchange = majPrix; selP.onchange = majPrix;

  const STATUTS = { essai: ['essai', 'Essai gratuit'], actif: ['actif', 'Actif'], attente_paiement: ['attente', 'En attente de paiement'], gratuit: ['annule', 'Gratuit'] };
  let aboActuel = null;
  const afficherAbo = (a) => {
    aboActuel = a;
    const [cls, txt] = STATUTS[a.statut] || ['annule', a.statut];
    const f = F.find((x) => x.id === a.formule);
    let h = `<p><b style="font-size:1.4rem;color:var(--ink)">${echap(nomDe(a.formule))}</b> <span class="statut ${cls}">${txt}</span></p>`;
    if (a.club) h += `<p>Club : <b>${echap(a.club)}</b></p>`;
    if (a.statut === 'essai') {
      const total = f?.essaiJours || 30, reste = a.jours_restants;
      h += `<div class="jauge"><i style="width:${Math.round((total - reste) / total * 100)}%"></i></div>
            <p>${a.lancement ? 'Gratuit pendant le lancement' : 'Essai gratuit'} : encore <b>${reste} jour${reste > 1 ? 's' : ''}</b>, jusqu'au ${new Date(a.fin_essai).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
            `;
    } else if (a.statut === 'attente_paiement') {
      h += `<p>${a.essai_utilise ? 'Ton essai gratuit est terminé (un seul par compte).' : ''} En attendant le paiement, tu utilises la formule Découverte, gratuite. Tu seras prévenu par e-mail quand tu pourras régler. Rien n'est prélevé sans ton accord.</p>`;
    } else if (a.statut === 'gratuit') {
      h += `<p>Tu utilises la formule gratuite. ${a.essai_utilise ? '' : 'Pendant le lancement, toutes les formules sont gratuites.'}</p>`;
    }
    if (a.fondateur && a.rang_fondateur) h += `<p>Tu es le <b>fondateur n° ${a.rang_fondateur}</b> sur ${window.LANCEMENT.fondateurs} : la formule Entraîneur à ${window.LANCEMENT.prixFondateur} € la saison, tant que tu la gardes (<a href="conditions.html#fondateurs">ce que ça couvre</a>).</p>`;
    if (a.periodicite && a.statut !== 'gratuit' && f) h += `<p class="gris">Ensuite : ${a.fondateur && a.rang_fondateur && a.formule === 'entraineur' ? window.LANCEMENT.prixFondateur + ' € la saison (prix fondateur)' : prixLong(f, a.periodicite)}. Rien ne sera prélevé sans ton accord (<a href="conditions.html#renouvellement">renouvellement et arrêt</a>).</p>`;
    if (a.statut !== 'gratuit') h += `<button class="bouton contour petit" id="b-annuler">Arrêter l'abonnement</button>`;
    $('#abo-detail').innerHTML = h;
    $('#b-annuler')?.addEventListener('click', async (ev) => {
      if (!confirm('Arrêter l\'abonnement et revenir à la formule Découverte (gratuite) ? Tes joueurs, équipes et séances sont gardés.' + (a.fondateur && a.rang_fondateur ? '\n\nAttention : tu perds ta place de fondateur, elle ne pourra pas être récupérée.' : ''))) return;
      occupe(ev.target, true);
      try { afficherAbo((await compte.annuler()).abonnement); } catch (e) { msg(mA, e.message); }
    });
    if (session.lire()?.clubVu) afficherClub(session.lire().club, a);
    if (!param.get('formule')) { selF.value = a.formule; if (a.periodicite) selP.value = a.periodicite; if (a.club) $('#club').value = a.club; majPrix(); }
  };
  $('#b-contact').onclick = async () => {
    const em = $('#email-abo').value.trim();
    try {
      await compte.contact(em, $('#nouveautes-abo').checked);
      msg(mA, em ? 'Adresse enregistrée.' : 'Adresse effacée.', true);
    } catch (e) { msg(mA, e.message); }
  };
  $('#f-abo').onsubmit = async (ev) => {
    ev.preventDefault();
    const club = $('#club').value.trim();
    if (['club', 'structure'].includes(selF.value) && club.length < 2) return msg(mA, 'Indique le nom du club.');
    const email = $('#email-abo').value.trim(), payante = F.find((x) => x.id === selF.value).prixAn !== 0;
    if (payante && !email) return msg(mA, 'Indique ton adresse e-mail : c\'est elle qui te préviendra avant l\'ouverture du paiement.');
    if (aboActuel?.fondateur && aboActuel.rang_fondateur && selF.value !== 'entraineur' && !confirm('Le prix fondateur ne vaut que pour la formule Entraîneur : en changeant, tu perds ta place de fondateur, sans retour possible. Continuer ?')) return;
    occupe(bA, true); msg(mA, '');
    try {
      const r = await compte.choisir(selF.value, selP.value, club, email, $('#nouveautes-abo').checked);
      afficherAbo(r.abonnement);
      const s = r.abonnement.statut;
      msg(mA, s === 'essai' ? `C'est parti : la formule ${nomDe(selF.value)} est à toi, gratuitement${r.abonnement.lancement ? ' pendant tout le lancement' : ''} !` : s === 'gratuit' ? 'Tu es sur la formule gratuite.' : 'Formule enregistrée.', true);
    } catch (e) { msg(mA, e.message); if (!session.lire()) location.reload(); } finally { occupe(bA, false); }
  };

  $('#b-sortir').onclick = () => { compte.deconnecter(); location.href = 'index.html'; };
  $('#b-supprimer').onclick = async () => {
    const s = session.lire();
    if (!s || prompt(`Supprimer le compte « ${s.pseudo} » ? Tout ce qui y est relié disparaît, y compris dans les jeux du studio CEEP3.\nÉcris ton pseudo pour confirmer :`) !== s.pseudo) return;
    try {
      const r = await fetch(`../../pb/api/collections/users/records/${encodeURIComponent(s.id)}`, { method: 'DELETE', headers: { Authorization: s.token } });
      if (!r.ok && r.status !== 404) throw new Error('La suppression a échoué. Réessaie plus tard.');
      compte.deconnecter(); location.href = 'index.html';
    } catch (e) { msg($('#m-moi'), e.message); }
  };

  // ---------- Démarrage ----------
  if (param.get('formule') && F.some((f) => f.id === param.get('formule'))) selF.value = param.get('formule');
  if (param.get('per') === 'saison') selP.value = 'saison';
  majPrix();
  const s = session.lire();
  if (!s) { $('#vue-entree').classList.remove('cache'); modeEntree(mode); return; }
  $('#vue-moi').classList.remove('cache');
  $('#moi-pseudo').textContent = s.pseudo;
  const afficherClub = (c, a) => {
    const z = $('#club-lien');
    if (c) z.innerHTML = `<p>Tu fais partie du club <b>${echap(c.nom)}</b> (${c.role === 'gestionnaire' ? 'gestionnaire' : 'entraîneur'}).</p><p><a class="bouton plein" href="club.html">Ouvrir l'espace club</a></p>`;
    else if (['club', 'structure'].includes(a.formule) && a.statut !== 'gratuit') z.innerHTML = `<p>Ta formule comprend l'espace club : entraîneurs, équipes, joueurs, convocations.</p><p><a class="bouton plein" href="club.html">Créer l'espace du club</a></p>`;
    else z.innerHTML = `<p class="gris">Un responsable t'a invité dans son club ? Ouvre le lien qu'il t'a envoyé, ou va sur <a href="club.html">l'espace club</a>.</p>`;
  };
  compte.moi().then((r) => { if (r.contact) { $('#email-abo').value = r.contact.email; $('#nouveautes-abo').checked = r.contact.nouveautes; } afficherAbo(r.abonnement); afficherClub(r.club, r.abonnement); }).catch((e) => {
    if (!session.lire()) { location.reload(); return; }
    $('#abo-detail').textContent = e.message + ' (Le serveur est éteint la nuit, de 2 h 30 à 12 h 30.)';
  });
});
