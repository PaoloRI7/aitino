-- Canonical v2 schema. The old database/ scripts are historical, not migrations.
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  pages jsonb not null default '[]'::jsonb,
  notes text not null default '' check (length(notes) <= 12000),
  is_public boolean not null default false
);
create index if not exists study_sessions_owner_created
  on public.study_sessions (user_id, created_at desc);

alter table public.study_sessions enable row level security;
grant usage on schema public to anon, authenticated;
grant select on public.study_sessions to anon;
grant select, insert, update, delete on public.study_sessions to authenticated;

create policy "Read own or explicitly shared material"
  on public.study_sessions for select to anon, authenticated
  using ((select auth.uid()) = user_id or is_public = true);
create policy "Create own material"
  on public.study_sessions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Edit own material"
  on public.study_sessions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Delete own material"
  on public.study_sessions for delete to authenticated
  using ((select auth.uid()) = user_id);

create function public.touch_study_session() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger study_session_updated before update on public.study_sessions
  for each row execute function public.touch_study_session();

-- === Gamification: stelle per profilo utente ===============================
-- Le stelle restano legate al singolo utente (nessuna classifica globale).
create table if not exists public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  stars integer not null default 0 check (stars >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.user_profiles enable row level security;
grant select, insert, update on public.user_profiles to authenticated;

create policy "Read own profile"
  on public.user_profiles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Create own profile"
  on public.user_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Update own profile"
  on public.user_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.touch_user_profile() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger user_profile_updated before update on public.user_profiles
  for each row execute function public.touch_user_profile();

-- Crea il profilo automaticamente quando viene registrato un nuovo utente.
create function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_profiles (user_id) values (new.id)
    on conflict (user_id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
-- Le managed Supabase concedono EXECUTE ad anon/authenticated via default privileges:
-- revocare da PUBLIC non basta. handle_new_user e' solo per trigger, nessun RPC.
revoke execute on function public.handle_new_user() from anon, authenticated, public;

-- Incrementa SOLO le stelle del chiamante: p_user_id deve coincidere con auth.uid().
-- Nessun modo per modificare le stelle di un altro utente.
create function public.increment_user_stars(
  p_user_id uuid,
  increment_amount integer default 1
) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if p_user_id is distinct from auth.uid() then
    raise exception 'Operazione non consentita';
  end if;
  if increment_amount = 0 then
    return;
  end if;
  insert into public.user_profiles (user_id, stars)
    values (auth.uid(), greatest(increment_amount, 0))
  on conflict (user_id) do update
    set stars = greatest(public.user_profiles.stars + increment_amount, 0);
end;
$$;
revoke all on function public.increment_user_stars(uuid, integer) from public, anon;
grant execute on function public.increment_user_stars(uuid, integer) to authenticated;

-- === Storage: immagini pagine e audio dei riassunti ========================
insert into storage.buckets (id, name, public)
  values ('pages', 'pages', true), ('audio', 'audio', true)
  on conflict (id) do nothing;

create policy "Public read page images"
  on storage.objects for select to public
  using (bucket_id = 'pages');
create policy "Manage own page images"
  on storage.objects for all to authenticated
  using (bucket_id = 'pages' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'pages' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Public read summary audio"
  on storage.objects for select to public
  using (bucket_id = 'audio');
create policy "Manage own summary audio"
  on storage.objects for all to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
