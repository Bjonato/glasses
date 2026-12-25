'use strict';
/* Gloamdeep rules. No drawing or page access here, so the playtest bots run this same code.
   Angles are degrees from the middle of the room; right is positive. */
const FLOORS = [
  { name: 'The Mossy Cellar', pool: ['slime', 'bat', 'slime'], boss: 'king' },
  { name: 'The Bone Halls', pool: ['skeleton', 'bat', 'ghost', 'slime'], boss: 'knight' },
  { name: 'The Ember Vault', pool: ['imp', 'skeleton', 'ghost', 'imp'], boss: 'dragon' },
];
const ROOMS = 5; // rooms before each floor's boss
const MONSTERS = {
  slime:    { name: 'Slime',       hp: 3,  hurt: 1, near: 2.4, wind: 1.25, rest: [1.6, 2.6], wide: 7, coins: 3 },
  bat:      { name: 'Bat',         hp: 2,  hurt: 1, near: 1.4, wind: 0.95, rest: [1.4, 2.2], wide: 7, coins: 3 },
  skeleton: { name: 'Skeleton',    hp: 4,  hurt: 1, near: 2.4, wind: 1.1,  rest: [1.4, 2.2], wide: 6, coins: 5, guards: true },
  ghost:    { name: 'Ghost',       hp: 4,  hurt: 1, near: 2.0, wind: 1.05, rest: [1.5, 2.4], wide: 7, coins: 5, fades: true },
  imp:      { name: 'Fire Imp',    hp: 5,  hurt: 1, near: 1.5, wind: 0.9,  rest: [1.0, 1.8], wide: 6, coins: 6 },
  king:     { name: 'Slime King',  hp: 13, hurt: 1, near: 2.2, wind: 1.2,  rest: [1.0, 1.7], wide: 10, coins: 25, boss: true, calls: 'slime' },
  knight:   { name: 'Bone Knight', hp: 20, hurt: 1, near: 2.2, wind: 1.05, rest: [1.0, 1.6], wide: 9, coins: 40, boss: true, guards: true },
  dragon:   { name: 'Ember Dragon', hp: 40, hurt: 2, near: 2.0, wind: 0.95, rest: [0.8, 1.4], wide: 11, coins: 80, boss: true, calls: 'imp' },
};
const RELICS = {
  blade:  { name: 'Keen Blade',    say: 'Strikes hit harder' },
  heart:  { name: 'Giant Heart',   say: 'Two more hearts' },
  gloves: { name: 'Swift Gloves',  say: 'Strike faster' },
  mirror: { name: 'Mirror Shield', say: 'Blocks hurt the attacker' },
  ember:  { name: 'Ember Ring',    say: 'Every 4th hit burns them all' },
  fang:   { name: 'Bat Fang',      say: 'Every 4th kill heals you' },
};
const DOORS = {
  fight:    { name: 'Monsters', say: 'A fight, and some coins' },
  elite:    { name: 'Danger',   say: 'A hard fight for a relic' },
  treasure: { name: 'Treasure', say: 'A chest, no fight' },
  camp:     { name: 'Campfire', say: 'Rest and heal' },
  shop:     { name: 'Merchant', say: 'Spend your coins' },
  boss:     { name: 'Boss',     say: 'The keeper of this floor' },
  stairs:   { name: 'Stairs',   say: 'Down to the next floor' },
};

