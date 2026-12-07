// EPURE · contrôle du rapport reçu et mise en forme du mail. Module pur, testé par deno test.
// Le navigateur calcule le rapport ; ce module vérifie chaque champ, borne les longueurs
// et échappe tout le texte avant de l'insérer dans le mail.

export type Effet = 'nourrit' | 'freine' | 'neutre';
export interface Rapport {
  global: number;
  qualification: string;
  phrase: string;
  domaines: { nom: string; pct: number; niveau: string }[];
  ecart: string;
  modes: { titre: string; dominant: { effet: Effet; texte: string }; autre: { effet: Effet; texte: string } }[];
  lecture: { type: string; texte: string }[];
  mp: Record<string, { l: number; r: number }>;
  signaux: Record<string, number | null>;
}

const EFFETS: Effet[] = ['nourrit', 'freine', 'neutre'];

function str(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\s+/g, ' ').trim();
  return s && s.length <= max ? s : null;
}
function int(v: unknown, min: number, max: number): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;
}

/** Contrôle complet. Renvoie le rapport nettoyé, ou le nom du premier champ refusé. */
export function validateRapport(b: any): { ok: true; value: Rapport } | { ok: false; error: string } {
  const fail = (f: string) => ({ ok: false as const, error: f });
  if (!b || typeof b !== 'object') return fail('rapport');
  const global = int(b.global, 0, 100); if (global === null) return fail('global');
  const qualification = str(b.qualification, 40); if (!qualification) return fail('qualification');
  const phrase = str(b.phrase, 400); if (!phrase) return fail('phrase');
  const ecart = str(b.ecart, 300); if (!ecart) return fail('ecart');

  if (!Array.isArray(b.domaines) || b.domaines.length !== 5) return fail('domaines');
  const domaines = [];
  for (const d of b.domaines) {
    const nom = str(d?.nom, 30), pct = int(d?.pct, 0, 100), niveau = str(d?.niveau, 30);
    if (!nom || pct === null || !niveau) return fail('domaines');
    domaines.push({ nom, pct, niveau });
  }

  if (!Array.isArray(b.modes) || b.modes.length < 1 || b.modes.length > 8) return fail('modes');
  const modes = [];
  for (const m of b.modes) {
    const titre = str(m?.titre, 60);
    const side = (s: any) => {
      const effet = EFFETS.includes(s?.effet) ? s.effet as Effet : null;
      const texte = str(s?.texte, 300);
      return effet && texte ? { effet, texte } : null;
    };
    const dominant = side(m?.dominant), autre = side(m?.autre);
    if (!titre || !dominant || !autre) return fail('modes');
    modes.push({ titre, dominant, autre });
  }

  if (!Array.isArray(b.lecture) || b.lecture.length !== 3) return fail('lecture');
  const lecture = [];
  for (const l of b.lecture) {
    const type = str(l?.type, 40), texte = str(l?.texte, 600);
    if (!type || !texte) return fail('lecture');
    lecture.push({ type, texte });
  }

  const mp: Record<string, { l: number; r: number }> = {};
  if (!b.mp || typeof b.mp !== 'object') return fail('mp');
  for (const [k, v] of Object.entries(b.mp).slice(0, 10)) {
    const key = str(k, 40), l = int((v as any)?.l, 0, 100), r = int((v as any)?.r, 0, 100);
    if (!key || l === null || r === null) return fail('mp');
    mp[key] = { l, r };
  }

  const signaux: Record<string, number | null> = {};
  for (const k of ['sens', 'etat', 'temps', 'emo']) {
    const v = b.signaux?.[k];
    signaux[k] = v === undefined || v === null ? null : int(v, 1, 5);
  }

  return { ok: true, value: { global, qualification, phrase, domaines, ecart, modes, lecture, mp, signaux } };
}

// ── Mise en forme ─────────────────────────────────────────────────
// Couleurs de la charte, écrites ici parce que les messageries ne lisent pas les variables CSS.
const C = { navy: '#1B2A44', paper: '#F7F3EE', card: '#FFFDF9', line: '#E4DBCD', text2: '#4B5366', text3: '#7A7F8E',
  blue: '#1E4D8B', red: '#B3302A', redBar: '#DE3F36', yellow: '#EFB222', yellowTxt: '#8C6206', green: '#2E6C45', greenBar: '#3E8A5A',
  note: '#FBEFD0', noteTxt: '#5E4205' };
const SERIF = "'Source Serif 4', Georgia, 'Times New Roman', serif";
const SANS = "Poppins, 'Segoe UI', Arial, sans-serif";

