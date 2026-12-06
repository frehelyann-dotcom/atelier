// Contrat commun : l'implémentation en mémoire doit se comporter comme celle de Supabase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemoServices } from '../src/data/memory-repositories.js';
import { translateError } from '../src/data/supabase-repositories.js';

test('connexion puis déconnexion', async () => {
  const { auth } = createDemoServices();
  assert.equal(await auth.currentUser(), null);
  await auth.signIn('demo@atelier.local', 'x');
  assert.equal((await auth.profile()).is_admin, true);
  await auth.signOut();
  assert.equal(await auth.profile(), null);
});

test('création, modification, suppression d’une appli', async () => {
  const { apps } = createDemoServices();
  const created = await apps.save({ slug: 'disc', name: 'DiSC', kind: 'internal', url: 'apps/disc/', shape: 'diamond', status: 'draft', sort_order: 50 });
  assert.ok(created.id);
  await apps.save({ ...created, status: 'live' });
  assert.equal((await apps.list()).find((a) => a.id === created.id).status, 'live');
  await apps.remove(created.id);
  assert.equal((await apps.list()).some((a) => a.id === created.id), false);
});

test('code d’appli unique', async () => {
  const { apps } = createDemoServices();
  await assert.rejects(apps.save({ slug: 'topo', name: 'Doublon' }), /existe déjà/);
});

test('ouvrir puis retirer un droit, sans doublon', async () => {
  const { access } = createDemoServices();
  await access.grant('u-cons1', 'a-epure');
  await access.grant('u-cons1', 'a-epure');
  assert.equal((await access.listGrants()).filter((g) => g.user_id === 'u-cons1').length, 2);
  await access.revoke('u-cons1', 'a-epure');
  assert.equal((await access.listGrants()).some((g) => g.user_id === 'u-cons1' && g.app_id === 'a-epure'), false);
});

test('les jeux de démonstration sont indépendants', async () => {
  const a = createDemoServices(), b = createDemoServices();
  await a.apps.remove('a-topo');
  assert.equal((await b.apps.list()).length, 3);
});

test('messages d’erreur traduits', () => {
  assert.match(translateError({ message: 'Invalid login credentials' }).message, /incorrect/);
  assert.match(translateError({ message: 'Failed to fetch' }).message, /réseau/);
});
