/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/kie.js — Kie.ai API client for high-resolution Image Generation (Flux 2 Pro).
const KIE_BASE_URL = 'https://api.kie.ai';

function getKieApiKey() {
  return process.env.KIE_AI_API_KEY || '4f134af51b054c92b4f2e45cdbcb0e02';
}

function normalizeAspectRatio(ratio = '1:1') {
  const allowed = ['1:1', '16:9', '9:16', '4:3', '3:4', '2:3', '3:2'];
  return allowed.includes(ratio) ? ratio : '1:1';
}

/**
 * Submits an image generation task to Kie.ai
 */
export async function createKieImageTask(model = 'flux-2/pro-text-to-image', input = {}) {
  const apiKey = getKieApiKey();
  if (!apiKey) {
    throw new Error('KIE_AI_API_KEY is not configured');
  }

  const response = await fetch(`${KIE_BASE_URL}/api/v1/jobs/createTask`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model, input }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Kie.ai createTask failed (${response.status}): ${errText}`);
  }

  const resJson = await response.json();
  if (resJson.code !== 200 || !resJson.data?.taskId) {
    throw new Error(resJson.msg || 'Kie.ai image task creation failed');
  }

  return resJson.data.taskId;
}

/**
 * Polls status of a Kie.ai task by taskId.
 */
export async function getKieTaskRecord(taskId) {
  const apiKey = getKieApiKey();
  if (!apiKey) {
    throw new Error('KIE_AI_API_KEY is not configured');
  }

  const response = await fetch(`${KIE_BASE_URL}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
    },
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Kie.ai recordInfo failed (${response.status}): ${errText}`);
  }

  const resJson = await response.json();
  if (resJson.code !== 200 || !resJson.data) {
    throw new Error(resJson.msg || 'Failed to fetch task record');
  }

  const data = resJson.data;
  let parsedUrls = [];

  if (Array.isArray(data.resultUrls) && data.resultUrls.length > 0) {
    parsedUrls = data.resultUrls;
  } else if (data.resultJson) {
    try {
      const parsed = JSON.parse(data.resultJson);
      if (Array.isArray(parsed.resultUrls)) parsedUrls = parsed.resultUrls;
      else if (parsed.url) parsedUrls = [parsed.url];
      else if (parsed.image_url) parsedUrls = [parsed.image_url];
    } catch {
      // ignore
    }
  }

  return {
    taskId: data.taskId,
    state: data.state, // 'waiting' | 'queuing' | 'generating' | 'success' | 'fail'
    resultUrls: parsedUrls,
    failCode: data.failCode,
    failMsg: data.failMsg,
  };
}

/**
 * Generates an image synchronously via Kie.ai Flux 2 Pro.
 */
export async function generateKieImage({
  prompt,
  aspectRatio = '1:1',
  resolution = '1K',
  model = 'flux-2/pro-text-to-image',
  maxWaitMs = 60000,
}) {
  const normalizedAspect = normalizeAspectRatio(aspectRatio);

  const taskId = await createKieImageTask(model, {
    prompt,
    aspect_ratio: normalizedAspect,
    resolution: resolution || '1K',
    nsfw_checker: false,
  });

  const startTime = Date.now();
  const pollIntervalMs = 2000;

  while (Date.now() - startTime < maxWaitMs) {
    await new Promise((r) => setTimeout(r, pollIntervalMs));
    const record = await getKieTaskRecord(taskId);

    if (record.state === 'success') {
      const imageUrl = record.resultUrls[0];
      if (!imageUrl) {
        throw new Error('Image generation succeeded but no output URL returned.');
      }
      return {
        imageUrl,
        resultUrls: record.resultUrls,
        taskId,
      };
    }

    if (record.state === 'fail') {
      throw new Error(record.failMsg || 'Kie.ai image generation task failed.');
    }
  }

  throw new Error('Image generation timed out while waiting for neural synthesis.');
}
