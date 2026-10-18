# Security Policy

## Supported Versions

Use this section to tell people about which versions of your project are
currently being supported with security updates.

| Version | Supported          |
| ------- | ------------------ |
| 5.1.x   | :white_check_mark: |
| 5.0.x   | :x:                |
| 4.0.x   | :white_check_mark: |
| < 4.0   | :x:                |

## Reporting a Vulnerability

Use this section to tell people how to report a vulnerability.

Tell them where to go, how often they can expect to get an update on a
reported vulnerability, what to expect if the vulnerability is accepted or
declined, etc.

---

## Hardening layers and the settings that must be switched on by hand

The code cannot flip these; each one is a toggle in a dashboard. Re-check after any account or project change.

### In the repository (already enforced by code)
- Database: browser keys cannot execute any function or write any table; every table is row-level-secured (`supabase/migrations/20261018_*.sql`).
- API: every handler resolves the user from the verified JWT, never from the request body; per-user and per-IP rate limits (`api/_lib/rateLimit.js`); prices and credit amounts come from the server only.
- Browser: all user text is escaped before `innerHTML`; third-party scripts are version-pinned with SRI hashes; a Content-Security-Policy restricts where scripts load from and where the page may send data (`vercel.json`).
- CI (`.github/workflows/security.yml`): dependency audit, secret scan over full history, repo checks, and guard rules that fail the build if a secret name reaches browser code, a CDN script loses its SRI hash, or a handler trusts a client-sent user id.

### Supabase dashboard
1. Authentication → Providers → Email: turn **Confirm email** ON.
2. Authentication → Attack Protection: turn **CAPTCHA** ON (Cloudflare Turnstile or hCaptcha) and **Leaked password protection** ON; set a minimum password length of 10+.
3. Authentication → URL Configuration: Site URL = the production domain; Redirect URLs = only that domain (no wildcards, no localhost in production).
4. Authentication → Sessions: set a JWT expiry of 1 hour or less.
5. Project Settings → API: keep the `service_role` key only in Vercel environment variables. If it was ever pasted anywhere else, rotate it.
6. Database → Backups / Point-in-time recovery: enable on a paid plan before real customers arrive.
7. Account → turn on 2FA for the Supabase login itself.

### GitHub
1. Settings → Branches → add a rule for `main`: require a pull request, require the `security-and-checks` jobs to pass, block force-pushes and deletions.
2. Settings → Code security: enable **Dependabot alerts**, **Secret scanning** and **Push protection**.
3. Turn on 2FA for the GitHub account.

### Vercel
1. Environment variables: scope secrets to Production/Preview as needed; never prefix a secret with `NEXT_PUBLIC_`/`VITE_`.
2. Settings → Deployment Protection: protect Preview deployments so only you can open them.
3. Set `ALLOWED_ORIGIN` to the exact production origin(s).
4. Turn on 2FA for the Vercel account.

### Razorpay / fal.ai / Groq
- Use restricted API keys where offered; set spend limits and alerts in each provider's dashboard so a leaked key has a ceiling.
- Rotate any key that has appeared in a chat, screenshot or commit.
