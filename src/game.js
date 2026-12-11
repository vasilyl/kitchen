/**
 * Core New Year Kitchen Arcade Engine.
 * Handles game loop, physics with corner sliding, procedural orders,
 * Ruby the Corgi AI, Mom vs. Beer comedy, floating text, and achievements.
 */

import { audio } from './audio.js';
import { ACHIEVEMENTS, HEROES, ITEMS, RECIPES } from './characters.js';
import { generateKitchen, GRID_H, GRID_W } from './kitchenGen.js';
import { drawHeroSprite, drawRubySprite, drawTile, TILE_SIZE } from './sprites.js';

export const GAME_DURATION = 150; // 2:30 until midnight chimes!

const STORAGE_KEY_SCORES = 'ny_kitchen_arcade_scores_v1';
const STORAGE_KEY_ACHS = 'ny_kitchen_arcade_achs_v1';

export function loadLeaderboard() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY_SCORES) || '[]');
  } catch {
    return [];
  }
}

export function saveScoreEntry(entry) {
  const list = loadLeaderboard();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const trimmed = list.slice(0, 15);
  try {
    localStorage.setItem(STORAGE_KEY_SCORES, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
  return trimmed;
}

export function loadUnlockedAchievements() {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY_ACHS) || '[]'));
  } catch {
    return new Set();
  }
}

function saveUnlockedAchievements(set) {
  try {
    localStorage.setItem(STORAGE_KEY_ACHS, JSON.stringify([...set]));
  } catch {
    // ignore
  }
}

export class KitchenGame {
  constructor(canvas, config, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.canvas.width = GRID_W * TILE_SIZE;
    this.canvas.height = GRID_H * TILE_SIZE;

    this.heroId = config.heroId;
    this.hero = HEROES[this.heroId];
    this.playerName = config.playerName || this.hero.shortName;
    this.seed = config.seed || '2027';
    this.callbacks = callbacks;

    const generated = generateKitchen(this.seed);
    this.grid = generated.grid;
    this.stations = generated.stations;
    this.prng = generated.prng;

    // Player state
    this.player = {
      x: (generated.playerSpawn.gx + 0.5) * TILE_SIZE,
      y: (generated.playerSpawn.gy + 0.5) * TILE_SIZE,
      facing: 1,
      dirX: 0,
      dirY: 1,
      walkPhase: 0,
      carrying: null,
      abilityCooldown: 0,
      saunaBuff: 0,
      coffeeBuff: 0,
      detectiveBuff: 0,
      beerBuff: 0,
      rubyBuff: 0,
      stunned: 0,
      jumping: 0,
      jumpStart: null,
      jumpEnd: null,
    };

    // Ruby the Corgi
    this.ruby = {
      x: (generated.rubySpawn.gx + 0.5) * TILE_SIZE,
      y: (generated.rubySpawn.gy + 0.5) * TILE_SIZE,
      vx: 0,
      vy: 0,
      facing: 1,
      state: 'walk', // 'walk' | 'sleep'
      timer: 4,
      happyTimer: 0,
      petCooldown: 0,
    };

    // NPC Family Member (Lyuda if player isn't Lyuda, otherwise Vasya)
    const npcHeroId = this.heroId === 'lyuda' ? 'vasya' : 'lyuda';
    this.npc = {
      heroId: npcHeroId,
      x: (generated.npcSpawn.gx + 0.5) * TILE_SIZE,
      y: (generated.npcSpawn.gy + 0.5) * TILE_SIZE,
      facing: -1,
      walkPhase: 0,
      detectiveMode: false,
      detectiveTimer: 0,
      target: null,
      retargetTimer: 0,
      saunaHide: 0,
    };

    // Game State
    this.timeLeft = GAME_DURATION;
    this.elapsed = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.orders = [];
    this.orderSpawnTimer = 0.5;
    this.beerSpawnTimer = 14;
    this.nextOrderId = 1;

    // Stats for Postcard & Achievements
    this.stats = {
      served: 0,
      rubyPets: 0,
      rubySnacks: 0,
      beersDrunk: 0,
      beersStopped: 0,
      jumpsUsed: 0,
      saunaSaves: 0,
    };

    this.popups = [];
    this.particles = [];
    this.floorItems = [];
    this.inputVec = { x: 0, y: 0 };
    this.paused = false;
    this.finished = false;
    this.lastFrame = 0;
    this.rafId = null;
  }

