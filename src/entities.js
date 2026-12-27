(function () {
  const TB = (window.TB = window.TB || {});
  const T = TB.TILE;
  const TID = TB.TILE_ID;
  const P = TB.PHYSICS;

  class Player {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.w = 12;
      this.h = 20;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.aimX = 1;
      this.aimY = 0;
      this.onGround = false;
      this.crouching = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.jumpsLeft = 2;
      this.dropTimer = 0;
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.dashing = false;
      this.dashDir = 1;
      this.slamming = false;
      this.bladeStormCd = 0;
      this.legionCd = 0;
      this.speedBoostTimer = 0;
      this.flipping = false;
      this.flipAngle = 0;
      this.runAnim = 0;
      this.muzzleFlash = 0;
      this.recoil = 0;
      this.fireTimer = 0;
      this.weapon = 'RIFLE';
      this.ammo = Infinity;
      this.hp = 3;
      this.maxHp = 3;
      this.shield = false;
      this.starTimer = 0;
      this.invuln = 0;
      this.novas = 1;
      this.stompCombo = 0;
      this.trail = [];
      this.ghosts = [];
      this.scaleX = 1;
      this.scaleY = 1;
      this.lastSafeX = x;
      this.lastSafeY = y;
      this.alive = true;
    }

    giveWeapon(id) {
      const def = TB.WEAPONS[id];
      if (!def) return;
      if (this.weapon === id && def.ammo !== Infinity) {
        this.ammo = Math.min(def.ammo * 2, this.ammo + Math.floor(def.ammo * 0.75));
      } else {
        this.weapon = id;
        this.ammo = def.ammo;
      }
    }

    squash(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    }

    update(dt, input, game) {
      if (!this.alive) return;
      const world = game.world;

      // Decay timers & spring-back squash/stretch
      if (this.coyote > 0) this.coyote -= dt;
      if (this.jumpBuffer > 0) this.jumpBuffer -= dt;
      if (this.dropTimer > 0) this.dropTimer -= dt;
      if (this.fireTimer > 0) this.fireTimer -= dt;
      if (this.muzzleFlash > 0) this.muzzleFlash -= dt;
      if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 11);
      if (this.invuln > 0) this.invuln -= dt;
      if (this.starTimer > 0) this.starTimer -= dt;
      if (this.dashCooldown > 0) this.dashCooldown -= dt;
      if (this.bladeStormCd > 0) this.bladeStormCd -= dt;
      if (this.legionCd > 0) this.legionCd -= dt;
      if (this.speedBoostTimer > 0) this.speedBoostTimer -= dt;

      this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 14);
      this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 14);

      // Decay ghost afterimages
      for (let i = this.ghosts.length - 1; i >= 0; i--) {
        this.ghosts[i].alpha -= dt * 4.5;
        if (this.ghosts[i].alpha <= 0) this.ghosts.splice(i, 1);
      }

      if (input.jumpPressed) {
        this.jumpBuffer = P.JUMP_BUFFER;
      }

      // Air Dash / Lethal Shadow Step!
      if (input.dashPressed && this.dashCooldown <= 0 && !this.dashing) {
        this.dashing = true;
        this.slamming = false;
        this.dashTimer = P.DASH_TIME;
        this.dashCooldown = P.DASH_COOLDOWN;
        this.dashDir = input.left ? -1 : input.right ? 1 : this.facing;
        this.facing = this.dashDir;
        this.invuln = Math.max(this.invuln, P.DASH_TIME + 0.14);
        this.vy = 0;
        this.squash(1.26, 0.78);
        TB.audio.playDash();
        game.spawnRing(this.x + this.w / 2, this.y + this.h / 2, '#9edcf0', 16);
        game.spawnStormBolt(this.x + this.w / 2, this.y - 6, this.y + this.h + 4, '#7cd9f5');
      }

      // Midair Abyssal Dive-Slam (press S / Down while airborne and not holding jump!)
      if (!this.onGround && !this.dashing && !this.slamming && input.down && !input.jumpHeld && !input.lock && this.vy > -180) {
        this.slamming = true;
        this.vy = P.SLAM_SPEED;
        this.vx *= 0.25;
        this.squash(0.76, 1.32);
        this.invuln = Math.max(this.invuln, 0.28);
      }

      // Drop through thin platforms with Down + Jump
      if (input.down && input.jumpPressed && this.onGround && !input.lock) {
        this.dropTimer = P.DROP_THROUGH_TIME;
        this.onGround = false;
        this.y += 2;
        this.vy = 42;
        this.jumpBuffer = 0;
      }

      const aimLock = !!input.lock;
      let moveX = 0;
      if (!aimLock) {
        if (input.left) moveX -= 1;
        if (input.right) moveX += 1;
      }

      // Crouch
      this.crouching = this.onGround && input.down && !this.dashing && (Math.abs(moveX) === 0 || aimLock);
      const targetH = this.crouching ? 13 : 20;
      if (this.h !== targetH) {
        this.y += this.h - targetH;
        this.h = targetH;
      }

      // Horizontal velocity (or Dash burst)
      const boostMult = (this.starTimer > 0 ? P.STAR_SPEED_MULT : 1) * (this.speedBoostTimer > 0 ? 1.2 : 1);
      const maxSpeed = P.RUN_SPEED * boostMult;

      if (this.dashing) {
        this.dashTimer -= dt;
        this.vx = this.dashDir * P.DASH_SPEED;
        this.vy = 0;
        this.ghosts.push({ x: this.x + this.w / 2, y: this.y + this.h, alpha: 0.75 });
        if (this.dashTimer <= 0) {
          this.dashing = false;
          this.vx *= 0.56;
        }
      } else if (moveX !== 0 && !this.crouching) {
        this.facing = moveX;
        const accel = this.onGround ? P.GROUND_ACCEL : P.AIR_ACCEL;
        this.vx += moveX * accel * dt;
        this.vx = TB.clamp(this.vx, -maxSpeed, maxSpeed);
      } else {
        const decel = this.onGround ? P.GROUND_DECEL : P.AIR_DECEL;
        if (Math.abs(this.vx) <= decel * dt) this.vx = 0;
        else this.vx -= Math.sign(this.vx) * decel * dt;
      }

      // Update aiming vector
      if (input.mouseActive && input.mouseWorld) {
        const dx = input.mouseWorld.x - (this.x + this.w / 2);
        const dy = input.mouseWorld.y - (this.y + this.h / 2 - 2);
        const len = Math.hypot(dx, dy) || 1;
        this.aimX = dx / len;
        this.aimY = dy / len;
        this.facing = dx >= 0 ? 1 : -1;
      } else {
        let ax = 0;
        let ay = 0;
        if (input.left) ax -= 1;
        if (input.right) ax += 1;
        if (input.up) ay -= 1;
        if (input.down && (!this.onGround || aimLock)) ay += 1;
        if (ax === 0 && ay === 0) ax = this.facing;
        const len = Math.hypot(ax, ay) || 1;
        this.aimX = ax / len;
        this.aimY = ay / len;
        if (ax !== 0) this.facing = ax > 0 ? 1 : -1;
      }

      // Jump + Crisp Double Jump!
      if (this.jumpBuffer > 0) {
        if (this.onGround || this.coyote > 0) {
          this.vy = P.JUMP_VEL;
          this.onGround = false;
          this.coyote = 0;
          this.jumpBuffer = 0;
          this.jumpsLeft = 1;
          this.dashing = false;
          this.flipping = false;
          this.squash(0.84, 1.2);
          TB.audio.playJump(false);
          game.spawnDust(this.x + this.w / 2, this.y + this.h, 5);
        } else if (this.jumpsLeft > 0) {
          this.vy = P.DOUBLE_JUMP_VEL;
          this.jumpBuffer = 0;
          this.jumpsLeft = 0;
          this.dashing = false;
          this.flipping = true;
          this.flipAngle = 0;
          this.squash(0.82, 1.18);
          TB.audio.playJump(true);
          game.spawnRing(this.x + this.w / 2, this.y + this.h - 2, '#f5ebd1', 11);
        }
      }

      // Variable jump height cut
      if (!input.jumpHeld && !this.dashing && this.vy < -80) {
        this.vy *= Math.pow(P.JUMP_CUT, dt * 8);
      }

      // Apply gravity (or serene updraft lift!)
      if (!this.dashing) {
        let inUpdraft = false;
        const pcx = this.x + this.w / 2;
        const pcy = this.y + this.h / 2;
        for (const u of world.updrafts) {
          if (pcx >= u.x && pcx <= u.x + u.w && pcy >= u.y && pcy <= u.y + u.h) {
            inUpdraft = true;
            break;
          }
        }
        if (inUpdraft) {
          this.vy = Math.max(P.UPDRAFT_MAX_RISE, this.vy + P.UPDRAFT_ACCEL * dt);
          this.jumpsLeft = 1;
        } else {
          const grav = this.vy < 0 ? P.GRAVITY : P.FALL_GRAVITY;
          this.vy = Math.min(P.MAX_FALL, this.vy + grav * dt);
        }
      }

      // Move X & resolve tile collisions
      this.x += this.vx * dt;
      const minX = game.camX + 4;
      if (this.x < minX) {
        this.x = minX;
        if (this.vx < 0) this.vx = 0;
      }
      if (game.bossArena && game.bossArena.active) {
        const maxX = game.bossArena.arenaRight - this.w;
        if (this.x > maxX) {
          this.x = maxX;
          if (this.vx > 0) this.vx = 0;
        }
      }
      this._collideX(world);

      // Move Y & resolve tile collisions
      const prevBottom = this.y + this.h;
      const prevVy = this.vy;
      this.y += this.vy * dt;
      const wasOnGround = this.onGround;
      this.onGround = false;
      this._collideY(world, prevBottom, game);

      // Carry on moving lifts
      for (const mp of world.movingPlatforms) {
        if (
          this.vy >= 0 &&
          this.dropTimer <= 0 &&
          this.x + this.w > mp.x + 1 &&
          this.x < mp.x + mp.w - 1 &&
          prevBottom <= mp.y + 6 &&
          this.y + this.h >= mp.y - 1
        ) {
          this.y = mp.y - this.h;
          this.vy = 0;
          this.onGround = true;
          this.x += mp.dx;
        }
      }

      // Ground state transitions + landing squash + ABYSSAL DIVE-SLAM impact!
      if (this.onGround) {
        if (this.slamming) {
          this.slamming = false;
          this.squash(1.42, 0.68);
          game.triggerDiveSlam(this.x + this.w / 2, this.y + this.h);
        } else if (!wasOnGround && prevVy > 70) {
          this.squash(1.2, 0.82);
          game.spawnDust(this.x + this.w / 2, this.y + this.h, 5);
        }
        this.coyote = P.COYOTE_TIME;
        this.jumpsLeft = 2;
        this.flipping = false;
        this.stompCombo = 0;
        const footC = Math.floor((this.x + this.w / 2) / T);
        const footR = Math.floor((this.y + this.h + 2) / T);
        if (world.isSolid(world.getTile(footC, footR))) {
          this.lastSafeX = this.x;
          this.lastSafeY = this.y;
        }
      } else if (this.flipping) {
        this.flipAngle += dt * 13.5;
      }

      // Shooting
      if (input.shootHeld && this.fireTimer <= 0) {
        this.shoot(game);
      }

      // Nova Bomb / Stormsurge!
      if (input.novaPressed && this.novas > 0) {
        game.triggerNova();
      }

      // Blade Tempest (R / U): 9 Homing Spectral Daggers!
      if (input.bladesPressed && this.bladeStormCd <= 0) {
        this.bladeStormCd = P.BLADE_STORM_CD;
        game.triggerBladeStorm();
      }

      // Shadow Legion (V / H): "Arise" — 3 Charging Shadow Knights!
      if (input.legionPressed && this.legionCd <= 0) {
        this.legionCd = P.LEGION_CD;
        game.triggerShadowLegion();
      }

      // Running cycle animation
      if (this.onGround && Math.abs(this.vx) > 10) {
        this.runAnim += dt * (Math.abs(this.vx) / 110);
      } else {
        this.runAnim = 0;
      }

      // Flowing silky scarf ribbon
      const headX = this.x + this.w / 2 - this.facing * 3.5;
      const headY = this.y + (this.crouching ? 5 : 4.5);
      this.trail.unshift({ x: headX, y: headY });
      if (this.trail.length > 8) this.trail.pop();
      for (let i = 1; i < this.trail.length; i++) {
        this.trail[i].x -= this.facing * 52 * dt;
        this.trail[i].y += Math.sin(game.time * 16 + i * 0.9) * 16 * dt;
      }

      if (this.y > TB.H + 22) {
        this._handlePitFall(game);
      }
    }

    _handlePitFall(game) {
      if (game.demoMode) {
        this.y = 80;
        this.vy = -220;
        return;
      }
      if (this.starTimer > 0) {
        this.vy = P.PIT_RESCUE_VEL;
        this.y = TB.H - 12;
        TB.audio.playSpring();
        return;
      }
      if (this.hp > 1) {
        this.hp -= 1;
        game.combo = 1;
        game.comboTimer = 0;
        this.invuln = 2.0;
        this.vy = P.PIT_RESCUE_VEL;
        this.y = TB.H - 8;
        this.jumpsLeft = 1;
        this.x = Math.max(game.camX + 24, Math.min(this.x, game.camX + TB.W - 40));
        TB.audio.playHurt();
        game.addShake(4.5);
        game.spawnFloatingText(this.x, TB.H - 42, 'RESCUED', '#f08a7a');
      } else {
        this.hp = 0;
        this.alive = false;
        game.onPlayerDeath();
      }
    }

    _collideX(world) {
      const topR = Math.floor((this.y + 2) / T);
      const botR = Math.floor((this.y + this.h - 2) / T);
      if (this.vx > 0) {
        const rightC = Math.floor((this.x + this.w) / T);
        for (let r = topR; r <= botR; r++) {
          if (world.isSolid(world.getTile(rightC, r))) {
            this.x = rightC * T - this.w;
            this.vx = 0;
            break;
          }
        }
      } else if (this.vx < 0) {
        const leftC = Math.floor(this.x / T);
        for (let r = topR; r <= botR; r++) {
          if (world.isSolid(world.getTile(leftC, r))) {
            this.x = (leftC + 1) * T;
            this.vx = 0;
            break;
          }
        }
      }
    }

    _collideY(world, prevBottom, game) {
      const leftC = Math.floor((this.x + 1.5) / T);
      const rightC = Math.floor((this.x + this.w - 1.5) / T);

      if (this.vy >= 0) {
        const footR = Math.floor((this.y + this.h) / T);
        for (let c = leftC; c <= rightC; c++) {
          const id = world.getTile(c, footR);
          if (id === TID.SPRING) {
            const meta = world.getMeta(c, footR);
            if (meta) meta.comp = 1;
            this.y = footR * T - this.h;
            this.vy = P.SPRING_VEL;
            this.onGround = false;
            this.jumpsLeft = 1;
            this.flipping = true;
            this.squash(0.8, 1.28);
            TB.audio.playSpring();
            game.spawnRing(c * T + 8, footR * T + 4, '#f8d57e', 14);
            game.spawnBurst(c * T + 8, footR * T + 4, '#f8d57e', 5, 70);
            return;
          }
          if (world.isSolid(id)) {
            this.y = footR * T - this.h;
            this.vy = 0;
            this.onGround = true;
            return;
          }
          if (world.isOneWay(id) && this.dropTimer <= 0) {
            const platTop = footR * T;
            if (prevBottom <= platTop + 6) {
              this.y = platTop - this.h;
              this.vy = 0;
              this.onGround = true;
              if (id === TID.CRUMBLE) {
                const meta = world.getMeta(c, footR);
                if (meta && meta.crumbleTimer < 0) meta.crumbleTimer = 0.52;
              }
              return;
            }
          }
        }
      } else {
        const headR = Math.floor(this.y / T);
        for (let c = leftC; c <= rightC; c++) {
          const id = world.getTile(c, headR);
          if (world.isSolid(id)) {
            this.y = (headR + 1) * T;
            this.vy = 20;
            game.bumpBlock(c, headR, 'head');
            return;
          }
        }
      }
    }

    shoot(game) {
      const def = TB.WEAPONS[this.weapon] || TB.WEAPONS.RIFLE;
      this.fireTimer = def.fireRate;
      this.muzzleFlash = 0.065;
      this.recoil = 1;

      const ox = this.x + this.w / 2 + this.aimX * 10;
      const oy = this.y + (this.crouching ? 5.5 : 8.5) + this.aimY * 10;
      const baseAngle = Math.atan2(this.aimY, this.aimX);

      // Every 3rd Fang Slash unleashes a piercing crescent twin-wave!
      this._shotCount = ((this._shotCount || 0) + 1) % 3;

      if (this.weapon === 'SPREAD') {
        const angles = [-0.36, -0.18, 0, 0.18, 0.36];
        for (const da of angles) {
          const a = baseAngle + da;
          game.playerBullets.push({
            x: ox, y: oy, prevX: ox, prevY: oy,
            vx: Math.cos(a) * def.speed,
            vy: Math.sin(a) * def.speed,
            r: def.radius,
            damage: def.damage,
            color: def.color,
            core: def.core,
            glow: def.glow,
            pierce: true,
            bounce: false,
            weapon: this.weapon,
            life: 1.25,
          });
        }
      } else if (this.weapon === 'FIRE') {
        game.playerBullets.push({
          x: ox, y: oy, prevX: ox, prevY: oy,
          vx: Math.cos(baseAngle) * def.speed,
          vy: Math.sin(baseAngle) * def.speed - 30,
          r: def.radius,
          damage: def.damage,
          color: def.color,
          core: def.core,
          glow: def.glow,
          pierce: false,
          bounce: true,
          bounces: 3,
          weapon: this.weapon,
          life: 2.0,
        });
      } else {
        const isPowerShot = this.weapon === 'RIFLE' && this._shotCount === 0;
        game.playerBullets.push({
          x: ox, y: oy, prevX: ox, prevY: oy,
          vx: Math.cos(baseAngle) * def.speed,
          vy: Math.sin(baseAngle) * def.speed,
          r: isPowerShot ? def.radius * 1.45 : def.radius,
          damage: isPowerShot ? def.damage + 1 : def.damage,
          color: isPowerShot ? '#b78eff' : def.color,
          core: def.core,
          glow: isPowerShot ? 'rgba(183, 142, 255, 0.5)' : def.glow,
          pierce: def.pierce || isPowerShot,
          bounce: false,
          weapon: isPowerShot ? 'LASER' : this.weapon,
          life: 1.35,
        });
      }

      if (!game.demoMode) {
        game.particles.push({
          x: this.x + this.w / 2,
          y: this.y + 8,
          vx: -this.facing * (30 + Math.random() * 40),
          vy: -58 - Math.random() * 36,
          size: 1.6,
          color: '#f2ca6d',
          life: 0.34,
          maxLife: 0.34,
          gravity: true,
        });
        TB.audio.playShoot(this.weapon);
        game.addShake(this.weapon === 'SPREAD' ? 1.4 : 0.55);
      }

      if (def.ammo !== Infinity) {
        this.ammo -= 1;
        if (this.ammo <= 0) {
          this.weapon = 'RIFLE';
          this.ammo = Infinity;
          game.spawnFloatingText(this.x, this.y - 10, 'FANG SLASH', '#7cd9f5');
        }
      }
    }

    damage(game, knockX) {
      if (!this.alive || this.invuln > 0 || this.starTimer > 0 || game.demoMode) return;
      if (this.shield) {
        this.shield = false;
        this.invuln = 1.15;
        TB.audio.playShieldBreak();
        game.addShake(3.8);
        game.spawnRing(this.x + this.w / 2, this.y + this.h / 2, '#9edcf0', 22);
        game.spawnBurst(this.x + this.w / 2, this.y + this.h / 2, '#9edcf0', 12, 115);
        game.spawnFloatingText(this.x, this.y - 8, 'SHIELD BREAK', '#9edcf0');
        return;
      }
      this.hp -= 1;
      this.invuln = 1.55;
      this.vy = -175;
      this.vx = (knockX || -this.facing) * 95;
      this.squash(1.2, 0.8);
      game.combo = 1;
      game.comboTimer = 0;
      game.hitstop = 0.065;
      game.addShake(5.5);
      TB.audio.playHurt();
      game.spawnBurst(this.x + this.w / 2, this.y + this.h / 2, '#f08a7a', 10, 95);
      if (this.hp <= 0) {
        this.alive = false;
        game.onPlayerDeath();
      }
    }
  }

  // ---- Enemy Factory ----
  TB.createEnemy = function (type, x, y, tier, opts) {
    opts = opts || {};
    const diff = (opts.difficulty && TB.DIFFICULTIES[opts.difficulty]) || TB.DIFFICULTIES.medium;
    const hpBoost = Math.max(0, tier - 1) + (diff.enemyHpBonus || 0);
    const e = {
      type,
      x, y,
      w: 14, h: 14,
      vx: 0, vy: 0,
      dir: -1,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      fireTimer: (1.0 + Math.random() * 1.1) * diff.enemyFireMult,
      telegraph: 0,
      angle: Math.PI,
      onGround: false,
      animSeed: Math.random() * 10,
      stompable: true,
      alive: true,
      alerted: false,
      alertTimer: 0,
    };

    switch (type) {
      case 'goombot':
        e.w = 14; e.h = 14; e.vx = -36; e.hp = 1; e.score = TB.SCORE.GOOMBOT;
        break;
      case 'koopa':
        e.w = 15; e.h = 19; e.vx = -34; e.hp = 2 + Math.floor(hpBoost / 2); e.score = TB.SCORE.KOOPA;
        e.shell = false; e.shellCooldown = 0;
        break;
      case 'soldier':
        e.w = 14; e.h = 22; e.vx = -22; e.hp = 2 + hpBoost; e.score = TB.SCORE.SOLDIER;
        break;
      case 'turret':
        e.w = 16; e.h = 16; e.vx = 0; e.hp = 3 + hpBoost; e.score = TB.SCORE.TURRET;
        e.stompable = false; e.fireTimer = 0.8 + Math.random() * 0.8;
        break;
      case 'drone':
        e.w = 16; e.h = 14; e.vx = -48; e.hp = 2 + Math.floor(hpBoost / 2); e.score = TB.SCORE.DRONE;
        e.baseY = y; e.wave = Math.random() * Math.PI * 2;
        break;
      case 'brute':
        e.w = 18; e.h = 24; e.vx = -20; e.hp = 5 + hpBoost * 2; e.score = TB.SCORE.BRUTE;
        e.shielded = true;
        break;
      case 'hopper':
        e.w = 14; e.h = 14; e.vx = -38; e.hp = 2 + Math.floor(hpBoost / 2); e.score = TB.SCORE.HOPPER;
        e.hopTimer = 0.6;
        break;
      case 'piranha':
        e.w = 14; e.h = 14; e.hp = 2 + hpBoost; e.score = TB.SCORE.PIRANHA;
        e.baseY = opts.baseY || y + 14;
        e.pipeTopY = opts.pipeTopY || y + 10;
        e.cycle = Math.random() * 4;
        e.stompable = false;
        e.stemH = 14;
        break;
    }
    e.maxHp = e.hp;
    return e;
  };

  TB.updateEnemy = function (e, dt, game) {
    if (!e.alive) return;
    const p = game.player;
    const world = game.world;
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.telegraph > 0) e.telegraph -= dt;
    if (e.shellCooldown > 0) e.shellCooldown -= dt;
    if (e.alertTimer > 0) e.alertTimer -= dt;

    if (e.x > game.camX + TB.W + 120) return;

    // Trigger crimson "!" aggro indicator when a beast spots Kaelen's distraction!
    if (!e.alerted && e.x > game.camX && e.x < game.camX + TB.W - 12 && Math.abs(e.x - p.x) < 220) {
      e.alerted = true;
      e.alertTimer = 0.85;
      if (!game.demoMode) {
        game.luredCount = (game.luredCount || 0) + 1;
      }
    }

    const diffCfg = game.getDiffConfig ? game.getDiffConfig() : TB.DIFFICULTIES.medium;
    const fMult = diffCfg.enemyFireMult || 1.0;
    const bMult = diffCfg.bulletSpeedMult || 1.0;

    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;

    if (e.type === 'piranha') {
      e.cycle += dt;
      const phase = e.cycle % 4.0;
      let offset = 0;
      if (phase < 1.2) offset = -Math.sin((phase / 1.2) * Math.PI * 0.5) * 18;
      else if (phase < 2.2) offset = -18;
      else if (phase < 3.4) offset = -18 * (1 - (phase - 2.2) / 1.2);
      e.y = e.pipeTopY + offset;
      e.stemH = Math.max(0, e.pipeTopY - e.y + 4);
      if (phase >= 1.3 && phase <= 2.1 && Math.abs(e.x - game.camX - TB.W / 2) < TB.W * 0.52) {
        const horizAligned = Math.abs(py - ey) <= 36;
        const los = horizAligned ? world.raycastLOS(ex, ey, px, ey) : { clear: false };
        if (los.clear) {
          e.fireTimer -= dt;
          if (e.fireTimer <= 0) {
            e.fireTimer = 1.55 * fMult;
            const d = px >= ex ? 1 : -1;
            game.spawnEnemyBullet(ex + d * 8, ey, d * 124 * bMult, 0, '#c08aff');
          }
        }
      }
      return;
    }

    if (e.type === 'drone') {
      e.wave += dt * 2.8;
      e.x += e.vx * dt;
      e.y = e.baseY + Math.sin(e.wave) * 15;
      const inView = e.x > game.camX + 6 && e.x < game.camX + TB.W - 8;
      const aligned = Math.abs(py - ey) <= 28 && Math.abs(px - ex) <= 260;
      const los = (inView && aligned) ? world.raycastLOS(ex, ey, px, ey) : { clear: false };
      if (los.clear) {
        e.fireTimer -= dt;
        if (e.fireTimer < 0.42 && e.fireTimer > 0) e.telegraph = 0.16;
        if (e.fireTimer <= 0) {
          e.fireTimer = Math.max(1.0, 2.35 - game.tier * 0.14) * fMult;
          const d = px >= ex ? 1 : -1;
          game.spawnEnemyBullet(ex + d * 8, ey + 2, d * 136 * bMult, 0, '#b78eff');
          TB.audio.playEnemyShoot();
        }
      } else {
        e.telegraph = 0;
        e.fireTimer = Math.max(e.fireTimer, 0.55);
      }
      return;
    }

    if (e.type === 'turret') {
      // Strict straight line-of-fire (cardinal horizontal or 45-deg diagonal) + unobstructed raycast LOS!
      const dx = px - ex;
      const dy = py - ey;
      const dist = Math.hypot(dx, dy);
      const inView = e.x > game.camX + 8 && e.x < game.camX + TB.W - 8 && dist <= 265;
      const isHoriz = Math.abs(dy) <= 26;
      const isDiag = Math.abs(Math.abs(dx) - Math.abs(dy)) <= 20;
      if (inView && (isHoriz || isDiag)) {
        const snapAngle = isHoriz
          ? (dx >= 0 ? 0 : Math.PI)
          : Math.atan2(dy >= 0 ? 1 : -1, dx >= 0 ? 1 : -1);
        const endX = ex + Math.cos(snapAngle) * dist;
        const endY = ey + Math.sin(snapAngle) * dist;
        const los = world.raycastLOS(ex + Math.cos(snapAngle) * 8, ey + Math.sin(snapAngle) * 8, endX, endY);
        if (los.clear) {
          e.angle = snapAngle;
          e.sightEnd = los;
          e.fireTimer -= dt;
          if (e.fireTimer < 0.45 && e.fireTimer > 0) e.telegraph = 0.16;
          if (e.fireTimer <= 0) {
            e.fireTimer = Math.max(0.95, 2.1 - game.tier * 0.14) * fMult;
            const spd = (142 + game.tier * 10) * bMult;
            game.spawnEnemyBullet(
              ex + Math.cos(snapAngle) * 11,
              ey + Math.sin(snapAngle) * 11,
              Math.cos(snapAngle) * spd,
              Math.sin(snapAngle) * spd,
              '#ff8e7a'
            );
            TB.audio.playEnemyShoot();
          }
        } else {
          e.telegraph = 0;
          e.sightEnd = null;
          e.fireTimer = Math.max(e.fireTimer, 0.55);
        }
      } else {
        e.telegraph = 0;
        e.sightEnd = null;
        e.fireTimer = Math.max(e.fireTimer, 0.55);
      }
      return;
    }

    e.vy = Math.min(P.MAX_FALL, e.vy + P.GRAVITY * dt);

    if (e.type === 'soldier') {
      // Hollow Archer: strictly straight horizontal line-of-fire + wall-blocked raycast LOS!
      e.dir = px >= ex ? 1 : -1;
      const inView = e.x > game.camX + 4 && e.x < game.camX + TB.W - 4;
      const aligned = Math.abs(py - ey) <= 22 && Math.abs(px - ex) <= 265;
      const los = (inView && aligned) ? world.raycastLOS(ex + e.dir * 8, ey - 2, px, ey - 2) : { clear: false };
      if (los.clear) {
        e.sightEnd = los;
        e.fireTimer -= dt;
        if (e.fireTimer < 0.48 && e.fireTimer > 0) {
          e.vx = 0;
          e.telegraph = 0.16;
        } else if (e.fireTimer <= 0) {
          e.fireTimer = Math.max(1.0, 2.25 - game.tier * 0.14) * fMult;
          game.spawnEnemyBullet(ex + e.dir * 10, ey - 2, e.dir * 144 * bMult, 0, '#ff9c7d');
          TB.audio.playEnemyShoot();
        } else {
          e.vx = Math.abs(px - ex) > 105 ? e.dir * 26 : 0;
        }
      } else {
        e.telegraph = 0;
        e.sightEnd = null;
        e.fireTimer = Math.max(e.fireTimer, 0.55);
        e.vx = Math.abs(px - ex) > 95 ? e.dir * 26 : 0;
      }
    } else if (e.type === 'brute') {
      e.dir = px >= ex ? 1 : -1;
      e.vx = Math.abs(px - ex) > 40 ? e.dir * 20 : 0;
    } else if (e.type === 'hopper' && e.onGround) {
      e.hopTimer -= dt;
      if (e.hopTimer <= 0) {
        e.hopTimer = 0.78 + Math.random() * 0.4;
        e.vy = -212;
        e.dir = px >= ex ? 1 : -1;
        e.vx = e.dir * 56;
      }
    }

    e.x += e.vx * dt;
    const midR = Math.floor((e.y + e.h / 2) / T);
    if (e.vx > 0) {
      const c = Math.floor((e.x + e.w) / T);
      if (world.isSolid(world.getTile(c, midR))) {
        e.x = c * T - e.w;
        e.vx = -e.vx;
        e.dir = -1;
      }
    } else if (e.vx < 0) {
      const c = Math.floor(e.x / T);
      if (world.isSolid(world.getTile(c, midR))) {
        e.x = (c + 1) * T;
        e.vx = -e.vx;
        e.dir = 1;
      }
    }

    e.y += e.vy * dt;
    e.onGround = false;
    const footR = Math.floor((e.y + e.h) / T);
    const lc = Math.floor((e.x + 2) / T);
    const rc = Math.floor((e.x + e.w - 2) / T);
    for (let c = lc; c <= rc; c++) {
      const id = world.getTile(c, footR);
      if (world.isSolid(id) || world.isOneWay(id)) {
        if (e.vy >= 0 && e.y + e.h - e.vy * dt <= footR * T + 8) {
          e.y = footR * T - e.h;
          e.vy = 0;
          e.onGround = true;
          break;
        }
      }
    }

    if (e.onGround && (e.type === 'goombot' || (e.type === 'koopa' && !e.shell))) {
      const aheadC = Math.floor((e.vx > 0 ? e.x + e.w + 2 : e.x - 2) / T);
      const belowId = world.getTile(aheadC, footR + 1);
      if (!world.isSolid(belowId) && !world.isOneWay(belowId)) {
        e.vx = -e.vx;
        e.dir = e.vx >= 0 ? 1 : -1;
      }
    }

    if (e.type === 'koopa' && e.shell && Math.abs(e.vx) > 80) {
      for (const other of game.enemies) {
        if (other === e || !other.alive) continue;
        if (TB.aabb(e, other)) game.killEnemy(other, true);
      }
    }

    if (e.y > TB.H + 40) e.alive = false;
  };

  // ---- Sky Dreadnought Boss ----
  class Boss {
    constructor(arena, diffCfg) {
      this.tier = arena.tier || 1;
      this.arena = arena;
      this.name = this.tier === 1
        ? 'Warden of the Pale Gate'
        : this.tier === 2
        ? 'Stormweaver Archon'
        : 'Sovereign of the Rift ' + this.tier;
      this.w = 56;
      this.h = 52;
      this.x = arena.arenaRight + 40;
      this.y = arena.groundY - 120;
      this.targetX = arena.arenaRight - 88;
      const bMult = (diffCfg && diffCfg.bossHpMult) || 1.0;
      this.maxHp = Math.round((38 + (this.tier - 1) * 18) * bMult);
      this.hp = this.maxHp;
      this.displayHp = this.maxHp; // Smooth delayed white/amber damage bar!
      this.alive = true;
      this.hitFlash = 0;
      this.phaseTimer = 2.0;
      this.attackMode = 0;
      this.chargeTimer = 0;
      this.capsuleTimer = 8.0;
      this.entering = true;
      this.stompCooldown = 0;
      this.smokeTimer = 0;
    }

    update(dt, game) {
      if (!this.alive) return;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.chargeTimer > 0) this.chargeTimer -= dt;
      if (this.stompCooldown > 0) this.stompCooldown -= dt;
      this.displayHp += (this.hp - this.displayHp) * Math.min(1, dt * 4.2);

      // Progressive smoke damage wisps when below 55% HP!
      if (this.hp < this.maxHp * 0.55) {
        this.smokeTimer -= dt;
        if (this.smokeTimer <= 0) {
          this.smokeTimer = this.hp < this.maxHp * 0.3 ? 0.08 : 0.16;
          game.particles.push({
            x: this.x + 14 + Math.random() * 34,
            y: this.y + 8 + Math.random() * 24,
            vx: 14 + Math.random() * 14,
            vy: -22 - Math.random() * 18,
            size: 3.5 + Math.random() * 3,
            color: this.hp < this.maxHp * 0.3 ? '#e8836b' : '#586070',
            life: 0.55,
            maxLife: 0.55,
            gravity: false,
            soft: true,
          });
        }
      }

      if (this.entering) {
        this.x -= 85 * dt;
        if (this.x <= this.targetX) {
          this.x = this.targetX;
          this.entering = false;
        }
        return;
      }

      const speedMult = this.hp < this.maxHp * 0.45 ? 1.4 : 1.0;
      const t = game.time * speedMult;
      this.y = this.arena.groundY - 102 + Math.sin(t * 1.4) * 32;
      this.x = this.targetX + Math.sin(t * 0.7) * 24;

      this.capsuleTimer -= dt;
      if (this.capsuleTimer <= 0) {
        this.capsuleTimer = 8.5;
        game.spawnCapsule(this.arena.arenaRight + 20, this.arena.groundY - 110);
      }

      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0.48 && this.phaseTimer > 0) this.chargeTimer = 0.3;
      if (this.phaseTimer <= 0) {
        this.attackMode = (this.attackMode + 1) % 3;
        const p = game.player;
        const cx = this.x;
        const cy = this.y + 26;
        const a = Math.atan2(p.y + p.h / 2 - cy, p.x + p.w / 2 - cx);

        if (this.attackMode === 0) {
          const spread = this.tier >= 2 ? [-0.28, -0.14, 0, 0.14, 0.28] : [-0.2, 0, 0.2];
          for (const da of spread) {
            game.spawnEnemyBullet(cx - 8, cy + 12, Math.cos(a + da) * 132, Math.sin(a + da) * 132, '#f0a66e');
          }
          TB.audio.playEnemyShoot();
          this.phaseTimer = Math.max(1.2, 1.9 - this.tier * 0.12);
        } else if (this.attackMode === 1) {
          for (let i = 0; i < 3; i++) {
            const spd = 112 + i * 32;
            game.spawnEnemyBullet(cx - 4, cy, Math.cos(a) * spd, Math.sin(a) * spd, '#88cfe0', 4.4);
          }
          TB.audio.playExplosion(false);
          this.phaseTimer = Math.max(1.1, 1.75 - this.tier * 0.1);
        } else {
          for (let i = 0; i < 2; i++) {
            game.spawnEnemyBullet(cx + 12, this.y + 44, -95 - i * 48, -95, '#e87662', 4);
          }
          if (game.enemies.length < 2) {
            game.spawnEnemy('drone', this.arena.arenaRight + 10, this.arena.groundY - 135);
          }
          TB.audio.playEnemyShoot();
          this.phaseTimer = Math.max(1.3, 2.0 - this.tier * 0.12);
        }
      }
    }

    damage(amt, game) {
      if (!this.alive) return;
      this.hp -= amt;
      this.hitFlash = 0.085;
      if (this.hp <= 0) {
        this.hp = 0;
        this.alive = false;
        game.onBossDefeated(this);
      } else {
        TB.audio.playHit();
      }
    }
  }

  TB.Player = Player;
  TB.Boss = Boss;
})();
