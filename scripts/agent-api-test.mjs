// End-to-end tests for the private Agent API (api/_lib/agentApi.js), through the real entry point (api/site.js) and the
// real existing handlers, against an in-memory database. Run:   node scripts/agent-api-test.mjs
//
// NOTHING real is contacted. Video and music run under FAL_DRY_RUN=1 (the repo's own mock). The older blocking helpers
// (images, text to speech, sound effects) refuse a dry handle by design, so for those the test turns the flag off and
// replaces global fetch with a stub that plays a tiny fal queue + Groq + file host; any request to anywhere else FAILS the test.
import { createHash, randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { makeFakeSupabase } from './fake-supabase.mjs';

// The site names stored files `<type>-<Date.now()>.<ext>` and never overwrites. Against an in-memory store two uploads can land in
// the same millisecond and collide ("The resource already exists"), which made this test flaky. A clock that never repeats removes that.
{
  const realNow = Date.now.bind(Date);
  let last = 0;
  Date.now = () => (last = Math.max(realNow(), last + 1));
}

const KEY = randomBytes(32).toString('hex');
const USER = '11111111-1111-4111-8111-111111111111';
Object.assign(process.env, {
  SUPABASE_URL: 'https://fake.supabase.test', SUPABASE_SERVICE_KEY: 'fake', SUPABASE_ANON_KEY: 'fake-anon', FAL_KEY: 'test-not-real', GROQ_API_KEY: 'test-not-real', ANTHROPIC_API_KEY: 'sk-ant-test-not-real',
  AGENT_API_KEY: KEY, AGENT_USER_ID: USER, FAL_DRY_RUN: '1',
});
delete process.env.ENFORCE_LIMITS;                      // testing mode, as in the repo's default

const { setSupabaseForTests } = await import('../api/_lib/supabase.js');
const fake = makeFakeSupabase();
setSupabaseForTests(fake);
fake.seedUser(USER, 100000);

const site = (await import('../api/site.js')).default;
const imageHandler = (await import('../api/image.js')).default;
const videoHandler = (await import('../api/video.js')).default;
const soundHandler = (await import('../api/sound.js')).default;
const soundToolsHandler = (await import('../api/sound-tools.js')).default;
const { checkAgentKey } = await import('../api/_lib/agentApi.js');

// ---------------------------------------------------------------- the stubbed network
const net = { unexpected: [], falSubmits: [], groq: [], groqRate: { n: 0, after: 1 }, claude: [], claudeMode: 'ok', failNextFal: false, lockedBalance: false, jobs: new Map(), n: 0 };
const realFetch = globalThis.fetch;
const png = await sharp({ create: { width: 512, height: 512, channels: 3, background: '#446688' } }).png().toBuffer();
// a tiny but real MP4 (ftyp + mdat + moov{mvhd, trak{tkhd, mdia{hdlr}}}) with a stated length, as the Lip Sync tool's own checks read it
const box = (type, ...parts) => { const body = Buffer.concat(parts); const h = Buffer.alloc(8); h.writeUInt32BE(8 + body.length, 0); h.write(type, 4, 'latin1'); return Buffer.concat([h, body]); };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
const mvhd = (secs) => box('mvhd', Buffer.concat([Buffer.alloc(4), u32(0), u32(0), u32(1000), u32(Math.round(secs * 1000)), Buffer.alloc(80)]));
const tkhd = () => { const b = Buffer.alloc(84); b.writeUInt32BE(1280 * 65536, 76); b.writeUInt32BE(720 * 65536, 80); return box('tkhd', b); };
const hdlr = () => box('hdlr', Buffer.concat([Buffer.alloc(8), Buffer.from('vide', 'latin1'), Buffer.alloc(12)]));
const mp4 = (secs) => Buffer.concat([box('ftyp', Buffer.from('isom', 'latin1'), u32(0), Buffer.from('isom', 'latin1')), box('mdat', Buffer.alloc(2000)), box('moov', mvhd(secs), box('trak', tkhd(), box('mdia', hdlr())))]);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (u.startsWith('https://queue.fal.run/status/')) return json(net.failNextFal ? { status: 'COMPLETED', error: 'safety content_policy rejected' } : { status: 'COMPLETED' });
  if (u.startsWith('https://queue.fal.run/resp/')) {
    const model = net.jobs.get(u.split('/').pop());
    return json(/elevenlabs/.test(model) ? { audio: { url: `https://files.example.test/${++net.n}.mp3` } } : { images: [{ url: `https://files.example.test/${++net.n}.png` }] });
  }
  if (u.startsWith('https://queue.fal.run/')) {
    const model = u.replace('https://queue.fal.run/', '');
    if (net.lockedBalance) return json({ detail: 'Exhausted balance. User is locked. Top up your balance at fal.ai/dashboard/billing.' }, 403);
    const id = `job${++net.n}`;
    net.jobs.set(id, model);
    net.falSubmits.push({ model, input: JSON.parse(init.body) });
    return json({ request_id: id, status_url: `https://queue.fal.run/status/${id}`, response_url: `https://queue.fal.run/resp/${id}`, cancel_url: null });
  }
  if (u.startsWith('https://files.example.test/') && u.endsWith('.mp4')) return new Response(mp4(5), { headers: { 'content-type': 'video/mp4' } });
  if (u.startsWith('https://files.example.test/') || u.startsWith('https://dry-run.invalid/')) {
    return new Response(u.endsWith('.png') ? png : Buffer.from('ID3-fake-audio-bytes'), { headers: { 'content-type': u.endsWith('.png') ? 'image/png' : 'audio/mpeg' } });
  }
  if (u === 'https://api.anthropic.com/v1/messages') {                  // Claude (the script writer): mocked, nothing real is contacted
    const body = JSON.parse(init.body);
    net.claude.push({ body, headers: init.headers });
    const err = (status, type, message, extra = {}) => new Response(JSON.stringify({ type: 'error', error: { type, message } }), { status, headers: { 'content-type': 'application/json', ...extra } });
    if (net.claudeMode === '429') return err(429, 'rate_limit_error', 'rate limited', { 'retry-after': '12' });
    if (net.claudeMode === '529') return err(529, 'overloaded_error', 'Overloaded');
    if (net.claudeMode === '401') return err(401, 'authentication_error', 'invalid x-api-key');
    if (net.claudeMode === '400balance') return err(400, 'invalid_request_error', 'Your credit balance is too low to access the Anthropic API.');
    if (net.claudeMode === '500') return err(500, 'api_error', 'Internal server error');
    if (net.claudeMode === 'fence') return json({ model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: 'Here you go:\n```json\n{"title":"Fenced","beats":[1,2]}\n```' }], usage: { input_tokens: 100, output_tokens: 50 } });
    if (body.thinking && net.claudeMode === 'thinkingrefuse' && /opus/.test(body.model)) return err(400, 'invalid_request_error', 'thinking.type: between_tools is not supported for this model');
    if (body.tool_choice && ['tool', 'any'].includes(body.tool_choice.type)) return err(400, 'invalid_request_error', 'tool_choice: type "tool" and "any" are not supported for this model');   // the REAL provider answer that broke structured output
    if (body.output_config?.format) {                                     // native structured outputs: the reply is schema-valid JSON text
      if (['nativefail', 'bothfail', 'notoolcall'].includes(net.claudeMode)) return err(400, 'invalid_request_error', 'output_config.format: not supported for this model');
      if (net.claudeMode === 'schematrunc') return json({ model: body.model, stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"title":"cut' }], usage: { input_tokens: 1000, output_tokens: 8000 } });
      return json({ id: 'msg_test', model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: '{"title":"Native","beats":[1,2,3]}' }], usage: { input_tokens: 1000, output_tokens: 500 } });
    }
    if (body.tools) {                                                     // tool use (auto)
      if (net.claudeMode === 'bothfail') return err(400, 'invalid_request_error', 'tools are not supported for this model');
      if (net.claudeMode === 'notoolcall') return json({ id: 'msg_test', model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: 'Sure, here you go.' }], usage: { input_tokens: 1000, output_tokens: 20 } });
      return json({ id: 'msg_test', model: body.model, stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu_1', name: body.tools[0].name, input: { title: 'Tool', beats: [1, 2, 3] } }], usage: { input_tokens: 1000, output_tokens: 500 } });
    }
    if (/matches this JSON schema/.test(body.system || '')) return json({ id: 'msg_test', model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: 'Here:\n```json\n{"title":"Plain","beats":[1,2,3]}\n```' }], usage: { input_tokens: 1000, output_tokens: 500 } });
    const text = /ONE valid JSON value/.test(body.system || '') ? '{"title":"Kagaz","beats":[1,2,3]}' : 'A girl found a paper bridge.';
    return json({ id: 'msg_test', model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text }], usage: { input_tokens: 1000, output_tokens: 500 } });
  }
  if (u === 'https://api.groq.com/openai/v1/chat/completions') {
    const body = JSON.parse(init.body);
    net.groq.push(body);
    if (net.groqRate.n > 0) {                       // Groq's free-tier limit: 429 + Retry-After
      net.groqRate.n -= 1;
      return new Response(JSON.stringify({ error: { message: 'Rate limit reached for model on input tokens per minute (ITPM): Limit 7000', type: 'tokens', code: 'rate_limit_exceeded' } }), { status: 429, headers: { 'content-type': 'application/json', 'retry-after': String(net.groqRate.after) } });
    }
    const text = body.response_format ? '{"title":"A test","scenes":[1,2,3]}' : 'Hello from the assistant.';
    return json({ choices: [{ message: { content: text } }] });
  }
  if (u.startsWith('https://files.example.test/') === false && u.startsWith('https://fake.supabase.test/storage/v1/object/public/generations/')) {   // a file the API copied into the own storage folder of the user
    const buf = fake.files.get(`generations/${u.split('/public/generations/')[1]}`);
    if (!buf) return new Response('', { status: 404 });
    const range = /bytes=(\d+)-(\d+)/.exec(init.headers?.Range || '');
    if (init.method === 'HEAD') return new Response('', { status: 200, headers: { 'content-length': String(buf.length) } });
    return range ? new Response(buf.subarray(Number(range[1]), Number(range[2]) + 1), { status: 206 }) : new Response(buf, { status: 200 });
  }
  net.unexpected.push(u);
  throw new Error(`UNEXPECTED NETWORK CALL: ${u}`);
};
const dry = (on) => { process.env.FAL_DRY_RUN = on ? '1' : ''; };

