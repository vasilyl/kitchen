/**
 * Pixel-art rendering engine for tiles, stations, items, heroes, and Ruby the Corgi.
 * Uses crisp 2x scaled pixel grids so everything stays razor sharp on mobile & desktop.
 */

export const TILE_SIZE = 32;

const PIXEL_PALETTES = {
  // Skin tones & shared colors
  s: '#f3c6a5', // skin
  S: '#d9a480', // skin shade
  w: '#ffffff', // white
  k: '#1b1d29', // dark outline
  e: '#3b2416', // brown eyes/hair
  g: '#64748b', // grey eyes
  b: '#2563eb', // blue jeans / apron
  B: '#1d4ed8', // dark blue
  r: '#e63946', // festive red / bandana
  R: '#991b1b', // dark red
  y: '#fbbf24', // blonde / gold
  Y: '#d97706', // orange / amber
  p: '#a855f7', // purple sweater
  P: '#7e22ce', // dark purple
  m: '#ec4899', // pink dress
  M: '#be185d', // dark pink
  t: '#14b8a6', // teal / green
  T: '#0f766e', // dark teal
  n: '#111827', // wide black pants
  c: '#e2a36b', // corgi orange
  C: '#b4692c', // corgi dark orange
  h: '#2c1b12', // dark brunette hair
  a: '#fef08a', // blonde highlight
  l: '#f43f5e', // warm smile
};

/**
 * 12x14 pixel matrices for characters (drawn at 2px per pixel -> 24x28 crisp sprite!)
 */
const SPRITE_MATRICES = {
  // Вася: лысый брюнет, бородка, карие глаза, сине-бирюзовый свитер программиста/фартук
  vasya: [
    '....kkkk....',
    '...kssssk...',
    '..kssssssk..',
    '..esekekse..', // dark hair sides + brown eyes
    '..kssssssk..',
    '...keSSek...', // trimmed beard
    '....kkkk....',
    '..kttttttk..', // cozy teal sweater
    '.ksttttttsk.',
    '.k.kttttk.k.',
    '...kbbbbk...',
    '...kb..bk...',
    '...kb..bk...',
    '...kk..kk...',
  ],
  // Люда: длинные светлые волосы, серые глаза, нарядное платье/фартук
  lyuda: [
    '...kyyyyk...',
    '..kyyyyyyk..',
    '..kyssssyk..',
    '..ygsgksgy..', // grey eyes + long blonde hair
    '..yyssssyy..',
    '..yyssssyy..',
    '..yymmmmyy..', // long hair over shoulders + pink festive outfit
    '.kymmmmmmyk.',
    '.k.kmmmmk.k.',
    '...kmmmmk...',
    '...kmmmmk...',
    '...ks..sk...',
    '...kk..kk...',
    '............',
  ],
  // Олеся: длинные тёмные волосы, карие глаза, фиолетовый студенческий свитер
  olesya: [
    '...keeeek...',
    '..keeeeeek..',
    '..kessssek..',
    '..eesekese..', // brown eyes + dark hair
    '..eessssee..',
    '..eessssee..',
    '..eeppppee..', // dark hair + purple sweater
    '.keppppppek.',
    '.k.kppppk.k.',
    '...kppppk...',
    '...kbbbbk...',
    '...kb..bk...',
    '...kk..kk...',
    '............',
  ],
  // Денис: блондин, красная бандана, серые глаза, ГОЛЫЙ ТОРС, широкие чёрные штаны!
  denis: [
    '...kyyyyk...',
    '..kyyyyyyk..',
    '..krrrrrrk..', // red bandana!
    '..ygsgksgy..', // blonde bangs + grey eyes
    '...kssssk...',
    '....kkkk....',
    '..kssssssk..', // bare torso!
    '.kssSssSssk.', // abs shading
    '.k.kssssk.k.',
    '..knnnnnnk..', // wide black pants!
    '..knnnnnnk..',
    '..knnn.nnnk.',
    '..knnn.nnnk.',
    '..kkk...kkk.',
  ],
};

// 12x10 Ruby the Corgi (awake + sleeping)
const CORGI_AWAKE = [
  '.cc......cc.',
  '.cwc....cwc.',
  '.ccccccccwc.',
  '..ckcckccw..',
  '..ccwwwwwc..',
  '..ccccccccww',
  '.ccccwwwwcc.',
  '.ccccccccc..',
  '..cc....cc..',
  '..ww....ww..',
];

