// Page Tarifs : affiche les formules (formules.js), bascule mois / saison, et lance l'essai si on est connecté.
document.addEventListener('DOMContentLoaded', () => {
  const { session, echap, $, $$ } = window.CoachSite;
  const zone = $('#formules');
  let per = 'mois';
  const prix = (f) => f.prixMois === 0 ? '0 €' : per === 'mois' ? `${f.prixMois} €<small> / mois</small>` : `${f.prixAn} €<small> / saison</small>`;
  const sousPrix = (f) => f.prixMois === 0 ? 'Pour toujours' : per === 'mois' ? `ou ${f.prixAn} € la saison` : `soit ${(f.prixAn / 10).toFixed(2).replace('.', ',')} € par mois sur 10 mois`;
  const bouton = (f) => {
    if (f.prixMois === 0) return `<a class="btn btn-contour" href="${session.lire() ? '../' : 'compte.html#inscription'}">${session.lire() ? 'Ouvrir l\'appli' : 'Créer mon compte'}</a>`;
    return `<a class="btn ${f.misEnAvant ? 'btn-orange' : 'btn-plein'}" href="compte.html?formule=${f.id}&per=${per}#${session.lire() ? 'abonnement' : 'inscription'}">Commencer l'essai gratuit</a>`;
  };
  const afficher = () => {
    zone.innerHTML = window.FORMULES.map((f) => `
      <article class="formule${f.misEnAvant ? ' vedette' : ''}">
        ${f.misEnAvant ? '<span class="ruban">Le plus choisi</span>' : ''}
        <h3>${echap(f.nom)}</h3>
        <p class="mut" style="min-height:3em;font-size:.92rem">${echap(f.pour)}</p>
        <div class="prix">${prix(f)}</div>
        <div class="mut" style="font-size:.88rem">${sousPrix(f)}${f.essaiJours ? ` · ${f.essaiJours} jours d'essai` : ''}</div>
        <ul>${f.points.map((p) => `<li>${echap(p)}</li>`).join('')}${f.aVenir.map((p) => `<li class="avenir">${echap(p)}</li>`).join('')}</ul>
        ${bouton(f)}
      </article>`).join('');
  };
  $$('[data-per]').forEach((b) => b.onclick = () => { per = b.dataset.per; $$('[data-per]').forEach((x) => x.setAttribute('aria-pressed', x === b)); afficher(); });
  afficher();
});
