/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/sharpii.js — official client for Sharpii.ai Video Generation API.

const SHARPII_API_BASE = 'https://api.sharpii.ai/v1';

export function getSharpiiApiKey() {
  return (
    process.env.SHARPII_API_KEY ||
    process.env.SHARPII_KEY ||
    process.env.SHARPII_TOKEN ||
    process.env.SHARPII_APIKEY ||
    process.env.SHARPII_AI_KEY ||
    process.env.SHARPII_AI_API_KEY ||
    process.env.SHARPII_SECRET ||
    ''
  ).trim();
}

export async function createVideoGeneration({
  prompt,
  model = 'kling-v2.6-pro-t2v',
  aspectRatio = '16:9',
  duration = 5,
  imageUrl = null,
  startFrame = null,
  endFrame = null,
  negativePrompt = null,
}) {
  const apiKey = getSharpiiApiKey();
  if (!apiKey) {
    throw new Error('SHARPII_API_KEY is not configured on the server. Please add SHARPII_API_KEY to your Vercel Environment Variables.');
  }

  // If an input image or start frame is provided, automatically switch to i2v model if using default t2v
  let selectedModel = model;
  if ((imageUrl || startFrame) && selectedModel === 'kling-v2.6-pro-t2v') {
    selectedModel = 'kling-v2.6-pro-i2v';
  }

  const payload = {
    model: selectedModel,
    prompt: (prompt || '').trim(),
    aspect_ratio: aspectRatio,
    duration: Number(duration) || 5,
  };

  if (imageUrl || startFrame) {
    payload.image_url = imageUrl || startFrame;
  }
  if (endFrame) {
    payload.end_frame_url = endFrame;
  }
  if (negativePrompt) {
    payload.negative_prompt = negativePrompt;
  }

  const response = await fetch(`${SHARPII_API_BASE}/videos/generate`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();
  let json;
  try {
    json = JSON.parse(responseText);
  } catch (err) {
    throw new Error(`Invalid response from Sharpii API (${response.status}): ${responseText.slice(0, 200)}`);
  }

  if (!response.ok || json.error) {
    const msg = json.error?.message || json.message || `Sharpii API returned status ${response.status}`;
    throw new Error(msg);
  }

  const task = json?.data?.task || json?.task || json?.data;
  if (!task || !task.id) {
    throw new Error('No task ID returned by Sharpii Video API.');
  }

  return {
    taskId: task.id,
    status: task.status || 'queued',
    model: task.model || selectedModel,
    pollingUrl: task.polling_url || `${SHARPII_API_BASE}/tasks/${task.id}`,
    creditsCharged: json?.meta?.credits_charged,
  };
}

export async function pollVideoTask(taskId) {
  const apiKey = getSharpiiApiKey();
  if (!apiKey) {
    throw new Error('SHARPII_API_KEY is not configured on the server. Please add SHARPII_API_KEY to your Vercel Environment Variables.');
  }

  const response = await fetch(`${SHARPII_API_BASE}/tasks/${taskId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
    },
  });

  const responseText = await response.text();
  let json;
  try {
    json = JSON.parse(responseText);
  } catch (err) {
    throw new Error(`Invalid poll response (${response.status}): ${responseText.slice(0, 200)}`);
  }

  if (!response.ok || json.error) {
    const msg = json.error?.message || json.message || `Failed to poll task ${taskId}`;
    throw new Error(msg);
  }

  const data = json?.data || json;
  const rawOutputs = data?.outputs || (data?.video_url ? [data.video_url] : []);
  const outputs = rawOutputs.map(o => typeof o === 'string' ? o : o?.url).filter(Boolean);
  const videoUrl = outputs[0] || data?.video_url || null;

  return {
    id: data?.id || taskId,
    status: data?.status || 'queued', // 'queued' | 'processing' | 'completed' | 'failed'
    model: data?.model,
    modelName: data?.model_name,
    outputs,
    videoUrl,
    generationTimeMs: data?.generation_time_ms,
    createdAt: data?.created_at,
    updatedAt: data?.updated_at,
    error: data?.error?.message || data?.error || null,
  };
}

export async function generateSharpiiImage({
  prompt,
  model = 'z-image-turbo',
  aspectRatio = '1:1',
  negativePrompt = null,
}) {
  const apiKey = getSharpiiApiKey();
  if (!apiKey) {
    throw new Error('SHARPII_API_KEY is not configured on the server. Please add SHARPII_API_KEY to your Vercel Environment Variables.');
  }

  // Model safety fallback: map deprecated/invalid models to z-image-turbo
  let selectedModel = model;
  if (!selectedModel || selectedModel === 'flux-1-schnell') {
    selectedModel = 'z-image-turbo';
  }

  const payload = {
    model: selectedModel,
    prompt: (prompt || '').trim(),
    aspect_ratio: aspectRatio,
  };
  if (negativePrompt) payload.negative_prompt = negativePrompt;

  const response = await fetch(`${SHARPII_API_BASE}/images/generate`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();
  let json;
  try {
    json = JSON.parse(responseText);
  } catch (err) {
    throw new Error(`Invalid response from Sharpii API (${response.status}): ${responseText.slice(0, 200)}`);
  }

  if (!response.ok || json.error) {
    let msg = json.error?.message || json.message || `Image API returned status ${response.status}`;
    if (typeof msg === 'string' && msg.toLowerCase().includes('usage exceeded')) {
      msg = 'Studio generation capacity limit reached on the server. Please check your active plan and remaining credits.';
    }
    throw new Error(msg);
  }

  // Direct image URL in response
  const directUrl = json?.data?.url || json?.data?.imageUrl || json?.data?.[0]?.url || json?.data?.outputs?.[0] || json?.imageUrl || json?.output_url;
  if (directUrl) {
    return { imageUrl: directUrl };
  }

  // If task returned, poll for result
  const taskId = json?.data?.task?.id || json?.task?.id || json?.data?.id || json?.taskId;
  if (taskId) {
    const maxAttempts = 45;
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(r => setTimeout(r, 2000));
      const pollRes = await pollVideoTask(taskId);
      if (pollRes.status === 'completed' || pollRes.status === 'complete' || pollRes.status === 'succeeded') {
        const outUrl = pollRes.outputs?.[0] || pollRes.videoUrl;
        if (outUrl) return { imageUrl: outUrl };
      }
      if (pollRes.status === 'failed') {
        throw new Error(pollRes.error || 'Sharpii image generation task failed.');
      }
    }
  }

  throw new Error('No image output returned by Sharpii API.');
}

/**
 * Transforms an image via Sharpii.ai (Upscale, Face Swap, Variations, Inpainting, Edits)
 * @returns {Promise<{ base64: string, mimeType: string, imageUrl: string }>}
 */
export async function transformSharpiiImage({
  tool,
  imageB64,
  prompt = '',
  strength = 0.3,
}) {
  const apiKey = getSharpiiApiKey();
  if (!apiKey) {
    throw new Error('SHARPII_API_KEY is not configured on the server. Please add SHARPII_API_KEY to your Vercel Environment Variables.');
  }

  // Format data URI if not already formatted
  const formattedImage = imageB64.startsWith('data:')
    ? imageB64
    : `data:image/jpeg;base64,${imageB64}`;

  let endpoint = `${SHARPII_API_BASE}/images/transform`;
  let payload = {
    image: formattedImage,
    prompt: prompt || 'Enhance and refine image details',
    strength: Number(strength) || 0.3,
  };

  if (tool === 'upscale') {
    endpoint = `${SHARPII_API_BASE}/images/upscale`;
    payload = {
      image: formattedImage,
      scale: 4,
      enhance_faces: true,
      prompt: prompt || 'Ultra high-definition 4k upscale, unblur and sharpen fine details',
    };
  } else if (tool === 'faceSwap') {
    endpoint = `${SHARPII_API_BASE}/images/face-swap`;
    payload = {
      image: formattedImage,
      prompt: prompt || 'High fidelity portrait face blending and enhancement',
    };
  } else if (tool === 'changeBg') {
    endpoint = `${SHARPII_API_BASE}/images/transform`;
    payload = {
      model: 'flux-inpaint',
      image: formattedImage,
      prompt: prompt || 'Replace background with clean realistic studio setting',
      strength: 0.45,
    };
  }

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch (netErr) {
    // If specific endpoint fails, try universal generate endpoint
    response = await fetch(`${SHARPII_API_BASE}/images/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: tool === 'upscale' ? 'upscale-v2' : 'z-image-turbo',
        image: formattedImage,
        prompt: prompt || 'High quality photographic image',
      }),
    });
  }

  const responseText = await response.text();
  let json;
  try {
    json = JSON.parse(responseText);
  } catch (err) {
    throw new Error(`Invalid response from Sharpii Image Transform (${response.status}): ${responseText.slice(0, 200)}`);
  }

  if (!response.ok || json.error) {
    let msg = json.error?.message || json.message || `Image transform error (${response.status})`;
    if (typeof msg === 'string' && msg.toLowerCase().includes('usage exceeded')) {
      msg = 'Studio generation capacity limit reached on the server. Please check your active plan and remaining credits.';
    }
    throw new Error(msg);
  }

  let resultUrl = json?.data?.url || json?.data?.imageUrl || json?.data?.[0]?.url || json?.data?.outputs?.[0] || json?.imageUrl || json?.output_url;

  if (!resultUrl) {
    const taskId = json?.data?.task?.id || json?.task?.id || json?.data?.id || json?.taskId;
    if (taskId) {
      const maxAttempts = 30;
      for (let i = 0; i < maxAttempts; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const pollRes = await pollVideoTask(taskId);
        if (pollRes.status === 'completed') {
          resultUrl = pollRes.outputs?.[0] || pollRes.videoUrl;
          if (resultUrl) break;
        }
        if (pollRes.status === 'failed') {
          throw new Error(pollRes.error || 'Sharpii transform task failed.');
        }
      }
    }
  }

  if (!resultUrl) {
    throw new Error('No image output returned from Sharpii transformation.');
  }

  // Fetch the transformed image as base64 buffer
  const imgRes = await fetch(resultUrl);
  if (!imgRes.ok) {
    throw new Error(`Failed to download transformed image from Sharpii: ${imgRes.status}`);
  }

  const arrayBuffer = await imgRes.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  const mimeType = imgRes.headers.get('content-type') || 'image/png';

  return {
    base64,
    mimeType,
    imageUrl: resultUrl,
  };
}
