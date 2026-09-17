import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Environment-only — no hardcoded fallback. A default credential sitting in
// source (even a "just for dev scripts" one) is a real, live secret exposed
// to anyone with repo access; failing loudly here is the correct behavior,
// not an inconvenience.
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error(
    'Missing required environment variables: ' +
    [!supabaseUrl && 'SUPABASE_URL', !supabaseKey && 'SUPABASE_SERVICE_KEY'].filter(Boolean).join(', ') +
    '. Run with `node --env-file=.env scripts/sync_showcase_to_supabase.js` (or otherwise ensure these are set) — refusing to run with a hardcoded fallback credential.'
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const BUCKET = 'generations';

const SHOWCASE_DIR = path.resolve(__dirname, '../videos/showcase');

async function syncVideos() {
  if (!fs.existsSync(SHOWCASE_DIR)) {
    console.log('No showcase videos directory yet.');
    return;
  }

  const files = fs.readdirSync(SHOWCASE_DIR).filter(f => f.endsWith('.mp4'));
  console.log(`Found ${files.length} showcase video files to sync with Supabase Storage.`);

  for (const file of files) {
    const filePath = path.join(SHOWCASE_DIR, file);
    const key = `showcase/${file}`;
    const fileBuffer = fs.readFileSync(filePath);

    console.log(`Uploading ${file} (${(fileBuffer.length / 1024 / 1024).toFixed(2)} MB) to Supabase ${BUCKET}/${key}...`);
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .upload(key, fileBuffer, {
        contentType: 'video/mp4',
        upsert: true
      });

    if (error) {
      console.warn(` Supabase upload note for ${file}: ${error.message}`);
    } else {
      const { data: pubData } = supabase.storage.from(BUCKET).getPublicUrl(key);
      console.log(` Supabase Public CDN URL: ${pubData.publicUrl}`);
    }
  }

  console.log('Sync complete!');
}

syncVideos().catch(console.error);
