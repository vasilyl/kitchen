/**
 * UI controller, virtual touch joystick, keyboard bindings,
 * snow & fireworks backgrounds, and challenge URL sharing.
 */

import { audio } from './audio.js';
import { ACHIEVEMENTS, HEROES } from './characters.js';
import { KitchenGame, loadLeaderboard, loadUnlockedAchievements } from './game.js';
import { randomSeedCode } from './prng.js';
import { drawFamilyScene, drawHeroPortrait } from './sprites.js';

const screens = {
  lobby: document.getElementById('screenLobby'),
  game: document.getElementById('screenGame'),
  postcard: document.getElementById('screenPostcard'),
};

const playerNameInput = document.getElementById('playerNameInput');
const seedInput = document.getElementById('seedInput');
const heroGrid = document.getElementById('heroGrid');
const challengeBanner = document.getElementById('challengeBanner');

const hudTimer = document.getElementById('hudTimer');
const hudScore = document.getElementById('hudScore');
const hudCombo = document.getElementById('hudCombo');
const ordersBar = document.getElementById('ordersBar');
const carryingBadge = document.getElementById('carryingBadge');
const actionBtn = document.getElementById('actionBtn');
const actionLabel = document.getElementById('actionLabel');
const abilityBtn = document.getElementById('abilityBtn');
const abilityLabel = document.getElementById('abilityLabel');
const abilityCd = document.getElementById('abilityCd');

const modalOverlay = document.getElementById('modalOverlay');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');
const modalActions = document.getElementById('modalActions');

let selectedHeroId = 'vasya';
let muted = false;
let currentGame = null;
let fireworksRaf = null;

function showScreen(name) {
  Object.values(screens).forEach((el) => el.classList.remove('active'));
  screens[name].classList.add('active');
}

function toggleMute() {
  muted = !muted;
  audio.setMuted(muted);
  document.getElementById('lobbyMuteBtn').textContent = muted ? '🔇 Тихо' : '🔊 Звук';
  document.getElementById('gameMuteBtn').textContent = muted ? '🔇' : '🔊';
}

function renderHeroGrid() {
  heroGrid.innerHTML = '';
  Object.values(HEROES).forEach((hero) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `hero-card ${hero.id === selectedHeroId ? 'selected' : ''}`;
    card.innerHTML = `
      <div class="hero-top">
        <canvas class="hero-avatar" width="48" height="48" aria-label="${hero.name}"></canvas>
        <div class="hero-meta">
          <h3>${hero.shortName}</h3>
          <span>${hero.role}</span>
        </div>
      </div>
      <div class="hero-skill">
        <strong>✨ ${hero.abilityName}</strong>
        ${hero.abilityDesc}
      </div>
    `;
    const avatarCanvas = card.querySelector('.hero-avatar');
    drawHeroPortrait(avatarCanvas.getContext('2d'), hero.id);
    card.addEventListener('click', () => {
      selectedHeroId = hero.id;
      const currentVal = playerNameInput.value.trim();
      const familyNames = ['Вася', 'Люда', 'Олеся', 'Денис', ''];
      if (familyNames.includes(currentVal)) {
        playerNameInput.value = hero.shortName;
      }
      renderHeroGrid();
      syncQuickNameChips();
    });
    heroGrid.appendChild(card);
  });
}

function syncQuickNameChips() {
  const val = playerNameInput.value.trim();
  document.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.name === val);
  });
}

document.querySelectorAll('.chip-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const name = btn.dataset.name;
    playerNameInput.value = name;
    if (name === 'Вася') selectedHeroId = 'vasya';
    if (name === 'Люда') selectedHeroId = 'lyuda';
    if (name === 'Олеся') selectedHeroId = 'olesya';
    if (name === 'Денис') selectedHeroId = 'denis';
    renderHeroGrid();
    syncQuickNameChips();
  });
});

playerNameInput.addEventListener('input', syncQuickNameChips);

