-- =====================================================================
-- Lapid v3 : amis, demandes de MP, chiffrement de bout en bout,
-- outils admin, quêtes & boutique. Idempotent.
-- À exécuter APRÈS supabase/migration.sql.
-- (Déjà appliqué sur le projet de production le 30/11/2026.)
--
-- Administrateurs : à la fin du fichier, ajoute les comptes voulus
-- (section « Administrateurs initiaux »).
-- =====================================================================

-- ---------- Admins ----------
create table if not exists public.lapid_admins(
  user_id  uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now());
alter table public.lapid_admins enable row level security;
drop policy if exists lapid_admins_select on public.lapid_admins;
create policy lapid_admins_select on public.lapid_admins for select to authenticated using (true);

create or replace function public.lapid_is_admin(p_user uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lapid_admins where user_id = coalesce(p_user, auth.uid()));
$$;

create or replace function public.lapid_admin_guard() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.lapid_is_admin() then
    raise exception 'Accès réservé aux administrateurs' using errcode = '42501';
  end if;
end $$;

-- ---------- Bannissements ----------
create table if not exists public.lapid_bans(
  user_id   uuid primary key references auth.users(id) on delete cascade,
  reason    text,
  banned_by uuid references auth.users(id) on delete set null,
  banned_at timestamptz not null default now());
alter table public.lapid_bans enable row level security;
drop policy if exists lapid_bans_select on public.lapid_bans;
create policy lapid_bans_select on public.lapid_bans for select to authenticated
  using (user_id = (select auth.uid()) or public.lapid_is_admin());

create or replace function public.lapid_is_banned(p_user uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lapid_bans where user_id = coalesce(p_user, auth.uid()));
$$;

-- ---------- Blocages ----------
create table if not exists public.lapid_blocks(
  blocker    uuid not null references auth.users(id) on delete cascade,
  blocked    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked));
create index if not exists lapid_blocks_blocked on public.lapid_blocks(blocked);
alter table public.lapid_blocks enable row level security;
drop policy if exists lapid_blocks_select on public.lapid_blocks;
drop policy if exists lapid_blocks_insert on public.lapid_blocks;
drop policy if exists lapid_blocks_delete on public.lapid_blocks;
create policy lapid_blocks_select on public.lapid_blocks for select to authenticated using (blocker = (select auth.uid()));
create policy lapid_blocks_insert on public.lapid_blocks for insert to authenticated with check (blocker = (select auth.uid()));
create policy lapid_blocks_delete on public.lapid_blocks for delete to authenticated using (blocker = (select auth.uid()));

create or replace function public.lapid_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lapid_blocks
                  where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;

-- ---------- Amis ----------
create table if not exists public.lapid_friendships(
  id          uuid primary key default gen_random_uuid(),
  requester   uuid not null references auth.users(id) on delete cascade,
  addressee   uuid not null references auth.users(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending','accepted')),
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester <> addressee));
create unique index if not exists lapid_friendships_pair on public.lapid_friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists lapid_friendships_addressee on public.lapid_friendships(addressee);
create index if not exists lapid_friendships_requester on public.lapid_friendships(requester);
alter table public.lapid_friendships enable row level security;
drop policy if exists lapid_friends_select on public.lapid_friendships;
drop policy if exists lapid_friends_delete on public.lapid_friendships;
create policy lapid_friends_select on public.lapid_friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
create policy lapid_friends_delete on public.lapid_friendships for delete to authenticated
  using ((select auth.uid()) in (requester, addressee));

create or replace function public.lapid_are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lapid_friendships
                  where status = 'accepted'
                    and least(requester, addressee) = least(a, b)
                    and greatest(requester, addressee) = greatest(a, b));
$$;

-- ---------- Demandes de MP ----------
alter table public.dm_conversations add column if not exists pending_for uuid references auth.users(id) on delete set null;

