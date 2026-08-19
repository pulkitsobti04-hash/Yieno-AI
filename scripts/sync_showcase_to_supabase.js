import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read .env if needed
const supabaseUrl = process.env.SUPABASE_URL || 'https://qyfpumfwdnbsqxvtdnya.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF5ZnB1bWZ3ZG5ic3F4dnRkbnlhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4MzE0MDgxOCwiZXhwIjoyMDk4NzE2ODE4fQ.5hJRYRyUIe8tk9hw1Zwad8JVObmjyOCU0Brue_i17q4';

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
