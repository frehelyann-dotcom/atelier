// Vues pures : gestion des applis (liste et fiche).
import { esc } from '../dom.js';
import { SHAPES, STATUSES, KINDS } from '../../domain/app-model.js';
import { sortApps } from '../../domain/catalog.js';

export function manageView(apps) {
  const rows = sortApps(apps).map((a) => `
    <button class="list-row" data-edit="${esc(a.id)}">
      <span class="shape shape-${esc(a.shape)}"></span>
      <span class="list-main"><span class="list-title">${esc(a.name)}</span><span class="list-sub">${esc(a.url)}</span></span>
      <span class="tag ${esc(STATUSES[a.status]?.tag ?? '')}">${esc(STATUSES[a.status]?.label ?? a.status)}</span>
    </button>`).join('');

  return `<div class="section-title blue">Applis du portail</div>
    <div class="card list">${rows || '<div class="empty">Aucune appli enregistrée.</div>'}</div>
    <button class="btn btn-primary block" data-action="new-app" style="margin-top:12px">Ajouter une appli</button>
    <div class="note" style="margin-top:16px"><span class="note-label">Rappel</span>Une appli hébergée dans le portail se dépose dans le dossier apps/ du dépôt GitHub, sous son code. La fiche ci-dessus la rend visible et pilote qui peut l’ouvrir.</div>`;
}

const field = (label, name, value, errors, extra = '') => `
  <div class="field"><label for="f-${name}">${label}</label>
    <input class="input" id="f-${name}" name="${name}" value="${esc(value)}" ${extra}>
    ${errors[name] ? `<span class="field-error">${esc(errors[name])}</span>` : ''}
  </div>`;

const select = (label, name, options, current, errors) => `
  <div class="field"><label for="f-${name}">${label}</label>
    <select class="select" id="f-${name}" name="${name}">
      ${Object.entries(options).map(([k, v]) => `<option value="${esc(k)}"${k === current ? ' selected' : ''}>${esc(typeof v === 'string' ? v : v.label)}</option>`).join('')}
    </select>
    ${errors[name] ? `<span class="field-error">${esc(errors[name])}</span>` : ''}
  </div>`;

export function appFormView(app = {}, errors = {}, { confirmDelete = false } = {}) {
  const editing = Boolean(app.id);
  return `<div class="sheet-pill"></div>
    <div class="sheet-title">${editing ? 'Modifier l’appli' : 'Nouvelle appli'}</div>
    <form id="app-form" novalidate>
      ${editing ? `<input type="hidden" name="id" value="${esc(app.id)}">` : ''}
      ${field('Nom affiché', 'name', app.name, errors, 'maxlength="60" required')}
      ${field('Code (sert d’adresse, ex. enneagramme-pro)', 'slug', app.slug, errors, 'maxlength="40" autocapitalize="off" spellcheck="false"')}
      ${field('Accroche', 'tagline', app.tagline, errors, 'maxlength="90"')}
      <div class="field"><label for="f-description">Description</label>
        <textarea class="textarea" id="f-description" name="description" maxlength="600">${esc(app.description)}</textarea>
        ${errors.description ? `<span class="field-error">${esc(errors.description)}</span>` : ''}
      </div>
      ${select('Type', 'kind', KINDS, app.kind ?? 'internal', errors)}
      ${field('Adresse (vide = apps/code/)', 'url', app.url, errors, 'autocapitalize="off" spellcheck="false"')}
      ${select('Forme', 'shape', SHAPES, app.shape ?? 'square', errors)}
      ${select('Statut', 'status', STATUSES, app.status ?? 'draft', errors)}
      ${field('Ordre d’affichage', 'sort_order', app.sort_order ?? 100, errors, 'type="number" inputmode="numeric"')}
      ${errors._global ? `<div class="field-error" style="margin-bottom:10px">${esc(errors._global)}</div>` : ''}
      <div class="form-actions">
        <button type="button" class="btn" data-action="close-sheet">Annuler</button>
        <button type="submit" class="btn btn-primary">Enregistrer</button>
      </div>
      ${editing ? `<button type="button" class="btn btn-danger block" style="margin-top:10px" data-action="${confirmDelete ? 'delete-app-confirm' : 'delete-app'}">${confirmDelete ? 'Confirmer la suppression définitive' : 'Supprimer l’appli'}</button>` : ''}
    </form>`;
}
