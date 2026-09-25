-- Yieno AI — async music jobs (submit-then-poll).
--
-- Standard Create Music takes ~89s and the request/response function limit is
-- 30s, so music generation is now split into "submit" (api/sound.js) and
-- "poll" (api/sound-status.js). provider_job holds the queue handle
-- ({ tier, requestId, statusUrl, responseUrl, cancelUrl }) returned by the
-- provider's submit call — kept server-side only, never sent to or accepted
-- from the client, so a user can't point the status endpoint at an arbitrary
-- URL. Null for every synchronous generation (images, TTS, sound effects).
alter table public.generations add column if not exists provider_job jsonb;
