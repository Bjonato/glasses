'use strict';
/* Pictures. Each monster pose is painted once at 320 x 320 (feet at y = 300) and then only copied.
   Everything is bright with a light rim, because the glasses add light to the world and dark shapes vanish. */
const TAU = Math.PI * 2, INK = '#15101f';
const Art = (() => {
  const cache = new Map();
  let k;
  const ell = (x, y, rx, ry = rx, a = 0) => { k.beginPath(); k.ellipse(x, y, rx, ry, a, 0, TAU); };
  const poly = (...p) => { k.beginPath(); p.forEach(([x, y], i) => i ? k.lineTo(x, y) : k.moveTo(x, y)); k.closePath(); };
  const shade = (top, mid, low, y0 = 60, y1 = 300) => { const f = k.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, top); f.addColorStop(0.5, mid); f.addColorStop(1, low); return f; };
  const paint = (fill, rim, w = 6) => { k.fillStyle = fill; k.fill(); if (rim) { k.lineWidth = w; k.strokeStyle = rim; k.stroke(); } };
  const line = (color, w, ...p) => { k.beginPath(); p.forEach(([x, y], i) => i ? k.lineTo(x, y) : k.moveTo(x, y)); k.lineWidth = w; k.strokeStyle = color; k.stroke(); };
  function eyes(x, y, gap, r, mood, iris = INK) {
    for (const s of [-1, 1]) {
      const ex = x + s * gap;
      if (mood === 'dizzy') { line(INK, 6, [ex - r * 0.7, y - r * 0.7], [ex + r * 0.7, y + r * 0.7]); line(INK, 6, [ex + r * 0.7, y - r * 0.7], [ex - r * 0.7, y + r * 0.7]); continue; }
      ell(ex, y, r); paint('#fff'); ell(ex, y + r * 0.15, r * 0.52); paint(iris); ell(ex - r * 0.2, y - r * 0.1, r * 0.18); paint('#fff');
      const d = mood === 'attack' ? 0.75 : 0.35; // angry brow
      line(INK, 7, [ex - s * r * 1.1, y - r * (1.25 - d)], [ex + s * r * 1.1, y - r * (1.2 + d * 0.4)]);
    }
  }
  function mouth(x, y, w, mood) {
    if (mood === 'attack') {
      ell(x, y + w * 0.2, w, w * 0.62); paint('#5b0f2a', INK, 4);
      for (const i of [-0.55, 0, 0.55]) { poly([x + (i - 0.2) * w, y - w * 0.32], [x + (i + 0.2) * w, y - w * 0.32], [x + i * w, y + w * 0.12]); paint('#fff'); }
    } else { k.beginPath(); k.arc(x, y + (mood === 'dizzy' ? w * 0.6 : -w * 0.3), w * 0.7, mood === 'dizzy' ? Math.PI + 0.3 : 0.3, mood === 'dizzy' ? -0.3 : Math.PI - 0.3); k.lineWidth = 6; k.strokeStyle = INK; k.stroke(); }
  }
  const crown = (x, y, w) => { poly([x - w, y], [x - w * 1.15, y - w * 0.95], [x - w * 0.5, y - w * 0.45], [x, y - w * 1.15], [x + w * 0.5, y - w * 0.45], [x + w * 1.15, y - w * 0.95], [x + w, y]); paint(shade('#fff0a0', '#ffc531', '#d98200', y - w, y), '#fff6c4', 5); ell(x, y - w * 0.3, 8); paint('#ff4d6d'); };
  function slime(m, king) {
    const w = king ? 138 : 104, top = king ? 118 : 150;
    k.beginPath(); k.moveTo(160 - w, 288); k.bezierCurveTo(160 - w * 1.15, 200, 160 - w * 0.7, top, 160, top); k.bezierCurveTo(160 + w * 0.7, top, 160 + w * 1.15, 200, 160 + w, 288);
    k.quadraticCurveTo(160 + w * 0.6, 306, 160 + w * 0.3, 294); k.quadraticCurveTo(160, 310, 160 - w * 0.35, 294); k.quadraticCurveTo(160 - w * 0.7, 308, 160 - w, 288); k.closePath();
    paint(king ? shade('#d7a6ff', '#9b4df0', '#5519a8', top) : shade('#c9ff9a', '#5fd84a', '#168a3c', top), king ? '#ecd4ff' : '#e2ffc8');
    k.globalAlpha = 0.55; ell(160 - w * 0.5, top + 46, 20, 11, -0.7); paint('#fff'); for (const [x, y, r] of [[0.6, 255, 11], [-0.62, 265, 8], [0.42, 278, 6]]) { ell(160 + w * x, y, r); paint('#ffffff'); } k.globalAlpha = 1;
    eyes(160, 215, 36, king ? 25 : 22, m); mouth(160, 256, king ? 34 : 24, m); if (king) crown(160, 122, 52);
  }
  function bat(m) {
    const up = m === 'attack' ? 60 : 105;
    for (const s of [-1, 1]) { poly([160 + s * 35, 165], [160 + s * 95, up], [160 + s * 152, up + 55], [160 + s * 125, up + 80], [160 + s * 112, 205], [160 + s * 82, 178], [160 + s * 62, 222], [160 + s * 30, 205]); paint(shade('#9d8cff', '#6748d8', '#3a2193', up, 220), '#cfc4ff', 5); line('#cfc4ff', 4, [160 + s * 40, 172], [160 + s * 118, up + 62]); }
    for (const s of [-1, 1]) { poly([160 + s * 14, 130], [160 + s * 50, 84], [160 + s * 54, 150]); paint('#7d5cf0', '#cfc4ff', 5); }
    ell(160, 180, 60, 56); paint(shade('#b3a4ff', '#7a5cf0', '#4a2bb5', 124, 236), '#e0d8ff');
    eyes(160, 170, 25, 18, m, '#c4133d'); mouth(160, 202, 20, m); if (m !== 'attack') for (const s of [-1, 1]) { poly([160 + s * 14, 200], [160 + s * 5, 202], [160 + s * 9, 216]); paint('#fff'); }
  }
  function sword(x, y, a, len, wide, metal = ['#fff', '#b9cdf5', '#7b8fd0']) {
    k.save(); k.translate(x, y); k.rotate(a); poly([-wide, 0], [-wide * 0.8, -len + wide * 1.6], [0, -len], [wide * 0.8, -len + wide * 1.6], [wide, 0]); paint(shade(...metal, -len, 0), '#fff', 4); line('#7487c4', 3, [0, -8], [0, -len + wide * 2]);
    k.beginPath(); k.roundRect(-wide * 2.4, -4, wide * 4.8, 13, 6); paint('#ffc531', '#fff0b0', 3); k.beginPath(); k.roundRect(-6, 9, 12, 34, 5); paint('#a0562b', '#e0a070', 3); ell(0, 48, 8); paint('#ffc531'); k.restore();
  }
  function skeleton(m, knight, guard) {
    const bone = ['#fff', '#e9e4d2', '#a99fc0'], rim = '#fff';
    for (const s of [-1, 1]) { line('#d8d2c4', 17, [160 + s * 18, 236], [160 + s * 26, 290]); ell(160 + s * 32, 293, 19, 9); paint('#e9e4d2'); }
    if (knight) { poly([100, 160], [220, 160], [250, 292], [70, 292]); paint(shade('#ff5d73', '#b5173d', '#6b0a2c', 160), '#ff9aa8', 5); }
    k.beginPath(); k.roundRect(118, 158, 84, 84, 22); paint(knight ? shade('#a9b8e8', '#6273b8', '#39447d', 158, 242) : '#4b4068', knight ? '#dfe7ff' : '#8a7bb0', 5);
    if (!knight) for (const y of [176, 197, 218]) line('#f1ecdc', 11, [128, y], [192, y]); else { ell(160, 200, 14); paint('#ffc531', '#fff0b0', 4); }
    if (m === 'attack') sword(238, 150, 0.55, knight ? 130 : 108, 13); else sword(238, 226, 0.12, knight ? 130 : 105, 13);
    line('#e9e4d2', 14, [200, 172], [236, m === 'attack' ? 160 : 232]);
    ell(160, 104, 62, 56); paint(shade(...bone, 48, 160), rim); k.beginPath(); k.roundRect(128, 138, 64, 30, 10); paint('#e9e4d2', rim, 5); for (const x of [146, 160, 174]) line('#6d628c', 5, [x, 146], [x, 166]);
    for (const s of [-1, 1]) { ell(160 + s * 26, 108, 18, 20); paint(INK); if (m === 'dizzy') line('#ff6b81', 5, [160 + s * 26 - 9, 100], [160 + s * 26 + 9, 116]); else { ell(160 + s * 26, 110, m === 'attack' ? 11 : 8); paint(m === 'attack' ? '#ff3b4e' : '#59f0ff'); } }
    poly([154, 134], [166, 134], [160, 122]); paint(INK);
    if (knight) { k.beginPath(); k.moveTo(96, 96); k.bezierCurveTo(98, 20, 222, 20, 224, 96); k.lineTo(204, 82); k.lineTo(116, 82); k.closePath(); paint(shade('#dfe7ff', '#7f90d6', '#4a5699', 30, 96), '#fff', 5); for (const s of [-1, 1]) { k.beginPath(); k.moveTo(160 + s * 54, 66); k.quadraticCurveTo(160 + s * 108, 58, 160 + s * 100, 8); k.quadraticCurveTo(160 + s * 76, 40, 160 + s * 44, 42); k.closePath(); paint('#fff1cf', '#fff', 4); } }
    const [sx, sy, r] = guard ? [140, 205, 60] : [78, 218, 42];
    ell(sx, sy, r); paint(knight ? shade('#ff8a9a', '#c8204a', '#7a0d32', sy - r, sy + r) : shade('#ffcf87', '#c9772d', '#7c3f14', sy - r, sy + r), '#ffe9c7', 8); ell(sx, sy, r * 0.3); paint('#ffc531', '#fff3c4', 5);
  }
  function ghost(m) {
    k.globalAlpha = 0.93; k.beginPath(); k.moveTo(78, 270); k.bezierCurveTo(70, 60, 250, 60, 242, 270); for (let i = 0; i < 4; i++) k.quadraticCurveTo(242 - i * 41 - 10, i % 2 ? 300 : 236, 242 - (i + 1) * 41, i % 2 ? 262 : 280); k.closePath();
    paint(shade('#f2ffff', '#8fe9f5', '#2b8fc4', 110), '#fff'); k.globalAlpha = 1;
    for (const s of [-1, 1]) { const y = m === 'attack' ? 150 : 210; ell(160 + s * 92, y, 24, 15, s * (m === 'attack' ? -0.9 : 0.5)); paint('#c9f8ff', '#fff', 5); }
    if (m === 'attack') { for (const s of [-1, 1]) { ell(160 + s * 28, 160, 17, 23, s * 0.3); paint('#0d2c52'); ell(160 + s * 28, 163, 7); paint('#ff5470'); } ell(160, 214, 24, 32); paint('#0d2c52'); } else { eyes(160, 166, 28, 19, m, '#0d2c52'); ell(160, 208, 12, 10); paint('#0d2c52'); }
  }
  function flame(x, y, s) { k.beginPath(); k.moveTo(x - 22 * s, y); k.bezierCurveTo(x - 40 * s, y - 34 * s, x - 6 * s, y - 42 * s, x - 8 * s, y - 78 * s); k.bezierCurveTo(x + 18 * s, y - 60 * s, x + 14 * s, y - 42 * s, x + 20 * s, y - 34 * s); k.bezierCurveTo(x + 40 * s, y - 14 * s, x + 26 * s, y, x, y + 4 * s); k.closePath(); }
  function imp(m) {
    k.beginPath(); k.moveTo(196, 262); k.bezierCurveTo(270, 280, 270, 210, 250, 190); k.lineWidth = 9; k.strokeStyle = '#ff7a3c'; k.stroke(); poly([232, 196], [252, 160], [270, 196]); paint('#ffc531');
    for (const s of [-1, 1]) { k.beginPath(); k.moveTo(160 + s * 40, 92); k.quadraticCurveTo(160 + s * 100, 90, 160 + s * 88, 30); k.quadraticCurveTo(160 + s * 66, 60, 160 + s * 22, 70); k.closePath(); paint('#ffe3a6', '#fff', 5); ell(160 + s * 30, 290, 25, 12); paint('#d8361f', '#ffb38a', 5); }
    ell(160, 230, 56, 58); paint(shade('#ff9a55', '#ee4523', '#a01424', 172, 290), '#ffc9a3'); ell(160, 244, 30, 34); paint('#ffb35c');
    ell(160, 132, 76, 64); paint(shade('#ffb068', '#f4502a', '#b51b28', 68, 196), '#ffd4b5'); eyes(160, 128, 32, 21, m); mouth(160, 166, 25, m);
    for (const s of [-1, 1]) { const y = m === 'attack' ? 118 : 226; line('#f4502a', 18, [160 + s * 52, 212], [160 + s * 100, y]); if (m === 'attack') { flame(160 + s * 106, y + 14, 0.75); paint('#ff9d2e', '#fff0a0', 5); flame(160 + s * 106, y + 12, 0.4); paint('#fff6c0'); } else { ell(160 + s * 100, y, 14); paint('#f4502a', '#ffc9a3', 4); } }
  }
  function dragon(m) {
    for (const s of [-1, 1]) { const u = m === 'attack' ? 18 : 48; poly([160 + s * 40, 190], [160 + s * 80, u], [160 + s * 156, u + 40], [160 + s * 138, 130], [160 + s * 150, 196], [160 + s * 110, 186], [160 + s * 92, 236]); paint(shade('#ffb347', '#d8321f', '#7a0b2b', u, 240), '#ffd9a3', 5); for (const e of [[150, u + 46], [136, 136]]) line('#ffcf8a', 4, [160 + s * 60, 150], [160 + s * e[0], e[1]]); }
    ell(160, 240, 72, 60); paint(shade('#ff8a4d', '#cf2a2a', '#7a0b2b', 180, 300), '#ffc9a3'); for (const [y, w] of [[216, 34], [240, 42], [264, 38]]) { k.beginPath(); k.roundRect(160 - w, y - 9, w * 2, 18, 9); paint('#ffd277'); }
    for (const s of [-1, 1]) { ell(160 + s * 60, 290, 28, 13); paint('#cf2a2a', '#ffc9a3', 5); k.beginPath(); k.moveTo(160 + s * 30, 72); k.quadraticCurveTo(160 + s * 78, 62, 160 + s * 80, 6); k.quadraticCurveTo(160 + s * 50, 36, 160 + s * 8, 52); k.closePath(); paint('#fff0cf', '#fff', 5); }
    ell(160, 112, 70, 58); paint(shade('#ffa45c', '#e23a26', '#9c1230', 54, 170), '#ffd4b5'); ell(160, 152, 54, 36); paint(shade('#ffbd7a', '#f0532f', '#b51b28', 116, 190), '#ffd4b5', 5);
    for (const s of [-1, 1]) { ell(160 + s * 18, 136, 6, 5); paint(INK); } eyes(160, 96, 32, 20, m, '#c46a00');
    if (m === 'attack') { ell(160, 170, 36, 22); paint('#5b0f1a', INK, 4); flame(160, 184, 0.55); paint('#ffb52e', '#fff2a8', 4); for (const s of [-1, 1]) { poly([160 + s * 30, 156], [160 + s * 18, 155], [160 + s * 24, 172]); paint('#fff'); } } else { line(INK, 6, [122, 160], [142, 170], [178, 170], [198, 160]); for (const s of [-1, 1]) { poly([160 + s * 26, 168], [160 + s * 14, 170], [160 + s * 20, 184]); paint('#fff'); } }
  }
  const MAKERS = {
    slime: m => slime(m), king: m => slime(m, true), bat, ghost, imp, dragon,
    skeleton: (m, g) => skeleton(m, false, g), knight: (m, g) => skeleton(m, true, g),
  };
  function get(key, make, size = 320) {
    if (!cache.has(key)) { const c = document.createElement('canvas'); c.width = c.height = size; k = c.getContext('2d'); k.lineJoin = k.lineCap = 'round'; make(); cache.set(key, c); }
    return cache.get(key);
  }
  const monster = (kind, mood, guard = false) => get(kind + mood + guard, () => MAKERS[kind](mood, guard));

  /* Signs and items, drawn inside a 160 px square. */
  const ICONS = {
    fight() { sword(48, 116, 0.75, 96, 9); sword(112, 116, -0.75, 96, 9); },
    elite() { ell(80, 70, 48, 44); paint(shade('#fff', '#ffd5d5', '#ff8a8a', 26, 114), '#fff', 5); k.beginPath(); k.roundRect(56, 96, 48, 32, 9); paint('#ffdada', '#fff', 4); for (const s of [-1, 1]) { ell(80 + s * 20, 74, 13, 15); paint('#7a0b2b'); ell(80 + s * 20, 76, 5); paint('#ff3b4e'); } for (const x of [70, 80, 90]) line('#a33', 4, [x, 106], [x, 126]); },
    treasure() { ICONS.chest(); },
    chest() { k.beginPath(); k.roundRect(22, 74, 116, 62, 9); paint(shade('#d98a45', '#a7562a', '#6e3216', 74, 136), '#ffd2a1', 5); k.beginPath(); k.moveTo(22, 78); k.bezierCurveTo(22, 26, 138, 26, 138, 78); k.closePath(); paint(shade('#f0a55c', '#c06a33', '#8a4420', 36, 78), '#ffd2a1', 5); for (const x of [42, 118]) line('#ffc531', 9, [x, 48], [x, 134]); k.beginPath(); k.roundRect(66, 64, 28, 32, 6); paint('#ffc531', '#fff3c4', 4); ell(80, 78, 5); paint(INK); },
    camp() { flame(80, 118, 1.15); paint('#ff7a2e', '#ffd277', 6); flame(80, 117, 0.65); paint('#fff0a0'); line('#b0663a', 15, [36, 134], [124, 116]); line('#d98a45', 15, [36, 116], [124, 134]); },
    shop() { k.beginPath(); k.moveTo(58, 52); k.bezierCurveTo(-6, 146, 40, 142, 80, 142); k.bezierCurveTo(120, 142, 166, 146, 102, 52); k.closePath(); paint(shade('#e6b577', '#b5793b', '#7a4a1c', 52, 142), '#ffe2b8', 5); poly([54, 50], [40, 24], [66, 34], [80, 20], [94, 34], [120, 24], [106, 50]); paint('#d99b57', '#ffe2b8', 4); line('#ff4d6d', 9, [56, 53], [104, 53]); ell(80, 100, 22); paint('#ffc531', '#fff3c4', 5); },
    boss() { ICONS.elite(); crown(80, 38, 30); },
    stairs() { for (let i = 0; i < 4; i++) { k.beginPath(); k.roundRect(22 + i * 29, 38 + i * 25, 116 - i * 29, 26, 4); paint(['#cfc4ff', '#a493f0', '#7a68d0', '#5546a8'][i], '#ece6ff', 3); } },
    potion() { k.beginPath(); k.moveTo(66, 34); k.lineTo(66, 62); k.bezierCurveTo(14, 84, 28, 142, 80, 142); k.bezierCurveTo(132, 142, 146, 84, 94, 62); k.lineTo(94, 34); k.closePath(); paint(shade('#ffd3dc', '#ff4d6d', '#b5123f', 40, 142), '#fff', 6); k.beginPath(); k.roundRect(60, 18, 40, 20, 5); paint('#c98a4b', '#ffe2b8', 4); ell(56, 98, 8, 14, 0.4); paint('#ffffffcc'); },
    leave() { line('#8dffb0', 16, [34, 80], [118, 80]); line('#8dffb0', 16, [88, 46], [122, 80], [88, 114]); },
    blade() { sword(58, 118, 0.5, 104, 13, ['#fff', '#8fe8ff', '#2f9ad8']); },
    heart() { k.beginPath(); k.moveTo(80, 138); k.bezierCurveTo(-8, 78, 38, 14, 80, 52); k.bezierCurveTo(122, 14, 168, 78, 80, 138); k.closePath(); paint(shade('#ffa0b2', '#ff3d63', '#b00f41', 30, 138), '#ffe0e7', 6); ell(54, 60, 9, 13, 0.7); paint('#ffffffcc'); },
    gloves() { k.beginPath(); k.roundRect(48, 100, 66, 38, 9); paint('#ffc531', '#fff3c4', 5); for (const [x, y] of [[56, 40], [74, 30], [92, 36]]) { k.beginPath(); k.roundRect(x - 9, y, 19, 60, 9); paint('#5fd8a0', '#d5ffe9', 4); } k.beginPath(); k.roundRect(46, 66, 68, 44, 14); paint(shade('#8ff0c0', '#35b87c', '#1a7d52', 66, 110), '#d5ffe9', 5); k.beginPath(); k.roundRect(106, 62, 20, 40, 10); paint('#5fd8a0', '#d5ffe9', 4); },
    mirror() { k.beginPath(); k.moveTo(80, 18); k.quadraticCurveTo(112, 34, 136, 34); k.quadraticCurveTo(138, 110, 80, 144); k.quadraticCurveTo(22, 110, 24, 34); k.quadraticCurveTo(48, 34, 80, 18); k.closePath(); paint(shade('#f4ffff', '#7fdcff', '#3578d0', 18, 144), '#fff', 7); line('#ffffffcc', 11, [52, 92], [96, 48]); line('#ffffffcc', 6, [70, 100], [106, 64]); },
    ember() { ell(80, 100, 40); k.lineWidth = 17; k.strokeStyle = '#ffc531'; k.stroke(); k.lineWidth = 4; k.strokeStyle = '#fff3c4'; ell(80, 100, 49); k.stroke(); flame(80, 66, 0.62); paint('#ff6a2e', '#ffe08a', 4); },
    fang() { k.beginPath(); k.moveTo(48, 30); k.quadraticCurveTo(114, 22, 116, 40); k.quadraticCurveTo(112, 104, 70, 142); k.quadraticCurveTo(76, 80, 48, 30); k.closePath(); paint(shade('#fff', '#f4ead4', '#c9b0a0', 26, 142), '#fff', 6); line('#ff4d6d', 11, [50, 36], [114, 38]); ell(72, 136, 8); paint('#ff3d63'); },
  };
  const icon = name => get('icon' + name, () => ICONS[name](), 160);
  const mine = () => get('mysword', () => sword(160, 256, 0, 226, 19, ['#fff', '#a8d4ff', '#5a86d8']));
  const guard = () => get('myshield', () => { k.scale(2, 2); ICONS.mirror(); });
  return { monster, icon, mine, guard };
})();
