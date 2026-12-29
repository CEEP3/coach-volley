// Espace gérant : chiffres, codes, comptes Coach volley (accès offert, prix réservé) et journal.
// Le serveur vérifie à chaque appel que le compte est gérant (collection coachvolley_gerants) : cette page ne montre rien sinon.
document.addEventListener('DOMContentLoaded', () => {
  const { club: appel, session, $, $$, echap } = window.CoachSite;
  const NOMS = Object.fromEntries(window.FORMULES ? window.FORMULES.map((f) => [f.id, f.nom]) : []);
  const nom = (id) => NOMS[id] || { decouverte: 'Découverte', entraineur: 'Entraîneur', club: 'Club', structure: 'Structure' }[id] || id;
  const STATUT = { gratuit: 'gratuit', attente_paiement: 'en attente de paiement', actif: 'payé', offert: 'offert', essai: 'offert (ancien essai)' };
  const msg = (el, texte, ok) => { el.textContent = texte || ''; el.className = 'message' + (texte ? (ok ? ' ok' : ' erreur') : ''); };
  const jour = (s) => s ? new Date(String(s).replace(' ', 'T')).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const euros = (n) => String(n).replace('.', ',') + ' €';
  let D = null, enCours = null;

  async function charger() {
    if (!session.lire()) { $('#chargement').classList.add('cache'); $('#m-gerant').innerHTML = 'Connecte-toi d\'abord : <a href="compte.html?retour=gerant.html#connexion">se connecter</a>.'; return; }
    try { D = await appel('gerant_tableau'); } catch (e) { $('#chargement').classList.add('cache'); return msg($('#m-gerant'), e.message); }
    $('#chargement').classList.add('cache');
    $('#vue-gerant').classList.remove('cache');
    const opts = D.formules.map((f) => `<option value="${f}">${nom(f)}</option>`).join('');
    if (!$('#c-formule').options.length) { $('#c-formule').innerHTML = opts; $('#g-formule').innerHTML = opts; }
    rendre();
  }

  function rendre() {
    const c = D.comptes;
    const ouverts = c.filter((x) => ['actif', 'offert', 'essai'].includes(x.statut)).length;
    const fiches = [
      [c.length, 'comptes Coach volley'], [ouverts, 'formules ouvertes (payées ou offertes)'],
      [c.filter((x) => x.statut === 'attente_paiement').length, 'en attente de paiement'],
      [c.filter((x) => x.email).length, 'adresses e-mail'], [c.filter((x) => x.nouveautes).length, 'acceptent les nouveautés'],
    ];
    $('#chiffres').innerHTML = fiches.map(([n, t]) => `<div class="fiche"><span class="num">${n}</span><p>${t}</p></div>`).join('');

    $('#t-codes').innerHTML = `<thead><tr><th>Code</th><th>Donne</th><th>Utilisé</th><th>Valable jusqu'au</th><th>Note</th><th></th></tr></thead><tbody>${
      D.codes.map((k) => `<tr class="${k.actif ? '' : 'eteint'}"><td><b>${echap(k.code)}</b></td>
        <td>${nom(k.formule)} : ${k.sorte === 'offert' ? (k.mois ? k.mois + ' mois offerts' : 'offert à vie') : euros(k.prix) + ' la saison'}</td>
        <td>${k.utilisations} / ${k.max}</td><td>${k.expire ? jour(k.expire) : 'sans fin'}</td><td>${echap(k.note)}</td>
        <td class="gestes-t"><button class="bouton jaune petit" data-copier="${echap(k.code)}">Copier</button><button class="bouton contour petit" data-basculer="${k.id}" data-actif="${k.actif ? '0' : '1'}">${k.actif ? 'Désactiver' : 'Réactiver'}</button></td></tr>`).join('')
      || '<tr><td colspan="6" class="gris">Aucun code pour l\'instant.</td></tr>'}</tbody>`;
    $$('[data-copier]').forEach((b) => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copier); b.textContent = 'Copié ✓'; } catch (_) { prompt('Copie ce code :', b.dataset.copier); } });
    $$('[data-basculer]').forEach((b) => b.onclick = async () => {
      try { await appel('gerant_code_basculer', { id: b.dataset.basculer, actif: b.dataset.actif === '1' }); await charger(); } catch (e) { msg($('#m-code'), e.message); }
    });
    rendreComptes();
    $('#journal').innerHTML = D.journal.map((j) => `<li><span class="gris">${new Date(j.quand.replace(' ', 'T')).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</span> <b>${echap(j.action)}</b>${j.cible ? ' · ' + echap(j.cible) : ''}${j.detail ? ' · ' + echap(j.detail) : ''}${j.gerant ? ` <small class="gris">(${echap(j.gerant)})</small>` : ''}</li>`).join('') || '<li class="gris">Rien pour l\'instant.</li>';
  }

  function rendreComptes() {
    const q = $('#recherche').value.trim().toLowerCase();
    const l = D.comptes.filter((x) => !q || [x.pseudo, x.email, x.club, x.code, x.note].join(' ').toLowerCase().includes(q));
    $('#t-comptes').innerHTML = `<thead><tr><th>Pseudo</th><th>Inscrit</th><th>E-mail</th><th>Formule</th><th>Club</th><th>Synchro</th><th></th></tr></thead><tbody>${
      l.map((x) => `<tr><td><b>${echap(x.pseudo)}</b>${x.note ? `<br><small class="gris">${echap(x.note)}</small>` : ''}</td><td>${jour(x.inscrit)}</td>
        <td>${x.email ? echap(x.email) : '<span class="gris">—</span>'}${x.nouveautes ? ' <small title="accepte les nouveautés">✉</small>' : ''}</td>
        <td>${nom(x.formule)} <small class="gris">${STATUT[x.statut] || x.statut}${x.a_vie ? ' à vie' : x.offert_jusqua ? ' jusqu\'au ' + jour(x.offert_jusqua) : ''}</small>${x.prix_reserve ? `<br><small>prix réservé ${euros(x.prix_reserve)}</small>` : ''}${x.code ? `<br><small class="gris">code ${echap(x.code)}</small>` : ''}</td>
        <td>${x.club ? echap(x.club) + (x.role ? ` <small class="gris">${x.role === 'gestionnaire' ? 'gestionnaire' : 'entraîneur'}</small>` : '') : '—'}</td>
        <td>${x.synchro ? jour(x.synchro) : '—'}</td>
        <td><button class="bouton contour petit" data-gerer="${x.id}">Gérer</button></td></tr>`).join('')
      || '<tr><td colspan="7" class="gris">Aucun compte.</td></tr>'}</tbody>`;
    $$('[data-gerer]').forEach((b) => b.onclick = () => ouvrir(D.comptes.find((x) => x.id === b.dataset.gerer)));
  }

  function ouvrir(x) {
    enCours = x;
    $('#dc-titre').textContent = 'Gérer ' + x.pseudo;
    $('#dc-etat').textContent = `${nom(x.formule)}, ${STATUT[x.statut] || x.statut}${x.a_vie ? ' à vie' : x.offert_jusqua ? ' jusqu\'au ' + jour(x.offert_jusqua) : ''}${x.prix_reserve ? ', prix réservé ' + euros(x.prix_reserve) : ''}`;
    $('#g-formule').value = x.formule !== 'decouverte' ? x.formule : 'entraineur';
    $('#g-mois').value = 0; $('#g-vie').checked = false; $('#g-mois').disabled = false; $('#g-prix').value = ''; $('#g-note').value = x.note || '';
    msg($('#m-compte-g'), '');
    $('#d-compte').showModal();
  }
  $$('[data-fermer]').forEach((b) => b.onclick = () => b.closest('dialog').close());
  $('#f-compte-g').onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      await appel('gerant_accorder', { user: enCours.id, formule: $('#g-formule').value, mois: $('#g-mois').value, a_vie: $('#g-vie').checked, prix: $('#g-prix').value, note: $('#g-note').value });
      $('#d-compte').close(); await charger();
    } catch (e) { msg($('#m-compte-g'), e.message); }
  };
  const retirer = (quoi) => async () => {
    if (!confirm(quoi === 'prix' ? 'Retirer le prix réservé ?' : 'Retirer l\'accès offert ? La personne repasse en attente de paiement.')) return;
    try { await appel('gerant_retirer', { user: enCours.id, quoi }); $('#d-compte').close(); await charger(); } catch (e) { msg($('#m-compte-g'), e.message); }
  };
  $('#g-retirer-acces').onclick = retirer('acces');
  $('#g-retirer-prix').onclick = retirer('prix');

  $('#g-vie').onchange = () => { $('#g-mois').disabled = $('#g-vie').checked; };
  $('#c-vie').onchange = () => { $('#c-mois').disabled = $('#c-vie').checked; };
  $('#c-sorte').onchange = () => { const o = $('#c-sorte').value === 'offert'; $('#b-mois').classList.toggle('cache', !o); $('#b-prix').classList.toggle('cache', o); };
  $('#f-code').onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const r = await appel('gerant_code_creer', { code: $('#c-code').value, formule: $('#c-formule').value, sorte: $('#c-sorte').value, mois: $('#c-mois').value, a_vie: $('#c-vie').checked, prix: $('#c-prix').value, max: $('#c-max').value, expire: $('#c-expire').value ? $('#c-expire').value + 'T23:59:00' : '', note: $('#c-note').value });
      $('#c-code').value = ''; $('#c-note').value = '';
      await charger();
      msg($('#m-code'), `Code ${r.code} créé : donne-le à la personne, elle l'entre sur sa page Mon compte.`, true);
    } catch (e) { msg($('#m-code'), e.message); }
  };
  $('#recherche').oninput = rendreComptes;
  $('#b-emails').onclick = async (ev) => {
    const l = D.comptes.filter((x) => x.nouveautes && x.email).map((x) => x.email).join(', ');
    if (!l) return alert('Personne n\'a encore accepté les nouveautés.');
    try { await navigator.clipboard.writeText(l); ev.target.textContent = 'Copié ✓'; } catch (_) { prompt('Les adresses :', l); }
  };
  charger();
});