  start() {
    this.spawnOrder();
    this.spawnOrder();
    this.lastFrame = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      if (!this.paused && !this.finished) {
        this.update(dt);
      }
      this.render();
      if (!this.finished) {
        this.rafId = requestAnimationFrame(loop);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setPaused(val) {
    this.paused = val;
  }

  setInput(x, y) {
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      this.inputVec.x = x / mag;
      this.inputVec.y = y / mag;
    } else {
      this.inputVec.x = x;
      this.inputVec.y = y;
    }
  }

  addPopup(text, x, y, color = '#fde047') {
    this.popups.push({ text, x, y, color, life: 1.5, maxLife: 1.5 });
  }

  addParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 20 + Math.random() * 55;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        color,
        life: 0.4 + Math.random() * 0.4,
        size: 2 + Math.floor(Math.random() * 3),
      });
    }
  }

  isSolidAtPixel(px, py, ignoreSleepingRuby = false) {
    const gx = Math.floor(px / TILE_SIZE);
    const gy = Math.floor(py / TILE_SIZE);
    if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H) return true;
    const tile = this.grid[gy][gx];
    if (tile.type !== 'floor') return true;

    if (!ignoreSleepingRuby && this.ruby.state === 'sleep') {
      if (Math.hypot(px - this.ruby.x, py - this.ruby.y) < 16) {
        return true;
      }
    }
    return false;
  }

  moveEntity(entity, dx, dy, radius = 9) {
    const tryMove = (nx, ny) => {
      const corners = [
        [nx - radius, ny - radius],
        [nx + radius, ny - radius],
        [nx - radius, ny + radius],
        [nx + radius, ny + radius],
      ];
      return corners.every(([cx, cy]) => !this.isSolidAtPixel(cx, cy));
    };

    if (tryMove(entity.x + dx, entity.y)) {
      entity.x += dx;
    }
    if (tryMove(entity.x, entity.y + dy)) {
      entity.y += dy;
    }
  }

  getNearestStation(maxDist = 40) {
    let best = null;
    let bestDist = maxDist;
    for (const st of this.stations) {
      const sx = (st.gx + 0.5) * TILE_SIZE;
      const sy = (st.gy + 0.5) * TILE_SIZE;
      const d = Math.hypot(this.player.x - sx, this.player.y - sy);
      if (d < bestDist) {
        bestDist = d;
        best = st;
      }
    }
    return best;
  }

  getNearestCounter(maxDist = 38) {
    let best = null;
    let bestDist = maxDist;
    for (let y = 1; y < GRID_H - 1; y++) {
      for (let x = 1; x < GRID_W - 1; x++) {
        const tile = this.grid[y][x];
        if (tile.type !== 'counter') continue;
        const cx = (x + 0.5) * TILE_SIZE;
        const cy = (y + 0.5) * TILE_SIZE;
        const d = Math.hypot(this.player.x - cx, this.player.y - cy);
        if (d < bestDist) {
          bestDist = d;
          best = tile;
        }
      }
    }
    return best;
  }

  getNearestFloorItem(maxDist = 28) {
    let bestIdx = -1;
    let bestDist = maxDist;
    for (let i = 0; i < this.floorItems.length; i++) {
      const fi = this.floorItems[i];
      const d = Math.hypot(this.player.x - fi.x, this.player.y - fi.y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  dropCarriedItem() {
    if (this.paused || this.finished || this.player.stunned > 0) return false;
    const p = this.player;
    if (!p.carrying) return false;

    const counter = this.getNearestCounter();
    if (counter && !counter.item) {
      counter.item = p.carrying;
      p.carrying = null;
      audio.drop();
      this.addPopup('На стол!', (counter.gx + 0.5) * TILE_SIZE, counter.gy * TILE_SIZE, '#cbd5e1');
      return true;
    }

    this.floorItems.push({ x: p.x, y: p.y + 6, item: p.carrying });
    p.carrying = null;
    audio.drop();
    this.addPopup('Положено', p.x, p.y - 16, '#cbd5e1');
    return true;
  }

  getActionHint() {
    const p = this.player;
    const distRuby = Math.hypot(p.x - this.ruby.x, p.y - this.ruby.y);
    if (distRuby < 30 && (this.ruby.state === 'sleep' || this.ruby.petCooldown <= 0)) {
      return this.ruby.state === 'sleep' ? 'Разбудить Руби' : 'Погладить Руби';
    }
    const st = this.getNearestStation();
    const counter = this.getNearestCounter();
    const floorIdx = this.getNearestFloorItem();

    if (!st) {
      if (p.carrying) {
        return counter && !counter.item ? 'Положить на стол' : 'Положить на пол';
      }
      if (counter?.item) return `Взять ${counter.item.icon}`;
      if (floorIdx !== -1) return `Поднять ${this.floorItems[floorIdx].item.icon}`;
      return 'Взять / Готовить';
    }

    if (st.kind === 'fridge') {
      if (st.hasBeer && !p.carrying) {
        return this.heroId === 'lyuda' ? 'Убрать пиво!' : 'Взять пиво! 🍺';
      }
      if (p.carrying && ['veg', 'meat', 'dough'].includes(p.carrying.id)) {
        return 'Убрать в холод.';
      }
      return p.carrying ? 'Положить (Q)' : 'Взять продукты';
    }
    if (st.kind === 'board') {
      if (st.ready) return 'Забрать Оливье!';
      if (st.busy) return 'Режется...';
      if (p.carrying?.id === 'veg') return 'Нарезать Оливье';
      return p.carrying ? 'Положить (Q)' : 'Нужны овощи';
    }
    if (st.kind === 'stove') {
      if (st.ready) return `Забрать ${st.item.icon}`;
      if (st.busy) return 'Готовится...';
      if (p.carrying?.id === 'meat' || p.carrying?.id === 'dough') return 'Поставить на плиту';
      return p.carrying ? 'Положить (Q)' : 'Нужно мясо/тесто';
    }
    if (st.kind === 'serve') {
      return p.carrying ? 'Подать на стол!' : 'Сюда нести блюда';
    }
    if (st.kind === 'shelf') return p.carrying ? 'Положить (Q)' : 'Взять мандарины';
    if (st.kind === 'flowers') return p.carrying ? 'Положить (Q)' : 'Взять цветок';
    if (st.kind === 'puzzle') return p.carrying ? 'Положить (Q)' : 'Взять пазл';
    if (st.kind === 'trash') return p.carrying ? 'Выбросить' : 'Ведро';
    return 'Действие';
  }

  triggerAction() {
    if (this.paused || this.finished || this.player.stunned > 0 || this.player.jumping > 0) return;
    audio.unlock();

    const p = this.player;
    const distRuby = Math.hypot(p.x - this.ruby.x, p.y - this.ruby.y);

    // Pet or gently wake Ruby if very close and not trying to drop off an active item at an adjacent station
    const st = this.getNearestStation();
    const canPetRuby = distRuby < 30 && (this.ruby.state === 'sleep' || this.ruby.petCooldown <= 0);
    if (canPetRuby && (!st || !p.carrying)) {
      this.petRuby();
      return;
    }

    if (!st) {
      if (p.carrying) {
        this.dropCarriedItem();
        return;
      }
      const counter = this.getNearestCounter();
      if (counter?.item) {
        p.carrying = counter.item;
        counter.item = null;
        audio.pickup();
        return;
      }
      const floorIdx = this.getNearestFloorItem();
      if (floorIdx !== -1) {
        p.carrying = this.floorItems.splice(floorIdx, 1)[0].item;
        audio.pickup();
        return;
      }
      if (canPetRuby) this.petRuby();
      return;
    }

    const sx = (st.gx + 0.5) * TILE_SIZE;
    const sy = (st.gy + 0.5) * TILE_SIZE;

    if (st.kind === 'fridge') {
      if (st.hasBeer && !p.carrying) {
        st.hasBeer = false;
        if (this.heroId === 'lyuda') {
          this.score += 120;
          this.stats.beersStopped++;
          audio.serve();
          this.addPopup('Пиво убрано! +120 🔍', sx, sy - 10, '#f472b6');
        } else {
          p.beerBuff = 9;
          this.stats.beersDrunk++;
          audio.beer();
          this.addPopup('Холодненькое! +Скорость 🍺', p.x, p.y - 20, '#fbbf24');
          this.triggerMomDetective();
        }
        return;
      }
      if (!p.carrying) {
        const picked = this.pickSmartIngredient();
        p.carrying = ITEMS[picked];
        audio.pickup();
        this.addPopup(p.carrying.icon, p.x, p.y - 18, '#bae6fd');
      } else if (['veg', 'meat', 'dough'].includes(p.carrying.id)) {
        p.carrying = null;
        audio.drop();
        this.addPopup('Убрано', sx, sy - 8, '#bae6fd');
      } else {
        this.dropCarriedItem();
      }
      return;
    }

    if (st.kind === 'shelf') {
      if (!p.carrying) {
        p.carrying = ITEMS.mandarin;
        audio.pickup();
      } else {
        this.dropCarriedItem();
      }
      return;
    }
    if (st.kind === 'flowers') {
      if (!p.carrying) {
        p.carrying = ITEMS.flower;
        audio.pickup();
      } else {
        this.dropCarriedItem();
      }
      return;
    }
    if (st.kind === 'puzzle') {
      if (!p.carrying) {
        p.carrying = ITEMS.puzzle;
        audio.pickup();
      } else {
        this.dropCarriedItem();
      }
      return;
    }
    if (st.kind === 'trash' && p.carrying) {
      p.carrying = null;
      audio.drop();
      this.addPopup('В ведро!', sx, sy - 8, '#94a3b8');
      return;
    }

    if (st.kind === 'board') {
      if (st.ready && !p.carrying) {
        p.carrying = st.item;
        st.item = null;
        st.ready = false;
        st.progress = 0;
        audio.pickup();
        return;
      }
      if (st.busy) {
        // Tapping action speeds up chopping!
        st.progress += 0.25;
        audio.chop();
        this.addParticles(sx, sy, '#84cc16', 4);
        return;
      }
      if (!st.busy && !st.ready && p.carrying?.id === 'veg') {
        p.carrying = null;
        st.busy = true;
        st.progress = 0.05;
        st.item = ITEMS.olivie;
        audio.chop();
        return;
      }
    }

    if (st.kind === 'stove') {
      if (st.ready && !p.carrying) {
        p.carrying = st.item;
        st.item = null;
        st.ready = false;
        st.burnTimer = 0;
        st.progress = 0;
        audio.pickup();
        return;
      }
      if (!st.busy && !st.ready && p.carrying && (p.carrying.id === 'meat' || p.carrying.id === 'dough')) {
        st.item = p.carrying.id === 'meat' ? ITEMS.hotdish : ITEMS.pie;
        p.carrying = null;
        st.busy = true;
        st.progress = 0.05;
        st.burnTimer = 0;
        audio.drop();
        return;
      }
    }

    if (st.kind === 'serve' && p.carrying) {
      const matchIdx = this.orders.findIndex((o) => o.output === p.carrying.id);
      if (matchIdx !== -1) {
        const order = this.orders[matchIdx];
        this.orders.splice(matchIdx, 1);
        const earned = Math.round(order.points * (1 + (this.combo - 1) * 0.25));
        this.score += earned;
        this.stats.served++;
        this.combo = Math.min(5, this.combo + 1);
        this.comboTimer = 14;
        p.carrying = null;
        audio.serve();
        this.addPopup(`+${earned} ${order.title}!`, sx, sy - 10, '#4ade80');
        this.addParticles(sx, sy, '#fde047', 12);
        if (this.orders.length < 2) {
          this.spawnOrder();
        }
      } else {
        audio.fail();
        this.addPopup('Сейчас ждут другое!', sx, sy - 10, '#fca5a5');
      }
      return;
    }

    if (canPetRuby) {
      this.petRuby();
    } else if (p.carrying) {
      this.dropCarriedItem();
    }
  }

  petRuby() {
    const wasSleeping = this.ruby.state === 'sleep';
    this.ruby.state = 'walk';
    this.ruby.timer = 7 + Math.random() * 5;
    this.ruby.happyTimer = 3.0;
    this.ruby.petCooldown = 5.0;
    this.player.rubyBuff = 5.0;
    this.stats.rubyPets++;
    this.score += 50;
    audio.bark();
    this.addParticles(this.ruby.x, this.ruby.y, '#f472b6', 8);
    this.addPopup(wasSleeping ? 'Руби проснулся! +50 ❤️' : 'Тяф! +50 ❤️', this.ruby.x, this.ruby.y - 14, '#fda4af');
  }

  triggerSpecialAbility() {
    if (this.paused || this.finished || this.player.stunned > 0) return;
    audio.unlock();

    const p = this.player;
    if (p.abilityCooldown > 0) return;

    p.abilityCooldown = this.hero.abilityCooldown;
    audio.ability();

    if (this.heroId === 'vasya') {
      p.saunaBuff = this.hero.abilityDuration;
      this.addPopup('Пар из бани! 🌿', p.x, p.y - 20, '#99f6e4');
      this.addParticles(p.x, p.y, '#ccfbf1', 16);
      // Save any burning stove & boost progress!
      for (const st of this.stations) {
        if (st.kind === 'stove' && st.ready) st.burnTimer = 0;
        if (st.busy) st.progress = Math.min(1, st.progress + 0.45);
      }
      if (this.npc.detectiveMode && p.beerBuff > 0) {
        this.stats.saunaSaves++;
        this.npc.detectiveMode = false;
        this.addPopup('Спрятался в паре! 🌿', this.npc.x, this.npc.y - 18, '#5eead4');
      }
    } else if (this.heroId === 'lyuda') {
      p.detectiveBuff = this.hero.abilityDuration;
      this.timeLeft = Math.min(GAME_DURATION, this.timeLeft + 6);
      this.addPopup('Уют +6 сек! 🔍', p.x, p.y - 20, '#f9a8d4');
      this.addParticles(p.x, p.y, '#f472b6', 14);
      for (const st of this.stations) {
        if (st.busy) st.progress = Math.min(1, st.progress + 0.5);
      }
    } else if (this.heroId === 'olesya') {
      p.coffeeBuff = this.hero.abilityDuration;
      this.addPopup('Турбо-дедлайн! ☕', p.x, p.y - 20, '#d8b4fe');
      this.addParticles(p.x, p.y, '#c084fc', 14);
    } else if (this.heroId === 'denis') {
      // Parkour jump! Try jumping 2 tiles (64px) over an obstacle in facing direction, or dash 44px
      const dirX = Math.abs(p.dirX) >= Math.abs(p.dirY) ? Math.sign(p.dirX || p.facing) : 0;
      const dirY = dirX === 0 ? Math.sign(p.dirY || 1) : 0;

      const midX = p.x + dirX * TILE_SIZE;
      const midY = p.y + dirY * TILE_SIZE;
      const farX = p.x + dirX * (TILE_SIZE * 2);
      const farY = p.y + dirY * (TILE_SIZE * 2);
      const nearX = p.x + dirX * (TILE_SIZE * 1.3);
      const nearY = p.y + dirY * (TILE_SIZE * 1.3);

      let target = null;
      if (!this.isSolidAtPixel(farX, farY, true) && this.isSolidAtPixel(midX, midY, false)) {
        target = { x: farX, y: farY };
      } else if (!this.isSolidAtPixel(nearX, nearY, true)) {
        target = { x: nearX, y: nearY };
      }

      if (target) {
        p.jumping = 1.0;
        p.jumpStart = { x: p.x, y: p.y };
        p.jumpEnd = target;
        this.stats.jumpsUsed++;
        this.addPopup('Паркур! 🧗', p.x, p.y - 18, '#fca5a5');
        this.addParticles(p.x, p.y, '#ef4444', 10);
      } else {
        p.abilityCooldown = 0.5;
        this.addPopup('Стена впереди!', p.x, p.y - 18, '#fca5a5');
      }
    }
  }

  pickSmartIngredient() {
    // Pick the first raw ingredient needed by active orders
    for (const o of this.orders) {
      if (o.output === 'olivie') return 'veg';
      if (o.output === 'hotdish') return 'meat';
      if (o.output === 'pie') return 'dough';
    }
    return this.prng.pick(['veg', 'meat', 'dough']);
  }

  triggerMomDetective() {
    if (this.heroId === 'lyuda') return;
    this.npc.detectiveMode = true;
    this.npc.detectiveTimer = 8.5;
    audio.detective();
    this.addPopup('Люда: Что за пиво?! 🔍', this.npc.x, this.npc.y - 20, '#f472b6');
  }

  spawnOrder() {
    if (this.orders.length >= 3) return;
    const recipe = this.prng.pick(RECIPES);
    this.orders.push({
      uid: this.nextOrderId++,
      ...recipe,
      icon: ITEMS[recipe.output].icon,
      remaining: recipe.timeLimit,
    });
  }

  update(dt) {
    this.elapsed += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.finishGame();
      return;
    }

    const p = this.player;
    if (p.abilityCooldown > 0) p.abilityCooldown = Math.max(0, p.abilityCooldown - dt);
    if (p.saunaBuff > 0) p.saunaBuff = Math.max(0, p.saunaBuff - dt);
    if (p.coffeeBuff > 0) p.coffeeBuff = Math.max(0, p.coffeeBuff - dt);
    if (p.detectiveBuff > 0) p.detectiveBuff = Math.max(0, p.detectiveBuff - dt);
    if (p.beerBuff > 0) p.beerBuff = Math.max(0, p.beerBuff - dt);
    if (p.rubyBuff > 0) p.rubyBuff = Math.max(0, p.rubyBuff - dt);
    if (p.stunned > 0) p.stunned = Math.max(0, p.stunned - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // Player movement or Denis jump arc
    if (p.jumping > 0) {
      p.jumping = Math.max(0, p.jumping - dt / 0.3);
      const t = 1 - p.jumping;
      p.x = p.jumpStart.x + (p.jumpEnd.x - p.jumpStart.x) * t;
      p.y = p.jumpStart.y + (p.jumpEnd.y - p.jumpStart.y) * t;
    } else if (p.stunned <= 0) {
      const ix = this.inputVec.x;
      const iy = this.inputVec.y;
      if (Math.hypot(ix, iy) > 0.1) {
        let spd = this.hero.speed;
        if (p.coffeeBuff > 0) spd *= 1.48;
        if (p.beerBuff > 0) spd *= 1.32;
        if (p.rubyBuff > 0) spd *= 1.15;
        if (p.saunaBuff > 0) spd *= 1.15;

        this.moveEntity(p, ix * spd * dt, iy * spd * dt);
        p.walkPhase += dt * 7;
        if (Math.abs(ix) > 0.15) p.facing = ix > 0 ? 1 : -1;
        p.dirX = ix;
        p.dirY = iy;
      }
    }

    // Update Stations (cutting / cooking / burning / beer spawn)
    const speedMult = (p.saunaBuff > 0 || p.detectiveBuff > 0 || p.coffeeBuff > 0) ? 1.85 : 1.0;
    for (const st of this.stations) {
      if (st.busy) {
        const rate = st.kind === 'board' ? 0.55 * this.hero.chopMultiplier : 0.42;
        st.progress += dt * rate * speedMult;
        if (st.progress >= 1) {
          st.busy = false;
          st.progress = 1;
          st.ready = true;
          audio.cookReady();
        }
      } else if (st.ready && st.kind === 'stove') {
        st.burnTimer += dt / 10; // 10s grace period before burning!
        if (st.burnTimer >= 1) {
          st.ready = false;
          st.burnTimer = 0;
          st.progress = 0;
          st.item = ITEMS.burnt;
          st.ready = true;
          audio.fail();
          this.addPopup('Ой, подгорело!', (st.gx + 0.5) * TILE_SIZE, st.gy * TILE_SIZE, '#ef4444');
        }
      }
    }

    // Beer spawns periodically in Fridge
    this.beerSpawnTimer -= dt;
    if (this.beerSpawnTimer <= 0) {
      this.beerSpawnTimer = 20 + Math.random() * 8;
      const fridge = this.stations.find((s) => s.kind === 'fridge');
      if (fridge && !fridge.hasBeer) {
        fridge.hasBeer = true;
        this.addPopup('🍺 В холодильнике!', (fridge.gx + 0.5) * TILE_SIZE, (fridge.gy + 1) * TILE_SIZE, '#fbbf24');
      }
    }

    // Orders timers & spawns
    this.orderSpawnTimer -= dt;
    if (this.orderSpawnTimer <= 0) {
      this.orderSpawnTimer = 11;
      this.spawnOrder();
    }
    for (let i = this.orders.length - 1; i >= 0; i--) {
      this.orders[i].remaining -= dt;
      if (this.orders[i].remaining <= 0) {
        const expired = this.orders.splice(i, 1)[0];
        this.combo = 1;
        audio.fail();
        this.addPopup(`Опоздали: ${expired.title}`, p.x, p.y - 24, '#f87171');
        if (this.orders.length === 0) this.spawnOrder();
      }
    }

    this.updateRuby(dt);
    this.updateNPC(dt);

    // Popups & Particles
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y -= 18 * dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Notify UI HUD
    this.callbacks.onHudUpdate({
      timeLeft: this.timeLeft,
      score: this.score,
      combo: this.combo,
      orders: this.orders,
      carrying: p.carrying,
      abilityCooldown: p.abilityCooldown,
      abilityMax: this.hero.abilityCooldown,
      actionHint: this.getActionHint(),
    });
  }

  updateRuby(dt) {
    const r = this.ruby;
    if (r.happyTimer > 0) r.happyTimer = Math.max(0, r.happyTimer - dt);
    if (r.petCooldown > 0) r.petCooldown = Math.max(0, r.petCooldown - dt);

    r.timer -= dt;
    if (r.state === 'walk') {
      if (r.timer <= 0) {
        r.state = 'sleep';
        r.timer = 6 + Math.random() * 4;
        this.addPopup('Руби уснул Zzz', r.x, r.y - 12, '#bae6fd');
        return;
      }

      // Smell edible food dropped on the floor (never items placed safely on counters!)
      const edibleIds = new Set(['veg', 'olivie', 'mandarin', 'meat', 'hotdish', 'dough', 'pie']);
      let foodIdx = -1;
      let foodDist = 180;
      for (let i = 0; i < this.floorItems.length; i++) {
        const fi = this.floorItems[i];
        if (!edibleIds.has(fi.item.id)) continue;
        const d = Math.hypot(fi.x - r.x, fi.y - r.y);
        if (d < foodDist) {
          foodDist = d;
          foodIdx = i;
        }
      }

      if (foodIdx !== -1) {
        const targetFood = this.floorItems[foodIdx];
        if (foodDist < 16) {
          this.floorItems.splice(foodIdx, 1);
          r.happyTimer = 3.0;
          this.stats.rubySnacks++;
          audio.bark();
          this.addParticles(r.x, r.y, '#fbbf24', 8);
          this.addPopup(`Ам! Руби съел ${targetFood.item.icon}!`, r.x, r.y - 14, '#fda4af');
        } else {
          const ang = Math.atan2(targetFood.y - r.y, targetFood.x - r.x);
          r.vx = Math.cos(ang) * 58;
          r.vy = Math.sin(ang) * 58;
        }
      } else {
        // Gently trots toward player when excited or wanders
        const distPlayer = Math.hypot(this.player.x - r.x, this.player.y - r.y);
        if (distPlayer < 90 && distPlayer > 26 && Math.random() < 0.04) {
          const ang = Math.atan2(this.player.y - r.y, this.player.x - r.x);
          r.vx = Math.cos(ang) * 42;
          r.vy = Math.sin(ang) * 42;
        } else if (Math.hypot(r.vx, r.vy) < 5 || Math.random() < 0.02) {
          const ang = Math.random() * Math.PI * 2;
          r.vx = Math.cos(ang) * 34;
          r.vy = Math.sin(ang) * 34;
        }
      }

      if (Math.abs(r.vx) > 2) r.facing = r.vx > 0 ? 1 : -1;
      const oldX = r.x;
      const oldY = r.y;
      this.moveEntity(r, r.vx * dt, r.vy * dt, 7);
      if (Math.hypot(r.x - oldX, r.y - oldY) < 0.1) {
        r.vx = -r.vx;
        r.vy = -r.vy;
      }
    } else {
      if (r.timer <= 0) {
        r.state = 'walk';
        r.timer = 9 + Math.random() * 6;
      }
    }
  }

  updateNPC(dt) {
    const n = this.npc;
    if (n.saunaHide > 0) n.saunaHide = Math.max(0, n.saunaHide - dt);

    if (n.detectiveMode) {
      n.detectiveTimer -= dt;
      if (n.detectiveTimer <= 0 || this.player.beerBuff <= 0) {
        n.detectiveMode = false;
      } else {
        // Chase player!
        const ang = Math.atan2(this.player.y - n.y, this.player.x - n.x);
        const spd = 76;
        const dx = Math.cos(ang) * spd * dt;
        const dy = Math.sin(ang) * spd * dt;
        this.moveEntity(n, dx, dy, 8);
        n.walkPhase += dt * 7;
        n.facing = dx >= 0 ? 1 : -1;

        const dist = Math.hypot(this.player.x - n.x, this.player.y - n.y);
        if (dist < 22) {
          if (this.player.saunaBuff > 0) {
            // Hidden in sauna steam!
            this.stats.saunaSaves++;
            n.detectiveMode = false;
            this.addPopup('Пар спрятал Васю! 🌿', n.x, n.y - 18, '#5eead4');
          } else if (this.player.carrying?.id === 'flower') {
            // Bribe Mom with a flower!
            this.player.carrying = null;
            this.stats.saunaSaves++;
            this.score += 80;
            n.detectiveMode = false;
            audio.serve();
            this.addPopup('Цветы для Люды! +80 🌸', n.x, n.y - 18, '#f472b6');
          } else {
            // Caught!
            this.player.beerBuff = 0;
            this.player.stunned = 2.4;
            n.detectiveMode = false;
            audio.fail();
            this.addPopup('Попался с пивом! 😅', this.player.x, this.player.y - 20, '#f472b6');
          }
        }
        return;
      }
    }

    // Peaceful strolling between cozy stations (or Vasya sneaking toward Fridge beer!)
    const fridge = this.stations.find((s) => s.kind === 'fridge');
    if (n.heroId === 'vasya' && fridge?.hasBeer) {
      n.target = { x: (fridge.gx + 0.5) * TILE_SIZE, y: (fridge.gy + 1.4) * TILE_SIZE };
      if (Math.hypot(n.x - n.target.x, n.y - n.target.y) < 26) {
        fridge.hasBeer = false;
        n.saunaHide = 3;
        audio.beer();
        this.addPopup('Вася утащил пиво в баню! 🍺', n.x, n.y - 16, '#fbbf24');
      }
    } else {
      n.retargetTimer -= dt;
      if (!n.target || n.retargetTimer <= 0 || Math.hypot(n.x - n.target.x, n.y - n.target.y) < 12) {
        n.retargetTimer = 4 + Math.random() * 4;
        const st = this.stations[Math.floor(Math.random() * this.stations.length)];
        const tx = Math.max(1.5, Math.min(GRID_W - 1.5, st.gx + (st.gx === 0 ? 1 : st.gx === GRID_W - 1 ? -1 : 0))) * TILE_SIZE;
        const ty = Math.max(1.5, Math.min(GRID_H - 1.5, st.gy + (st.gy === 0 ? 1 : st.gy === GRID_H - 1 ? -1 : 0))) * TILE_SIZE;
        n.target = { x: tx, y: ty };
      }
    }

    if (n.target) {
      const ang = Math.atan2(n.target.y - n.y, n.target.x - n.x);
      const spd = n.heroId === 'vasya' && fridge?.hasBeer ? 56 : 36;
      const dx = Math.cos(ang) * spd * dt;
      const dy = Math.sin(ang) * spd * dt;
      this.moveEntity(n, dx, dy, 8);
      n.walkPhase += dt * 4;
      n.facing = dx >= 0 ? 1 : -1;
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Determine highlight station (detective mode or nearest)
    let highlightId = null;
    const nearest = this.getNearestStation();
    if (nearest) highlightId = nearest.id;

    // 1. Tiles & Stations
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        drawTile(ctx, this.grid[y][x], x, y, this.elapsed, highlightId);
      }
    }

    // 1.5 Items placed on the floor
    for (const fi of this.floorItems) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(Math.round(fi.x) - 8, Math.round(fi.y) - 8, 16, 15);
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fi.item.icon, Math.round(fi.x), Math.round(fi.y));
      ctx.textBaseline = 'alphabetic';
    }

    // 2. Depth-sorted entities (Ruby, NPC, Player)
    const entities = [
      { y: this.ruby.y, draw: () => drawRubySprite(ctx, this.ruby, this.elapsed) },
      {
        y: this.npc.y,
        draw: () =>
          drawHeroSprite(ctx, this.npc.heroId, this.npc.x, this.npc.y, {
            walkPhase: this.npc.walkPhase,
            facing: this.npc.facing,
            detectiveMode: this.npc.detectiveMode,
            saunaBuff: this.npc.saunaHide,
          }),
      },
      {
        y: this.player.y,
        draw: () =>
          drawHeroSprite(ctx, this.heroId, this.player.x, this.player.y, {
            walkPhase: this.player.walkPhase,
            facing: this.player.facing,
            carrying: this.player.carrying,
            saunaBuff: this.player.saunaBuff,
            coffeeBuff: this.player.coffeeBuff,
            detectiveMode: this.player.detectiveBuff > 0,
            jumping: this.player.jumping,
            stunned: this.player.stunned,
          }),
      },
    ];

    entities.sort((a, b) => a.y - b.y);
    for (const ent of entities) ent.draw();

    // 3. Particles
    for (const pt of this.particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }

    // 4. Floating text popups
    ctx.textAlign = 'center';
    ctx.font = 'bold 10px monospace';
    for (const pop of this.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(pop.text, Math.round(pop.x) + 1, Math.round(pop.y) + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
      ctx.globalAlpha = 1;
    }
  }

  finishGame() {
    this.finished = true;
    audio.chimes();

    // Check Achievements
    const unlocked = loadUnlockedAchievements();
    const newlyUnlocked = [];
    const grant = (id) => {
      if (!unlocked.has(id)) {
        unlocked.add(id);
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (def) newlyUnlocked.push(def);
      }
    };

    if (this.stats.served >= 5) grant('first_feast');
    if (this.score >= 1200) grant('chef_master');
    if (this.stats.rubyPets >= 5) grant('ruby_lover');
    if (this.stats.saunaSaves >= 1) grant('sauna_ninja');
    if (this.stats.beersDrunk >= 3) grant('beer_bandit');
    if (this.stats.beersStopped >= 1) grant('detective_mom');
    if (this.stats.jumpsUsed >= 6) grant('parkour_king');
    if (this.heroId === 'olesya' && this.stats.served >= 8) grant('deadline_pro');

    saveUnlockedAchievements(unlocked);

    const entry = {
      name: this.playerName,
      heroId: this.heroId,
      heroName: this.hero.shortName,
      score: this.score,
      served: this.stats.served,
      seed: this.seed,
      date: new Date().toLocaleDateString('ru-RU'),
    };
    const leaderboard = saveScoreEntry(entry);

    this.callbacks.onGameOver({
      score: this.score,
      stats: this.stats,
      seed: this.seed,
      hero: this.hero,
      playerName: this.playerName,
      newlyUnlocked,
      leaderboard,
    });
  }
}
