// scripts/generate_lottie_clouds.js
// Generates a rich, 200-frame Lottie JSON animation asset for "Imagination to Creation"
// 6 independent clouds for the 5 real models + finale, slow deliberate pacing.
import fs from 'fs';
import path from 'path';

function createLottie() {
  const lottie = {
    v: "5.7.4",
    fr: 30,
    ip: 0,
    op: 200,
    w: 800,
    h: 800,
    nm: "Imagination To Creation - Clouds In Hands",
    ddd: 0,
    assets: [],
    layers: []
  };

  function cloudPath(scale = 1) {
    return {
      c: true,
      v: [
        [-80 * scale, 20 * scale], [-60 * scale, -25 * scale], [-15 * scale, -45 * scale],
        [35 * scale, -40 * scale], [70 * scale, -15 * scale], [85 * scale, 20 * scale],
        [60 * scale, 45 * scale], [-40 * scale, 45 * scale]
      ],
      i: [
        [-15 * scale, 10 * scale], [-20 * scale, 15 * scale], [-25 * scale, 0],
        [-20 * scale, -15 * scale], [-15 * scale, -20 * scale], [0, -20 * scale],
        [15 * scale, -10 * scale], [20 * scale, 10 * scale]
      ],
      o: [
        [15 * scale, -10 * scale], [20 * scale, -15 * scale], [25 * scale, 0],
        [20 * scale, 15 * scale], [15 * scale, 20 * scale], [0, 20 * scale],
        [-15 * scale, 10 * scale], [-20 * scale, -10 * scale]
      ]
    };
  }

  function leftHandPath() {
    return {
      c: true,
      v: [[-190, 190], [-135, 95], [-95, 75], [-65, 88], [-42, 118], [-52, 160], [-115, 215]],
      i: [[-15, 30], [-25, 15], [-20, -10], [-15, -15], [0, -20], [15, -15], [25, -20]],
      o: [[15, -30], [25, -15], [20, 10], [15, 15], [0, 20], [-15, 15], [-25, 20]]
    };
  }

  function rightHandPath() {
    return {
      c: true,
      v: [[190, 190], [135, 95], [95, 75], [65, 88], [42, 118], [52, 160], [115, 215]],
      i: [[15, 30], [25, 15], [20, -10], [15, -15], [0, -20], [-15, -15], [-25, -20]],
      o: [[-15, -30], [-25, -15], [-20, 10], [-15, 15], [0, 20], [15, 15], [25, 20]]
    };
  }

  // 1. Ambient Glow Aura
  lottie.layers.push({
    ddd: 0, ind: 1, ty: 4, nm: "Ambient Aura", sr: 1,
    ks: {
      o: { a: 1, k: [{ t: 0, s: [45], e: [75] }, { t: 100, s: [75], e: [45] }, { t: 200, s: [45] }] },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [400, 420, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: { a: 1, k: [{ t: 0, s: [100, 100, 100], e: [120, 120, 100] }, { t: 100, s: [120, 120, 100], e: [100, 100, 100] }, { t: 200, s: [100, 100, 100] }] }
    },
    ao: 0,
    shapes: [{
      ty: "gr",
      it: [
        { ty: "el", d: 1, p: { a: 0, k: [0, 0] }, s: { a: 0, k: [460, 400] }, nm: "Aura Ellipse" },
        {
          ty: "gf", t: 2, s: { a: 0, k: [0, 0] }, e: { a: 0, k: [230, 200] },
          g: { p: 3, k: { a: 0, k: [0, 0, 0.85, 1, 0.5, 0.43, 0.77, 1, 1, 0.02, 0.04, 0.08] } },
          o: { a: 0, k: 55 }, nm: "Aura Gradient"
        },
        { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } }
      ],
      nm: "Aura Group"
    }],
    ip: 0, op: 200, st: 0, bm: 0
  });

  // Helper to add a cloud layer with specific reveal timing
  function addCloudLayer(ind, name, startFrame, endFrame, startPos, endPos, endRot, scale, gradColors) {
    lottie.layers.push({
      ddd: 0, ind, ty: 4, nm: name, sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            { t: 0, s: [95], e: [95] },
            { t: startFrame, s: [95], e: [85] },
            { t: endFrame - 10, s: [85], e: [0] },
            { t: endFrame, s: [0] }
          ]
        },
        r: {
          a: 1,
          k: [
            { t: 0, s: [0], e: [0] },
            { t: startFrame, s: [0], e: [endRot * 0.7] },
            { t: endFrame, s: [endRot] }
          ]
        },
        p: {
          a: 1,
          k: [
            { t: 0, s: [...startPos, 0], e: [...startPos, 0] },
            { t: startFrame, s: [...startPos, 0], e: [...endPos, 0] },
            { t: endFrame, s: [...endPos, 0] }
          ]
        },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [100 * scale, 100 * scale, 100], e: [100 * scale, 100 * scale, 100] },
            { t: startFrame, s: [100 * scale, 100 * scale, 100], e: [150 * scale, 150 * scale, 100] },
            { t: endFrame, s: [175 * scale, 175 * scale, 100] }
          ]
        }
      },
      ao: 0,
      shapes: [{
        ty: "gr",
        it: [
          { ty: "sh", ks: { a: 0, k: cloudPath() }, nm: "Cloud Shape" },
          {
            ty: "gf", t: 2, s: { a: 0, k: [0, -20] }, e: { a: 0, k: [70, 70] },
            g: { p: 3, k: { a: 0, k: gradColors } },
            o: { a: 0, k: 92 }, nm: "Cloud Fill"
          },
          { ty: "st", c: { a: 0, k: [0, 0.85, 1, 0.45] }, w: { a: 0, k: 2.2 }, o: { a: 0, k: 65 }, nm: "Glow Stroke" },
          { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } }
        ],
        nm: name + " Group"
      }],
      ip: 0, op: 200, st: 0, bm: 0
    });
  }

  // 2. Cloud 1: Nano Banana 2 (Top-Right, frames 20 to 58)
  addCloudLayer(2, "Cloud 1 - Nano Banana 2", 20, 58, [450, 360], [680, 160], 28, 1.1,
    [0, 0.95, 0.98, 1, 0.5, 0.43, 0.77, 1, 1, 0.12, 0.31, 0.84]);

  // 3. Cloud 2: Nano Banana 2 Pro (Bottom-Left, frames 52 to 92)
  addCloudLayer(3, "Cloud 2 - Nano Banana 2 Pro", 52, 92, [350, 390], [130, 580], -26, 1.05,
    [0, 0.91, 0.95, 1, 0.5, 0.43, 0.77, 1, 1, 0.12, 0.31, 0.84]);

  // 4. Cloud 3: GPT Image 2 (Top-Left, frames 86 to 126)
  addCloudLayer(4, "Cloud 3 - GPT Image 2", 86, 126, [360, 340], [140, 170], -22, 1.15,
    [0, 1, 1, 1, 0.5, 0.54, 0.82, 1, 1, 0.12, 0.31, 0.84]);

  // 5. Cloud 4: FLUX.2 Pro (Bottom-Right, frames 120 to 160)
  addCloudLayer(5, "Cloud 4 - FLUX.2 Pro", 120, 160, [440, 390], [670, 580], 24, 1.1,
    [0, 0.95, 0.98, 1, 0.5, 0.43, 0.77, 1, 1, 0.05, 0.12, 0.45]);

  // 6. Cloud 5: Grok Imagine (Top-Center, frames 150 to 185)
  addCloudLayer(6, "Cloud 5 - Grok Imagine", 150, 185, [400, 330], [400, 90], 12, 1.25,
    [0, 1, 1, 1, 0.5, 0.65, 0.88, 1, 1, 0.0, 0.85, 1.0]);

  // 7. Character Hands Layer (Meditative breath, then opens gently on frames 165-200)
  lottie.layers.push({
    ddd: 0, ind: 7, ty: 4, nm: "Character Cupped Hands", sr: 1,
    ks: {
      o: { a: 1, k: [{ t: 0, s: [90], e: [95] }, { t: 100, s: [95], e: [90] }, { t: 200, s: [90] }] },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [400, 420, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: {
        a: 1,
        k: [
          { t: 0, s: [100, 100, 100], e: [102, 102, 100] },
          { t: 100, s: [102, 102, 100], e: [106, 104, 100] },
          { t: 165, s: [106, 104, 100], e: [126, 114, 100] },
          { t: 200, s: [126, 114, 100] }
        ]
      }
    },
    ao: 0,
    shapes: [{
      ty: "gr",
      it: [
        { ty: "sh", ks: { a: 0, k: leftHandPath() }, nm: "Left Hand Shape" },
        { ty: "sh", ks: { a: 0, k: rightHandPath() }, nm: "Right Hand Shape" },
        {
          ty: "gf", t: 1, s: { a: 0, k: [0, 80] }, e: { a: 0, k: [0, 220] },
          g: { p: 4, k: { a: 0, k: [0, 0.95, 0.98, 1, 0.3, 0.43, 0.77, 1, 0.7, 0.12, 0.31, 0.84, 1, 0.02, 0.04, 0.08] } },
          o: { a: 0, k: 88 }, nm: "Hands Fill"
        },
        { ty: "st", c: { a: 0, k: [0, 0.85, 1, 0.8] }, w: { a: 0, k: 3 }, o: { a: 0, k: 85 }, nm: "Hands Rim Stroke" },
        { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } }
      ],
      nm: "Hands Group"
    }],
    ip: 0, op: 200, st: 0, bm: 0
  });

  // 8. Core Bloom / Sparks (Flashes on release frames 170-200)
  lottie.layers.push({
    ddd: 0, ind: 8, ty: 4, nm: "Core Spark Bloom", sr: 1,
    ks: {
      o: {
        a: 1,
        k: [
          { t: 0, s: [20], e: [45] },
          { t: 100, s: [45], e: [90] },
          { t: 175, s: [90], e: [100] },
          { t: 200, s: [35] }
        ]
      },
      r: { a: 1, k: [{ t: 0, s: [0], e: [90] }, { t: 200, s: [240] }] },
      p: { a: 0, k: [400, 400, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: {
        a: 1,
        k: [
          { t: 0, s: [80, 80, 100], e: [110, 110, 100] },
          { t: 175, s: [140, 140, 100], e: [240, 240, 100] },
          { t: 200, s: [260, 260, 100] }
        ]
      }
    },
    ao: 0,
    shapes: [{
      ty: "gr",
      it: [
        { ty: "el", d: 1, p: { a: 0, k: [0, 0] }, s: { a: 0, k: [80, 80] }, nm: "Core Spark" },
        { ty: "fl", c: { a: 0, k: [0, 0.85, 1, 1] }, o: { a: 0, k: 90 }, nm: "Spark Fill" },
        { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } }
      ],
      nm: "Spark Group"
    }],
    ip: 0, op: 200, st: 0, bm: 0
  });

  return lottie;
}

const animData = createLottie();
const outputPath = path.resolve('public/assets/animations/clouds-in-hands.json');
fs.writeFileSync(outputPath, JSON.stringify(animData, null, 2), 'utf-8');
console.log(`Lottie animation successfully updated at ${outputPath} (200 frames, 5 models)`);
