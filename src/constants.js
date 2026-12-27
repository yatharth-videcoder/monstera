(function () {
  const TB = (window.TB = window.TB || {});

  // Dynamic viewport logical size (updated live on resize — zero black bars!).
  // Vertical world space stays anchored to BASE_H = 270 so jumps & gaps feel identical everywhere.
  TB.BASE_H = 270;
  TB.W = 480;
  TB.H = 270;
  TB.TILE = 16;
  TB.ROWS = 18;
  TB.METERS_PER_PX = 1 / 16;

  // Difficulty definitions (balanced, distinct feel & score multipliers)
  TB.DIFFICULTIES = {
    easy: {
      id: 'easy',
      label: 'Easy',
      subtitle: 'Scout',
      short: 'E',
      hp: 5,
      novas: 2,
      scoreMult: 0.85,
      enemyFireMult: 1.32,   // larger interval = slower shooting
      bulletSpeedMult: 0.82,
      enemyHpBonus: 0,
      bossHpMult: 0.78,
      eliteChance: 0.0,
      healOnMilestone: true,
      color: '#7ae8c4',
    },
    medium: {
      id: 'medium',
      label: 'Medium',
      subtitle: 'Hunter',
      short: 'M',
      hp: 3,
      novas: 1,
      scoreMult: 1.0,
      enemyFireMult: 1.0,
      bulletSpeedMult: 1.0,
      enemyHpBonus: 0,
      bossHpMult: 1.0,
      eliteChance: 0.25,
      healOnMilestone: true,
      color: '#7cd9f5',
    },
    hard: {
      id: 'hard',
      label: 'Hard',
      subtitle: 'Monarch',
      short: 'H',
      hp: 2,
      novas: 1,
      scoreMult: 1.5,
      enemyFireMult: 0.78,   // tighter interval = aggressive
      bulletSpeedMult: 1.2,
      enemyHpBonus: 1,
      bossHpMult: 1.35,
      eliteChance: 0.55,
      healOnMilestone: false,
      color: '#e8767e',
    },
  };

  // Hunter Ascension Rank ladder (promotions trigger chimes + aura pulses!)
  TB.RANKS = [
    { id: 'E', name: 'Rank E', minScore: 0 },
    { id: 'D', name: 'Rank D', minScore: 4000 },
    { id: 'C', name: 'Rank C', minScore: 12000 },
    { id: 'B', name: 'Rank B', minScore: 26000 },
    { id: 'A', name: 'Rank A', minScore: 48000 },
    { id: 'S', name: 'Rank S', minScore: 80000 },
    { id: 'S+', name: 'Sovereign', minScore: 130000 },
  ];

  // Snappy action-platformer physics
  TB.PHYSICS = {
    GRAVITY: 760,
    FALL_GRAVITY: 950,
    MAX_FALL: 365,
    RUN_SPEED: 146,
    STAR_SPEED_MULT: 1.25,
    GROUND_ACCEL: 1680,
    GROUND_DECEL: 1850,
    AIR_ACCEL: 1240,
    AIR_DECEL: 460,
    JUMP_VEL: -278,
    DOUBLE_JUMP_VEL: -246,
    JUMP_CUT: 0.48,
    STOMP_BOUNCE: -228,
    STOMP_HIGH_BOUNCE: -302,
    SPRING_VEL: -382,
    PIT_RESCUE_VEL: -346,
    DASH_SPEED: 380,
    DASH_TIME: 0.16,
    DASH_COOLDOWN: 0.36,   // rapid Lethal Shadow Step chaining!
    SLAM_SPEED: 460,
    BLADE_STORM_CD: 2.0,
    LEGION_CD: 3.8,
    OVERCHARGE_KILLS: 10,  // every 10 kills grants +1 free Stormsurge!
    UPDRAFT_ACCEL: -990,
    UPDRAFT_MAX_RISE: -158,
    COYOTE_TIME: 0.12,
    JUMP_BUFFER: 0.135,
    DROP_THROUGH_TIME: 0.22,
  };

  TB.REACH = {
    MAX_GAP_TILES: 4,
    MAX_STEP_UP_TILES: 2,
    MIN_GROUND_ROW: 7,
    MAX_GROUND_ROW: 14,
    BASE_GROUND_ROW: 13,
  };

  TB.TILE_ID = {
    EMPTY: 0,
    GROUND: 1,
    GROUND_DEEP: 2,
    BRICK: 3,       // Dungeon masonry
    QBLOCK: 4,      // Sealed Mana Reliquary
    QBLOCK_USED: 5, // Spent Reliquary
    SOLID_STONE: 6, // Carved basalt monolith
    PIPE_TL: 7,     // Rune Obelisk Pillar top-left
    PIPE_TR: 8,     // Rune Obelisk Pillar top-right
    PIPE_BL: 9,     // Rune Obelisk Pillar shaft-left
    PIPE_BR: 10,    // Rune Obelisk Pillar shaft-right
    BRIDGE: 11,     // Iron/obsidian runic catwalk
    CRUMBLE: 12,    // Fractured slate bridge
    SPRING: 13,     // Gravity Rune Pad
    CRATE: 14,      // Supply Coffer
    BUNKER: 15,     // Reinforced Gate Wall
    BARREL: 16,     // Volatile Mana Crystal
  };

  TB.WEAPONS = {
    RIFLE: {
      id: 'RIFLE',
      short: 'F',
      name: 'Fang Slash',
      fireRate: 0.095,
      speed: 390,
      damage: 2,
      color: '#7cd9f5',
      core: '#f4fcff',
      glow: 'rgba(116, 198, 255, 0.42)',
      ammo: Infinity,
      pierce: false,
      radius: 3.0,
    },
    SPREAD: {
      id: 'SPREAD',
      short: 'B',
      name: 'Blade Fan',
      fireRate: 0.14,
      speed: 350,
      damage: 2,
      color: '#b78eff',
      core: '#faf5ff',
      glow: 'rgba(167, 118, 255, 0.42)',
      ammo: 64,
      pierce: false,
      radius: 3.2,
    },
    LASER: {
      id: 'LASER',
      short: 'L',
      name: 'Abyss Lance',
      fireRate: 0.125,
      speed: 510,
      damage: 3,
      color: '#5ce8ff',
      core: '#ffffff',
      glow: 'rgba(92, 232, 255, 0.48)',
      ammo: 58,
      pierce: true,
      radius: 3.4,
    },
    RAPID: {
      id: 'RAPID',
      short: 'T',
      name: 'Tempest Edge',
      fireRate: 0.052,
      speed: 420,
      damage: 2,
      color: '#88c4ff',
      core: '#ffffff',
      glow: 'rgba(136, 196, 255, 0.36)',
      ammo: 120,
      pierce: false,
      radius: 2.6,
    },
    FIRE: {
      id: 'FIRE',
      short: 'S',
      name: 'Soulflare',
      fireRate: 0.16,
      speed: 275,
      damage: 3,
      color: '#a380ff',
      core: '#e8f4ff',
      glow: 'rgba(130, 110, 255, 0.44)',
      ammo: 50,
      pierce: false,
      radius: 4.0,
    },
  };

  TB.BIOME_LENGTH_M = 200;
  TB.BOSS_INTERVAL_M = 500;

  TB.BIOMES = [
    {
      id: 'meadow',
      rank: 'D',
      name: 'Dusk Outskirts',
      musicKey: 'meadow',
      skyTop: '#161b2e',
      skyMid: '#26314a',
      skyBot: '#465878',
      fog: '#354463',
      sunCore: '#dce8f8',
      sunGlow: '#7ca7de',
      rayColor: '#96c2f5',
      cloud: '#33405c',
      cloudShadow: '#1e273d',
      hillFar: '#212b42',
      hillMid: '#1a2236',
      hillNear: '#131929',
      bush: '#26324d',
      groundTop: '#3f5b73',
      groundTopHi: '#74a8c4',
      groundTopLo: '#243547',
      dirt: '#2a2e3d',
      dirtDark: '#191c26',
      dirtLight: '#3c4257',
      brick: '#3b4259',
      brickHi: '#586485',
      brickLo: '#1f2433',
      pipeLight: '#6f8ea8',
      pipeMid: '#37465c',
      pipeDark: '#1c2433',
      bridge: '#525c73',
      bridgeDark: '#272c3a',
      stone: '#485169',
      stoneHi: '#6d7b9c',
      stoneLo: '#252b3b',
      outline: '#0d101a',
      pitType: 'mist',
      pitColor: '#233c59',
      pitHi: '#69b8e0',
      accent: '#7cd9f5',
      ambient: 'sparks',
    },
    {
      id: 'jungle',
      rank: 'C',
      name: 'Whispering Crypt',
      musicKey: 'jungle',
      skyTop: '#121f24',
      skyMid: '#1d363b',
      skyBot: '#35595e',
      fog: '#29474c',
      sunCore: '#cfeef0',
      sunGlow: '#61b5b8',
      rayColor: '#8cd9d6',
      cloud: '#28454a',
      cloudShadow: '#182b2e',
      hillFar: '#1c3338',
      hillMid: '#15272b',
      hillNear: '#101d21',
      bush: '#223e42',
      groundTop: '#3b6b6b',
      groundTopHi: '#74b8b0',
      groundTopLo: '#203f40',
      dirt: '#252e33',
      dirtDark: '#161c20',
      dirtLight: '#36444a',
      brick: '#36464a',
      brickHi: '#526a70',
      brickLo: '#1c2629',
      pipeLight: '#6ea8a6',
      pipeMid: '#355252',
      pipeDark: '#1b2b2b',
      bridge: '#475c5e',
      bridgeDark: '#212d2e',
      stone: '#405357',
      stoneHi: '#627f85',
      stoneLo: '#222e30',
      outline: '#0b1214',
      pitType: 'swamp',
      pitColor: '#1f4a4f',
      pitHi: '#6ec4bd',
      accent: '#7be0d0',
      ambient: 'wisps',
    },
    {
      id: 'sunset',
      rank: 'B',
      name: 'Ashen Spire',
      musicKey: 'sunset',
      skyTop: '#1b1429',
      skyMid: '#36234d',
      skyBot: '#693c6e',
      fog: '#502e59',
      sunCore: '#efe0ff',
      sunGlow: '#a66ce0',
      rayColor: '#c296f5',
      cloud: '#462c59',
      cloudShadow: '#281836',
      hillFar: '#2e1d40',
      hillMid: '#231533',
      hillNear: '#190f26',
      bush: '#38224f',
      groundTop: '#614678',
      groundTopHi: '#a985c9',
      groundTopLo: '#372447',
      dirt: '#2d2336',
      dirtDark: '#1a1421',
      dirtLight: '#433552',
      brick: '#453554',
      brickHi: '#6a5280',
      brickLo: '#241b2e',
      pipeLight: '#9c7eb8',
      pipeMid: '#4f3a61',
      pipeDark: '#291c33',
      bridge: '#5c4b6e',
      bridgeDark: '#2c2238',
      stone: '#4f4161',
      stoneHi: '#786391',
      stoneLo: '#292133',
      outline: '#100b17',
      pitType: 'void',
      pitColor: '#3f2659',
      pitHi: '#b58af0',
      accent: '#b78eff',
      ambient: 'storm',
    },
    {
      id: 'foundry',
      rank: 'A',
      name: 'Astral Conduit',
      musicKey: 'foundry',
      skyTop: '#0d1424',
      skyMid: '#182640',
      skyBot: '#29486b',
      fog: '#213a59',
      sunCore: '#e0f7ff',
      sunGlow: '#52bfe0',
      rayColor: '#74d6f5',
      cloud: '#213652',
      cloudShadow: '#121f33',
      hillFar: '#16263d',
      hillMid: '#111d30',
      hillNear: '#0c1524',
      bush: '#1d324f',
      groundTop: '#367594',
      groundTopHi: '#75cfe8',
      groundTopLo: '#1e4459',
      dirt: '#202938',
      dirtDark: '#121824',
      dirtLight: '#314057',
      brick: '#314159',
      brickHi: '#4e678c',
      brickLo: '#182130',
      pipeLight: '#69c6e0',
      pipeMid: '#2f5870',
      pipeDark: '#162e3d',
      bridge: '#455f78',
      bridgeDark: '#1e2c3b',
      stone: '#3a4d66',
      stoneHi: '#5e7da6',
      stoneLo: '#1d2736',
      outline: '#090d17',
      pitType: 'plasma',
      pitColor: '#1d5673',
      pitHi: '#7adff5',
      accent: '#5ce8ff',
      ambient: 'motes',
    },
    {
      id: 'volcano',
      rank: 'S',
      name: 'Abyssal Throne',
      musicKey: 'volcano',
      skyTop: '#170f1a',
      skyMid: '#381b2a',
      skyBot: '#73313c',
      fog: '#542430',
      sunCore: '#ffe2cc',
      sunGlow: '#d96666',
      rayColor: '#e88b7d',
      cloud: '#42202d',
      cloudShadow: '#241019',
      hillFar: '#2e1622',
      hillMid: '#22101a',
      hillNear: '#170a12',
      bush: '#3d1d29',
      groundTop: '#753f4b',
      groundTopHi: '#c97982',
      groundTopLo: '#422029',
      dirt: '#291c22',
      dirtDark: '#170f13',
      dirtLight: '#402c35',
      brick: '#422a33',
      brickHi: '#6b4452',
      brickLo: '#24161b',
      pipeLight: '#9e6b78',
      pipeMid: '#4f323a',
      pipeDark: '#26171c',
      bridge: '#5c3c44',
      bridgeDark: '#2b1a1f',
      stone: '#4d3740',
      stoneHi: '#7a5865',
      stoneLo: '#261a20',
      outline: '#0f080c',
      pitType: 'lava',
      pitColor: '#7a2c38',
      pitHi: '#f09475',
      accent: '#f08675',
      ambient: 'embers',
    },
  ];

  // Story Arc: Kaelen draws the entire Monstera Dungeon horde away so Lyra & Renn can reach the Villain!
  TB.STORY = {
    start:     { speaker: 'Lyra',   role: 'ally',   line: "We're inside the outer aqueduct. Keep every eye on you, Kaelen!" },
    firstKill: { speaker: 'Echo',   role: 'system', line: 'Horde aggro rising. Press [Q] for Shadow Step to lure past danger.' },
    m50:       { speaker: 'Renn',   role: 'ally',   line: 'Half the patrol just broke off to chase you — it is working!' },
    m100:      { speaker: 'Echo',   role: 'system', line: 'Outer Waygate synced. Squad slipped past Gate Guard post 01.' },
    crypt:     { speaker: 'Kaelen', role: 'hunter', line: 'Come on, you monsters... follow me into the crypt. Let them pass.' },
    m300:      { speaker: 'Lyra',   role: 'ally',   line: 'We reached the inner spiral stairs. Almost at the villain’s seal.' },
    spire:     { speaker: 'Echo',   role: 'system', line: 'Storm warning. High-rank lightning conduits active ahead.' },
    preBoss:   { speaker: 'Renn',   role: 'ally',   line: 'Wait — the Warden spotted you! Keep it busy, we’re almost there!' },
    bossStart: { speaker: 'Warden', role: 'boss',   line: 'So you are the bait? Your friends die right after you.' },
    bossClear: { speaker: 'Lyra',   role: 'ally',   line: 'The outer seal just shattered! Keep drawing them deeper!' },
    conduit:   { speaker: 'Kaelen', role: 'hunter', line: 'Still chasing? Good. Bring the whole dungeon after me.' },
    throne:    { speaker: 'Renn',   role: 'ally',   line: 'We reached the Sovereign’s throne room! Hold the line, Kaelen!' },
    m1000:     { speaker: 'Lyra',   role: 'ally',   line: 'Seal broken! The dungeon is collapsing — survive!' },
    lowHp:     { speaker: 'Kaelen', role: 'hunter', line: 'Not yet... not until they make it out.' },
    firstRing: { speaker: 'Echo',   role: 'system', line: 'Rift surge linked. Keep leading the pack forward.' },
    firstNova: { speaker: 'Kaelen', role: 'hunter', line: 'Stormsurge — scatter into ash!' },
    firstLegion: { speaker: 'Kaelen', role: 'hunter', line: 'Arise... tear right through their ranks!' },
    firstBlades: { speaker: 'Echo',   role: 'system', line: 'Blade Tempest deployed - auto-tracking active.' },
    rankUp:    { speaker: 'Echo',   role: 'system', line: 'Vessel limit raised. Hunter Rank ascended.' },
  };

  TB.SCORE = {
    COIN: 100,
    STAR_COIN: 500,
    BRICK: 50,
    CRATE: 150,
    BARREL: 200,
    GOOMBOT: 150,
    KOOPA: 250,
    SOLDIER: 300,
    TURRET: 350,
    DRONE: 300,
    BRUTE: 500,
    HOPPER: 250,
    PIRANHA: 350,
    SHELL_KILL: 400,
    STOMP_BASE: 200,
    LURE_BONUS: 120,
    POWERUP: 500,
    RING_GATE: 300,
    MILESTONE_100M: 1000,
    BOSS_KILL: 5000,
    METER: 10,
  };

  const hexCache = Object.create(null);
  function parseHex(hex) {
    let v = hexCache[hex];
    if (v) return v;
    const h = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
    const n = parseInt(h, 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    hexCache[hex] = v;
    return v;
  }

  TB.lerpHex = function (a, b, t) {
    if (t <= 0) return a;
    if (t >= 1) return b;
    const ca = parseHex(a);
    const cb = parseHex(b);
    const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
    const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
    const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
  };

  TB.hexRgba = function (hex, alpha) {
    const c = parseHex(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
  };

  const BLEND_KEYS = [
    'skyTop', 'skyMid', 'skyBot', 'fog', 'sunCore', 'sunGlow', 'rayColor',
    'cloud', 'cloudShadow', 'hillFar', 'hillMid', 'hillNear', 'bush',
    'groundTop', 'groundTopHi', 'groundTopLo', 'dirt', 'dirtDark', 'dirtLight',
    'brick', 'brickHi', 'brickLo', 'pipeLight', 'pipeMid', 'pipeDark',
    'bridge', 'bridgeDark', 'stone', 'stoneHi', 'stoneLo', 'outline',
    'pitColor', 'pitHi', 'accent',
  ];

  TB.blendBiomes = function (a, b, t) {
    if (!b || t <= 0.001) return a;
    if (t >= 0.999) return b;
    const out = {
      id: t < 0.5 ? a.id : b.id,
      rank: t < 0.5 ? a.rank : b.rank,
      name: t < 0.5 ? a.name : b.name,
      pitType: t < 0.5 ? a.pitType : b.pitType,
      ambient: t < 0.5 ? a.ambient : b.ambient,
    };
    for (let i = 0; i < BLEND_KEYS.length; i++) {
      const k = BLEND_KEYS[i];
      out[k] = TB.lerpHex(a[k], b[k], t);
    }
    return out;
  };

  TB.hash = function (n) {
    let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  };

  // Persistent Records & Per-Difficulty High Scores
  const LB_KEY = 'monstera_leaderboard_v1';
  const STATS_KEY = 'monstera_stats_v1';
  const PREF_DIFF_KEY = 'monstera_difficulty';

  TB.getSavedDifficulty = function () {
    try {
      const v = localStorage.getItem(PREF_DIFF_KEY);
      if (v && TB.DIFFICULTIES[v]) return v;
    } catch {}
    return 'medium';
  };

  TB.saveDifficulty = function (id) {
    if (!TB.DIFFICULTIES[id]) return;
    try { localStorage.setItem(PREF_DIFF_KEY, id); } catch {}
  };

  TB.loadLeaderboard = function () {
    try {
      const raw = localStorage.getItem(LB_KEY) || localStorage.getItem('riftbound_leaderboard_v1');
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.slice(0, 10) : [];
    } catch {
      return [];
    }
  };

  TB.loadStats = function () {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s === 'object') return s;
      }
    } catch {}
    return { totalRuns: 0, totalSlain: 0, totalWardens: 0, bestMeters: 0, bestScore: 0, bestCombo: 1, byDiff: { easy: 0, medium: 0, hard: 0 } };
  };

  TB.saveRunToLeaderboard = function (entry) {
    const diff = entry.difficulty || 'medium';
    const list = TB.loadLeaderboard();
    const record = {
      score: Math.floor(entry.score),
      meters: Math.floor(entry.meters),
      difficulty: diff,
      slain: entry.slain || 0,
      maxCombo: entry.maxCombo || 1,
      tier: entry.tier || 1,
      biome: entry.biome || 'Dusk Outskirts',
      rank: entry.rank || 'E',
      ts: Date.now(),
    };
    list.push(record);
    list.sort((a, b) => b.score - a.score || b.meters - a.meters);
    const trimmed = list.slice(0, 10);

    const stats = TB.loadStats();
    stats.totalRuns = (stats.totalRuns || 0) + 1;
    stats.totalSlain = (stats.totalSlain || 0) + record.slain;
    stats.totalWardens = (stats.totalWardens || 0) + (entry.bosses || 0);
    stats.bestMeters = Math.max(stats.bestMeters || 0, record.meters);
    stats.bestCombo = Math.max(stats.bestCombo || 1, record.maxCombo);
    const isAllTimeBest = record.score > (stats.bestScore || 0);
    stats.bestScore = Math.max(stats.bestScore || 0, record.score);
    stats.byDiff = stats.byDiff || { easy: 0, medium: 0, hard: 0 };
    const isDiffBest = record.score > (stats.byDiff[diff] || 0);
    stats.byDiff[diff] = Math.max(stats.byDiff[diff] || 0, record.score);

    try {
      localStorage.setItem(LB_KEY, JSON.stringify(trimmed));
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch {}
    return {
      list: trimmed.slice(0, 5),
      stats,
      isTop: isAllTimeBest || isDiffBest,
      isAllTimeBest,
      entryTs: record.ts,
    };
  };

  TB.getRankForScore = function (score) {
    let cur = TB.RANKS[0];
    for (let i = 0; i < TB.RANKS.length; i++) {
      if (score >= TB.RANKS[i].minScore) cur = TB.RANKS[i];
    }
    return cur;
  };

  TB.formatScore = function (n) {
    return Math.max(0, Math.floor(n)).toLocaleString('en-US');
  };

  TB.clamp = function (v, a, b) {
    return v < a ? a : v > b ? b : v;
  };

  TB.aabb = function (a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  };
})();
