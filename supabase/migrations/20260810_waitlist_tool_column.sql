-- Yieno AI — per-tool waitlist tracking.
--
-- video_waitlist (20260718_cloudflare_groq_quotas.sql) was a single email-only
-- capture for the one gated video tool that existed at the time. The OpenArt-
-- style studio build adds 12 more fully-built, gated tools (6 video, 6 image
-- extras), each with its own "Notify me" form — reusing the same table but
-- recording which tool the signup was for, so launch priority can be read
-- straight from the data instead of guessed. `tool` defaults to 'video' so
-- existing rows (all genuinely about the one video tool) stay correct without
-- a backfill.
alter table public.video_waitlist
  add column if not exists tool text not null default 'video';

alter table public.video_waitlist drop constraint if exists video_waitlist_pkey;
alter table public.video_waitlist add primary key (email, tool);
