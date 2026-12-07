// Ajoute ?v=<version> à chaque fichier JS et CSS appelé par le site publié,
// pour que les navigateurs rechargent tout dès qu'une nouvelle version est en ligne.
// Lancé par GitHub Actions sur le dossier _site, jamais sur les fichiers du dépôt.
// Usage : node scripts/cache-bust.mjs <dossier> <version>

import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const LOCAL = /^(?!https?:|\/\/|data:)[^?#]+\.(js|css)$/;

export function bustJs(code, v) {
  const tag = (spec) => (LOCAL.test(spec) && spec.startsWith('.') ? `${spec}?v=${v}` : spec);
  return code
    .replace(/(\bfrom\s*)(['"])([^'"]+)\2/g, (m, a, q, s) => `${a}${q}${tag(s)}${q}`)
    .replace(/(\bimport\s*\(\s*)(['"])([^'"]+)\2/g, (m, a, q, s) => `${a}${q}${tag(s)}${q}`)
    .replace(/(\bimport\s+)(['"])([^'"]+)\2/g, (m, a, q, s) => `${a}${q}${tag(s)}${q}`);
}

export function bustHtml(html, v) {
  const tagged = html.replace(/(\s(?:src|href)=)(["'])([^"']+)\2/g, (m, a, q, s) => (LOCAL.test(s) ? `${a}${q}${s}?v=${v}${q}` : m));
  // les modules écrits directement dans la page
  return tagged.replace(/(<script type="module">)([\s\S]*?)(<\/script>)/g, (m, a, code, c) => a + bustJs(code, v) + c);
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('cache-bust.mjs')) {
  const [dir, v] = process.argv.slice(2);
  if (!dir || !v) { console.error('Usage : node scripts/cache-bust.mjs <dossier> <version>'); process.exit(1); }
  let n = 0;
  for (const file of walk(dir)) {
    const ext = extname(file);
    if (ext !== '.js' && ext !== '.html') continue;
    const before = readFileSync(file, 'utf8');
    const after = ext === '.js' ? bustJs(before, v) : bustHtml(before, v);
    if (after !== before) { writeFileSync(file, after); n++; }
  }
  console.log(`Version ${v} appliquée à ${n} fichiers.`);
}
