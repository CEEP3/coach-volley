// Page publique de réponse aux convocations, avec le lien personnel du joueur : repondre.html#j=<clé>
// (et &e=<événement> pour mettre une convocation en avant). Sans compte : la clé suffit, et elle ne permet
// de répondre que pour ce joueur. On ne montre ni les autres joueurs ni leurs réponses, seulement le nombre de présents.
document.addEventListener('DOMContentLoaded', () => {
  const { club: appel, $, $$, echap } = window.CoachSite;
  const TYPES = { match: 'Match', entrainement: 'Entraînement', autre: 'Convocation' };
  const REP = { present: 'Présent', peutetre: 'Peut-être', absent: 'Absent' };
  const MERCI = { present: 'Merci, c\'est noté : tu es présent !', absent: 'Merci, c\'est noté : tu es absent.', peutetre: 'Merci, c\'est noté : peut-être. Pense à confirmer.' };
  const params = new URLSearchParams(location.hash.slice(1));
  const cle = /^[A-Za-z0-9]{40}$/.test(params.get('j') || '') ? params.get('j') : null;
  const focus = params.get('e');
  const ancien = /^#[A-Za-z0-9]{40}$/.test(location.hash);
  const msg = (el, texte, ok) => { el.textContent = texte || ''; el.className = 'message' + (texte ? (ok ? ' ok' : ' erreur') : ''); };
  const fini = () => $('#chargement').classList.add('cache');
  const quand = (iso) => new Date(iso).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
  const presents = (n) => n ? `${n} présent${n > 1 ? 's' : ''} pour l'instant` : 'Personne n\'a encore dit présent';

  async function demarrer() {
    if (!cle) {
      fini();
      return msg($('#m-erreur'), ancien
        ? 'Ce lien d\'équipe ne sert plus : chaque joueur a maintenant son lien personnel. Demande le tien à ton entraîneur.'
        : 'Ce lien est incomplet : demande ton lien personnel à ton entraîneur.');
    }
    let v;
    try { v = await appel('joueur_public', { cle }, false); } catch (e) { fini(); return msg($('#m-erreur'), e.message); }
    fini();
    $('#joueur').classList.remove('cache');
    $('#r-club').textContent = v.club ? 'Convocations · ' + v.club : 'Convocations';
    $('#r-bonjour').textContent = 'Bonjour ' + v.joueur;
    $('#r-equipe').textContent = v.equipe ? 'Équipe : ' + v.equipe : 'Tu n\'es dans aucune équipe pour l\'instant.';
    // La convocation du lien d'abord, puis les autres dans l'ordre des dates.
    const evs = v.evenements.slice().sort((a, b) => (b.id === focus) - (a.id === focus));
    $('#r-liste').innerHTML = evs.map((x) => `
      <article class="convocation carte${x.id === focus ? ' vedette' : ''}" data-ev="${x.id}" style="margin-top:22px">
        <div class="repere">${TYPES[x.type] || 'Convocation'}</div>
        <h2>${echap(x.titre)}</h2>
        <p><b>${quand(x.debut)}</b>${x.lieu ? `<br>${echap(x.lieu)}` : ''}</p>
        ${x.note ? `<p class="mot-coach">${echap(x.note)}</p>` : ''}
        <p><span class="statut actif" data-presents>${presents(x.presents)}</span></p>
        ${x.ouvert ? `
        <div class="repondre-choix" role="group" aria-label="Ta réponse">
          ${Object.keys(REP).map((r) => `<button type="button" data-rep="${r}" aria-pressed="${x.reponse === r}">${REP[r]}</button>`).join('')}
        </div>
        <label for="mot-${x.id}">Un petit mot pour l'entraîneur (facultatif)</label>
        <input id="mot-${x.id}" data-mot maxlength="140" autocomplete="off" placeholder="ex. j'arrive à 18 h 15" value="${echap(x.mot)}">
        <div class="indice">Pas d'information de santé ici : dis-le directement à ton entraîneur.</div>
        <div class="message${x.reponse ? ' ok' : ''}" data-msg role="alert">${x.reponse ? 'Ta réponse : ' + REP[x.reponse] + '. Tu peux la changer.' : ''}</div>
        <button class="bouton jaune grand" style="width:100%;margin-top:14px" data-envoyer>Envoyer ma réponse</button>`
        : '<p class="gris">Cette convocation est passée : les réponses sont fermées.</p>'}
      </article>`).join('') || '<p class="gris" style="margin-top:22px">Aucune convocation pour l\'instant. Garde ce lien : les prochaines s\'afficheront ici.</p>';

    $$('#r-liste [data-ev]').forEach((a) => {
      let choix = (v.evenements.find((x) => x.id === a.dataset.ev) || {}).reponse || '';
      $$('[data-rep]', a).forEach((b) => b.onclick = () => { choix = b.dataset.rep; $$('[data-rep]', a).forEach((x) => x.setAttribute('aria-pressed', x === b)); });
      const env = $('[data-envoyer]', a);
      if (!env) return;
      env.onclick = async () => {
        const m = $('[data-msg]', a);
        if (!choix) return msg(m, 'Dis si tu viens : présent, peut-être ou absent.');
        env.disabled = true;
        try {
          const r = await appel('repondre', { cle, evenement: a.dataset.ev, reponse: choix, mot: $('[data-mot]', a).value.trim().slice(0, 140) }, false);
          $('[data-presents]', a).textContent = presents(r.presents);
          msg(m, MERCI[choix], true);
        } catch (e) { msg(m, e.message); } finally { env.disabled = false; }
      };
    });
    if (focus) $(`[data-ev="${focus}"]`)?.scrollIntoView({ block: 'start' });
  }
  addEventListener('hashchange', () => location.reload());
  demarrer();
});
