-- =====================================================================
--  Lapid — migration de compatibilité Supabase
--  À exécuter UNE fois : Supabase › SQL Editor › New query › coller › Run
--
--  Aligne la base existante sur ce qu'attend index.html :
--    • messages.channel_id / conversation_id / image_url / edited_at
--    • server_channels.type ('text' | 'voice') / position
--    • server_assets.url
--    • RPC create_lapid_server(p_name), join_lapid_server(p_code),
--          get_or_create_lapid_dm(p_other), lapid_delete_server_channel(p_channel)
--
--  • Idempotente : peut être relancée sans créer de doublons.
--  • Aucune donnée supprimée : les anciennes colonnes (server_id, channel,
--    dm_key, recipient_id, gif_url…) sont conservées et remplies
--    automatiquement par un trigger (compatibilité ascendante).
--  • Les étapes « à risque » sont protégées : en cas de souci, un
--    NOTICE « lapid: … » s'affiche et le reste continue.
--  • Supabase peut avertir d'opérations destructives (drop policy /
--    function / trigger) : seuls des objets Lapid sont recréés.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Nouvelles colonnes
-- ---------------------------------------------------------------------

-- 1a. messages.channel_id / conversation_id, typées comme les clés ciblées
do $do$
declare
  v_ch text;
  v_dm text;
begin
  select format_type(a.atttypid, a.atttypmod) into v_ch
    from pg_attribute a
   where a.attrelid = 'public.server_channels'::regclass
     and a.attname = 'id' and not a.attisdropped;

  select format_type(a.atttypid, a.atttypmod) into v_dm
    from pg_attribute a
   where a.attrelid = 'public.dm_conversations'::regclass
     and a.attname = 'id' and not a.attisdropped;

  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'messages'
                    and column_name = 'channel_id') then
    begin
      execute format(
        'alter table public.messages add column channel_id %s references public.server_channels(id) on delete cascade',
        v_ch);
    exception when others then
      raise notice 'lapid: clé étrangère channel_id impossible (%) — colonne ajoutée sans contrainte', sqlerrm;
      execute format('alter table public.messages add column channel_id %s', v_ch);
    end;
  end if;

  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'messages'
                    and column_name = 'conversation_id') then
    begin
      execute format(
        'alter table public.messages add column conversation_id %s references public.dm_conversations(id) on delete cascade',
        v_dm);
    exception when others then
      raise notice 'lapid: clé étrangère conversation_id impossible (%) — colonne ajoutée sans contrainte', sqlerrm;
      execute format('alter table public.messages add column conversation_id %s', v_dm);
    end;
  end if;
end
$do$;

alter table public.messages add column if not exists image_url text;
alter table public.messages add column if not exists edited_at timestamptz;

-- 1b. server_channels.type / position
alter table public.server_channels add column if not exists type text not null default 'text';
alter table public.server_channels add column if not exists position integer not null default 0;

-- 1c. server_assets.url (synchronisée en permanence avec image_url)
alter table public.server_assets add column if not exists url text;
update public.server_assets set url = image_url where url is null and image_url is not null;

create or replace function public.lapid_v2_assets_sync()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if new.url is distinct from old.url and new.image_url is not distinct from old.image_url then
      new.image_url := new.url;
    elsif new.image_url is distinct from old.image_url and new.url is not distinct from old.url then
      new.url := new.image_url;
    end if;
  end if;
  new.url := coalesce(new.url, new.image_url);
  new.image_url := coalesce(new.image_url, new.url);
  return new;
end;
$$;

drop trigger if exists lapid_v2_assets_sync on public.server_assets;
create trigger lapid_v2_assets_sync
  before insert or update on public.server_assets
  for each row execute function public.lapid_v2_assets_sync();


-- ---------------------------------------------------------------------
-- 2. Assouplir les anciennes contraintes (désormais remplies par trigger)
-- ---------------------------------------------------------------------
do $do$
declare
  c text;