create or replace function public.lapid_dm_blocked(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dm_conversations d
                  where d.id = p_conv and public.lapid_blocked_between(d.user_a, d.user_b));
$$;

create or replace function public.lapid_friend_request(p_username text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_other uuid;
  v_row   public.lapid_friendships;
begin
  if v_uid is null then raise exception 'Non authentifié'; end if;
  if public.lapid_is_banned(v_uid) then raise exception 'Compte suspendu'; end if;
  select id into v_other from public.profiles where lower(username) = lower(btrim(coalesce(p_username, ''))) limit 1;
  if v_other is null then raise exception 'Aucun utilisateur ne porte ce nom. Vérifie l''orthographe.'; end if;
  if v_other = v_uid then raise exception 'Tu ne peux pas t''ajouter toi-même'; end if;
  if public.lapid_blocked_between(v_uid, v_other) then raise exception 'Impossible d''envoyer une demande à cet utilisateur'; end if;

  select * into v_row from public.lapid_friendships
   where least(requester, addressee) = least(v_uid, v_other)
     and greatest(requester, addressee) = greatest(v_uid, v_other);
  if found then
    if v_row.status = 'accepted' then raise exception 'Vous êtes déjà amis'; end if;
    if v_row.requester = v_uid then raise exception 'Demande déjà envoyée'; end if;
    update public.lapid_friendships set status = 'accepted', accepted_at = now() where id = v_row.id returning * into v_row;
    update public.dm_conversations set pending_for = null
     where pending_for is not null
       and least(user_a, user_b) = least(v_uid, v_other) and greatest(user_a, user_b) = greatest(v_uid, v_other);
    return to_jsonb(v_row);
  end if;

  insert into public.lapid_friendships(requester, addressee) values (v_uid, v_other) returning * into v_row;
  return to_jsonb(v_row);
end $$;

create or replace function public.lapid_friend_accept(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_row public.lapid_friendships;
begin
  update public.lapid_friendships set status = 'accepted', accepted_at = now()
   where id = p_id and addressee = v_uid and status = 'pending'
  returning * into v_row;
  if not found then raise exception 'Demande introuvable'; end if;
  update public.dm_conversations set pending_for = null
   where pending_for is not null
     and least(user_a, user_b) = least(v_row.requester, v_row.addressee)
     and greatest(user_a, user_b) = greatest(v_row.requester, v_row.addressee);
  return to_jsonb(v_row);
end $$;

create or replace function public.lapid_block_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or p_user is null or p_user = v_uid then raise exception 'Utilisateur invalide'; end if;
  insert into public.lapid_blocks(blocker, blocked) values (v_uid, p_user) on conflict do nothing;
  delete from public.lapid_friendships
   where (requester = v_uid and addressee = p_user) or (requester = p_user and addressee = v_uid);
end $$;

create or replace function public.lapid_dm_accept(p_conv uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.dm_conversations set pending_for = null where id = p_conv and pending_for = auth.uid();
end $$;

create or replace function public.get_or_create_lapid_dm(p_other uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_conv public.dm_conversations;
begin
  if v_uid is null then raise exception 'Non authentifié'; end if;
  if p_other is null or p_other = v_uid then raise exception 'Destinataire invalide'; end if;
  if public.lapid_is_banned(v_uid) then raise exception 'Compte suspendu'; end if;
  if public.lapid_blocked_between(v_uid, p_other) then raise exception 'Impossible d''écrire à cet utilisateur'; end if;

  select * into v_conv from public.dm_conversations d
   where (d.user_a = v_uid and d.user_b = p_other) or (d.user_a = p_other and d.user_b = v_uid)
   order by d.updated_at desc nulls last limit 1;

  if not found then
    insert into public.dm_conversations (user_a, user_b, updated_at, pending_for)
    values (least(v_uid, p_other), greatest(v_uid, p_other), now(),
            case when public.lapid_are_friends(v_uid, p_other) then null else p_other end)
    returning * into v_conv;
  end if;
  return to_jsonb(v_conv);
end $$;

-- ---------- Chiffrement de bout en bout ----------
alter table public.profiles add column if not exists public_key jsonb;

create table if not exists public.lapid_key_backups(
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  wrapped    text not null,
  salt       text not null,
  iterations int  not null default 310000,
  updated_at timestamptz not null default now());
alter table public.lapid_key_backups enable row level security;
drop policy if exists lapid_key_backups_own on public.lapid_key_backups;
create policy lapid_key_backups_own on public.lapid_key_backups for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.lapid_is_member_of(p_server uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.server_members where server_id = p_server and user_id = p_user)
      or exists (select 1 from public.servers where id = p_server and owner_id = p_user);
$$;

create table if not exists public.lapid_group_keys(
  scope      uuid primary key references public.servers(id) on delete cascade,
  key_id     text not null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now());
alter table public.lapid_group_keys enable row level security;
drop policy if exists lapid_group_keys_select on public.lapid_group_keys;
drop policy if exists lapid_group_keys_insert on public.lapid_group_keys;
drop policy if exists lapid_group_keys_delete on public.lapid_group_keys;
create policy lapid_group_keys_select on public.lapid_group_keys for select to authenticated using (public.lapid_v2_is_member(scope));
create policy lapid_group_keys_insert on public.lapid_group_keys for insert to authenticated
  with check (created_by = (select auth.uid()) and public.lapid_v2_is_member(scope) and not public.lapid_is_banned());
create policy lapid_group_keys_delete on public.lapid_group_keys for delete to authenticated using (public.lapid_v2_owns_server(scope));

create table if not exists public.lapid_key_shares(
  scope      uuid not null references public.servers(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  key_id     text not null,
  wrapped    text not null,
  from_user  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (scope, user_id));
create index if not exists lapid_key_shares_user on public.lapid_key_shares(user_id);
alter table public.lapid_key_shares enable row level security;
drop policy if exists lapid_key_shares_select on public.lapid_key_shares;
drop policy if exists lapid_key_shares_insert on public.lapid_key_shares;
drop policy if exists lapid_key_shares_delete on public.lapid_key_shares;
create policy lapid_key_shares_select on public.lapid_key_shares for select to authenticated using (public.lapid_v2_is_member(scope));
create policy lapid_key_shares_insert on public.lapid_key_shares for insert to authenticated
  with check (from_user = (select auth.uid()) and public.lapid_v2_is_member(scope) and public.lapid_is_member_of(scope, user_id));
create policy lapid_key_shares_delete on public.lapid_key_shares for delete to authenticated
  using (user_id = (select auth.uid()) or public.lapid_v2_owns_server(scope));

create or replace function public.lapid_drop_share_on_leave() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.lapid_key_shares where scope = old.server_id and user_id = old.user_id;
  return old;
end $$;
drop trigger if exists lapid_drop_share_on_leave on public.server_members;
create trigger lapid_drop_share_on_leave after delete on public.server_members
  for each row execute function public.lapid_drop_share_on_leave();

-- Refus côté serveur de tout message non chiffré
create or replace function public.lapid_enforce_e2e() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE'
     and new.content is not distinct from old.content
     and new.image_url is not distinct from old.image_url
     and new.gif_url is not distinct from old.gif_url then
    return new;
  end if;
  if new.content is null or new.content not like 'e2e1:%' then
    raise exception 'Lapid : message refusé, le contenu doit être chiffré de bout en bout' using errcode = '22023';
  end if;
  if new.image_url is not null or new.gif_url is not null then
    raise exception 'Lapid : les images doivent être envoyées dans le contenu chiffré' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists zz_lapid_enforce_e2e on public.messages;
create trigger zz_lapid_enforce_e2e before insert or update on public.messages
  for each row execute function public.lapid_enforce_e2e();

-- ---------- Garde-fous RLS (bannis, blocages, modération) ----------
drop policy if exists lapid_v3_ban_guard_ins on public.messages;
create policy lapid_v3_ban_guard_ins on public.messages as restrictive for insert to authenticated with check (not public.lapid_is_banned());
drop policy if exists lapid_v3_ban_guard_upd on public.messages;
create policy lapid_v3_ban_guard_upd on public.messages as restrictive for update to authenticated using (not public.lapid_is_banned());
drop policy if exists lapid_v3_block_guard on public.messages;
create policy lapid_v3_block_guard on public.messages as restrictive for insert to authenticated
  with check (conversation_id is null or not public.lapid_dm_blocked(conversation_id));
drop policy if exists lapid_v3_messages_admin_delete on public.messages;
create policy lapid_v3_messages_admin_delete on public.messages for delete to authenticated using (public.lapid_is_admin());
drop policy if exists lapid_v3_ban_guard on public.servers;
create policy lapid_v3_ban_guard on public.servers as restrictive for all to authenticated using (true) with check (not public.lapid_is_banned());
drop policy if exists lapid_v3_ban_guard on public.profiles;
create policy lapid_v3_ban_guard on public.profiles as restrictive for update to authenticated using (not public.lapid_is_banned());

-- ---------- Annonces officielles ----------
create table if not exists public.lapid_announcements(
  id         uuid primary key default gen_random_uuid(),
  author     uuid default auth.uid() references auth.users(id) on delete set null,
  content    text not null check (char_length(content) between 1 and 4000),
  created_at timestamptz not null default now());
alter table public.lapid_announcements enable row level security;
drop policy if exists lapid_ann_select on public.lapid_announcements;
drop policy if exists lapid_ann_insert on public.lapid_announcements;
drop policy if exists lapid_ann_delete on public.lapid_announcements;
create policy lapid_ann_select on public.lapid_announcements for select to authenticated using (true);
create policy lapid_ann_insert on public.lapid_announcements for insert to authenticated
  with check (public.lapid_is_admin() and author = (select auth.uid()));
create policy lapid_ann_delete on public.lapid_announcements for delete to authenticated using (public.lapid_is_admin());

-- ---------- Quêtes & boutique ----------
create table if not exists public.lapid_wallets(
  user_id    uuid primary key references auth.users(id) on delete cascade,
  orbs       int    not null default 0 check (orbs >= 0),
  owned      text[] not null default '{}',
  equipped   jsonb  not null default '{}'::jsonb,
  claimed    text[] not null default '{}',
  updated_at timestamptz not null default now());
alter table public.lapid_wallets enable row level security;
drop policy if exists lapid_wallets_select on public.lapid_wallets;
create policy lapid_wallets_select on public.lapid_wallets for select to authenticated using (true);

create table if not exists public.lapid_shop_items(
  id    text primary key,
  kind  text not null check (kind in ('color','deco','banner')),
  name  text not null,
  price int  not null check (price >= 0),
  sort  int  not null default 0);
alter table public.lapid_shop_items enable row level security;
drop policy if exists lapid_shop_select on public.lapid_shop_items;
create policy lapid_shop_select on public.lapid_shop_items for select to authenticated using (true);

insert into public.lapid_shop_items(id, kind, name, price, sort) values
  ('c-flame',  'color',  'Flamme',            200, 10),
  ('c-neon',   'color',  'Cyan néon',         200, 11),
  ('c-rose',   'color',  'Rose bonbon',       200, 12),
  ('c-mint',   'color',  'Menthe',            200, 13),
  ('c-gold',   'color',  'Or brillant',       400, 14),
  ('c-rainbow','color',  'Arc-en-ciel',       800, 15),
  ('d-halo',   'deco',   'Halo doré',         300, 20),
  ('d-neon',   'deco',   'Néon violet',       300, 21),
  ('d-ice',    'deco',   'Givre',             500, 22),
  ('d-fire',   'deco',   'Brasier',           500, 23),
  ('b-sunset', 'banner', 'Coucher de soleil', 250, 30),
  ('b-ocean',  'banner', 'Océan',             250, 31),
  ('b-aurora', 'banner', 'Aurore',            400, 32),
  ('b-night',  'banner', 'Nuit étoilée',      400, 33)
on conflict (id) do update set kind = excluded.kind, name = excluded.name, price = excluded.price, sort = excluded.sort;

create or replace function public.lapid_quest_defs() returns jsonb
language sql immutable as $$
  select '[
    {"id":"first_message","name":"Premier mot","desc":"Envoie ton premier message","target":1,"reward":100},
    {"id":"avatar","name":"Nouveau visage","desc":"Ajoute une photo de profil","target":1,"reward":100},
    {"id":"custom_status","name":"Humeur du jour","desc":"Définis un statut personnalisé","target":1,"reward":50},
    {"id":"first_friend","name":"Premier ami","desc":"Ajoute un ami","target":1,"reward":150},
    {"id":"join_server","name":"Explorateur","desc":"Rejoins ou crée un serveur","target":1,"reward":100},
    {"id":"create_server","name":"Fondateur","desc":"Crée ton propre serveur","target":1,"reward":150},
    {"id":"social","name":"Bande de potes","desc":"Aie 3 amis","target":3,"reward":300},
    {"id":"chatter","name":"Bavard","desc":"Envoie 50 messages","target":50,"reward":300},
    {"id":"veteran","name":"Pilier de Lapid","desc":"Envoie 500 messages","target":500,"reward":1000}
  ]'::jsonb;
$$;

create or replace function public.lapid_quests() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v uuid := auth.uid();
  w public.lapid_wallets;
  n_msg int; n_fr int; n_srv int; n_own int; has_av boolean; has_st boolean;
begin
  if v is null then raise exception 'Non authentifié'; end if;
  select * into w from public.lapid_wallets where user_id = v;
  select count(*) into n_msg from public.messages where user_id = v;
  select count(*) into n_fr  from public.lapid_friendships where status = 'accepted' and v in (requester, addressee);
  select count(*) into n_srv from public.server_members where user_id = v;
  select count(*) into n_own from public.servers where owner_id = v;
  select coalesce(avatar_url, '') <> '', coalesce(status, '') <> '' into has_av, has_st from public.profiles where id = v;
  return jsonb_build_object(
    'orbs',     coalesce(w.orbs, 0),
    'owned',    to_jsonb(coalesce(w.owned, '{}'::text[])),
    'equipped', coalesce(w.equipped, '{}'::jsonb),
    'claimed',  to_jsonb(coalesce(w.claimed, '{}'::text[])),
    'quests',   public.lapid_quest_defs(),
    'progress', jsonb_build_object(
       'first_message', n_msg, 'chatter', n_msg, 'veteran', n_msg,
       'first_friend', n_fr, 'social', n_fr,
       'join_server', greatest(n_srv, n_own), 'create_server', n_own,
       'avatar', case when coalesce(has_av, false) then 1 else 0 end,
       'custom_status', case when coalesce(has_st, false) then 1 else 0 end));
end $$;

create or replace function public.lapid_claim_quest(p_quest text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid := auth.uid(); q jsonb; cur int;
begin
  if v is null then raise exception 'Non authentifié'; end if;
  if public.lapid_is_banned(v) then raise exception 'Compte suspendu'; end if;
  select e into q from jsonb_array_elements(public.lapid_quest_defs()) e where e->>'id' = p_quest;
  if q is null then raise exception 'Quête inconnue'; end if;
  cur := coalesce((public.lapid_quests()->'progress'->>p_quest)::int, 0);
  if cur < (q->>'target')::int then raise exception 'Quête pas encore terminée'; end if;
  insert into public.lapid_wallets(user_id) values (v) on conflict (user_id) do nothing;
  update public.lapid_wallets
     set orbs = orbs + (q->>'reward')::int, claimed = array_append(claimed, p_quest), updated_at = now()
   where user_id = v and not (p_quest = any(claimed));
  if not found then raise exception 'Récompense déjà récupérée'; end if;
  return public.lapid_quests();
end $$;

create or replace function public.lapid_shop_buy(p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid := auth.uid(); it public.lapid_shop_items;
begin
  if v is null then raise exception 'Non authentifié'; end if;
  if public.lapid_is_banned(v) then raise exception 'Compte suspendu'; end if;
  select * into it from public.lapid_shop_items where id = p_item;
  if not found then raise exception 'Article introuvable'; end if;
  insert into public.lapid_wallets(user_id) values (v) on conflict (user_id) do nothing;
  if exists (select 1 from public.lapid_wallets where user_id = v and p_item = any(owned)) then
    raise exception 'Tu possèdes déjà cet article';
  end if;
  update public.lapid_wallets
     set orbs = orbs - it.price, owned = array_append(owned, p_item), updated_at = now()
   where user_id = v and orbs >= it.price and not (p_item = any(owned));
  if not found then raise exception 'Pas assez d''orbes'; end if;
  return public.lapid_quests();
end $$;

create or replace function public.lapid_shop_equip(p_kind text, p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'Non authentifié'; end if;
  if p_kind not in ('color','deco','banner') then raise exception 'Type invalide'; end if;
  insert into public.lapid_wallets(user_id) values (v) on conflict (user_id) do nothing;
  if p_item is null or p_item = '' then
    update public.lapid_wallets set equipped = equipped - p_kind, updated_at = now() where user_id = v;
  else
    if not exists (select 1 from public.lapid_shop_items s
                     join public.lapid_wallets w on w.user_id = v and s.id = any(w.owned)
                    where s.id = p_item and s.kind = p_kind) then
      raise exception 'Article non possédé';
    end if;
    update public.lapid_wallets set equipped = equipped || jsonb_build_object(p_kind, p_item), updated_at = now() where user_id = v;
  end if;
  return public.lapid_quests();
end $$;

-- ---------- Outils admin ----------
create or replace function public.lapid_admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.lapid_admin_guard();
  return jsonb_build_object(
    'users',        (select count(*) from auth.users),
    'messages',     (select count(*) from public.messages),
    'messages_24h', (select count(*) from public.messages where created_at > now() - interval '24 hours'),
    'encrypted',    (select count(*) from public.messages where content like 'e2e1:%'),
    'plaintext',    (select count(*) from public.messages where content not like 'e2e1:%'),
    'e2e_users',    (select count(*) from public.profiles where public_key is not null),
    'servers',      (select count(*) from public.servers),
    'dms',          (select count(*) from public.dm_conversations),
    'friendships',  (select count(*) from public.lapid_friendships where status = 'accepted'),
    'bans',         (select count(*) from public.lapid_bans));
end $$;

create or replace function public.lapid_admin_users() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.lapid_admin_guard();
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at) from (
      select u.id, u.email::text as email, u.created_at, u.last_sign_in_at,
             p.username, p.avatar_url, p.status,
             p.public_key is not null as e2e,
             exists (select 1 from public.lapid_admins a where a.user_id = u.id) as is_admin,
             b.user_id is not null as banned, b.reason as ban_reason,
             (select count(*) from public.messages m where m.user_id = u.id) as msgs,
             coalesce(w.orbs, 0) as orbs
        from auth.users u
        left join public.profiles p on p.id = u.id
        left join public.lapid_bans b on b.user_id = u.id
        left join public.lapid_wallets w on w.user_id = u.id) x), '[]'::jsonb);
end $$;

create or replace function public.lapid_admin_servers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.lapid_admin_guard();
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at) from (
      select s.id, s.name, s.created_at, s.owner_id, p.username as owner_name,
             (select count(*) from public.server_members m where m.server_id = s.id) as members,
             (select count(*) from public.server_channels c where c.server_id = s.id) as channels,
             (select count(*) from public.messages m where m.server_id = s.id) as msgs
        from public.servers s
        left join public.profiles p on p.id = s.owner_id) x), '[]'::jsonb);
end $$;

create or replace function public.lapid_admin_ban(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.lapid_admin_guard();
  if public.lapid_is_admin(p_user) then raise exception 'Impossible de bannir un administrateur'; end if;
  insert into public.lapid_bans(user_id, reason, banned_by) values (p_user, nullif(btrim(coalesce(p_reason, '')), ''), auth.uid())
  on conflict (user_id) do update set reason = excluded.reason, banned_by = excluded.banned_by, banned_at = now();
end $$;

create or replace function public.lapid_admin_unban(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.lapid_admin_guard();
  delete from public.lapid_bans where user_id = p_user;
end $$;

create or replace function public.lapid_admin_delete_server(p_server uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.lapid_admin_guard();
  delete from public.servers where id = p_server;
  if not found then raise exception 'Serveur introuvable'; end if;
end $$;

create or replace function public.lapid_admin_delete_user_messages(p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.lapid_admin_guard();
  with d as (delete from public.messages where user_id = p_user returning 1) select count(*) into n from d;
  return n;
end $$;

create or replace function public.lapid_admin_purge_plaintext() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.lapid_admin_guard();
  with d as (delete from public.messages where content not like 'e2e1:%' returning 1) select count(*) into n from d;
  return n;
end $$;

create or replace function public.lapid_admin_reset_profile(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.lapid_admin_guard();
  update public.profiles set avatar_url = null, status = null where id = p_user;
end $$;

create or replace function public.lapid_admin_grant_orbs(p_user uuid, p_amount int) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.lapid_admin_guard();
  insert into public.lapid_wallets(user_id) values (p_user) on conflict (user_id) do nothing;
  update public.lapid_wallets set orbs = greatest(0, orbs + coalesce(p_amount, 0)), updated_at = now()
   where user_id = p_user returning orbs into n;
  return n;
end $$;

-- ---------- Droits d'exécution ----------
do $$
declare f text;
begin
  foreach f in array array[
    'lapid_is_admin(uuid)','lapid_admin_guard()','lapid_is_banned(uuid)','lapid_blocked_between(uuid,uuid)',
    'lapid_are_friends(uuid,uuid)','lapid_dm_blocked(uuid)','lapid_friend_request(text)','lapid_friend_accept(uuid)',
    'lapid_block_user(uuid)','lapid_dm_accept(uuid)','get_or_create_lapid_dm(uuid)','lapid_is_member_of(uuid,uuid)',
    'lapid_quest_defs()','lapid_quests()','lapid_claim_quest(text)','lapid_shop_buy(text)','lapid_shop_equip(text,text)',
    'lapid_admin_stats()','lapid_admin_users()','lapid_admin_servers()','lapid_admin_ban(uuid,text)','lapid_admin_unban(uuid)',
    'lapid_admin_delete_server(uuid)','lapid_admin_delete_user_messages(uuid)','lapid_admin_purge_plaintext()',
    'lapid_admin_reset_profile(uuid)','lapid_admin_grant_orbs(uuid,int)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------- Temps réel ----------
do $$
declare t text;
begin
  foreach t in array array['lapid_friendships','lapid_key_shares','lapid_group_keys','lapid_announcements','lapid_bans'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

create index if not exists messages_user_id_idx on public.messages(user_id);

-- ---------- Administrateurs initiaux ----------
-- Remplace les emails par ceux des comptes administrateurs, puis décommente :
-- insert into public.lapid_admins(user_id)
--   select id from auth.users where email in ('admin1@exemple.com', 'admin2@exemple.com', 'admin3@exemple.com')
-- on conflict do nothing;

notify pgrst, 'reload schema';
