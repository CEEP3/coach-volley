// Page Tarifs : affiche les formules (formules.js), bascule mois / saison.
document.addEventListener('DOMContentLoaded', () => {
  const { session, echap, $, $$ } = window.CoachSite;
  const zone = $('#formules');
  let per = 'saison';
  const euros = (n) => String(n).replace('.', ',') + ' €';
  const prix = (f) => {
    if (f.prixAn === null) return 'Sur devis';
    if (!f.prixAn) return '0 €';
    if (!f.prixMois || per === 'saison') return `${euros(f.prixAn)}<small> / saison</small>`;
    return `${euros(f.prixMois)}<small> / mois</small>`;
  };
  const detail = (f) => {
    if (f.prixAn === null) return 'Partenaire de développement';
    if (!f.prixAn) return 'Pour toujours';
    if (!f.prixMois) return 'À la saison seulement, facture à l\'année';
    return per === 'saison' ? `soit ${euros((f.prixAn / 10).toFixed(2))} par mois de saison` : `ou ${euros(f.prixAn)} la saison`;
  };
  const bouton = (f) => {
    const connecte = !!session.lire();
    if (!f.prixAn && f.prixAn !== null) return `<a class="bouton contour" href="${connecte ? '../' : 'compte.html#inscription'}">${connecte ? 'Ouvrir l\'appli' : 'Créer mon compte'}</a>`;
    const texte = f.prixAn === null ? 'Devenir partenaire' : 'Commencer gratuitement';
    return `<a class="bouton ${f.misEnAvant ? 'jaune' : 'plein'}" href="compte.html?formule=${f.id}&per=${f.prixMois ? per : 'saison'}#${connecte ? 'abonnement' : 'inscription'}">${texte}</a>`;
  };
  const afficher = () => {
    zone.innerHTML = window.FORMULES.map((f) => `
      <article class="formule${f.misEnAvant ? ' vedette' : ''}">
        ${f.misEnAvant ? '<span class="ruban">le plus choisi</span>' : ''}
        <h3>${echap(f.nom)}</h3>
        <p class="pour">${echap(f.pour)}</p>
        <div class="prix">${prix(f)}</div>
        <div class="detail">${detail(f)}</div>
        <h4 class="inclus">Inclus aujourd'hui</h4>
        <ul>${f.points.map((p) => `<li>${echap(p)}</li>`).join('')}</ul>
        ${f.aVenir.length ? `<h4 class="inclus avenir-titre">Pas encore inclus : à venir</h4>
        <ul class="liste-avenir">${f.aVenir.map((p) => `<li class="avenir">${echap(p)}</li>`).join('')}</ul>` : ''}
        ${bouton(f)}
      </article>`).join('');
  };
  $$('[data-per]').forEach((b) => b.onclick = () => { per = b.dataset.per; $$('[data-per]').forEach((x) => x.setAttribute('aria-pressed', x === b)); afficher(); });
  afficher();
});
