-- VION community and membership, additive schema and tighter existing permissions.
create table if not exists public.vion_memberships (
 user_id uuid primary key references auth.users(id) on delete cascade,
 plan text not null check(plan in ('pro')),
 starts_at timestamptz not null default now(),
 expires_at timestamptz,
 revoked_at timestamptz,
 source text not null default 'manual' check(source in ('manual','stripe_live')),
 created_at timestamptz not null default now()
);
alter table public.vion_memberships enable row level security;
revoke all on public.vion_memberships from public,anon,authenticated;
grant select,insert,update on public.vion_memberships to service_role;

create table if not exists public.network_blocks (
 blocker_id uuid not null references public.network_profiles(id) on delete cascade,
 blocked_id uuid not null references public.network_profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(blocker_id,blocked_id),check(blocker_id<>blocked_id)
);
alter table public.network_blocks enable row level security;
revoke all on public.network_blocks from public,anon,authenticated;
grant select,insert,delete on public.network_blocks to authenticated;
create policy "participants see blocks" on public.network_blocks for select to authenticated using (auth.uid() in (blocker_id,blocked_id));
create policy "own block insert" on public.network_blocks for insert to authenticated with check(auth.uid()=blocker_id);
create policy "own block delete" on public.network_blocks for delete to authenticated using(auth.uid()=blocker_id);

alter table public.network_posts add column if not exists visibility text not null default 'members' check(visibility in ('members','friends','private'));
create index if not exists network_posts_author_time_idx on public.network_posts(user_id,created_at desc);
create index if not exists network_blocks_reverse_idx on public.network_blocks(blocked_id,blocker_id);
create index if not exists network_connections_receiver_idx on public.network_connections(receiver_id,requester_id);

drop policy "users can request network connections" on public.network_connections;
create policy "users request pending only" on public.network_connections for insert to authenticated with check(auth.uid()=requester_id and status='pending' and not exists(select 1 from public.network_blocks b where (b.blocker_id=requester_id and b.blocked_id=receiver_id) or (b.blocker_id=receiver_id and b.blocked_id=requester_id)));
drop policy "users can update involved network connections" on public.network_connections;
create policy "receiver accepts pending only" on public.network_connections for update to authenticated using(auth.uid()=receiver_id and status='pending') with check(auth.uid()=receiver_id and status='accepted' and not exists(select 1 from public.network_blocks b where (b.blocker_id=requester_id and b.blocked_id=receiver_id) or (b.blocker_id=receiver_id and b.blocked_id=requester_id)));
revoke update on public.network_connections from public,anon,authenticated;
grant update(status,updated_at) on public.network_connections to authenticated;

drop policy "users can send own network messages" on public.network_messages;
create policy "only unblocked friends can message" on public.network_messages for insert to authenticated with check(auth.uid()=sender_id and char_length(trim(body)) between 1 and 2000 and exists(select 1 from public.network_connections c where c.status='accepted' and ((c.requester_id=network_messages.sender_id and c.receiver_id=network_messages.receiver_id) or (c.requester_id=network_messages.receiver_id and c.receiver_id=network_messages.sender_id))) and not exists(select 1 from public.network_blocks b where (b.blocker_id=sender_id and b.blocked_id=receiver_id) or (b.blocker_id=receiver_id and b.blocked_id=sender_id)));
revoke update on public.network_messages from public,anon,authenticated;
grant update(read_at) on public.network_messages to authenticated;

drop policy "network posts are readable by signed in users" on public.network_posts;
create policy "visible community posts" on public.network_posts for select to authenticated using(auth.uid()=user_id or (not exists(select 1 from public.network_blocks b where (b.blocker_id=auth.uid() and b.blocked_id=user_id) or (b.blocker_id=user_id and b.blocked_id=auth.uid())) and (visibility='members' or (visibility='friends' and exists(select 1 from public.network_connections c where c.status='accepted' and ((c.requester_id=auth.uid() and c.receiver_id=user_id) or (c.receiver_id=auth.uid() and c.requester_id=user_id)))))));
drop policy "users can create own network posts" on public.network_posts;
create policy "own bounded posts" on public.network_posts for insert to authenticated with check(auth.uid()=user_id and char_length(trim(body)) between 1 and 3000);
drop policy "users can update own network posts" on public.network_posts;
create policy "own bounded post updates" on public.network_posts for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id and char_length(trim(body)) between 1 and 3000);

drop policy "network profiles are readable by signed in users" on public.network_profiles;
create policy "unblocked member profiles" on public.network_profiles for select to authenticated using(auth.uid()=id or not exists(select 1 from public.network_blocks b where (b.blocker_id=auth.uid() and b.blocked_id=id) or (b.blocker_id=id and b.blocked_id=auth.uid())));

create table if not exists public.network_likes (
 post_id uuid not null references public.network_posts(id) on delete cascade,
 user_id uuid not null references public.network_profiles(id) on delete cascade,
 created_at timestamptz not null default now(),primary key(post_id,user_id)
);
alter table public.network_likes enable row level security;
revoke all on public.network_likes from public,anon,authenticated;
grant select,insert,delete on public.network_likes to authenticated;
create policy "likes on visible posts" on public.network_likes for select to authenticated using(exists(select 1 from public.network_posts p where p.id=post_id));
create policy "own likes on visible posts" on public.network_likes for insert to authenticated with check(auth.uid()=user_id and exists(select 1 from public.network_posts p where p.id=post_id));
create policy "delete own likes" on public.network_likes for delete to authenticated using(auth.uid()=user_id);

create table if not exists public.network_comments (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.network_posts(id) on delete cascade,
 user_id uuid not null references public.network_profiles(id) on delete cascade,
 body text not null check(char_length(trim(body)) between 1 and 1000),
 created_at timestamptz not null default now()
);
create index if not exists network_comments_post_time_idx on public.network_comments(post_id,created_at);
alter table public.network_comments enable row level security;
revoke all on public.network_comments from public,anon,authenticated;
grant select,insert,delete on public.network_comments to authenticated;
create policy "comments on visible posts" on public.network_comments for select to authenticated using(exists(select 1 from public.network_posts p where p.id=post_id) and not exists(select 1 from public.network_blocks b where (b.blocker_id=auth.uid() and b.blocked_id=user_id) or (b.blocker_id=user_id and b.blocked_id=auth.uid())));
create policy "own comments on visible posts" on public.network_comments for insert to authenticated with check(auth.uid()=user_id and exists(select 1 from public.network_posts p where p.id=post_id));
create policy "delete own comments" on public.network_comments for delete to authenticated using(auth.uid()=user_id);

create table if not exists public.network_reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null references auth.users(id) on delete cascade,
 post_id uuid not null references public.network_posts(id) on delete cascade,
 reason text not null check(reason in ('spam','harassment','privacy','other')),
 status text not null default 'pending' check(status in ('pending','reviewed','dismissed')),
 created_at timestamptz not null default now(),unique(reporter_id,post_id)
);
alter table public.network_reports enable row level security;
revoke all on public.network_reports from public,anon,authenticated;
grant select,insert(reporter_id,post_id,reason) on public.network_reports to authenticated;
grant select,update on public.network_reports to service_role;
create policy "own reports readable" on public.network_reports for select to authenticated using(auth.uid()=reporter_id);
create policy "report visible post" on public.network_reports for insert to authenticated with check(auth.uid()=reporter_id and status='pending' and exists(select 1 from public.network_posts p where p.id=post_id and p.user_id<>auth.uid()));
