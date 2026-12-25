'use strict';
/* Screen, sound and controls for Gloamdeep. */
{
  const $ = id => document.getElementById(id);
  const canvas = $('c'), g = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEG = 30; // the display is about 20 degrees wide, so 30 px a degree keeps monsters fixed in the room as you turn
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('gloamdeep.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('gloamdeep.' + k, JSON.stringify(v)); } catch { /* storage off: play on */ } },
  };
  let sound = store.get('sound', true), best = store.get('best', 0);
  let screen = 'title', game = null, view = 0, yawShift = 0, clock = 0, last = 0, raf = 0, lastAct = -999, pushed = false, endAt = 0, asked = false;
  let bits = [], pops = [], ghosts = [], swipes = [], banner = null, shake = 0, red = 0, door = 0, swingT = 9, swingSide = 1, taught = store.get('taught', {});

  /* ---------- Sound ---------- */
  let ac = null;
  function tone(freq, to, len, vol = 0.12, type = 'triangle', wait = 0, pan = 0) {
    if (!sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime + wait, o = ac.createOscillator(), v = ac.createGain(), p = ac.createStereoPanner();
      o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len); p.pan.value = Math.max(-1, Math.min(1, pan));
      v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(v).connect(p).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
    } catch { /* no audio: play on */ }
  }
  const run3 = (notes, len, vol, gap, type) => notes.forEach((f, i) => tone(f, f, len, vol, type, i * gap));

  /* ---------- Drawing ---------- */
  const X = ang => 300 + (ang - view) * DEG;
  const FEET = 505;
  function label(text, x, y, size, color = '#fff', align = 'center') {
    g.font = `800 ${size}px ui-rounded,"SF Pro Rounded",Nunito,system-ui,sans-serif`; g.textAlign = align; g.lineJoin = 'round';
    g.lineWidth = 8; g.strokeStyle = '#000'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
  }
  const TINT = [['#3e8a5a', '#1d4a32'], ['#7a86c8', '#363d6e'], ['#c8643a', '#5e2618']];
  function room() {
    // A few glowing stones and torches mark the room; the rest stays clear so you can see through it.
    const [lit, dim] = TINT[game.floor]; g.lineWidth = 3; g.strokeStyle = dim;
    for (const y of [420, 462, 520]) { g.beginPath(); g.moveTo(0, y); g.lineTo(600, y); g.stroke(); }
    for (let a = -90; a <= 90; a += 6) { const top = 300 + (a - view) * 21, low = 300 + (a - view) * 44; if (low < -300 || low > 900) continue; g.beginPath(); g.moveTo(top, 420); g.lineTo(low, 600); g.stroke(); }
    for (let i = -6; i <= 6; i++) {
      const x = 300 + (i * 11 + 5.5 - view) * 21; if (x < -60 || x > 660) continue;
      g.fillStyle = dim; g.strokeStyle = lit; g.lineWidth = 3;
      for (const [dx, dy, w] of [[-24, 0, 44], [-38, 20, 34], [2, 20, 40], [-20, 40, 36]]) { g.beginPath(); g.roundRect(x + dx, 330 + dy, w, 16, 4); g.fill(); g.stroke(); }
      if (i % 2 === 0) {
        g.fillStyle = '#8a5a35'; g.fillRect(x - 4, 252, 8, 44); const f = still ? 0 : Math.sin(clock * 9 + i) * 3;
        g.fillStyle = '#ff8a2e'; g.beginPath(); g.ellipse(x, 236 - f, 13, 22 + f, 0, 0, TAU); g.fill(); g.fillStyle = '#fff0a0'; g.beginPath(); g.ellipse(x, 242 - f, 6, 11, 0, 0, TAU); g.fill();
      }
    }
  }
  function monster(m) {
    const k = MONSTERS[m.kind], x = X(m.ang), s = (1 - m.dist * 0.5) * (k.boss ? 1.28 : 1), since = game.time - m.hitAt;
    if (x < -260 || x > 860) return;
    const winding = m.wind > 0, close = winding ? 1 - m.wind / m.windMax : 0, open = m.open > 0.5;
    const mood = m.stun ? 'dizzy' : winding || open ? 'attack' : 'idle';
    const img = Art.monster(m.kind, mood, game.guarding(m) || (m.dist > 0 && !!k.guards)), fly = m.kind === 'bat' || m.kind === 'ghost';
    const bob = still ? 0 : Math.sin(m.age * (fly ? 5 : 3.2)), lunge = open ? (m.open - 0.5) / 0.3 : 0;
    const size = 320 * s * (1 + close * 0.1 + lunge * 0.25), feet = 420 + (FEET - 420) * (1 - m.dist) + (fly ? -34 * s + bob * 10 : 0);
    const kick = since < 0.18 ? Math.sin(since * 90) * 9 : 0;
    g.save(); g.translate(x + kick, feet); g.scale(1 - bob * 0.02, 1 + (fly ? 0 : bob * 0.025) - (since < 0.12 ? 0.09 : 0));
    g.globalAlpha = game.hidden(m) ? 0.16 : 1; g.drawImage(img, -size / 2, -size * 0.94, size, size);
    if (since < 0.1) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.7; g.drawImage(img, -size / 2, -size * 0.94, size, size); }
    g.restore();
    const top = Math.max(98, feet - size * (m.kind === 'slime' ? 0.58 : m.kind === 'bat' ? 0.76 : 0.97));
    const w = k.boss ? 220 : 110;
    if (m.dist < 0.6 && !game.hidden(m)) { g.fillStyle = '#3a2030'; g.beginPath(); g.roundRect(x - w / 2, top - 6, w, 13, 6); g.fill(); g.fillStyle = '#ff4d6d'; g.beginPath(); g.roundRect(x - w / 2, top - 6, Math.max(10, w * m.hp / m.max), 13, 6); g.fill(); }
    if (m.stun) for (let i = 0; i < 3; i++) { const a = clock * 5 + i * TAU / 3; star(x + Math.cos(a) * 58 * s, feet - size * 0.72 + Math.sin(a) * 14, 11, '#ffe27a'); }
    if (winding && !m.stun) {
      // The ring closes on the monster; block as it turns blue.
      const now = m.wind < 0.5, r = (70 + 110 * (m.wind / m.windMax)) * s, y = feet - size * (m.kind === 'slime' || m.kind === 'king' ? 0.28 : 0.42);
      g.lineWidth = now ? 12 : 7; g.strokeStyle = now ? '#59d8ff' : '#ffc857'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      if (now) label('BLOCK', x, Math.max(130, top - 18), 34, '#8fe8ff');
    }
  }
  function star(x, y, r, color) { g.fillStyle = color; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  const nameOf = t => t.type === 'door' ? DOORS[t.to] : t.type === 'relic' ? RELICS[t.relic] : { chest: { name: 'Chest', say: 'Open it' }, camp: { name: 'Campfire', say: 'Rest and heal' }, potion: { name: 'Potion', say: 'Heals three hearts' }, leave: { name: 'Leave', say: 'On to the next room' } }[t.type];
  function thing(t, chosen) {
    const x = X(t.ang); if (x < -160 || x > 760) return;
    const lift = chosen && !still ? Math.sin(clock * 4) * 5 : 0, big = chosen ? 1.08 : 0.92;
    g.save(); g.translate(x, 330); g.scale(big, big);
    if (t.type === 'door') {
      const arch = (w, h) => { g.beginPath(); g.moveTo(-w, 150); g.lineTo(-w, -h); g.bezierCurveTo(-w, -h - w * 1.25, w, -h - w * 1.25, w, -h); g.lineTo(w, 150); g.closePath(); };
      const [lit, dim] = TINT[game.floor]; arch(116, 40); g.fillStyle = dim; g.fill(); g.lineWidth = 6; g.strokeStyle = chosen ? '#ffe9a8' : lit; g.stroke();
      arch(88, 34); g.fillStyle = '#0c0a14'; g.fill(); g.lineWidth = 4; g.strokeStyle = lit; g.stroke();
      g.drawImage(Art.icon(t.to), -75, -68 + lift, 150, 150);
    } else {
      const size = t.type === 'chest' || t.type === 'camp' ? 250 : 190;
      if (chosen) { g.lineWidth = 5; g.strokeStyle = '#ffe9a8'; g.beginPath(); g.ellipse(0, 128, 96, 20, 0, 0, TAU); g.stroke(); }
      g.drawImage(Art.icon(t.type === 'relic' ? t.relic : t.type), -size / 2, 110 - size + lift, size, size);
      if (t.price) label(`${t.price} coins`, 0, -112, 32, t.price > game.coins ? '#ff8a9a' : '#ffe27a');
    }
    g.restore();
  }
  function hearts() {
    for (let i = 0; i < game.maxHp; i++) {
      const x = 40 + (i % 6) * 33, y = 38 + Math.floor(i / 6) * 30, on = i < game.hp;
      g.beginPath(); g.moveTo(x, y + 13); g.bezierCurveTo(x - 25, y - 4, x - 11, y - 21, x, y - 8); g.bezierCurveTo(x + 11, y - 21, x + 25, y - 4, x, y + 13); g.closePath();
      g.fillStyle = on ? '#ff4d6d' : '#2a1a26'; g.fill(); g.lineWidth = 3; g.strokeStyle = on ? '#ffd0d9' : '#6b4a5a'; g.stroke();
    }
    g.drawImage(Art.icon('potion'), 472, 18, 40, 40); label(String(game.potions), 528, 48, 28);
    label(`${game.coins}`, 528, 84, 24, '#ffe27a'); g.fillStyle = '#ffc531'; g.beginPath(); g.arc(492, 76, 11, 0, TAU); g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff3c4'; g.stroke();
  }
  function weapon() {
    if (game.phase !== 'fight') return;
    const t = swingT / 0.24, img = Art.mine();
    if (handOn()) { g.save(); g.translate(Hand.x, Hand.y); g.rotate(-0.35 + (Hand.x - 300) / 500); g.drawImage(img, -75, -122, 150, 150); g.restore(); }
    else {
      const a = t < 1 ? swingSide * (1.25 - 2.3 * t) : 0.42; g.save(); g.translate(t < 1 ? 300 + swingSide * (150 - 260 * t) : 505, t < 1 ? 520 : 610 + (still ? 0 : Math.sin(clock * 2) * 5)); g.rotate(a); g.drawImage(img, -130, -235, 260, 260); g.restore();
    }
    if (game.blocking) { const p = Math.min(1, (game.time - game.shieldAt) / 0.08); g.save(); g.globalAlpha = 0.85; g.drawImage(Art.guard(), 170, 600 - 270 * p, 260, 260); g.restore(); }
  }
  const handOn = () => Hand.on && performance.now() - Hand.seen < 1500;
  // Where a pinch lands: on whatever the hand is over, or straight ahead.
  const reach = () => { if (handOn()) { const a = game.aim + (Hand.x - 300) / DEG; if (game.under(a)) return a; } return game.aim; };

  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 600, 600);
    if (screen === 'title') return title();
    if (screen === 'pause') { for (const [i, k] of ['fight', 'potion', 'mirror'].entries()) g.drawImage(Art.icon(k), 60 + i * 165, 110, 150, 150); return; }
    if (screen === 'end') { if (game.won) { g.drawImage(Art.icon('treasure'), 180, 60, 240, 240); for (let i = 0; i < 7; i++) star(90 + i * 70, 60 + (i % 2) * 34, 14, '#ffe27a'); } else { const by = Object.keys(MONSTERS).find(k => MONSTERS[k].name === game.killer) || 'slime'; g.drawImage(Art.monster(by, 'idle'), 160, 6, 280, 280); } return; }
    if (shake > 0 && !still) g.translate((Math.random() - 0.5) * shake * 40, (Math.random() - 0.5) * shake * 40);
    room();
    const chosen = game.phase === 'choose' ? game.under(reach()) : null;
    if (door > 0) { g.globalAlpha = 1 - door; }
    for (const t of [...game.things].sort((a, b) => (b.dist || 0) - (a.dist || 0))) t.type === 'monster' ? monster(t) : thing(t, t === chosen);
    g.globalAlpha = 1;
    for (const d of ghosts) { const p = d.t / 0.35; g.save(); g.globalAlpha = 1 - p; g.translate(X(d.ang), FEET); g.scale(1 + p * 0.5, 1 - p * 0.8); const s = 320 * (MONSTERS[d.kind].boss ? 1.28 : 1) * (1 - d.dist * 0.5); g.drawImage(Art.monster(d.kind, 'dizzy'), -s / 2, -s * 0.94, s, s); g.restore(); }
    for (const b of bits) { g.globalAlpha = Math.max(0, 1 - b.t / 0.6); g.fillStyle = b.color; g.beginPath(); g.arc(X(b.ang) + b.x, b.y, b.r, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    for (const s of swipes) { const p = s.t / 0.22; g.globalAlpha = 1 - p; g.lineCap = 'round'; g.lineWidth = 20 * (1 - p); g.strokeStyle = '#dff4ff'; g.beginPath(); g.moveTo(s.x0, s.y0); g.quadraticCurveTo((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2 - 40, s.x1, s.y1); g.stroke(); }
    g.globalAlpha = 1; weapon();
    if (handOn() && game.phase !== 'fight') { g.lineWidth = 6; g.strokeStyle = chosen ? '#ffe27a' : '#fff'; g.beginPath(); g.arc(Hand.x, Hand.y, chosen ? 26 : 18, 0, TAU); g.stroke(); }
    for (const p of pops) { g.globalAlpha = Math.max(0, 1 - Math.max(0, p.t - 0.5) / 0.4); label(p.text, p.ang === undefined ? 300 : Math.max(90, Math.min(510, X(p.ang))), p.y - p.t * 46, p.size || 34, p.color); }
    g.globalAlpha = 1;
    // Arrows point at anything outside the view, red when it is about to strike.
    for (const s of [-1, 1]) {
      const out = game.things.filter(t => (X(t.ang) - 300) * s > 330); if (!out.length) continue;
      const hot = out.some(t => t.wind > 0), x = 300 + s * (268 + (hot && !still ? Math.sin(clock * 14) * 7 : 0));
      g.fillStyle = hot ? '#ff3b4e' : '#cfc4ff'; g.beginPath(); g.moveTo(x + s * 20, 330); g.lineTo(x - s * 12, 330 - 28); g.lineTo(x - s * 12, 330 + 28); g.closePath(); g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
    }
    if (red > 0) { g.globalAlpha = red * 1.6; g.lineWidth = 44; g.strokeStyle = '#ff2a4a'; g.strokeRect(0, 0, 600, 600); g.globalAlpha = 1; }
    hearts();
    if (banner) { g.globalAlpha = Math.max(0, Math.min(1, banner.t * 5, (2 - banner.t) * 3)); label(banner.text, 300, 142, 44); g.globalAlpha = 1; }
    if (chosen) { const n = nameOf(chosen); label(n.name, 300, 536, 36, '#ffe9a8'); label(chosen.price > game.coins ? 'Not enough coins' : n.say, 300, 574, 25); }
    else if (hint()) label(hint(), 300, 576, 26);
  }
  function hint() {
    if (game.phase === 'choose') return Head.on ? 'Turn to a door, then pinch' : 'Swipe to look, pinch to choose';
    const m = game.monsters[0]; if (!m || m.dist > 0.4) return '';
    if (game.monsters.some(x => x.wind > 0) && !taught.block) return 'Swipe up to block!';
    if (!taught.strike) return handOn() ? 'Swing your wrist, or pinch, to strike' : 'Pinch to strike';
    if (!taught.drink && game.hp <= 2 && game.potions) return 'Swipe down to drink a potion';
    if (!taught.guard && game.focus?.type === 'monster' && game.guarding(game.focus)) return 'Shield up: block its attack, then strike';
    return '';
  }
  const learn = k => { if (!taught[k]) { taught[k] = 1; store.set('taught', taught); } };
  function title() {
    const b = still ? 0 : Math.sin(clock * 2.2);
    g.fillStyle = '#5a3a86'; for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; g.save(); g.translate(300 + Math.cos(a) * 252, 306 + Math.sin(a) * 262); g.rotate(a + Math.PI / 2); g.beginPath(); g.roundRect(-44, -20, 88, 40, 8); g.fill(); g.lineWidth = 4; g.strokeStyle = '#a98ae0'; g.stroke(); g.restore(); }
    g.drawImage(Art.monster('dragon', 'attack'), 172, 62 + b * 4, 256, 256); g.drawImage(Art.monster('skeleton', 'idle'), 62, 146, 180, 180); g.drawImage(Art.monster('slime', 'idle'), 372, 152 - b * 3, 172, 172 + b * 3);
  }

  /* ---------- Things that happened in the rules ---------- */
  function burst(ang, y, n, color, speed = 200) { if (!still) for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (0.4 + Math.random()); bits.push({ ang, x: 0, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, t: 0, color, r: 4 + Math.random() * 5 }); } }
  const pop = (text, color, ang, y = 250, size) => pops.push({ text, color, ang, y, t: 0, size });
  function react(e) {
    const pan = e.ang === undefined ? 0 : (e.ang - view) / 14;
    switch (e.type) {
      case 'enter':
        store.set('run', game.save()); view = game.aim; if (Head.on) Head.center(); Hand.center(); yawShift = 0; door = 1; tone(110, 70, 0.4, 0.12, 'sawtooth');
        banner = { t: 0, text: e.kind === 'boss' ? MONSTERS[FLOORS[game.floor].boss].name : game.room === 0 && e.kind === 'fight' ? FLOORS[game.floor].name : DOORS[e.kind].name };
        break;
      case 'choose': yawShift = Head.on ? game.aim - Head.yaw : 0; break;
      case 'swing': swingT = 0; swingSide *= -1; tone(520, 180, 0.12, 0.05, 'sawtooth'); break;
      case 'hit': {
        const y = 330; if (e.how === 'clank') { tone(1400, 900, 0.09, 0.08, 'square', 0, pan); burst(e.ang, y, 6, '#cfe4ff'); pop('Blocked', '#cfd8ff', e.ang, 230, 28); break; }
        learn('strike'); tone(e.how === 'crit' ? 320 : 220, 70, 0.16, 0.16, 'square', 0, pan); burst(e.ang, y, e.how === 'crit' ? 16 : 9, e.how === 'burn' ? '#ff9d2e' : '#ffe27a');
        if (e.how === 'crit') { shake = 0.15; pop('Double hit!', '#ffe27a', e.ang, 230); } break;
      }
      case 'whiff': if (game.under(e.ang)) pop('Faded', '#a8f0ff', e.ang, 230, 28); break;
      case 'burn': pop('Ember burst!', '#ffb35c'); tone(180, 60, 0.3, 0.12, 'sawtooth'); break;
      case 'kill': ghosts.push({ ...e, t: 0 }); burst(e.ang, 350, 18, '#ffe27a', 260); pop(`+${e.gain} coins`, '#ffe27a', e.ang, 260, 30); run3([523, 784], 0.12, 0.09, 0.06); break;
      case 'wind': tone(170, 340, 0.3, 0.1, 'sawtooth', 0, pan); break;
      case 'shield': tone(300, 420, 0.1, 0.07); break;
      case 'block': learn('block'); learn('guard'); shake = 0.12; tone(900, 1500, 0.18, 0.13, 'square', 0, pan); burst(e.ang, 340, 14, '#8fe8ff', 260); pop('Blocked! Strike now', '#8fe8ff', undefined, 200); break;
      case 'hurt': red = 0.5; shake = 0.3; tone(160, 50, 0.35, 0.2, 'sawtooth', 0, pan); break;
      case 'call': pop('Help arrives!', '#ff9aa8', undefined, 200); break;
      case 'drink': learn('drink'); pop('+3 hearts', '#ff9ab0', undefined, 300); run3([392, 523, 659], 0.15, 0.09, 0.07, 'sine'); break;
      case 'heal': run3([523, 659], 0.18, 0.08, 0.08, 'sine'); break;
      case 'got': pop(e.text, '#ffe9a8', undefined, 220, 38); run3([523, 659, 784], 0.16, 0.09, 0.07); break;
      case 'chest': run3([392, 494, 587, 784], 0.16, 0.09, 0.07); break;
      case 'poor': tone(200, 150, 0.2, 0.1, 'square'); break;
      case 'clear': run3([392, 523, 659, 784], 0.18, 0.08, 0.08); break;
      case 'dead': case 'won': finish(); break;
    }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 31) return; // the panel runs at 30 Hz
    const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
    if (screen === 'play') {
      if (Head.on) { game.aim = Head.yaw + yawShift; game.face(); }
      else if (game.focus) { const d = game.focus.ang - game.aim; game.aim += Math.abs(d) < 0.3 ? d : d * Math.min(1, dt * 11); }
      game.step(dt); flush();
      view += (game.aim - view) * (Head.on ? 0.7 : 1);
    }
    for (const list of [bits, pops, ghosts, swipes]) for (const b of list) b.t += dt;
    for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 500 * dt; }
    bits = bits.filter(b => b.t < 0.6); pops = pops.filter(p => p.t < 0.9); ghosts = ghosts.filter(d => d.t < 0.35); swipes = swipes.filter(s => s.t < 0.22);
    if (banner && (banner.t += dt) > 2) banner = null;
    shake = Math.max(0, shake - dt); red = Math.max(0, red - dt); door = Math.max(0, door - dt * 2.5); swingT += dt;
    draw();
    if (screen === 'pause' || screen === 'end' || (screen === 'title' && still)) stop();
  }
  function flush() { while (game.events.length) react(game.events.shift()); }
  function run() { if (!raf && !document.hidden) { last = performance.now() - 33; raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  /* ---------- Menus ---------- */
  function menu(title, sub, buttons) {
    $('title').textContent = title; $('sub').textContent = sub;
    $('btns').replaceChildren(...buttons.map(([text, fn]) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => { if (ready()) fn(b); }; return b; }));
    $('btns').firstChild.focus();
  }
  const soundText = () => sound ? 'Sound on' : 'Sound off';
  function show(next) {
    screen = next; $('stage').dataset.screen = next; $('menu').hidden = next === 'play';
    if (next === 'play') { canvas.focus(); Hand.start(); return run(); }
    Hand.stop(); // saves the band's battery
    const soundBtn = [soundText(), b => { sound = !sound; store.set('sound', sound); b.textContent = soundText(); tone(660, 880, 0.12); }];
    if (next === 'title') { Head.stop(); asked = false; const saved = store.get('run', null); menu('Gloamdeep', best ? `Best run: ${best} rooms` : 'Pinch to begin', saved ? [['Continue', () => begin(saved)], ['New run', () => begin(null)], soundBtn] : [['Enter', () => begin(null)], soundBtn]); }
    if (next === 'pause') menu('Paused', `${FLOORS[game.floor].name}, ${game.coins} coins`, [['Resume', resume], soundBtn]);
    if (next === 'end') {
      const rooms = game.floor * (ROOMS + 1) + game.room + (game.won ? 1 : 0), record = rooms > best; if (record) { best = rooms; store.set('best', best); }
      menu(game.won ? 'You won!' : 'You fell', (game.won ? `The dragon is beaten. ${game.coins} coins.` : `${game.killer} got you on floor ${game.floor + 1}. ${game.coins} coins.`) + (record && !game.won ? '\nYour furthest run yet!' : ''), [['Again', () => begin(null)], ['Home', () => show('title')]]);
    }
    run();
  }
  function finish() { store.set('run', null); endAt = performance.now(); run3(game.won ? [523, 659, 784, 1047] : [330, 262, 196, 131], 0.3, 0.13, 0.15); show('end'); }
  // One pinch can arrive as both a key and a click; the first one counts.
  function ready() { const n = performance.now(); if (n - lastAct < 140 || (screen === 'end' && n - endAt < 700)) return false; lastAct = n; return true; }
  // Back on the glasses walks browser history: one entry while playing turns Back into Pause.
  function hold() { if (pushed) return; try { history.pushState({ play: 1 }, ''); pushed = true; } catch { /* preview frame */ } }
  async function begin(saved) {
    // Sensor permission comes first: changing history while the prompt is open can hang it.
    if (!asked) { asked = true; await Head.ask(); }
    hold(); bits = []; pops = []; ghosts = []; swipes = []; red = 0; game = new Dungeon(Math.random, saved); show('play'); flush();
  }
  async function resume() { if (!asked) { asked = true; await Head.ask(); } hold(); show('play'); }
  function back() { if (screen === 'play') show('pause'); else if (screen === 'end') show('title'); }
  addEventListener('popstate', () => { pushed = false; back(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (screen === 'play') show('pause'); stop(); } else run(); });

  /* ---------- Controls ---------- */
  function look(d) {
    const t = game.look(d); if (!t) return; tone(300, 360, 0.05, 0.04, 'sine');
    if (Head.on) yawShift += t.ang - game.aim; // a swipe still turns you when head tracking is on
    $('say').textContent = t.type === 'monster' ? MONSTERS[t.kind].name : nameOf(t).name;
  }
  function pinch() { if (ready()) { const a = reach(); if (game.act(a) && game.phase === 'fight') arc(300 + (a - view) * DEG); flush(); } }
  function arc(x) { const s = swingSide; swipes.push({ x0: x + s * 130, y0: 210, x1: x - s * 130, y1: 420, t: 0 }); }
  Hand.onSlash = (x0, y0, x1, y1) => {
    if (screen !== 'play' || game.phase !== 'fight') return;
    // Hit the nearest monster the blade passed over.
    const lo = Math.min(x0, x1) - 20, hi = Math.max(x0, x1) + 20, at = game.monsters.filter(m => X(m.ang) + game.wide(m) * DEG > lo && X(m.ang) - game.wide(m) * DEG < hi && !game.hidden(m)).sort((a, b) => a.dist - b.dist)[0];
    if (at && game.slash(at.ang)) { swipes.push({ x0, y0, x1, y1, t: 0 }); flush(); }
  };
  addEventListener('keydown', e => {
    const k = e.key, enter = k === 'Enter' || k === ' ';
    if (screen === 'play') {
      if (k.startsWith('Arrow') || enter) e.preventDefault();
      if (k === 'Escape') { if (pushed) history.back(); else back(); }
      if (e.repeat) return;
      if (enter) pinch();
      if (k === 'ArrowLeft') look(-1); if (k === 'ArrowRight') look(1);
      if (k === 'ArrowUp') { game.shield(); flush(); } if (k === 'ArrowDown') { game.drink(); flush(); }
      return;
    }
    const all = [...$('btns').children], i = all.indexOf(document.activeElement);
    if (k.startsWith('Arrow')) { e.preventDefault(); const d = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1; all[Math.max(0, Math.min(all.length - 1, i < 0 ? 0 : i + d))].focus(); }
    else if (enter && e.repeat) e.preventDefault();
    else if (enter && i < 0) { e.preventDefault(); all[0].click(); }
  });
  // On a computer the mouse stands in for the wrist; on a phone, swipe and tap.
  let down = null;
  const local = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 600, (e.clientY - r.top) / r.height * 600]; };
  $('stage').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && screen === 'play') { const [x, y] = local(e); Hand.move(x, y, performance.now()); } });
  $('stage').addEventListener('pointerdown', e => { if (screen !== 'play') return; if (e.pointerType === 'mouse') { const [x, y] = local(e); Hand.move(x, y, performance.now()); pinch(); } else down = [e.clientX, e.clientY]; });
  $('stage').addEventListener('pointerup', e => {
    if (!down || screen !== 'play') return; const dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null;
    if (Math.hypot(dx, dy) < 24) pinch(); else if (Math.abs(dx) > Math.abs(dy)) look(dx < 0 ? 1 : -1); else { dy < 0 ? game.shield() : game.drink(); flush(); }
  });
  $('stage').addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  function fit() { const s = Math.min(innerWidth, innerHeight) / 600; $('stage').style.transform = s < 1 ? `scale(${s})` : ''; }
  addEventListener('resize', fit); fit();
  if (new URLSearchParams(location.search).has('test')) window.gloam = { get game() { return game; }, get screen() { return screen; }, react: flush, Head, Hand };
  show('title');
}