const CORGI_SLEEP = [
  '............',
  '............',
  '............',
  '..cccccccc..',
  '.cccwwwcccc.',
  'ccwkkkkwcccc',
  'ccccwwcccccc',
  '.cccccccccc.',
  '..ww....ww..',
  '............',
];

function drawMatrix(ctx, matrix, x, y, pxSize = 2, flipX = false) {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const startX = Math.round(x - (cols * pxSize) / 2);
  const startY = Math.round(y - (rows * pxSize) / 2);

  for (let r = 0; r < rows; r++) {
    const row = matrix[r];
    for (let c = 0; c < cols; c++) {
      const ch = row[flipX ? cols - 1 - c : c];
      if (ch === '.') continue;
      const color = PIXEL_PALETTES[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(startX + c * pxSize, startY + r * pxSize, pxSize, pxSize);
    }
  }
}

export function drawHeroPortrait(ctx, heroId, bgColor = '#172038') {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle pixel corner snow dots
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(3, 3, 3, 3);
  ctx.fillRect(w - 6, 6, 3, 3);
  ctx.fillRect(6, h - 9, 3, 3);

  const PORTRAITS = {
    vasya: [
      '................',
      '.....kkkkkk.....',
      '...kksssssskk...',
      '..ksswsssssssk..',
      '..esssssssssse..',
      '.ksskksssskkssk.',
      '.ksskeesskeessk.',
      '.kssssssssssssk.',
      '.kssseSSllesssk.',
      '..kssseeeesssk..',
      '...kkeeeeeeek...',
      '....kssssssk....',
      '..kkttttttttkk..',
      '.ksttttttttttsk.',
      '.kttttttttttttk.',
      '................',
    ],
    lyuda: [
      '....kkkkkkkk....',
      '..kkyyyyyyyykk..',
      '.kyyyyyyyyyyyyk.',
      '.kyyssssssssyyk.',
      '.kyyskksskkssyk.',
      '.kyyskggskggsyk.',
      '.kyyssssssssyyk.',
      '.kyysssllsssyyk.',
      '.kyyyssssssyyyk.',
      '.kyyykkkkkkyyyk.',
      '.kyyymmmmmmyyyk.',
      '.kyymmmmmmmmyyk.',
      '.kymmmmmmmmmmyk.',
      '.kmmmmmmmmmmmmk.',
      '..kkkkkkkkkkkk..',
      '................',
    ],
    olesya: [
      '...kkkkkkkkkk...',
      '..khhhhhhhhhhk..',
      '.khkkhkkkkhkkhk.',
      '.khhsssssssshhk.',
      '.khhskksskksshh.',
      '.khhskehskehshk.',
      '.khhsssssssshhk.',
      '.khhsssllssshhk.',
      '.khhhsssssshhhk.',
      '.khhhksssskhhhk.',
      '.khhhppppppphhk.',
      '.khhppppppppphk.',
      '.khpppppppppppk.',
      '.kppppppppppppk.',
      '..kkkkkkkkkkkk..',
      '................',
    ],
    denis: [
      '...kkkkkkkkkk...',
      '..kyyyyyyyyyyk..',
      '.kyyyaayyyyaayk.',
      '.krrrrrrrrrrrrk.',
      '.krrrrrrrrrrrrk.',
      '.kyyskksskkssyk.',
      '.kyyskggskggsyk.',
      '.kssssssssssssk.',
      '.ksssssllsssssk.',
      '..kssssssssssk..',
      '...kksssssskk...',
      '..kssssssssssk..',
      '.ksssSssssSsssk.',
      '.kssssssssssssk.',
      '.kssskkkkkksssk.',
      '................',
    ],
  };

  const mat = PORTRAITS[heroId] || PORTRAITS.vasya;
  const px = Math.max(1, Math.floor(w / 16));
  drawMatrix(ctx, mat, w / 2, h / 2, px, false);
}

/**
 * Draws the animated pixel-art family banner (Lobby & Postcard).
 */
export function drawFamilyScene(ctx, time, isCelebration = false) {
  const w = ctx.canvas.width; // 240
  const h = ctx.canvas.height; // 96

  // Cozy winter evening wall + wooden floor
  ctx.fillStyle = '#1b2240';
  ctx.fillRect(0, 0, w, 66);
  ctx.fillStyle = '#3b2c25';
  ctx.fillRect(0, 66, w, h - 66);
  ctx.fillStyle = '#533d32';
  ctx.fillRect(0, 66, w, 3);

  // Window with snowy night sky on the left
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(14, 14, 34, 34);
  ctx.strokeStyle = '#785a46';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 34, 34);
  ctx.fillStyle = '#785a46';
  ctx.fillRect(30, 14, 2, 34);
  ctx.fillRect(14, 30, 34, 2);
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i < 6; i++) {
    const sx = 17 + ((i * 11 + Math.floor(time * 5)) % 28);
    const sy = 17 + ((i * 9 + Math.floor(time * 12)) % 28);
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Top blinking Christmas garland
  const lightCols = ['#ef4444', '#fbbf24', '#22c55e', '#38bdf8'];
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 4, w, 3);
  for (let gx = 8; gx < w; gx += 16) {
    const idx = (Math.floor(time * 3) + Math.floor(gx / 16)) % lightCols.length;
    ctx.fillStyle = lightCols[idx];
    ctx.fillRect(gx, 6, 4, 4);
  }

  // Big festive Christmas Tree on the right
  const tx = 204;
  ctx.fillStyle = '#78350f';
  ctx.fillRect(tx - 4, 58, 8, 10);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(tx - 20, 46, 40, 14);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(tx - 15, 34, 30, 14);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(tx - 10, 22, 20, 14);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(tx - 5, 13, 10, 10);
  // Star + ornaments
  ctx.fillStyle = '#fde047';
  ctx.fillRect(tx - 3, 8, 6, 6);
  const blink = Math.floor(time * 4) % 2;
  ctx.fillStyle = blink === 0 ? '#ef4444' : '#38bdf8';
  ctx.fillRect(tx - 8, 38, 3, 3);
  ctx.fillRect(tx + 6, 50, 3, 3);
  ctx.fillStyle = blink === 1 ? '#fde047' : '#f472b6';
  ctx.fillRect(tx + 4, 28, 3, 3);
  ctx.fillRect(tx - 11, 52, 3, 3);

  // Gift boxes under the tree
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(184, 60, 12, 10);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(189, 60, 2, 10);
  ctx.fillRect(184, 64, 12, 2);

  // Family lineup: Vasya, Lyuda, Olesya, Denis + Ruby Corgi!
  drawHeroSprite(ctx, 'vasya', 68, 60, {
    walkPhase: time * 1.4,
    facing: 1,
    saunaBuff: isCelebration ? 1 : 0,
  });
  drawHeroSprite(ctx, 'lyuda', 96, 61, {
    walkPhase: time * 1.4 + 1,
    facing: 1,
  });
  drawHeroSprite(ctx, 'olesya', 124, 60, {
    walkPhase: time * 1.4 + 2,
    facing: -1,
  });
  drawHeroSprite(ctx, 'denis', 152, 60, {
    walkPhase: time * 1.4 + 3,
    facing: -1,
  });

  // Ruby the Corgi happily bouncing in front!
  drawRubySprite(
    ctx,
    {
      x: 110 + Math.sin(time * 1.2) * 14,
      y: 78,
      state: 'walk',
      facing: Math.cos(time * 1.2) >= 0 ? 1 : -1,
      happyTimer: 1,
    },
    time
  );

  // Extra celebratory sparkles & festive feast table in Postcard mode
  if (isCelebration) {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(72, 74, 82, 12);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(72, 74, 82, 2);
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🥗', 86, 74);
    ctx.fillText('🍊', 104, 74);
    ctx.fillText('🥧', 122, 74);
    ctx.fillText('🍖', 140, 74);

    // Twinkling pixel sparkles
    for (let i = 0; i < 8; i++) {
      const sx = (i * 31 + Math.floor(time * 14)) % (w - 8);
      const sy = 10 + ((i * 19) % 34);
      ctx.fillStyle = lightCols[(i + Math.floor(time * 5)) % lightCols.length];
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

export function drawHeroSprite(ctx, heroId, x, y, options = {}) {
  const {
    walkPhase = 0,
    facing = 1,
    carrying = null,
    saunaBuff = 0,
    coffeeBuff = 0,
    detectiveMode = false,
    jumping = 0,
    stunned = 0,
  } = options;

  const bobY = Math.sin(walkPhase * 2) * 1.5;
  const jumpOffset = jumping > 0 ? Math.sin(jumping * Math.PI) * 14 : 0;

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 13, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Buff auras
  if (saunaBuff > 0) {
    ctx.fillStyle = 'rgba(226, 252, 249, 0.32)';
    ctx.beginPath();
    ctx.arc(x, y - jumpOffset, 17 + Math.sin(walkPhase * 4) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (coffeeBuff > 0) {
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 13, y - 15 - jumpOffset, 26, 28);
  }
  if (detectiveMode) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - jumpOffset, 16, 0, Math.PI * 2);
    ctx.stroke();
  }

  const matrix = SPRITE_MATRICES[heroId] || SPRITE_MATRICES.vasya;
  drawMatrix(ctx, matrix, x, y + bobY - jumpOffset, 2, facing < 0);

  // Vasya sauna whisk icon when buff active
  if (heroId === 'vasya' && saunaBuff > 0) {
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌿', x + facing * 13, y - 2 - jumpOffset);
  }

  // Lyuda magnifying glass in detective mode
  if (detectiveMode) {
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔍', x + facing * 13, y - 4 - jumpOffset);
  }

  // Stunned dizzy stars
  if (stunned > 0) {
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('💫', x + Math.sin(Date.now() * 0.01) * 8, y - 19);
  }

  // Carried item above head
  if (carrying) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(x - 9, y - 28 - jumpOffset, 18, 15);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 9, y - 28 - jumpOffset, 18, 15);
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(carrying.icon, x, y - 20 - jumpOffset);
  }
}

