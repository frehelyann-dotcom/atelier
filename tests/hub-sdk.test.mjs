import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hubBaseFrom } from '../shared/hub-sdk.js';

test('retour au portail sous le sous-dossier GitHub Pages', () => {
  assert.equal(hubBaseFrom('https://frehelyann-dotcom.github.io/atelier/shared/hub-sdk.js'), 'https://frehelyann-dotcom.github.io/atelier/');
});

test('retour au portail avec le numéro de version ajouté à la publication', () => {
  assert.equal(hubBaseFrom('https://frehelyann-dotcom.github.io/atelier/shared/hub-sdk.js?v=b740a3b'), 'https://frehelyann-dotcom.github.io/atelier/');
});

test('retour au portail sur un nom de domaine propre', () => {
  assert.equal(hubBaseFrom('https://atelier.yannfrehel.com/shared/hub-sdk.js'), 'https://atelier.yannfrehel.com/');
});
