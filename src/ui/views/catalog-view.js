// Vue pure : accueil, catalogue des applis.
import { esc } from '../dom.js';
import { STATUSES, resolveAppUrl } from '../../domain/app-model.js';

function appCard(app, { isAdmin, baseHref }) {
  const status = STATUSES[app.status];
  const external = app.kind === 'external';
  const href = resolveAppUrl(app, baseHref);
  const target = external ? ' target="_blank" rel="noopener noreferrer"' : '';
  const showStatus = isAdmin || app.status === 'beta';
  return `<a class="card app-card" href="${esc(href)}"${target}>
    <div class="card-body">
      <div class="card-title"><span class="shape shape-${esc(app.shape)}"></span><span>${esc(app.name)}</span></div>
      ${app.tagline ? `<div class="app-tagline">${esc(app.tagline)}</div>` : ''}
      ${app.description ? `<div class="card-desc">${esc(app.description)}</div>` : ''}
    </div>
    <div class="card-foot">
      <span>${showStatus ? `<span class="tag ${esc(status.tag)}">${esc(status.label)}</span>` : ''}${external ? ' <span class="tag">Externe</span>' : ''}</span>
      <span class="open-link">Ouvrir ›</span>
    </div>
  </a>`;
}

export function catalogView({ groups, query, isAdmin, profile, refused, baseHref }) {
  const hello = profile?.full_name ? `Bonjour ${esc(profile.full_name.split(' ')[0])}` : 'Bonjour';
  const refusal = refused
    ? `<div class="note" style="margin-bottom:12px"><span class="note-label">Accès refusé</span>Ce compte n’a pas accès à l’appli « ${esc(refused)} ». Demande l’ouverture à l’administrateur.</div>`
    : '';
  const body = groups.length
    ? groups.map((g) => `<div class="section-title ${esc(g.color)}">${esc(g.title)}</div>
        <div class="grid">${g.items.map((a) => appCard(a, { isAdmin, baseHref })).join('')}</div>`).join('')
    : `<div class="empty">${query ? 'Aucune appli ne correspond à cette recherche.' : 'Aucune appli ne t’est encore ouverte. L’administrateur peut t’en donner l’accès.'}</div>`;

  return `${refusal}
    <div class="hello">${hello}</div>
    <div class="search"><input id="search" type="search" placeholder="Rechercher une appli" aria-label="Rechercher une appli" value="${esc(query)}" autocomplete="off"></div>
    ${body}`;
}
