-- ════════════════════════════════════════════════════════════════════
-- MODÈLE · tables d'une nouvelle appli branchée sur le portail
-- Copier ce fichier en supabase/migrations/00X_<appli>.sql,
-- remplacer "monappli" par le préfixe de l'appli (ex. topo) et le slug (ex. 'topo').
--
-- Principe : chaque ligne appartient à son auteur (owner), et n'est lisible
-- que si son auteur a toujours accès à l'appli dans le portail.
-- Retirer l'accès dans le portail coupe donc aussi l'accès aux données.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.monappli_dossiers (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reference   text not null,                -- numéro de dossier, jamais un nom de personne
  payload     jsonb not null default '{}',  -- contenu métier (chiffré côté navigateur si sensible)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.monappli_dossiers enable row level security;

-- Lecture et écriture : ses propres dossiers, tant que l'accès à l'appli est ouvert.
drop policy if exists "monappli dossiers proprietaire" on public.monappli_dossiers;
create policy "monappli dossiers proprietaire" on public.monappli_dossiers
  for all to authenticated
  using (owner = auth.uid() and public.hub_has_app_access('monappli'))
  with check (owner = auth.uid() and public.hub_has_app_access('monappli'));

-- Variante si les "manager" de l'appli doivent tout voir (à activer seulement si besoin) :
-- create policy "monappli dossiers manager" on public.monappli_dossiers
--   for select to authenticated
--   using (public.hub_app_role('monappli') = 'manager');

revoke all on public.monappli_dossiers from anon;
grant select, insert, update, delete on public.monappli_dossiers to authenticated;

drop trigger if exists monappli_dossiers_touch on public.monappli_dossiers;
create trigger monappli_dossiers_touch
  before update on public.monappli_dossiers
  for each row execute function public.hub_touch_updated_at();