class Dungeon {
  constructor(rnd = Math.random, save = null) {
    this.rnd = rnd;
    Object.assign(this, { floor: 0, room: 0, kind: 'fight', hp: 6, maxHp: 6, potions: 2, coins: 0, dmg: 1, relics: [], hits: 0, kills: 0 }, save);
    this.time = 0; this.aim = 0; this.focus = null; this.events = []; this.ids = 0; this.first = !save;
    this.swingAt = -9; this.shieldAt = -9; this.hurtAt = -9; this.enter(this.kind);
  }
  save() { const { floor, room, kind, hp, maxHp, potions, coins, dmg, relics, hits, kills } = this; return { floor, room, kind, hp, maxHp, potions, coins, dmg, relics, hits, kills }; }
  emit(type, data) { this.events.push({ type, ...data }); }
  range([a, b]) { return a + (b - a) * this.rnd(); }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }
  has(r) { return this.relics.includes(r); }
  get swingGap() { return this.has('gloves') ? 0.3 : 0.45; }
  get blocking() { return this.time - this.shieldAt < 0.5; }
  get monsters() { return this.things.filter(t => t.type === 'monster'); }
  // Spread things evenly so each sits in the middle of the view when faced.
  spread(items, gap = 17) { items.forEach((t, i) => { t.ang = (i - (items.length - 1) / 2) * gap; t.id = ++this.ids; }); return items; }

  enter(kind) {
    this.kind = kind; this.phase = 'fight'; this.things = []; this.focus = null; this.aim = 0; this.enteredAt = this.time;
    this.emit('enter', { kind });
    if (kind === 'fight' || kind === 'elite' || kind === 'boss') {
      const f = FLOORS[this.floor], n = kind === 'elite' ? 3 : this.first ? 1 : this.floor && this.room > 1 ? 3 : 2;
      const list = kind === 'boss' ? [f.boss] : Array.from({ length: n }, () => this.pick(f.pool));
      if (this.first) list[0] = 'slime';
      this.things = this.spread(list.map(k => this.monster(k)));
    } else if (kind === 'treasure') this.choose([{ type: 'chest' }]);
    else if (kind === 'camp') this.choose([{ type: 'camp' }]);
    else if (kind === 'shop') {
      const r = this.relicChoices(1)[0];
      this.choose([{ type: 'potion', price: 12 }, ...(r ? [{ type: 'relic', relic: r, price: 30 }] : []), { type: 'leave' }]);
    }
    this.face();
  }
  monster(kind) {
    const m = MONSTERS[kind], hp = Math.round(m.hp * (this.first ? 1 : 1.5 + this.floor * 0.25));
    return { type: 'monster', kind, hp, max: hp, dist: 1, wait: this.range(m.rest) * 0.4, wind: 0, windMax: 1, stun: 0, open: 0, hitAt: -9, age: this.rnd() * 6, called: false };
  }
  relicChoices(n) {
    const left = Object.keys(RELICS).filter(r => r === 'blade' || r === 'heart' || !this.has(r)), out = [];
    while (out.length < n && left.length) out.push(left.splice(Math.floor(this.rnd() * left.length), 1)[0]);
    return out;
  }
  choose(items) { this.phase = 'choose'; this.things = this.spread(items); this.emit('choose'); this.face(); }
  doors() {
    this.room++;
    if (this.kind === 'boss') return this.choose([{ type: 'door', to: 'stairs' }]);
    if (this.room >= ROOMS) return this.choose([{ type: 'door', to: 'boss' }]);
    const pool = ['elite', 'treasure', 'camp', 'shop'].filter(k => k !== this.kind && !(k === 'shop' && this.coins < 12)), out = ['fight'];
    while (out.length < 3) out.push(pool.splice(Math.floor(this.rnd() * pool.length), 1)[0]);
    this.choose(out.sort(() => this.rnd() - 0.5).map(to => ({ type: 'door', to })));
  }

  /* Looking. `aim` is where the player faces; the page sets it from the head, or look() steps to the next thing. */
  nearest(ang) { return this.things.reduce((b, t) => !b || Math.abs(t.ang - ang) < Math.abs(b.ang - ang) ? t : b, null); }
  face() { this.focus = this.nearest(this.aim); }
  look(dir) {
    const from = this.focus ? this.focus.ang : this.aim;
    const next = this.things.filter(t => (t.ang - from) * dir > 1).sort((a, b) => (a.ang - b.ang) * dir)[0];
    if (next) { this.focus = next; this.emit('look'); }
    return next;
  }
  wide(t) { return t.type === 'monster' ? MONSTERS[t.kind].wide * (1 - t.dist * 0.4) : 7.5; }
  under(ang) { const t = this.nearest(ang); return t && Math.abs(t.ang - ang) <= this.wide(t) ? t : null; }
  hidden(m) { return !!MONSTERS[m.kind].fades && !m.wind && !m.stun && m.age % 3.2 > 2.1; }
  guarding(m) { return !!MONSTERS[m.kind].guards && !m.wind && !m.stun && !m.open && m.dist < 0.3; }

  /* Hands: act() is a pinch, slash() a sword swing, shield() and drink() are swipes. */
  act(ang = this.aim) {
    if (this.phase === 'choose') { const t = this.under(ang); return t && this.time - this.enteredAt > 0.4 ? this.use(t) : false; }
    return this.slash(ang);
  }
  slash(ang = this.aim) {
    if (this.phase !== 'fight' || this.time - this.swingAt < this.swingGap) return false;
    this.swingAt = this.time; const t = this.under(ang); this.emit('swing', { ang });
    if (!t || this.hidden(t)) { this.emit('whiff', { ang }); return true; }
    this.hits++;
    if (this.guarding(t)) { this.damage(t, this.dmg * 0.4, 'clank'); } else this.damage(t, this.dmg * (t.stun ? 2 : 1), t.stun ? 'crit' : 'hit');
    if (this.has('ember') && this.hits % 4 === 0) { this.emit('burn'); for (const m of this.monsters) this.damage(m, 1.5, 'burn'); }
    return true;
  }
  shield() { if (this.phase !== 'fight' || this.time - this.shieldAt < 1) return false; this.shieldAt = this.time; this.emit('shield'); return true; }
  drink() {
    if (!this.potions || this.hp >= this.maxHp || this.phase === 'over') return false;
    this.potions--; this.hp = Math.min(this.maxHp, this.hp + 3); this.emit('drink'); return true;
  }
  damage(m, n, how) {
    if (m.hp <= 0) return;
    m.hp -= n; m.hitAt = this.time; this.emit('hit', { how, ang: m.ang, n, id: m.id });
    if (m.hp > 0.01) {
      const calls = MONSTERS[m.kind].calls;
      if (calls && !m.called && m.hp < m.max / 2) {
        m.called = true; this.emit('call');
        for (const s of [-1, 1]) this.things.push({ ...this.monster(calls), ang: m.ang + s * 19, id: ++this.ids });
      }
      return;
    }
    const gain = MONSTERS[m.kind].coins; this.coins += gain; this.kills++;
    this.things = this.things.filter(t => t !== m); this.emit('kill', { ang: m.ang, kind: m.kind, gain, dist: m.dist });
    if (this.has('fang') && this.kills % 4 === 0 && this.hp < this.maxHp) { this.hp++; this.emit('heal'); }
    if (this.focus === m) this.face();
    if (!this.things.length) this.cleared();
  }
  cleared() {
    this.first = false; this.emit('clear'); this.aim = 0; this.enteredAt = this.time;
    if (this.kind === 'boss' && this.floor === FLOORS.length - 1) { this.phase = 'over'; this.won = true; this.emit('won'); return; }
    if (this.kind === 'elite' || this.kind === 'boss') return this.choose(this.relicChoices(3).map(relic => ({ type: 'relic', relic })));
    this.doors();
  }
  use(t) {
    if (t.price > this.coins) { this.emit('poor'); return true; }
    if (t.price) this.coins -= t.price;
    this.enteredAt = this.time;
    if (t.type === 'door') {
      if (t.to === 'stairs') { this.floor++; this.room = 0; this.hp = Math.min(this.maxHp, this.hp + 3); this.potions++; this.emit('floor'); this.enter('fight'); } else this.enter(t.to);
      return true;
    }
    if (t.type === 'relic') { this.take(t.relic); return this.afterPick(t); }
    if (t.type === 'potion') { this.potions++; this.emit('got', { text: 'Potion' }); return this.afterPick(t); }
    if (t.type === 'camp') { this.hp = Math.min(this.maxHp, this.hp + 4); this.emit('heal'); this.emit('got', { text: 'Rested' }); }
    if (t.type === 'chest') {
      this.emit('chest'); this.coins += 8;
      if (this.rnd() < 0.5) return this.choose(this.relicChoices(2).map(relic => ({ type: 'relic', relic }))), true;
      this.potions++; this.emit('got', { text: 'Potion and 8 coins' });
    }
    this.doors(); return true;
  }
  afterPick(t) {
    if (this.kind !== 'shop') { this.doors(); return true; }
    this.things = this.things.filter(x => x !== t); this.focus = null; this.face(); return true;
  }
  take(r) {
    this.relics.push(r); this.emit('got', { text: RELICS[r].name });
    if (r === 'blade') this.dmg += 0.75;
    if (r === 'heart') { this.maxHp += 2; this.hp += 2; }
  }
  step(dt) {
    if (this.phase === 'over') return;
    this.time += dt;
    if (this.phase !== 'fight') return;
    // One attack at a time, so a monster behind you never lands a hit you had no chance to see.
    let busy = this.monsters.some(m => m.wind > 0);
    for (const m of this.monsters) {
      const k = MONSTERS[m.kind]; m.age += dt;
      if (m.dist > 0) m.dist = Math.max(0, m.dist - dt / k.near);
      if (m.open > 0) m.open = Math.max(0, m.open - dt);
      if (m.stun > 0) { m.stun = Math.max(0, m.stun - dt); continue; }
      if (m.wind > 0) { m.wind -= dt; if (m.wind <= 0) { m.wind = 0; m.open = 0.8; m.wait = this.range(k.rest) * (0.8 - this.floor * 0.12); this.strike(m, k); if (this.phase !== 'fight') return; } continue; }
      if (m.dist > 0) continue;
      m.wait -= dt;
      if (m.wait <= 0 && !busy) {
        busy = true; const unseen = Math.abs(m.ang - this.aim) > 9;
        m.wind = m.windMax = k.wind + (unseen ? 0.6 : 0) + (this.first ? 0.8 : 0); this.emit('wind', { ang: m.ang });
      }
    }
  }
  strike(m, k) {
    if (this.blocking) {
      m.stun = 1.5; this.emit('block', { ang: m.ang }); if (this.has('mirror')) this.damage(m, 2, 'burn'); return;
    }
    if (this.time - this.hurtAt < 0.6) return;
    this.hurtAt = this.time; this.hp -= k.hurt; this.emit('hurt', { ang: m.ang });
    if (this.hp <= 0) { this.hp = 0; this.phase = 'over'; this.killer = k.name; this.emit('dead'); }
  }
}
if (typeof module !== 'undefined') module.exports = { Dungeon, MONSTERS, FLOORS, RELICS, DOORS, ROOMS };
