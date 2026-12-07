// Point d'assemblage : choisit les services (Supabase ou démonstration) et démarre le portail.
// C'est le seul endroit qui connaît les implémentations concrètes.
import { CONFIG, isDemo } from './config.js';
import { HubController } from './ui/hub-controller.js';

async function buildServices() {
  if (isDemo(CONFIG)) {
    const { createDemoServices } = await import('./data/memory-repositories.js');
    return createDemoServices();
  }
  const { createSupabase } = await import('./data/supabase-client.js');
  const { SupabaseAuthService, SupabaseAppsRepository, SupabaseAccessRepository } = await import('./data/supabase-repositories.js');
  const client = await createSupabase(CONFIG);
  return {
    auth: new SupabaseAuthService(client, { codeDomain: CONFIG.CODE_EMAIL_DOMAIN }),
    apps: new SupabaseAppsRepository(client),
    access: new SupabaseAccessRepository(client),
  };
}

try {
  const services = await buildServices();
  await new HubController({ services, config: CONFIG, demo: isDemo(CONFIG) }).start();
} catch (error) {
  document.getElementById('login-error').textContent = 'Le portail n’a pas pu démarrer. Vérifie la connexion puis recharge la page.';
  console.error(error);
}
