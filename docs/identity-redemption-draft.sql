-- VION IDENTITY: REVIEW DRAFT, NOT AN APPLIED MIGRATION.
-- Requires existing vion_product_identity and vion_academy_entitlements.
-- Call only from a trusted backend after verifying a non-anonymous Supabase JWT.
-- Backend derives p_user from verified JWT, normalizes serial, hashes a cryptographically
-- random >=128-bit scratch-off secret with SHA-256. Never log or persist plaintext.
-- No real product serials, activation codes, or entitlements are generated here.
begin;

create table public.vion_identity_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  attempts integer not null check(attempts > 0)
);
alter table public.vion_identity_attempts enable row level security;
revoke all on public.vion_identity_attempts from public, anon, authenticated, service_role;
grant select,insert,update on public.vion_identity_attempts to service_role;

create function public.vion_redeem_product(
  p_user uuid, p_serial text, p_hash text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_attempts integer;
  v_book public.vion_product_identity%rowtype;
  v_right public.vion_academy_entitlements%rowtype;
begin
  if p_user is null then return jsonb_build_object('ok',false,'reason','invalid'); end if;

  -- Serializes concurrent requests from one account and persists failures.
  insert into public.vion_identity_attempts as a(user_id,window_start,attempts)
    values(p_user,v_now,1)
    on conflict(user_id) do update set
      attempts=case when a.window_start <= v_now-interval '15 minutes' then 1
                    else least(a.attempts,8)+1 end,
      window_start=case when a.window_start <= v_now-interval '15 minutes' then v_now
                        else a.window_start end
    returning attempts into v_attempts;
  if v_attempts>8 then
    return jsonb_build_object('ok',false,'reason','rate_limited');
  end if;

  if p_serial is null or length(p_serial) not between 3 and 80
      or p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok',false,'reason','invalid');
  end if;

  -- Row-level lock makes two simultaneous claims of the same book mutually exclusive.
  select * into v_book from public.vion_product_identity
    where serial=p_serial and activation_hash=p_hash for update;
  if not found then return jsonb_build_object('ok',false,'reason','invalid'); end if;

  if v_book.status='redeemed' and v_book.activated_by=p_user then
    return jsonb_build_object('ok',true,'reason','already_bound',
                              'serial',v_book.serial,'edition',v_book.edition);
  end if;
  if v_book.status<>'issued' then
    return jsonb_build_object('ok',false,'reason','invalid');
  end if;

  -- Preserve existing rights. Expired/revoked rights need a support policy;
  -- don't silently replace or resurrect them and don't consume the new book.
  insert into public.vion_academy_entitlements(user_id,course_id,source_product_id)
    values(p_user,'english-3000-v1',v_book.product_id)
    on conflict(user_id,course_id) do nothing;
  select * into v_right from public.vion_academy_entitlements
    where user_id=p_user and course_id='english-3000-v1' for update;
  if not found or v_right.revoked_at is not null
    or (v_right.expires_at is not null and v_right.expires_at<=v_now) then
    return jsonb_build_object('ok',false,'reason','support_required');
  end if;

  update public.vion_product_identity set
    status='redeemed',activated_by=p_user,activated_at=v_now
    where product_id=v_book.product_id;
  return jsonb_build_object('ok',true,'reason','bound',
                            'serial',v_book.serial,'edition',v_book.edition);
end;
$$;
revoke all on function public.vion_redeem_product(uuid,text,text)
  from public,anon,authenticated,service_role;
grant execute on function public.vion_redeem_product(uuid,text,text) to service_role;
commit;

-- BEFORE RELEASE (isolated test database, synthetic users and serials only):
-- 1. Valid issued code binds once; retry same account is idempotent.
-- 2. Concurrent distinct accounts cannot both bind; wrong hash/draft/revoked return invalid.
-- 3. 9th attempt per account within 15 minutes is rejected; add edge/IP abuse controls
--    before exposing any public HTTP endpoint (per-account rate limit is not sufficient).
-- 4. Verify anon and authenticated cannot execute RPC or read any identity tables.
-- 5. Verify an exception rolls back both product binding and entitlement.
-- 6. Existing active right preserved; expired/revoked right does not consume code.
-- 7. Decide entitlement duration, refunds, transfers, revocation and recovery policy.
-- 8. Protect serial generation, high-entropy code delivery, print files and audit logs.
-- 9. Public QR verification must never reveal account IDs or activation hashes, and
--    a visible serial/QR alone cannot establish physical authenticity.
-- 10. Reconcile multi-copy entitlement/revocation policy before applying this draft.
