// Tests des modules purs des fonctions serveur : deno test supabase/functions/tests/
import nodeAssert from 'node:assert/strict';
const assert = (c: unknown, m?: string) => nodeAssert.ok(c, m);
const assertEquals = (a: unknown, b: unknown) => nodeAssert.deepEqual(a, b);
const assertMatch = (s: string, r: RegExp) => nodeAssert.match(s, r);
import { generateCode, generateSecret, normalizeSecret, normalizeCode, isValidCode, codeEmail, ALPHABET } from '../_shared/codes.ts';
import { validateRapport, renderEmail, buildPrompt, cleanAiText } from '../epure-rapport/rapport.ts';

Deno.test('codes : format, alphabet sans ambiguïté, pas de doublon sur 2000 tirages', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 2000; i++) {
    const c = generateCode();
    assert(isValidCode(c), c);
    assert(!/[01OIL]/.test(c));
    seen.add(c);
  }
  assert(seen.size > 1990);
  assertMatch(generateSecret(), /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assertEquals(ALPHABET.length, 31);
});

Deno.test('codes : saisie tolérante, adresse technique', () => {
  assertEquals(normalizeSecret(' hx4m-9qtr wk2p '), 'HX4M9QTRWK2P');
  assertEquals(normalizeCode('k7q m4p'), 'K7QM4P');
  assertEquals(codeEmail('k7qm4p', 'acces.yannfrehel.com'), 'k7qm4p@acces.yannfrehel.com');
});

const RAPPORT = {
  global: 72, qualification: 'EPURE en mouvement', phrase: 'Votre élan est présent.',
  domaines: ['Énergie', 'Clarté', 'Posture', 'Décision', 'Écosystème'].map((nom, i) => ({ nom, pct: 50 + i * 5, niveau: 'Actif' })),
  ecart: 'Votre élan est distribué de façon homogène.',
  modes: [{ titre: 'Ce qui vous met en mouvement', dominant: { effet: 'nourrit', texte: 'Moteur solide.' }, autre: { effet: 'freine', texte: 'Épuisant.' } }],
  lecture: [{ type: 'Ce qui porte', texte: 'A' }, { type: 'Ce qui retient', texte: 'B' }, { type: 'Le signal', texte: 'C' }],
  mp: { 'Associé / Dissocié': { l: 81, r: 19 } },
  signaux: { sens: 4, etat: 2, temps: null, emo: 5 },
};

Deno.test('rapport : un rapport complet est accepté', () => {
  const r = validateRapport(RAPPORT);
  assert(r.ok);
});

Deno.test('rapport : champs hors bornes refusés', () => {
  assertEquals(validateRapport({ ...RAPPORT, global: 140 }), { ok: false, error: 'global' });
  assertEquals(validateRapport({ ...RAPPORT, domaines: RAPPORT.domaines.slice(0, 4) }), { ok: false, error: 'domaines' });
  assertEquals(validateRapport({ ...RAPPORT, phrase: 'x'.repeat(500) }), { ok: false, error: 'phrase' });
  assertEquals(validateRapport({ ...RAPPORT, modes: [{ ...RAPPORT.modes[0], dominant: { effet: 'magique', texte: 'x' } }] }), { ok: false, error: 'modes' });
  assertEquals(validateRapport(null), { ok: false, error: 'rapport' });
});

Deno.test('mail : tout texte est échappé', () => {
  const r = validateRapport({ ...RAPPORT, phrase: '<script>alert(1)</script> & "x"' });
  assert(r.ok);
  if (!r.ok) return;
  const m = renderEmail(r.value, { aiText: '<b>gras</b>' });
  assert(!m.html.includes('<script>'));
  assert(m.html.includes('&lt;script&gt;'));
  assert(m.html.includes('&lt;b&gt;gras'));
  assertEquals(m.subject, 'Votre diagnostic EPURE');
});

Deno.test('mail : la copie identifie le client, la version client non', () => {
  const r = validateRapport(RAPPORT); if (!r.ok) throw new Error();
  const client = renderEmail(r.value);
  const copie = renderEmail(r.value, { copie: { label: 'Jean Martin', code: 'K7QM4P' } });
  assert(!client.html.includes('K7QM4P'));
  assert(copie.html.includes('Jean Martin') && copie.subject.includes('K7QM4P'));
  assert(!/santé|bien-être/i.test(client.html + client.text));
  assert(!/[—–]/.test(client.html + client.text));
});

Deno.test('IA : la demande ne contient que des chiffres et des libellés, aucune identité', () => {
  const r = validateRapport(RAPPORT); if (!r.ok) throw new Error();
  const p = buildPrompt(r.value);
  assert(p.user.includes('72/100'));
  assert(!/@|K7QM4P|Jean/.test(p.user));
  assert(p.system.includes('santé'), 'la consigne interdit explicitement le mot');
});

Deno.test('IA : nettoyage de la réponse', () => {
  assertEquals(cleanAiText('**Titre**\nVotre élan — solide.\n\n\n\nFin'), 'Titre\nVotre élan , solide.\n\nFin');
});