begin
  foreach c in array array['server_id', 'channel', 'dm_key', 'recipient_id'] loop
    begin
      execute format('alter table public.messages alter column %I drop not null', c);
    exception when others then
      raise notice 'lapid: messages.% inchangée (%)', c, sqlerrm;
    end;
  end loop;

  begin
    alter table public.messages alter column user_id set default auth.uid();
  exception when others then
    raise notice 'lapid: défaut messages.user_id ignoré (%)', sqlerrm;
  end;
  begin
    alter table public.server_channels alter column created_by set default auth.uid();
  exception when others then
    raise notice 'lapid: défaut server_channels.created_by ignoré (%)', sqlerrm;
  end;
  begin
    alter table public.server_assets alter column created_by set default auth.uid();
  exception when others then
    raise notice 'lapid: défaut server_assets.created_by ignoré (%)', sqlerrm;
  end;
end
$do$;


-- ---------------------------------------------------------------------
-- 3. Rattrapage des données existantes
-- ---------------------------------------------------------------------
do $do$
begin
  -- 3a. Recrée les salons qui n'existaient que dans messages.channel
  begin
    insert into public.server_channels (server_id, name, created_by)
    select distinct s.id, m.channel::text, s.owner_id
      from public.messages m
      join public.servers s on s.id::text = m.server_id::text
     where m.channel_id is null
       and m.channel is not null
       and btrim(m.channel::text) <> ''
       and m.channel::text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       and m.channel::text !~ '^[0-9]+$'
       and not exists (
         select 1 from public.server_channels c
          where c.server_id::text = m.server_id::text
            and (c.id::text = m.channel::text or lower(c.name) = lower(m.channel::text))
       );
  exception when others then
    raise notice 'lapid: salons implicites ignorés (%)', sqlerrm;
  end;

  -- 3b. messages.channel_id (par id ou par nom de salon)
  begin
    update public.messages m
       set channel_id = c.id
      from public.server_channels c
     where m.channel_id is null
       and m.server_id is not null
       and m.channel is not null
       and c.server_id::text = m.server_id::text
       and (c.id::text = m.channel::text or lower(c.name) = lower(m.channel::text));
  exception when others then
    raise notice 'lapid: rattrapage channel_id ignoré (%)', sqlerrm;
  end;

  -- Messages de serveur sans salon : premier salon du serveur
  begin
    update public.messages m
       set channel_id = (select c.id from public.server_channels c
                          where c.server_id::text = m.server_id::text
                          order by c.created_at nulls last
                          limit 1)
     where m.channel_id is null
       and m.server_id is not null
       and m.channel is null
       and m.recipient_id is null
       and m.dm_key is null;
  exception when others then
    raise notice 'lapid: messages sans salon ignorés (%)', sqlerrm;
  end;

  -- 3c. MP : dm_key = id de conversation
  begin
    update public.messages m
       set conversation_id = d.id
      from public.dm_conversations d
     where m.conversation_id is null
       and m.channel_id is null
       and m.dm_key is not null
       and m.dm_key::text = d.id::text;
  exception when others then
    raise notice 'lapid: rattrapage dm_key=id ignoré (%)', sqlerrm;
  end;

  -- 3d. Conversations manquantes (paires expéditeur / destinataire)
  begin
    insert into public.dm_conversations (user_a, user_b, updated_at)
    select least(x.u1, x.u2), greatest(x.u1, x.u2), max(x.created_at)
      from (select m.user_id as u1, m.recipient_id as u2, m.created_at
              from public.messages m
             where m.conversation_id is null
               and m.channel_id is null
               and m.server_id is null
               and m.user_id is not null
               and m.recipient_id is not null
               and m.user_id <> m.recipient_id) x
     where not exists (select 1 from public.dm_conversations d
                        where (d.user_a = x.u1 and d.user_b = x.u2)
                           or (d.user_a = x.u2 and d.user_b = x.u1))
     group by least(x.u1, x.u2), greatest(x.u1, x.u2);
  exception when others then
    raise notice 'lapid: création des conversations (paires) ignorée (%)', sqlerrm;
  end;

  -- 3e. Conversations manquantes (dm_key contenant les deux uuid)
  begin
    insert into public.dm_conversations (user_a, user_b, updated_at)
    select least(x.a, x.b), greatest(x.a, x.b), max(x.created_at)
      from (select r.arr[1]::uuid as a, r.arr[2]::uuid as b, m.created_at
              from public.messages m
              cross join lateral regexp_match(
                m.dm_key::text,
                '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}).*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})',
                'i') as r(arr)
             where m.conversation_id is null
               and m.channel_id is null
               and m.dm_key is not null
               and r.arr is not null) x
     where x.a <> x.b
       and not exists (select 1 from public.dm_conversations d
                        where (d.user_a = x.a and d.user_b = x.b)
                           or (d.user_a = x.b and d.user_b = x.a))
     group by least(x.a, x.b), greatest(x.a, x.b);
  exception when others then
    raise notice 'lapid: création des conversations (dm_key) ignorée (%)', sqlerrm;
  end;

  -- 3f. messages.conversation_id via la paire d'utilisateurs
  begin
    update public.messages m
       set conversation_id = d.id
      from public.dm_conversations d
     where m.conversation_id is null
       and m.channel_id is null
       and m.user_id is not null
       and m.recipient_id is not null
       and ((d.user_a = m.user_id and d.user_b = m.recipient_id)
         or (d.user_a = m.recipient_id and d.user_b = m.user_id));
  exception when others then
    raise notice 'lapid: rattrapage conversation_id (paires) ignoré (%)', sqlerrm;
  end;

  -- 3g. messages.conversation_id via dm_key contenant les deux uuid
  begin
    update public.messages m
       set conversation_id = d.id
      from public.dm_conversations d
     where m.conversation_id is null
       and m.channel_id is null
       and m.dm_key is not null
       and position(d.user_a::text in m.dm_key::text) > 0
       and position(d.user_b::text in m.dm_key::text) > 0;
  exception when others then
    raise notice 'lapid: rattrapage conversation_id (dm_key) ignoré (%)', sqlerrm;
  end;

  -- 3h. Images : image_url (nouveau client) <- gif_url (ancien)
  begin
    update public.messages set image_url = gif_url
     where image_url is null and gif_url is not null;
  exception when others then
    raise notice 'lapid: rattrapage image_url ignoré (%)', sqlerrm;
  end;

  -- 3i. Ordre des salons (uniquement pour les serveurs jamais ordonnés)
  begin
    update public.server_channels c
       set position = r.rn
      from (select sc.id,
                   (row_number() over (partition by sc.server_id
                                       order by (sc.type = 'voice'), sc.created_at nulls last, sc.name) - 1)::int as rn
              from public.server_channels sc
             where sc.server_id in (select server_id from public.server_channels
                                     group by server_id
                                     having max(position) = 0 and count(*) > 1)) r
     where r.id = c.id;
  exception when others then
    raise notice 'lapid: ordre des salons ignoré (%)', sqlerrm;
  end;

  -- 3j. Salons par défaut : « général » (texte) et « Vocal » (voix)
  begin
    insert into public.server_channels (server_id, name, type, position, created_by)
    select s.id, 'général', 'text',
           coalesce((select max(c.position) + 1 from public.server_channels c where c.server_id = s.id), 0),
           s.owner_id
      from public.servers s
     where not exists (select 1 from public.server_channels c
                        where c.server_id = s.id and c.type = 'text');
  exception when others then
    raise notice 'lapid: salons texte par défaut ignorés (%)', sqlerrm;
  end;
  begin
    insert into public.server_channels (server_id, name, type, position, created_by)
    select s.id, 'Vocal', 'voice',
           coalesce((select max(c.position) + 1 from public.server_channels c where c.server_id = s.id), 0),
           s.owner_id
      from public.servers s
     where not exists (select 1 from public.server_channels c
                        where c.server_id = s.id and c.type = 'voice');
  exception when others then
    raise notice 'lapid: salons vocaux par défaut ignorés (%)', sqlerrm;
  end;
