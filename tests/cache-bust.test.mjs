import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bustJs, bustHtml } from '../scripts/cache-bust.mjs';

test('imports relatifs versionnés, adresses externes intactes', () => {
  const js = `import { a } from './a.js';\nimport('../b.js');\nconst S = 'https://cdn.jsdelivr.net/npm/x/+esm';\nawait import(S);\nimport { c } from 'https://x.fr/c.js';`;
  const out = bustJs(js, 'abc');
  assert.match(out, /from '\.\/a\.js\?v=abc'/);
  assert.match(out, /import\('\.\.\/b\.js\?v=abc'\)/);
  assert.match(out, /'https:\/\/x\.fr\/c\.js'/);
  assert.ok(!out.includes('+esm?v='));
});

test('pages HTML : CSS, scripts et modules intégrés versionnés', () => {
  const html = `<link rel="stylesheet" href="css/tokens.css"><link href="https://fonts.googleapis.com/css2?f=x" rel="stylesheet">
<script type="module" src="src/main.js"></script><link rel="manifest" href="manifest.webmanifest?v=1">
<script type="module">\nimport { joinAtelier } from '../../shared/hub-sdk.js';\n</script>`;
  const out = bustHtml(html, '7');
  assert.match(out, /href="css\/tokens\.css\?v=7"/);
  assert.match(out, /src="src\/main\.js\?v=7"/);
  assert.match(out, /'\.\.\/\.\.\/shared\/hub-sdk\.js\?v=7'/);
  assert.match(out, /fonts\.googleapis\.com\/css2\?f=x"/);
  assert.match(out, /manifest\.webmanifest\?v=1"/);
});

test('idempotent sur un fichier déjà versionné', () => {
  assert.equal(bustJs(`import x from './a.js?v=1';`, '2'), `import x from './a.js?v=1';`);
});
