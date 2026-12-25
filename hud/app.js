'use strict';
const SWAP_MS = 30 * 1000; // how long each verse stays up
const $ = (id) => document.getElementById(id);
const hud = $('hud');

const store = {
  get(key) { try { return localStorage.getItem('dailyverse.' + key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem('dailyverse.' + key, value); } catch { /* works unsaved */ } },
};

// Today's pair: one Old Testament verse and one New Testament verse, by local calendar day.
function todaysPair() {
  const now = new Date();
  const day = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return [VERSES.old[day % VERSES.old.length], VERSES.new[day % VERSES.new.length]];
}

let which = store.get('which') === '1' ? 1 : 0;
let swapTimer, clockTimer, fadeTimer;

function paint() {
  const [ref, text] = todaysPair()[which];
  $('text').textContent = text;
  $('ref').textContent = ref;
  $('verse').classList.toggle('long', text.length > 150);
}
function swap() {
  which = 1 - which;
  store.set('which', which);
  $('verse').classList.add('changing');
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => { paint(); $('verse').classList.remove('changing'); }, 300);
  restartSwapTimer();
}
function restartSwapTimer() {
  clearTimeout(swapTimer);
  swapTimer = setTimeout(swap, SWAP_MS);
}

// Wakes once a minute, on the minute. Repainting here also brings in the new pair at midnight.
function tick() {
  clearTimeout(clockTimer);
  const now = new Date();
  $('time').textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (!$('verse').classList.contains('changing')) paint();
  clockTimer = setTimeout(tick, 60000 - (now.getTime() % 60000) + 20);
}

const applySide = () => hud.classList.toggle('left', store.get('side') === 'left');
hud.addEventListener('click', swap);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  store.set('side', e.key === 'ArrowLeft' ? 'left' : 'right');
  applySide();
});

// Ask to keep the display awake. Meta does not say whether the glasses honor this.
async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* refused: the glasses decide */ }
}

// Each look starts on the other verse, so both get seen even if the display sleeps quickly.
function show() {
  which = 1 - which;
  store.set('which', which);
  paint();
  tick();
  restartSwapTimer();
  keepAwake();
  hud.focus();
}
document.addEventListener('visibilitychange', () => {
  clearTimeout(swapTimer);
  clearTimeout(clockTimer);
  if (!document.hidden) show();
});

applySide();
show();
navigator.serviceWorker?.register('sw.js').catch(() => { /* still works online */ });
