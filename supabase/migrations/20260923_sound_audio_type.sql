-- Yieno AI — Sound section (Create Music, Text to Speech, Sound Effects).
--
-- generations.type was hard-constrained to ('image', 'video') — Sound
-- generations (music/speech/sound-effect clips) need a third value. Adding
-- 'audio' rather than three separate values ('music', 'speech', 'sfx') since
-- the column already distinguishes broad media kind, not specific tool; the
-- specific tool is recoverable from the `prompt`/generation context the same
-- way image edit tools (changeBg, upscale, ...) already share type='image'.
alter table public.generations drop constraint if exists generations_type_check;
alter table public.generations add constraint generations_type_check
  check (type in ('image', 'video', 'audio'));