export function esc(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
const barColor = (p: number) => (p >= 65 ? C.greenBar : p >= 50 ? C.blue : p >= 35 ? C.yellow : C.redBar);
const effetColor = (e: Effet) => (e === 'nourrit' ? C.green : e === 'freine' ? C.red : C.blue);
const effetLabel = (e: Effet) => (e === 'nourrit' ? 'Nourrit votre élan' : e === 'freine' ? 'Freine votre élan' : 'Neutre selon le contexte');

function section(title: string, color: string, inner: string): string {
  return `<tr><td style="padding:22px 0 8px;font-family:${SANS};font-size:15px;font-weight:600;color:${C.navy}">
    <span style="display:inline-block;width:4px;height:14px;background:${color};border-radius:2px;margin-right:8px;vertical-align:-1px"></span>${esc(title)}</td></tr>
    <tr><td style="background:${C.card};border:1px solid ${C.line};border-radius:14px;padding:14px 16px">${inner}</td></tr>`;
}

export interface RenderOptions { aiText?: string | null; copie?: { label: string; code: string } | null }

export function renderEmail(r: Rapport, opt: RenderOptions = {}): { subject: string; html: string; text: string } {
  const copie = opt.copie ?? null;
  const subject = copie
    ? `EPURE · ${copie.label} (${copie.code}) · score ${r.global}`
    : 'Votre diagnostic EPURE';

  const domaines = r.domaines.map((d) => `<tr>
      <td style="font-family:${SANS};font-size:14px;color:${C.navy};padding:6px 0;width:110px">${esc(d.nom)}</td>
      <td style="padding:6px 8px"><div style="background:${C.line};border-radius:3px;height:6px"><div style="width:${d.pct}%;background:${barColor(d.pct)};height:6px;border-radius:3px"></div></div></td>
      <td style="font-family:${SANS};font-size:12px;color:${C.text2};width:40px;text-align:right">${d.pct} %</td>
      <td style="font-family:${SANS};font-size:12px;color:${C.text2};width:110px;text-align:right">${esc(d.niveau)}</td></tr>`).join('');

  const modes = r.modes.map((m) => `<div style="padding:10px 0;border-top:1px solid ${C.line}">
      <div style="font-family:${SANS};font-size:12px;font-weight:500;color:${C.text3}">${esc(m.titre)}</div>
      <div style="font-family:${SANS};font-size:12px;font-weight:600;color:${effetColor(m.dominant.effet)};margin-top:4px">${effetLabel(m.dominant.effet)}</div>
      <div style="font-family:${SERIF};font-size:15px;line-height:1.5;color:${C.navy}">${esc(m.dominant.texte)}</div></div>`).join('');

  const lecture = r.lecture.map((l, i) => {
    const col = [C.green, C.red, C.blue][i] ?? C.blue;
    return `<div style="border-left:3px solid ${col};padding:2px 0 2px 12px;margin:6px 0 12px">
      <div style="font-family:${SANS};font-size:12px;font-weight:600;color:${col}">${esc(l.type)}</div>
      <div style="font-family:${SERIF};font-size:15px;line-height:1.55;color:${C.navy}">${esc(l.texte)}</div></div>`;
  }).join('');

  const ai = opt.aiText
    ? section('Analyse rédigée', C.yellow, `<div style="font-family:${SERIF};font-size:15px;line-height:1.6;color:${C.navy}">${esc(opt.aiText).replace(/\n{2,}/g, '<br><br>').replace(/\n/g, '<br>')}</div>`)
    : '';

  const bandeauCopie = copie
    ? `<tr><td style="background:${C.note};color:${C.noteTxt};font-family:${SANS};font-size:13px;padding:10px 14px;border-radius:10px">Copie pour Yann Fréhel · client : <b>${esc(copie.label)}</b> · code ${esc(copie.code)}</td></tr>`
    : '';

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:${C.paper}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
  ${bandeauCopie}
  <tr><td style="padding:18px 0 4px;font-family:${SANS};font-size:13px;font-weight:500;color:${C.text2}">Diagnostic EPURE · Élan du dirigeant</td></tr>
  <tr><td style="font-family:${SANS};font-size:56px;font-weight:600;line-height:1.05;color:${C.blue}">${r.global}</td></tr>
  <tr><td style="font-family:${SANS};font-size:15px;font-weight:600;color:${C.navy};padding-bottom:10px">${esc(r.qualification)}</td></tr>
  <tr><td style="font-family:${SERIF};font-size:18px;line-height:1.5;color:${C.navy};border-left:3px solid ${C.yellow};padding-left:12px">${esc(r.phrase)}</td></tr>
  <tr><td style="padding-top:14px"><div style="background:${C.note};color:${C.noteTxt};font-family:${SERIF};font-size:14px;line-height:1.5;padding:12px 14px;border-left:3px solid ${C.yellow};border-radius:10px">Ce diagnostic est une première approche fondée sur un questionnement standardisé. Il constitue une base de travail et un point de départ, pas une vérité définitive. Seul l'échange permet d'en affiner la lecture.</div></td></tr>
  ${section('Votre élan par axe', C.blue, `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${domaines}</table>
    <div style="font-family:${SANS};font-size:12px;color:${C.text2};margin-top:10px;border-left:3px solid ${C.line};padding-left:10px">${esc(r.ecart)}</div>`)}
  ${section('Ce qui anime et freine votre élan', C.yellow, modes)}
  ${section('Lecture croisée', C.redBar, lecture)}
  ${ai}
  ${section('La suite', C.greenBar, `<div style="font-family:${SERIF};font-size:15px;line-height:1.55;color:${C.navy}">Ce premier état des lieux mérite d'être approfondi. Je vous propose un échange de 30 minutes pour relire ce rapport ensemble : répondez simplement à ce message.</div>`)}
  <tr><td style="padding:22px 2px 6px;font-family:${SANS};font-size:15px;font-weight:600;color:${C.navy}">Yann Fréhel</td></tr>
  <tr><td style="font-family:${SANS};font-size:12px;color:${C.text3}">Décider seul. Décider juste. · <a href="https://www.yannfrehel.com" style="color:${C.blue};text-decoration:none">yannfrehel.com</a></td></tr>
  <tr><td style="padding-top:14px;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.text3}">Ce rapport n'est conservé nulle part : vos réponses ont servi à le produire puis ont été effacées. Gardez ce message.</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    copie ? `Copie pour Yann Fréhel · client : ${copie.label} · code ${copie.code}\n` : '',
    'Diagnostic EPURE · Élan du dirigeant',
    `Score : ${r.global} · ${r.qualification}`,
    r.phrase, '',
    'Votre élan par axe',
    ...r.domaines.map((d) => `- ${d.nom} : ${d.pct} % (${d.niveau})`),
    r.ecart, '',
    'Ce qui anime et freine votre élan',
    ...r.modes.map((m) => `- ${m.titre} : ${effetLabel(m.dominant.effet)}. ${m.dominant.texte}`), '',
    'Lecture croisée',
    ...r.lecture.map((l) => `- ${l.type} : ${l.texte}`), '',
    opt.aiText ? `Analyse rédigée\n${opt.aiText}\n` : '',
    "Ce premier état des lieux mérite d'être approfondi. Répondez à ce message pour convenir d'un échange de 30 minutes.",
    '', 'Yann Fréhel · Décider seul. Décider juste. · yannfrehel.com',
  ].filter((l) => l !== null).join('\n');

  return { subject, html, text };
}

