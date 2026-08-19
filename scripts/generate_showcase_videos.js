import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_KEY = process.env.SHARPII_API_KEY || '';
const BASE_URL = 'https://api.sharpii.ai/v1';

const OUTPUT_DIR = path.resolve(__dirname, '../videos/showcase');
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// 11 high-impact showcase video concepts
const SHOWCASE_VIDEOS = [
  {
    id: 'video_01_tokyo_drone',
    title: 'Neo Tokyo Rain',
    category: 'Cinematic Drone',
    aspectRatio: '16:9',
    duration: 5,
    prompt: 'Cinematic drone shot flying through neo-Tokyo streets at night, vibrant neon reflections on rain-slicked asphalt, 4k ultra-detailed volumetric lighting',
    cameraMotion: 'FPV Drone Forward',
    model: 'kling-v2.6-pro-t2v',
    existingTaskId: '5e2f2053-15e3-4133-87a9-f01805f467ef'
  },
  {
    id: 'video_02_sneaker_orbit',
    title: 'Cyberpunk Sneaker 360',
    category: 'Product Studio',
    aspectRatio: '1:1',
    duration: 5,
    prompt: '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass, studio lighting, hyperrealistic 8k',
    cameraMotion: '360 Orbit',
    model: 'kling-v2.6-pro-t2v',
    existingTaskId: '060c50d7-c7be-4004-b396-e9c490c85630'
  },
  {
    id: 'video_03_cyberpunk_portrait',
    title: 'Neon Nomad Portrait',
    category: 'Character Close-up',
    aspectRatio: '9:16',
    duration: 5,
    prompt: 'Close-up cinematic portrait of a cyberpunk wanderer in rain, neon glowing cybernetic ocular implants, shallow depth of field, anamorphic bokeh, 4k photoreal',
    cameraMotion: 'Slow Zoom-In',
    model: 'kling-v2.6-pro-t2v'
  },
  {
    id: 'video_04_lava_macro',
    title: 'Obsidian Lava 120fps',
    category: 'Macro Nature',
    aspectRatio: '16:9',
    duration: 5,
    prompt: 'Ultra-macro 120fps slow-motion of glowing molten volcanic gold and obsidian lava cooling and fracturing, high-contrast embers, 8k documentary quality',
    cameraMotion: 'Macro Pan',
    model: 'kling-v2.6-pro-t2v'
  },
  {
    id: 'video_05_paris_runway',
    title: 'Paris Grand Palais Runway',
    category: 'Fashion & Editorial',
    aspectRatio: '9:16',
    duration: 5,
    prompt: 'Haute couture high fashion runway show in Paris Grand Palais, models walking in iridescent flowing silk robes, cinematic strobe lighting, 4k slow motion',
    cameraMotion: 'Tracking Shot',
    model: 'kling-v2.6-pro-t2v'
  },
  {
    id: 'video_06_flame_burger',
    title: 'Smoked Wagyu Flame Grill',
    category: 'Culinary Macro',
    aspectRatio: '1:1',
    duration: 5,
    prompt: 'Gourmet juicy wagyu burger with melted smoked cheddar, slow motion open-fire flame grilling with sizzling juices, luxury food commercial style, 4k',
    cameraMotion: 'Close-Up Sizzle',
    model: 'kling-v2.6-pro-t2v'
  },
  {
    id: 'video_07_alpine_villa',
    title: 'Swiss Alpine Glass Villa',
    category: 'Architecture',
    aspectRatio: '16:9',
    duration: 5,
    prompt: 'Architectural drone sweep over a minimalist glass luxury villa on a snow-covered Swiss mountain cliff during golden hour sunset, photorealistic 8k',
    cameraMotion: 'Drone Crane Sweep',
    model: 'kling-v2.6-pro-t2v'
  },
  {
    id: 'video_08_hypercar_drift',
    title: 'Apex Hypercar Wet Drift',
    category: 'Action & Automotive',
    aspectRatio: '16:9',
    duration: 5,
    prompt: 'Hypercar drifting around a wet mountain hairpin turn at sunset, tire smoke, sparks flying, motion blur, cinematic 4k action film cinematography',
    cameraMotion: 'High-Speed Chase Cam',
    model: 'kling-v2.6-pro-t2v'
  },
  {
    id: 'video_09_anime_samurai',
    title: 'Thunderstorm Ronin',
    category: 'Stylized & Anime',
    aspectRatio: '16:9',
    duration: 5,
    prompt: 'Epic anime style battle-ready samurai standing in bamboo forest under thunderstorm, cherry blossom petals flying, lightning flashes, 4k cinematic',
    cameraMotion: 'Dynamic Low Angle',
    model: 'kling-v2.6-pro-t2v'
  },
  {
    id: 'video_10_crystal_coral',
    title: 'Bioluminescent Abyss',
    category: 'Wildlife & Nature',
    aspectRatio: '16:9',
    duration: 5,
    prompt: 'Bioluminescent underwater coral reef with glowing neon manta rays and crystal jellyfish swimming in ultra clear deep ocean, National Geographic 8k',
    cameraMotion: 'Underwater Glide',
    model: 'kling-v2.6-pro-t2v'
  },
  {
    id: 'video_11_espresso_pour',
    title: 'Golden Velvet Crema',
    category: 'Commercial & Product',
    aspectRatio: '1:1',
    duration: 5,
    prompt: 'Cinematic macro slow motion of thick golden espresso pouring into transparent crystal glass with creamy crema layer forming, cafe commercial 4k',
    cameraMotion: 'Macro Static Drop',
    model: 'kling-v2.6-pro-t2v'
  }
];