end
$do$;


-- ---------------------------------------------------------------------
-- 4. Index
-- ---------------------------------------------------------------------
create index if not exists lapid_messages_channel_idx      on public.messages (channel_id, created_at desc);
create index if not exists lapid_messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index if not exists lapid_server_channels_order_idx on public.server_channels (server_id, position);
create index if not exists lapid_server_members_user_idx   on public.server_members (user_id);


-- ---------------------------------------------------------------------
-- 5. Trigger de compatibilité messages (ancien <-> nouveau schéma)
-- ---------------------------------------------------------------------
create or replace function public.lapid_v2_messages_compat()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_server public.server_channels.server_id%type;
  v_name   public.server_channels.name%type;
  v_a      public.dm_conversations.user_a%type;
  v_b      public.dm_conversations.user_b%type;
  v_key    text;
begin
  -- Auteur par défaut
  begin
    if new.user_id is null then new.user_id := auth.uid(); end if;
  exception when others then null;
  end;

  -- Ancien client (server_id + channel) -> channel_id
  if new.channel_id is null and new.conversation_id is null
     and new.server_id is not null and new.channel is not null then
    begin
      select c.id into new.channel_id
        from public.server_channels c
       where c.server_id::text = new.server_id::text
         and (c.id::text = new.channel::text or lower(c.name) = lower(new.channel::text))
       limit 1;
    exception when others then null;
    end;
  end if;

  -- Ancien client (recipient_id) -> conversation_id
  if new.conversation_id is null and new.channel_id is null and new.recipient_id is not null then
    begin
      select d.id into new.conversation_id
        from public.dm_conversations d
       where (d.user_a = new.user_id and d.user_b = new.recipient_id)
          or (d.user_a = new.recipient_id and d.user_b = new.user_id)
       limit 1;
    exception when others then null;
    end;
  end if;

  -- Nouveau client (channel_id) -> server_id + channel
  if new.channel_id is not null then
    begin
      select c.server_id, c.name into v_server, v_name
        from public.server_channels c
       where c.id = new.channel_id;
      if new.server_id is null then new.server_id := v_server; end if;
      if new.channel is null then new.channel := v_name; end if;
    exception when others then
      raise notice 'lapid: compat salon (%)', sqlerrm;
    end;
  end if;

  -- Nouveau client (conversation_id) -> recipient_id + dm_key
  if new.conversation_id is not null then
    begin
      select d.user_a, d.user_b into v_a, v_b
        from public.dm_conversations d
       where d.id = new.conversation_id;
      if new.recipient_id is null then
        new.recipient_id := case when v_a = new.user_id then v_b else v_a end;
      end if;
    exception when others then
      raise notice 'lapid: compat MP destinataire (%)', sqlerrm;
    end;

    begin
      if new.dm_key is null then
        select m.dm_key::text into v_key
          from public.messages m
         where m.conversation_id = new.conversation_id
           and m.dm_key is not null
         order by m.created_at desc
         limit 1;
        new.dm_key := coalesce(v_key, new.conversation_id::text);
      end if;
    exception when others then
      raise notice 'lapid: compat MP clé (%)', sqlerrm;
    end;

    begin
      update public.dm_conversations set updated_at = now() where id = new.conversation_id;
    exception when others then null;
    end;
  end if;

  -- Images : image_url (nouveau) <-> gif_url (ancien)
  begin
    if new.image_url is null then new.image_url := new.gif_url; end if;
    if new.gif_url is null then new.gif_url := new.image_url; end if;
  exception when others then null;
  end;

  return new;
