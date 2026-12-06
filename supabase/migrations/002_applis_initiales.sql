-- ════════════════════════════════════════════════════════════════════
-- Atelier · applis initiales et compte administrateur
-- À exécuter après 001_hub.sql, et APRÈS avoir créé ton propre compte
-- (Authentication > Users > Add user, avec ton adresse).
-- ════════════════════════════════════════════════════════════════════

-- 1. Les trois premières applis, en brouillon : visibles par toi seul tant que tu ne les passes pas "En service"
insert into public.hub_apps (slug, name, tagline, description, kind, url, shape, status, sort_order) values
  ('epure', 'EPURE', 'Diagnostic du dirigeant',
   'Bilan sur cinq axes : énergie, clarté, posture, décision, écosystème. Profil et restitution.',
   'internal', 'apps/epure/', 'square', 'draft', 10),
  ('topo', 'TOPO', 'Audit d''entreprise',
   'Recueil terrain, questionnaire salariés anonyme et cartographie du fonctionnement de l''entreprise.',
   'internal', 'apps/topo/', 'triangle', 'draft', 20),
  ('enneagramme-pro', 'Ennéagramme Pro', 'Profils et dynamiques d''équipe',
   'Repérage des profils et lecture des dynamiques professionnelles.',
   'internal', 'apps/enneagramme-pro/', 'circle', 'draft', 30)
on conflict (slug) do nothing;

-- 2. Te donner les droits d'administration (remplace l'adresse par la tienne)
update public.hub_profiles
set is_admin = true, full_name = 'Yann Fréhel'
where email = 'ADRESSE@EXEMPLE.FR';

-- Vérification : doit afficher une ligne avec is_admin = true
select email, full_name, is_admin from public.hub_profiles;
