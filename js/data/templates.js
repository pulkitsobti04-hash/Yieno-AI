/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/data/templates.js — single source of truth for the /templates library.
// Every `preview` path below is a real AI-generated render of that exact
// `prompt` (originally rendered via Cloudflare Workers AI — that provider
// integration has since been removed, but these are static, already-
// generated image files, so they're unaffected), self-hosted under
// template-previews/ (same pattern as videos/show1/), never stock
// photography and never a fallback substitute from a different prompt. If a
// template's prompt changes, its preview must be regenerated so the two
// never drift apart — a fallback-to-a-different-image scheme was tried here
// once and removed, since it silently showed the wrong picture for a prompt.
//
// NOTE: the asset folder is named "template-previews", NOT "templates" —
// this app's own SPA route lives at /templates, and Vercel's filesystem-first
// routing (see vercel.json's `{ "handle": "filesystem" }` step) would match a
// real templates/ directory before ever reaching the SPA rewrite, breaking
// the page in production. Never rename this folder to "templates".

export const TEMPLATE_CATEGORIES = [
  'Product', 'Portrait', 'Social', 'Thumbnail', 'Logo', 'Art', 'Interior', 'Food', 'Fashion', 'Anime', '3D', 'Cinematic',
];

const RAW_TEMPLATES = [
  // ---- Product ----
  {
    id: 'product-sneaker-studio',
    title: 'Studio Sneaker Shot',
    category: 'Product',
    prompt: 'A single white sneaker floating on a soft pastel pink background, studio lighting, minimal shadow, product photography, high detail',
    credits: 1,
  },
  {
    id: 'product-perfume-bottle',
    title: 'Perfume Bottle Ad',
    category: 'Product',
    prompt: 'A glass perfume bottle on a black reflective surface, dramatic rim lighting, gold accents, luxury product photography',
    credits: 1,
  },
  {
    id: 'product-watch-macro',
    title: 'Luxury Watch Macro',
    category: 'Product',
    prompt: 'Macro close-up of a luxury wristwatch face, brushed steel case, sharp focus on the dial, dark moody background, product photography',
    credits: 1,
  },
  {
    id: 'product-headphones-float',
    title: 'Floating Headphones',
    category: 'Product',
    prompt: 'Premium wireless headphones floating on a soft gradient background, dramatic studio lighting, reflective surface, product photography, high detail',
    credits: 1,
  },
  {
    id: 'product-skincare-set',
    title: 'Skincare Set',
    category: 'Product',
    prompt: 'A set of minimalist skincare bottles arranged on a marble surface, soft natural light, pastel green backdrop, clean beauty product photography',
    credits: 1,
  },

  // ---- Portrait ----
  {
    id: 'portrait-studio-headshot',
    title: 'Professional Headshot',
    category: 'Portrait',
    prompt: 'Professional studio headshot portrait of a person in business attire, soft key lighting, neutral grey background, sharp focus, photorealistic',
    credits: 1,
  },
  {
    id: 'portrait-cinematic-closeup',
    title: 'Cinematic Close-Up',
    category: 'Portrait',
    prompt: 'Cinematic close-up portrait, dramatic side lighting, shallow depth of field, film grain, moody color grade, photorealistic',
    credits: 1,
  },
  {
    id: 'portrait-golden-hour',
    title: 'Golden Hour Portrait',
    category: 'Portrait',
    prompt: 'Outdoor portrait during golden hour, warm backlight, soft bokeh background, natural light photography, photorealistic',
    credits: 1,
  },
  {
    id: 'portrait-studio-dramatic',
    title: 'Dramatic Studio Portrait',
    category: 'Portrait',
    prompt: 'Dramatic studio portrait with hard directional lighting, deep shadows, black background, high contrast black and white photography, photorealistic',
    credits: 1,
  },
  {
    id: 'portrait-outdoor-candid',
    title: 'Outdoor Candid Portrait',
    category: 'Portrait',
    prompt: 'Candid outdoor portrait, natural window light, soft smile, blurred green foliage background, editorial lifestyle photography, photorealistic',
    credits: 1,
  },

  // ---- Social ----
  {
    id: 'social-quote-card',
    title: 'Motivational Quote Card',
    category: 'Social',
    prompt: 'Minimalist social media quote card background, soft gradient from lavender to peach, clean abstract shapes, plenty of empty space for text overlay',
    credits: 1,
  },
  {
    id: 'social-story-bg',
    title: 'Instagram Story Background',
    category: 'Social',
    prompt: 'Vertical abstract gradient background, soft blurred neon shapes, purple and teal tones, modern social media aesthetic',
    credits: 1,
  },
  {
    id: 'social-flatlay',
    title: 'Lifestyle Flat Lay',
    category: 'Social',
    prompt: 'Overhead flat lay of a coffee cup, notebook, and plant on a marble desk, soft natural light, lifestyle photography, top-down view',
    credits: 1,
  },

  // ---- Thumbnail ----
  {
    id: 'thumbnail-tech-review',
    title: 'Tech Review Thumbnail',
    category: 'Thumbnail',
    prompt: 'YouTube thumbnail style image of a modern laptop glowing on a desk in a dark room, dramatic blue lighting, high contrast, eye-catching',
    credits: 1,
  },
  {
    id: 'thumbnail-travel-vlog',
    title: 'Travel Vlog Thumbnail',
    category: 'Thumbnail',
    prompt: 'Vibrant travel vlog thumbnail style photo of a tropical beach with turquoise water and palm trees, saturated colors, sunny, high energy',
    credits: 1,
  },
  {
    id: 'thumbnail-gaming-setup',
    title: 'Gaming Setup Thumbnail',
    category: 'Thumbnail',
    prompt: 'A colorful RGB-lit gaming desk with dual monitors and a mechanical keyboard, purple and blue neon lighting, dark room, tech product photography',
    credits: 1,
  },
  {
    id: 'thumbnail-cooking-show',
    title: 'Cooking Show Thumbnail',
    category: 'Thumbnail',
    prompt: 'Vibrant cooking show thumbnail style photo of a chef plating a colorful dish, bright studio lighting, bold saturated colors, high energy',
    credits: 1,
  },

  // ---- Logo ----
  {
    id: 'logo-minimal-mark',
    title: 'Minimal Brand Mark',
    category: 'Logo',
    prompt: 'A minimalist abstract geometric logo mark, single color navy blue, simple clean lines, centered on a plain white background, vector style',
    credits: 1,
  },
  {
    id: 'logo-emblem-badge',
    title: 'Emblem Badge Logo',
    category: 'Logo',
    prompt: 'A circular emblem badge logo design, vintage line-art style, symmetrical layout, dark navy ink on cream background, vector illustration',
    credits: 1,
  },
  {
    id: 'logo-tech-startup',
    title: 'Tech Startup Logo',
    category: 'Logo',
    prompt: 'A modern abstract tech startup logo mark, gradient blue to purple, geometric interlocking shapes, clean vector style, centered on white background',
    credits: 1,
  },
  {
    id: 'logo-coffee-shop',
    title: 'Coffee Shop Logo',
    category: 'Logo',
    prompt: 'A rustic circular coffee shop emblem, hand-drawn coffee bean and cup illustration, warm brown ink line art, vintage badge style, decorative border, no text or letters, cream background',
    credits: 1,
  },

  // ---- Art ----
  {
    id: 'art-watercolor-landscape',
    title: 'Watercolor Landscape',
    category: 'Art',
    prompt: 'Soft watercolor painting of rolling hills and a quiet lake at sunset, loose brush strokes, pastel color palette, fine art illustration',
    credits: 1,
  },
  {
    id: 'art-cyberpunk-city',
    title: 'Cyberpunk Cityscape',
    category: 'Art',
    prompt: 'Digital painting of a neon-lit cyberpunk city street at night, rain-soaked pavement reflecting pink and blue neon signs, cinematic concept art',
    credits: 1,
  },

  // ---- Anime ----
  {
    id: 'art-anime-character',
    title: 'Anime Character Portrait',
    category: 'Anime',
    prompt: 'Anime style character portrait, soft cel-shaded lighting, expressive eyes, pastel hair, clean line art, illustration',
    credits: 1,
  },

  // ---- Interior ----
  {
    id: 'interior-living-room',
    title: 'Modern Living Room',
    category: 'Interior',
    prompt: 'Modern minimalist living room interior, warm natural light through large windows, neutral tones, mid-century furniture, architectural photography',
    credits: 1,
  },
  {
    id: 'interior-cozy-cafe',
    title: 'Cozy Café Interior',
    category: 'Interior',
    prompt: 'Cozy café interior with wooden tables, hanging plants, warm pendant lighting, soft afternoon light through the window, interior photography',
    credits: 1,
  },
  {
    id: 'interior-modern-kitchen',
    title: 'Modern Kitchen',
    category: 'Interior',
    prompt: 'Modern minimalist kitchen interior, white marble countertops, matte black fixtures, warm pendant lighting, architectural photography',
    credits: 1,
  },
  {
    id: 'interior-bedroom-loft',
    title: 'Loft Bedroom',
    category: 'Interior',
    prompt: 'Cozy loft bedroom interior with exposed brick wall, warm string lights, soft linen bedding, large window with soft morning light, interior photography',
    credits: 1,
  },

  // ---- Food ----
  {
    id: 'food-burger-closeup',
    title: 'Gourmet Burger Close-Up',
    category: 'Food',
    prompt: 'Close-up of a gourmet cheeseburger with melting cheese and fresh lettuce, dark rustic wood table, dramatic side lighting, food photography',
    credits: 1,
  },
  {
    id: 'food-coffee-latte-art',
    title: 'Latte Art Coffee',
    category: 'Food',
    prompt: 'Top-down shot of a cappuccino with detailed latte art foam, on a rustic wooden table, warm soft lighting, food photography',
    credits: 1,
  },
  {
    id: 'food-dessert-plating',
    title: 'Fine Dining Dessert',
    category: 'Food',
    prompt: 'Elegant plated chocolate dessert with a mint garnish and powdered sugar, fine dining restaurant presentation, soft studio lighting, food photography',
    credits: 1,
  },
  {
    id: 'food-pizza-overhead',
    title: 'Overhead Pizza Shot',
    category: 'Food',
    prompt: 'Overhead shot of a fresh wood-fired pizza with melted cheese and basil, rustic wooden table, natural light, food photography, top-down view',
    credits: 1,
  },

  // ---- Fashion ----
  {
    id: 'fashion-editorial-pose',
    title: 'Editorial Fashion Pose',
    category: 'Fashion',
    prompt: 'High fashion editorial photo, model in a flowing designer dress, dramatic studio lighting, bold shadows, vogue-style photography',
    credits: 1,
  },
  {
    id: 'fashion-streetwear',
    title: 'Urban Streetwear Look',
    category: 'Fashion',
    prompt: 'Streetwear fashion photo, model in an oversized jacket and sneakers, urban city background, natural daylight, lifestyle fashion photography',
    credits: 1,
  },
  {
    id: 'fashion-accessory-flatlay',
    title: 'Accessory Flat Lay',
    category: 'Fashion',
    prompt: 'Flat lay of fashion accessories including sunglasses, a leather handbag, and a wristwatch, arranged on beige linen fabric, soft natural light',
    credits: 1,
  },
  {
    id: 'fashion-minimal-studio',
    title: 'Minimal Studio Fashion',
    category: 'Fashion',
    prompt: 'Minimalist fashion photo, model in monochrome outfit against a plain pastel backdrop, soft studio lighting, clean editorial style',
    credits: 1,
  },

  // ---- 3D ----
  {
    id: '3d-product-pedestal',
    title: '3D Product Render',
    category: '3D',
    prompt: 'A minimalist white bottle on a floating pedestal, 3D render, soft studio lighting, octane render, clean gradient background, high detail',
    credits: 1,
  },
  {
    id: '3d-isometric-room',
    title: 'Isometric Room Render',
    category: '3D',
    prompt: 'Isometric 3D render of a cozy bedroom interior, soft pastel colors, clean geometric shapes, octane render, miniature diorama style',
    credits: 1,
  },

  // ---- Cinematic ----
  {
    id: 'cinematic-city-dusk',
    title: 'City Skyline at Dusk',
    category: 'Cinematic',
    prompt: 'Cinematic wide shot of a city skyline at dusk, dramatic clouds, warm orange and blue tones, film grain, anamorphic lens flare, movie still',
    credits: 1,
  },
  {
    id: 'cinematic-desert-hero',
    title: 'Desert Hero Shot',
    category: 'Cinematic',
    prompt: 'Cinematic wide shot of a lone figure walking across a desert at sunset, long shadow, dramatic sky, film still, epic scale, movie poster lighting',
    credits: 1,
  },
];

// Every id maps to a real generated render at this exact path,
// deriving it here instead of repeating it 40 times so the filename and the
// id can never drift apart. No fallback/substitute image — if a preview file
// is ever missing, that's a bug to fix, not something to paper over by
// quietly showing a different prompt's picture.
export const TEMPLATES = RAW_TEMPLATES.map(t => ({ ...t, preview: `/template-previews/${t.id}.jpg` }));

export function getTemplate(id) {
  return TEMPLATES.find(t => t.id === id) || null;
}