end;
$$;

drop trigger if exists lapid_messages_compat on public.messages;
create trigger lapid_messages_compat
  before insert on public.messages
  for each row execute function public.lapid_v2_messages_compat();


-- ---------------------------------------------------------------------
-- 6. Fonctions d'aide pour la RLS (security definer = pas de récursion)
-- ---------------------------------------------------------------------
create or replace function public.lapid_v2_is_member(p_server public.servers.id%type)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.server_members m
                  where m.server_id = p_server and m.user_id = auth.uid())
      or exists (select 1 from public.servers s
                  where s.id = p_server and s.owner_id = auth.uid());
$$;

create or replace function public.lapid_v2_owns_server(p_server public.servers.id%type)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.servers s
                  where s.id = p_server and s.owner_id = auth.uid());
$$;

create or replace function public.lapid_v2_can_see_channel(p_channel public.server_channels.id%type)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.server_channels c
     where c.id = p_channel
       and (exists (select 1 from public.server_members m
                     where m.server_id = c.server_id and m.user_id = auth.uid())
         or exists (select 1 from public.servers s
                     where s.id = c.server_id and s.owner_id = auth.uid()))
  );
$$;

create or replace function public.lapid_v2_owns_channel(p_channel public.server_channels.id%type)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.server_channels c
      join public.servers s on s.id = c.server_id
     where c.id = p_channel and s.owner_id = auth.uid()
  );
