-- Run once in the Supabase SQL Editor, BEFORE turning on Google Play purchases.
-- Existing rows and Stripe payments are not changed: every existing payment
-- keeps provider = 'stripe', and users keep billing_provider = NULL (= Stripe / free).

-- Who is billing this user: NULL (Stripe or never paid) or 'google_play'.
alter table public.users
  add column if not exists billing_provider text;

-- Where each payment came from, plus Google's order id for Play payments
-- (the unique index makes a repeated sync unable to record a payment twice).
alter table public.payments
  add column if not exists provider text not null default 'stripe';
alter table public.payments
  add column if not exists play_transaction_id text;
create unique index if not exists payments_play_transaction_id_key
  on public.payments (play_transaction_id);
