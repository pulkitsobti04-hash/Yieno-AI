<div align="center">

# Yieno AI

**All-in-One Generative AI Media & Studio Platform (v4.0)**

[![Live Platform](https://img.shields.io/badge/Live%20App-yieno--ai.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://yieno-ai.vercel.app)
[![React](https://img.shields.io/badge/React-18.3-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20DB-3ecf8e?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![Capacitor](https://img.shields.io/badge/Capacitor-Android%20Build-119eff?style=for-the-badge&logo=capacitor&logoColor=white)](https://capacitorjs.com)

*A multi-modal generative AI studio enabling creators, brands, and studios to generate production-ready videos, images, avatars, and voiceovers from a single unified workspace — deployed across Web and Android.*

</div>

---

## Platform Overview

**Yieno AI** consolidates fragmented AI generation workflows into one creator-first studio. From cinematic short-form reels and lip-synced talking heads to studio photography, product shoots, voice synthesis, and headless Agent API endpoints for desktop automation, Yieno AI streamlines end-to-end media production.

---

## Core Creative Suites

| Studio Module | Capabilities |
| :--- | :--- |
| **Video Generation Suite** | AI News Studio VFX, Talking Head Presenter, Motion Control Pro, Smart Shot Cinematic Reels, Music Video Sync, LipSync Pro, One-Click Video Background Replacement, and AI Influencer Personas. |
| **Image Generation Suite** | Multi-model image generation, studio portrait & character consistency, commercial product photography, style transfer, upscaling, and visual editing tools. |
| **Audio & Voice Suite** | Neural text-to-speech voiceovers, multilingual dubbing workflows, and automated audio-visual alignment. |
| **Agent API & Automation** | Authenticated programmatic API layer consumed by **Yieno Studio** (Windows desktop automation engine) for batch episode generation, asset pipelines, and scheduled publishing. |

---

## Technology Stack

- **Frontend:** React 18, Vite, Framer Motion, LiquidGL (WebGL glass effects), Lottie Web, Lucide Icons
- **Backend & Persistence:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`) with Row-Level Security (RLS), authentication, credit ledgers, and storage
- **Media Processing:** Sharp image pipeline & multi-provider generative AI orchestration
- **Cross-Platform Delivery:** Vercel Web Hosting + Capacitor 7 (`@capacitor/android`) for native Android packaging

---

## Development Setup

```bash
git clone https://github.com/pulkitsobti04-hash/Yieno-AI.git
cd Yieno-AI

npm install
npm run dev
```

### Available Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start the Vite local development server |
| `npm run build` | Compile production web bundle |
| `npm run preview` | Preview the production build locally |
| `npm run studio` | Launch local Studio server (`scripts/dev-studio.mjs`) |
| `npm run cap:sync` | Build web assets and sync into the Android Capacitor project |

---

## License & Ownership

**Proprietary Software — Copyright © 2025–2026 Yieno AI. All Rights Reserved.**  
Built by **[Pulkit Sobti](https://pulkit-sobti.vercel.app)** & the Yieno AI Engineering Team.
