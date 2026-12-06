-- ════════════════════════════════════════════════════════════════════
-- Atelier · socle du portail (profils, applis, droits d'accès)
-- À exécuter une fois dans Supabase : SQL Editor > New query > coller > Run.
-- Script rejouable : il ne casse rien s'il est relancé.
--
-- Règle de nommage : toutes les tables du portail commencent par hub_.
-- Chaque appli aura ses propres tables préfixées (epure_, topo_, enneagramme_).
-- L'isolement entre applis repose sur la sécurité par lignes (RLS), pas sur le nom.
-- ════════════════════════════════════════════════════════════════════

-- 1. Profils : une ligne par compte, créée automatiquement à l'invitation
create table if not exists public.hub_profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text,
  is_admin    boolean not null default false,
  created_at  timestamptz not null default now()
);

-- 2. Registre des applis
create table if not exists public.hub_apps (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 40),
  name         text not null check (length(name) between 1 and 60),
  tagline      text check (length(tagline) <= 90),
  description  text check (length(description) <= 600),
  kind         text not null default 'internal' check (kind in ('internal', 'external')),
  url          text not null,
  shape        text not null default 'square' check (shape in ('square', 'triangle', 'circle', 'diamond', 'ring')),
  status       text not null default 'draft' check (status in ('draft', 'beta', 'live', 'archived')),
  sort_order   integer not null default 100,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 3. Droits : qui peut ouvrir quelle appli
create table if not exists public.hub_app_access (
  user_id     uuid not null references public.hub_profiles (id) on delete cascade,
  app_id      uuid not null references public.hub_apps (id) on delete cascade,
  role        text not null default 'user' check (role in ('user', 'manager')),
  granted_at  timestamptz not null default now(),
  primary key (user_id, app_id)
);
create index if not exists hub_app_access_app_idx on public.hub_app_access (app_id);

-- ── Fonctions d'autorisation ───────────────────────────────────────
-- security definer : elles lisent les tables sans repasser par la RLS,
-- ce qui évite les boucles entre politiques.

create or replace function public.hub_is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.is_admin from public.hub_profiles p where p.id = auth.uid()), false);
$$;

-- Utilisée par chaque appli : par le kit côté navigateur ET dans les politiques RLS de ses tables
create or replace function public.hub_has_app_access(p_slug text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and (
    public.hub_is_admin()
    or exists (
      select 1
      from public.hub_app_access x
      join public.hub_apps a on a.id = x.app_id
      where x.user_id = auth.uid()
        and a.slug = p_slug
        and a.status in ('live', 'beta')
    )
  );
$$;

-- Rôle dans une appli ('manager' ou 'user'), null si pas d'accès
create or replace function public.hub_app_role(p_slug text)
returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when auth.uid() is null then null
    when public.hub_is_admin() then 'manager'
    else (
      select x.role
      from public.hub_app_access x
      join public.hub_apps a on a.id = x.app_id
      where x.user_id = auth.uid() and a.slug = p_slug and a.status in ('live', 'beta')
    )
  end;
$$;

-- ── Automatismes ──────────────────────────────────────────────────

-- Création du profil dès qu'un compte est invité ou créé
create or replace function public.hub_handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.hub_profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists hub_on_auth_user_created on auth.users;
create trigger hub_on_auth_user_created
  after insert on auth.users
  for each row execute function public.hub_handle_new_user();

-- Date de mise à jour tenue par la base
create or replace function public.hub_touch_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists hub_apps_touch on public.hub_apps;
create trigger hub_apps_touch
  before update on public.hub_apps
  for each row execute function public.hub_touch_updated_at();

-- ── Sécurité par lignes ───────────────────────────────────────────
alter table public.hub_profiles   enable row level security;
alter table public.hub_apps       enable row level security;
alter table public.hub_app_access enable row level security;

-- Profils : chacun voit le sien, l'administrateur voit tout. Seul l'administrateur modifie.
drop policy if exists "profils lecture" on public.hub_profiles;
create policy "profils lecture" on public.hub_profiles
  for select to authenticated
  using (id = auth.uid() or public.hub_is_admin());

drop policy if exists "profils modification admin" on public.hub_profiles;
create policy "profils modification admin" on public.hub_profiles
  for update to authenticated
  using (public.hub_is_admin()) with check (public.hub_is_admin());

-- Applis : un utilisateur ne voit que celles qui lui sont ouvertes et en service
drop policy if exists "applis lecture" on public.hub_apps;
create policy "applis lecture" on public.hub_apps
  for select to authenticated
  using (
    public.hub_is_admin()
    or (
      status in ('live', 'beta')
      and exists (
        select 1 from public.hub_app_access x
        where x.app_id = hub_apps.id and x.user_id = auth.uid()
      )
    )
  );

drop policy if exists "applis ecriture admin" on public.hub_apps;
create policy "applis ecriture admin" on public.hub_apps
  for all to authenticated
  using (public.hub_is_admin()) with check (public.hub_is_admin());

-- Droits : chacun voit les siens, l'administrateur gère tout
drop policy if exists "acces lecture" on public.hub_app_access;
create policy "acces lecture" on public.hub_app_access
  for select to authenticated
  using (user_id = auth.uid() or public.hub_is_admin());

drop policy if exists "acces ecriture admin" on public.hub_app_access;
create policy "acces ecriture admin" on public.hub_app_access
  for all to authenticated
  using (public.hub_is_admin()) with check (public.hub_is_admin());

-- ── Droits SQL ────────────────────────────────────────────────────
-- Les visiteurs non connectés n'ont accès à rien.
revoke all on public.hub_profiles, public.hub_apps, public.hub_app_access from anon;
grant select, update                 on public.hub_profiles   to authenticated;
grant select, insert, update, delete on public.hub_apps       to authenticated;
grant select, insert, update, delete on public.hub_app_access to authenticated;

revoke execute on function public.hub_is_admin()             from public, anon;
revoke execute on function public.hub_has_app_access(text)   from public, anon;
revoke execute on function public.hub_app_role(text)         from public, anon;
revoke execute on function public.hub_handle_new_user()      from public, anon, authenticated;
grant  execute on function public.hub_is_admin()             to authenticated;
grant  execute on function public.hub_has_app_access(text)   to authenticated;
grant  execute on function public.hub_app_role(text)         to authenticated;
