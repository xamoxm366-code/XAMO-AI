-- Run after schema.sql and enable both Auth hooks in the Supabase dashboard.
create table if not exists public.xamo_actors (
  id text primary key,
  email text,
  guest boolean not null,
  last_seen timestamptz not null default now(),
  deleted_at timestamptz
);
create table if not exists public.xamo_turns (
  actor_id text not null references public.xamo_actors(id),
  id uuid not null,
  chat_id uuid not null,
  prompt text not null,
  answer text,
  files text[] not null default '{}',
  mode text not null check (mode in ('chat', 'coding')),
  created_at timestamptz not null default now(),
  primary key (actor_id, id)
);
create index if not exists xamo_turns_actor_created on public.xamo_turns(actor_id, created_at desc, id);
create table if not exists public.xamo_uploads (
  id uuid primary key,
  actor_id text not null references public.xamo_actors(id),
  name text not null,
  bytes bigint not null check (bytes between 1 and 104857600),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists xamo_uploads_actor_completed on public.xamo_uploads(actor_id, completed_at desc, id);
create table if not exists public.xamo_suspended_emails (
  email text primary key check (email = lower(btrim(email))),
  created_at timestamptz not null default now()
);

alter table public.xamo_actors enable row level security;
alter table public.xamo_turns enable row level security;
alter table public.xamo_uploads enable row level security;
alter table public.xamo_suspended_emails enable row level security;
revoke all on public.xamo_actors, public.xamo_turns, public.xamo_uploads, public.xamo_suspended_emails
  from public, anon, authenticated;
grant select, insert, update, delete on public.xamo_actors, public.xamo_turns,
  public.xamo_uploads, public.xamo_suspended_emails to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('xamo-originals', 'xamo-originals', false, 104857600, array['application/octet-stream'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.xamo_register_actor(actor_id text, actor_email text, is_guest boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not is_guest and (
    not exists (select 1 from auth.users u where u.id::text = actor_id
      and lower(u.email) = lower(actor_email) and (u.banned_until is null or u.banned_until <= now()))
    or exists (select 1 from public.xamo_suspended_emails where email = lower(actor_email))
  ) then
    return false;
  end if;
  insert into public.xamo_actors as actors (id, email, guest)
  values (actor_id, actor_email, is_guest)
  on conflict (id) do update set email = excluded.email, last_seen = now()
    where actors.deleted_at is null;
  return found;
end
$$;
revoke all on function public.xamo_register_actor(text,text,boolean) from public, anon, authenticated;
grant execute on function public.xamo_register_actor(text,text,boolean) to service_role;

-- Both Auth hooks use the same durable denylist. Removing an Auth user
-- does not release a suspension. The token hook also covers refresh.
create or replace function public.xamo_before_user_created(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.xamo_suspended_emails
    where email = lower(btrim(event #>> '{user,email}'))) then
    return '{"error":{"http_code":403,"message":"This email cannot access XAMO."}}'::jsonb;
  end if;
  return '{}'::jsonb;
end
$$;
create or replace function public.xamo_custom_access_token(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users u join public.xamo_suspended_emails s
    on s.email = lower(btrim(u.email)) where u.id = (event->>'user_id')::uuid) then
    return '{"error":{"http_code":403,"message":"This email cannot access XAMO."}}'::jsonb;
  end if;
  return jsonb_build_object('claims', event->'claims');
end
$$;
revoke all on function public.xamo_before_user_created(jsonb), public.xamo_custom_access_token(jsonb)
  from public, anon, authenticated;
grant execute on function public.xamo_before_user_created(jsonb), public.xamo_custom_access_token(jsonb)
  to supabase_auth_admin;

create or replace function public.xamo_find_user_by_email(target_email text)
returns uuid language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(email) = target_email limit 1
$$;
revoke all on function public.xamo_find_user_by_email(text) from public, anon, authenticated;
grant execute on function public.xamo_find_user_by_email(text) to service_role;

-- Block browser roles even if another bucket has broadly scoped permissive policies.
drop policy if exists xamo_originals_server_only on storage.objects;
create policy xamo_originals_server_only on storage.objects as restrictive
  for all to anon, authenticated
  using (bucket_id <> 'xamo-originals')
  with check (bucket_id <> 'xamo-originals');

create index if not exists xamo_turns_chat_created on public.xamo_turns(actor_id, chat_id, created_at, id);
create or replace function public.xamo_list_conversations(target_actor text, page_offset integer, page_size integer)
returns table (chat_id uuid, title text, last_message timestamptz, turn_count bigint)
language sql stable set search_path = '' as $$
  with recent as (
    select t.chat_id, max(t.created_at) as last_message, count(*) as turn_count
    from public.xamo_turns t where t.actor_id = target_actor
    group by t.chat_id order by last_message desc, t.chat_id
    offset page_offset limit page_size
  )
  select r.chat_id, (select left(t.prompt, 100) from public.xamo_turns t
    where t.actor_id = target_actor and t.chat_id = r.chat_id
    order by t.created_at, t.id limit 1), r.last_message, r.turn_count
  from recent r order by r.last_message desc, r.chat_id
$$;
revoke all on function public.xamo_list_conversations(text,integer,integer) from public, anon, authenticated;
grant execute on function public.xamo_list_conversations(text,integer,integer) to service_role;
