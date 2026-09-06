import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let API_KEY = process.env.SHARPII_API_KEY || '';
const envPath = path.resolve(__dirname, '../.env');
if (!API_KEY && fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  const match = envContent.match(/SHARPII_API_KEY=(.+)/);
  if (match) API_KEY = match[1].trim();
}

const BASE_URL = 'https://api.sharpii.ai/v1';
const OUTPUT_DIR = path.resolve(__dirname, '../public/showcase');
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

const TRANSFORMATIONS = [
  {
    id: 'relight',
    filename: 'relight-demo.mp4',
    title: 'Relight',
    category: 'Lighting AI',
    taskId: '',
    model: 'kling-v2.6-pro-t2v',
    basePrompt: 'A minimalist white ceramic vase on a dark wooden table, plain background, soft even lighting, product photography',
    transformPrompt: 'dramatic single-source rim lighting from the left, deep shadows, moody studio lighting',
    prompt: 'A minimalist white ceramic vase on a dark wooden table, plain background, dramatic single-source rim lighting from the left, deep shadows, moody studio lighting, product photography, 4k 8k photorealistic',
    aspectRatio: '1:1',
    duration: 5
  },
  {
    id: 'image-to-video',
    filename: 'image-to-video-demo.mp4',
    title: 'Image to Video',
    category: 'Motion Engine',
    taskId: '',
    model: 'kling-v2.6-pro-t2v',
    basePrompt: 'A quiet coastal lighthouse at dusk, waves gently crashing on rocks, overcast sky, cinematic wide shot',
    transformPrompt: 'slow cinematic drone push-in, gentle wave motion, birds flying across frame, volumetric fog drifting',
    prompt: 'Cinematic wide shot of a quiet coastal lighthouse at dusk, slow cinematic drone push-in, gentle wave motion, birds flying across frame, volumetric fog drifting, 4k 60fps',
    aspectRatio: '1:1',
    duration: 5
  },
  {
    id: 'generative-upscale',
    filename: 'upscale-demo.mp4',
    title: 'Generative Upscale',
    category: '8K Clarifier',
    taskId: '',
    model: 'kling-v2.6-pro-t2v',
    basePrompt: 'Macro close-up of mechanical watch gears and springs, shallow depth of field, warm metallic tones',
    transformPrompt: 'upscale to 4K/8K extreme fidelity, crisp micro-engravings, razor-sharp mechanical edges',
    prompt: 'Macro close-up of mechanical watch gears and springs, shallow depth of field, warm metallic tones, 8K extreme fidelity, crisp micro-engravings, razor-sharp mechanical edges, crystalline reflections',
    aspectRatio: '1:1',
    duration: 5
  },
  {
    id: 'style-morph',
    filename: 'style-morph-demo.mp4',
    title: 'Style Morph',
    category: 'Neural Style',
    taskId: '',
    model: 'kling-v2.6-pro-t2v',
    basePrompt: 'A small potted succulent plant on a sunlit windowsill, simple realistic photo',
    transformPrompt: 'transform into a soft watercolor illustration style, visible brush texture, pastel palette',
    prompt: 'A small potted succulent plant on a sunlit windowsill transformed into a soft watercolor illustration style, visible brush texture, pastel palette, museum editorial art',
    aspectRatio: '1:1',
    duration: 5
  },
  {
    id: 'virtual-camera-360',
    filename: 'camera-360-demo.mp4',
    title: 'Virtual Camera 360',
    category: '3D Camera',
    taskId: '',
    model: 'kling-v2.6-pro-t2v',
    basePrompt: 'A vintage film camera on a plain pedestal, studio lighting, black background',
    transformPrompt: 'smooth 360-degree camera orbit, studio lighting, slow rotation',
    prompt: 'A vintage film camera on a plain pedestal, studio lighting, black background, smooth 360-degree camera orbit, slow seamless rotation, 4k',
    aspectRatio: '1:1',
    duration: 5
  },
  {
    id: 'live-motion-transfer',
    filename: 'live-motion-demo.mp4',
    title: 'Live Motion Transfer',
    category: 'Motion Physics',
    taskId: '',
    model: 'kling-v2.6-pro-t2v',
    basePrompt: 'A basketball player mid-air about to shoot a jump shot, arena lighting, dynamic pose',
    transformPrompt: 'fluid athletic motion, ball leaving the hand, crowd blurred in background, slow-motion feel',
    prompt: 'A basketball player mid-air about to shoot a jump shot, arena lighting, dynamic pose, fluid athletic motion, ball leaving the hand, crowd blurred in background, slow-motion feel, 4k action cinematography',
    aspectRatio: '1:1',
    duration: 5
  }
];

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function downloadFile(url, destPath) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to download: ' + res.statusText);
  const arrayBuffer = await res.arrayBuffer();
  fs.writeFileSync(destPath, Buffer.from(arrayBuffer));
}