$$;

create or replace function public.lapid_v2_can_see_dm(p_conv public.dm_conversations.id%type)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.dm_conversations d
     where d.id = p_conv and auth.uid() in (d.user_a, d.user_b)
  );
$$;


-- ---------------------------------------------------------------------
-- 7. Row Level Security (les anciennes politiques sont conservées)
-- ---------------------------------------------------------------------
alter table public.messages         enable row level security;
alter table public.servers          enable row level security;
alter table public.server_members   enable row level security;
alter table public.server_channels  enable row level security;
alter table public.dm_conversations enable row level security;
alter table public.profiles         enable row level security;

do $do$
declare
  s text;
begin
  foreach s in array array[
    -- messages ---------------------------------------------------------
    $p$drop policy if exists lapid_v2_messages_select on public.messages$p$,
    $p$create policy lapid_v2_messages_select on public.messages
         for select to authenticated
         using (
           (channel_id is not null and public.lapid_v2_can_see_channel(channel_id))
           or (conversation_id is not null and public.lapid_v2_can_see_dm(conversation_id))
         )$p$,
    $p$drop policy if exists lapid_v2_messages_insert on public.messages$p$,
    $p$create policy lapid_v2_messages_insert on public.messages
         for insert to authenticated
         with check (
           user_id = (select auth.uid())
           and (
             (channel_id is not null and public.lapid_v2_can_see_channel(channel_id))
             or (conversation_id is not null and public.lapid_v2_can_see_dm(conversation_id))
           )
         )$p$,
    $p$drop policy if exists lapid_v2_messages_update on public.messages$p$,
    $p$create policy lapid_v2_messages_update on public.messages
         for update to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))$p$,
    $p$drop policy if exists lapid_v2_messages_delete on public.messages$p$,
    $p$create policy lapid_v2_messages_delete on public.messages
         for delete to authenticated
         using (
           user_id = (select auth.uid())
           or (channel_id is not null and public.lapid_v2_owns_channel(channel_id))
         )$p$,

    -- server_channels --------------------------------------------------
    $p$drop policy if exists lapid_v2_channels_select on public.server_channels$p$,
    $p$create policy lapid_v2_channels_select on public.server_channels
         for select to authenticated
         using (public.lapid_v2_is_member(server_id))$p$,
    $p$drop policy if exists lapid_v2_channels_owner on public.server_channels$p$,
    $p$create policy lapid_v2_channels_owner on public.server_channels
         for all to authenticated
         using (public.lapid_v2_owns_server(server_id))
         with check (public.lapid_v2_owns_server(server_id))$p$,

    -- servers ----------------------------------------------------------
    $p$drop policy if exists lapid_v2_servers_select on public.servers$p$,
    $p$create policy lapid_v2_servers_select on public.servers
         for select to authenticated
         using (owner_id = (select auth.uid()) or public.lapid_v2_is_member(id))$p$,
    $p$drop policy if exists lapid_v2_servers_owner on public.servers$p$,
    $p$create policy lapid_v2_servers_owner on public.servers
         for all to authenticated
         using (owner_id = (select auth.uid()))
         with check (owner_id = (select auth.uid()))$p$,

    -- server_members ---------------------------------------------------
    $p$drop policy if exists lapid_v2_members_select on public.server_members$p$,
    $p$create policy lapid_v2_members_select on public.server_members
         for select to authenticated
         using (user_id = (select auth.uid()) or public.lapid_v2_is_member(server_id))$p$,
    $p$drop policy if exists lapid_v2_members_delete on public.server_members$p$,
    $p$create policy lapid_v2_members_delete on public.server_members
         for delete to authenticated
         using (user_id = (select auth.uid()) or public.lapid_v2_owns_server(server_id))$p$,

    -- dm_conversations -------------------------------------------------
    $p$drop policy if exists lapid_v2_dm_select on public.dm_conversations$p$,
    $p$create policy lapid_v2_dm_select on public.dm_conversations
         for select to authenticated
         using ((select auth.uid()) = user_a or (select auth.uid()) = user_b)$p$,

    -- profiles ---------------------------------------------------------
    $p$drop policy if exists lapid_v2_profiles_select on public.profiles$p$,
    $p$create policy lapid_v2_profiles_select on public.profiles
         for select to authenticated
         using (true)$p$,
    $p$drop policy if exists lapid_v2_profiles_insert on public.profiles$p$,
    $p$create policy lapid_v2_profiles_insert on public.profiles
         for insert to authenticated
         with check (id = (select auth.uid()))$p$,
    $p$drop policy if exists lapid_v2_profiles_update on public.profiles$p$,
    $p$create policy lapid_v2_profiles_update on public.profiles
         for update to authenticated
         using (id = (select auth.uid()))
         with check (id = (select auth.uid()))$p$,

    -- server_assets (n'agit que si la RLS y est déjà activée) ----------
    $p$drop policy if exists lapid_v2_assets_select on public.server_assets$p$,
    $p$create policy lapid_v2_assets_select on public.server_assets
         for select to authenticated
         using (public.lapid_v2_is_member(server_id))$p$,
    $p$drop policy if exists lapid_v2_assets_owner on public.server_assets$p$,
    $p$create policy lapid_v2_assets_owner on public.server_assets
         for all to authenticated
         using (public.lapid_v2_owns_server(server_id))
         with check (public.lapid_v2_owns_server(server_id))$p$
  ] loop
    begin
      execute s;
    exception when others then
      raise notice 'lapid: politique ignorée — % — %', sqlerrm, left(regexp_replace(s, '\s+', ' ', 'g'), 100);
    end;
  end loop;
