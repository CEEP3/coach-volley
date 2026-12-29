// Page « mot de passe oublié » : demande du lien (PocketBase envoie l'e-mail), puis choix du nouveau mot de passe avec le jeton du lien.
document.addEventListener('DOMContentLoaded', async () => {
  const { $, api } = window.CoachSite;
  const msg = (el, texte, ok) => { el.textContent = texte || ''; el.className = 'message' + (texte ? (ok ? ' ok' : ' erreur') : ''); };
  const jeton = new URLSearchParams(location.search).get('jeton');
  if (jeton) {
    $('#f-nouveau').classList.remove('cache');
    $('#f-nouveau').onsubmit = async (ev) => {
      ev.preventDefault();
      const m = $('#m-nouveau'), mdp = $('#n-mdp').value;
      if (mdp.length < 12) return msg(m, 'Le mot de passe doit faire au moins 12 caractères.');
      if (mdp !== $('#n-mdp2').value) return msg(m, 'Les deux mots de passe ne sont pas pareils.');
      try {
        await api('/collections/users/confirm-password-reset', { token: jeton, password: mdp, passwordConfirm: mdp }, false);
        $('#f-nouveau').innerHTML = '<p class="message ok">C\'est fait : ton nouveau mot de passe est enregistré. <a href="compte.html#connexion">Connecte-toi</a>.</p>';
      } catch (e) {
        msg(m, /token|invalid|expired/i.test(e.message) ? 'Ce lien n\'est plus valable (30 minutes, une seule fois). Demande un nouveau lien.' : e.message);
      }
    };
    return;
  }
  let enService = false;
  try { enService = (await api('/coachvolley/config', {}, false)).reinitialisation; } catch (_) { /* serveur éteint : on garde le message d'attente */ }
  if (!enService) return $('#pas-encore').classList.remove('cache');
  $('#f-demande').classList.remove('cache');
  $('#f-demande').onsubmit = async (ev) => {
    ev.preventDefault();
    const m = $('#m-demande'), email = $('#d-email').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return msg(m, 'Cette adresse e-mail ne semble pas valide.');
    try {
      await api('/collections/users/request-password-reset', { email }, false);
      // Même réponse que l'adresse existe ou non : on ne dit pas qui a un compte.
      msg(m, 'Si cette adresse est liée à un compte, un e-mail vient de partir. Regarde aussi dans les indésirables.', true);
    } catch (e) { msg(m, e.message); }
  };
});
