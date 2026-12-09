create table public.vion_wallet_test_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 channel text not null check(channel in ('wechat_pay','alipay')),
 amount_minor integer not null check(amount_minor=20900),
 currency text not null default 'cny' check(currency='cny'),
 stripe_session_id text unique,
 state text not null default 'pending' check(state in ('pending','paid','expired','failed')),
 created_at timestamptz not null default now(),
 paid_at timestamptz,
 test_access_until timestamptz
);
alter table public.vion_wallet_test_orders enable row level security;
revoke all on public.vion_wallet_test_orders from public,anon,authenticated;
grant select,insert,update on public.vion_wallet_test_orders to service_role;
create function public.vion_wallet_test_fulfill(p_id uuid,p_session text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare o public.vion_wallet_test_orders%rowtype;
begin
 select * into o from public.vion_wallet_test_orders where id=p_id and stripe_session_id=p_session for update;
 if not found then raise exception 'Unknown order'; end if;
 if o.state='paid' then return jsonb_build_object('state',o.state,'test_access_until',o.test_access_until); end if;
 if o.state<>'pending' then raise exception 'Order not pending'; end if;
 update public.vion_wallet_test_orders set state='paid',paid_at=now(),test_access_until=now()+interval '30 days' where id=o.id returning * into o;
 return jsonb_build_object('state',o.state,'test_access_until',o.test_access_until);
end $$;
revoke all on function public.vion_wallet_test_fulfill(uuid,text) from public,anon,authenticated;
grant execute on function public.vion_wallet_test_fulfill(uuid,text) to service_role;