-- 20261110_app_releases.sql — the desktop app's release record + the PRIVATE storage bucket for its installers (GET /api/agent/app-update).
-- Service-role only: RLS is on with no policies, the browser roles get nothing, and the bucket is private (installers are only ever
-- handed out as 10-minute signed URLs by api/_lib/appUpdate.js). Safe to re-run.

create table if not exists public.app_releases (
  id          uuid        primary key default gen_random_uuid(),
  version     text        not null unique,
  file_path   text        not null,                        -- path inside the "app-releases" bucket, e.g. installers/YienoStudio-Setup-1.0.0.exe
  file_name   text,
  sha256      text        not null check (sha256 ~ '^[0-9a-f]{64}$'),
  size_bytes  bigint,
  changelog   text        not null default '',
  min_version text,                                        -- optional: versions older than this should update before anything else
  is_latest   boolean     not null default false,
  created_at  timestamptz not null default now()
);
-- at most ONE row can be the latest
create unique index if not exists app_releases_one_latest on public.app_releases (is_latest) where is_latest;

alter table public.app_releases enable row level security;
revoke all on public.app_releases from anon, authenticated;
grant all on public.app_releases to service_role;

-- the private bucket (public = false). No storage policies are added on purpose: only the service role can read or write it.
insert into storage.buckets (id, name, public)
values ('app-releases', 'app-releases', false)
on conflict (id) do update set public = false;

-- Verify (expect rls_enabled = true, and public = false):
-- select relrowsecurity as rls_enabled from pg_class where relnamespace = 'public'::regnamespace and relname = 'app_releases';
-- select id, public from storage.buckets where id = 'app-releases';
