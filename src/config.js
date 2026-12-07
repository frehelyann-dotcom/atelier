// Seul fichier à modifier pour brancher le portail sur Supabase.
// Les deux valeurs se trouvent dans Supabase : Project Settings > API.
// La clé "anon public" est faite pour être publique : la sécurité repose sur les règles RLS de la base.
// Tant que SUPABASE_URL est vide, le portail tourne en mode démonstration, sans aucune donnée réelle.

export const CONFIG = Object.freeze({
  HUB_NAME: 'ATELIER',
  HUB_SUBTITLE: 'Applis Yann Fréhel',
  APP_VERSION: 'v3',
  SUPABASE_URL: 'https://qcdguwyvvpddfiyujrhy.supabase.co',   // projet Supabase "atelier" (Paris)
  SUPABASE_ANON_KEY: 'sb_publishable_JaRWqZDKsuRzwRb65ou1kA_r_Cz6hfj',
  REQUEST_TIMEOUT_MS: 15000,
  // Domaine des adresses techniques des comptes clients (jamais de mail envoyé). Identique côté serveur.
  CODE_EMAIL_DOMAIN: 'acces.yannfrehel.com',
});

export const isDemo = (config = CONFIG) => !config.SUPABASE_URL || !config.SUPABASE_ANON_KEY;