// ── Demande à l'IA : des chiffres seulement, jamais d'identité ────
const MP_LIBELLES: Record<string, [string, string]> = {
  "Aller-Vers / S'éloigner-de": ['attiré par ce qu’il veut construire', 'activé par ce qu’il veut éviter'],
  'Associé / Dissocié': ['pleinement dans l’expérience', 'en recul analytique'],
  'Interne / Externe': ['se fie à son propre jugement', 'se fie aux signaux extérieurs'],
  'Options / Procédures': ['garde les options ouvertes', 'avance par étapes structurées'],
  'Global / Détail': ['lit la vue d’ensemble', 'lit le détail concret'],
  'Proactif / Réactif': ['anticipe et initie', 'attend que la situation se précise'],
  'Matching / Mismatching': ['repère d’abord ce qui fonctionne', 'repère d’abord les écarts'],
};

export function buildPrompt(r: Rapport): { system: string; user: string } {
  const system = [
    'Tu es Yann Fréhel, coach de dirigeants de TPE et PME, ancien dirigeant d’une entreprise du bâtiment pendant trente ans.',
    'Tu rédiges le paragraphe d’analyse d’un diagnostic EPURE adressé à un dirigeant, en le vouvoyant.',
    'Règles : 160 à 220 mots, trois paragraphes courts, sans titre ni liste, langage de terrain et de pilotage.',
    'Interdits : les mots santé, bien-être, salutogène, style ; tout vocabulaire de PNL ou de psychologie ; les tirets cadratins ; les formules d’encouragement creuses ; toute affirmation de diagnostic médical.',
    'Ne cite pas les pourcentages un par un : interprète-les. Termine par une question ouverte qui donne envie d’en parler.',
  ].join(' ');
  const modes = Object.entries(r.mp).map(([k, v]) => {
    const lib = MP_LIBELLES[k];
    if (!lib) return null;
    const [a, b] = lib;
    return `- ${v.l >= v.r ? a : b} (${Math.max(v.l, v.r)} % de ses réponses dans ce sens)`;
  }).filter(Boolean).join('\n');
  const user = [
    `Score EPURE global : ${r.global}/100 (${r.qualification}).`,
    `Axes : ${r.domaines.map((d) => `${d.nom} ${d.pct}/100`).join(', ')}.`,
    `Façons de fonctionner dominantes :\n${modes}`,
    `Signaux (1 = très bas, 5 = très haut) : sens de la fonction ${r.signaux.sens ?? 'non renseigné'}, état au quotidien ${r.signaux.etat ?? 'non renseigné'}, confiance dans le sens à cinq ans ${r.signaux.temps ?? 'non renseigné'}, espace pour exprimer ce qu’il porte ${r.signaux.emo ?? 'non renseigné'}.`,
  ].join('\n');
  return { system, user };
}

/** Nettoyage de la réponse de l'IA : pas de tiret cadratin, pas de mise en forme Markdown. */
export function cleanAiText(t: string): string {
  return String(t ?? '')
    .replace(/[—–]/g, ',')
    .replace(/\*\*|__|^#+\s*/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 2500);
}
