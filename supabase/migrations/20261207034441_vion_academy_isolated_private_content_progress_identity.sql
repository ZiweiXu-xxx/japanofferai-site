begin;
create table public.vion_academy_content (
  course_id text not null check(course_id='english-3000-v1'),
  chunk_id text not null,
  payload jsonb not null,
  primary key(course_id,chunk_id)
);
alter table public.vion_academy_content enable row level security;
revoke all on public.vion_academy_content from public,anon,authenticated,service_role;
grant select on public.vion_academy_content to service_role;

create table public.vion_academy_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check(jsonb_typeof(state)='object' and pg_column_size(state)<=524288),
  revision integer not null default 1 check(revision>0),
  updated_at timestamptz not null default now()
);
alter table public.vion_academy_progress enable row level security;
revoke all on public.vion_academy_progress from public,anon,authenticated,service_role;
grant select,insert,update on public.vion_academy_progress to service_role;

create table public.vion_product_identity (
  product_id uuid primary key default gen_random_uuid(),
  serial text not null unique check(length(serial) between 3 and 80),
  edition text not null check(edition in ('genesis','collector')),
  activation_hash text not null unique check(activation_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'draft' check(status in ('draft','issued','redeemed','revoked')),
  activated_by uuid references auth.users(id) on delete set null,
  activated_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.vion_product_identity enable row level security;
revoke all on public.vion_product_identity from public,anon,authenticated,service_role;
grant select,insert,update on public.vion_product_identity to service_role;
create table public.vion_academy_entitlements (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null check(course_id='english-3000-v1'),
  source_product_id uuid references public.vion_product_identity(product_id),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  primary key(user_id,course_id)
);
alter table public.vion_academy_entitlements enable row level security;
revoke all on public.vion_academy_entitlements from public,anon,authenticated,service_role;
grant select,insert,update on public.vion_academy_entitlements to service_role;
commit;
