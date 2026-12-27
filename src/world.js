(function () {
  const TB = (window.TB = window.TB || {});
  const T = TB.TILE;
  const TID = TB.TILE_ID;
  const R = TB.REACH;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }
  function randInt(min, max) {
    return Math.floor(rand(min, max + 1));
  }
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  class World {
    constructor(game) {
      this.game = game;
      this.reset();
    }

    reset() {
      this.cols = new Map();
      this.tileMeta = new Map();
      this.movingPlatforms = [];
      this.milestoneFlags = [];
      this.ringGates = [];
      this.updrafts = [];
      this.lightningSpires = [];
      this.nextCol = 0;
      this.groundRow = R.BASE_GROUND_ROW;
      this.nextMilestoneM = 100;
      this.nextBossM = TB.BOSS_INTERVAL_M;
      this.bossArenaColStart = -1;
      this.bossArenaSpawned = false;
      this.chunkCount = 0;
      this.lastChunk = '';

      this._buildStartArea();
      this.ensureGenerated(TB.W * 2);
    }

    getBiomeAtCol(col) {
      const meters = Math.max(0, col);
      const idx = Math.floor(meters / TB.BIOME_LENGTH_M) % TB.BIOMES.length;
      return TB.BIOMES[idx];
    }

    // Smooth cinematic cross-fade over 22 tiles at each biome boundary!
    getBlendedBiomeAtCol(col) {
      const meters = Math.max(0, col);
      const len = TB.BIOME_LENGTH_M;
      const idx = Math.floor(meters / len) % TB.BIOMES.length;
      const local = meters % len;
      const fadeSpan = 22;
      if (local > len - fadeSpan) {
        const t = (local - (len - fadeSpan)) / fadeSpan;
        const smooth = t * t * (3 - 2 * t);
        const nextBiome = TB.BIOMES[(idx + 1) % TB.BIOMES.length];
        return TB.blendBiomes(TB.BIOMES[idx], nextBiome, smooth);
      }
      return TB.BIOMES[idx];
    }

    getTierAtCol(col) {
      const meters = Math.max(0, col);
      const fullLoop = TB.BIOME_LENGTH_M * TB.BIOMES.length;
      return 1 + Math.floor(meters / fullLoop);
    }

    key(c, r) {
      return c + ',' + r;
    }

    getTile(c, r) {
      if (r < 0 || r >= TB.ROWS) return TID.EMPTY;
      const col = this.cols.get(c);
      if (!col) return TID.EMPTY;
      return col[r] || TID.EMPTY;
    }

    setTile(c, r, id, meta) {
      if (r < 0 || r >= TB.ROWS) return;
      let col = this.cols.get(c);
      if (!col) {
        col = new Uint8Array(TB.ROWS);
        this.cols.set(c, col);
      }
      col[r] = id;
      if (meta) {
        this.tileMeta.set(this.key(c, r), meta);
      } else {
        this.tileMeta.delete(this.key(c, r));
      }
    }

    getMeta(c, r) {
      return this.tileMeta.get(this.key(c, r)) || null;
    }

    isSolid(id) {
      return (
        id === TID.GROUND ||
        id === TID.GROUND_DEEP ||
        id === TID.BRICK ||
        id === TID.QBLOCK ||
        id === TID.QBLOCK_USED ||
        id === TID.SOLID_STONE ||
        id === TID.PIPE_TL ||
        id === TID.PIPE_TR ||
        id === TID.PIPE_BL ||
        id === TID.PIPE_BR ||
        id === TID.CRATE ||
        id === TID.BUNKER ||
        id === TID.BARREL
      );
    }

    isTerrainConnect(id) {
      return id === TID.GROUND || id === TID.GROUND_DEEP;
    }

    isOneWay(id) {
      return id === TID.BRIDGE || id === TID.CRUMBLE;
    }

    // Tile-stepping raycaster for strict unobstructed Line-of-Sight!
    raycastLOS(x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist < 2) return { clear: true, x: x2, y: y2 };
      const steps = Math.ceil(dist / 4);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const px = x1 + dx * t;
        const py = y1 + dy * t;
        const c = Math.floor(px / T);
        const r = Math.floor(py / T);
        if (this.isSolid(this.getTile(c, r))) {
          return { clear: false, x: px, y: py };
        }
      }
      return { clear: true, x: x2, y: y2 };
    }

    // Nearest floor Y directly underneath an entity for crisp grounded contact shadows
    findShadowY(cx, fromY, maxDist) {
      const c = Math.floor(cx / T);
      const startR = Math.max(0, Math.floor(fromY / T));
      const endR = Math.min(TB.ROWS - 1, Math.floor((fromY + maxDist) / T));
      for (let r = startR; r <= endR; r++) {
        const id = this.getTile(c, r);
        if (this.isSolid(id) || this.isOneWay(id)) {
          return r * T;
        }
      }
      for (const mp of this.movingPlatforms) {
        if (cx >= mp.x && cx <= mp.x + mp.w && mp.y >= fromY - 2 && mp.y <= fromY + maxDist) {
          return mp.y;
        }
      }
      return null;
    }

    _fillGroundColumn(c, topRow) {
      this.setTile(c, topRow, TID.GROUND);
      for (let r = topRow + 1; r < TB.ROWS; r++) {
        this.setTile(c, r, TID.GROUND_DEEP);
      }
    }

    _addCoin(c, r, isStar) {
      this.game.pickups.push({
        kind: isStar ? 'star_coin' : 'coin',
        x: c * T + (isStar ? 1 : 3),
        y: r * T + 2,
        w: isStar ? 14 : 10,
        h: isStar ? 13 : 11,
        vx: 0,
        vy: 0,
        gravity: false,
        seed: Math.random() * 10,
      });
    }

    _addCoinArc(startC, endC, baseR, heightTiles) {
      const span = Math.max(1, endC - startC);
      for (let c = startC; c <= endC; c++) {
        const t = (c - startC) / span;
        const arc = Math.sin(t * Math.PI) * heightTiles;
        this._addCoin(c, baseR - arc, false);
      }
    }

    _addRingGate(c, r) {
      this.ringGates.push({
        x: c * T + 8,
        y: r * T,
        passed: false,
        seed: Math.random() * 10,
      });
    }

    _addUpdraft(startC, widthTiles, topRow, botRow) {
      this.updrafts.push({
        x: startC * T,
        y: topRow * T,
        w: widthTiles * T,
        h: (botRow - topRow) * T,
      });
    }

    _placeQBlock(c, r, forcedReward) {
      const reward = forcedReward || this._rollBlockReward();
      this.setTile(c, r, TID.QBLOCK, { bounce: 0, reward });
    }

    _rollBlockReward() {
      const roll = Math.random();
      if (roll < 0.40) return 'coin_burst';
      if (roll < 0.54) return 'SPREAD';
      if (roll < 0.65) return 'RAPID';
      if (roll < 0.76) return 'LASER';
      if (roll < 0.85) return 'FIRE';
      if (roll < 0.91) return 'SHIELD';
      if (roll < 0.95) return 'STAR';
      if (roll < 0.98) return 'NOVA';
      return 'ONEUP';
    }

    _placePipe(c, groundR, heightTiles, hasPiranha, hasTurret) {
      const topR = groundR - heightTiles;
      this.setTile(c, topR, TID.PIPE_TL);
      this.setTile(c + 1, topR, TID.PIPE_TR);
      for (let r = topR + 1; r < groundR; r++) {
        this.setTile(c, r, TID.PIPE_BL);
        this.setTile(c + 1, r, TID.PIPE_BR);
      }
      if (hasPiranha) {
        this.game.spawnEnemy('piranha', c * T + 8, (topR - 0.8) * T, {
          baseY: (topR + 0.1) * T,
          pipeTopY: topR * T,
        });
      } else if (hasTurret) {
        this.game.spawnEnemy('turret', c * T + 8, (topR - 1) * T);
      }
    }

    _maybeMilestone(c, gRow) {
      if (c >= this.nextMilestoneM) {
        this.milestoneFlags.push({
          col: c,
          x: c * T + 6,
          groundY: gRow * T,
          meters: this.nextMilestoneM,
          passed: false,
        });
        this.nextMilestoneM += 100;
      }
    }

    _difficulty() {
      return Math.min(2.2, this.nextCol / 450);
    }

    _buildStartArea() {
      const g = this.groundRow;
      for (let c = -2; c < 26; c++) {
        this._fillGroundColumn(c, g);
      }
      // Welcoming question block trio + coin arc + first boost ring + easy foe + barrel!
      this.setTile(11, g - 4, TID.BRICK);
      this._placeQBlock(12, g - 4, 'SPREAD');
      this.setTile(13, g - 4, TID.BRICK);
      this._placeQBlock(14, g - 4, 'coin_burst');
      this.setTile(15, g - 4, TID.BRICK);

      this._addCoin(7, g - 1.5, false);
      this._addCoin(8, g - 1.5, false);
      this._addCoin(9, g - 1.5, false);
      this._addRingGate(13, g - 6.6);
      this._addCoinArc(11, 15, g - 5.8, 1.4);

      this.setTile(20, g - 1, TID.BARREL);
      this.game.spawnEnemy('goombot', 17.5 * T, (g - 1) * T);
      this.game.spawnEnemy('goombot', 19.0 * T, (g - 1) * T);
      this.game.spawnEnemy('goombot', 21.5 * T, (g - 1) * T);
      this.game.spawnEnemy('soldier', 23.5 * T, (g - 1.4) * T);
      this.nextCol = 26;
    }

    ensureGenerated(targetX) {
      const targetCol = Math.ceil(targetX / T) + 18;
      while (this.nextCol < targetCol) {
        if (this.nextCol >= this.nextBossM - 16 && !this.bossArenaSpawned) {
          this._buildBossArena();
          continue;
        }
        this._buildNextChunk();
      }
    }

    _buildBossArena() {
      const start = this.nextCol;
      const g = R.BASE_GROUND_ROW;
      this.groundRow = g;
      for (let i = 0; i < 38; i++) {
        const c = start + i;
        this._fillGroundColumn(c, g);
        this._maybeMilestone(c, g);
      }
      for (let c = start + 6; c <= start + 11; c++) {
        this.setTile(c, g - 3, TID.BRIDGE);
      }
      for (let c = start + 14; c <= start + 18; c++) {
        this.setTile(c, g - 5, TID.BRIDGE);
      }
      for (let c = start + 21; c <= start + 25; c++) {
        this.setTile(c, g - 3, TID.BRIDGE);
      }
      this._placeQBlock(start + 8, g - 6, pick(['SPREAD', 'LASER', 'FIRE', 'RAPID']));
      this._placeQBlock(start + 16, g - 8, 'SHIELD');
      this.setTile(start + 4, g - 1, TID.SPRING, { comp: 0 });
      this.setTile(start + 27, g - 1, TID.SPRING, { comp: 0 });

      this.bossArenaColStart = start + 5;
      this.bossArenaSpawned = true;
      this.game.queueBossArena({
        triggerX: (start + 10) * T,
        lockCamX: (start + 4) * T,
        arenaLeft: (start + 4) * T,
        arenaRight: (start + 33) * T,
        groundY: g * T,
        meters: this.nextBossM,
        tier: this.getTierAtCol(start) + Math.floor(this.nextBossM / 1000),
      });
      this.nextBossM += TB.BOSS_INTERVAL_M;
      this.nextCol = start + 38;
    }

    onBossCleared() {
      this.bossArenaSpawned = false;
    }

    _buildNextChunk() {
      const diff = this._difficulty();
      const pool = [
        'meadow_run',
        'pipe_gauntlet',
        'bridge_cross',
        'floating_isles',
        'bunker_siege',
        'spring_canyon',
        'brick_pyramid',
        'tunnel_deck',
        'moving_lifts',
        'crumble_run',
        'thermal_glide',
        'ruined_viaduct',
        'lightning_gauntlet',
      ];
      let choice = pick(pool);
      if (choice === this.lastChunk) choice = pick(pool);
      this.lastChunk = choice;
      this.chunkCount++;

      const startC = this.nextCol;
      switch (choice) {
        case 'meadow_run': this._chunkMeadowRun(diff); break;
        case 'pipe_gauntlet': this._chunkPipeGauntlet(diff); break;
        case 'bridge_cross': this._chunkBridgeCross(diff); break;
        case 'floating_isles': this._chunkFloatingIsles(diff); break;
        case 'bunker_siege': this._chunkBunkerSiege(diff); break;
        case 'spring_canyon': this._chunkSpringCanyon(diff); break;
        case 'brick_pyramid': this._chunkBrickPyramid(diff); break;
        case 'tunnel_deck': this._chunkTunnelDeck(diff); break;
        case 'moving_lifts': this._chunkMovingLifts(diff); break;
        case 'crumble_run': this._chunkCrumbleRun(diff); break;
        case 'thermal_glide': this._chunkThermalGlide(diff); break;
        case 'ruined_viaduct': this._chunkRuinedViaduct(diff); break;
        case 'lightning_gauntlet': this._chunkLightningGauntlet(diff); break;
      }

      if (this.chunkCount % 2 === 0 || Math.random() < 0.35) {
        const capX = (startC + randInt(5, 14)) * T;
        const capY = randInt(3, 6) * T;
        this.game.spawnCapsule(capX, capY);
      }

      if (Math.random() < 0.75 + diff * 0.15) {
        const droneCount = diff > 0.45 ? 3 : 2;
        for (let i = 0; i < droneCount; i++) {
          this.game.spawnEnemy('drone', (startC + 8 + i * 3.5) * T, randInt(4, 7) * T);
        }
      }
    }

    _stepGround(newG) {
      const clamped = TB.clamp(newG, R.MIN_GROUND_ROW + 2, R.MAX_GROUND_ROW);
      if (this.groundRow - clamped > R.MAX_STEP_UP_TILES) {
        return this.groundRow - R.MAX_STEP_UP_TILES;
      }
      return clamped;
    }

    _chunkMeadowRun(diff) {
      const len = randInt(14, 18);
      const g = this._stepGround(this.groundRow + randInt(-1, 1));
      this.groundRow = g;
      const start = this.nextCol;
      for (let i = 0; i < len; i++) {
        const c = start + i;
        this._fillGroundColumn(c, g);
        this._maybeMilestone(c, g);
      }
      const bx = start + randInt(3, 6);
      const by = g - 4;
      for (let i = 0; i < 4; i++) {
        if (i === 1 || i === 3) this._placeQBlock(bx + i, by);
        else this.setTile(bx + i, by, TID.BRICK);
      }
      this._addCoinArc(bx, bx + 4, by - 1.5, 1.5);
      this.setTile(start + 10, g - 1, TID.BARREL);

      // Juicy horde pack ready to obliterate!
      this.game.spawnEnemy('goombot', (start + 6) * T, (g - 1) * T);
      this.game.spawnEnemy(Math.random() < 0.5 ? 'goombot' : 'koopa', (start + 8) * T, (g - 1) * T);
      this.game.spawnEnemy('goombot', (start + 9.4) * T, (g - 1) * T);
      this.game.spawnEnemy(Math.random() < 0.6 ? 'soldier' : 'hopper', (start + 12) * T, (g - 1.4) * T);
      this.game.spawnEnemy('goombot', (start + 13.8) * T, (g - 1) * T);
      if (Math.random() < 0.6 + diff * 0.2) {
        this.game.spawnEnemy('koopa', (start + 15) * T, (g - 1.4) * T);
      }
      this.nextCol = start + len;
    }

    _chunkPipeGauntlet(diff) {
      const len = 20;
      const g = this._stepGround(this.groundRow + (Math.random() < 0.4 ? 1 : 0));
      this.groundRow = g;
      const start = this.nextCol;
      for (let i = 0; i < len; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      this._placePipe(start + 3, g, 2, Math.random() < 0.5, false);
      this._placePipe(start + 9, g, 3, false, Math.random() < 0.72);
      this._placePipe(start + 15, g, 2, Math.random() < 0.6 + diff * 0.15, false);

      this._addCoinArc(start + 3, start + 10, g - 5, 2.0);
      this._addRingGate(start + 6.5, g - 4.8);
      this.game.spawnEnemy('soldier', (start + 6) * T, (g - 1.5) * T);
      this.game.spawnEnemy(diff > 0.5 ? 'brute' : 'koopa', (start + 12) * T, (g - 1.5) * T);
      this._placeQBlock(start + 12, g - 5);
      this.nextCol = start + len;
    }

    _chunkBridgeCross(diff) {
      const start = this.nextCol;
      const g = this._stepGround(this.groundRow);
      this.groundRow = g;
      for (let i = 0; i < 4; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      const bridgeLen = randInt(8, 11);
      for (let i = 4; i < 4 + bridgeLen; i++) {
        this.setTile(start + i, g, TID.BRIDGE);
        this._maybeMilestone(start + i, g);
      }
      for (let i = 6; i < 2 + bridgeLen; i++) {
        this.setTile(start + i, g - 3, TID.BRIDGE);
        this._addCoin(start + i, g - 4.3, false);
      }
      this._addCoin(start + 4 + Math.floor(bridgeLen / 2), g - 5.2, true);
      for (let i = 4 + bridgeLen; i < 9 + bridgeLen; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      this.game.spawnEnemy('koopa', (start + 6) * T, (g - 1.4) * T);
      this.game.spawnEnemy('soldier', (start + 4 + bridgeLen + 1) * T, (g - 1.4) * T);
      if (diff > 0.25) {
        this.game.spawnEnemy('turret', (start + 5 + bridgeLen) * T, (g - 1) * T);
      }
      this.nextCol = start + 9 + bridgeLen;
    }

    _chunkFloatingIsles(diff) {
      const start = this.nextCol;
      const g = this._stepGround(this.groundRow);
      this.groundRow = g;
      for (let i = 0; i < 4; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      let curC = start + 4;
      let curR = g;
      for (let k = 0; k < 3; k++) {
        const gap = randInt(2, 3);
        curC += gap;
        curR = TB.clamp(curR + randInt(-1, 1), 8, 13);
        const w = randInt(3, 4);
        for (let i = 0; i < w; i++) {
          const c = curC + i;
          this.setTile(c, curR, k % 2 === 0 ? TID.BRICK : TID.SOLID_STONE);
          if (i === 1) this._addCoin(c, curR - 1.5, k === 1);
          this._maybeMilestone(c, curR);
        }
        if (k === 1) {
          this._placeQBlock(curC + 1, curR - 4);
          this._addRingGate(curC + w + 0.5, curR - 2.3);
        }
        if (k === 0 || diff > 0.3) {
          this.game.spawnEnemy('hopper', (curC + 1) * T, (curR - 1.2) * T);
        }
        curC += w;
      }
      curC += 2;
      for (let i = 0; i < 5; i++) {
        this._fillGroundColumn(curC + i, curR);
        this._maybeMilestone(curC + i, curR);
      }
      this.groundRow = curR;
      this.nextCol = curC + 5;
    }

    _chunkBunkerSiege(diff) {
      const start = this.nextCol;
      const g = this._stepGround(this.groundRow);
      this.groundRow = g;
      const len = 20;
      for (let i = 0; i < len; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      this.setTile(start + 3, g - 1, TID.CRATE);
      this.setTile(start + 4, g - 1, TID.CRATE);
      this.setTile(start + 4, g - 2, TID.CRATE);
      // Explosive barrel strategically flanking the brute & bunker!
      this.setTile(start + 8, g - 1, TID.BARREL);
      for (let c = start + 10; c <= start + 15; c++) {
        this.setTile(c, g - 1, TID.BUNKER);
        this.setTile(c, g - 2, TID.BUNKER);
      }
      this.setTile(start + 12, g - 3, TID.BUNKER);
      this.setTile(start + 13, g - 3, TID.BUNKER);
      this._placeQBlock(start + 11, g - 6);
      this._placeQBlock(start + 14, g - 6, pick(['SPREAD', 'LASER', 'FIRE']));

      this.game.spawnEnemy('brute', (start + 7) * T, (g - 1.6) * T);
      this.game.spawnEnemy('turret', (start + 12) * T, (g - 4) * T);
      this.game.spawnEnemy('soldier', (start + 14) * T, (g - 4.4) * T);
      if (diff > 0.35) {
        this.game.spawnEnemy('turret', (start + 17) * T, (g - 1) * T);
      }
      this._addCoinArc(start + 9, start + 16, g - 5, 1.5);
      this.nextCol = start + len;
    }

    _chunkSpringCanyon() {
      const start = this.nextCol;
      const g = this._stepGround(Math.max(12, this.groundRow));
      this.groundRow = g;
      for (let i = 0; i < 6; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      this.setTile(start + 4, g - 1, TID.SPRING, { comp: 0 });
      for (let i = 6; i < 10; i++) {
        this._maybeMilestone(start + i, g);
      }
      for (let i = 5; i <= 11; i++) {
        this.setTile(start + i, g - 5, TID.BRIDGE);
      }
      this._addRingGate(start + 6, g - 7.5);
      this._addCoinArc(start + 5, start + 11, g - 6.5, 2.2);
      this._addCoin(start + 8, g - 8.5, true);
      this._placeQBlock(start + 8, g - 10, 'STAR');

      for (let i = 10; i < 17; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      this.setTile(start + 14, g - 1, TID.BARREL);
      this.game.spawnEnemy('goombot', (start + 13) * T, (g - 1) * T);
      this.game.spawnEnemy('soldier', (start + 15) * T, (g - 1.4) * T);
      this.nextCol = start + 17;
    }

    _chunkThermalGlide() {
      const start = this.nextCol;
      const g = this._stepGround(Math.max(12, this.groundRow));
      this.groundRow = g;
      for (let i = 0; i < 4; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      // Serene canyon with lifting wind thermals & golden boost rings!
      this._addUpdraft(start + 5, 4, 4, 16);
      this._addUpdraft(start + 11, 3, 3, 16);
      this._addRingGate(start + 7, g - 5.5);
      this._addRingGate(start + 12.5, g - 6.5);
      this._addCoinArc(start + 5, start + 14, g - 6.2, 1.8);
      this._addCoin(start + 9.5, g - 7.2, true);
      // Safety low stepping bridge so players can never feel stuck
      this.setTile(start + 8, g - 1, TID.BRIDGE);
      this.setTile(start + 9, g - 1, TID.BRIDGE);
      this.setTile(start + 10, g - 1, TID.BRIDGE);
      for (let i = 4; i < 15; i++) {
        this._maybeMilestone(start + i, g);
      }
      for (let i = 15; i < 21; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      this.game.spawnEnemy('goombot', (start + 17) * T, (g - 1) * T);
      this.nextCol = start + 21;
    }

    _chunkBrickPyramid(diff) {
      const start = this.nextCol;
      const g = this._stepGround(this.groundRow);
      this.groundRow = g;
      const len = 18;
      for (let i = 0; i < len; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      for (let s = 0; s < 4; s++) {
        for (let h = 0; h <= s; h++) {
          this.setTile(start + 3 + s, g - 1 - h, TID.BRICK);
        }
      }
      this.setTile(start + 7, g - 4, TID.SOLID_STONE);
      this.setTile(start + 8, g - 4, TID.SOLID_STONE);
      this.game.spawnEnemy('turret', (start + 8) * T, (g - 5) * T);
      this._addCoinArc(start + 3, start + 11, g - 6.2, 2.0);
      for (let s = 0; s < 3; s++) {
        for (let h = 0; h < 3 - s; h++) {
          this.setTile(start + 9 + s, g - 1 - h, TID.BRICK);
        }
      }
      this.setTile(start + 14, g - 1, TID.CRATE);
      this.game.spawnEnemy('koopa', (start + 13) * T, (g - 1.4) * T);
      if (diff > 0.3) this.game.spawnEnemy('goombot', (start + 16) * T, (g - 1) * T);
      this.nextCol = start + len;
    }

    _chunkTunnelDeck(diff) {
      const start = this.nextCol;
      const g = this._stepGround(Math.max(12, this.groundRow));
      this.groundRow = g;
      const len = 20;
      for (let i = 0; i < len; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      for (let i = 4; i < 16; i++) {
        this.setTile(start + i, g - 4, i % 4 === 0 ? TID.QBLOCK : TID.BRIDGE, i % 4 === 0 ? { bounce: 0, reward: this._rollBlockReward() } : undefined);
      }
      for (let i = 5; i < 15; i += 2) {
        this._addCoin(start + i, g - 1.5, false);
      }
      this.setTile(start + 10, g - 1, TID.BARREL);
      this.game.spawnEnemy('goombot', (start + 7) * T, (g - 1) * T);
      this.game.spawnEnemy('koopa', (start + 12) * T, (g - 1.4) * T);
      this.game.spawnEnemy('soldier', (start + 8) * T, (g - 5.4) * T);
      this.game.spawnEnemy(diff > 0.4 ? 'brute' : 'soldier', (start + 13) * T, (g - 5.5) * T);
      this.setTile(start + 2, g - 1, TID.SPRING, { comp: 0 });
      this.nextCol = start + len;
    }

    _chunkMovingLifts() {
      const start = this.nextCol;
      const g = this._stepGround(this.groundRow);
      this.groundRow = g;
      for (let i = 0; i < 4; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      for (let i = 4; i < 16; i++) {
        this._maybeMilestone(start + i, g);
      }
      this.movingPlatforms.push({
        x: (start + 4.5) * T,
        y: g * T - 6,
        w: 44,
        h: 8,
        baseX: (start + 4.5) * T,
        baseY: g * T - 6,
        axis: 'x',
        amp: 26,
        speed: 1.5,
        phase: 0,
        dx: 0,
        dy: 0,
      });
      this.movingPlatforms.push({
        x: (start + 11.2) * T,
        y: (g - 2) * T,
        w: 44,
        h: 8,
        baseX: (start + 11.2) * T,
        baseY: (g - 2) * T,
        axis: 'y',
        amp: 24,
        speed: 1.7,
        phase: Math.PI / 2,
        dx: 0,
        dy: 0,
      });
      this._addCoinArc(start + 5, start + 14, g - 4, 2.0);
      this._addCoin(start + 9, g - 6, true);
      this._addRingGate(start + 9.5, g - 4.2);
      for (let i = 16; i < 22; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      this.game.spawnEnemy('soldier', (start + 18) * T, (g - 1.4) * T);
      this.nextCol = start + 22;
    }

    _chunkCrumbleRun() {
      const start = this.nextCol;
      const g = this._stepGround(this.groundRow);
      this.groundRow = g;
      for (let i = 0; i < 4; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      for (let i = 4; i < 14; i++) {
        this._maybeMilestone(start + i, g);
        if (i !== 7 && i !== 11) {
          this.setTile(start + i, g, TID.CRUMBLE, { crumbleTimer: -1, shaking: false });
          this._addCoin(start + i, g - 1.5, i === 9);
        }
      }
      this._placeQBlock(start + 9, g - 4);
      for (let i = 14; i < 20; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      this.game.spawnEnemy('goombot', (start + 16) * T, (g - 1) * T);
      this.game.spawnEnemy('hopper', (start + 18) * T, (g - 1.4) * T);
      this.nextCol = start + 20;
    }

    _chunkRuinedViaduct(diff) {
      const start = this.nextCol;
      const g = this._stepGround(Math.max(12, this.groundRow));
      this.groundRow = g;
      const len = 22;
      for (let i = 0; i < len; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      // Stone aqueduct pillars & upper stealth catwalk (echoing Lyra & Renn's path!)
      for (const pc of [start + 5, start + 11, start + 17]) {
        for (let r = g - 4; r < g; r++) this.setTile(pc, r, TID.SOLID_STONE);
      }
      for (let c = start + 4; c <= start + 18; c++) {
        this.setTile(c, g - 5, TID.BRIDGE);
      }
      this._addCoinArc(start + 5, start + 17, g - 6.8, 1.4);
      this._addCoin(start + 11, g - 8.2, true);
      this._placeQBlock(start + 8, g - 8, pick(['SPREAD', 'LASER', 'FIRE', 'SHIELD']));
      this.setTile(start + 14, g - 1, TID.BARREL);
      this.game.spawnEnemy('goombot', (start + 8) * T, (g - 1) * T);
      this.game.spawnEnemy('soldier', (start + 13) * T, (g - 1.4) * T);
      this.game.spawnEnemy(diff > 0.3 ? 'brute' : 'koopa', (start + 15) * T, (g - 6.5) * T);
      this.nextCol = start + len;
    }

    _chunkLightningGauntlet(diff) {
      const start = this.nextCol;
      const g = this._stepGround(Math.max(12, this.groundRow));
      this.groundRow = g;
      const len = 20;
      for (let i = 0; i < len; i++) {
        this._fillGroundColumn(start + i, g);
        this._maybeMilestone(start + i, g);
      }
      // Timed vertical lightning spire traps (telegraphed cleanly before striking!)
      for (let idx = 0; idx < 3; idx++) {
        this.lightningSpires.push({
          x: (start + 6 + idx * 4.5) * T,
          groundY: g * T,
          period: 3.1,
          phase: idx * 0.85,
        });
      }
      this._addRingGate(start + 10.5, g - 3.6);
      this._addCoinArc(start + 5, start + 16, g - 4.2, 1.6);
      this._addCoin(start + 10.5, g - 5.2, true);
      this._placeQBlock(start + 3, g - 4, 'SHIELD');
      if (diff > 0.35) this.game.spawnEnemy('hopper', (start + 17) * T, (g - 1.4) * T);
      this.nextCol = start + len;
    }

    update(dt, camX, time) {
      this.ensureGenerated(camX + TB.W + 260);

      for (let i = this.movingPlatforms.length - 1; i >= 0; i--) {
        const mp = this.movingPlatforms[i];
        const prevX = mp.x;
        const prevY = mp.y;
        const offset = Math.sin(time * mp.speed + mp.phase) * mp.amp;
        if (mp.axis === 'x') mp.x = mp.baseX + offset;
        else mp.y = mp.baseY + offset;
        mp.dx = mp.x - prevX;
        mp.dy = mp.y - prevY;
        if (mp.x + mp.w < camX - 180) {
          this.movingPlatforms.splice(i, 1);
        }
      }

      for (const [k, meta] of this.tileMeta.entries()) {
        if (meta.bounce > 0) meta.bounce = Math.max(0, meta.bounce - dt * 16);
        if (meta.comp > 0) meta.comp = Math.max(0, meta.comp - dt * 4.5);
        if (meta.crumbleTimer >= 0) {
          meta.crumbleTimer -= dt;
          meta.shaking = true;
          if (meta.crumbleTimer <= 0) {
            const [cStr, rStr] = k.split(',');
            const c = Number(cStr);
            const r = Number(rStr);
            this.game.spawnBurst(c * T + 8, r * T + 4, '#b28562', 6, 80);
            this.setTile(c, r, TID.EMPTY);
          }
        }
      }

      const pruneCol = Math.floor((camX - 200) / T);
      for (const c of this.cols.keys()) {
        if (c < pruneCol) {
          this.cols.delete(c);
          for (let r = 0; r < TB.ROWS; r++) {
            this.tileMeta.delete(this.key(c, r));
          }
        }
      }
      for (let i = this.milestoneFlags.length - 1; i >= 0; i--) {
        if (this.milestoneFlags[i].x < camX - 160) this.milestoneFlags.splice(i, 1);
      }
      for (let i = this.ringGates.length - 1; i >= 0; i--) {
        if (this.ringGates[i].x < camX - 160) this.ringGates.splice(i, 1);
      }
      for (let i = this.updrafts.length - 1; i >= 0; i--) {
        if (this.updrafts[i].x + this.updrafts[i].w < camX - 160) this.updrafts.splice(i, 1);
      }
      for (let i = this.lightningSpires.length - 1; i >= 0; i--) {
        if (this.lightningSpires[i].x < camX - 160) this.lightningSpires.splice(i, 1);
      }
    }

    draw(ctx, camX, time) {
      // Serene updraft currents behind tiles
      for (const u of this.updrafts) {
        TB.drawUpdraft(ctx, u, camX, time);
      }

      const startC = Math.floor(camX / T) - 1;
      const endC = startC + Math.ceil(TB.W / T) + 3;

      for (let c = startC; c <= endC; c++) {
        const col = this.cols.get(c);
        if (!col) continue;
        const biome = this.getBlendedBiomeAtCol(c);
        for (let r = 0; r < TB.ROWS; r++) {
          const id = col[r];
          if (id === TID.EMPTY) continue;
          const meta = this.getMeta(c, r);
          const dy = meta && meta.bounce ? -Math.sin(Math.min(1, meta.bounce) * Math.PI) * 5 : 0;
          const nb = this.isTerrainConnect(id)
            ? {
                left: this.isTerrainConnect(this.getTile(c - 1, r)),
                right: this.isTerrainConnect(this.getTile(c + 1, r)),
                top: this.isTerrainConnect(this.getTile(c, r - 1)),
              }
            : null;
          TB.drawTile(ctx, id, c * T - camX, r * T + dy, biome, time, meta, nb, c, r);
        }
      }

      // Timed lightning spires
      for (const sp of this.lightningSpires) {
        TB.drawLightningSpire(ctx, sp, camX, time);
      }

      // Sleek hovering moving lifts with thruster plumes
      for (const mp of this.movingPlatforms) {
        const x = mp.x - camX;
        const y = mp.y;
        if (x + mp.w < -16 || x > TB.W + 16) continue;
        // Soft thruster glow underneath
        for (const ox of [8, mp.w - 8]) {
          const tg = ctx.createRadialGradient(x + ox, y + mp.h + 1, 0.5, x + ox, y + mp.h + 3, 7);
          tg.addColorStop(0, 'rgba(130, 214, 232, 0.58)');
          tg.addColorStop(1, 'rgba(130, 214, 232, 0)');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.arc(x + ox, y + mp.h + 2, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#131826';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x, y, mp.w, mp.h, 3) : ctx.rect(x, y, mp.w, mp.h);
        ctx.fill();
        ctx.fillStyle = '#7cd9f5';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x + 1.5, y + 1.2, mp.w - 3, 2.4, 1.2) : ctx.rect(x + 1.5, y + 1.2, mp.w - 3, 2.4);
        ctx.fill();
        ctx.fillStyle = '#b78eff';
        ctx.fillRect(x + 6, y + 4.8, 6, 1.5);
        ctx.fillRect(x + mp.w - 12, y + 4.8, 6, 1.5);
      }

      // Boost Ring Gates
      for (const rg of this.ringGates) {
        TB.drawRingGate(ctx, rg, camX, time);
      }

      // Checkpoint Milestone Flagpoles
      for (const mf of this.milestoneFlags) {
        TB.drawMilestoneFlag(ctx, mf, camX, time);
      }
    }
  }

  TB.World = World;
})();
