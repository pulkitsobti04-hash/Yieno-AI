# 🌟 Yieno AI — Generative AI Media Platform

> Create. Generate. Dominate.

India's first AI-powered video production & automation 
platform built for creators, brands & studios.

---

## ⚡ What is Yieno AI?

Yieno AI is a next-generation generative AI media platform 
that lets anyone create professional-quality videos, images, 
and audio content in minutes — without any editing skills.

Think of it as your entire creative studio, run by AI.

---

## 🎯 Core Features

### 🎬 Video Tools
- AI News Studio VFX — broadcast quality news intros
- Talking Head Generator — lip synced AI presenter
- Motion Control Pro — camera motion & VFX
- Smart Shot: Cinematic Reels — AI directed cuts
- Music Video Sync — beat matched visuals
- LipSync Pro — perfect lip sync every time
- Video Background Changer — one click swap
- AI Influencer Creator — build your AI persona

### 🖼️ Image Tools
- GPT Image 2.0 — hyper realistic imagery
- Character Builder — consistent AI characters
- 3D World Generator — immersive environments

### 🎙️ Audio Tools
- Voice Clone Studio — clone any voice with AI
- Beat Matcher — sync audio to video
- Audio Enhance — clean and upgrade audio quality

### 🤖 Automation Tools
- Reels Factory — 30 ready posts per month
- AI News Anchor — auto Hindi/English broadcasts
- RSS News Scrape to Script — auto content pipeline
- Social Sync Engine — auto post to YouTube & TikTok
- WhatsApp Business Video Bot — auto video replies

---

## 🇮🇳 Built for India

| Feature | Details |
|---|---|
| 💳 Payments | UPI, Razorpay, NetBanking, Cards |
| 🗣️ Languages | Hindi, Tamil, Telugu, Bengali + 8 more |
| 💰 Pricing | Starting ₹199/mo |
| 📱 Export | WhatsApp, Instagram, YouTube, TikTok |
| 📺 Content | Cricket, Bollywood, News, D2C, Reels |

---

## 💰 Pricing

| Plan | Price | Credits |
|---|---|---|
| Free | ₹0/mo | 200 daily |
| Starter | ₹199/mo | 4,000/mo |
| Pro | ₹799/mo | 12,000/mo |
| Studio | ₹1,999/mo | 24,000/mo |

**Credit costs:**
- 1 Image = 1 Credit
- 10s Talking Head = 5 Credits
- 10s Advanced Video = 15 Credits

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JS ES6 |
| Animations | Framer Motion |
| Styling | Tailwind CSS |
| Icons | Lucide Icons |
| Font | Space Grotesk |
| Payments | Razorpay |
| Hosting | Vercel |
| Repo | GitHub Private |

---

## 📁 Project Structure

## Android APK

The Android app is a WebView wrapper for the live site at `https://yieno-ai.vercel.app/`. It requires an internet connection and does not work offline; API requests, sign-in, and payments continue to use the hosted services.

With Node.js, JDK 17, and Android SDK platform 35 installed, build a shareable debug APK from Windows PowerShell:

```powershell
npm install
npm run cap:sync
Push-Location android
.\gradlew.bat assembleDebug
Pop-Location
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. Send that file to an Android user, who may need to allow installs from their file-sharing app. This debug build is suitable for direct testing and sharing; Play Store distribution requires a separately signed release build.
