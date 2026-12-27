(function () {
  const TB = (window.TB = window.TB || {});

  const canvas = document.getElementById('game-canvas');
  const hudLayer = document.getElementById('hud-layer');
  const hudScore = document.getElementById('hud-score');
  const hudRank = document.getElementById('hud-rank');
  const hudCombo = document.getElementById('hud-combo');
  const hudComboTrack = document.getElementById('hud-combo-track');
  const hudComboFill = document.getElementById('hud-combo-fill');
  const hudHearts = document.getElementById('hud-hearts');
  const hudNovas = document.getElementById('hud-novas');
  const hudLured = document.getElementById('hud-lured');
  const hudDist = document.getElementById('hud-dist');
  const hudZone = document.getElementById('hud-zone');
  const hudProgressFill = document.getElementById('hud-progress-fill');
  const hudSquadLabel = document.getElementById('hud-squad-label');
  const hudStarTrack = document.getElementById('hud-star-track');
  const hudStarFill = document.getElementById('hud-star-fill');
  const hudCoins = document.getElementById('hud-coins');
  const hudWeaponName = document.getElementById('hud-weapon-name');
  const hudWeaponAmmo = document.getElementById('hud-weapon-ammo');
  const hudWeaponPill = document.getElementById('hud-weapon-pill');

  const bossHud = document.getElementById('boss-hud');
  const bossName = document.getElementById('boss-name');
  const bossBarFill = document.getElementById('boss-bar-fill');
  const bossBarGhost = document.getElementById('boss-bar-ghost');
  const dialogueBox = document.getElementById('dialogue-box');
  const dialogueAvatar = document.getElementById('dialogue-avatar');
  const dialogueSpeaker = document.getElementById('dialogue-speaker');
  const dialogueText = document.getElementById('dialogue-text');

  const titleOverlay = document.getElementById('title-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const gameoverOverlay = document.getElementById('gameover-overlay');
  const btnSkipIntro = document.getElementById('btn-skip-intro');
  const btnMute = document.getElementById('btn-mute');
  const icoSoundOn = document.getElementById('ico-sound-on');
  const icoSoundOff = document.getElementById('ico-sound-off');
  const btnAtm = document.getElementById('btn-atm');
  const btnPause = document.getElementById('btn-pause');
  const utilityBar = document.getElementById('utility-bar');
  const abilityDock = document.getElementById('ability-dock');
  const abDash = document.getElementById('ab-dash');
  const abBlades = document.getElementById('ab-blades');
  const abLegion = document.getElementById('ab-legion');
  const abStorm = document.getElementById('ab-storm');
  const abStormCount = document.getElementById('ab-storm-count');
  const icoPause = document.getElementById('ico-pause');
  const icoPlay = document.getElementById('ico-play');
  const btnStart = document.getElementById('btn-start');
  const btnResume = document.getElementById('btn-resume');
  const btnRestartPause = document.getElementById('btn-restart-pause');
  const btnTitlePause = document.getElementById('btn-title-pause');
  const btnRetry = document.getElementById('btn-retry');
  const btnMenu = document.getElementById('btn-menu');
  const titleBest = document.getElementById('title-best');
  const titleDiffMeta = document.getElementById('title-diff-meta');
  const diffPills = document.querySelectorAll('.diff-pill');
  const pauseStats = document.getElementById('pause-stats');
  const summaryStats = document.getElementById('summary-stats');
  const goDiffTag = document.getElementById('go-diff-tag');
  const newRecordBanner = document.getElementById('new-record-banner');
  const leaderboardList = document.getElementById('leaderboard-list');
  const touchControls = document.getElementById('touch-controls');

  const HEART_SVG = '<svg viewBox="0 0 24 24" class="heart-dot{CLS}"><path d="M12 20.6l-1.4-1.3C5.4 14.6 2 11.5 2 7.8 2 4.8 4.4 2.5 7.4 2.5c1.7 0 3.3.8 4.6 2.1 1.3-1.3 2.9-2.1 4.6-2.1 3 0 5.4 2.3 5.4 5.3 0 3.7-3.4 6.8-8.6 11.5L12 20.6Z"/></svg>';

  let lastHpSig = '';
  let lastNovaCount = -1;

  function refreshBestLine(game) {
    const stats = TB.loadStats();
    const diffId = game ? game.difficulty : TB.getSavedDifficulty();
    const dCfg = TB.DIFFICULTIES[diffId] || TB.DIFFICULTIES.medium;
    const diffBest = (stats.byDiff && stats.byDiff[diffId]) || 0;
    const allBest = stats.bestScore || 0;
    titleBest.textContent =
      'High Score ' + TB.formatScore(allBest) + ' \u00b7 Best ' + Math.floor(stats.bestMeters || 0) + 'm';
    titleDiffMeta.textContent =
      dCfg.label + ' (' + dCfg.subtitle + ') \u00b7 ' + dCfg.hp + ' Vitality \u00b7 ' + dCfg.scoreMult.toFixed(2).replace(/\.00$/, '.0') + 'x Score \u00b7 Best ' + TB.formatScore(diffBest);

    diffPills.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === diffId);
    });
  }

  function renderLeaderboard(list, highlightTs) {
    leaderboardList.innerHTML = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'lb-row';
      empty.textContent = 'No runs yet';
      leaderboardList.appendChild(empty);
      return;
    }
    list.forEach((row, idx) => {
      const el = document.createElement('div');
      el.className = 'lb-row' + (row.ts === highlightTs ? ' lb-me' : '');
      const left = document.createElement('span');
      const d = row.difficulty || 'medium';
      const dShort = (TB.DIFFICULTIES[d] && TB.DIFFICULTIES[d].short) || 'M';
      left.innerHTML = (idx + 1) + '.  ' + TB.formatScore(row.score) + '<span class="lb-tag ' + d + '">' + dShort + '</span>';
      const right = document.createElement('span');
      right.textContent = Math.floor(row.meters) + 'm';
      el.appendChild(left);
      el.appendChild(right);
      leaderboardList.appendChild(el);
    });
  }

  function statTile(label, value, cls) {
    return (
      '<div class="stat-tile">' +
      '<span class="stat-label">' + label + '</span>' +
      '<span class="stat-value ' + (cls || '') + '">' + value + '</span>' +
      '</div>'
    );
  }

  const ui = {
    updateHUD(game) {
      const p = game.player;
      hudScore.textContent = TB.formatScore(game.displayScore);
      hudRank.textContent = game.hunterRank ? game.hunterRank.id : 'E';
      hudDist.textContent = Math.floor(game.maxMeters) + 'm';
      hudZone.textContent = game.biomeName + (game.tier > 1 ? ' \u00b7 L' + game.tier : '');
      hudCoins.textContent = String(game.coins);
      hudLured.textContent = (game.luredCount || 0) + ' lured';

      const prog = ((game.maxMeters % TB.BOSS_INTERVAL_M) / TB.BOSS_INTERVAL_M) * 100;
      hudProgressFill.style.width = (game.boss && game.boss.alive ? 100 : prog).toFixed(1) + '%';
      hudSquadLabel.textContent = game.boss && game.boss.alive ? 'Break the Warden' : 'Squad to Seal';

      if (game.combo > 1 && game.comboTimer > 0) {
        hudCombo.classList.remove('hidden');
        hudCombo.textContent = 'x' + game.combo;
        hudComboTrack.classList.remove('hidden');
        hudComboFill.style.width = TB.clamp((game.comboTimer / 4.0) * 100, 0, 100).toFixed(1) + '%';
      } else {
        hudCombo.classList.add('hidden');
        hudComboTrack.classList.add('hidden');
      }

      if (p.starTimer > 0) {
        hudStarTrack.classList.remove('hidden');
        hudStarFill.style.width = TB.clamp((p.starTimer / 8.0) * 100, 0, 100).toFixed(1) + '%';
      } else {
        hudStarTrack.classList.add('hidden');
      }

      const hpSig = p.hp + '/' + Math.max(p.maxHp, p.hp);
      if (hpSig !== lastHpSig) {
        lastHpSig = hpSig;
        const total = Math.max(p.maxHp, p.hp);
        let html = '';
        for (let i = 0; i < total; i++) {
          html += HEART_SVG.replace('{CLS}', i < p.hp ? '' : ' empty');
        }
        hudHearts.innerHTML = html;
      }

      if (p.novas !== lastNovaCount) {
        lastNovaCount = p.novas;
        let html = '';
        for (let i = 0; i < p.novas; i++) html += '<span class="nova-pip"></span>';
        hudNovas.innerHTML = html;
      }

      const wDef = TB.WEAPONS[p.weapon] || TB.WEAPONS.RIFLE;
      hudWeaponName.textContent = wDef.name;
      hudWeaponAmmo.textContent = wDef.ammo === Infinity ? '\u221e' : String(p.ammo);
      hudWeaponPill.style.borderColor = wDef.ammo === Infinity ? 'rgba(145,195,240,0.16)' : wDef.color + '88';

      if (game.boss && game.boss.alive) {
        bossHud.classList.remove('hidden');
        bossName.textContent = game.boss.name;
        const pct = TB.clamp((game.boss.hp / game.boss.maxHp) * 100, 0, 100);
        const ghost = TB.clamp((game.boss.displayHp / game.boss.maxHp) * 100, 0, 100);
        bossBarFill.style.width = pct.toFixed(1) + '%';
        bossBarGhost.style.width = ghost.toFixed(1) + '%';
      } else {
        bossHud.classList.add('hidden');
      }

      // Live Ability Cooldown Dock!
      if (abDash && abBlades && abLegion && abStorm) {
        const dashPct = 1 - TB.clamp((p.dashCooldown || 0) / TB.PHYSICS.DASH_COOLDOWN, 0, 1);
        abDash.classList.toggle('cooling', dashPct < 0.99);
        abDash.querySelector('.ab-fill').style.height = (dashPct * 100).toFixed(0) + '%';

        const bPct = 1 - TB.clamp((p.bladeStormCd || 0) / TB.PHYSICS.BLADE_STORM_CD, 0, 1);
        abBlades.classList.toggle('cooling', bPct < 0.99);
        abBlades.querySelector('.ab-fill').style.height = (bPct * 100).toFixed(0) + '%';

        const lPct = 1 - TB.clamp((p.legionCd || 0) / TB.PHYSICS.LEGION_CD, 0, 1);
        abLegion.classList.toggle('cooling', lPct < 0.99);
        abLegion.querySelector('.ab-fill').style.height = (lPct * 100).toFixed(0) + '%';

        const ocPct = TB.clamp((game.overchargeKills || 0) / TB.PHYSICS.OVERCHARGE_KILLS, 0, 1);
        abStorm.classList.toggle('empty', p.novas <= 0);
        abStorm.querySelector('.ab-fill').style.height = (ocPct * 100).toFixed(0) + '%';
        abStormCount.textContent = p.novas + 'x';
      }
    },

    syncMode(mode, game) {
      titleOverlay.classList.toggle('hidden', mode !== 'title');
      pauseOverlay.classList.toggle('hidden', mode !== 'paused');
      gameoverOverlay.classList.toggle('hidden', mode !== 'gameover');
      hudLayer.classList.toggle('hidden', mode !== 'playing' && mode !== 'paused');
      if (abilityDock) abilityDock.classList.toggle('hidden', mode !== 'playing');
      btnSkipIntro.classList.toggle('hidden', mode !== 'intro');
      if (utilityBar) utilityBar.classList.toggle('hidden', mode === 'intro');
      if (mode !== 'playing' && mode !== 'paused') bossHud.classList.add('hidden');

      btnPause.classList.toggle('hidden', mode !== 'playing' && mode !== 'paused');
      icoPause.classList.toggle('hidden', mode === 'paused');
      icoPlay.classList.toggle('hidden', mode !== 'paused');

      if (mode === 'title') {
        lastHpSig = '';
        lastNovaCount = -1;
        this.hideDialogue();
        refreshBestLine(game);
      }
      if (mode === 'playing') {
        this.updateHUD(game);
      }
      if (mode === 'paused') {
        pauseStats.innerHTML =
          statTile('Score', TB.formatScore(game.score), 'gold') +
          statTile('Distance', Math.floor(game.maxMeters) + 'm', 'teal') +
          statTile('Lured / Slain', (game.luredCount || 0) + ' / ' + game.kills, 'gold') +
          statTile('Rank', game.hunterRank ? game.hunterRank.name : 'Rank E', '');
      }
    },

    showDialogue(entry) {
      if (!dialogueBox || !entry) return;
      dialogueAvatar.className = 'dialogue-avatar ' + (entry.role || 'hunter');
      dialogueSpeaker.className = 'dialogue-speaker ' + (entry.role || 'hunter');
      dialogueSpeaker.textContent = entry.speaker;
      dialogueText.textContent = entry.line;
      dialogueBox.classList.remove('hidden');
      dialogueBox.style.animation = 'none';
      void dialogueBox.offsetWidth;
      dialogueBox.style.animation = '';
    },

    hideDialogue() {
      if (dialogueBox) dialogueBox.classList.add('hidden');
    },

    showGameOver(game, saved) {
      titleOverlay.classList.add('hidden');
      pauseOverlay.classList.add('hidden');
      hudLayer.classList.add('hidden');
      bossHud.classList.add('hidden');
      btnSkipIntro.classList.add('hidden');
      this.hideDialogue();
      gameoverOverlay.classList.remove('hidden');
      btnPause.classList.add('hidden');

      const dCfg = game.getDiffConfig();
      goDiffTag.textContent = dCfg.label + ' \u00b7 ' + (game.hunterRank ? game.hunterRank.name : 'Rank E') + ' \u00b7 Best ' + TB.formatScore((saved.stats && saved.stats.bestScore) || game.score);
      newRecordBanner.classList.toggle('hidden', !saved.isTop);
      newRecordBanner.textContent = saved.isAllTimeBest ? 'New High Score' : 'New ' + dCfg.label + ' Best';

      summaryStats.innerHTML =
        statTile('Final Score', TB.formatScore(game.score), 'gold') +
        statTile('Distance', Math.floor(game.maxMeters) + 'm', 'teal') +
        statTile('Slain / Lured', game.kills + ' / ' + (game.luredCount || 0), '') +
        statTile('Max Combo', 'x' + game.maxCombo, 'gold');
      renderLeaderboard(saved.list, saved.entryTs);
    },
  };

  function syncMuteBtn() {
    const m = TB.audio.muted;
    icoSoundOn.classList.toggle('hidden', m);
    icoSoundOff.classList.toggle('hidden', !m);
    btnMute.classList.toggle('off', m);
  }
  syncMuteBtn();

  let atmOn = true;
  try {
    if (localStorage.getItem('monstera_atm') === '0') atmOn = false;
  } catch {}
  function syncAtmBtn(game) {
    if (game) game.atmQuality = atmOn;
    btnAtm.classList.toggle('off', !atmOn);
  }

  const game = new TB.Game(canvas, ui);
  window.TB.instance = game;
  syncAtmBtn(game);
  refreshBestLine(game);
  game.startLoop();

  window.addEventListener('resize', () => game.resize());

  // Difficulty picker wiring
  diffPills.forEach((btn) => {
    btn.addEventListener('click', () => {
      game.setDifficulty(btn.dataset.diff);
      refreshBestLine(game);
    });
  });

  // Buttons
  btnStart.addEventListener('click', () => game.startNewRun(false));
  btnSkipIntro.addEventListener('click', () => game.skipIntro());
  btnResume.addEventListener('click', () => game.togglePause());
  btnRestartPause.addEventListener('click', () => game.startNewRun(true));
  btnTitlePause.addEventListener('click', () => game.returnToTitle());
  btnRetry.addEventListener('click', () => game.startNewRun(true));
  btnMenu.addEventListener('click', () => game.returnToTitle());
  btnPause.addEventListener('click', () => game.togglePause());

  btnMute.addEventListener('click', () => {
    TB.audio.unlock();
    TB.audio.toggleMute();
    syncMuteBtn();
  });
  btnAtm.addEventListener('click', () => {
    atmOn = !atmOn;
    try { localStorage.setItem('monstera_atm', atmOn ? '1' : '0'); } catch {}
    syncAtmBtn(game);
  });

  const PREVENT_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

  function setKeyState(code, isDown) {
    switch (code) {
      case 'ArrowLeft': case 'KeyA':
        game.input.left = isDown; if (isDown) game.input.mouseActive = false; break;
      case 'ArrowRight': case 'KeyD':
        game.input.right = isDown; if (isDown) game.input.mouseActive = false; break;
      case 'ArrowUp': case 'KeyW':
        game.input.up = isDown; if (isDown) game.input.mouseActive = false; break;
      case 'ArrowDown': case 'KeyS':
        game.input.down = isDown; if (isDown) game.input.mouseActive = false; break;
      case 'Space': case 'KeyK': case 'KeyX':
        if (isDown && !game.input.jumpHeld) game.input.jumpPressed = true;
        game.input.jumpHeld = isDown;
        break;
      case 'KeyQ': case 'KeyL': case 'ControlLeft': case 'ControlRight':
        if (isDown) game.input.dashPressed = true; break;
      case 'KeyJ': case 'KeyZ': case 'KeyF':
        game.input.shootHeld = isDown; if (isDown) game.input.mouseActive = false; break;
      case 'ShiftLeft': case 'ShiftRight': case 'KeyC':
        game.input.lock = isDown; break;
      case 'KeyE': case 'KeyB':
        if (isDown) game.input.novaPressed = true; break;
      case 'KeyR': case 'KeyU':
        if (isDown) game.input.bladesPressed = true; break;
      case 'KeyV': case 'KeyH':
        if (isDown) game.input.legionPressed = true; break;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (PREVENT_KEYS.has(e.code)) e.preventDefault();
    TB.audio.unlock();
    if (e.repeat) return;

    if (e.code === 'KeyM') {
      TB.audio.toggleMute();
      syncMuteBtn();
      return;
    }

    if (game.mode === 'intro' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) {
      game.skipIntro();
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (game.mode === 'playing' || game.mode === 'paused') game.togglePause();
      return;
    }

    if (game.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      game.startNewRun(false);
      return;
    }
    if (game.mode === 'gameover' && (e.code === 'Enter' || e.code === 'Space')) {
      game.startNewRun(true);
      return;
    }

    if (game.mode === 'playing') setKeyState(e.code, true);
  });

  window.addEventListener('keyup', (e) => setKeyState(e.code, false));

  window.addEventListener('blur', () => {
    Object.assign(game.input, {
      left: false, right: false, up: false, down: false,
      jumpHeld: false, shootHeld: false, lock: false, mouseActive: false,
    });
  });

  function updateMouseWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const lx = ((e.clientX - rect.left) / rect.width) * TB.W;
    const ly = ((e.clientY - rect.top) / rect.height) * TB.H - (game.offsetY || 0);
    game.input.mouseWorld = { x: lx + game.camX, y: ly };
  }

  canvas.addEventListener('mousedown', (e) => {
    if (game.mode !== 'playing') return;
    TB.audio.unlock();
    updateMouseWorld(e);
    if (e.button === 0) {
      game.input.mouseActive = true;
      game.input.shootHeld = true;
    } else if (e.button === 2) {
      game.input.novaPressed = true;
    }
  });
  canvas.addEventListener('mousemove', (e) => {
    if (game.mode !== 'playing') return;
    if (game.input.mouseActive) updateMouseWorld(e);
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0 && game.input.mouseActive) {
      game.input.shootHeld = false;
      game.input.mouseActive = false;
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (isTouch) {
    touchControls.classList.remove('hidden');
    touchControls.setAttribute('aria-hidden', 'false');
    touchControls.querySelectorAll('.touch-btn').forEach((btn) => {
      const k = btn.dataset.key;
      const down = (ev) => {
        ev.preventDefault();
        TB.audio.unlock();
        btn.classList.add('active');
        if (k === 'left') game.input.left = true;
        else if (k === 'right') game.input.right = true;
        else if (k === 'dash') game.input.dashPressed = true;
        else if (k === 'jump') {
          if (!game.input.jumpHeld) game.input.jumpPressed = true;
          game.input.jumpHeld = true;
        } else if (k === 'shoot') game.input.shootHeld = true;
        else if (k === 'nova') game.input.novaPressed = true;
      };
      const up = (ev) => {
        ev.preventDefault();
        btn.classList.remove('active');
        if (k === 'left') game.input.left = false;
        else if (k === 'right') game.input.right = false;
        else if (k === 'jump') game.input.jumpHeld = false;
        else if (k === 'shoot') game.input.shootHeld = false;
      };
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('touchcancel', up, { passive: false });
    });
  }
})();