end
$do$;


-- ---------------------------------------------------------------------
-- 8. RPC attendues par index.html (anciennes versions remplacées)
-- ---------------------------------------------------------------------
do $do$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('create_lapid_server', 'join_lapid_server',
                         'get_or_create_lapid_dm', 'lapid_delete_server_channel')
  loop
    execute 'drop function ' || r.sig::text;
  end loop;
end
$do$;

-- 8a. Créer un serveur (+ membre propriétaire + salons par défaut)
create or replace function public.create_lapid_server(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_name   text := left(btrim(coalesce(p_name, '')), 64);
  v_code   text;
  v_server public.servers;
begin
  if v_uid is null then
    raise exception 'Non authentifié';
  end if;
  if v_name = '' then
    raise exception 'Nom de serveur requis';
  end if;

  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.servers s
                           where upper(s.invite_code::text) = v_code);
  end loop;

  insert into public.servers (name, invite_code, owner_id)
  values (v_name, v_code, v_uid)
  returning * into v_server;

  if not exists (select 1 from public.server_members m
                  where m.server_id = v_server.id and m.user_id = v_uid) then
    insert into public.server_members (server_id, user_id) values (v_server.id, v_uid);
  end if;

  if not exists (select 1 from public.server_channels c
                  where c.server_id = v_server.id and c.type = 'text') then
    insert into public.server_channels (server_id, name, type, position, created_by)
    values (v_server.id, 'général', 'text', 0, v_uid);
  end if;
  if not exists (select 1 from public.server_channels c
                  where c.server_id = v_server.id and c.type = 'voice') then
    insert into public.server_channels (server_id, name, type, position, created_by)
    values (v_server.id, 'Vocal', 'voice', 1, v_uid);
  end if;

  return to_jsonb(v_server);
end;
$$;

