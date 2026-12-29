// Page publique de réponse à une convocation (lien repondre.html#<jeton> partagé par l'entraîneur).
// Sans compte : le joueur choisit son prénom dans la liste de l'équipe, puis présent, absent ou peut-être.
// On ne montre que des prénoms et le nombre de présents ; la réponse est retenue sur l'appareil pour la changer.
document.addEventListener('DOMContentLoaded', () => {
  const { club: appel, $, $$, echap } = window.CoachSite;
  const TYPES = { match: 'Match', entrainement: 'Entraînement', autre: 'Convocation' };
  const jeton = (location.hash.match(/^#([A-Za-z0-9]{40})$/) || [])[1];
  const CLE = 'coachvolley-reponse:' + (jeton || '');
  const msg = (el, texte, ok) => { el.textContent = texte || ''; el.className = 'message' + (texte ? (ok ? ' ok' : ' erreur') : ''); };
  const fini = () => $('#chargement').classList.add('cache');
  let joueur = null, reponse = null;
  const souvenir = (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (_) { return {}; } })();

  const presents = (n) => $('#r-presents').textContent = n ? `${n} présent${n > 1 ? 's' : ''} pour l'instant` : 'Personne n\'a encore dit présent';
  const choisirJoueur = (id) => { joueur = id; $$('#r-noms button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id)); };
  const choisirReponse = (r) => { reponse = r; $$('[data-rep]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.rep === r)); };

  async function demarrer() {
    if (!jeton) { fini(); return msg($('#m-erreur'), 'Ce lien est incomplet : demande le bon lien à ton entraîneur.'); }
    let v;
    try { v = await appel('evenement_public', { jeton }, false); } catch (e) { fini(); return msg($('#m-erreur'), e.message); }
    fini();
    $('#convocation').classList.remove('cache');
    $('#r-type').textContent = TYPES[v.type] + (v.club ? ' · ' + v.club : '');
    $('#r-titre').textContent = v.titre;
    $('#r-quand').textContent = new Date(v.debut).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
    $('#r-lieu').textContent = v.lieu;
    $('#r-equipe').textContent = 'Équipe invitée : ' + v.equipe;
    if (v.note) { $('#r-note').textContent = v.note; $('#r-note').classList.remove('cache'); }
    document.title = v.titre + ' · Coach volley';
    presents(v.presents);
    if (!v.ouvert) { $('#r-formulaire').classList.add('cache'); $('#r-ferme').classList.remove('cache'); return; }
    $('#r-noms').innerHTML = v.joueurs.map((j) => `<button type="button" data-id="${j.id}" aria-pressed="false">${echap(j.nom)}${j.numero ? ` <small>n° ${j.numero}</small>` : ''}</button>`).join('')
      || '<p class="gris">Aucun joueur dans cette équipe pour l\'instant.</p>';
    $$('#r-noms button').forEach((b) => b.onclick = () => choisirJoueur(b.dataset.id));
    $$('[data-rep]').forEach((b) => b.onclick = () => choisirReponse(b.dataset.rep));
    if (souvenir.joueur && v.joueurs.some((j) => j.id === souvenir.joueur)) {
      choisirJoueur(souvenir.joueur); choisirReponse(souvenir.reponse); $('#r-mot').value = souvenir.mot || '';
      msg($('#m-reponse'), 'Tu as déjà répondu depuis cet appareil. Tu peux changer ta réponse.', true);
    }
  }

  $('#b-envoyer').onclick = async (ev) => {
    if (!joueur) return msg($('#m-reponse'), 'Choisis d\'abord ton prénom.');
    if (!reponse) return msg($('#m-reponse'), 'Dis si tu viens : présent, peut-être ou absent.');
    const mot = $('#r-mot').value.trim().slice(0, 140);
    ev.target.disabled = true;
    try {
      const r = await appel('repondre', { jeton, joueur, reponse, mot }, false);
      localStorage.setItem(CLE, JSON.stringify({ joueur, reponse, mot }));
      presents(r.presents);
      msg($('#m-reponse'), { present: 'Merci, c\'est noté : tu es présent !', absent: 'Merci, c\'est noté : tu es absent.', peutetre: 'Merci, c\'est noté : peut-être. Pense à confirmer.' }[reponse], true);
    } catch (e) { msg($('#m-reponse'), e.message); } finally { ev.target.disabled = false; }
  };
  addEventListener('hashchange', () => location.reload());
  demarrer();
});