document.getElementById('randomSeedBtn').addEventListener('click', () => {
  seedInput.value = randomSeedCode();
});

document.getElementById('lobbyMuteBtn').addEventListener('click', toggleMute);
document.getElementById('gameMuteBtn').addEventListener('click', toggleMute);

// Parse challenge query parameters if a friend opened a shared link
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.has('seed')) {
  const s = urlParams.get('seed').slice(0, 14);
  seedInput.value = s;
  const challenger = urlParams.get('challenger');
  const targetScore = urlParams.get('score');
  if (challenger) {
    challengeBanner.textContent = `🏆 Вызов от ${challenger}! Попробуй побить ${targetScore || 0} очков на кухне "${s}"`;
    challengeBanner.classList.remove('hidden');
  }
} else {
  seedInput.value = randomSeedCode();
}

function openModal(title, htmlContent, buttons) {
  modalTitle.textContent = title;
  modalBody.innerHTML = htmlContent;
  modalActions.innerHTML = '';
  buttons.forEach((b) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pixel-btn ${b.cls || ''}`;
    btn.textContent = b.label;
    btn.addEventListener('click', b.onClick);
    modalActions.appendChild(btn);
  });
  modalOverlay.classList.remove('hidden');
}

function closeModal() {
  modalOverlay.classList.add('hidden');
}

document.getElementById('openRecordsBtn').addEventListener('click', () => {
  const scores = loadLeaderboard();
  const body = scores.length
    ? `<ol class="lb-list">${scores
        .map((s) => `<li><strong>${s.name}</strong> (${s.heroName}) — <b>${s.score}</b> очк. [${s.seed}]</li>`)
        .join('')}</ol>`
    : '<p>Пока нет рекордов. Сыграй первый раунд к новогоднему столу!</p>';
  openModal('🏆 Рекорды семьи', body, [{ label: 'Закрыть', cls: 'primary-btn', onClick: closeModal }]);
});

document.getElementById('openAchsBtn').addEventListener('click', () => {
  const unlocked = loadUnlockedAchievements();
  const html = ACHIEVEMENTS.map((a) => {
    const ok = unlocked.has(a.id);
    return `
      <div class="ach-row ${ok ? 'unlocked' : 'locked'}">
        <span style="font-size:22px">${a.icon}</span>
        <div>
          <strong>${a.title}</strong>
          <div style="font-size:11px;color:#cbd5e1">${a.desc}</div>
        </div>
      </div>
    `;
  }).join('');
  openModal(`🎖️ Достижения (${unlocked.size}/${ACHIEVEMENTS.length})`, html, [
    { label: 'Закрыть', cls: 'primary-btn', onClick: closeModal },
  ]);
});

function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function startNewRun(customSeed = null) {
  stopFireworks();
  if (currentGame) currentGame.stop();
  audio.unlock();

  const seed = (customSeed || seedInput.value.trim() || randomSeedCode()).toUpperCase();
  seedInput.value = seed;
  const hero = HEROES[selectedHeroId];
  const playerName = playerNameInput.value.trim() || hero.shortName;

  abilityLabel.textContent = hero.abilityShort || hero.abilityName.split(' ')[0];
  showScreen('game');

  const canvas = document.getElementById('gameCanvas');
  currentGame = new KitchenGame(
    canvas,
    { heroId: selectedHeroId, playerName, seed },
    {
      onHudUpdate: (hud) => {
        hudTimer.textContent = formatTime(hud.timeLeft);
        hudScore.textContent = hud.score;
        hudCombo.textContent = `x${hud.combo}`;
        carryingBadge.textContent = hud.carrying ? `В руках: ${hud.carrying.icon} ${hud.carrying.name}` : 'Руки: пусто';
        actionLabel.textContent = hud.actionHint;

        if (hud.abilityCooldown > 0) {
          abilityCd.textContent = Math.ceil(hud.abilityCooldown);
          abilityCd.classList.remove('hidden');
        } else {
          abilityCd.classList.add('hidden');
        }

        ordersBar.innerHTML = hud.orders
          .map((o) => {
            const pct = Math.max(0, Math.min(100, (o.remaining / o.timeLimit) * 100));
            const barColor = pct < 30 ? '#ef4444' : pct < 60 ? '#fbbf24' : '#22c55e';
            return `
              <div class="order-card">
                <div class="order-head"><span>${o.icon}</span><span>${o.title}</span></div>
                <div class="order-steps">${o.steps}</div>
                <div class="order-bar-track">
                  <div class="order-bar-fill" style="width:${pct}%;background:${barColor}"></div>
                </div>
              </div>
            `;
          })
          .join('');
      },
      onGameOver: showPostcard,
    }
  );
  currentGame.start();
}

document.getElementById('startBtn').addEventListener('click', () => startNewRun());

document.getElementById('pauseBtn').addEventListener('click', () => {
  if (!currentGame) return;
  currentGame.setPaused(true);
  openModal(
    '⏸️ Пауза',
    `<p>Кухня: <b>${currentGame.seed}</b><br/>Герой: <b>${currentGame.hero.name}</b></p>
     <p style="font-size:12px;color:#cbd5e1">Подсказка: Оливье режется на доске, Мясо и Пирог — на плите, Мандарины, Цветы и Пазл сразу неси к праздничному столу. Пробел / E — взять, готовить или положить предмет на стол/пол; Q / X — быстро положить; Shift / F — фишка героя.</p>`,
    [
      {
        label: '▶️ Продолжить',
        cls: 'primary-btn',
        onClick: () => {
          closeModal();
          currentGame.setPaused(false);
        },
      },
      {
        label: '🔄 Начать заново',
        onClick: () => {
          closeModal();
          startNewRun(currentGame.seed);
        },
      },
      {
        label: '🏠 Выйти в меню',
        onClick: () => {
          closeModal();
          currentGame.stop();
          showScreen('lobby');
        },
      },
    ]
  );
});

// Touch Action & Ability Buttons
actionBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (currentGame) currentGame.triggerAction();
});

abilityBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (currentGame) currentGame.triggerSpecialAbility();
});

carryingBadge.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (currentGame) currentGame.dropCarriedItem();
});

// Virtual Thumb Joystick (smooth mobile & mouse drag)
const joystickZone = document.getElementById('joystickZone');
const joystickKnob = document.getElementById('joystickKnob');
let joyPointerId = null;
let joyCenter = { x: 0, y: 0 };
const MAX_JOY_RADIUS = 34;

function updateJoystick(clientX, clientY) {
  let dx = clientX - joyCenter.x;
  let dy = clientY - joyCenter.y;
  const dist = Math.hypot(dx, dy);
  if (dist > MAX_JOY_RADIUS) {
    dx = (dx / dist) * MAX_JOY_RADIUS;
    dy = (dy / dist) * MAX_JOY_RADIUS;
  }
  joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  if (currentGame) {
    const norm = Math.min(1, dist / MAX_JOY_RADIUS);
    if (norm < 0.08) {
      currentGame.setInput(0, 0);
    } else {
      const curved = Math.pow(norm, 1.35);
      currentGame.setInput((dx / (dist || 1)) * curved, (dy / (dist || 1)) * curved);
    }
  }
}

joystickZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  const rect = joystickZone.querySelector('.joystick-base').getBoundingClientRect();
  joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  joyPointerId = e.pointerId;
  joystickZone.setPointerCapture(e.pointerId);
  updateJoystick(e.clientX, e.clientY);
});

joystickZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyPointerId) return;
  updateJoystick(e.clientX, e.clientY);
});

function resetJoystick(e) {
  if (e.pointerId !== joyPointerId) return;
  joyPointerId = null;
  joystickKnob.style.transform = 'translate(0px, 0px)';
  if (currentGame) currentGame.setInput(0, 0);
}

joystickZone.addEventListener('pointerup', resetJoystick);
joystickZone.addEventListener('pointercancel', resetJoystick);

// Desktop Keyboard fallback (WASD / Arrows + Space/E + Shift/F)
const keysDown = new Set();
function syncKeyboardInput() {
  if (!currentGame) return;
  let x = 0;
  let y = 0;
  if (keysDown.has('ArrowLeft') || keysDown.has('KeyA')) x -= 1;
  if (keysDown.has('ArrowRight') || keysDown.has('KeyD')) x += 1;
  if (keysDown.has('ArrowUp') || keysDown.has('KeyW')) y -= 1;
  if (keysDown.has('ArrowDown') || keysDown.has('KeyS')) y += 1;
  currentGame.setInput(x, y);
}

window.addEventListener('keydown', (e) => {
  if (!screens.game.classList.contains('active')) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (!e.repeat) {
    if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
      currentGame?.triggerAction();
    }
    if (e.code === 'KeyQ' || e.code === 'KeyX' || e.code === 'Backspace') {
      currentGame?.dropCarriedItem();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') {
      currentGame?.triggerSpecialAbility();
    }
  }
  keysDown.add(e.code);
  syncKeyboardInput();
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
  syncKeyboardInput();
});

// POSTCARD / GAME OVER SCREEN
let lastResult = null;

function showPostcard(res) {
  lastResult = res;
  showScreen('postcard');

  let rank = '🎄 ПОМОЩНИК САНТЫ';
  if (res.score >= 1500) rank = '👑 ЛЕГЕНДА НОВОГО ГОДА!';
  else if (res.score >= 1000) rank = '⭐ ШЕФ СЕМЕЙНОГО СТОЛА!';
  else if (res.score >= 550) rank = '🎉 ПРАЗДНИК УДАЛСЯ!';

  document.getElementById('rankTitle').textContent = rank;
  document.getElementById('finalScoreText').textContent = `${res.score} ОЧКОВ`;
  document.getElementById('postcardHeroStamp').textContent = `${res.playerName} (${res.hero.shortName})`;

  const s = res.stats;
  document.getElementById('postcardStats').innerHTML = `
    <div class="stat-tile"><strong>🍽️ ${s.served}</strong>Блюд на столе</div>
    <div class="stat-tile"><strong>🐾 ${s.rubyPets}${s.rubySnacks ? ` / 🦴 ${s.rubySnacks}` : ''}</strong>Поглажен${
      s.rubySnacks ? ' / съел с пола' : ' Руби'
    }</div>
    <div class="stat-tile"><strong>🍺 ${res.hero.id === 'lyuda' ? s.beersStopped : s.beersDrunk}</strong>${
      res.hero.id === 'lyuda' ? 'Пива перехвачено' : 'Кружек пива'
    }</div>
    <div class="stat-tile"><strong>🎲 ${res.seed}</strong>Код этой кухни</div>
  `;

  const achsBox = document.getElementById('newAchsBox');
  if (res.newlyUnlocked.length > 0) {
    achsBox.classList.remove('hidden');
    achsBox.innerHTML =
      '<strong>🎉 Новые достижения:</strong><br/>' +
      res.newlyUnlocked.map((a) => `${a.icon} <b>${a.title}</b> — ${a.desc}`).join('<br/>');
  } else {
    achsBox.classList.add('hidden');
  }

  document.getElementById('postcardLeaderboardList').innerHTML = res.leaderboard
    .slice(0, 5)
    .map((e) => `<li><strong>${e.name}</strong> (${e.heroName}) — <b>${e.score}</b> очк.</li>`)
    .join('');

  startFireworks();
}

document.getElementById('replaySameBtn').addEventListener('click', () => {
  if (lastResult) startNewRun(lastResult.seed);
});

document.getElementById('replayNewBtn').addEventListener('click', () => {
  const newSeed = randomSeedCode();
  seedInput.value = newSeed;
  startNewRun(newSeed);
});

document.getElementById('backLobbyBtn').addEventListener('click', () => {
  stopFireworks();
  showScreen('lobby');
});

document.getElementById('shareChallengeBtn').addEventListener('click', async () => {
  if (!lastResult) return;
  const url = new URL(window.location.href);
  url.searchParams.set('seed', lastResult.seed);
  url.searchParams.set('challenger', lastResult.playerName);
  url.searchParams.set('score', String(lastResult.score));
  const shareUrl = url.toString();
  const text = `🎄 Я набрал(а) ${lastResult.score} очков в «Новогодней суете на кухне»! Попробуй обойти меня на той же кухне (${lastResult.seed}):`;

  if (navigator.share) {
    try {
      await navigator.share({ title: 'Суета на кухне 2027', text, url: shareUrl });
      return;
    } catch {
      // user cancelled or unsupported -> fallback to clipboard
    }
  }

  try {
    await navigator.clipboard.writeText(`${text} ${shareUrl}`);
    alert('Ссылка-вызов скопирована! Отправляй семье или друзьям в чат 🎉');
  } catch {
    prompt('Скопируй ссылку для друзей:', shareUrl);
  }
});

// BACKGROUND SNOWFALL
(function initSnow() {
  const canvas = document.getElementById('snowCanvas');
  const ctx = canvas.getContext('2d');
  let flakes = [];

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    flakes = Array.from({ length: 55 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: Math.random() < 0.5 ? 2 : 3,
      speed: 18 + Math.random() * 28,
      drift: (Math.random() - 0.5) * 14,
    }));
  }
  resize();
  window.addEventListener('resize', resize);

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(241, 250, 238, 0.55)';
    for (const f of flakes) {
      f.y += f.speed * dt;
      f.x += f.drift * dt;
      if (f.y > canvas.height) {
        f.y = -4;
        f.x = Math.random() * canvas.width;
      }
      if (f.x < 0) f.x = canvas.width;
      if (f.x > canvas.width) f.x = 0;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();

// POSTCARD PIXEL FIREWORKS
function startFireworks() {
  stopFireworks();
  const canvas = document.getElementById('fireworksCanvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const sparks = [];
  let timer = 0;
  let last = performance.now();
  const colors = ['#fde047', '#ef4444', '#4ade80', '#38bdf8', '#f472b6'];

  function burst() {
    const cx = 40 + Math.random() * (canvas.width - 80);
    const cy = 50 + Math.random() * (canvas.height * 0.45);
    const col = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24;
      const spd = 45 + Math.random() * 90;
      sparks.push({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color: col, life: 1.1 });
    }
  }
  burst();

  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    timer -= dt;
    if (timer <= 0) {
      timer = 0.7 + Math.random() * 0.7;
      burst();
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      s.vy += 65 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 4, 4);
      ctx.globalAlpha = 1;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    fireworksRaf = requestAnimationFrame(tick);
  }
  fireworksRaf = requestAnimationFrame(tick);
}

function stopFireworks() {
  if (fireworksRaf) {
    cancelAnimationFrame(fireworksRaf);
    fireworksRaf = null;
  }
}

// PIXEL-ART FAMILY BANNERS (Lobby & Postcard)
(function initPixelBanners() {
  const lobbyCanvas = document.getElementById('lobbyBannerCanvas');
  const postcardCanvas = document.getElementById('postcardBannerCanvas');
  const lobbyCtx = lobbyCanvas?.getContext('2d');
  const postcardCtx = postcardCanvas?.getContext('2d');

  function animateBanners(now) {
    const t = now / 1000;
    if (lobbyCtx && screens.lobby.classList.contains('active')) {
      drawFamilyScene(lobbyCtx, t, false);
    }
    if (postcardCtx && screens.postcard.classList.contains('active')) {
      drawFamilyScene(postcardCtx, t, true);
    }
    requestAnimationFrame(animateBanners);
  }
  requestAnimationFrame(animateBanners);
})();

// Initialize Lobby UI
renderHeroGrid();
syncQuickNameChips();
