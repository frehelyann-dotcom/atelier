-- ════════════════════════════════════════════════════════════════════
-- Atelier · accès des clients par code utilisateur et code secret
--
-- Un client n'a pas d'adresse de connexion : il reçoit un code utilisateur
-- (ex. K7QM4P) et un code secret. Techniquement, son compte Supabase porte
-- une adresse technique <code>@acces.yannfrehel.com qui ne reçoit jamais de mail.
-- Sa vraie adresse est rangée à part, dans hub_contacts, lisible par
-- l'administrateur seul et par les fonctions serveur qui envoient les rapports.
-- Script rejouable.
-- ════════════════════════════════════════════════════════════════════

-- 1. Code utilisateur sur le profil (null pour l'administrateur, qui garde son e-mail)
alter table public.hub_profiles
  add column if not exists login_code text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'hub_profiles_login_code_format') then
    alter table public.hub_profiles
      add constraint hub_profiles_login_code_format check (login_code is null or login_code ~ '^[A-Z0-9]{6}$');
  end if;
end $$;

create unique index if not exists hub_profiles_login_code_key on public.hub_profiles (login_code) where login_code is not null;

-- 2. Adresse réelle du client : la seule donnée qui relie un code à une personne
create table if not exists public.hub_contacts (
  user_id     uuid primary key references public.hub_profiles (id) on delete cascade,
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  updated_at  timestamptz not null default now()
);

alter table public.hub_contacts enable row level security;

-- L'administrateur seul lit et modifie. Le client ne voit même pas sa propre adresse :
-- il n'en a pas besoin, l'envoi se fait côté serveur.
drop policy if exists "contacts admin" on public.hub_contacts;
create policy "contacts admin" on public.hub_contacts
  for all to authenticated
  using (public.hub_is_admin()) with check (public.hub_is_admin());

revoke all on public.hub_contacts from anon;
grant select, insert, update, delete on public.hub_contacts to authenticated;

drop trigger if exists hub_contacts_touch on public.hub_contacts;
create trigger hub_contacts_touch
  before update on public.hub_contacts
  for each row execute function public.hub_touch_updated_at();
