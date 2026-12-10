-- Run once in the Supabase SQL Editor.
-- NULL = may be emailed about paid plans; a timestamp = when they opted out.
-- Transactional emails (welcome, payment, renewal) are not affected.
alter table public.users
  add column if not exists marketing_opted_out_at timestamptz;

-- When someone replies "unsubscribe", run this with their address:
-- update public.users set marketing_opted_out_at = now()
-- where lower(email) = lower('person@example.com');
