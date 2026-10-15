// One-word local preview with working prices and generation (dry run, no spend):
//   npm run studio        -> http://localhost:4173
// Wraps scripts/dev-video-mock-server.mjs, which refuses to start unless
// FAL_DRY_RUN=1, so the flag is set here instead of in the shell.
process.env.FAL_DRY_RUN = '1';
const port = process.argv[2] || '4173';
process.argv[2] = port;
console.log(`\n  Yieno studio preview (dry run, no paid calls)\n  Open: http://localhost:${port}/video/text\n`);
await import('./dev-video-mock-server.mjs');