-- 8b. Rejoindre un serveur (accepte le code seul ou un lien d'invitation)
create or replace function public.join_lapid_server(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_code   text := upper(btrim(regexp_replace(coalesce(p_code, ''), '^.*/', '')));
  v_server public.servers;
begin
  if v_uid is null then
    raise exception 'Non authentifié';
  end if;
  if v_code = '' then
    raise exception 'Code d''invitation requis';
  end if;

  select * into v_server
    from public.servers s
   where upper(s.invite_code::text) = v_code
   limit 1;
  if not found then
    raise exception 'Code d''invitation invalide';
  end if;

  if not exists (select 1 from public.server_members m
                  where m.server_id = v_server.id and m.user_id = v_uid) then
    insert into public.server_members (server_id, user_id) values (v_server.id, v_uid);
  end if;

  return to_jsonb(v_server);
end;
$$;

-- 8c. Conversation privée (créée si besoin)
create or replace function public.get_or_create_lapid_dm(p_other uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_conv public.dm_conversations;
begin
  if v_uid is null then
    raise exception 'Non authentifié';
  end if;
  if p_other is null or p_other = v_uid then
    raise exception 'Destinataire invalide';
  end if;

  select * into v_conv
    from public.dm_conversations d
   where (d.user_a = v_uid and d.user_b = p_other)
      or (d.user_a = p_other and d.user_b = v_uid)
   order by d.updated_at desc nulls last
   limit 1;

  if not found then
    insert into public.dm_conversations (user_a, user_b, updated_at)
    values (least(v_uid, p_other), greatest(v_uid, p_other), now())
    returning * into v_conv;
  end if;

  return to_jsonb(v_conv);
end;
$$;

-- 8d. Supprimer un salon (propriétaire du serveur uniquement)
create or replace function public.lapid_delete_server_channel(p_channel text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_ch  public.server_channels;
begin
  select * into v_ch
    from public.server_channels c
   where c.id::text = p_channel
   limit 1;
  if not found then
    raise exception 'Salon introuvable';
  end if;

  if not exists (select 1 from public.servers s
                  where s.id = v_ch.server_id and s.owner_id = v_uid) then
    raise exception 'Seul le propriétaire du serveur peut supprimer un salon';
  end if;

  delete from public.messages m where m.channel_id = v_ch.id;
  delete from public.server_channels c where c.id = v_ch.id;
  return true;
end;
$$;

grant execute on function public.create_lapid_server(text)         to authenticated;
grant execute on function public.join_lapid_server(text)           to authenticated;
grant execute on function public.get_or_create_lapid_dm(uuid)      to authenticated;
grant execute on function public.lapid_delete_server_channel(text) to authenticated;

do $do$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('lapid_v2_is_member', 'lapid_v2_owns_server',
                         'lapid_v2_can_see_channel', 'lapid_v2_owns_channel',
                         'lapid_v2_can_see_dm')
  loop
    execute 'grant execute on function ' || r.sig::text || ' to authenticated';
  end loop;
end
$do$;


-- ---------------------------------------------------------------------
-- 9. Suppression d'un serveur : nettoyage des dépendances
-- ---------------------------------------------------------------------
create or replace function public.lapid_v2_server_cleanup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    delete from public.messages m
     where m.channel_id in (select c.id from public.server_channels c where c.server_id = old.id);
  exception when others then
    raise notice 'lapid: nettoyage messages/salons (%)', sqlerrm;
  end;
  begin
    delete from public.messages m where m.server_id::text = old.id::text;
  exception when others then
    raise notice 'lapid: nettoyage messages/serveur (%)', sqlerrm;
  end;
  begin
    delete from public.server_channels c where c.server_id = old.id;
  exception when others then
    raise notice 'lapid: nettoyage salons (%)', sqlerrm;
  end;
  begin
    delete from public.server_assets a where a.server_id = old.id;
  exception when others then
    raise notice 'lapid: nettoyage assets (%)', sqlerrm;
  end;
  begin
    delete from public.server_members sm where sm.server_id = old.id;
  exception when others then
    raise notice 'lapid: nettoyage membres (%)', sqlerrm;
  end;
  return old;
end;
$$;

drop trigger if exists lapid_v2_server_cleanup on public.servers;
create trigger lapid_v2_server_cleanup
  before delete on public.servers
  for each row execute function public.lapid_v2_server_cleanup();


-- ---------------------------------------------------------------------
-- 10. Realtime (postgres_changes)
-- ---------------------------------------------------------------------
do $do$
declare
  t text;
begin
  foreach t in array array['messages', 'server_channels', 'servers',
                           'server_members', 'dm_conversations'] loop
    begin
      if not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime'
                        and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    exception when others then
      raise notice 'lapid: realtime % ignoré (%)', t, sqlerrm;
    end;
  end loop;
end
$do$;


-- ---------------------------------------------------------------------
-- 11. Rechargement du cache de schéma de l'API (PostgREST)
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';

select 'Lapid : migration terminée ✅ — rechargez l''application' as statut;
