// EPURE : calcul des modes et rapport envoyé au serveur, testés sur le code réel de la page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../apps/epure/index.html', import.meta.url), 'utf8');
const script = [...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].at(-1)[1];

function page() {
  const doc = { getElementById: () => ({ textContent: 'EPURE en mouvement' }) };
  return new Function('window', 'document', script +
    '; return { QUESTIONS, computeMPs, computeScores, computeEPURE, setAns, buildRapport };')({}, doc);
}
// Sens réel de la réponse 5 des questions à échelle, lu dans les libellés proposés
const HIGH = { S3: 'left', S7: 'right', S11: 'left', S15: 'right', S19: 'left', S23: 'left', S27: 'left' };
function repondre(p, side) {
  p.QUESTIONS.forEach((q, i) => {
    if (q.famille) p.setAns(i, side === 'left' ? 5 : 1);
    else if (q.type === 'ab') p.setAns(i, side === 'left' ? 'a' : 'b');
    else p.setAns(i, HIGH[q.id] === side ? 5 : 1);
  });
}

test('58 affirmations, dont 30 sur les axes et 28 sur les modes', () => {
  const p = page();
  assert.equal(p.QUESTIONS.length, 58);
  assert.equal(p.QUESTIONS.filter((q) => q.famille).length, 30);
});

test('modes : un répondant cohérent obtient 100 % ou 0 % sur les sept', () => {
  for (const [side, attendu] of [['left', 100], ['right', 0]]) {
    const p = page();
    repondre(p, side);
    assert.deepEqual(Object.values(p.computeMPs()).map((d) => d.leftPct), Array(7).fill(attendu), side);
  }
});

test('rapport envoyé : complet et dans les limites contrôlées par le serveur', () => {
  const p = page();
  repondre(p, 'left');
  const fam = p.computeScores();
  const r = p.buildRapport(fam, p.computeMPs(), p.computeEPURE(fam));
  assert.equal(r.global, 100);
  assert.equal(r.domaines.length, 5);
  assert.equal(r.modes.length, 7);
  assert.equal(r.lecture.length, 3);
  assert.ok(r.phrase.length <= 400 && r.ecart.length <= 300);
  for (const m of r.modes) {
    assert.ok(m.titre.length <= 60 && ['nourrit', 'freine', 'neutre'].includes(m.dominant.effet));
    assert.ok(m.dominant.texte.length <= 300 && m.autre.texte.length <= 300);
  }
  for (const l of r.lecture) assert.ok(l.texte.length <= 600);
  assert.ok(!JSON.stringify(r).includes('@'), 'aucune adresse dans le rapport');
});

test('page : plus de code d’accès, de pseudo, d’adresse saisie ni de mot interdit', () => {
  assert.ok(!/EPURE_CONFIG|turnstile|user-email|user-pseudo|access-code/.test(html));
  assert.ok(!/santé|bien-être/i.test(html));
  assert.ok(!/[—–]/.test(html));
  assert.ok(html.includes("joinAtelier('epure')"));
});
