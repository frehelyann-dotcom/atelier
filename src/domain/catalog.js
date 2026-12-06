// Organisation du catalogue affiché sur l'accueil. Module pur.
import { OPEN_STATUSES } from './app-model.js';

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function sortApps(apps) {
  return [...apps].sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100) || fold(a.name).localeCompare(fold(b.name)));
}

export function matchesQuery(app, query) {
  const q = fold(query).trim();
  if (!q) return true;
  return [app.name, app.tagline, app.description, app.slug].some((f) => fold(f).includes(q));
}

/**
 * Regroupe les applis visibles. Un utilisateur ne voit que les applis ouvertes ;
 * l'administrateur voit aussi celles en préparation et les archivées.
 * @returns {Array<{ key: string, title: string, color: string, items: object[] }>}
 */
export function buildCatalog(apps, { isAdmin = false, query = '' } = {}) {
  const found = sortApps(apps).filter((a) => matchesQuery(a, query));
  const groups = [
    { key: 'open', title: 'Mes applis', color: 'blue', items: found.filter((a) => OPEN_STATUSES.includes(a.status)) },
  ];
  if (isAdmin) {
    groups.push({ key: 'draft', title: 'En préparation', color: 'yellow', items: found.filter((a) => a.status === 'draft') });
    groups.push({ key: 'archived', title: 'Archivées', color: '', items: found.filter((a) => a.status === 'archived') });
  }
  return groups.filter((g) => g.items.length > 0);
}
