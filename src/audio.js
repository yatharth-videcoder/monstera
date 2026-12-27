(function () {
  const TB = (window.TB = window.TB || {});

  const NOTE_HZ = {
    G1: 49.0, A1: 55.0, B1: 61.74,
    C2: 65.41, D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.5, G2: 98.0, Ab2: 103.83, A2: 110.0, Bb2: 116.54, B2: 123.47,
    C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
    C4: 261.63, Db4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
    C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.0, Bb5: 932.33, B5: 987.77,
    C6: 1046.5, D6: 1174.66, E6: 1318.51,
  };

  // Tense, pulsing dark-fantasy action soundtracks (driving minor ostinatos + ominous brass pads + war drums!)
  const SONGS = {
    meadow: { // Dusk Outskirts — brooding suspense pulse (E minor)
      tempo: 138,
      bass: ['E2', 'E2', null, 'E2', 'E2', 'G2', 'E2', null, 'C2', 'C2', null, 'C2', 'D2', null, 'B1', 'D2'],
      arp:  ['E4', 'B4', 'G4', 'E4', 'Fs4', 'B4', 'G4', 'E4', 'C4', 'G4', 'E4', 'C4', 'D4', 'A4', 'Fs4', 'B4'],
      lead: ['B4', null, null, 'G4', 'A4', null, null, 'Fs4', 'G4', null, 'E4', null, 'Fs4', null, null, 'D4'],
      pad:  ['E3', null, null, null, null, null, null, null, 'C3', null, null, null, 'D3', null, null, null],
      drum: [1, 2, 4, 2, 3, 2, 1, 2, 1, 2, 4, 2, 3, 1, 2, 3],
    },
    jungle: { // Whispering Crypt — stalking Phrygian tension (A minor / Bb)
      tempo: 146,
      bass: ['A1', 'A1', 'E2', 'A1', 'A1', null, 'Bb1', 'A1', 'F2', 'F2', 'C2', 'F2', 'E2', 'E2', 'B1', 'E2'],
      arp:  ['A4', 'E5', 'C5', 'Bb4', 'A4', 'E5', 'C5', 'A4', 'F4', 'C5', 'A4', 'G4', 'E4', 'B4', 'Ab4', 'E4'],
      lead: ['E5', null, 'F5', 'E5', 'C5', null, null, 'B4', 'A4', null, 'Bb4', 'A4', 'Ab4', null, null, null],
      pad:  ['A2', null, null, null, null, null, null, null, 'F2', null, null, null, 'E2', null, null, null],
      drum: [1, 4, 1, 2, 3, 2, 4, 2, 1, 2, 1, 4, 3, 2, 3, 2],
    },
    sunset: { // Ashen Spire — dramatic storm chase (D minor)
      tempo: 154,
      bass: ['D2', 'D2', 'D2', 'F2', 'D2', 'D2', 'G2', 'F2', 'Bb1', 'Bb1', 'Bb1', 'D2', 'A1', 'A1', 'C2', 'A1'],
      arp:  ['D4', 'A4', 'F4', 'D4', 'E4', 'A4', 'F4', 'D4', 'Bb3', 'F4', 'D4', 'Bb3', 'A3', 'E4', 'Db4', 'A3'],
      lead: ['A4', null, 'D5', 'E5', 'F5', null, 'E5', 'D5', 'Bb4', null, 'D5', 'C5', 'A4', null, 'E5', null],
      pad:  ['D3', null, null, null, null, null, null, null, 'Bb2', null, null, null, 'A2', null, null, null],
      drum: [1, 2, 1, 4, 3, 2, 1, 2, 1, 2, 1, 4, 3, 3, 2, 3],
    },
    foundry: { // Astral Conduit — electric hunter battle groove (C# / C minor surge)
      tempo: 162,
      bass: ['C2', 'C2', 'G2', 'C2', 'Eb2', 'C2', 'G2', 'C2', 'Ab1', 'Ab1', 'Eb2', 'Ab1', 'G1', 'G1', 'B1', 'D2'],
      arp:  ['C5', 'G4', 'Eb4', 'G4', 'D5', 'G4', 'Eb4', 'G4', 'Ab4', 'Eb4', 'C4', 'Eb4', 'B4', 'G4', 'D4', 'F4'],
      lead: ['G5', null, 'Eb5', 'D5', 'C5', null, 'G4', 'Bb4', 'Ab4', null, 'C5', 'Eb5', 'D5', null, 'B4', null],
      pad:  ['C3', null, null, null, null, null, null, null, 'Ab2', null, null, null, 'G2', null, null, null],
      drum: [1, 2, 1, 2, 3, 1, 2, 4, 1, 2, 1, 2, 3, 2, 3, 3],
    },
    volcano: { // Abyssal Throne — Rank-S war drum onslaught!
      tempo: 168,
      bass: ['D2', 'D2', 'D2', 'Eb2', 'D2', 'A1', 'D2', 'D2', 'C2', 'C2', 'C2', 'D2', 'Bb1', 'Bb1', 'A1', 'A1'],
      arp:  ['D4', 'F4', 'A4', 'Ab4', 'D4', 'F4', 'A4', 'D5', 'C4', 'Eb4', 'G4', 'C5', 'Bb3', 'D4', 'A3', 'Db4'],
      lead: ['F5', 'D5', 'Ab5', 'G5', 'F5', null, 'D5', 'C5', 'Eb5', null, 'C5', 'G4', 'A4', null, 'D5', null],
      pad:  ['D3', null, null, null, null, null, null, null, 'C3', null, null, null, 'A2', null, null, null],
      drum: [1, 1, 3, 2, 1, 2, 3, 1, 1, 1, 3, 2, 1, 3, 3, 3],
    },
    boss: { // Boss Dread — relentless high-stakes double-kick anthem!
      tempo: 176,
      bass: ['E2', 'E2', 'E2', 'G2', 'E2', 'E2', 'F2', 'E2', 'C2', 'C2', 'E2', 'C2', 'B1', 'B1', 'Eb2', 'B1'],
      arp:  ['E4', 'B4', 'G4', 'E5', 'E4', 'B4', 'F4', 'E5', 'C4', 'G4', 'Eb4', 'C5', 'B3', 'Fs4', 'Eb4', 'B4'],
      lead: ['E5', 'Eb5', 'E5', 'B4', 'C5', 'B4', 'A4', 'G4', 'Fs4', 'A4', 'C5', 'B4', 'Eb5', null, 'E5', null],
      pad:  ['E3', null, null, null, 'F3', null, null, null, 'C3', null, null, null, 'B2', null, null, null],
      drum: [1, 1, 3, 1, 1, 2, 3, 1, 1, 1, 3, 1, 1, 3, 3, 3],
    },
  };

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicInput = null;
      this.sfxBus = null;
      this.echo = null;
      this.noiseBuf = null;
      this.muted = false;
      this.musicEnabled = true;
      this.currentSongKey = 'meadow';
      this.playingMusic = false;
      this.step = 0;
      this.nextNoteTime = 0;
      this.coinComboTime = 0;
      this.coinComboStep = 0;
      this.lowHpIntensity = false;
      this._lastSfx = Object.create(null);
      try {
        this.muted = localStorage.getItem('riftbound_mute') === '1';
      } catch {}
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();

        const masterLP = this.ctx.createBiquadFilter();
        masterLP.type = 'lowpass';
        masterLP.frequency.value = 4800;
        masterLP.Q.value = 0.7;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.44;
        masterLP.connect(this.master);
        this.master.connect(this.ctx.destination);

        // Punchy dark music bus with resonant warm filter
        const musicLP = this.ctx.createBiquadFilter();
        musicLP.type = 'lowpass';
        musicLP.frequency.value = 2600;
        musicLP.Q.value = 0.9;
        const musicGain = this.ctx.createGain();
        musicGain.gain.value = 0.68;
        musicLP.connect(musicGain);
        musicGain.connect(masterLP);
        this.musicInput = musicLP;

        // Cinematic dark delay/reverb tail
        this.echo = this.ctx.createDelay(0.5);
        this.echo.delayTime.value = 0.19;
        const echoFb = this.ctx.createGain();
        echoFb.gain.value = 0.28;
        const echoLP = this.ctx.createBiquadFilter();
        echoLP.type = 'lowpass';
        echoLP.frequency.value = 1800;
        this.echo.connect(echoLP);
        echoLP.connect(echoFb);
        echoFb.connect(this.echo);
        echoLP.connect(masterLP);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.95;
        this.sfxBus.connect(masterLP);

        const len = Math.floor(this.ctx.sampleRate * 1.2);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.44, this.ctx.currentTime, 0.03);
      }
      try {
        localStorage.setItem('riftbound_mute', this.muted ? '1' : '0');
      } catch {}
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    setSong(key) {
      if (SONGS[key] && this.currentSongKey !== key) {
        this.currentSongKey = key;
      }
    }

    startMusic() {
      this.playingMusic = true;
      if (this.ctx) {
        this.nextNoteTime = this.ctx.currentTime + 0.04;
      }
    }

    stopMusic() {
      this.playingMusic = false;
    }

    updateMusic() {
      if (!this.playingMusic || !this.musicEnabled || this.muted || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const song = SONGS[this.currentSongKey] || SONGS.meadow;
      const stepDur = 60 / song.tempo / 2;
      if (this.nextNoteTime < this.ctx.currentTime - 0.12) {
        this.nextNoteTime = this.ctx.currentTime + 0.02;
      }
      while (this.nextNoteTime < this.ctx.currentTime + 0.16) {
        this._playSongStep(song, this.step, this.nextNoteTime, stepDur);
        this.nextNoteTime += stepDur;
        this.step = (this.step + 1) % 16;
      }
    }

    _playSongStep(song, step, t, dur) {
      // Driving sub + gritty bass ostinato
      const bass = song.bass[step];
      if (bass && NOTE_HZ[bass]) {
        const hz = NOTE_HZ[bass];
        this._toneOn(this.musicInput, 'sawtooth', hz, hz, dur * 0.85, 0.085, t, 0.006, false);
        this._toneOn(this.musicInput, 'sine', hz * 0.5, hz * 0.5, dur * 0.9, 0.14, t, 0.006, false);
      }

      // Tense ticking string arpeggio
      const arp = song.arp && song.arp[step];
      if (arp && NOTE_HZ[arp]) {
        this._toneOn(this.musicInput, 'triangle', NOTE_HZ[arp], NOTE_HZ[arp], dur * 0.55, 0.036, t, 0.006, true);
      }

      // Soaring dramatic minor lead
      const lead = song.lead[step];
      if (lead && NOTE_HZ[lead]) {
        const hz = NOTE_HZ[lead];
        this._toneOn(this.musicInput, 'sawtooth', hz, hz, dur * 1.4, 0.048, t, 0.025, true);
        this._toneOn(this.musicInput, 'triangle', hz, hz, dur * 1.4, 0.04, t, 0.02, false);
      }

      // Ominous dark brass/choir drone pad
      const pad = song.pad && song.pad[step];
      if (pad && NOTE_HZ[pad]) {
        const hz = NOTE_HZ[pad];
        this._toneOn(this.musicInput, 'sawtooth', hz, hz * 0.998, dur * 7.2, 0.032, t, 0.16, true);
        this._toneOn(this.musicInput, 'sine', hz * 1.5, hz * 1.5, dur * 6.8, 0.02, t, 0.18, true);
      }

      // Action drums (1 = taiko kick, 2 = suspense tick hat, 3 = punch snare, 4 = ghost kick)
      const d = song.drum[step];
      if (d === 1) {
        this._toneOn(this.musicInput, 'sine', 135, 38, 0.12, 0.22, t, 0.003, false);
        this._noiseOn(this.musicInput, 0.025, 0.04, t, 1400);
      } else if (d === 4) {
        this._toneOn(this.musicInput, 'sine', 105, 42, 0.08, 0.11, t, 0.004, false);
      } else if (d === 2) {
        this._noiseOn(this.musicInput, 0.022, 0.022, t, 5800);
      } else if (d === 3) {
        this._noiseOn(this.musicInput, 0.085, 0.07, t, 1800);
        this._toneOn(this.musicInput, 'triangle', 190, 95, 0.06, 0.07, t, 0.003, false);
      }

      // Low-HP visceral heartbeat thump on quarter beats
      if (this.lowHpIntensity && (step === 0 || step === 8)) {
        this._toneOn(this.sfxBus, 'sine', 78, 36, 0.14, 0.16, t, 0.008, false);
        this._toneOn(this.sfxBus, 'sine', 68, 34, 0.14, 0.11, t + 0.16, 0.008, false);
      }
    }

    _toneOn(dest, type, fStart, fEnd, dur, vol, startTime, attack, sendEcho) {
      if (!this.ctx || !dest || this.muted) return;
      const t = startTime || this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(24, fStart), t);
      if (fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd), t + dur);
      }
      const atk = Math.min(dur * 0.4, attack || 0.008);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + atk);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(dest);
      if (sendEcho && this.echo) {
        const send = this.ctx.createGain();
        send.gain.value = 0.25;
        gain.connect(send);
        send.connect(this.echo);
      }
      osc.start(t);
      osc.stop(t + dur + 0.03);
    }

    _noiseOn(dest, dur, vol, startTime, filterHz) {
      if (!this.ctx || !dest || !this.noiseBuf || this.muted) return;
      const t = startTime || this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterHz > 2800 ? 'highpass' : 'lowpass';
      filter.frequency.setValueAtTime(filterHz || 1400, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(t);
      src.stop(t + dur + 0.02);
    }

    // ---- Crisp Electric & Shadow Action SFX ----
    playJump(isDouble) {
      if (!this.ctx) return;
      const base = isDouble ? 360 : 210;
      this._toneOn(this.sfxBus, 'triangle', base, base * 2.1, 0.13, 0.12, null, 0.006, isDouble);
      this._noiseOn(this.sfxBus, 0.06, 0.05, null, 2600);
    }

    playDash() {
      // Electric blink whoosh!
      this._noiseOn(this.sfxBus, 0.15, 0.14, null, 2400);
      this._toneOn(this.sfxBus, 'sawtooth', 520, 140, 0.13, 0.09, null, 0.004, true);
      this._toneOn(this.sfxBus, 'sine', 960, 260, 0.09, 0.07, null, 0.003, false);
    }

    playThunder() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._noiseOn(this.sfxBus, 0.85, 0.14, now, 420);
      this._toneOn(this.sfxBus, 'sine', 95, 32, 0.72, 0.18, now, 0.01, true);
    }

    playSpring() {
      this._toneOn(this.sfxBus, 'triangle', 220, 680, 0.22, 0.14, null, 0.006, true);
      this._toneOn(this.sfxBus, 'sine', 440, 960, 0.18, 0.09, null, 0.008, false);
    }

    playRingGate() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [587.33, 880, 1174.66].forEach((n, i) => {
        this._toneOn(this.sfxBus, 'triangle', n, n * 1.03, 0.22, 0.11, now + i * 0.04, 0.006, true);
      });
    }

    playShoot(weaponId) {
      if (weaponId === 'LASER') {
        this._toneOn(this.sfxBus, 'sawtooth', 980, 210, 0.13, 0.11, null, 0.003, true);
        this._noiseOn(this.sfxBus, 0.055, 0.06, null, 3400);
      } else if (weaponId === 'SPREAD') {
        this._toneOn(this.sfxBus, 'sawtooth', 420, 130, 0.095, 0.1, null, 0.003, false);
        this._noiseOn(this.sfxBus, 0.07, 0.09, null, 1900);
      } else if (weaponId === 'FIRE') {
        this._toneOn(this.sfxBus, 'triangle', 290, 95, 0.13, 0.11, null, 0.004, false);
        this._noiseOn(this.sfxBus, 0.07, 0.08, null, 900);
      } else if (weaponId === 'RAPID') {
        this._toneOn(this.sfxBus, 'triangle', 540, 185, 0.055, 0.08, null, 0.002, false);
        this._noiseOn(this.sfxBus, 0.032, 0.055, null, 2800);
      } else {
        // Crisp energy blade slash
        this._toneOn(this.sfxBus, 'triangle', 620, 210, 0.068, 0.085, null, 0.002, false);
        this._noiseOn(this.sfxBus, 0.038, 0.055, null, 3200);
      }
    }

    playCoin(isStar) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.coinComboTime < 0.72) {
        this.coinComboStep = Math.min(7, this.coinComboStep + 1);
      } else {
        this.coinComboStep = 0;
      }
      this.coinComboTime = now;
      const mult = Math.pow(1.055, this.coinComboStep);
      if (isStar) {
        this._toneOn(this.sfxBus, 'sine', 659 * mult, 659 * mult, 0.16, 0.12, now, 0.005, true);
        this._toneOn(this.sfxBus, 'sine', 988 * mult, 988 * mult, 0.18, 0.12, now + 0.055, 0.005, true);
        this._toneOn(this.sfxBus, 'triangle', 1319 * mult, 1319 * mult, 0.3, 0.11, now + 0.11, 0.006, true);
      } else {
        this._toneOn(this.sfxBus, 'sine', 987.77 * mult, 987.77 * mult, 0.09, 0.095, now, 0.004, false);
        this._toneOn(this.sfxBus, 'triangle', 1480 * mult, 1480 * mult, 0.19, 0.085, now + 0.04, 0.005, true);
      }
    }

    playDialogue() {
      this._toneOn(this.sfxBus, 'sine', 520, 740, 0.08, 0.055, null, 0.006, true);
    }

    playStomp(combo) {
      const boost = Math.pow(1.1, Math.min(6, combo || 0));
      this._toneOn(this.sfxBus, 'sine', 190 * boost, 520 * boost, 0.11, 0.18, null, 0.004, false);
      this._noiseOn(this.sfxBus, 0.06, 0.07, null, 1800);
    }

    playHit() {
      this._toneOn(this.sfxBus, 'triangle', 260, 110, 0.045, 0.08, null, 0.003, false);
    }

    playBlockBump() {
      this._toneOn(this.sfxBus, 'sine', 155, 82, 0.09, 0.18, null, 0.004, false);
      this._noiseOn(this.sfxBus, 0.035, 0.06, null, 950);
    }

    playBrickBreak() {
      this._noiseOn(this.sfxBus, 0.14, 0.16, null, 1100);
      this._toneOn(this.sfxBus, 'triangle', 180, 62, 0.12, 0.12, null, 0.004, false);
    }

    _canPlay(key, minGapMs) {
      const now = performance.now();
      const prev = this._lastSfx[key] || 0;
      if (now - prev < minGapMs) return false;
      this._lastSfx[key] = now;
      return true;
    }

    playExplosion(big) {
      if (!big && !this._canPlay('exp', 52)) return;
      const dur = big ? 0.65 : 0.28;
      const vol = big ? 0.26 : 0.16;
      this._noiseOn(this.sfxBus, dur, vol, null, big ? 480 : 900);
      this._toneOn(this.sfxBus, 'sine', big ? 115 : 145, 30, dur * 0.9, big ? 0.28 : 0.15, null, 0.005, big);
    }

    playChainZap() {
      if (!this._canPlay('zap', 55)) return;
      this._toneOn(this.sfxBus, 'sawtooth', 1240, 280, 0.09, 0.08, null, 0.002, true);
      this._noiseOn(this.sfxBus, 0.045, 0.06, null, 3800);
    }

    playBladeStorm() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      for (let i = 0; i < 4; i++) {
        this._toneOn(this.sfxBus, 'triangle', 720 + i * 160, 260, 0.12, 0.09, now + i * 0.032, 0.003, true);
      }
      this._noiseOn(this.sfxBus, 0.14, 0.11, now, 3200);
    }

    playShadowLegion() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      // Ominous low "ARISE" horn + crystalline violet shimmer
      this._toneOn(this.sfxBus, 'sawtooth', 110, 82, 0.55, 0.17, now, 0.04, true);
      this._toneOn(this.sfxBus, 'sine', 165, 110, 0.6, 0.15, now, 0.04, true);
      this._toneOn(this.sfxBus, 'triangle', 440, 659, 0.36, 0.09, now + 0.08, 0.02, true);
      this._noiseOn(this.sfxBus, 0.42, 0.13, now, 900);
    }

    playDiveSlam() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._noiseOn(this.sfxBus, 0.34, 0.24, now, 620);
      this._toneOn(this.sfxBus, 'sine', 160, 28, 0.38, 0.28, now, 0.004, true);
      this._toneOn(this.sfxBus, 'sawtooth', 520, 90, 0.18, 0.12, now, 0.003, false);
    }

    playShellKick() {
      this._toneOn(this.sfxBus, 'triangle', 320, 160, 0.08, 0.13, null, 0.003, false);
      this._toneOn(this.sfxBus, 'sine', 540, 820, 0.07, 0.08, null, 0.004, false);
    }

    playPowerup() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [440, 523.25, 659.25, 880].forEach((n, i) => {
        this._toneOn(this.sfxBus, 'triangle', n, n, 0.22, 0.11, now + i * 0.055, 0.006, true);
      });
    }

    playOneUp() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((n, i) => {
        this._toneOn(this.sfxBus, 'triangle', n, n, 0.24, 0.11, now + i * 0.06, 0.006, true);
      });
    }

    playMilestone() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [440, 659.25, 880, 1046.5].forEach((n, i) => {
        this._toneOn(this.sfxBus, 'triangle', n, n, i === 3 ? 0.4 : 0.15, 0.11, now + i * 0.08, 0.008, true);
      });
    }

    playHurt() {
      this._noiseOn(this.sfxBus, 0.16, 0.17, null, 680);
      this._toneOn(this.sfxBus, 'sawtooth', 210, 64, 0.22, 0.17, null, 0.004, false);
    }

    playShieldBreak() {
      this._toneOn(this.sfxBus, 'sine', 820, 210, 0.18, 0.15, null, 0.004, true);
      this._noiseOn(this.sfxBus, 0.14, 0.11, null, 3000);
    }

    playNova() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._noiseOn(this.sfxBus, 0.78, 0.28, now, 1300);
      this._toneOn(this.sfxBus, 'sawtooth', 620, 38, 0.72, 0.22, now, 0.006, true);
      this._toneOn(this.sfxBus, 'sine', 1240, 160, 0.46, 0.14, now, 0.006, true);
    }

    playBossWarning() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        this._toneOn(this.sfxBus, 'sawtooth', 165, 82, 0.42, 0.16, now + i * 0.4, 0.04, true);
        this._toneOn(this.sfxBus, 'sine', 233.08, 110, 0.42, 0.13, now + i * 0.4, 0.04, true);
      }
    }

    playGameOver() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [440, 392, 349.23, 293.66, 220].forEach((n, i) => {
        this._toneOn(this.sfxBus, 'triangle', n, n * 0.96, i === 4 ? 0.52 : 0.17, 0.13, now + i * 0.13, 0.01, true);
      });
    }

    playEnemyShoot() {
      this._toneOn(this.sfxBus, 'triangle', 420, 140, 0.08, 0.065, null, 0.004, false);
    }
  }

  TB.audio = new AudioEngine();
})();