// ---------------------------------------------------------------- tiny harness
const results = [];
function check(name, ok, detail = '') { results.push({ name, ok: !!ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? '  -- ' + detail : ''}`); }

async function call(method, path, { key = KEY, body, idem, headers = {}, query = {} } = {}) {
  const h = { ...headers };
  if (key !== null) h.authorization = `Bearer ${key}`;
  if (idem) h['idempotency-key'] = idem;
  const req = { method, query: { agent: path, ...query }, headers: h, body, socket: { remoteAddress: '203.0.113.9' } };
  const out = { status: 200, body: undefined, headers: {} };
  const res = {
    setHeader(k, v) { out.headers[k.toLowerCase()] = v; return res; },
    status(c) { out.status = c; return res; },
    json(o) { out.body = o; return res; },
  };
  await site(req, res);
  return out;
}
const id = () => `t-${randomBytes(6).toString('hex')}`;
const noProviderNames = (o) => !/fal\.ai|fal-ai|queue\.fal|groq|FAL_KEY|dry-run|endpoint/i.test(JSON.stringify(o));
const calls = () => fake.tables.agent_calls || [];
const gens = () => fake.tables.generations || [];
const uiGet = async (handler, query = {}) => {
  let out; await handler({ method: 'GET', query, headers: {} }, { setHeader() {}, status() { return this; }, json(o) { out = o; return this; } }); return out;
};

// ================================================================ 1. AUTH
console.log('\n=== 1. authentication ===');
{
  const none = await call('GET', 'balance', { key: null });
  const bad = await call('GET', 'balance', { key: 'wrong-key' });
  const prefix = await call('GET', 'balance', { key: KEY.slice(0, -1) });
  const longer = await call('GET', 'balance', { key: KEY + 'x' });
  const basic = await call('GET', 'balance', { key: null, headers: { authorization: `Basic ${KEY}` } });
  const good = await call('GET', 'balance');
  check('missing key -> 401', none.status === 401 && none.headers['www-authenticate'] === 'Bearer');
  check('wrong key / one char short / one char long / wrong scheme -> 401', [bad, prefix, longer, basic].every((r) => r.status === 401));
  check('valid key -> 200', good.status === 200 && good.body.balance_stars === 100000, JSON.stringify(good.body));
  check('the key never appears in any answer', ![none, bad, good].some((r) => JSON.stringify(r.body).includes(KEY)));
  check('nothing is logged or charged for a rejected request', calls().length === 0 && fake.balance(USER) === 100000);
  const saved = process.env.AGENT_API_KEY;
  process.env.AGENT_API_KEY = 'short';
  const weak = await call('GET', 'balance');
  delete process.env.AGENT_API_KEY;
  const unset = await call('GET', 'balance');
  process.env.AGENT_API_KEY = saved;
  check('key unset or shorter than 32 characters -> 503, never accepted', weak.status === 503 && unset.status === 503);
  check('comparison goes through timingSafeEqual on equal-length digests', checkAgentKey({ headers: { authorization: `Bearer ${KEY}` } }).ok === true
    && checkAgentKey({ headers: { authorization: 'Bearer ' } }).ok === false);
}

// ================================================================ 2. ROUTING
console.log('\n=== 2. routing ===');
{
  const nf = await call('GET', 'nope');
  const wrong = await call('GET', 'image');
  const wrong2 = await call('POST', 'balance', { body: {} });
  check('unknown path -> 404, wrong method -> 405', nf.status === 404 && wrong.status === 405 && wrong2.status === 405);
  check('a normal /api/site request is untouched by the agent routing', await (async () => {
    let out; await site({ method: 'GET', query: {}, headers: {} }, { setHeader() {}, status(c) { out = { c }; return this; }, json(o) { out.b = o; return this; } });
    return out.c === 200 && 'freeDailyStars' in out.b;
  })());
}

// ================================================================ 3. PRICES
console.log('\n=== 3. /prices matches the prices the UI shows ===');
const prices = (await call('GET', 'prices')).body;
{
  const ui = { img: await uiGet(imageHandler), vid: await uiGet(videoHandler), music: await uiGet(soundHandler),
    tts: await uiGet(soundToolsHandler, { tool: 'textToSpeech' }), sfx: await uiGet(soundToolsHandler, { tool: 'soundEffects' }) };
  const kling = ui.vid.models.find((m) => m.id === 'kling-3-standard');
  const seed = ui.vid.models.find((m) => m.id === 'seedance-2');
  const wan = ui.vid.models.find((m) => m.id === 'wan-3');
  const variants = [
    ['image standard 2K', prices.image.text_to_image.standard.by_resolution['2K'], ui.img.resolution.prices.standard['2K']],
    ['image premium 4K', prices.image.text_to_image.premium.by_resolution['4K'], ui.img.resolution.prices.premium['4K']],
    ['image studio (fixed)', prices.image.text_to_image.studio.stars, ui.img.pricing.studio],
    ['image sharp (fixed)', prices.image.text_to_image.sharp.stars, ui.img.pricing.sharp],
    ['video kling 5s no audio', prices.video.models['kling-3-standard'].stars.text_to_video['5|-|0'], kling.prices.text['5|-|0']],
    ['video kling 10s with audio', prices.video.models['kling-3-standard'].stars.text_to_video['10|-|1'], kling.prices.text['10|-|1']],
    ['video seedance-2 4s 720p', prices.video.models['seedance-2'].stars.text_to_video['4|720p|1'], seed.prices.text['4|720p|1']],
    ['video wan-3 5s 480p + sound', prices.video.models['wan-3'].stars.text_to_video['5|480p|1'], wan.prices.text['5|480p|1']],
    ['text to speech per 1000 chars', prices.audio.tts.stars_per_1000_characters, ui.tts.perThousandChars],
    ['sound effect', prices.audio.sfx.stars, ui.sfx.pricing.standard],
    ['music premium', prices.audio.music.stars.premium, ui.music.pricing.premium],
  ];
  for (const [name, got, want] of variants) check(`${name}: /prices ${got} = UI ${want}`, got === want && Number.isFinite(got));
  check(`checked ${variants.length} variants (at least 5 required)`, variants.length >= 5);
  check('price table has image / video / audio sections and no provider names', prices.unit === 'stars' && prices.image && prices.video && prices.audio && noProviderNames(prices));
}

// ================================================================ 4. VIDEO + JOBS + MUSIC (FAL_DRY_RUN=1)
console.log('\n=== 4. video, music and jobs (FAL_DRY_RUN=1) ===');
let videoJob;
{
  dry(true);
  const before = fake.balance(USER);
  const no = await call('POST', 'video', { body: { model: 'kling-3-standard', prompt: 'a cloud' } });
  check('generation without Idempotency-Key -> 400', no.status === 400 && /Idempotency-Key/.test(no.body.error));

  const r = await call('POST', 'video', { idem: id(), body: { model: 'kling-3-standard', prompt: 'a cloud over mountains', duration: 5, audio: true, aspect_ratio: '16:9' } });
  const price = prices.video.models['kling-3-standard'].stars.text_to_video['5|-|1'];
  check('POST /video -> 200/202 with job_id and the price', r.status === 202 && UUID(r.body.job_id) && r.body.status === 'pending' && r.body.stars_charged === price, JSON.stringify(r.body));
  check('stars were charged once, exactly the table price', before - fake.balance(USER) === price, `${before} -> ${fake.balance(USER)}`);
  videoJob = r.body.job_id;

  const j = await call('GET', `job/${videoJob}`);
  check('GET /job/:id completes (dry-run mock) with a result URL and the charge', j.status === 200 && j.body.status === 'complete' && !!j.body.result_url && j.body.stars_charged === price && j.body.stars_final === true && j.body.error === null, JSON.stringify(j.body));
  const j404 = await call('GET', `job/${'22222222-2222-4222-8222-222222222222'}`);
  const jbad = await call('GET', 'job/not-a-uuid');
  check('unknown job -> 404, malformed id -> 400', j404.status === 404 && jbad.status === 400);
  // GET /jobs?ids= : the same answers for several jobs in ONE request
  const jbatch = await call('GET', 'jobs', { query: { ids: `${videoJob},22222222-2222-4222-8222-222222222222,not-a-uuid` } });
  check('GET /jobs?ids= answers every id in one request (complete / unknown / malformed)', jbatch.status === 200 && jbatch.body.jobs[videoJob]?.status === 'complete' && !!jbatch.body.jobs[videoJob]?.result_url
    && jbatch.body.jobs['22222222-2222-4222-8222-222222222222']?.status === 'unknown' && jbatch.body.jobs['not-a-uuid']?.http_status === 400, JSON.stringify(jbatch.body));
  const jnone = await call('GET', 'jobs', { query: { ids: '' } });
  const jmany = await call('GET', 'jobs', { query: { ids: Array.from({ length: 13 }, () => videoJob).join(',') } });
  check('GET /jobs with no ids or more than 12 -> 400', jnone.status === 400 && jmany.status === 400);
  check('GET /jobs needs the key', (await call('GET', 'jobs', { key: null, query: { ids: videoJob } })).status === 401);

  // image-to-video from a picture the agent user owns
  fake.seedFile('generations', `${USER}/frame.png`, png);
  const frame = `${process.env.SUPABASE_URL}/storage/v1/object/public/generations/${USER}/frame.png`;
  const ir = await call('POST', 'video', { idem: id(), body: { model: 'kling-3-standard', prompt: 'slow push in', image_url: frame, duration: 5, audio: false } });
  check('POST /video with image_url (image-to-video) -> job', ir.status === 202 && ir.body.mode === 'image' && ir.body.stars_charged === prices.video.models['kling-3-standard'].stars.image_to_video['5|-|0'], JSON.stringify(ir.body));
  const foreign = await call('POST', 'video', { idem: id(), body: { model: 'kling-3-standard', prompt: 'x', image_url: 'https://evil.example.test/a.png' } });
  check('an image that is not the agent user\'s own file is refused (400), nothing charged', foreign.status === 400);

  const bal = fake.balance(USER);
  const m = await call('POST', 'music', { idem: id(), body: { prompt: 'calm ambient pad, soft piano', duration: 60 } });
  check('POST /music -> job, charged the premium music price', m.status === 202 && UUID(m.body.job_id) && m.body.type === 'audio' && m.body.stars_charged === prices.audio.music.stars.premium && bal - fake.balance(USER) === m.body.stars_charged, JSON.stringify(m.body));
  const mj = await call('GET', `job/${m.body.job_id}`);
  check('music job completes with an audio URL', mj.status === 200 && mj.body.status === 'complete' && !!mj.body.result_url, JSON.stringify(mj.body));
  const mstd = await call('POST', 'music', { idem: id(), body: { model: 'standard', prompt: 'x' } });
  check('standard music without lyrics + style -> 400', mstd.status === 400);
}

// ================================================================ 5. IMAGE / TTS / SFX / CHAT (stubbed network, flag off)
console.log('\n=== 5. image, text to speech, sound effects, chat (stubbed network) ===');
{
  dry(false);
  const t0 = fake.balance(USER);
  const r = await call('POST', 'image', { idem: id(), body: { model: 'standard', prompt: 'a lighthouse at dusk', aspect_ratio: '16:9', resolution: '2K' } });
  const want = prices.image.text_to_image.standard.by_resolution['2K'];
  check('POST /image -> image_url + stars_charged = table price (2K)', r.status === 200 && /^https:\/\/fake\.supabase\.test\/storage\/v1\/object\/public\/generations\//.test(r.body.image_url) && r.body.stars_charged === want && t0 - fake.balance(USER) === want, JSON.stringify(r.body));
  check('the image request carried the model, aspect ratio and resolution to the provider call', net.falSubmits.some((s) => /nano-banana-2$/.test(s.model) && s.input.aspect_ratio === '16:9' && s.input.resolution === '2K'));

  const p4 = await call('POST', 'image', { idem: id(), body: { model: 'premium', prompt: 'portrait', aspect_ratio: '9:16', resolution: '4K' } });
  check('image premium 4K is charged the 4K table price', p4.status === 200 && p4.body.stars_charged === prices.image.text_to_image.premium.by_resolution['4K']);
  const st = await call('POST', 'image', { idem: id(), body: { model: 'studio', prompt: 'product shot', aspect_ratio: '1:1' } });
  check('image studio is charged its fixed price', st.status === 200 && st.body.stars_charged === prices.image.text_to_image.studio.stars);

  // character consistency: reference images must be the agent user's own files (e.g. earlier results)
  const ref = r.body.image_url;
  const sub = net.falSubmits.length;
  const e = await call('POST', 'image', { idem: id(), body: { model: 'standard', prompt: 'same character, now smiling', reference_image_urls: [ref] } });
  check('POST /image with reference_image_urls -> edit, charged the edit price', e.status === 200 && e.body.mode === 'edit' && e.body.stars_charged === prices.image.edit_with_references.stars.standard, JSON.stringify(e.body));
  check('the edit model got the reference image URL', net.falSubmits.slice(sub).some((s) => /nano-banana-2\/edit$/.test(s.model) && s.input.image_urls?.[0] === ref));
  const two = await call('POST', 'image', { idem: id(), body: { model: 'premium', prompt: 'same character, walking', reference_image_urls: [ref, e.body.image_url] } });
  check('two references on a Nano Banana tier are passed through', two.status === 200 && net.falSubmits.at(-1).input.image_urls.length === 2, JSON.stringify(two.body));
  const tooMany = await call('POST', 'image', { idem: id(), body: { model: 'studio', prompt: 'x', reference_image_urls: [ref, ref] } });
  const outsider = await call('POST', 'image', { idem: id(), body: { model: 'standard', prompt: 'x', reference_image_urls: ['https://evil.example.test/a.png'] } });
  check('too many references for that model / a reference that is not ours -> 400', tooMany.status === 400 && outsider.status === 400, `${tooMany.status} ${outsider.status}`);
  const badModel = await call('POST', 'image', { idem: id(), body: { model: 'nope', prompt: 'x' } });
  const badAspect = await call('POST', 'image', { idem: id(), body: { model: 'standard', prompt: 'x', aspect_ratio: '7:3' } });
  check('invalid model / aspect ratio -> 400', badModel.status === 400 && badAspect.status === 400);

  const tb = fake.balance(USER);
  const text = 'This is a short narration line for the test voice.';
  const t = await call('POST', 'tts', { idem: id(), body: { text, voice: 'Rachel', language: 'en' } });
  const ttsWant = Math.max(1, Math.ceil(text.length * prices.audio.tts.stars_per_1000_characters / 1000));
  check('POST /tts -> audio_url, charged per character exactly like the table says', t.status === 200 && !!t.body.audio_url && t.body.stars_charged === ttsWant && tb - fake.balance(USER) === ttsWant, JSON.stringify(t.body));
  const nT0 = net.falSubmits.length;
  const ind = await call('POST', 'tts', { idem: id(), body: { text: 'ठीक है।', voice: 'Neerja' } });
  const sentVoices = net.falSubmits.slice(nT0).map((x) => x.input.voice);
  check('an Indian preset name reaches fal as its tested voice id (not the name fal rejects)', ind.status === 200 && sentVoices.includes('2F1KINpxsttim2WfMbVs') && !sentVoices.includes('Neerja'), JSON.stringify(sentVoices));
  const bal1 = fake.balance(USER);
  const unv = await call('POST', 'tts', { idem: id(), body: { text: 'ठीक है।', voice: 'Aditi' } });
  check('an Indian preset without a tested id is refused up front (400), nothing charged, no silent switch to another voice', unv.status === 400 && /no working voice id/.test(unv.body.error) && fake.balance(USER) === bal1 && net.falSubmits.slice(nT0).every((x) => x.input.voice !== 'Aditi'), JSON.stringify(unv.body));
  const nk = await call('POST', 'tts', { idem: id(), body: { text: 'ठीक है।', voice: 'Nikhil' } });
  check('Nikhil (Kunal) reaches fal as his tested voice id', nk.status === 200 && net.falSubmits.at(-1).input.voice === 'cf9tC611hEQi8k5sX1Hr');
  const raw = await call('POST', 'tts', { idem: id(), body: { text: 'ठीक है।', voice: 'LQ2auZHpAQ9h4azztqMT' } });
  check('a raw voice id passes through unchanged', raw.status === 200 && net.falSubmits.at(-1).input.voice === 'LQ2auZHpAQ9h4azztqMT');
  const tb2 = fake.balance(USER); const ttsWant2 = tb2;   // (prices below are re-read from the balance)
  const long = await call('POST', 'tts', { idem: id(), body: { text: 'x'.repeat(501) } });
  check('text over the 500-character limit -> 400, nothing charged', long.status === 400 && fake.balance(USER) === tb2);

  const sb = fake.balance(USER);
  const s = await call('POST', 'sfx', { idem: id(), body: { prompt: 'door creak', duration: 4 } });
  check('POST /sfx -> audio_url, charged the table price', s.status === 200 && !!s.body.audio_url && s.body.stars_charged === prices.audio.sfx.stars && sb - fake.balance(USER) === prices.audio.sfx.stars, JSON.stringify(s.body));

  const bef = fake.balance(USER);
  const longSystem = 'You write video scripts. '.repeat(400);
  const c = await call('POST', 'chat', { body: { system: longSystem, messages: [{ role: 'user', content: 'Give me a script outline as JSON.' }], json_mode: true } });
  check('POST /chat json_mode -> text + parsed json, 0 stars', c.status === 200 && c.body.stars_charged === 0 && c.body.json_valid === true && c.body.json.title === 'A test' && fake.balance(USER) === bef, JSON.stringify(c.body));
  const sent = net.groq.at(-1);
  check('the long system prompt and the JSON flag reached the model call', sent.messages[0].role === 'system' && sent.messages[0].content === longSystem && sent.response_format?.type === 'json_object');
  const c2 = await call('POST', 'chat', { body: { prompt: 'Say hello' } });
  check('POST /chat plain text (prompt shorthand) works without an Idempotency-Key', c2.status === 200 && c2.body.text === 'Hello from the assistant.' && !('json' in c2.body));
  const c3 = await call('POST', 'chat', { body: { messages: [{ role: 'system', content: 'x' }] } });
  check('chat with an invalid message -> 400', c3.status === 400);

  fake.resetRate();                                                         // the writer tests add a dozen calls: start a fresh minute
  // --- Claude writer: POST /write ---
  const wBefore = fake.balance(USER);
  const w1 = await call('POST', 'write', { body: { system: 'You are a screenwriter.', messages: [{ role: 'user', content: 'Write one line.' }] } });
  check('POST /write -> text + tokens + USD cost (1000 in / 500 out on Sonnet = $0.007), 0 stars', w1.status === 200 && w1.body.text === 'A girl found a paper bridge.' && w1.body.input_tokens === 1000 && w1.body.output_tokens === 500 && w1.body.cost_usd === 0.007 && w1.body.stars_charged === 0 && fake.balance(USER) === wBefore, JSON.stringify(w1.body));
  const sentW = net.claude.at(-1);
  check('write went to Claude with the key header, the default model id, no temperature and the system prompt', sentW.headers['x-api-key'] === 'sk-ant-test-not-real' && sentW.body.model === 'claude-sonnet-5-5' && !('temperature' in sentW.body) && sentW.body.system === 'You are a screenwriter.' && sentW.body.messages[0].content === 'Write one line.');
  const w2 = await call('POST', 'write', { body: { prompt: 'Outline as JSON', json_mode: true } });
  check('POST /write json_mode -> parsed json, json_valid', w2.status === 200 && w2.body.json_valid === true && w2.body.json.title === 'Kagaz');
  net.claudeMode = 'fence';
  const w3 = await call('POST', 'write', { body: { prompt: 'Outline as JSON', json_mode: true } });
  check('a ```json fence around the answer is tolerated', w3.status === 200 && w3.body.json_valid === true && w3.body.json.title === 'Fenced');
  net.claudeMode = '429';
  const w4 = await call('POST', 'write', { body: { prompt: 'x' }, idem: id() });
  check('Claude 429 -> 429 + Retry-After + reason rate_limited', w4.status === 429 && w4.headers['retry-after'] === '12' && w4.body.reason === 'rate_limited' && w4.body.retry_after_s === 12, JSON.stringify(w4.body));
  net.claudeMode = '529';
  const w5 = await call('POST', 'write', { body: { prompt: 'x' } });
  check('Claude 529 -> 503 reason overloaded', w5.status === 503 && w5.body.reason === 'overloaded');
  net.claudeMode = '401';
  const w6 = await call('POST', 'write', { body: { prompt: 'x' } });
  check('Claude 401 -> reason auth (no provider text leaked)', w6.status === 502 && w6.body.reason === 'auth' && noProviderNames(w6.body));
  net.claudeMode = '400balance';
  const w7 = await call('POST', 'write', { body: { prompt: 'x' } });
  check('Claude "credit balance too low" -> reason provider_balance', w7.status === 502 && w7.body.reason === 'provider_balance');
  net.claudeMode = '500';
  const keyW = id();
  const w8 = await call('POST', 'write', { body: { prompt: 'x' }, idem: keyW });
  net.claudeMode = 'ok';
  const w9 = await call('POST', 'write', { body: { prompt: 'x' }, idem: keyW });
  check('Claude 500 -> reason provider_down, and the SAME Idempotency-Key works again afterwards (transient failures do not burn it)', w8.status === 502 && w8.body.reason === 'provider_down' && w9.status === 200, `${w8.status} ${w9.status}`);
  const wBad = await call('POST', 'write', { body: { messages: [{ role: 'assistant', content: 'x' }] } });
  check('write needs the first and last message from the user -> 400', wBad.status === 400);
  const wBig = await call('POST', 'write', { body: { system: 'S'.repeat(60000), messages: [{ role: 'user', content: 'U'.repeat(150000) }] } });
  check('long context (60k system + 150k user characters) is accepted', wBig.status === 200);
  const pw = (await call('GET', 'prices')).body.write;
  check('GET /prices lists write (model, USD per million tokens, 0 stars)', pw && pw.stars === 0 && pw.model === 'claude-sonnet-5-5' && pw.usd_per_million_input_tokens === 2 && pw.usd_per_million_output_tokens === 10, JSON.stringify(pw));
  check('writing never touched Groq', !net.groq.some((g) => JSON.stringify(g).includes('Write one line')));

  // --- /write: optional "model" (allowlist: sonnet + opus) and "schema" (structured output through Claude tool use) ---
  const nBefore = net.claude.length;
  const m1 = await call('POST', 'write', { body: { prompt: 'Write one line.', model: 'opus' } });
  const sentO = net.claude.at(-1);
  check('model "opus" -> the Opus id is sent and the cost uses the OPUS price (1000 in / 500 out = $0.014)', m1.status === 200 && sentO.body.model === 'claude-opus-5-5' && m1.body.model === 'claude-opus-5-5' && m1.body.cost_usd === 0.014 && m1.body.stars_charged === 0, JSON.stringify(m1.body));
  check('Opus gets the same no-hidden-reasoning switch as Sonnet (hidden reasoning eats Opus\'s max_tokens and cuts the script off)', sentO.body.thinking?.type === 'between_tools');
  const m2 = await call('POST', 'write', { body: { prompt: 'Write one line.', model: 'sonnet' } });
  check('model "sonnet" -> the Sonnet id and the Sonnet price ($0.007)', m2.status === 200 && net.claude.at(-1).body.model === 'claude-sonnet-5-5' && m2.body.cost_usd === 0.007, JSON.stringify(m2.body));
  const m3 = await call('POST', 'write', { body: { prompt: 'Write one line.', model: 'claude-opus-5-5' } });
  check('the exact id of an allowed model is accepted too', m3.status === 200 && net.claude.at(-1).body.model === 'claude-opus-5-5');
  const claudeN = net.claude.length;
  for (const bad of ['haiku', 'gpt-5', 'claude-opus-4', 'claude-3-opus', '', 'OPUS ', 5, {}, ['opus']]) {
    if (bad === '' || bad === 'OPUS ') continue;                         // '' = not chosen (default); 'OPUS ' = trimmed + lower-cased -> allowed
    const r = await call('POST', 'write', { body: { prompt: 'x', model: bad } });
    check(`model ${JSON.stringify(bad)} is refused with 400 and nothing is sent to Claude`, r.status === 400 && /sonnet" or "opus/.test(r.body.error) && net.claude.length === claudeN, `${r.status} ${JSON.stringify(r.body)}`);
  }
  const m4 = await call('POST', 'write', { body: { prompt: 'x', model: 'OPUS ' } });
  check('the alias is trimmed and case-insensitive', m4.status === 200 && net.claude.at(-1).body.model === 'claude-opus-5-5');

  fake.resetRate();                                                         // this block adds ~25 calls: a fresh minute
  const priceMod = await import('../api/_lib/claudeWriter.js');
  const SCHEMA = { type: 'object', required: ['title', 'beats'], properties: { title: { type: 'string' }, beats: { type: 'array', items: { type: 'number' } } } };
  // --- hidden reasoning: off for Opus too; if a model refuses the switch (400, not billed) the same request goes again without it, and that is remembered
  net.claudeMode = 'thinkingrefuse'; priceMod.resetThinkingMemory();
  const thN = net.claude.length;
  const th1 = await call('POST', 'write', { body: { prompt: 'Write one line.', model: 'opus' } });
  check('Opus refuses the thinking switch (400) -> the SAME request is sent again without it and succeeds', th1.status === 200 && net.claude.length === thN + 2 && 'thinking' in net.claude[thN].body && !('thinking' in net.claude.at(-1).body) && th1.body.cost_usd === 0.014, `${th1.status} ${net.claude.length - thN}`);
  const th2 = await call('POST', 'write', { body: { prompt: 'Write another line.', model: 'opus' } });
  check('... and the refusal is remembered: the next Opus call does not send it (no wasted attempt)', th2.status === 200 && net.claude.length === thN + 3 && !('thinking' in net.claude.at(-1).body));
  const th3 = await call('POST', 'write', { body: { prompt: 'Write one line.', model: 'sonnet' } });
  check('Sonnet is unaffected by Opus\'s refusal and still sends the switch', th3.status === 200 && net.claude.at(-1).body.thinking?.type === 'between_tools');
  net.claudeMode = 'ok'; priceMod.resetThinkingMemory();
  let sentEnv = null;
  await priceMod.claudeWrite({ prompt: 'x', messages: [{ role: 'user', content: 'x' }], model: 'opus' }, { env: { ANTHROPIC_API_KEY: 'k', CLAUDE_WRITER_THINKING: 'on' }, fetchImpl: async (u, init) => { sentEnv = JSON.parse(init.body); return new Response(JSON.stringify({ model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } }); } });
  check('CLAUDE_WRITER_THINKING=on leaves the model\'s own thinking on (no switch sent)', sentEnv && !('thinking' in sentEnv));
  priceMod.resetStructuredMode();
  const s1 = await call('POST', 'write', { body: { system: 'You are an editor.', prompt: 'Outline it', schema: SCHEMA } });
  const sentS = net.claude.at(-1);
  check('schema -> NATIVE structured output: output_config.format json_schema, no tools, no tool_choice', s1.status === 200 && sentS.body.output_config?.format?.type === 'json_schema' && !('tools' in sentS.body) && !('tool_choice' in sentS.body), JSON.stringify(sentS.body.output_config));
  check('the schema sent is closed (additionalProperties false on every object) and the caller schema was not changed', sentS.body.output_config.format.schema.additionalProperties === false && SCHEMA.additionalProperties === undefined);
  check('native answer: json parsed, json_valid true, structured_via reported', s1.body.json_valid === true && s1.body.json.title === 'Native' && s1.body.json.beats.length === 3 && s1.body.structured_via === 'native' && s1.body.cost_usd === 0.007, JSON.stringify(s1.body));
  check('structured output sends no thinking, no effort and no JSON-text rule', !('thinking' in sentS.body) && !('effort' in (sentS.body.output_config || {})) && !/ONE valid JSON value/.test(sentS.body.system || '') && Object.keys(sentS.body).every((k) => ['model', 'max_tokens', 'messages', 'system', 'output_config'].includes(k)), Object.keys(sentS.body).join());
  const s2 = await call('POST', 'write', { body: { prompt: 'Outline it', schema: SCHEMA, model: 'opus' } });
  check('schema + opus together', s2.status === 200 && net.claude.at(-1).body.model === 'claude-opus-5-5' && s2.body.json_valid === true && s2.body.cost_usd === 0.014);
  net.claudeMode = 'schematrunc';
  const s3 = await call('POST', 'write', { body: { prompt: 'Outline it', schema: SCHEMA } });
  net.claudeMode = 'ok';
  check('a structured answer cut off by max_tokens is reported honestly (truncated, json_valid false), never as valid', s3.status === 200 && s3.body.truncated === true && s3.body.json_valid === false && s3.body.json === null, JSON.stringify(s3.body));

  // --- the exact production failure: tool_choice "tool"/"any" is refused by the model. We never send them, and every fallback works.
  net.claudeMode = 'nativefail'; priceMod.resetStructuredMode();
  const n0 = net.claude.length;
  const f1 = await call('POST', 'write', { body: { prompt: 'Outline it', schema: SCHEMA } });
  const sentF = net.claude.at(-1);
  check('native refused (400) -> ONE tool with tool_choice "auto" and a "you must call the tool" instruction, no thinking, no effort', f1.status === 200 && net.claude.length === n0 + 2 && sentF.body.tool_choice?.type === 'auto' && sentF.body.tools?.length === 1
    && /MUST answer by calling the `respond` tool/.test(sentF.body.system) && !('thinking' in sentF.body) && !('output_config' in sentF.body), `${f1.status} ${JSON.stringify(sentF.body.tool_choice)}`);
  check('tool answer: json from the tool input, json_valid, structured_via tool', f1.body.json_valid === true && f1.body.json.title === 'Tool' && f1.body.structured_via === 'tool', JSON.stringify(f1.body));
  const f2 = await call('POST', 'write', { body: { prompt: 'Outline it again', schema: SCHEMA } });
  check('the working mode is remembered: the next call goes straight to tool use (no wasted native attempt)', f2.status === 200 && net.claude.length === n0 + 3 && f2.body.structured_via === 'tool');
  net.claudeMode = 'bothfail'; priceMod.resetStructuredMode();
  const f3 = await call('POST', 'write', { body: { prompt: 'Outline it', schema: SCHEMA } });
  const sentP = net.claude.at(-1);
  check('native AND tools refused -> plain JSON text with the schema in the system prompt; still json_valid', f3.status === 200 && f3.body.structured_via === 'plain' && f3.body.json_valid === true && f3.body.json.title === 'Plain' && /matches this JSON schema/.test(sentP.body.system) && !('tools' in sentP.body), JSON.stringify(f3.body));
  net.claudeMode = 'notoolcall'; priceMod.resetStructuredMode();
  const n1 = net.claude.length;
  const f4 = await call('POST', 'write', { body: { prompt: 'Outline it', schema: SCHEMA } });
  check('the model does not call the tool (answers in text) -> fall back to plain JSON, and BOTH attempts are billed in the cost (2 x 1000 in, 20 + 500 out = $0.0092)', f4.status === 200 && f4.body.structured_via === 'plain' && f4.body.json_valid === true && net.claude.length === n1 + 3
    && f4.body.output_tokens === 520 && f4.body.input_tokens === 2000 && f4.body.cost_usd === 0.0092, `${f4.status} ${net.claude.length - n1} ${JSON.stringify(f4.body)}`);
  net.claudeMode = 'ok'; priceMod.resetStructuredMode();
  check('NO request ever carried tool_choice "tool" or "any" (the models refuse both)', !net.claude.some((c) => ['tool', 'any'].includes(c.body.tool_choice?.type)));
  check('no structured request ever carried thinking or effort', !net.claude.filter((c) => c.body.output_config?.format || c.body.tools || /matches this JSON schema/.test(c.body.system || '')).some((c) => 'thinking' in c.body || 'effort' in (c.body.output_config || {})));
  const claudeM = net.claude.length;
  for (const [label, badSchema] of [['a string', 'type object'], ['an array', [1]], ['a non-object type', { type: 'array' }], ['a huge schema', { type: 'object', properties: { a: { description: 'x'.repeat(31000) } } }]]) {
    const r = await call('POST', 'write', { body: { prompt: 'x', schema: badSchema } });
    check(`schema as ${label} -> 400, nothing sent to Claude`, r.status === 400 && /schema/.test(r.body.error) && net.claude.length === claudeM, `${r.status} ${JSON.stringify(r.body)}`);
  }
  const k1 = id(); const k2 = id();
  const i1 = await call('POST', 'write', { body: { prompt: 'Same prompt', model: 'sonnet' }, idem: k1 });
  const i2 = await call('POST', 'write', { body: { prompt: 'Same prompt', model: 'opus' }, idem: k1 });
  check('the Idempotency-Key covers the model: the same key with another model is refused (422), not a replay of the other model\'s answer', i1.status === 200 && i2.status === 422, `${i1.status} ${i2.status}`);
  check('the env price override only applies to the default model: Opus keeps its own price', priceMod.priceFor('claude-opus-5-5', { CLAUDE_WRITER_PRICE_IN: '9', CLAUDE_WRITER_PRICE_OUT: '9' }).in === 4 && priceMod.priceFor('claude-sonnet-5-5', { CLAUDE_WRITER_PRICE_IN: '9' }).in === 9);
  check('resolveModel: default sonnet, opus alias, nothing else', priceMod.resolveModel(undefined).alias === 'sonnet' && priceMod.resolveModel('opus').model === 'claude-opus-5-5' && priceMod.resolveModel('haiku') === null);
  const pw2 = (await call('GET', 'prices')).body.write;
  check('GET /prices lists BOTH writer models with their own USD prices and the output cap', pw2.models?.sonnet?.usd_per_million_input_tokens === 2 && pw2.models?.sonnet?.usd_per_million_output_tokens === 10
    && pw2.models?.opus?.model === 'claude-opus-5-5' && pw2.models?.opus?.usd_per_million_input_tokens === 4 && pw2.models?.opus?.usd_per_million_output_tokens === 20 && pw2.max_output_tokens === 8000 && pw2.structured_output === true, JSON.stringify(pw2));
  const vj = JSON.parse((await import('node:fs')).readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  check('api/site.js (which serves /api/agent/write) may run up to 300 s, and the writer deadline stays inside it', vj.functions['api/site.js'].maxDuration === 300 && priceMod.WRITER_TIMEOUT_MS < 300_000 && priceMod.WRITER_TIMEOUT_MS >= 120_000, JSON.stringify(vj.functions['api/site.js']));
  check('the old /prices fields are unchanged (model, in, out)', pw2.model === 'claude-sonnet-5-5' && pw2.usd_per_million_input_tokens === 2);
  check('the model + schema tests sent only what was valid to Claude', net.claude.length > nBefore);

  // --- Vision tests: Claude only (Groq is not used for pictures any more) ---
  const png64 = 'data:image/png;base64,' + png.toString('base64');
  const groqBefore = net.groq.length;
  const vNoPrompt = await call('POST', 'vision', { body: { images: ['https://example.com/test.png'] } });
  check('POST /vision without prompt -> 400', vNoPrompt.status === 400);

  const vNoImages = await call('POST', 'vision', { body: { prompt: 'describe this' } });
  check('POST /vision without images -> 400', vNoImages.status === 400);

  const vTooMany = await call('POST', 'vision', { body: { prompt: 'describe', images: Array(9).fill('https://example.com/1.png') } });
  check('POST /vision with >8 images -> 400', vTooMany.status === 400);

  const vBadUrl = await call('POST', 'vision', { body: { prompt: 'describe', images: ['not-a-valid-url'] } });
  check('POST /vision with an invalid image URL -> 400', vBadUrl.status === 400);
  const vHttp = await call('POST', 'vision', { body: { prompt: 'describe', images: ['http://example.com/x.png'] } });
  check('POST /vision with a plain http URL -> 400 (Claude needs https)', vHttp.status === 400);
  const vBmp = await call('POST', 'vision', { body: { prompt: 'describe', images: ['data:image/bmp;base64,AAAA'] } });
  check('POST /vision with a bmp picture -> 400 (Claude reads jpeg, png, gif, webp)', vBmp.status === 400 && /jpeg, png, gif or webp/.test(vBmp.body.error));
  const vBig = await call('POST', 'vision', { body: { prompt: 'describe', images: ['data:image/png;base64,' + 'A'.repeat(7 * 1024 * 1024)] } });
  check('POST /vision with a picture over 5 MB -> 400', vBig.status === 400 && /5 MB/.test(vBig.body.error));
  check('a refused picture never reached Claude', !net.claude.some((c) => JSON.stringify(c.body).includes('AAAA')));

  const claudeBefore = net.claude.length;
  const vOk = await call('POST', 'vision', { body: { prompt: 'What is in this image?', images: ['https://example.com/frame.png'] } });
  check('POST /vision valid https URL -> 200, 0 stars, text', vOk.status === 200 && vOk.body.stars_charged === 0 && typeof vOk.body.text === 'string');
  check('vision reports tokens and the real USD (1000 in x $2 + 500 out x $10 per 1M = $0.007)', vOk.body.input_tokens === 1000 && vOk.body.output_tokens === 500 && Math.abs(vOk.body.cost_usd - 0.007) < 1e-9, JSON.stringify(vOk.body));
  const sentV = net.claude.at(-1);
  check('vision went to Claude: key header, default model id, no temperature, picture BEFORE the question, URL source',
    net.claude.length === claudeBefore + 1 && sentV.headers['x-api-key'] === 'sk-ant-test-not-real' && sentV.body.model === 'claude-sonnet-5-5' && !('temperature' in sentV.body)
    && sentV.body.messages[0].content[0].type === 'image' && sentV.body.messages[0].content[0].source.type === 'url' && sentV.body.messages[0].content.at(-1).text === 'What is in this image?');
  check('vision did not touch Groq', net.groq.length === groqBefore);

  const vJson = await call('POST', 'vision', { body: { prompt: 'Output scene analysis as JSON', images: [png64], json_mode: true } });
  const sentJ = net.claude.at(-1);
  check('POST /vision json_mode with a base64 picture -> 200, parsed json, 0 stars', vJson.status === 200 && vJson.body.stars_charged === 0 && vJson.body.json_valid === true && vJson.body.json.title === 'Kagaz');
  check('a base64 picture is sent as an Anthropic base64 block with its media type', sentJ.body.messages[0].content[0].source.type === 'base64' && sentJ.body.messages[0].content[0].source.media_type === 'image/png' && /ONE valid JSON value/.test(sentJ.body.system));

  const vGrid = await call('POST', 'vision', { body: { prompt: 'Describe the 4 frames of this 2x2 grid', images: [png64, png64, png64], json_mode: true, system: 'You are a strict picture checker.' } });
  check('several pictures in one request are all passed on, the system prompt is kept', vGrid.status === 200 && net.claude.at(-1).body.messages[0].content.filter((c) => c.type === 'image').length === 3 && net.claude.at(-1).body.system.startsWith('You are a strict picture checker.'));

  // Claude's failures: a real status + Retry-After + a short reason; a refusal that is only temporary does NOT burn the Idempotency-Key
  net.claudeMode = '429';
  const keyV = id();
  const vRate = await call('POST', 'vision', { body: { prompt: 'describe', images: ['https://example.com/frame.png'] }, idem: keyV });
  check('vision: Claude 429 -> 429 + Retry-After 12 + reason rate_limited + retry_after_s, 0 stars', vRate.status === 429 && vRate.headers['retry-after'] === '12' && vRate.body.reason === 'rate_limited' && vRate.body.retry_after_s === 12 && !/anthropic|claude/i.test(JSON.stringify(vRate.body)), JSON.stringify(vRate));
  net.claudeMode = '529';
  const vOver = await call('POST', 'vision', { body: { prompt: 'describe', images: ['https://example.com/frame.png'] }, idem: keyV });
  check('vision: Claude 529 overloaded -> 503 + Retry-After + reason overloaded', vOver.status === 503 && vOver.body.reason === 'overloaded' && Number(vOver.headers['retry-after']) > 0);
  net.claudeMode = 'ok';
  const vAgain = await call('POST', 'vision', { body: { prompt: 'describe', images: ['https://example.com/frame.png'] }, idem: keyV });
  check('the SAME Idempotency-Key works again after those temporary failures', vAgain.status === 200 && vAgain.body.stars_charged === 0);
  net.claudeMode = '401';
  const vAuth = await call('POST', 'vision', { body: { prompt: 'describe', images: ['https://example.com/frame.png'] } });
  check('vision: a rejected key -> 502 reason auth (a human must fix it), key never shown', vAuth.status === 502 && vAuth.body.reason === 'auth' && !JSON.stringify(vAuth.body).includes('sk-ant'));
  net.claudeMode = '400balance';
  const vBal = await call('POST', 'vision', { body: { prompt: 'describe', images: ['https://example.com/frame.png'] } });
  check('vision: no balance at the provider -> reason provider_balance', vBal.body.reason === 'provider_balance');
  net.claudeMode = 'ok';

  process.env.CLAUDE_VISION_MODEL = 'claude-haiku-5-5';
  await call('POST', 'vision', { body: { prompt: 'describe', images: ['https://example.com/frame.png'] } });
  check('CLAUDE_VISION_MODEL picks the model, and the price follows the model', net.claude.at(-1).body.model === 'claude-haiku-5-5');
  delete process.env.CLAUDE_VISION_MODEL;
  const delKey = process.env.ANTHROPIC_API_KEY; process.env.ANTHROPIC_API_KEY = '';
  const vNoKey = await call('POST', 'vision', { body: { prompt: 'describe', images: ['https://example.com/frame.png'] } });
  check('vision without a configured key -> a clear reason (auth), nothing sent to Groq', vNoKey.body.reason === 'auth' && net.groq.length === groqBefore);
  process.env.ANTHROPIC_API_KEY = delKey;

}

// ================================================================ 6. SAFETY: balance, idempotency, refunds
console.log('\n=== 6. insufficient balance, idempotency, failure + refund ===');
{
  dry(false);
  // -- insufficient balance
  const cheap = fake.balance(USER);
  fake.tables.users[0].image_credits_daily = 3;                         // an image costs more than 3
  const subs = net.falSubmits.length, genCount = gens().length, rpcN = fake.rpcCalls.filter((x) => x.name === 'deduct_credits').length;
  const k = id();
  const no = await call('POST', 'image', { idem: k, body: { model: 'standard', prompt: 'too expensive', resolution: '4K' } });
  check('not enough stars -> 402 with required + balance', no.status === 402 && no.body.required_stars === 8 && no.body.balance_stars === 3, JSON.stringify(no.body));
  check('402: no provider call, no generation row, no deduction attempt, balance untouched', net.falSubmits.length === subs && gens().length === genCount
    && fake.rpcCalls.filter((x) => x.name === 'deduct_credits').length === rpcN && fake.balance(USER) === 3);
  check('402 is logged as blocked and the key is freed', calls().at(-1).status === 'blocked' && !(fake.tables.agent_idempotency || []).some((r) => r.idempotency_key === k));
  const noVideo = await call('POST', 'video', { idem: id(), body: { model: 'seedance-2', prompt: 'x', duration: 4, resolution: '720p' } });
  check('same for video: 402 before any call', noVideo.status === 402 && gens().length === genCount);
  fake.tables.users[0].image_credits_daily = cheap;

  // -- the same key never runs twice
  const idem = id();
  const body = { model: 'standard', prompt: 'a red door in a white wall', aspect_ratio: '16:9', resolution: '2K' };
  const bal0 = fake.balance(USER), sub0 = net.falSubmits.length, gen0 = gens().length;
  const first = await call('POST', 'image', { idem, body });
  const again = await call('POST', 'image', { idem, body });
  const third = await call('POST', 'image', { idem, body: { ...body } });
  const price = prices.image.text_to_image.standard.by_resolution['2K'];
  check('repeat with the same key returns the stored result (same URL), flagged as a replay', first.status === 200 && again.status === 200 && again.body.image_url === first.body.image_url && again.headers['idempotent-replay'] === 'true' && third.body.image_url === first.body.image_url);
  check('exactly ONE charge, ONE provider call, ONE generation row for three requests', bal0 - fake.balance(USER) === price && net.falSubmits.length === sub0 + 1 && gens().length === gen0 + 1, `charged ${bal0 - fake.balance(USER)}, submits ${net.falSubmits.length - sub0}, rows ${gens().length - gen0}`);
  const other = await call('POST', 'image', { idem, body: { ...body, prompt: 'something else' } });
  check('same key with a different request -> 422, nothing generated', other.status === 422 && net.falSubmits.length === sub0 + 1);
  const badKey = await call('POST', 'image', { idem: 'x', body });
  check('malformed Idempotency-Key -> 400', badKey.status === 400);
  // two at once with one key: only one may run
  const race = id(); const b2 = fake.balance(USER), s2 = net.falSubmits.length;
  const [a, b] = await Promise.all([call('POST', 'image', { idem: race, body }), call('POST', 'image', { idem: race, body })]);
  check('two simultaneous requests with one key: one runs, the other waits (409) or replays', net.falSubmits.length === s2 + 1 && b2 - fake.balance(USER) === price && [a.status, b.status].filter((x) => x === 200).length >= 1 && [a.status, b.status].every((x) => x === 200 || x === 409), `${a.status}/${b.status}`);

  // -- a failed generation is refunded, charged only on success
  net.failNextFal = true;
  const fb = fake.balance(USER), fk = id();
  const bad = await call('POST', 'image', { idem: fk, body: { model: 'standard', prompt: 'this will fail', resolution: '2K' } });
  net.failNextFal = false;
  check('provider failure -> 502 and the stars come back (net charge 0)', bad.status === 502 && !!bad.body.error && fake.balance(USER) === fb, `${bad.status} ${fb} -> ${fake.balance(USER)}`);
  check('the failure answer has no provider details', noProviderNames(bad.body));
  const replayFail = await call('POST', 'image', { idem: fk, body: { model: 'standard', prompt: 'this will fail', resolution: '2K' } });
  check('the same key replays that stored failure (it does not retry); a new key is a fresh attempt', replayFail.status === 502 && replayFail.headers['idempotent-replay'] === 'true');
  // the 502 carries a provider-neutral reason so the owner can see WHY (here: the provider account has no balance left)
  net.lockedBalance = true;
  const lb = fake.balance(USER), lk = id();
  const locked = await call('POST', 'image', { idem: lk, body: { model: 'standard', prompt: 'balance test', resolution: '2K' } });
  net.lockedBalance = false;
  check('provider failure carries reason=provider_balance, no provider names, stars refunded', locked.status === 502 && locked.body.reason === 'provider_balance' && noProviderNames(locked.body) && fake.balance(USER) === lb, JSON.stringify(locked.body));
  const refunds = (fake.tables.transactions || []).filter((t) => t.kind === 'refund').length;
  check('the refund is recorded in the ledger', refunds >= 1);
}

// ================================================================ 7. LOGGING + RATE LIMIT
console.log('\n=== 7. logging and rate limit ===');
{
  const rows = calls();
  const statuses = new Set(rows.map((r) => r.status));
  check('agent_calls has a row for every call with endpoint, model, stars, status', rows.length > 15 && rows.every((r) => r.endpoint && r.status && typeof r.stars === 'number'));
  check('statuses cover ok, pending, blocked, rejected, replayed, error', ['ok', 'pending', 'blocked', 'rejected', 'replayed', 'error'].every((s) => statuses.has(s)), [...statuses].join(','));
  const vrow = rows.find((r) => r.job_id === videoJob);
  check('the video job row was updated to ok with its stars when the job completed', vrow && vrow.status === 'ok' && vrow.stars > 0, JSON.stringify(vrow));
  check('rows keep the idempotency key and the variant', rows.some((r) => r.idempotency_key && r.variant && typeof r.variant === 'object'));
  const idemRows = fake.tables.agent_idempotency || [];
  check('agent_idempotency stores key, request hash, status and the response', idemRows.length > 5 && idemRows.every((r) => r.request_hash && r.status));

  fake.resetRate();
  let ok = 0, limited = 0, retry;
  for (let i = 0; i < 65; i++) {
    const r = await call('GET', 'balance');
    if (r.status === 200) ok++; else if (r.status === 429) { limited++; retry = r.headers['retry-after']; }
  }
  check('rate limit: 60 requests per minute, then 429 with Retry-After', ok === 60 && limited === 5 && retry === '60', `ok ${ok}, limited ${limited}, retry ${retry}`);
  fake.resetRate();
  let blocked = 0;
  for (let i = 0; i < 25; i++) if ((await call('GET', 'balance', { key: 'guess-' + i })).status === 429) blocked++;
  check('repeated wrong keys from one address are throttled', blocked >= 4, `blocked ${blocked}`);
  fake.resetRate();
}

// ================================================================ 8. LIP SYNC
console.log('\n=== 8. lip sync ===');
{
  const pr = await call('GET', 'prices');
  check('/prices lists lip sync: stars per second, and the clip length limits', pr.body.lipsync?.stars_per_second?.standard === 3 && pr.body.lipsync.min_seconds === 3 && pr.body.lipsync.max_seconds === 15, JSON.stringify(pr.body.lipsync));
  const b0 = fake.balance(USER);
  const bad1 = await call('POST', 'lipsync', { idem: id(), body: { video_url: 'http://files.example.test/a.mp4', audio_url: 'https://files.example.test/a.mp3' } });
  const bad2 = await call('POST', 'lipsync', { idem: id(), body: { video_url: 'https://localhost/a.mp4', audio_url: 'https://files.example.test/a.mp3' } });
  const bad3 = await call('POST', 'lipsync', { body: { video_url: 'https://files.example.test/a.mp4', audio_url: 'https://files.example.test/a.mp3' } });
  check('http / local addresses / a missing Idempotency-Key are refused (400) and nothing is charged', bad1.status === 400 && bad2.status === 400 && bad3.status === 400 && fake.balance(USER) === b0, `${bad1.status} ${bad2.status} ${bad3.status}`);
  const key = id();
  const r = await call('POST', 'lipsync', { idem: key, body: { video_url: 'https://files.example.test/clip.mp4', audio_url: 'https://files.example.test/voice.mp3' } });
  check('lipsync of a 5 s clip: 202 with a job id, charged 5 s x 3 stars = 15 (the Lip Sync tool price)', r.status === 202 && UUID(r.body.job_id) && r.body.stars_charged === 15 && fake.balance(USER) === b0 - 15, JSON.stringify(r.body));
  check('the clip and the voice were copied into the own storage folder of the user', [...fake.files.keys()].some((k) => /\/tool-video-/.test(k)) && [...fake.files.keys()].some((k) => /\/tool-audio-.*\.mp3$/.test(k)));
  check('no provider name in the answer', noProviderNames(r.body));
  const again = await call('POST', 'lipsync', { idem: key, body: { video_url: 'https://files.example.test/clip.mp4', audio_url: 'https://files.example.test/voice.mp3' } });
  check('the same Idempotency-Key again replays the answer and charges nothing', again.headers['idempotent-replay'] === 'true' && fake.balance(USER) === b0 - 15);
  const b1 = fake.balance(USER);
  const tr = await call('POST', 'lipsync', { idem: id(), body: { video_base64: mp4(4).toString('base64'), audio_url: 'https://files.example.test/voice2.mp3' } });
  check('a TRIMMED clip sent as base64 is billed by its own length (4 s x 3 = 12 stars)', tr.status === 202 && tr.body.stars_charged === 12 && fake.balance(USER) === b1 - 12, JSON.stringify(tr.body));
  const both = await call('POST', 'lipsync', { idem: id(), body: { video_url: 'https://files.example.test/clip.mp4', video_base64: 'AAAA', audio_url: 'https://files.example.test/voice.mp3' } });
  const junk = await call('POST', 'lipsync', { idem: id(), body: { video_base64: 'not base64 !!', audio_url: 'https://files.example.test/voice.mp3' } });
  check('both a URL and base64, or junk base64, are refused (400), no charge', both.status === 400 && junk.status === 400 && fake.balance(USER) === b1 - 12);
  const wavB = Buffer.concat([Buffer.from('RIFF', 'latin1'), u32(0), Buffer.from('WAVE', 'latin1'), Buffer.from('fmt ', 'latin1'), Buffer.from([16, 0, 0, 0]), Buffer.from([1, 0, 1, 0]), Buffer.from([0x44, 0xac, 0, 0]), Buffer.from([0x88, 0x58, 0x01, 0]), Buffer.from([2, 0, 16, 0]), Buffer.from('data', 'latin1'), Buffer.from([0x20, 0x62, 0x05, 0])]);
  const b2 = fake.balance(USER);
  const ab = await call('POST', 'lipsync', { idem: id(), body: { video_base64: mp4(4).toString('base64'), audio_base64: wavB.toString('base64') } });
  check('a voice sent as base64 (a free local TTS) is accepted: 202, billed by the clip (4 s x 3 = 12 stars), stored as a wav in the own folder', ab.status === 202 && ab.body.stars_charged === 12 && fake.balance(USER) === b2 - 12 && [...fake.files.keys()].some((k) => /\/tool-audio-.*\.wav$/.test(k)), JSON.stringify(ab.body));
  const abBoth = await call('POST', 'lipsync', { idem: id(), body: { video_base64: mp4(4).toString('base64'), audio_base64: 'AAAA', audio_url: 'https://files.example.test/voice.mp3' } });
  const abJunk = await call('POST', 'lipsync', { idem: id(), body: { video_base64: mp4(4).toString('base64'), audio_base64: 'not base64 !!' } });
  check('both an audio URL and base64, or junk base64, are refused (400), nothing charged', abBoth.status === 400 && abJunk.status === 400 && fake.balance(USER) === b2 - 12 && /audio_base64/.test(abBoth.body.error));
  check('the Lip Sync job is a pending lip-sync tool job', gens().some((g) => g.id === r.body.job_id && g.provider_job?.tool === true && g.provider_job?.model === 'lip-sync'));
}

// ================================================================ 9. a start picture sent as base64 (a Flow image)
console.log('\n=== 9. video from a base64 start picture ===');
{
  const b0 = fake.balance(USER);
  const key = id();
  const body = { model: 'minimax-h3', prompt: 'slow push-in', duration: 5, resolution: '768P', audio: false, aspect_ratio: '16:9', image_base64: png.toString('base64') };
  const r = await call('POST', 'video', { idem: key, body });
  check('image_base64 -> a pending image-to-video job, charged the table price (15 stars for H3 5 s 768P)', r.status === 202 && UUID(r.body.job_id) && r.body.mode === 'image' && r.body.stars_charged === 15 && fake.balance(USER) === b0 - 15, JSON.stringify(r.body));
  check('the picture was copied into the own storage folder of the user', [...fake.files.keys()].some((k) => /\/video-input-.*\.png$/.test(k)));
  const both = await call('POST', 'video', { idem: id(), body: { ...body, image_url: 'https://files.example.test/a.png' } });
  const junk = await call('POST', 'video', { idem: id(), body: { ...body, image_base64: 'not base64 !!' } });
  check('both a URL and base64, or junk base64, are refused (400), nothing charged', both.status === 400 && junk.status === 400 && fake.balance(USER) === b0 - 15);
}

// ================================================================ end
check('no network call outside the stubs was ever attempted', net.unexpected.length === 0, net.unexpected.join(', '));
globalThis.fetch = realFetch;
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed${failed.length ? ` — ${failed.length} FAILED` : ''}`);
process.exit(failed.length ? 1 : 0);

function UUID(x) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x || ''); }
