/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/sharpii.js — official client for Sharpii.ai Video Generation API.

const SHARPII_API_BASE = 'https://api.sharpii.ai/v1';

export async function createVideoGeneration({
  prompt,
  model = 'kling-v2.6-pro-t2v',
  aspectRatio = '16:9',
  duration = 5,
}) {
  const apiKey = process.env.SHARPII_API_KEY;
  if (!apiKey) {
    throw new Error('SHARPII_API_KEY is not configured on the server.');
  }

  const payload = {
    model,
    prompt: prompt.trim(),
    aspect_ratio: aspectRatio,
    duration: Number(duration) || 5,
  };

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

  const task = json?.data?.task;
  if (!task || !task.id) {
    throw new Error('No task ID returned by Sharpii Video API.');
  }

  return {
    taskId: task.id,
    status: task.status || 'queued',
    model: task.model,
    pollingUrl: task.polling_url || `${SHARPII_API_BASE}/tasks/${task.id}`,
    creditsCharged: json?.meta?.credits_charged,
  };
}

export async function pollVideoTask(taskId) {
  const apiKey = process.env.SHARPII_API_KEY;
  if (!apiKey) {
    throw new Error('SHARPII_API_KEY is not configured on the server.');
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

  const rawOutputs = data?.outputs || [];
  const outputs = rawOutputs.map(o => typeof o === 'string' ? o : o?.url).filter(Boolean);
  const videoUrl = outputs[0] || null;

  return {
    id: data?.id || taskId,
    status: data?.status, // 'queued' | 'processing' | 'completed' | 'failed'
    model: data?.model,
    modelName: data?.model_name,
    outputs,
    videoUrl,
    generationTimeMs: data?.generation_time_ms,
    createdAt: data?.created_at,
    updatedAt: data?.updated_at,
    error: data?.error || null,
  };
}
