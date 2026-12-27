(function () {
  const TB = (window.TB = window.TB || {});
  const T = TB.TILE;
  const TID = TB.TILE_ID;

  class Game {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.ui = ui;

      this.mode = 'title'; // 'title' | 'intro' | 'playing' | 'paused' | 'gameover'
      this.demoMode = true;
      this.atmQuality = true;
      this.difficulty = TB.getSavedDifficulty ? TB.getSavedDifficulty() : 'medium';
      this.introTime = 0;
      this.introDuration = 7.2;
      this.introThunderPlayed = false;

      this.time = 0;
      this.camX = 0;
      this.lookAhead = 0;
      this.shake = 0;
      this.hitstop = 0;
      this.flashAlpha = 0;
      this.novaWave = null;
      this.banner = null;

      this.score = 0;
      this.displayScore = 0;
      this.maxMeters = 0;
      this.lastScoredMeter = 0;
      this.coins = 0;
      this.kills = 0;
      this.luredCount = 0;
      this.maxCombo = 1;
      this.bossesDefeated = 0;
      this.combo = 1;
      this.comboTimer = 0;
      this.hunterRank = TB.RANKS[0];
      this.nextNovaScore = 25000;
      this.nextOneUpScore = 15000;
      this.biomeName = TB.BIOMES[0].name;
      this.tier = 1;
      this.lastBiomeId = TB.BIOMES[0].id;

      this.playerBullets = [];
      this.enemyBullets = [];
      this.enemies = [];
      this.pickups = [];
      this.capsules = [];
      this.particles = [];
      this.rings = [];
      this.texts = [];
      this.pendingBossArena = null;
      this.bossArena = null;
      this.boss = null;
      this.seenStory = new Set();
      this.dialogueTimer = 0;
      this.stormBolts = [];
      this.homingBlades = [];
      this.shadowLegion = [];
      this.groundWaves = [];
      this.chainArcs = [];
      this.overchargeKills = 0;
      this.hordeTimer = 1.6;

      this.world = new TB.World(this);
      this.player = new TB.Player(48, (TB.REACH.BASE_GROUND_ROW - 2) * T);

      this.input = {
        left: false, right: false, up: false, down: false,
        jumpHeld: false, jumpPressed: false,
        dashPressed: false, bladesPressed: false, legionPressed: false,
        shootHeld: false, lock: false, novaPressed: false,
        mouseActive: false, mouseWorld: null,
      };

      this._rafId = null;
      this._lastFrame = 0;
      this._accum = 0;
      this.fixedDt = 1 / 60;
      this.dpr = 1;
      this.scaleX = 1;
      this.scaleY = 1;
      this.offsetY = 0;

      this.resize();
    }

    getDiffConfig() {
      return TB.DIFFICULTIES[this.difficulty] || TB.DIFFICULTIES.medium;
    }

    setDifficulty(id) {
      if (!TB.DIFFICULTIES[id]) return;
      this.difficulty = id;
      if (TB.saveDifficulty) TB.saveDifficulty(id);
    }

    // True full-browser dynamic viewport sizing — ZERO black bars at any aspect ratio!
    resize() {
      const w = Math.max(320, window.innerWidth || TB.W * 2);
      const h = Math.max(240, window.innerHeight || TB.H * 2);
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (this.canvas.width !== pw || this.canvas.height !== ph) {
        this.canvas.width = pw;
        this.canvas.height = ph;
      }
      const aspect = w / h;
      if (aspect >= 1.0) {
        TB.H = TB.BASE_H;
        TB.W = Math.round(TB.BASE_H * aspect);
        this.offsetY = 0;
      } else {
        TB.W = 300;
        TB.H = Math.round(300 / aspect);
        this.offsetY = Math.max(0, TB.H - TB.BASE_H);
      }
      this.dpr = dpr;
      this.scaleX = pw / TB.W;
      this.scaleY = ph / TB.H;
      this.ctx.imageSmoothingEnabled = true;
    }

    startLoop() {
      this._lastFrame = performance.now();
      const tick = (now) => {
        const rawDt = Math.min(0.05, Math.max(0, (now - this._lastFrame) / 1000));
        this._lastFrame = now;
        this._accum += rawDt;

        if (this.mode === 'intro') {
          this.introTime += rawDt;
          if (!this.introThunderPlayed && this.introTime > 0.72) {
            this.introThunderPlayed = true;
            TB.audio.playThunder();
          }
          if (this.introTime >= this.introDuration) {
            this.beginGameplay();
          }
          TB.audio.updateMusic();
          this._accum = 0;
        } else if (this.mode === 'playing' || this.mode === 'title') {
          while (this._accum >= this.fixedDt) {
            this.step(this.fixedDt);
            this._accum -= this.fixedDt;
          }
          TB.audio.updateMusic();
        } else {
          this._accum = 0;
        }

        this.render();
        if (this.ui && this.ui.updateHUD && this.mode === 'playing') {
          this.ui.updateHUD(this);
        }
        this._rafId = requestAnimationFrame(tick);
      };
      this._rafId = requestAnimationFrame(tick);
    }

    startNewRun(skipIntro) {
      TB.audio.unlock();
      if (!skipIntro) {
        this.mode = 'intro';
        this.demoMode = false;
        this.introTime = 0;
        this.introThunderPlayed = false;
        TB.audio.setSong('meadow');
        TB.audio.startMusic();
        this.ui.syncMode('intro', this);
        return;
      }
      this.beginGameplay();
    }

    skipIntro() {
      if (this.mode === 'intro') {
        this.beginGameplay();
      }
    }

    beginGameplay() {
      TB.audio.unlock();
      this.mode = 'playing';
      this.demoMode = false;
      this.resetWorldState();
      TB.audio.setSong(TB.BIOMES[0].musicKey);
      TB.audio.startMusic();
      const d = this.getDiffConfig();
      this.showBanner('Hold the Horde', d.label + ' \u00b7 Gate Rank D', '#7cd9f5', 2.2);
      this.triggerStory('start');
      this.ui.syncMode('playing', this);
    }

    returnToTitle() {
      this.mode = 'title';
      this.demoMode = true;
      TB.audio.stopMusic();
      this.resetWorldState();
      this.ui.syncMode('title', this);
    }

    togglePause() {
      if (this.mode === 'playing') {
        this.mode = 'paused';
        TB.audio.stopMusic();
        this.ui.syncMode('paused', this);
      } else if (this.mode === 'paused') {
        this.mode = 'playing';
        TB.audio.startMusic();
        this._lastFrame = performance.now();
        this.ui.syncMode('playing', this);
      }
    }

    resetWorldState() {
      this.time = 0;
      this.camX = 0;
      this.lookAhead = 0;
      this.shake = 0;
      this.hitstop = 0;
      this.flashAlpha = 0;
      this.novaWave = null;
      this.banner = null;

      this.score = 0;
      this.displayScore = 0;
      this.maxMeters = 0;
      this.lastScoredMeter = 0;
      this.coins = 0;
      this.kills = 0;
      this.luredCount = 0;
      this.maxCombo = 1;
      this.bossesDefeated = 0;
      this.combo = 1;
      this.comboTimer = 0;
      this.hunterRank = TB.RANKS[0];
      this.nextNovaScore = 25000;
      this.nextOneUpScore = 15000;
      this.biomeName = TB.BIOMES[0].name;
      this.tier = 1;
      this.lastBiomeId = TB.BIOMES[0].id;

      this.playerBullets = [];
      this.enemyBullets = [];
      this.enemies = [];
      this.pickups = [];
      this.capsules = [];
      this.particles = [];
      this.rings = [];
      this.texts = [];
      this.pendingBossArena = null;
      this.bossArena = null;
      this.boss = null;
      this.seenStory = new Set();
      this.dialogueTimer = 0;
      this.stormBolts = [];
      this.homingBlades = [];
      this.shadowLegion = [];
      this.groundWaves = [];
      this.chainArcs = [];
      this.overchargeKills = 0;
      this.hordeTimer = 1.4;
      TB.audio.lowHpIntensity = false;
      if (this.ui && this.ui.hideDialogue) this.ui.hideDialogue();

      this.world.reset();
      const diff = this.getDiffConfig();
      this.player = new TB.Player(48, (TB.REACH.BASE_GROUND_ROW - 2) * T);
      this.player.hp = diff.hp;
      this.player.maxHp = diff.hp;
      this.player.novas = diff.novas;
      this.input.jumpPressed = false;
      this.input.dashPressed = false;
      this.input.novaPressed = false;
      this.input.bladesPressed = false;
      this.input.legionPressed = false;
    }

    queueBossArena(arena) {
      this.pendingBossArena = arena;
    }

    spawnEnemy(type, x, y, opts) {
      const col = Math.floor(x / T);
      const tier = this.world ? this.world.getTierAtCol(col) : 1;
      const diff = this.getDiffConfig();
      // Promote occasional ground enemies on harder tiers
      if (type === 'goombot' && Math.random() < diff.eliteChance * 0.45) {
        type = 'soldier';
      }
      this.enemies.push(TB.createEnemy(type, x, y, tier, { ...(opts || {}), difficulty: this.difficulty }));
    }

    spawnCapsule(x, y) {
      this.capsules.push({
        x, y,
        w: 18, h: 11,
        baseY: y,
        vx: -46,
        phase: Math.random() * Math.PI * 2,
        alive: true,
      });
    }

    spawnEnemyBullet(x, y, vx, vy, color, r) {
      this.enemyBullets.push({
        x, y, prevX: x, prevY: y, vx, vy,
        r: r || 2.8,
        color: color || '#f0a66e',
        life: 3.6,
      });
    }

    spawnPowerup(kind, x, y, popUp) {
      this.pickups.push({
        kind,
        x, y,
        w: 14, h: 14,
        vx: popUp ? 36 : 22,
        vy: popUp ? -140 : -90,
        gravity: true,
        life: 16,
      });
    }

    spawnFloatingText(x, y, text, color) {
      if (this.demoMode) return;
      this.texts.push({ x, y, text, color: color || '#fff', life: 0.92, maxLife: 0.92 });
    }

    spawnRing(x, y, color, maxR) {
      this.rings.push({ x, y, r: 3, maxR: maxR || 18, color: color || '#f8e6b4', life: 0.34, maxLife: 0.34 });
    }

    spawnDust(x, y, count) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 10,
          y: y - 1,
          vx: (Math.random() - 0.5) * 44,
          vy: -10 - Math.random() * 20,
          size: 2.2 + Math.random() * 2.2,
          color: '#f2efe6',
          life: 0.32 + Math.random() * 0.16,
          maxLife: 0.48,
          gravity: false,
          soft: true,
        });
      }
    }

    spawnBurst(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (0.3 + Math.random() * 0.78) * (speed || 85);
        this.particles.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 22,
          size: 1.8 + Math.random() * 2.4,
          color,
          life: 0.28 + Math.random() * 0.28,
          maxLife: 0.56,
          gravity: true,
          soft: i % 2 === 0,
        });
      }
    }

    addShake(amt) {
      if (this.demoMode) return;
      this.shake = Math.min(8.5, Math.max(this.shake, amt));
    }

    showBanner(text, sub, color, duration) {
      this.banner = { text, sub: sub || '', color: color || '#f4cf7a', timer: duration || 2.1, maxTimer: duration || 2.1 };
    }

    addScore(basePoints, label, x, y, color, extendCombo) {
      if (this.demoMode) return;
      if (extendCombo) {
        this.combo = Math.min(20, this.combo + 1);
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboTimer = 4.4;
      }
      const mult = extendCombo ? this.combo : 1;
      const diffMult = this.getDiffConfig().scoreMult || 1.0;
      const gained = Math.floor(basePoints * mult * diffMult);
      this.score += gained;

      // Dynamic Hunter Rank Ascension!
      const newRank = TB.getRankForScore(this.score);
      if (newRank.id !== this.hunterRank.id) {
        this.hunterRank = newRank;
        TB.audio.playOneUp();
        this.spawnRing(this.player.x + 6, this.player.y + 10, '#b78eff', 32);
        this.showBanner(newRank.name, 'Rank Ascended', '#b78eff', 1.8);
        this.triggerStory('rankUp');
      }

      if (this.score >= this.nextOneUpScore) {
        this.nextOneUpScore += 20000;
        if (this.player.hp < this.player.maxHp + 2) this.player.hp += 1;
        TB.audio.playOneUp();
        this.spawnFloatingText(this.player.x + 6, this.player.y - 16, '+1 Heart', '#88d4a2');
      }
      if (this.score >= this.nextNovaScore) {
        this.nextNovaScore += 25000;
        this.player.novas = Math.min(4, this.player.novas + 1);
        this.spawnFloatingText(this.player.x + 6, this.player.y - 26, '+1 Nova', '#c9b3ed');
      }

      if (x !== undefined && y !== undefined) {
        const txt = label ? label + ' +' + gained : '+' + gained;
        this.spawnFloatingText(x, y, txt, color || '#f4cf7a');
      }
    }

    detonateBarrel(c, r) {
      const cx = c * T + 8;
      const cy = r * T + 8;
      this.world.setTile(c, r, TID.EMPTY);
      TB.audio.playExplosion(false);
      this.addShake(5.5);
      this.spawnRing(cx, cy, '#f2a866', 44);
      this.spawnBurst(cx, cy, '#e87654', 16, 130);
      this.spawnBurst(cx, cy, '#f8d88a', 10, 90);
      this.addScore(TB.SCORE.BARREL, 'BLAST', cx, cy - 10, '#f4cf7a', true);

      // Blast nearby enemies within radius 52px
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy);
        if (d < 54) this.killEnemy(e, true);
      }

      // Chain-detonate adjacent barrels & crack nearby crates/bricks!
      for (let dc = -2; dc <= 2; dc++) {
        for (let dr = -2; dr <= 2; dr++) {
          if (dc === 0 && dr === 0) continue;
          const nid = this.world.getTile(c + dc, r + dr);
          if (nid === TID.BARREL) {
            this.detonateBarrel(c + dc, r + dr);
          } else if (nid === TID.CRATE || nid === TID.BRICK) {
            this.world.setTile(c + dc, r + dr, TID.EMPTY);
            this.spawnBurst((c + dc) * T + 8, (r + dr) * T + 8, '#b38249', 6, 95);
          }
        }
      }
    }

    bumpBlock(c, r, source) {
      const id = this.world.getTile(c, r);
      if (id === TID.BARREL) {
        this.detonateBarrel(c, r);
        return;
      }
      if (id === TID.QBLOCK) {
        const meta = this.world.getMeta(c, r) || {};
        const reward = meta.reward || 'coin_burst';
        this.world.setTile(c, r, TID.QBLOCK_USED, { bounce: 1 });
        TB.audio.playBlockBump();
        const wx = c * T + 1;
        const wy = r * T - 14;
        this.spawnRing(c * T + 8, r * T + 8, '#f5d27a', 16);

        if (reward === 'coin_burst') {
          this.coins += 3;
          TB.audio.playCoin(false);
          this.addScore(TB.SCORE.COIN * 3, 'x3 Shards', wx, wy, '#7cd9f5', true);
          this.spawnBurst(c * T + 8, r * T, '#7cd9f5', 9, 90);
        } else {
          this.spawnPowerup(reward, wx, wy, true);
          this.spawnBurst(c * T + 8, r * T, '#b78eff', 7, 78);
          TB.audio.playPowerup();
        }
      } else if (id === TID.BRICK) {
        if (source === 'head' || source === 'heavy') {
          this.world.setTile(c, r, TID.EMPTY);
          TB.audio.playBrickBreak();
          this.spawnBurst(c * T + 8, r * T + 8, '#586485', 9, 108);
          this.addScore(TB.SCORE.BRICK, '', c * T, r * T, '#a6c0e8', false);
        } else {
          const meta = this.world.getMeta(c, r) || {};
          meta.bounce = 0.7;
          this.world.tileMeta.set(this.world.key(c, r), meta);
          TB.audio.playBlockBump();
        }
      } else if (id === TID.CRATE) {
        this.world.setTile(c, r, TID.EMPTY);
        TB.audio.playBrickBreak();
        this.spawnBurst(c * T + 8, r * T + 8, '#79c9e8', 11, 112);
        this.addScore(TB.SCORE.CRATE, 'Coffer', c * T, r * T, '#7cd9f5', true);
        if (Math.random() < 0.65) {
          const loot = ['SPREAD', 'RAPID', 'LASER', 'FIRE', 'SHIELD', 'NOVA'];
          this.spawnPowerup(loot[Math.floor(Math.random() * loot.length)], c * T + 1, r * T, false);
        } else {
          this.coins += 2;
          TB.audio.playCoin(false);
        }
      }
    }

    triggerStory(id) {
      if (this.demoMode || !TB.STORY || !TB.STORY[id] || this.seenStory.has(id)) return;
      this.seenStory.add(id);
      const entry = TB.STORY[id];
      this.dialogueTimer = 4.6;
      TB.audio.playDialogue();
      if (this.ui && this.ui.showDialogue) this.ui.showDialogue(entry);
    }

    spawnStormBolt(x, y1, y2, color) {
      this.stormBolts.push({ x, y1, y2, color: color || '#7cd9f5', life: 0.28, maxLife: 0.28, seed: Math.random() * 100 });
    }

    killEnemy(e, isShellOrStomp, suppressChain) {
      if (!e.alive) return;
      e.alive = false;
      this.kills++;
      this.overchargeKills = (this.overchargeKills || 0) + 1;
      if (!this.demoMode && this.overchargeKills >= TB.PHYSICS.OVERCHARGE_KILLS) {
        this.overchargeKills = 0;
        if (this.player.novas < 5) {
          this.player.novas++;
          this.spawnFloatingText(this.player.x + 6, this.player.y - 26, 'STORMSURGE READY', '#b78eff');
          this.spawnRing(this.player.x + 6, this.player.y + 10, '#b78eff', 26);
        }
      }

      TB.audio.playExplosion(false);
      this.addShake(isShellOrStomp ? 3.2 : 1.9);
      this.spawnRing(e.x + e.w / 2, e.y + e.h / 2, '#9d7aff', 20);
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#7cd9f5', 10, 110);
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#b78eff', 6, 75);
      const pts = isShellOrStomp ? Math.max(e.score, TB.SCORE.SHELL_KILL) : e.score;
      const callout = this.combo >= 12 ? 'GODLIKE' : this.combo >= 8 ? 'OVERKILL' : isShellOrStomp ? 'OBLITERATED' : '';
      this.addScore(pts, callout, e.x + e.w / 2, e.y - 4, this.combo >= 10 ? '#b78eff' : '#a6e4ff', true);
      if (this.kills === 1) this.triggerStory('firstKill');

      if (!suppressChain && !this.demoMode) {
        const cx = e.x + e.w / 2;
        const cy = e.y + e.h / 2;
        let nearest = null;
        let bestD = 105;
        for (const o of this.enemies) {
          if (!o.alive || o === e) continue;
          const d = Math.hypot(o.x + o.w / 2 - cx, o.y + o.h / 2 - cy);
          if (d < bestD) { bestD = d; nearest = o; }
        }
        if (nearest) {
          const tx = nearest.x + nearest.w / 2;
          const ty = nearest.y + nearest.h / 2;
          this.chainArcs.push({ x1: cx, y1: cy, x2: tx, y2: ty, color: '#7cd9f5', life: 0.16, maxLife: 0.16, seed: Math.random() * 100 });
          TB.audio.playChainZap();
          nearest.hp -= 2;
          nearest.hitFlash = 0.1;
          if (nearest.hp <= 0) this.killEnemy(nearest, true, true);
        }
      }

      if (Math.random() < 0.42) {
        this.pickups.push({
          kind: 'coin',
          x: e.x + 2, y: e.y,
          w: 10, h: 11,
          vx: (Math.random() - 0.5) * 30,
          vy: -115,
          gravity: true,
          seed: Math.random() * 10,
          life: 10,
        });
      }
    }

    triggerBladeStorm() {
      const p = this.player;
      const ox = p.x + p.w / 2;
      const oy = p.y + p.h / 2;
      TB.audio.playBladeStorm();
      this.addShake(2.6);
      this.spawnRing(ox, oy, '#b78eff', 28);
      this.triggerStory('firstBlades');
      for (let i = 0; i < 9; i++) {
        const ang = -Math.PI * 0.85 + (i / 8) * Math.PI * 1.1;
        this.homingBlades.push({
          x: ox, y: oy,
          vx: Math.cos(ang) * 165 * (p.facing || 1),
          vy: Math.sin(ang) * 165 - 60,
          speed: 360,
          damage: 3,
          life: 2.2,
          trail: [],
        });
      }
    }

    triggerShadowLegion() {
      const p = this.player;
      TB.audio.playShadowLegion();
      TB.audio.playThunder();
      this.flashAlpha = 0.28;
      this.addShake(5.0);
      this.showBanner('Arise', 'Shadow Legion', '#b78eff', 1.25);
      this.triggerStory('firstLegion');
      const dir = p.facing || 1;
      for (let i = 0; i < 3; i++) {
        const sx = p.x - dir * (18 + i * 26);
        const sy = p.y - 10 - i * 4;
        this.shadowLegion.push({
          x: sx, y: sy,
          w: 16, h: 28,
          vx: dir * (255 + i * 28),
          life: 1.75,
          seed: Math.random() * 10,
          hitSet: new Set(),
        });
        this.spawnStormBolt(sx + 8, 0, sy + 28, '#b78eff');
      }
    }

    triggerDiveSlam(cx, groundY) {
      TB.audio.playDiveSlam();
      this.addShake(6.5);
      this.spawnRing(cx, groundY - 4, '#7cd9f5', 46);
      this.spawnStormBolt(cx, 0, groundY, '#7cd9f5');
      this.groundWaves.push({ x: cx, y: groundY, vx: 260, life: 0.72, maxLife: 0.72, hitSet: new Set() });
      this.groundWaves.push({ x: cx, y: groundY, vx: -260, life: 0.72, maxLife: 0.72, hitSet: new Set() });
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - groundY) < 62) {
          this.killEnemy(e, true);
        }
      }
      if (this.boss && this.boss.alive && Math.hypot(this.boss.x + 28 - cx, this.boss.y + 26 - groundY) < 90) {
        this.boss.damage(8, this);
      }
    }

    triggerNova() {
      this.player.novas -= 1;
      this.player.invuln = Math.max(this.player.invuln, 1.15);
      this.novaWave = { x: this.player.x + this.player.w / 2, y: this.player.y + this.player.h / 2, r: 8 };
      this.flashAlpha = 0.62;
      this.hitstop = 0.055;
      this.addShake(8.5);
      TB.audio.playNova();

      const cleared = this.enemyBullets.length;
      for (const b of this.enemyBullets) {
        this.spawnBurst(b.x, b.y, '#7cd9f5', 2, 55);
      }
      this.enemyBullets = [];
      if (cleared > 0) this.addScore(cleared * 75, 'Vaporized', this.player.x, this.player.y - 18, '#88cfe0', true);

      for (const e of this.enemies) {
        if (e.alive && e.x > this.camX - 24 && e.x < this.camX + TB.W + 24) {
          this.killEnemy(e, true, true);
        }
      }
      if (this.boss && this.boss.alive) {
        this.boss.damage(16, this);
      }
      this.showBanner('Stormsurge', '', '#b78eff', 1.25);
      this.triggerStory('firstNova');
      TB.audio.playThunder();
      for (let i = 0; i < 8; i++) {
        this.spawnStormBolt(this.camX + (i + 0.5) * (TB.W / 8), 0, TB.H - 18, i % 2 === 0 ? '#7cd9f5' : '#b78eff');
      }
    }

    onBossDefeated(boss) {
      this.bossesDefeated++;
      this.bossArena = null;
      this.world.onBossCleared();
      this.hitstop = 0.12;
      this.flashAlpha = 0.62;
      this.addShake(8.5);
      TB.audio.playExplosion(true);
      TB.audio.playOneUp();

      for (let i = 0; i < 4; i++) {
        this.spawnBurst(boss.x + 12 + i * 10, boss.y + 10 + (i % 2) * 20, i % 2 === 0 ? '#f4cf7a' : '#e87654', 14, 140);
      }
      this.spawnRing(boss.x + 28, boss.y + 26, '#f4cf7a', 58);
      for (let i = 0; i < 10; i++) {
        this.pickups.push({
          kind: i % 4 === 0 ? 'star_coin' : 'coin',
          x: boss.x + 20, y: boss.y + 16,
          w: i % 4 === 0 ? 14 : 10, h: i % 4 === 0 ? 13 : 11,
          vx: -110 + i * 24,
          vy: -130 - Math.random() * 60,
          gravity: true,
          seed: Math.random() * 10,
          life: 16,
        });
      }
      this.spawnPowerup('ONEUP', boss.x + 24, boss.y + 10, true);
      this.enemyBullets = [];
      this.addScore(TB.SCORE.BOSS_KILL * boss.tier, 'Boss Clear', boss.x + 24, boss.y, '#f4cf7a', true);
      this.showBanner('Gate Warden Vanquished', '+' + TB.formatScore(TB.SCORE.BOSS_KILL * boss.tier), '#7ae8c4', 2.8);
      this.triggerStory('bossClear');
      const biome = this.world.getBiomeAtCol(Math.floor(this.player.x / T));
      TB.audio.setSong(biome.musicKey);
    }

    onPlayerDeath() {
      this.mode = 'gameover';
      TB.audio.stopMusic();
      TB.audio.playGameOver();
      this.spawnBurst(this.player.x + 6, this.player.y + 10, '#e87662', 22, 135);

      const saved = TB.saveRunToLeaderboard({
        score: this.score,
        meters: this.maxMeters,
        difficulty: this.difficulty,
        slain: this.kills,
        maxCombo: this.maxCombo,
        bosses: this.bossesDefeated,
        tier: this.tier,
        biome: this.biomeName,
        rank: this.hunterRank ? this.hunterRank.id : 'E',
      });
      this.ui.showGameOver(this, saved);
    }

    _runDemoAI() {
      const p = this.player;
      const aheadC = Math.floor((p.x + 28) / T);
      const footR = Math.floor((p.y + p.h + 4) / T);
      const wallAhead = this.world.isSolid(this.world.getTile(aheadC, Math.floor((p.y + 10) / T)));
      const gapAhead = !this.world.isSolid(this.world.getTile(aheadC, footR)) && !this.world.isOneWay(this.world.getTile(aheadC, footR));
      const enemyNear = this.enemies.some((e) => e.alive && e.x > p.x && e.x < p.x + 150);
      this.input.left = false;
      this.input.right = true;
      this.input.up = false;
      this.input.down = false;
      this.input.lock = false;
      this.input.dashPressed = false;
      const stuck = p.onGround && Math.abs(p.vx) < 8;
      this.input.jumpPressed = (wallAhead || gapAhead || stuck) && p.onGround;
      this.input.jumpHeld = !p.onGround && p.vy < -20;
      this.input.shootHeld = enemyNear;
      this.input.novaPressed = false;
      this.input.mouseActive = false;
    }

    step(dt) {
      if (this.hitstop > 0) {
        this.hitstop -= dt;
        return;
      }

      this.time += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 20);
      if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);
      if (this.banner) {
        this.banner.timer -= dt;
        if (this.banner.timer <= 0) this.banner = null;
      }
      if (this.novaWave) {
        this.novaWave.r += dt * 490;
        if (this.novaWave.r > TB.W * 1.1) this.novaWave = null;
      }
      if (this.dialogueTimer > 0) {
        this.dialogueTimer -= dt;
        if (this.dialogueTimer <= 0 && this.ui && this.ui.hideDialogue) this.ui.hideDialogue();
      }
      for (let i = this.stormBolts.length - 1; i >= 0; i--) {
        this.stormBolts[i].life -= dt;
        if (this.stormBolts[i].life <= 0) this.stormBolts.splice(i, 1);
      }
      TB.audio.lowHpIntensity = !this.demoMode && this.mode === 'playing' && this.player.hp === 1;
      if (TB.audio.lowHpIntensity) this.triggerStory('lowHp');

      // Smooth rolling display score
      if (this.displayScore < this.score) {
        const diff = this.score - this.displayScore;
        this.displayScore += Math.max(1, diff * Math.min(1, dt * 12));
        if (this.displayScore > this.score) this.displayScore = this.score;
      }

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 1;
      }

      if (this.demoMode) {
        this._runDemoAI();
      }

      const p = this.player;
      p.update(dt, this.input, this);
      this.input.jumpPressed = false;
      this.input.dashPressed = false;
      this.input.novaPressed = false;
      this.input.bladesPressed = false;
      this.input.legionPressed = false;

      if (!this.demoMode && (!this.bossArena || !this.bossArena.active)) {
        this.hordeTimer -= dt;
        if (this.hordeTimer <= 0 && this.enemies.length < 22) {
          this.hordeTimer = Math.max(1.35, 2.5 - this.tier * 0.25);
          const spawnBaseX = this.camX + TB.W + 18;
          const packCount = Math.min(4, 2 + Math.floor(Math.random() * 3));
          for (let k = 0; k < packCount; k++) {
            const roll = Math.random();
            if (roll < 0.32) {
              this.spawnEnemy('drone', spawnBaseX + k * 28, 70 + Math.random() * 75);
            } else {
              const gRow = this.world.groundRow || 13;
              const type = roll < 0.62 ? 'goombot' : roll < 0.8 ? 'koopa' : roll < 0.92 ? 'hopper' : 'soldier';
              this.spawnEnemy(type, spawnBaseX + k * 22, (gRow - 2) * T);
            }
          }
        }
      }

      // Smooth forward camera with subtle facing look-ahead
      const desiredLook = p.facing * 20;
      this.lookAhead += (desiredLook - this.lookAhead) * Math.min(1, dt * 3.5);
      if (this.bossArena && this.bossArena.active) {
        this.camX += (this.bossArena.lockCamX - this.camX) * Math.min(1, dt * 3.8);
      } else {
        const targetCam = p.x - TB.W * 0.34 + Math.max(0, this.lookAhead * 0.45);
        if (targetCam > this.camX) {
          this.camX += (targetCam - this.camX) * Math.min(1, dt * 8.5);
        }
      }

      // Track distance meters, score ticks, biome transitions
      const curM = Math.max(0, (p.x - 48) / T);
      if (curM > this.maxMeters) {
        this.maxMeters = curM;
        const intM = Math.floor(curM);
        if (intM > this.lastScoredMeter) {
          const delta = intM - this.lastScoredMeter;
          this.lastScoredMeter = intM;
          if (!this.demoMode) this.score += delta * TB.SCORE.METER;
        }
      }

      const curCol = Math.floor(p.x / T);
      const biome = this.world.getBiomeAtCol(curCol);
      const newTier = this.world.getTierAtCol(curCol);
      if (this.maxMeters >= 50) this.triggerStory('m50');
      if (this.maxMeters >= 300) this.triggerStory('m300');
      if (this.maxMeters >= 455) this.triggerStory('preBoss');
      if (this.maxMeters >= 1000) this.triggerStory('m1000');
      if (biome.id !== this.lastBiomeId) {
        this.lastBiomeId = biome.id;
        this.biomeName = biome.name;
        this.tier = newTier;
        if (!this.demoMode && !this.bossArena) {
          TB.audio.setSong(biome.musicKey);
          TB.audio.playThunder();
          this.showBanner(biome.name, 'Rank ' + biome.rank + ' Gate', biome.accent, 2.5);
          TB.audio.playMilestone();
          if (biome.id === 'jungle') this.triggerStory('crypt');
          else if (biome.id === 'sunset') this.triggerStory('spire');
          else if (biome.id === 'foundry') this.triggerStory('conduit');
          else if (biome.id === 'volcano') this.triggerStory('throne');
        }
      } else {
        this.tier = newTier;
      }

      // Trigger Boss Arena
      if (!this.demoMode && this.pendingBossArena && p.x >= this.pendingBossArena.triggerX) {
        const arena = this.pendingBossArena;
        this.pendingBossArena = null;
        this.bossArena = { ...arena, active: true };
        this.boss = new TB.Boss(arena, this.getDiffConfig());
        TB.audio.setSong('boss');
        TB.audio.playBossWarning();
        TB.audio.playThunder();
        this.spawnStormBolt(this.camX + TB.W * 0.72, 0, TB.H - 18, '#b78eff');
        this.showBanner(this.boss.name, 'Sovereign Threat', '#f08675', 2.6);
        this.triggerStory('bossStart');
      }

      // Boost Ring Gates
      for (const rg of this.world.ringGates) {
        if (!rg.passed) {
          const dx = p.x + p.w / 2 - rg.x;
          const dy = p.y + p.h / 2 - rg.y;
          if (Math.abs(dx) < 12 && Math.abs(dy) < 20) {
            rg.passed = true;
            p.speedBoostTimer = 2.6;
            p.jumpsLeft = 1;
            TB.audio.playRingGate();
            this.spawnRing(rg.x, rg.y, '#7cd9f5', 26);
            this.spawnBurst(rg.x, rg.y, '#7cd9f5', 10, 88);
            this.addScore(TB.SCORE.RING_GATE, 'Surge', rg.x, rg.y - 18, '#7cd9f5', true);
            this.triggerStory('firstRing');
          }
        }
      }

      // Milestone flags
      for (const mf of this.world.milestoneFlags) {
        if (!mf.passed && p.x >= mf.x) {
          mf.passed = true;
          if (!this.demoMode) {
            TB.audio.playMilestone();
            this.spawnRing(mf.x + 3, mf.groundY - 50, '#7ae8c4', 28);
            if (this.getDiffConfig().healOnMilestone && p.hp < p.maxHp) {
              p.hp += 1;
              this.spawnFloatingText(mf.x, mf.groundY - 66, '+1 Vitality', '#7ae8c4');
            }
            this.addScore(TB.SCORE.MILESTONE_100M, mf.meters + 'm', mf.x, mf.groundY - 54, '#7ae8c4', true);
            this.spawnBurst(mf.x + 8, mf.groundY - 50, '#7cd9f5', 14, 110);
            if (mf.meters === 100) this.triggerStory('m100');
          }
        }
      }

      this.world.update(dt, this.camX, this.time);

      // Timed Lightning Spire hazard damage check
      if (!this.demoMode && !p.dashing && p.starTimer <= 0) {
        for (const sp of this.world.lightningSpires) {
          const cycle = (this.time + sp.phase) % sp.period;
          if (cycle >= sp.period - 0.34) {
            if (Math.abs(p.x + p.w / 2 - sp.x) < 9.5 && p.y + p.h > 8) {
              p.damage(this, p.x < sp.x ? -1 : 1);
            }
          }
        }
      }

      // Boss update
      if (this.boss && this.boss.alive) {
        this.boss.update(dt, this);
        const bossCrown = { x: this.boss.x + 12, y: this.boss.y - 12, w: 32, h: 18 };
        if (p.vy > 0 && p.y + p.h - p.vy * dt <= bossCrown.y + 12 && TB.aabb(p, bossCrown) && this.boss.stompCooldown <= 0) {
          this.boss.stompCooldown = 0.45;
          p.vy = this.input.jumpHeld ? TB.PHYSICS.STOMP_HIGH_BOUNCE : TB.PHYSICS.STOMP_BOUNCE;
          p.jumpsLeft = 1;
          p.flipping = true;
          p.squash(1.22, 0.78);
          this.hitstop = 0.045;
          TB.audio.playStomp(3);
          this.boss.damage(5, this);
          this.spawnRing(this.boss.x + 28, this.boss.y - 4, '#f4cf7a', 20);
          this.addScore(400, 'Stomp', this.boss.x + 24, this.boss.y - 18, '#f4cf7a', true);
        } else if (TB.aabb(p, this.boss) && this.boss.stompCooldown <= 0) {
          p.damage(this, -1);
        }
      }

      // Flying capsules
      for (let i = this.capsules.length - 1; i >= 0; i--) {
        const c = this.capsules[i];
        c.phase += dt * 4;
        c.x += c.vx * dt;
        c.y = c.baseY + Math.sin(c.phase) * 14;
        if (!c.alive || c.x < this.camX - 60) {
          this.capsules.splice(i, 1);
        }
      }

      // Player bullets (with smooth trail previous coordinates)
      for (let i = this.playerBullets.length - 1; i >= 0; i--) {
        const b = this.playerBullets[i];
        b.prevX = b.x;
        b.prevY = b.y;
        b.life -= dt;
        if (b.bounce) b.vy += 520 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        let remove = b.life <= 0 || b.x < this.camX - 30 || b.x > this.camX + TB.W + 40 || b.y < -30 || b.y > TB.H + 30;

        if (!remove) {
          const tc = Math.floor(b.x / T);
          const tr = Math.floor(b.y / T);
          const tid = this.world.getTile(tc, tr);
          if (this.world.isSolid(tid)) {
            if (b.bounce && b.bounces > 0) {
              b.bounces--;
              b.vy = -175;
              b.y = tr * T - 2;
              this.spawnBurst(b.x, b.y, '#f0995b', 3, 48);
            } else {
              if (tid === TID.BARREL || tid === TID.QBLOCK || tid === TID.CRATE || (tid === TID.BRICK && (b.weapon === 'LASER' || b.weapon === 'FIRE'))) {
                this.bumpBlock(tc, tr, b.weapon === 'LASER' || b.weapon === 'FIRE' ? 'heavy' : 'shot');
              } else {
                this.spawnBurst(b.x, b.y, '#fae4a6', 2, 42);
              }
              remove = true;
            }
          }
        }

        if (!remove) {
          for (const c of this.capsules) {
            if (c.alive && b.x > c.x - 4 && b.x < c.x + c.w + 4 && b.y > c.y - 4 && b.y < c.y + c.h + 4) {
              c.alive = false;
              const drops = ['SPREAD', 'LASER', 'RAPID', 'FIRE', 'SHIELD', 'STAR', 'NOVA'];
              const pick = drops[Math.floor(Math.random() * drops.length)];
              this.spawnPowerup(pick, c.x + 2, c.y, false);
              TB.audio.playExplosion(false);
              this.spawnRing(c.x + 9, c.y + 5, '#f4cf7a', 18);
              this.spawnBurst(c.x + 9, c.y + 5, '#f4cf7a', 9, 88);
              this.addScore(250, 'Supply Pod', c.x + 8, c.y - 8, '#88cfe0', true);
              if (!b.pierce) remove = true;
              break;
            }
          }
        }

        if (!remove && this.boss && this.boss.alive) {
          if (b.x > this.boss.x - 4 && b.x < this.boss.x + this.boss.w + 4 && b.y > this.boss.y - 10 && b.y < this.boss.y + this.boss.h) {
            this.boss.damage(b.damage, this);
            this.spawnBurst(b.x, b.y, '#f4cf7a', 3, 55);
            if (!b.pierce) remove = true;
          }
        }

        if (!remove) {
          for (const e of this.enemies) {
            if (!e.alive) continue;
            if (b.x + b.r > e.x && b.x - b.r < e.x + e.w && b.y + b.r > e.y && b.y - b.r < e.y + e.h) {
              if (e.type === 'koopa' && e.shell) {
                e.vx = (b.vx >= 0 ? 1 : -1) * 210;
                e.shellCooldown = 0.25;
                TB.audio.playShellKick();
                if (!b.pierce) remove = true;
                break;
              }
              const hittingFront = e.shielded && ((e.dir < 0 && b.vx > 0) || (e.dir > 0 && b.vx < 0));
              if (hittingFront && b.weapon !== 'LASER' && b.weapon !== 'FIRE') {
                this.spawnBurst(b.x, b.y, '#88cfe0', 4, 75);
                TB.audio.playHit();
                remove = true;
                break;
              }

              e.hp -= b.damage;
              e.hitFlash = 0.085;
              if (e.hp <= 0) {
                this.killEnemy(e, false);
              } else {
                TB.audio.playHit();
                this.spawnBurst(b.x, b.y, '#fff3cd', 3, 48);
              }
              if (!b.pierce) {
                remove = true;
                break;
              }
            }
          }
        }

        if (remove) this.playerBullets.splice(i, 1);
      }

      // Enemy bullets (now blocked cleanly by solid walls, pillars & bunkers!)
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const b = this.enemyBullets[i];
        b.prevX = b.x;
        b.prevY = b.y;
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.life <= 0 || b.x < this.camX - 24 || b.x > this.camX + TB.W + 24 || b.y < -20 || b.y > TB.H + 20) {
          this.enemyBullets.splice(i, 1);
          continue;
        }
        const btc = Math.floor(b.x / T);
        const btr = Math.floor(b.y / T);
        if (this.world.isSolid(this.world.getTile(btc, btr))) {
          this.spawnBurst(b.x, b.y, b.color, 3, 45);
          this.enemyBullets.splice(i, 1);
          continue;
        }
        const dist = Math.hypot(b.x - (p.x + p.w / 2), b.y - (p.y + p.h / 2));
        if (dist < b.r + (p.crouching ? 5 : 6.2)) {
          if (p.starTimer > 0 || p.dashing) {
            if (p.starTimer > 0) this.spawnBurst(b.x, b.y, '#f4cf7a', 4, 50);
            else continue;
          } else {
            p.damage(this, Math.sign(b.vx) || -1);
          }
          this.enemyBullets.splice(i, 1);
        }
      }

      // Enemies & stomp/kick collisions
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        TB.updateEnemy(e, dt, this);
        if (!e.alive || e.x < this.camX - 180) {
          this.enemies.splice(i, 1);
          continue;
        }

        if (TB.aabb(p, e)) {
          if (p.dashing) {
            p.dashCooldown = Math.max(0.06, p.dashCooldown * 0.45);
            this.killEnemy(e, true);
            this.spawnFloatingText(e.x + 6, e.y - 12, 'BLITZ', '#7cd9f5');
            continue;
          }
          if (p.starTimer > 0) {
            this.killEnemy(e, true);
            continue;
          }
          if (e.type === 'koopa' && e.shell && Math.abs(e.vx) < 20) {
            if (e.shellCooldown <= 0) {
              e.vx = (p.x + p.w / 2 <= e.x + e.w / 2 ? 1 : -1) * 215;
              e.shellCooldown = 0.25;
              TB.audio.playShellKick();
              this.addScore(150, 'Kick', e.x + 6, e.y - 6, '#88d4a2', true);
            }
            continue;
          }
          const prevBot = p.y + p.h - p.vy * dt;
          if (e.stompable && p.vy > 0 && prevBot <= e.y + e.h * 0.58) {
            p.vy = this.input.jumpHeld ? TB.PHYSICS.STOMP_HIGH_BOUNCE : TB.PHYSICS.STOMP_BOUNCE;
            p.jumpsLeft = 1;
            p.flipping = true;
            p.squash(1.24, 0.78);
            p.stompCombo = Math.min(6, p.stompCombo + 1);
            this.hitstop = 0.04;
            TB.audio.playStomp(p.stompCombo);
            this.spawnRing(e.x + e.w / 2, e.y + 4, '#f5ebd1', 15);

            if (e.type === 'koopa' && !e.shell) {
              e.shell = true;
              e.h = 13;
              e.y += 6;
              e.vx = 0;
              e.shellCooldown = 0.2;
              this.addScore(TB.SCORE.STOMP_BASE * p.stompCombo, 'Shell', e.x + 6, e.y - 6, '#88d4a2', true);
            } else {
              e.alive = false;
              this.kills++;
              this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#f4cf7a', 9, 88);
              const bonus = TB.SCORE.STOMP_BASE * Math.pow(2, Math.min(4, p.stompCombo - 1));
              this.addScore(bonus, p.stompCombo >= 2 ? 'Stomp x' + p.stompCombo : 'Stomp', e.x + 6, e.y - 8, '#88d4a2', true);
              if (p.stompCombo >= 5) {
                p.hp = Math.min(p.maxHp + 1, p.hp + 1);
                TB.audio.playOneUp();
                this.spawnFloatingText(p.x + 6, p.y - 18, 'Chain +1 Heart', '#88d4a2');
              }
            }
          } else if (!(e.type === 'koopa' && e.shell && e.shellCooldown > 0) && !p.dashing) {
            p.damage(this, p.x < e.x ? -1 : 1);
          }
        }
      }

      // Pickups
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const pk = this.pickups[i];
        if (pk.life !== undefined) {
          pk.life -= dt;
          if (pk.life <= 0) {
            this.pickups.splice(i, 1);
            continue;
          }
        }
        if (pk.gravity) {
          pk.vy = Math.min(260, pk.vy + 460 * dt);
          pk.x += pk.vx * dt;
          pk.y += pk.vy * dt;
          const footR = Math.floor((pk.y + pk.h) / T);
          const midC = Math.floor((pk.x + pk.w / 2) / T);
          const tid = this.world.getTile(midC, footR);
          if (this.world.isSolid(tid) || this.world.isOneWay(tid)) {
            if (pk.vy > 0) {
              pk.y = footR * T - pk.h;
              pk.vy = Math.abs(pk.vy) > 55 ? -pk.vy * 0.45 : 0;
              if (pk.kind === 'coin' || pk.kind === 'star_coin') pk.vx *= 0.8;
            }
          }
        }

        if (pk.kind === 'coin' || pk.kind === 'star_coin') {
          const dx = p.x + p.w / 2 - (pk.x + pk.w / 2);
          const dy = p.y + p.h / 2 - (pk.y + pk.h / 2);
          const dist = Math.hypot(dx, dy);
          if (dist < 40 && dist > 1) {
            pk.x += (dx / dist) * 155 * dt;
            pk.y += (dy / dist) * 155 * dt;
          }
        }

        if (TB.aabb(p, pk)) {
          if (pk.kind === 'coin') {
            this.coins++;
            TB.audio.playCoin(false);
            this.addScore(TB.SCORE.COIN, '', pk.x + 5, pk.y, '#f4cf7a', true);
            this.spawnBurst(pk.x + 5, pk.y + 5, '#f6d88a', 4, 50);
          } else if (pk.kind === 'star_coin') {
            this.coins += 5;
            TB.audio.playCoin(true);
            this.spawnRing(pk.x + 7, pk.y + 6, '#b78eff', 18);
            this.addScore(TB.SCORE.STAR_COIN, 'Gate Core', pk.x + 7, pk.y - 6, '#e2d1ff', true);
            this.spawnBurst(pk.x + 7, pk.y + 6, '#b78eff', 9, 88);
          } else if (pk.kind === 'SHIELD') {
            p.shield = true;
            TB.audio.playPowerup();
            this.spawnRing(p.x + 6, p.y + 10, '#7cd9f5', 20);
            this.addScore(TB.SCORE.POWERUP, 'Aegis Veil', pk.x + 7, pk.y - 6, '#7cd9f5', false);
          } else if (pk.kind === 'STAR') {
            p.starTimer = 8.0;
            TB.audio.playOneUp();
            TB.audio.playThunder();
            this.spawnRing(p.x + 6, p.y + 10, '#b78eff', 28);
            this.spawnStormBolt(p.x + 6, 0, p.y + 20, '#b78eff');
            this.addScore(TB.SCORE.POWERUP, 'Awakened', pk.x + 7, pk.y - 6, '#d9c2ff', false);
          } else if (pk.kind === 'ONEUP') {
            p.hp = Math.min(p.maxHp + 2, p.hp + 1);
            TB.audio.playOneUp();
            this.addScore(TB.SCORE.POWERUP, '+1 Vitality', pk.x + 7, pk.y - 6, '#7ae8c4', false);
          } else if (pk.kind === 'NOVA') {
            p.novas = Math.min(4, p.novas + 1);
            TB.audio.playPowerup();
            this.addScore(TB.SCORE.POWERUP, '+1 Stormsurge', pk.x + 7, pk.y - 6, '#c9b3ed', false);
          } else if (TB.WEAPONS[pk.kind]) {
            p.giveWeapon(pk.kind);
            TB.audio.playPowerup();
            this.addScore(TB.SCORE.POWERUP, TB.WEAPONS[pk.kind].name, pk.x + 7, pk.y - 6, TB.WEAPONS[pk.kind].color, false);
          }
          this.pickups.splice(i, 1);
          continue;
        }

        if (pk.x < this.camX - 160 || pk.y > TB.H + 40) this.pickups.splice(i, 1);
      }

      // Expanding rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        rg.life -= dt;
        if (rg.life <= 0) {
          this.rings.splice(i, 1);
          continue;
        }
        const t = 1 - rg.life / rg.maxLife;
        rg.r = 3 + (rg.maxR - 3) * (1 - Math.pow(1 - t, 3));
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        if (pt.gravity) pt.vy += 350 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }

      for (let i = this.chainArcs.length - 1; i >= 0; i--) {
        this.chainArcs[i].life -= dt;
        if (this.chainArcs[i].life <= 0) this.chainArcs.splice(i, 1);
      }

      for (let i = this.homingBlades.length - 1; i >= 0; i--) {
        const b = this.homingBlades[i];
        b.life -= dt;
        if (b.life <= 0) { this.homingBlades.splice(i, 1); continue; }
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 6) b.trail.shift();

        let target = null;
        let bestD = 320;
        for (const e of this.enemies) {
          if (!e.alive || e.x < this.camX - 30 || e.x > this.camX + TB.W + 60) continue;
          const d = Math.hypot(e.x + e.w / 2 - b.x, e.y + e.h / 2 - b.y);
          if (d < bestD) { bestD = d; target = { x: e.x + e.w / 2, y: e.y + e.h / 2 }; }
        }
        if (!target && this.boss && this.boss.alive) {
          target = { x: this.boss.x + 28, y: this.boss.y + 26 };
        }
        if (target) {
          const desiredA = Math.atan2(target.y - b.y, target.x - b.x);
          b.vx += (Math.cos(desiredA) * b.speed - b.vx) * Math.min(1, dt * 11);
          b.vy += (Math.sin(desiredA) * b.speed - b.vy) * Math.min(1, dt * 11);
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        let hit = false;
        if (this.boss && this.boss.alive && b.x > this.boss.x && b.x < this.boss.x + this.boss.w && b.y > this.boss.y && b.y < this.boss.y + this.boss.h) {
          this.boss.damage(b.damage, this);
          this.spawnBurst(b.x, b.y, '#b78eff', 4, 70);
          hit = true;
        }
        if (!hit) {
          for (const e of this.enemies) {
            if (!e.alive) continue;
            if (b.x > e.x - 5 && b.x < e.x + e.w + 5 && b.y > e.y - 5 && b.y < e.y + e.h + 5) {
              e.hp -= b.damage;
              e.hitFlash = 0.08;
              if (e.hp <= 0) this.killEnemy(e, true);
              else this.spawnBurst(b.x, b.y, '#7cd9f5', 3, 60);
              hit = true;
              break;
            }
          }
        }
        if (hit) this.homingBlades.splice(i, 1);
      }

      for (let i = this.shadowLegion.length - 1; i >= 0; i--) {
        const k = this.shadowLegion[i];
        k.life -= dt;
        k.x += k.vx * dt;
        if (k.life <= 0) { this.shadowLegion.splice(i, 1); continue; }
        for (const e of this.enemies) {
          if (!e.alive || k.hitSet.has(e)) continue;
          if (Math.abs((e.x + e.w / 2) - (k.x + k.w / 2)) < 26 && Math.abs((e.y + e.h / 2) - (k.y + k.h / 2)) < 38) {
            k.hitSet.add(e);
            this.killEnemy(e, true);
          }
        }
        if (this.boss && this.boss.alive && !k.hitSet.has(this.boss) && TB.aabb(k, this.boss)) {
          k.hitSet.add(this.boss);
          this.boss.damage(8, this);
          this.spawnBurst(this.boss.x + 28, this.boss.y + 26, '#b78eff', 8, 100);
        }
        for (let bi = this.enemyBullets.length - 1; bi >= 0; bi--) {
          const eb = this.enemyBullets[bi];
          if (Math.abs(eb.x - (k.x + 8)) < 20 && Math.abs(eb.y - (k.y + 14)) < 26) {
            this.enemyBullets.splice(bi, 1);
          }
        }
      }

      for (let i = this.groundWaves.length - 1; i >= 0; i--) {
        const wv = this.groundWaves[i];
        wv.life -= dt;
        wv.x += wv.vx * dt;
        if (wv.life <= 0) { this.groundWaves.splice(i, 1); continue; }
        for (const e of this.enemies) {
          if (!e.alive || wv.hitSet.has(e)) continue;
          if (Math.abs(e.x + e.w / 2 - wv.x) < 18 && Math.abs(e.y + e.h - wv.y) < 36) {
            wv.hitSet.add(e);
            this.killEnemy(e, true);
          }
        }
      }

      // Floating texts
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const tx = this.texts[i];
        tx.life -= dt;
        tx.y -= 22 * dt;
        if (tx.life <= 0) this.texts.splice(i, 1);
      }
    }

    render() {
      const ctx = this.ctx;
      ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);

      // Dedicated Animated Opening Cutscene!
      if (this.mode === 'intro') {
        TB.drawIntroCutscene(ctx, this.introTime, this.introDuration);
        return;
      }

      const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 1.6 : 0;
      const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 1.6 : 0;
      const biome = this.world.getBlendedBiomeAtCol((this.camX + TB.W * 0.4) / T);

      ctx.fillStyle = biome.skyTop;
      ctx.fillRect(0, 0, TB.W, TB.H);

      ctx.save();
      ctx.translate(sx, sy + (this.offsetY || 0));

      TB.drawBackground(ctx, biome, this.camX, this.time, this.atmQuality);
      TB.drawPitHazard(ctx, biome, this.camX, this.time);
      this.world.draw(ctx, this.camX, this.time);

      // Soft contact shadows underneath grounded actors!
      if (this.player.alive) {
        const p = this.player;
        const shY = this.world.findShadowY(p.x + p.w / 2, p.y + p.h - 2, 72);
        if (shY !== null) TB.drawContactShadow(ctx, p.x - this.camX + p.w / 2, shY, 8.5, shY - (p.y + p.h));
      }
      for (const e of this.enemies) {
        if (e.type === 'piranha' || e.x < this.camX - 24 || e.x > this.camX + TB.W + 24) continue;
        const shY = this.world.findShadowY(e.x + e.w / 2, e.y + e.h - 2, 48);
        if (shY !== null) TB.drawContactShadow(ctx, e.x - this.camX + e.w / 2, shY, e.w * 0.52, shY - (e.y + e.h));
      }

      // Pickups & capsules
      for (const pk of this.pickups) TB.drawPickup(ctx, pk, this.camX, this.time);
      for (const c of this.capsules) TB.drawCapsule(ctx, c, this.camX, this.time);

      // Enemies & Boss
      for (const e of this.enemies) TB.drawEnemy(ctx, e, this.camX, this.time, this.player, this.world);
      if (this.boss && this.boss.alive) TB.drawBoss(ctx, this.boss, this.camX, this.time);

      // Player
      if (this.player.alive) {
        TB.drawPlayer(ctx, this.player, this.camX, this.time);
        if (this.input.mouseActive && this.input.mouseWorld && !this.demoMode) {
          TB.drawAimReticle(ctx, this.player, this.camX, this.input.mouseWorld);
        }
      }

      for (const k of this.shadowLegion) TB.drawShadowKnight(ctx, k, this.camX, this.time);
      for (const b of this.homingBlades) TB.drawHomingBlade(ctx, b, this.camX);
      for (const wv of this.groundWaves) TB.drawGroundWave(ctx, wv, this.camX);
      for (const ca of this.chainArcs) {
        ctx.save();
        ctx.globalAlpha = TB.clamp(ca.life / ca.maxLife, 0, 1);
        TB.drawLightning(ctx, ca.x1 - this.camX, ca.y1, ca.x2 - this.camX, ca.y2, ca.color, 1.5, 5, 7, ca.seed + this.time * 24);
        ctx.restore();
      }

      // Luminous tapered player bullets
      ctx.save();
      ctx.lineCap = 'round';
      for (const b of this.playerBullets) {
        const bx = b.x - this.camX;
        const px = b.prevX - this.camX;
        // Soft outer trail glow
        ctx.strokeStyle = b.glow || 'rgba(248, 213, 126, 0.3)';
        ctx.lineWidth = b.weapon === 'LASER' ? 5.2 : b.r * 2.2;
        ctx.beginPath();
        ctx.moveTo(px - (b.x - b.prevX) * (b.weapon === 'LASER' ? 2.4 : 0.8), b.prevY - (b.y - b.prevY) * (b.weapon === 'LASER' ? 2.4 : 0.8));
        ctx.lineTo(bx, b.y);
        ctx.stroke();

        // Crisp colored streak
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.weapon === 'LASER' ? 2.6 : b.r * 1.35;
        ctx.beginPath();
        ctx.moveTo(px, b.prevY);
        ctx.lineTo(bx, b.y);
        ctx.stroke();

        // Bright core tip
        ctx.fillStyle = b.core;
        ctx.beginPath();
        ctx.arc(bx, b.y, b.weapon === 'LASER' ? 1.5 : b.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Enemy bullets (clear, readable, calm dark rim + soft core)
      for (const b of this.enemyBullets) {
        const bx = b.x - this.camX;
        ctx.fillStyle = 'rgba(26, 22, 28, 0.55)';
        ctx.beginPath();
        ctx.arc(bx, b.y, b.r + 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff9f0';
        ctx.beginPath();
        ctx.arc(bx - 0.4, b.y - 0.4, b.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft expanding shockwave rings
      for (const rg of this.rings) {
        ctx.save();
        ctx.globalAlpha = TB.clamp(rg.life / rg.maxLife, 0, 1) * 0.72;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 1.6 * (rg.life / rg.maxLife) + 0.5;
        ctx.beginPath();
        ctx.arc(rg.x - this.camX, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Particles (soft rounded puffs & sparks)
      for (const pt of this.particles) {
        const a = TB.clamp(pt.life / pt.maxLife, 0, 1);
        ctx.globalAlpha = pt.soft ? a * 0.65 : a;
        ctx.fillStyle = pt.color;
        if (pt.soft) {
          ctx.beginPath();
          ctx.arc(pt.x - this.camX, pt.y, pt.size * (0.7 + 0.5 * (1 - a)), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(pt.x - this.camX - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        }
      }
      ctx.globalAlpha = 1;

      // Nova Pulse wave
      if (this.novaWave) {
        ctx.save();
        ctx.strokeStyle = 'rgba(124, 217, 245, 0.88)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(this.novaWave.x - this.camX, this.novaWave.y, this.novaWave.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(183, 142, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.novaWave.x - this.camX, this.novaWave.y, Math.max(1, this.novaWave.r - 5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Dramatic vertical lightning storm bolts!
      for (const sb of this.stormBolts) {
        ctx.save();
        ctx.globalAlpha = TB.clamp(sb.life / sb.maxLife, 0, 1);
        TB.drawLightning(ctx, sb.x - this.camX, sb.y1, sb.x - this.camX + (Math.sin(sb.seed) * 18), sb.y2, sb.color, 2.2, 8, 12, sb.seed + this.time * 18);
        ctx.restore();
      }

      // Clean floating score callouts
      ctx.font = '600 7.5px "Outfit", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const tx of this.texts) {
        const a = TB.clamp(tx.life / (tx.maxLife * 0.65), 0, 1);
        ctx.globalAlpha = a;
        const px = tx.x - this.camX;
        ctx.fillStyle = 'rgba(16, 18, 26, 0.55)';
        ctx.fillText(tx.text, px + 0.6, tx.y + 0.8);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.text, px, tx.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // Gentle optical vignette (eye-easy focus, zero harsh scanlines!)
      if (this.atmQuality) {
        const vig = ctx.createRadialGradient(TB.W / 2, TB.H / 2, TB.H * 0.36, TB.W / 2, TB.H / 2, TB.W * 0.66);
        vig.addColorStop(0, 'rgba(10, 14, 24, 0)');
        vig.addColorStop(1, 'rgba(10, 14, 24, 0.24)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, TB.W, TB.H);
      }

      // Soft impact flash
      if (this.flashAlpha > 0) {
        ctx.fillStyle = 'rgba(255, 250, 238, ' + (this.flashAlpha * 0.7).toFixed(3) + ')';
        ctx.fillRect(0, 0, TB.W, TB.H);
      }

      // Minimal floating zone / event toast banner (fades cleanly in & out)
      if (this.banner && !this.demoMode) {
        const b = this.banner;
        const fadeIn = Math.min(1, (b.maxTimer - b.timer) / 0.25);
        const fadeOut = Math.min(1, b.timer / 0.45);
        const alpha = Math.min(fadeIn, fadeOut);
        ctx.save();
        ctx.globalAlpha = alpha;
        const bw = Math.max(128, b.text.length * 9.5 + 32);
        const bh = b.sub ? 30 : 21;
        const bx = (TB.W - bw) / 2;
        const by = 46 - (1 - fadeIn) * 6;
        ctx.fillStyle = 'rgba(13, 17, 29, 0.84)';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 10) : ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.strokeStyle = TB.hexRgba(b.color, 0.45);
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 9.5px "Outfit", system-ui, sans-serif';
        ctx.fillStyle = b.color;
        ctx.fillText(b.text, TB.W / 2, by + (b.sub ? 11.5 : bh / 2));
        if (b.sub) {
          ctx.font = '500 6.5px "Outfit", system-ui, sans-serif';
          ctx.fillStyle = 'rgba(241, 245, 249, 0.8)';
          ctx.fillText(b.sub, TB.W / 2, by + 22);
        }
        ctx.restore();
      }
    }
  }

  TB.Game = Game;
})();