async function pollTask(taskId) {
  console.log(`Polling task ${taskId}...`);
  let attempts = 0;
  while (attempts < 60) {
    attempts++;
    const res = await fetch(`${BASE_URL}/tasks/${taskId}`, {
      headers: { 'Authorization': `Bearer ${API_KEY}` }
    });
    const json = await res.json();
    const task = json?.data;
    console.log(`  [${taskId.slice(0, 8)}] Attempt ${attempts}: ${task?.status}`);

    if (task?.status === 'completed') {
      return task;
    }
    if (task?.status === 'failed') {
      throw new Error(`Task failed: ${task?.error || 'Unknown error'}`);
    }
    await new Promise(r => setTimeout(r, 6000));
  }
  throw new Error(`Task ${taskId} timed out after 6 minutes`);
}

async function downloadFile(url, targetPath) {
  console.log(`Downloading ${url} -> ${targetPath}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed with status ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(targetPath, buffer);
  console.log(`Saved ${(buffer.length / 1024 / 1024).toFixed(2)} MB to ${targetPath}`);
}

async function generateVideoItem(item, index, total) {
  const localFilename = `${item.id}.mp4`;
  const localFilePath = path.join(OUTPUT_DIR, localFilename);

  // If already downloaded and valid file (>10KB), skip regeneration
  if (fs.existsSync(localFilePath) && fs.statSync(localFilePath).size > 10000) {
    console.log(`✨ [${index + 1}/${total}] Skipping "${item.title}" — already exists on disk.`);
    return {
      ...item,
      localUrl: `/videos/showcase/${localFilename}`,
      status: 'completed'
    };
  }

  console.log(`\n========================================`);
  console.log(`[${index + 1}/${total}] Generating: "${item.title}" (${item.aspectRatio})`);
  console.log(`Prompt: "${item.prompt}"`);

  let taskId = item.existingTaskId;
  if (!taskId) {
    const payload = {
      model: item.model || 'kling-v2.6-pro-t2v',
      prompt: item.prompt,
      aspect_ratio: item.aspectRatio,
      duration: item.duration
    };

    const res = await fetch(`${BASE_URL}/videos/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const json = await res.json();
    if (!res.ok || json.error) {
      console.error(`❌ API Error on ${item.id}:`, json);
      throw new Error(json.error?.message || `API error ${res.status}`);
    }

    taskId = json?.data?.task?.id;
    console.log(` Task submitted! ID: ${taskId}, Credits: ${json?.meta?.credits_charged}`);
  } else {
    console.log(`ℹ️ Reusing active/completed task: ${taskId}`);
  }

  const completedTask = await pollTask(taskId);
  const rawOutput = completedTask?.outputs?.[0];
  const videoUrl = typeof rawOutput === 'string' ? rawOutput : (rawOutput?.url || null);

  if (!videoUrl) {
    throw new Error(`No output video URL found for task ${taskId}: ${JSON.stringify(completedTask?.outputs)}`);
  }

  await downloadFile(videoUrl, localFilePath);

  return {
    ...item,
    taskId,
    remoteUrl: videoUrl,
    localUrl: `/videos/showcase/${localFilename}`,
    credits: completedTask?.credits_charged || 1363,
    generationTimeMs: completedTask?.generation_time_ms,
    generatedAt: new Date().toISOString()
  };
}

async function runBatch() {
  console.log(`Starting Batch Generation of ${SHOWCASE_VIDEOS.length} real showcase videos...`);
  const manifest = [];

  for (let i = 0; i < SHOWCASE_VIDEOS.length; i++) {
    const item = SHOWCASE_VIDEOS[i];
    try {
      const result = await generateVideoItem(item, i, SHOWCASE_VIDEOS.length);
      manifest.push(result);
      // Save incremental manifest
      fs.writeFileSync(
        path.join(OUTPUT_DIR, 'showcase_manifest.json'),
        JSON.stringify(manifest, null, 2)
      );
      console.log(` Incremental manifest saved (${manifest.length} videos complete).`);
    } catch (err) {
      console.error(`❌ Error generating ${item.title}:`, err.message);
    }
  }

  console.log(`\n🎉 All ${manifest.length} videos processed!`);
}

runBatch().catch(console.error);
