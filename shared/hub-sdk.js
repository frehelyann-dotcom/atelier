// Kit de raccordement d'une appli au portail Atelier.
//
// Usage dans apps/<code>/index.html :
//   import { joinAtelier } from '../../shared/hub-sdk.js';
//   const atelier = await joinAtelier('topo');
//   // atelier.supabase : client déjà connecté (null en démonstration)
//   // atelier.user, atelier.role ('manager' ou 'user'), atelier.hubUrl
//
// Sans session, l'appli renvoie vers la connexion du portail puis revient d'elle-même.
// Sans droit, elle renvoie vers le portail avec un message d'accès refusé.
// Ce contrôle protège l'interface. La vraie barrière est côté base : chaque table de l'appli
// filtre par public.hub_has_app_access('<code>') dans ses règles RLS.

import { CONFIG, isDemo } from '../src/config.js';
import { createSupabase } from '../src/data/supabase-client.js';

// Ce fichier vit dans <portail>/shared/ : le portail est donc le dossier parent ('../').
// Export séparé pour être testé sans navigateur.
export const hubBaseFrom = (moduleUrl) => new URL('../', moduleUrl).href;
const hubBase = () => hubBaseFrom(import.meta.url);
const never = () => new Promise(() => {});

export async function joinAtelier(slug) {
  const hubUrl = hubBase();
  if (isDemo(CONFIG)) return { demo: true, supabase: null, user: null, role: 'manager', hubUrl, slug };

  const supabase = await createSupabase(CONFIG);
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    location.replace(`${hubUrl}?next=${encodeURIComponent(location.pathname + location.search)}`);
    return never();
  }

  const { data: role, error } = await supabase.rpc('hub_app_role', { p_slug: slug });
  if (error || !role) {
    location.replace(`${hubUrl}?refus=${encodeURIComponent(slug)}`);
    return never();
  }

  // Si la session expire ou si la personne se déconnecte ailleurs, retour au portail
  supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') location.replace(hubUrl); });

  return { demo: false, supabase, user: data.session.user, role, hubUrl, slug };
}
