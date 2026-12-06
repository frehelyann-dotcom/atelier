// Modèle d'une appli du portail : référentiels et validation.
// Module pur : aucune dépendance au navigateur ni à Supabase, testé par node --test.

export const SHAPES = Object.freeze({
  square: 'Carré bleu',
  triangle: 'Triangle jaune',
  circle: 'Cercle rouge',
  diamond: 'Losange violet',
  ring: 'Anneau neutre',
});

export const STATUSES = Object.freeze({
  draft: { label: 'Brouillon', tag: 'dark', hint: 'Visible par l’administrateur seul' },
  beta: { label: 'En test', tag: 'yellow', hint: 'Ouverte aux comptes autorisés' },
  live: { label: 'En service', tag: 'green', hint: 'Ouverte aux comptes autorisés' },
  archived: { label: 'Archivée', tag: '', hint: 'Fermée à tous sauf l’administrateur' },
});

export const KINDS = Object.freeze({
  internal: 'Hébergée dans le portail (dossier apps/)',
  external: 'Lien vers une adresse externe',
});

export const OPEN_STATUSES = Object.freeze(['live', 'beta']);

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function slugify(text) {
  return String(text ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}

const clean = (v) => String(v ?? '').trim();

function isSafeInternalPath(url) {
  if (!url || url.startsWith('/') || url.includes('..') || url.includes('\\')) return false;
  return !/^[a-z][a-z0-9+.-]*:/i.test(url);
}

function isHttpsUrl(url) {
  try { return new URL(url).protocol === 'https:'; } catch { return false; }
}

/**
 * Normalise et valide une saisie d'appli.
 * @returns {{ ok: boolean, value: object, errors: Record<string,string> }}
 */
export function validateApp(input = {}) {
  const name = clean(input.name);
  const slug = clean(input.slug) || slugify(name);
  const kind = clean(input.kind) || 'internal';
  let url = clean(input.url);
  if (kind === 'internal' && !url && slug) url = `apps/${slug}/`;

  const value = {
    ...(input.id ? { id: input.id } : {}),
    name,
    slug,
    tagline: clean(input.tagline),
    description: clean(input.description),
    kind,
    url,
    shape: clean(input.shape) || 'square',
    status: clean(input.status) || 'draft',
    sort_order: Number.isFinite(Number(input.sort_order)) && clean(input.sort_order) !== '' ? Math.trunc(Number(input.sort_order)) : 100,
  };

  const errors = {};
  if (!value.name) errors.name = 'Le nom est obligatoire.';
  else if (value.name.length > 60) errors.name = '60 caractères au plus.';
  if (!SLUG_RE.test(value.slug) || value.slug.length > 40) errors.slug = 'Minuscules, chiffres et tirets uniquement (ex. enneagramme-pro).';
  if (value.tagline.length > 90) errors.tagline = '90 caractères au plus.';
  if (value.description.length > 600) errors.description = '600 caractères au plus.';
  if (!(value.kind in KINDS)) errors.kind = 'Type inconnu.';
  if (!(value.shape in SHAPES)) errors.shape = 'Forme inconnue.';
  if (!(value.status in STATUSES)) errors.status = 'Statut inconnu.';
  if (value.kind === 'internal' && !isSafeInternalPath(value.url)) errors.url = 'Chemin relatif attendu, par exemple apps/topo/.';
  if (value.kind === 'external' && !isHttpsUrl(value.url)) errors.url = 'Adresse complète en https:// attendue.';

  return { ok: Object.keys(errors).length === 0, value, errors };
}

/** Adresse absolue d'une appli, calculée à partir de l'adresse du portail. */
export function resolveAppUrl(app, baseHref) {
  return new URL(app.url, baseHref).href;
}
