// Atelier · gestion des accès clients, réservée à l'administrateur.
// Actions : create, reset_secret, update, delete.
// Le code secret n'est renvoyé qu'une fois, à la création ou au renouvellement. Il n'est stocké nulle part en clair :
// Supabase n'en garde qu'une empreinte, comme pour tout mot de passe.
import { preflight, json, caller, serviceClient } from '../_shared/http.ts';
import { generateCode, generateSecret, normalizeSecret, codeEmail, isEmail } from '../_shared/codes.ts';

const CODE_DOMAIN = Deno.env.get('CODE_EMAIL_DOMAIN') ?? 'acces.yannfrehel.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Body = { action?: string; user_id?: string; label?: string; email?: string; apps?: string[] };

function cleanLabel(v: unknown): string {
  return String(v ?? '').trim().slice(0, 60);
}

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  const me = await caller(req);
  if (!me) return json(req, { error: 'Session expirée. Reconnecte-toi.' }, 401);
  const { data: isAdmin } = await me.client.rpc('hub_is_admin');
  if (isAdmin !== true) return json(req, { error: 'Action réservée à l’administrateur.' }, 403);

  let body: Body;
  try { body = await req.json(); } catch { return json(req, { error: 'Requête illisible.' }, 400); }
  const svc = serviceClient();

  // Cible d'une modification : doit être un compte client (avec code), jamais un administrateur
  async function clientTarget(id: unknown) {
    if (typeof id !== 'string' || !UUID.test(id)) return null;
    const { data } = await svc.from('hub_profiles').select('id, login_code, is_admin').eq('id', id).maybeSingle();
    return data && data.login_code && !data.is_admin ? data : null;
  }

  try {
    switch (body.action) {
      case 'create': {
        const label = cleanLabel(body.label);
        const email = String(body.email ?? '').trim().toLowerCase();
        const apps = Array.isArray(body.apps) ? body.apps.filter((a) => typeof a === 'string' && UUID.test(a)).slice(0, 30) : [];
        if (!label) return json(req, { error: 'Le nom du client est obligatoire.' }, 400);
        if (!isEmail(email)) return json(req, { error: 'Adresse e-mail invalide.' }, 400);

        for (let attempt = 0; attempt < 5; attempt++) {
          const code = generateCode();
          const { data: taken } = await svc.from('hub_profiles').select('id').eq('login_code', code).maybeSingle();
          if (taken) continue;
          const secret = generateSecret();
          const { data: created, error } = await svc.auth.admin.createUser({
            email: codeEmail(code, CODE_DOMAIN),
            password: normalizeSecret(secret),
            email_confirm: true,
            app_metadata: { atelier_client: true },
          });
          if (error) {
            if (/already|exists|registered/i.test(error.message)) continue;
            throw error;
          }
          const id = created.user.id;
          try {
            // Le profil est créé par le déclencheur de la base ; on le complète
            const p = await svc.from('hub_profiles').update({ login_code: code, full_name: label }).eq('id', id);
            if (p.error) throw p.error;
            const c = await svc.from('hub_contacts').insert({ user_id: id, email });
            if (c.error) throw c.error;
            if (apps.length) {
              const g = await svc.from('hub_app_access').insert(apps.map((app_id) => ({ user_id: id, app_id, role: 'user' })));
              if (g.error) throw g.error;
            }
          } catch (e) {
            await svc.auth.admin.deleteUser(id); // pas de compte à moitié créé
            throw e;
          }
          return json(req, { user_id: id, code, secret });
        }
        return json(req, { error: 'Impossible de générer un code libre. Réessaie.' }, 500);
      }

      case 'reset_secret': {
        const target = await clientTarget(body.user_id);
        if (!target) return json(req, { error: 'Accès client introuvable.' }, 404);
        const secret = generateSecret();
        const { error } = await svc.auth.admin.updateUserById(target.id, { password: normalizeSecret(secret) });
        if (error) throw error;
        return json(req, { user_id: target.id, code: target.login_code, secret });
      }

      case 'update': {
        const target = await clientTarget(body.user_id);
        if (!target) return json(req, { error: 'Accès client introuvable.' }, 404);
        const label = cleanLabel(body.label);
        const email = String(body.email ?? '').trim().toLowerCase();
        if (!label) return json(req, { error: 'Le nom du client est obligatoire.' }, 400);
        if (!isEmail(email)) return json(req, { error: 'Adresse e-mail invalide.' }, 400);
        const p = await svc.from('hub_profiles').update({ full_name: label }).eq('id', target.id);
        if (p.error) throw p.error;
        const c = await svc.from('hub_contacts').upsert({ user_id: target.id, email });
        if (c.error) throw c.error;
        return json(req, { user_id: target.id });
      }

      case 'delete': {
        const target = await clientTarget(body.user_id);
        if (!target) return json(req, { error: 'Accès client introuvable.' }, 404);
        // La suppression du compte efface en cascade le profil, l'adresse et les droits
        const { error } = await svc.auth.admin.deleteUser(target.id);
        if (error) throw error;
        return json(req, { user_id: target.id });
      }

      default:
        return json(req, { error: 'Action inconnue.' }, 400);
    }
  } catch (e) {
    // Message générique : on ne renvoie ni ne journalise aucune donnée personnelle
    console.error('hub-admin', body.action, e instanceof Error ? e.message.slice(0, 200) : 'erreur');
    return json(req, { error: 'L’opération a échoué. Réessaie dans un instant.' }, 500);
  }
});
