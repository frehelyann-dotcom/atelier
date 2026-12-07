// Atelier · EPURE : envoi du rapport par mail, sans rien conserver.
// 1. Vérifie que l'appelant est connecté et a accès à EPURE.
// 2. Contrôle le rapport calculé dans le navigateur.
// 3. Demande à Mistral un paragraphe d'analyse (facultatif : chiffres seulement, aucune identité).
// 4. Envoie le rapport au client, à l'adresse liée à son code, et une copie à Yann Fréhel.
// Rien n'est écrit en base, rien n'est journalisé hormis un code d'erreur sans contenu.
// Réglages : RESEND_API_KEY, MAIL_EXPEDITEUR, RAPPORT_COPIE, MISTRAL_API_KEY (facultatif), MISTRAL_MODEL (facultatif).
import { preflight, json, caller, serviceClient } from '../_shared/http.ts';
import { sendMail } from '../_shared/mail.ts';
import { validateRapport, renderEmail, buildPrompt, cleanAiText, type Rapport } from './rapport.ts';

async function analyse(r: Rapport): Promise<string | null> {
  const key = Deno.env.get('MISTRAL_API_KEY');
  if (!key) return null;
  const { system, user } = buildPrompt(r);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('MISTRAL_MODEL') ?? 'mistral-small-latest',
        temperature: 0.5,
        max_tokens: 600,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = cleanAiText(data?.choices?.[0]?.message?.content ?? '');
    return text.length > 40 ? text : null;
  } catch {
    return null; // le rapport part sans le paragraphe
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  const me = await caller(req);
  if (!me) return json(req, { error: 'Session expirée. Reconnectez-vous à l’Atelier.' }, 401);
  const { data: allowed } = await me.client.rpc('hub_has_app_access', { p_slug: 'epure' });
  if (allowed !== true) return json(req, { error: 'Ce compte n’a pas accès à EPURE.' }, 403);

  let body: unknown;
  try { body = await req.json(); } catch { return json(req, { error: 'Requête illisible.' }, 400); }
  const check = validateRapport((body as any)?.rapport);
  if (!check.ok) return json(req, { error: `Rapport incomplet (${check.error}).` }, 400);
  const rapport = check.value;

  try {
    const svc = serviceClient();
    const [{ data: contact }, { data: profile }] = await Promise.all([
      svc.from('hub_contacts').select('email').eq('user_id', me.user.id).maybeSingle(),
      svc.from('hub_profiles').select('full_name, login_code, email').eq('id', me.user.id).maybeSingle(),
    ]);
    // Un client reçoit à l'adresse liée à son code ; l'administrateur qui teste reçoit à sa propre adresse
    const destinataire = contact?.email ?? (profile?.login_code ? null : profile?.email) ?? null;
    const copieA = Deno.env.get('RAPPORT_COPIE') ?? null;

    const texteIA = await analyse(rapport);
    let envoye = false;
    if (destinataire) {
      const m = renderEmail(rapport, { aiText: texteIA });
      envoye = await sendMail({ to: destinataire, ...m, replyTo: copieA ?? undefined });
    }
    let copie = false;
    if (copieA && copieA !== destinataire) {
      const m = renderEmail(rapport, { aiText: texteIA, copie: { label: profile?.full_name ?? 'sans nom', code: profile?.login_code ?? 'administrateur' } });
      copie = await sendMail({ to: copieA, ...m });
    }
    return json(req, { envoye, copie, sansAdresse: !destinataire, texte: texteIA });
  } catch (e) {
    console.error('epure-rapport', e instanceof Error ? e.message.slice(0, 120) : 'erreur');
    return json(req, { error: 'L’envoi a échoué. Réessayez dans un instant.' }, 500);
  }
});
