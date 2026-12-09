create table if not exists public.vion_launch_interest (
 user_id uuid primary key references auth.users(id) on delete cascade,
 subscribed_at timestamptz not null default now()
);
alter table public.vion_launch_interest enable row level security;
revoke all on table public.vion_launch_interest from public, anon, authenticated;
grant select, insert, delete on table public.vion_launch_interest to authenticated;
grant select on table public.vion_launch_interest to service_role;
create policy "customer reads own launch interest" on public.vion_launch_interest for select to authenticated using ((select auth.uid())=user_id);
create policy "customer opts into launch interest" on public.vion_launch_interest for insert to authenticated with check ((select auth.uid())=user_id and subscribed_at between now()-interval '1 minute' and now()+interval '1 minute' and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
create policy "customer withdraws launch interest" on public.vion_launch_interest for delete to authenticated using ((select auth.uid())=user_id);

create or replace function public.vion_customer_funnel() returns jsonb language sql stable security invoker set search_path='' as $$
with recent as (
 select regexp_replace(coalesce(page_path,''),'\.html$','') as path, event_name, coalesce(nullif(anonymous_id,''),user_id::text) as visitor
 from public.page_events where created_at >= now()-interval '7 days'
), stages as (
 select * from (values (1,'home'),(2,'sample'),(3,'learn'),(4,'classes'),(5,'signup'),(6,'claim'),(7,'pricing'),(8,'support')) x(ord,stage)
), counts as (
 select s.ord,s.stage,count(r.path) as views,count(distinct r.visitor) as visitors
 from stages s left join recent r on r.event_name='page_view' and (case when r.path in ('/','/index') then 'home' else trim(both '/' from r.path) end)=s.stage
 group by s.ord,s.stage
)
select jsonb_build_object('window_days',7,'stages',coalesce((select jsonb_agg(jsonb_build_object('stage',stage,'views',views,'visitors',visitors) order by ord) from counts),'[]'::jsonb),'launch_interest',(select count(*) from public.vion_launch_interest));
$$;
revoke all on function public.vion_customer_funnel() from public,anon,authenticated;
grant execute on function public.vion_customer_funnel() to service_role;