export function drawRubySprite(ctx, ruby, time) {
  const { x, y, state, facing } = ruby;
  const bob = state === 'walk' ? Math.abs(Math.sin(time * 10)) * 2 : 0;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const mat = state === 'sleep' ? CORGI_SLEEP : CORGI_AWAKE;
  drawMatrix(ctx, mat, x, y - bob, 2, facing < 0);

  if (state === 'sleep') {
    const floatY = ((time * 18) % 10);
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Zzz', x + 8, y - 10 - floatY * 0.5);
  } else if (ruby.happyTimer > 0) {
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('❤️', x, y - 15 - Math.sin(time * 8) * 2);
  }
}

/**
 * Draws a kitchen tile or interactive station at grid (gx, gy).
 */
export function drawTile(ctx, tile, gx, gy, time, highlightStationId = null) {
  const x = gx * TILE_SIZE;
  const y = gy * TILE_SIZE;

  // Checkerboard warm kitchen floor
  const isAlt = (gx + gy) % 2 === 0;
  ctx.fillStyle = isAlt ? '#2a2238' : '#241c31';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  // Subtle tile edge
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(x, y, TILE_SIZE, 1);
  ctx.fillRect(x, y, 1, TILE_SIZE);

  if (tile.type === 'floor') return;

  if (tile.type === 'wall') {
    ctx.fillStyle = '#3d2c4d';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#533d68';
    ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 8);

    // Christmas garland lights along top wall
    if (gy === 0 && gx % 2 === 1) {
      const colors = ['#ef4444', '#fbbf24', '#22c55e', '#38bdf8'];
      const blink = Math.floor(time * 3 + gx) % colors.length;
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x, y + 20, TILE_SIZE, 4);
      ctx.fillStyle = colors[blink];
      ctx.fillRect(x + 6, y + 21, 5, 5);
      ctx.fillStyle = colors[(blink + 1) % colors.length];
      ctx.fillRect(x + 20, y + 21, 5, 5);
    }
    return;
  }

  if (tile.type === 'tree') {
    // Festive Christmas tree in corner!
    ctx.fillStyle = '#3d2c4d';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x + 13, y + 24, 6, 7);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(x + 4, y + 18, 24, 7);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(x + 7, y + 11, 18, 8);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(x + 11, y + 5, 10, 7);
    // Star + blinking ornaments
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x + 14, y + 2, 4, 4);
    const c1 = Math.floor(time * 4) % 2 === 0 ? '#ef4444' : '#38bdf8';
    ctx.fillStyle = c1;
    ctx.fillRect(x + 10, y + 15, 3, 3);
    ctx.fillRect(x + 19, y + 20, 3, 3);
    return;
  }

  if (tile.type === 'counter' || tile.type === 'box') {
    // Jumpable kitchen island / holiday boxes!
    ctx.fillStyle = '#5c4033';
    ctx.fillRect(x + 1, y + 2, TILE_SIZE - 2, TILE_SIZE - 3);
    ctx.fillStyle = tile.type === 'box' ? '#b91c1c' : '#855e42';
    ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 9);
    if (tile.type === 'box') {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x + 14, y + 2, 4, TILE_SIZE - 9);
      ctx.fillRect(x + 2, y + 11, TILE_SIZE - 4, 4);
    } else if (tile.item) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(x + 7, y + 5, 18, 16);
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tile.item.icon, x + 16, y + 13);
      ctx.textBaseline = 'alphabetic';
    }
    return;
  }

  // Interactive Stations
  const st = tile.station;
  if (!st) return;

  const isHighlighted = highlightStationId && highlightStationId === st.id;

  // Base cabinet
  ctx.fillStyle = '#475569';
  ctx.fillRect(x + 1, y + 2, TILE_SIZE - 2, TILE_SIZE - 3);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 8);

  if (st.kind === 'fridge') {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x + 3, y + 2, TILE_SIZE - 6, TILE_SIZE - 5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x + 3, y + 14, TILE_SIZE - 6, 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 22, y + 6, 3, 5);
    ctx.fillRect(x + 22, y + 18, 3, 6);
    if (st.hasBeer) {
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🍺', x + 16, y + 10 + Math.sin(time * 5) * 2);
    }
  } else if (st.kind === 'board') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(x + 5, y + 6, 22, 16);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x + 7, y + 8, 18, 12);
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔪', x + 16, y + 17);
  } else if (st.kind === 'stove') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x + 3, y + 4, 26, 22);
    ctx.fillStyle = st.busy ? '#f97316' : '#334155';
    ctx.beginPath();
    ctx.arc(x + 11, y + 12, 4, 0, Math.PI * 2);
    ctx.arc(x + 21, y + 12, 4, 0, Math.PI * 2);
    ctx.fill();
    if (st.item) {
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.item.icon, x + 16, y + 14);
    }
  } else if (st.kind === 'serve') {
    // Festive Red & Gold Serving Table
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(x + 2, y + 3, TILE_SIZE - 4, TILE_SIZE - 6);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x + 2, y + 3, TILE_SIZE - 4, 3);
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🍽️', x + 16, y + 20);
  } else if (st.kind === 'shelf') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x + 3, y + 4, 26, 22);
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🍊', x + 16, y + 19);
  } else if (st.kind === 'flowers') {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(x + 4, y + 5, 24, 20);
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌸', x + 16, y + 19);
  } else if (st.kind === 'puzzle') {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(x + 4, y + 5, 24, 20);
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🧩', x + 16, y + 19);
  } else if (st.kind === 'trash') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 5, y + 5, 22, 22);
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🗑️', x + 16, y + 20);
  }

  // Highlight ring (e.g. Detective mode or nearest interactable)
  if (isHighlighted) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
  }

  // Station progress bar (cutting / cooking / ready!)
  if (st.progress > 0 || st.ready) {
    const bw = 26;
    const bx = x + 3;
    const by = y - 5;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx, by, bw, 5);
    if (st.ready) {
      ctx.fillStyle = st.burnTimer > 0.7 ? '#ef4444' : '#22c55e';
      ctx.fillRect(bx + 1, by + 1, bw - 2, 3);
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = st.burnTimer > 0.7 ? '#fca5a5' : '#86efac';
      ctx.textAlign = 'center';
      ctx.fillText(st.burnTimer > 0.7 ? 'ГОРИТ!' : 'ГОТОВО', x + 16, by - 2);
    } else {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(bx + 1, by + 1, Math.floor((bw - 2) * Math.min(1, st.progress)), 3);
    }
  }
}