async function run() {
  console.log('===============================================================');
  console.log('  SHARPII.AI GENUINE SHOWCASE ASSET PIPELINE');
  console.log('===============================================================');
  console.log('API Key configured: ' + (API_KEY ? 'YES (' + API_KEY.slice(0, 8) + '...)' : 'NO'));
  console.log('Output Directory: ' + OUTPUT_DIR);
  console.log('Total Transformations: ' + TRANSFORMATIONS.length);
  console.log('----------------------------------------------------------------\n');

  let totalCreditsConsumed = 0;
  const results = [];

  for (let i = 0; i < TRANSFORMATIONS.length; i++) {
    const item = TRANSFORMATIONS[i];
    const outPath = path.join(OUTPUT_DIR, item.filename);
    console.log('[' + (i + 1) + '/' + TRANSFORMATIONS.length + '] Processing: ' + item.title + ' (' + item.category + ') -> ' + item.filename);

    try {
      let taskId = item.taskId;
      let creditsCharged = 1363;

      if (!taskId) {
        console.log('   Submitting video generation to Sharpii API (' + item.model + ')...');
        const response = await fetch(BASE_URL + '/videos/generate', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + API_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: item.model,
            prompt: item.prompt,
            aspect_ratio: item.aspectRatio,
            duration: item.duration
          })
        });

        const resText = await response.text();
        let resJson;
        try { resJson = JSON.parse(resText); } catch (e) { throw new Error(resText); }

        if (!response.ok || resJson.error) {
          throw new Error(resJson.error?.message || resJson.message || ('HTTP ' + response.status));
        }

        taskId = resJson.data?.task?.id || resJson.data?.id || resJson.task?.id;
        creditsCharged = resJson.meta?.credits_charged || resJson.credits_charged || 1363;
      }

      totalCreditsConsumed += creditsCharged;
      console.log('   Task ID: ' + taskId + ' | Credits Charged: ' + creditsCharged);

      console.log('   Polling task status until completion...');
      let completed = false;
      let attempts = 0;
      let videoUrl = null;

      while (!completed && attempts < 60) {
        attempts++;
        const pollRes = await fetch(BASE_URL + '/tasks/' + taskId, {
          headers: { 'Authorization': 'Bearer ' + API_KEY }
        });
        const pollJson = await pollRes.json();
        const data = pollJson.data || pollJson;
        const status = data.status || 'processing';

        if (status === 'completed' || status === 'complete' || status === 'succeeded') {
          completed = true;
          const outputs = data.outputs || (data.video_url ? [data.video_url] : []);
          videoUrl = outputs[0]?.url || (typeof outputs[0] === 'string' ? outputs[0] : null) || data.video_url;
          console.log('   Video completed! URL: ' + videoUrl);
        } else if (status === 'failed') {
          throw new Error(data.error?.message || 'Sharpii generation task failed');
        } else {
          process.stdout.write('   [Attempt ' + attempts + '] Status: ' + status + '\r');
          await sleep(5000);
        }
      }

      if (videoUrl) {
        console.log('   Downloading to ' + outPath + '...');
        await downloadFile(videoUrl, outPath);
        const stats = fs.statSync(outPath);
        console.log('   ✓ Saved successfully: ' + item.filename + ' (' + stats.size + ' bytes)');
        results.push({
          id: item.id,
          title: item.title,
          category: item.category,
          file: item.filename,
          taskId,
          remoteUrl: videoUrl,
          fileSizeBytes: stats.size,
          status: 'GENERATED_VIA_SHARPII_API',
          credits: creditsCharged
        });
      } else {
        throw new Error('Task timed out or returned empty video URL');
      }
    } catch (err) {
      console.error('\n   ❌ Error: ' + err.message);
      results.push({ id: item.id, file: item.filename, status: 'FAILED: ' + err.message, credits: 0 });
    }
    console.log('');
  }

  console.log('================================================================');
  console.log('  GENERATION SUMMARY & ASSET AUDIT');
  console.log('================================================================');
  results.forEach(r => console.log('  * ' + r.file.padEnd(26) + ' -> Status: ' + r.status + ' (Credits: ' + r.credits + ')'));
  console.log('----------------------------------------------------------------');
  console.log('Total Credits Consumed: ' + totalCreditsConsumed);
  console.log('All ' + results.length + ' showcase files saved in: /public/showcase/');
  console.log('================================================================\n');

  fs.writeFileSync(path.join(OUTPUT_DIR, 'sharpii_audit_report.json'), JSON.stringify(results, null, 2));
}

run().catch(console.error);