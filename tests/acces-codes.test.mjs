import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toSignIn, normalizeSecret, isValidCode, credentialsText } from '../src/domain/credentials.js';
import { validateClientForm } from '../src/domain/client-form.js';
import { createDemoServices } from '../src/data/memory-repositories.js';

const D = 'acces.yannfrehel.com';

test('connexion client : saisie tolérante (minuscules, espaces, tirets)', () => {
  const c = toSignIn(' k7qm4p ', 'hx4m-9qtr wk2p', D);
  assert.deepEqual(c, { ok: true, kind: 'client', email: 'k7qm4p@acces.yannfrehel.com', password: 'HX4M9QTRWK2P' });
});

test('connexion administrateur : l’adresse et le mot de passe passent tels quels', () => {
  const c = toSignIn('Yann@Exemple.fr', 'Mot de passe!', D);
  assert.equal(c.kind, 'admin');
  assert.equal(c.email, 'yann@exemple.fr');
  assert.equal(c.password, 'Mot de passe!');
});

test('connexion : code mal formé ou champ vide refusés avec un message clair', () => {
  assert.equal(toSignIn('', 'x', D).ok, false);
  assert.match(toSignIn('ABC', 'x', D).error, /6 caractères/);
  assert.equal(toSignIn('K7QM0P', 'x', D).ok, false, 'le zéro n’existe pas dans l’alphabet');
  assert.equal(isValidCode('K7QM4P'), true);
  assert.equal(normalizeSecret('ab-cd'), 'ABCD');
});

test('fiche client : nom et adresse obligatoires, applis dédoublonnées', () => {
  const r = validateClientForm({ label: '  Jean   Martin ', email: 'Jean@Exemple.FR', apps: ['a', 'a', 'b'] });
  assert.ok(r.ok);
  assert.deepEqual(r.value, { label: 'Jean Martin', email: 'jean@exemple.fr', apps: ['a', 'b'] });
  const bad = validateClientForm({ label: '', email: 'pas-une-adresse' });
  assert.ok(bad.errors.label && bad.errors.email);
});

test('texte à transmettre au client', () => {
  const t = credentialsText({ code: 'K7QM4P', secret: 'HX4M-9QTR-WK2P', url: 'https://x.fr/atelier/' });
  assert.match(t, /Code utilisateur : K7QM4P/);
  assert.match(t, /Code secret : HX4M-9QTR-WK2P/);
});

test('cycle complet d’un accès client : création, connexion, nouveau secret, suppression', async () => {
  const { auth, access } = createDemoServices();
  const res = await access.createClient({ label: 'Jean Martin', email: 'jean@exemple.fr', apps: ['a-epure'] });
  assert.ok(isValidCode(res.code));
  assert.match(res.secret, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const u = (await access.listUsers()).find((x) => x.id === res.user_id);
  assert.equal(u.contact_email, 'jean@exemple.fr');
  assert.equal(u.secret, undefined, 'le secret ne sort jamais de la couche de données');
  assert.ok((await access.listGrants()).some((g) => g.user_id === res.user_id && g.app_id === 'a-epure'));

  await auth.signIn(res.code.toLowerCase(), res.secret.toLowerCase());
  assert.equal((await auth.profile()).login_code, res.code);
  await auth.signOut();

  const renewed = await access.resetSecret(res.user_id);
  await assert.rejects(auth.signIn(res.code, res.secret), /incorrect/, 'l’ancien secret ne marche plus');
  await auth.signIn(res.code, renewed.secret);
  await auth.signOut();

  await access.deleteClient(res.user_id);
  assert.ok(!(await access.listUsers()).some((x) => x.id === res.user_id));
  assert.ok(!(await access.listGrants()).some((g) => g.user_id === res.user_id));
  await assert.rejects(auth.signIn(res.code, renewed.secret), /incorrect/);
});

test('un administrateur ne peut pas être modifié ni supprimé comme un client', async () => {
  const { access } = createDemoServices();
  await assert.rejects(access.deleteClient('u-admin'), /introuvable/);
  await assert.rejects(access.resetSecret('u-admin'), /introuvable/);
});

test('démonstration : un client ne voit que les applis ouvertes à son compte', async () => {
  const { auth, apps } = createDemoServices();
  await auth.signIn('P3WD8N', 'TT7K-Z4MH-Q2RN');
  assert.deepEqual((await apps.list()).map((a) => a.slug), ['epure']);
  await auth.signOut();
  await auth.signIn('demo@atelier.local', 'x');
  assert.equal((await apps.list()).length, 3);
});
