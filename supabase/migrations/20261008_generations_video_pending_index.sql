-- OPTIONAL — not required for Text to Video to work. NOT RUN.
-- api/video.js counts a user's unfinished video jobs on every submit
-- (user_id + type + status='pending'). The existing idx_generations_user
-- (user_id, created_at desc) already serves that fine at current volume; this
-- partial index only becomes worthwhile if generations grows large.
-- Everything else video needs already exists: generations.type allows 'video'
-- (20260923_sound_audio_type.sql) and generations.provider_job jsonb
-- (20260924_generations_provider_job.sql) holds the stage + queue handles.
create index if not exists idx_generations_pending_video
  on public.generations (user_id)
  where type = 'video' and status = 'pending';
