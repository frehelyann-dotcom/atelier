import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, validateApp, resolveAppUrl } from '../src/domain/app-model.js';
import { buildCatalog } from '../src/domain/catalog.js';
import { buildAccessMatrix } from '../src/domain/access-matrix.js';

test('slugify retire accents, espaces et signes', () => {
  assert.equal(slugify('Ennéagramme Pro'), 'enneagramme-pro');
  assert.equal(slugify('  TOPO !! '), 'topo');
  assert.equal(slugify("L'Essentiel du Dirigeant"), 'l-essentiel-du-dirigeant');
});

test('validateApp complète le code et l’adresse interne', () => {
  const r = validateApp({ name: 'Ennéagramme Pro' });
  assert.ok(r.ok);
  assert.equal(r.value.slug, 'enneagramme-pro');
  assert.equal(r.value.url, 'apps/enneagramme-pro/');
  assert.equal(r.value.status, 'draft');
  assert.equal(r.value.sort_order, 100);
});

test('validateApp refuse un chemin interne dangereux', () => {
  for (const url of ['/etc', '../x', 'https://a.fr', 'javascript:alert(1)', 'apps\\x']) {
    assert.equal(validateApp({ name: 'X', url }).errors.url !== undefined, true, url);
  }
});

test('validateApp exige https pour un lien externe', () => {
  assert.ok(validateApp({ name: 'X', kind: 'external', url: 'https://exemple.fr/outil' }).ok);
  assert.ok(validateApp({ name: 'X', kind: 'external', url: 'http://exemple.fr' }).errors.url);
});

test('validateApp signale nom manquant et code invalide', () => {
  const r = validateApp({ name: '', slug: 'Mauvais Code' });
  assert.ok(r.errors.name);
  assert.ok(r.errors.slug);
});

test('resolveAppUrl fonctionne sous un sous-dossier GitHub Pages', () => {
  assert.equal(resolveAppUrl({ url: 'apps/topo/' }, 'https://yf.github.io/atelier/index.html'), 'https://yf.github.io/atelier/apps/topo/');
});

const APPS = [
  { id: '1', slug: 'topo', name: 'TOPO', status: 'beta', sort_order: 20 },
  { id: '2', slug: 'epure', name: 'EPURE', status: 'live', sort_order: 10 },
  { id: '3', slug: 'ennea', name: 'Ennéagramme Pro', status: 'draft', sort_order: 30 },
  { id: '4', slug: 'old', name: 'Ancienne', status: 'archived', sort_order: 40 },
];

test('catalogue utilisateur : applis ouvertes seulement, dans l’ordre', () => {
  const g = buildCatalog(APPS, { isAdmin: false });
  assert.deepEqual(g.map((x) => x.key), ['open']);
  assert.deepEqual(g[0].items.map((a) => a.slug), ['epure', 'topo']);
});

test('catalogue administrateur : préparation et archives en plus', () => {
  assert.deepEqual(buildCatalog(APPS, { isAdmin: true }).map((x) => x.key), ['open', 'draft', 'archived']);
});

test('recherche insensible aux accents et à la casse', () => {
  const g = buildCatalog(APPS, { isAdmin: true, query: 'ENNEA' });
  assert.equal(g.length, 1);
  assert.equal(g[0].items[0].slug, 'ennea');
});

test('matrice des droits : admin implicite, archives exclues', () => {
  const users = [{ id: 'u', email: 'b@x', is_admin: false }, { id: 'a', email: 'a@x', is_admin: true }];
  const m = buildAccessMatrix(users, APPS, [{ user_id: 'u', app_id: '1', role: 'user' }]);
  assert.equal(m.rows[0].user.id, 'a');
  assert.ok(m.rows[0].cells.every((c) => c.granted && c.implicit));
  assert.deepEqual(m.rows[1].cells.map((c) => c.granted), [false, true, false]);
  assert.ok(!m.apps.some((a) => a.status === 'archived'));
});
