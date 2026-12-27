(function () {
  const TB = (window.TB = window.TB || {});
  const T = TB.TILE;
  const TID = TB.TILE_ID;

  function rrect(ctx, x, y, w, h, rad) {
    const r = Math.min(rad, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fillRR(ctx, x, y, w, h, rad, fill) {
    rrect(ctx, x, y, w, h, rad);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawCircle(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawDiamond(ctx, cx, cy, hw, hh, fill) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // Crisp branching energy lightning bolt helper (reusable everywhere!)
  TB.drawLightning = function (ctx, x1, y1, x2, y2, color, width, segs, jitter, seed) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const nx = x1 + (x2 - x1) * t;
      const ny = y1 + (y2 - y1) * t;
      const dx = y2 - y1;
      const dy = -(x2 - x1);
      const len = Math.hypot(dx, dy) || 1;
      const off = (TB.hash(Math.floor(seed * 100) + i * 37) - 0.5) * 2 * jitter;
      pts.push({ x: nx + (dx / len) * off, y: ny + (dy / len) * off });
    }
    pts.push({ x: x2, y: y2 });

    // Soft outer glow
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = width * 3.1;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    // Crisp luminous core
    ctx.strokeStyle = '#eef8ff';
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
  };

  function drawRidgeLayer(ctx, camX, speed, baseY, amp, span, seedOffset, color, rimColor, jagged) {
    const startIdx = Math.floor((camX * speed) / span) - 2;
    const endIdx = startIdx + Math.ceil(TB.W / span) + 4;
    ctx.beginPath();
    ctx.moveTo(-20, TB.H + 20);
    const pts = [];
    for (let i = startIdx; i <= endIdx; i++) {
      const h1 = TB.hash(i * 31 + seedOffset);
      pts.push({ x: i * span - camX * speed, y: baseY - h1 * amp });
    }
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k];
      if (k === 0) ctx.lineTo(p.x, p.y);
      else if (jagged) ctx.lineTo(p.x, p.y);
      else {
        const prev = pts[k - 1];
        ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + p.x) * 0.5, (prev.y + p.y) * 0.5);
      }
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x + 20, last.y);
    ctx.lineTo(TB.W + 40, TB.H + 20);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    if (rimColor) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k];
        if (k === 0) ctx.moveTo(p.x, p.y + 0.8);
        else if (jagged) ctx.lineTo(p.x, p.y + 0.8);
        else {
          const prev = pts[k - 1];
          ctx.quadraticCurveTo(prev.x, p.y + 0.8, (prev.x + p.x) * 0.5, (prev.y + p.y) * 0.5 + 0.8);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCloudBank(ctx, cx, cy, cw, ch, topCol, shadowCol) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - cw * 0.48, cy + ch * 0.35);
    ctx.bezierCurveTo(cx - cw * 0.56, cy + ch * 0.25, cx - cw * 0.46, cy - ch * 0.16, cx - cw * 0.2, cy - ch * 0.16);
    ctx.bezierCurveTo(cx - cw * 0.12, cy - ch * 0.52, cx + cw * 0.18, cy - ch * 0.5, cx + cw * 0.26, cy - ch * 0.18);
    ctx.bezierCurveTo(cx + cw * 0.54, cy - ch * 0.16, cx + cw * 0.56, cy + ch * 0.35, cx + cw * 0.44, cy + ch * 0.35);
    ctx.closePath();
    ctx.fillStyle = shadowCol;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.ellipse(cx - cw * 0.04, cy - ch * 0.18, cw * 0.55, ch * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGothicSpire(ctx, x, baseY, h, color, accent) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - 6, baseY);
    ctx.lineTo(x - 4, baseY - h * 0.65);
    ctx.lineTo(x, baseY - h);
    ctx.lineTo(x + 4, baseY - h * 0.65);
    ctx.lineTo(x + 6, baseY);
    ctx.closePath();
    ctx.fill();
    if (accent) {
      ctx.fillStyle = TB.hexRgba(accent, 0.35);
      ctx.fillRect(x - 0.8, baseY - h * 0.58, 1.6, 5);
    }
  }

  // ---- Moody Dark-Fantasy Dimensional Gate Sky & Parallax ----
  TB.drawBackground = function (ctx, biome, camX, time, atmQuality) {
    const rich = atmQuality !== false;

    const sky = ctx.createLinearGradient(0, 0, 0, TB.H * 0.94);
    sky.addColorStop(0, biome.skyTop);
    sky.addColorStop(0.55, biome.skyMid);
    sky.addColorStop(1, biome.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, TB.W, TB.H);

    // Subtle twinkling stars across the upper night sky
    if (rich) {
      for (let i = 0; i < 40; i++) {
        const sx = ((TB.hash(i * 19) * (TB.W + 80) - camX * 0.025) % (TB.W + 80) + TB.W + 80) % (TB.W + 80) - 40;
        const sy = TB.hash(i * 7 + 5) * 118;
        const tw = 0.25 + 0.75 * Math.abs(Math.sin(time * (1.1 + TB.hash(i) * 1.4) + i));
        ctx.fillStyle = TB.hexRgba(i % 5 === 0 ? biome.accent : '#e8eef8', tw * 0.68);
        drawCircle(ctx, sx, sy, i % 7 === 0 ? 1.05 : 0.6, ctx.fillStyle);
      }
    }

    // Looming Distant Dimensional Rift Gate / Moon Eclipse on Horizon (adapts cleanly to any width!)
    const rx = Math.round(TB.W * 0.76);
    const ry = biome.id === 'sunset' ? 104 : 68;
    if (rich) {
      const halo = ctx.createRadialGradient(rx, ry, 6, rx, ry, 84);
      halo.addColorStop(0, TB.hexRgba(biome.sunGlow, 0.36));
      halo.addColorStop(0.45, TB.hexRgba(biome.sunGlow, 0.12));
      halo.addColorStop(1, TB.hexRgba(biome.sunGlow, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(rx, ry, 84, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iconic Vertical Rift Fracture / Eclipse Halo
    ctx.save();
    ctx.translate(rx, ry);
    ctx.strokeStyle = TB.hexRgba(biome.accent, 0.55);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 24, 0.08, 0, Math.PI * 2);
    ctx.stroke();
    const core = ctx.createRadialGradient(0, 0, 1, 0, 0, 20);
    core.addColorStop(0, TB.hexRgba('#f2f8ff', 0.85));
    core.addColorStop(0.45, TB.hexRgba(biome.accent, 0.42));
    core.addColorStop(1, TB.hexRgba(biome.skyTop, 0.05));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 22, 0.08, 0, Math.PI * 2);
    ctx.fill();
    // Subtle orbiting rune ring around the gate
    ctx.rotate(Math.sin(time * 0.4) * 0.08);
    ctx.strokeStyle = TB.hexRgba(biome.sunCore, 0.25);
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 32, 0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Occasional distant serene storm-lightning branch in sky (never blinding!)
    if (rich) {
      const boltCycle = Math.floor(time * 0.45);
      const frac = (time * 0.45) - boltCycle;
      if (TB.hash(boltCycle * 97 + biome.rank.charCodeAt(0)) > 0.62 && frac < 0.09) {
        const bx = 70 + TB.hash(boltCycle * 29) * 320;
        ctx.save();
        ctx.globalAlpha = (1 - frac / 0.09) * 0.52;
        TB.drawLightning(ctx, bx, 0, bx + (TB.hash(boltCycle) - 0.5) * 44, 128, biome.accent, 0.9, 7, 14, boltCycle + time * 10);
        ctx.restore();
      }
    }

    // Diagonal faint moonlight shafts
    if (rich) {
      for (let i = 0; i < 3; i++) {
        const shX = ((rx - 200 + i * 110 - camX * 0.04) + TB.W * 2) % (TB.W + 120) - 60;
        const grad = ctx.createLinearGradient(shX, 0, shX - 80, TB.H * 0.85);
        grad.addColorStop(0, TB.hexRgba(biome.rayColor, 0.045));
        grad.addColorStop(1, TB.hexRgba(biome.rayColor, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(shX, 0);
        ctx.lineTo(shX + 42, 0);
        ctx.lineTo(shX - 70, TB.H * 0.88);
        ctx.lineTo(shX - 118, TB.H * 0.88);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Dark drifting cloud banks
    const cloudSpan = 160;
    const cloudShift = camX * 0.07 + time * 3.8;
    const cStart = Math.floor(cloudShift / cloudSpan) - 1;
    ctx.globalAlpha = 0.55;
    for (let i = cStart; i <= cStart + 5; i++) {
      const cx = i * cloudSpan - cloudShift + TB.hash(i * 17) * 48;
      const cy = 28 + TB.hash(i * 41 + 3) * 52;
      drawCloudBank(ctx, cx, cy, 56 + TB.hash(i * 23) * 46, 15 + TB.hash(i * 11) * 9, biome.cloud, biome.cloudShadow);
    }
    ctx.globalAlpha = 1;

    // Far jagged mountain peaks
    drawRidgeLayer(ctx, camX, 0.14, 156, 62, 82, 11, biome.hillFar, biome.accent, true);

    // Subtle mid veil for effortless figure-ground separation
    const veil = ctx.createLinearGradient(0, 126, 0, 212);
    veil.addColorStop(0, TB.hexRgba(biome.fog, 0));
    veil.addColorStop(1, TB.hexRgba(biome.fog, 0.36));
    ctx.fillStyle = veil;
    ctx.fillRect(0, 126, TB.W, 86);

    // Midground dark-fantasy spires & city ruins
    drawRidgeLayer(ctx, camX, 0.25, 186, 38, 64, 53, biome.hillMid, null, false);
    const spSpan = 88;
    const spStart = Math.floor((camX * 0.25) / spSpan) - 1;
    for (let i = spStart; i <= spStart + Math.ceil(TB.W / spSpan) + 2; i++) {
      const h = TB.hash(i * 61);
      if (h > 0.38) {
        drawGothicSpire(ctx, i * spSpan - camX * 0.25 + 22, 206, 34 + h * 42, biome.hillMid, biome.accent);
      }
    }

    // Near jagged silhouette ridge
    drawRidgeLayer(ctx, camX, 0.42, 214, 22, 54, 97, biome.hillNear, null, true);

    // Subtle allied silhouette cameo (Lyra & Renn sneaking along upper ridge in the far distance!)
    const allyCycle = (time * 0.08 + Math.floor(camX / 900) * 0.37) % 1;
    if (allyCycle > 0.15 && allyCycle < 0.55) {
      const p = (allyCycle - 0.15) / 0.4;
      const ax = p * (TB.W + 60) - 30;
      const ay = 178 - Math.sin(p * Math.PI) * 14;
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.55;
      for (const off of [0, -14]) {
        const bx = ax + off;
        const by = ay + (off === 0 ? 0 : 2) + Math.abs(Math.sin(time * 12 + off)) * -2.5;
        fillRR(ctx, bx - 2, by - 9, 4, 8, 1.5, '#0b0e18');
        drawCircle(ctx, bx, by - 10.5, 2.0, '#0b0e18');
        // Tiny trailing ally scarf glint
        ctx.strokeStyle = off === 0 ? '#7ae8c4' : '#7cd9f5';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(bx - 1, by - 8.5);
        ctx.lineTo(bx - 7, by - 7 + Math.sin(time * 14 + off) * 1.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Horizon mist glow behind foreground gameplay plane
    const mist = ctx.createLinearGradient(0, 176, 0, TB.H);
    mist.addColorStop(0, TB.hexRgba(biome.fog, 0));
    mist.addColorStop(0.58, TB.hexRgba(biome.fog, 0.28));
    mist.addColorStop(1, TB.hexRgba(biome.fog, 0.42));
    ctx.fillStyle = mist;
    ctx.fillRect(0, 176, TB.W, TB.H - 176);

    // Ambient floating mana motes / ash / spirit wisps
    if (rich) {
      for (let i = 0; i < 20; i++) {
        const px = ((TB.hash(i * 41) * TB.W - camX * 0.55 + time * -10) % TB.W + TB.W) % TB.W;
        const py = biome.ambient === 'embers'
          ? (TB.H - ((TB.hash(i * 23) * TB.H + time * (18 + (i % 4) * 6)) % TB.H))
          : ((TB.hash(i * 29) * TB.H + Math.sin(time * 1.6 + i) * 14 + time * 5) % TB.H);
        ctx.globalAlpha = 0.2 + 0.45 * Math.abs(Math.sin(time * 2.2 + i));
        drawCircle(ctx, px, py, i % 4 === 0 ? 1.6 : 0.95, i % 3 === 0 ? biome.accent : '#d8e8f8');
      }
      ctx.globalAlpha = 1;
    }
  };

  // Glowing abyssal mist / arcane river / magma horizon
  TB.drawPitHazard = function (ctx, biome, camX, time) {
    const baseY = TB.H - 11;
    const g = ctx.createLinearGradient(0, baseY - 3, 0, TB.H + 8);
    g.addColorStop(0, biome.pitHi);
    g.addColorStop(0.3, biome.pitColor);
    g.addColorStop(1, '#090b12');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-10, TB.H + 10);
    for (let x = -10; x <= TB.W + 20; x += 12) {
      ctx.lineTo(x, baseY + Math.sin((x + camX) * 0.048 + time * 2.8) * 1.8);
    }
    ctx.lineTo(TB.W + 20, TB.H + 10);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = TB.hexRgba('#eef8ff', 0.26);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let x = -10; x <= TB.W + 20; x += 14) {
      const wy = baseY + 1 + Math.sin((x + camX) * 0.048 + time * 2.8) * 1.8;
      if (x === -10) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  };

  TB.drawContactShadow = function (ctx, cx, shadowY, width, distY) {
    const fade = TB.clamp(1 - distY / 72, 0, 1);
    if (fade <= 0.05) return;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 8, 16, ' + (0.42 * fade).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(cx, shadowY, width * (0.62 + 0.38 * fade), 2.1 * (0.62 + 0.38 * fade), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // ---- Original Dark-Fantasy Dungeon Auto-Tiles (Zero Mario bricks/pipes/? blocks!) ----
  TB.drawTile = function (ctx, id, sx, sy, biome, time, extra, nb, col, row) {
    const x = sx;
    const y = sy;
    if (x + T < -4 || x > TB.W + 4 || y + T < -4 || y > TB.H + 4) return;
    const seed = TB.hash((col || 0) * 131 + (row || 0) * 977);
    const nL = nb ? nb.left : false;
    const nR = nb ? nb.right : false;
    const nT = nb ? nb.top : false;

    switch (id) {
      case TID.GROUND: {
        const gGrad = ctx.createLinearGradient(0, y + 3, 0, y + T);
        gGrad.addColorStop(0, TB.lerpHex(biome.dirt, biome.dirtDark, 0.22));
        gGrad.addColorStop(1, biome.dirt);
        ctx.fillStyle = gGrad;
        const lr = nL ? 0 : 2.6;
        const rr = nR ? 0 : 2.6;
        ctx.beginPath();
        ctx.moveTo(x + lr, y + 3);
        ctx.lineTo(x + T - rr, y + 3);
        ctx.lineTo(x + T, y + 3 + rr);
        ctx.lineTo(x + T, y + T + 0.5);
        ctx.lineTo(x, y + T + 0.5);
        ctx.lineTo(x, y + 3 + lr);
        ctx.closePath();
        ctx.fill();

        if (!nL) {
          ctx.fillStyle = TB.hexRgba(biome.dirtDark, 0.6);
          ctx.fillRect(x, y + 5, 2.6, T - 4.5);
        }
        if (!nR) {
          ctx.fillStyle = TB.hexRgba(biome.dirtDark, 0.6);
          ctx.fillRect(x + T - 2.6, y + 5, 2.6, T - 4.5);
          // Trailing obsidian chain/root over pit cliff
          ctx.strokeStyle = TB.hexRgba(biome.accent, 0.35);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + T - 0.5, y + 5.5);
          ctx.quadraticCurveTo(x + T + 1.8, y + 10.5, x + T + 0.2, y + 15);
          ctx.stroke();
        }

        if (seed > 0.42) fillRR(ctx, x + 2.5 + seed * 6, y + 8.6, 4.8, 2.6, 1.2, TB.hexRgba(biome.dirtDark, 0.6));
        if (seed < 0.55) fillRR(ctx, x + 1.8 + (1 - seed) * 7, y + 12.2, 3.2, 2.0, 0.9, TB.hexRgba(biome.dirtLight, 0.45));

        // Carved slate rim with cool moonlight/arcane edge trim
        const capX = nL ? x - 0.5 : x - 1;
        const capW = T + (nL ? 0.5 : 1) + (nR ? 0.5 : 1);
        ctx.fillStyle = 'rgba(6, 8, 16, 0.28)';
        ctx.fillRect(x, y + 5.2, T + 0.5, 2.2);
        fillRR(ctx, capX, y + 0.9, capW, 5.4, nL && nR ? 0 : 2.2, biome.groundTopLo);
        fillRR(ctx, capX, y - 0.1, capW, 4.5, nL && nR ? 0 : 2.2, biome.groundTop);
        ctx.fillStyle = biome.groundTopHi;
        ctx.fillRect(nL ? x : x + 2, y, nL && nR ? T + 0.5 : T - 4, 1.4);
        // Subtle glowing rune hairline on select tiles
        if (seed > 0.84) {
          ctx.fillStyle = TB.hexRgba(biome.accent, 0.52);
          ctx.fillRect(x + 4, y + 3.2, 8, 0.9);
        }
        break;
      }

      case TID.GROUND_DEEP: {
        const depthT = TB.clamp(((row || 13) - 12) / 5.5, 0, 1);
        const deepBase = TB.lerpHex(biome.dirt, '#0a0d14', depthT * 0.52);
        const deepDark = TB.lerpHex(biome.dirtDark, '#06080d', depthT * 0.48);
        const deepLight = TB.lerpHex(biome.dirtLight, biome.dirt, depthT * 0.55);
        ctx.fillStyle = deepBase;
        ctx.fillRect(x - 0.2, y - 0.2, T + 0.5, T + 0.5);
        if ((row || 0) % 2 === 1) {
          ctx.fillStyle = TB.hexRgba(deepDark, 0.26);
          ctx.beginPath();
          const wy = y + 6 + Math.sin((col || 0) * 0.9) * 2.0;
          ctx.moveTo(x - 0.2, wy);
          ctx.lineTo(x + T + 0.4, y + 6 + Math.sin(((col || 0) + 1) * 0.9) * 2.0);
          ctx.lineTo(x + T + 0.4, y + T + 0.5);
          ctx.lineTo(x - 0.2, y + T + 0.5);
          ctx.closePath();
          ctx.fill();
        }
        if (seed > 0.68) fillRR(ctx, x + 3 + seed * 5, y + 5 + (seed - 0.6) * 14, 5.2, 2.8, 1.2, TB.hexRgba(deepDark, 0.5));
        else if (seed < 0.25) fillRR(ctx, x + 2 + seed * 18, y + 7, 4.0, 2.2, 1.0, TB.hexRgba(deepLight, 0.34));
        if (!nL) { ctx.fillStyle = TB.hexRgba(deepDark, 0.65); ctx.fillRect(x, y, 2.8, T + 0.5); }
        if (!nR) { ctx.fillStyle = TB.hexRgba(deepDark, 0.65); ctx.fillRect(x + T - 2.8, y, 2.8, T + 0.5); }
        break;
      }

      case TID.BRICK: {
        // Dark carved basalt dungeon masonry
        const shade = (seed - 0.5) * 0.16;
        const bCol = shade > 0 ? TB.lerpHex(biome.brick, biome.brickHi, shade) : TB.lerpHex(biome.brick, biome.brickLo, -shade);
        fillRR(ctx, x + 0.2, y + 0.2, T - 0.4, T - 0.4, 1.8, biome.brickLo);
        fillRR(ctx, x + 1, y + 1, 6.6, 6.2, 1.0, bCol);
        fillRR(ctx, x + 8.5, y + 1, 6.5, 6.2, 1.0, biome.brick);
        fillRR(ctx, x + 1, y + 8.5, 3.2, 6.2, 0.9, biome.brick);
        fillRR(ctx, x + 5.2, y + 8.5, 6.6, 6.2, 1.0, bCol);
        fillRR(ctx, x + 12.8, y + 8.5, 2.4, 6.2, 0.7, biome.brick);
        ctx.fillStyle = TB.hexRgba(biome.brickHi, 0.5);
        ctx.fillRect(x + 1.5, y + 1.2, 5.4, 1.0);
        ctx.fillRect(x + 9.0, y + 1.2, 5.2, 1.0);
        break;
      }

      case TID.QBLOCK: {
        // Sealed Mana Reliquary (dark forged-iron cube + pulsing cyan/violet rune diamond!)
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.5 + (col || 0) * 0.6);
        const sigil = TB.lerpHex('#62c4f0', '#b794ff', pulse);
        drawCircle(ctx, x + T / 2, y + T / 2, 11, TB.hexRgba(sigil, 0.16 + pulse * 0.08));
        fillRR(ctx, x + 0.3, y + 0.3, T - 0.6, T - 0.6, 2.4, '#111521');
        fillRR(ctx, x + 1.2, y + 1.2, T - 2.4, T - 2.4, 1.9, '#2b334a');
        ctx.strokeStyle = TB.hexRgba(sigil, 0.55);
        ctx.lineWidth = 0.9;
        rrect(ctx, x + 2.2, y + 2.2, T - 4.4, T - 4.4, 1.4);
        ctx.stroke();
        // Glowing diamond core sigil
        drawDiamond(ctx, x + T / 2, y + T / 2, 3.8 + pulse * 0.5, 4.6 + pulse * 0.5, sigil);
        drawDiamond(ctx, x + T / 2, y + T / 2, 1.8, 2.3, '#f0fbff');
        break;
      }

      case TID.QBLOCK_USED:
        fillRR(ctx, x + 0.4, y + 0.4, T - 0.8, T - 0.8, 2.2, '#141720');
        fillRR(ctx, x + 1.4, y + 1.4, T - 2.8, T - 2.8, 1.8, '#282d3b');
        drawDiamond(ctx, x + T / 2, y + T / 2, 2.4, 2.8, '#171b26');
        break;

      case TID.SOLID_STONE:
        fillRR(ctx, x + 0.2, y + 0.2, T - 0.4, T - 0.4, 2.0, biome.stoneLo);
        fillRR(ctx, x + 1.1, y + 1.1, T - 2.2, T - 2.2, 1.6, biome.stone);
        fillRR(ctx, x + 3.2, y + 3.2, T - 6.4, T - 6.4, 1.1, TB.lerpHex(biome.stone, biome.stoneHi, 0.2));
        ctx.fillStyle = TB.hexRgba(biome.stoneHi, 0.4);
        ctx.fillRect(x + 2, y + 1.3, T - 4, 1.1);
        break;

      case TID.BUNKER:
        fillRR(ctx, x + 0.2, y + 0.2, T - 0.4, T - 0.4, 1.6, '#0e111a');
        fillRR(ctx, x + 1.0, y + 1.0, T - 2.0, T - 2.0, 1.2, '#343c4f');
        ctx.fillStyle = 'rgba(130, 196, 235, 0.14)';
        ctx.fillRect(x + 1.8, y + 1.4, T - 3.6, 1.3);
        ctx.fillStyle = '#202633';
        ctx.fillRect(x + 1.5, y + 7.5, T - 3, 1.2);
        for (const [rx, ry] of [[3.2, 3.8], [12.8, 3.8], [3.2, 12.2], [12.8, 12.2]]) {
          drawCircle(ctx, x + rx, y + ry, 0.85, '#7c8ca8');
        }
        break;

      case TID.PIPE_TL:
      case TID.PIPE_TR: {
        // Carved Obsidian Rune Obelisk Pillar (replaces Mario green pipe!)
        const isL = id === TID.PIPE_TL;
        const grad = ctx.createLinearGradient(isL ? x : x - T, y, isL ? x + T * 2 : x + T, y);
        grad.addColorStop(0, biome.pipeDark);
        grad.addColorStop(0.28, biome.pipeLight);
        grad.addColorStop(0.55, biome.pipeMid);
        grad.addColorStop(1, biome.pipeDark);
        ctx.fillStyle = grad;
        ctx.fillRect(isL ? x + 1 : x, y + 7, T - 1, 9.5);
        // Subtle glowing vertical rune channel seam
        ctx.fillStyle = TB.hexRgba(biome.accent, 0.52);
        if (isL) ctx.fillRect(x + T - 1.2, y + 7, 1.2, 9.5);
        else ctx.fillRect(x, y + 7, 1.2, 9.5);
        // Stone collar crown
        fillRR(ctx, isL ? x - 1.2 : x - 2, y, T + 2.2, 7.2, 1.6, biome.outline);
        ctx.save();
        rrect(ctx, isL ? x - 0.3 : x - 1.4, y + 0.8, T + 1.4, 5.6, 1.2);
        ctx.clip();
        ctx.fillStyle = grad;
        ctx.fillRect(isL ? x - 1 : x - T, y, T * 2 + 2, 8);
        ctx.fillStyle = TB.hexRgba(biome.accent, 0.45);
        ctx.fillRect(x - 1, y + 4.8, T + 2, 1.2);
        ctx.restore();
        break;
      }

      case TID.PIPE_BL:
      case TID.PIPE_BR: {
        const isL = id === TID.PIPE_BL;
        const grad = ctx.createLinearGradient(isL ? x : x - T, y, isL ? x + T * 2 : x + T, y);
        grad.addColorStop(0, biome.pipeDark);
        grad.addColorStop(0.28, biome.pipeLight);
        grad.addColorStop(0.55, biome.pipeMid);
        grad.addColorStop(1, biome.pipeDark);
        ctx.fillStyle = biome.outline;
        ctx.fillRect(isL ? x + 0.4 : x, y, T - 0.4, T + 0.5);
        ctx.fillStyle = grad;
        ctx.fillRect(isL ? x + 1.3 : x, y, T - 1.3, T + 0.5);
        // Pulsing center energy conduit
        ctx.fillStyle = TB.hexRgba(biome.accent, 0.32 + 0.16 * Math.sin(time * 3 + (row || 0)));
        if (isL) ctx.fillRect(x + T - 1.2, y, 1.2, T + 0.5);
        else ctx.fillRect(x, y, 1.2, T + 0.5);
        break;
      }

      case TID.BRIDGE: {
        // Obsidian/Iron Runic Catwalk
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        fillRR(ctx, x, y + 3.5, T, 4, 1, 'rgba(0,0,0,0.28)');
        fillRR(ctx, x + 0.2, y, T - 0.4, 4.8, 1.2, biome.bridgeDark);
        fillRR(ctx, x + 0.6, y + 0.4, T - 1.2, 3.0, 0.9, biome.bridge);
        ctx.fillStyle = TB.hexRgba(biome.accent, 0.42);
        ctx.fillRect(x + 2, y + 0.6, T - 4, 0.9);
        drawCircle(ctx, x + 3, y + 2.4, 0.7, '#1b202e');
        drawCircle(ctx, x + T - 3, y + 2.4, 0.7, '#1b202e');
        break;
      }

      case TID.CRUMBLE: {
        const warn = extra && extra.shaking;
        const sh = warn ? Math.sin(time * 58) * 1.4 : 0;
        fillRR(ctx, x + sh + 0.4, y, T - 0.8, 5.4, 1.2, '#141720');
        fillRR(ctx, x + sh + 1.0, y + 0.6, T - 2.0, 3.8, 0.9, warn ? '#c25b64' : '#5e566e');
        ctx.strokeStyle = warn ? '#ffd4c7' : '#1b1d29';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(x + sh + 5.5, y + 0.6);
        ctx.lineTo(x + sh + 4.4, y + 3);
        ctx.lineTo(x + sh + 6.2, y + 4.6);
        ctx.stroke();
        break;
      }

      case TID.SPRING: {
        // Gravity Rune Pad (glowing upward chevron aura)
        const comp = extra && extra.comp > 0 ? extra.comp * 3.5 : 0;
        const pulse = 0.5 + 0.5 * Math.sin(time * 6);
        drawCircle(ctx, x + T / 2, y + 7, 10, TB.hexRgba('#78daf5', 0.16 + pulse * 0.1));
        fillRR(ctx, x + 1, y + 10.5, T - 2, 5.2, 1.6, '#1c2233');
        fillRR(ctx, x + 1.8, y + 6.5 + comp, T - 3.6, 4.2, 1.6, '#364b6e');
        // Glowing levitation chevron
        ctx.strokeStyle = '#8ce6ff';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + 4.5, y + 6 + comp - pulse * 1.5);
        ctx.lineTo(x + T / 2, y + 2.5 + comp - pulse * 1.5);
        ctx.lineTo(x + T - 4.5, y + 6 + comp - pulse * 1.5);
        ctx.stroke();
        break;
      }

      case TID.CRATE:
        // Supply Coffer
        fillRR(ctx, x + 0.5, y + 0.5, T - 1, T - 1, 2, '#1c1f2b');
        fillRR(ctx, x + 1.4, y + 1.4, T - 2.8, T - 2.8, 1.4, '#4a4e66');
        ctx.strokeStyle = '#2b3042';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + 2.8, y + 13.2);
        ctx.lineTo(x + 13.2, y + 2.8);
        ctx.stroke();
        ctx.strokeStyle = '#79c9e8';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(x + 2.6, y + 2.6, T - 5.2, T - 5.2);
        drawDiamond(ctx, x + T / 2, y + T / 2, 2.2, 2.8, '#8fe2ff');
        break;

      case TID.BARREL: {
        // Volatile Crimson-Amber Mana Crystal Canister
        const pulse = 0.5 + 0.5 * Math.sin(time * 7);
        drawCircle(ctx, x + T / 2, y + T / 2, 11, TB.hexRgba('#ed6b6b', 0.14 + pulse * 0.1));
        fillRR(ctx, x + 2.2, y + 1.2, T - 4.4, T - 1.2, 3, '#1f1018');
        const bg = ctx.createLinearGradient(x + 2, y, x + T - 2, y);
        bg.addColorStop(0, '#5e2130');
        bg.addColorStop(0.35, '#c45263');
        bg.addColorStop(0.75, '#913447');
        bg.addColorStop(1, '#421622');
        fillRR(ctx, x + 3.0, y + 2.0, T - 6.0, T - 2.8, 2.2, bg);
        ctx.fillStyle = '#242938';
        ctx.fillRect(x + 2.5, y + 4.4, T - 5, 1.5);
        ctx.fillRect(x + 2.5, y + 11.2, T - 5, 1.5);
        drawDiamond(ctx, x + T / 2, y + 8.5, 2.6, 3.0, TB.lerpHex('#f29e74', '#fff2d6', pulse));
        break;
      }
    }

    if (id === TID.GROUND && !nT) {
      TB.drawSurfaceProp(ctx, x, y, biome, time, seed, col || 0);
    }
  };

  // Spaced Dark-Fantasy Mana Lanterns & Lichen Blades
  TB.drawSurfaceProp = function (ctx, x, y, biome, time, seed, col) {
    const sway = Math.sin(time * 2.4 + col * 0.7) * 1.1;
    const isLanternSlot = ((col % 11) + 11) % 11 === 4 && seed < 0.7;
    if (isLanternSlot) {
      // Grounded wrought-iron mana lantern with visible rim highlight & stone pedestal
      fillRR(ctx, x + 5.2, y - 2.2, 5.4, 2.6, 0.8, '#3b4863');
      fillRR(ctx, x + 6.9, y - 14.5, 2.2, 13.0, 0.8, '#465573');
      ctx.fillStyle = TB.hexRgba(biome.accent, 0.48);
      ctx.fillRect(x + 7.2, y - 13.5, 0.7, 11.2);
      fillRR(ctx, x + 5.0, y - 15.0, 8.6, 1.9, 0.8, '#536485');
      // Thin hanging chain down to crystal cage
      ctx.strokeStyle = '#6c80a6';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 11.8, y - 13.3);
      ctx.lineTo(x + 11.8, y - 11.6);
      ctx.stroke();
      const glow = 0.55 + 0.25 * Math.sin(time * 3.2 + col);
      drawCircle(ctx, x + 11.8, y - 9.8, 8.2, TB.hexRgba(biome.accent, glow * 0.26));
      drawDiamond(ctx, x + 11.8, y - 9.8, 2.3, 3.3, biome.accent);
      drawDiamond(ctx, x + 11.8, y - 9.8, 0.9, 1.4, '#f4fcff');
    } else if (seed > 0.74) {
      // Subtle dark-teal wind-swept lichen blades
      ctx.strokeStyle = biome.groundTopHi;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 0.5);
      ctx.quadraticCurveTo(x + 4 + sway, y - 3.5, x + 2.5 + sway, y - 5);
      ctx.moveTo(x + 9, y + 0.5);
      ctx.quadraticCurveTo(x + 9 + sway * 1.1, y - 3.8, x + 10 + sway, y - 5.6);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (seed > 0.54 && seed < 0.6) {
      // Small glowing crystal pebble
      drawDiamond(ctx, x + 7.5, y - 1.5, 1.8, 2.4, TB.hexRgba(biome.accent, 0.55));
    }
  };

  // ---- Midair Dimensional Boost Ring Gate ----
  TB.drawRingGate = function (ctx, rg, camX, time) {
    const x = rg.x - camX;
    if (x < -40 || x > TB.W + 40) return;
    const y = rg.y + Math.sin(time * 3 + rg.seed) * 2.5;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5 + rg.seed);
    ctx.save();
    const col = rg.passed ? '#6cd4a6' : '#7adcf5';
    ctx.strokeStyle = TB.hexRgba(col, rg.passed ? 0.14 : (0.28 + pulse * 0.14));
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(x, y, 7, 17, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(x, y, 7, 17, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (!rg.passed) {
      const a = time * 4.2 + rg.seed;
      drawCircle(ctx, x + Math.cos(a) * 7, y + Math.sin(a) * 17, 1.9, '#eefaff');
    }
    ctx.restore();
  };

  // ---- Serene Vertical Mana-Wind Updraft ----
  TB.drawUpdraft = function (ctx, u, camX, time) {
    const x = u.x - camX;
    if (x + u.w < -20 || x > TB.W + 20) return;
    ctx.save();
    const g = ctx.createLinearGradient(0, u.y + u.h, 0, u.y);
    g.addColorStop(0, 'rgba(130, 210, 245, 0.22)');
    g.addColorStop(0.65, 'rgba(155, 195, 255, 0.1)');
    g.addColorStop(1, 'rgba(155, 195, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, u.y, u.w, u.h);

    ctx.strokeStyle = 'rgba(200, 240, 255, 0.36)';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    const streams = Math.max(2, Math.floor(u.w / 14));
    for (let i = 0; i < streams; i++) {
      const sx = x + ((i + 0.5) / streams) * u.w;
      const t = (time * 1.05 + i * 0.37) % 1;
      const sy = u.y + u.h - t * u.h;
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.68;
      ctx.beginPath();
      ctx.moveTo(sx + Math.sin(t * 9 + i) * 2.5, sy);
      ctx.lineTo(sx - Math.sin(t * 9 + i) * 2.5, sy - 14);
      ctx.stroke();
    }
    ctx.restore();
  };

  // ---- Protagonist: Kaelen (Original Awakened Shadow-Hunter — dark trenchcoat, glowing eyes, blade & lightning aura!) ----
  TB.drawPlayer = function (ctx, p, camX, time) {
    // Dark shadow-violet dash afterimages!
    if (p.ghosts && p.ghosts.length) {
      for (const g of p.ghosts) {
        ctx.save();
        ctx.globalAlpha = g.alpha * 0.52;
        fillRR(ctx, g.x - camX - 4.5, g.y - 21, 9, 20, 4, '#141326');
        drawCircle(ctx, g.x - camX + (p.facing > 0 ? 1.5 : -1.5), g.y - 17, 1.3, '#6ce6ff');
        ctx.restore();
      }
    }

    if (p.invuln > 0 && Math.floor(time * 22) % 2 === 0 && !p.starTimer) return;
    const cx = p.x - camX + p.w / 2;
    const bottomY = p.y + p.h;
    const awakened = p.starTimer > 0;
    const eyeCol = awakened ? '#c99eff' : '#6ce6ff';

    // Flowing billowing dark-indigo longcoat mantle / shadow-tails behind hero!
    if (p.trail && p.trail.length > 2) {
      ctx.save();
      const pts = p.trail.map((pt, i) => ({
        x: pt.x - camX,
        y: pt.y + 4 + Math.sin(time * 11 - i * 0.85) * (i * 0.42),
      }));
      // Outer shadowy tail
      ctx.strokeStyle = awakened ? '#573699' : '#1b1d2e';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < pts.length - 1; i++) {
        const t = 1 - i / pts.length;
        ctx.lineWidth = 1.6 + t * 5.2;
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
        ctx.stroke();
      }
      // Subtle glowing inner hem streak
      ctx.strokeStyle = TB.hexRgba(awakened ? '#c99eff' : '#66d6f5', 0.45);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + 1.5);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y + 1.5);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle bio-lightning aura during Dash, Awakening, Dive-Slam, or High Combo!
    if (awakened || p.dashing || p.slamming || p.speedBoostTimer > 0) {
      const auraR = awakened ? 24 : p.slamming ? 19 : 15;
      const halo = ctx.createRadialGradient(cx, bottomY - 11, 2, cx, bottomY - 11, auraR);
      halo.addColorStop(0, TB.hexRgba(awakened || p.slamming ? '#b084ff' : '#5ce0ff', awakened ? 0.42 : 0.28));
      halo.addColorStop(1, 'rgba(92, 224, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, bottomY - 11, auraR, 0, Math.PI * 2);
      ctx.fill();

      const boltTick = Math.floor(time * 26);
      if (boltTick % 2 === 0 || p.dashing || p.slamming) {
        TB.drawLightning(
          ctx,
          cx + (TB.hash(boltTick * 7) - 0.5) * 12,
          bottomY - 2,
          cx + (TB.hash(boltTick * 19) - 0.5) * 18,
          bottomY - 24,
          awakened || p.slamming ? '#c08eff' : '#5ce6ff',
          1.0,
          4,
          6.0,
          boltTick
        );
      }
    }

    // Arcane barrier shield bubble
    if (p.shield) {
      const sr = 14.5 + Math.sin(time * 5.2) * 0.7;
      ctx.save();
      const sg = ctx.createRadialGradient(cx - 2, bottomY - 14, 2, cx, bottomY - 11, sr);
      sg.addColorStop(0, 'rgba(110, 210, 255, 0.05)');
      sg.addColorStop(0.8, 'rgba(145, 195, 255, 0.14)');
      sg.addColorStop(1, 'rgba(165, 232, 255, 0.58)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, bottomY - (p.crouching ? 7 : 11), sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(p.scaleX || 1, p.scaleY || 1);

    // Sleek Shadow-Flip spin midair
    if (!p.onGround && p.flipping) {
      ctx.translate(0, -10.5);
      ctx.rotate(p.flipAngle * p.facing);
      fillRR(ctx, -5.5, -6, 11, 12, 4.5, '#171926');
      ctx.strokeStyle = eyeCol;
      ctx.lineWidth = 1.0;
      ctx.strokeRect(-4, -3, 8, 6);
      drawCircle(ctx, 2, -1, 1.1, eyeCol);
      ctx.restore();
      drawEnergyBlade(ctx, cx, bottomY - 10.5, p.aimX, p.aimY, p.weapon, p.muzzleFlash, p.recoil || 0);
      drawDashPip(ctx, p, cx, bottomY);
      return;
    }

    const crouch = p.crouching ? 5.2 : 0;
    const runPhase = p.runAnim * 12;
    const moving = Math.abs(p.vx) > 10 && p.onGround && !p.crouching;
    const lean = p.dashing ? 0.3 * p.facing : (moving ? 0.14 * (p.vx / TB.PHYSICS.RUN_SPEED) : 0.03 * p.facing);
    ctx.rotate(lean);
    if (p.facing < 0) ctx.scale(-1, 1);

    const bob = moving ? Math.abs(Math.sin(runPhase)) * -1.4 : Math.sin(time * 3.2) * 0.35;

    // Dark slim hunter boots & legs
    const swing = moving ? Math.sin(runPhase) * 4.8 : (!p.onGround ? 3.5 : 0);
    fillRR(ctx, -2.8 - swing * 0.85, -7.2 + crouch * 0.4, 3.6, 5.4, 1.4, '#111420');
    fillRR(ctx, -2.9 - swing * 0.85, -3.0, 4.8, 3.0, 1.2, '#1d2130');
    fillRR(ctx, -0.8 + swing, -7.2 + crouch * 0.4, 3.8, 5.4, 1.4, '#1a1e2e');
    fillRR(ctx, -0.8 + swing, -3.0, 5.0, 3.0, 1.2, '#292f45');

    // Sleek High-Collared Obsidian Trenchcoat Torso
    const ty = -15.2 + crouch + bob;
    // Lower billowing coat hem behind legs
    ctx.fillStyle = '#171b2b';
    ctx.beginPath();
    ctx.moveTo(-4.2, ty + 6);
    ctx.lineTo(3.8, ty + 6);
    ctx.lineTo(4.8, -3 + crouch * 0.3);
    ctx.lineTo(-6.2, -2.4 + crouch * 0.3);
    ctx.closePath();
    ctx.fill();
    // Main fitted jacket
    fillRR(ctx, -4.6, ty, 9.2, 9.0, 2.8, '#0c0e17');
    fillRR(ctx, -3.9, ty + 0.6, 7.8, 7.8, 2.2, '#1d2336');
    // Subtle dark turtleneck + silver zipper seam + high popped collar
    ctx.fillStyle = '#0f121c';
    ctx.fillRect(0.2, ty + 0.8, 2.4, 7.2);
    ctx.fillStyle = TB.hexRgba(eyeCol, 0.52);
    ctx.fillRect(1.1, ty + 1.0, 0.8, 6.2); // glowing inner energy trim
    // Popped trench collar
    ctx.fillStyle = '#252c45';
    ctx.beginPath();
    ctx.moveTo(-4.2, ty + 1.6);
    ctx.lineTo(-5.0, ty - 2.6);
    ctx.lineTo(-1.0, ty + 0.2);
    ctx.lineTo(3.6, ty - 1.6);
    ctx.lineTo(4.0, ty + 1.6);
    ctx.closePath();
    ctx.fill();

    // Sculpted Head + Sharp Dark Swept Hair + Glowing Hunter Eye!
    const hy = -22.2 + crouch + bob;
    fillRR(ctx, -4.0, hy + 0.4, 7.8, 7.0, 3.0, '#e8d4c5');
    // Subtle cool chin/jaw shadow
    ctx.fillStyle = 'rgba(26, 28, 48, 0.16)';
    ctx.fillRect(-3.6, hy + 4.8, 7.2, 2.2);
    // Luminous sharp hunter eye + tiny flare glint!
    fillRR(ctx, 0.8, hy + 3.0, 2.6, 1.3, 0.6, eyeCol);
    drawCircle(ctx, 2.3, hy + 3.6, 2.4, TB.hexRgba(eyeCol, 0.3));

    // Sleek layered dark anime-inspired hair silhouette
    ctx.fillStyle = '#0f121f';
    ctx.beginPath();
    ctx.moveTo(-4.8, hy + 3.2);
    ctx.lineTo(-5.6, hy - 0.8);
    ctx.lineTo(-3.2, hy - 3.6);
    ctx.lineTo(1.2, hy - 3.8);
    ctx.lineTo(4.8, hy - 1.6);
    ctx.lineTo(4.6, hy + 1.4);
    ctx.lineTo(2.4, hy + 2.4);
    ctx.lineTo(1.6, hy + 0.8);
    ctx.lineTo(-1.2, hy + 2.0);
    ctx.closePath();
    ctx.fill();
    // Subtle cool moonlight rim on hair crown
    ctx.strokeStyle = TB.hexRgba(awakened ? '#d5b5ff' : '#8fdcff', 0.45);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-3.0, hy - 3.2);
    ctx.lineTo(1.1, hy - 3.4);
    ctx.lineTo(4.0, hy - 1.6);
    ctx.stroke();

    ctx.restore();

    const shoulderY = bottomY - (p.crouching ? 8.2 : 12.2) + bob;
    drawEnergyBlade(ctx, cx, shoulderY, p.aimX, p.aimY, p.weapon, p.muzzleFlash, p.recoil || 0);
    drawDashPip(ctx, p, cx, bottomY);
  };

  function drawDashPip(ctx, p, cx, bottomY) {
    if (!p.dashCooldown || p.dashCooldown <= 0) return;
    const pct = 1 - TB.clamp(p.dashCooldown / TB.PHYSICS.DASH_COOLDOWN, 0, 1);
    ctx.save();
    fillRR(ctx, cx - 7.5, bottomY + 3.5, 15, 2.2, 1.1, 'rgba(10, 14, 24, 0.55)');
    fillRR(ctx, cx - 7.5, bottomY + 3.5, 15 * pct, 2.2, 1.1, '#7ce3ff');
    ctx.restore();
  }

  // Sleek Spectral Shadow-Dagger / Energy Blade (replaces chunky gun!)
  function drawEnergyBlade(ctx, ox, oy, ax, ay, weapon, flash, recoil) {
    const def = TB.WEAPONS[weapon] || TB.WEAPONS.RIFLE;
    const lenNorm = Math.hypot(ax, ay) || 1;
    const dx = ax / lenNorm;
    const dy = ay / lenNorm;
    const ang = Math.atan2(dy, dx);
    const thrust = flash > 0 ? 3.5 : -recoil * 2;
    const bladeLen = weapon === 'LASER' ? 14 : 11;

    ctx.save();
    ctx.translate(ox + dx * (3 + thrust), oy + dy * (3 + thrust));
    ctx.rotate(ang);
    // Dark wrapped hilt
    fillRR(ctx, -3, -1.3, 4.5, 2.6, 1, '#1a1f2e');
    // Subtle outer blade aura
    ctx.fillStyle = TB.hexRgba(def.color, 0.34);
    ctx.beginPath();
    ctx.moveTo(1, -3.2);
    ctx.lineTo(bladeLen + 3.5, 0);
    ctx.lineTo(1, 3.2);
    ctx.closePath();
    ctx.fill();
    // Tapered crystal-edge dagger blade
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(1, -1.8);
    ctx.lineTo(bladeLen + 2, 0);
    ctx.lineTo(1, 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.core;
    ctx.fillRect(1.5, -0.5, bladeLen - 2, 1.0);

    // Crescent slash burst on attack!
    if (flash > 0) {
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(4, 0, 10, -0.95, 0.95);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(5, 0, 9.5, -0.75, 0.75);
      ctx.stroke();
    }
    ctx.restore();
  }

  TB.drawAimReticle = function (ctx, p, camX, targetWorld) {
    if (!targetWorld) return;
    const sx = targetWorld.x - camX;
    const sy = targetWorld.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 224, 255, 0.58)';
    ctx.lineWidth = 1.0;
    drawDiamond(ctx, sx, sy, 5.2, 5.2, 'rgba(130, 224, 255, 0.08)');
    ctx.stroke();
    drawCircle(ctx, sx, sy, 1.1, '#e6f9ff');
    ctx.restore();
  };

  // ---- 100% Original Dark-Fantasy Dungeon Monsters (NO Mario Mushrooms/Turtles!) ----
  TB.drawEnemy = function (ctx, e, camX, time, player, world) {
    const x = e.x - camX;
    const y = e.y;
    if (x + e.w < -24 || x > TB.W + 24) return;
    const flash = e.hitFlash > 0;
    const wobble = Math.sin(time * 9 + e.animSeed);

    if (e.type === 'goombot') {
      // Ash Imp (Shadow Stalker) — horned hunched obsidian beast with glowing amber eyes!
      ctx.save();
      ctx.translate(x + e.w / 2, y + e.h);
      if (e.dir < 0) ctx.scale(-1, 1);
      const bob = wobble * 1.1;
      // Wispy shadow tail
      ctx.fillStyle = flash ? '#fff' : '#181421';
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(-10, -7 + bob);
      ctx.lineTo(-5, -2);
      ctx.closePath();
      ctx.fill();
      // Clawed hind & front legs
      fillRR(ctx, -4.5 + wobble * 2, -4, 3.5, 4, 1.2, '#120f1a');
      fillRR(ctx, 1.5 - wobble * 2, -4, 3.5, 4, 1.2, '#120f1a');
      // Hunched spiked carapace body
      ctx.fillStyle = flash ? '#fff' : '#261f33';
      ctx.beginPath();
      ctx.ellipse(0, -6.5 + bob * 0.4, 7.2, 5.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      // Jagged dorsal bone spikes
      ctx.fillStyle = flash ? '#fff' : '#7a738f';
      ctx.beginPath();
      ctx.moveTo(-4, -10.5); ctx.lineTo(-2.5, -14); ctx.lineTo(-0.5, -11);
      ctx.moveTo(-0.5, -11); ctx.lineTo(1.8, -14.2); ctx.lineTo(3.5, -10.4);
      ctx.fill();
      // Curved obsidian horn
      ctx.strokeStyle = flash ? '#fff' : '#b8aec7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4.2, -9.5);
      ctx.quadraticCurveTo(8, -14, 5.5, -15.8);
      ctx.stroke();
      // Glowing slit amber predator eye!
      if (!flash) {
        drawCircle(ctx, 3.6, -7.2, 2.8, 'rgba(245, 160, 86, 0.34)');
        fillRR(ctx, 2.0, -7.9, 3.4, 1.4, 0.7, '#ffbd6e');
      }
      ctx.restore();
    } else if (e.type === 'koopa') {
      // Iron Scarab (Rune Beetle) — armored obsidian carapace + glowing teal mana crystal shell!
      if (e.shell) {
        const spin = Math.abs(e.vx) > 20;
        ctx.save();
        ctx.translate(x + e.w / 2, y + e.h);
        fillRR(ctx, -7.6, -11.5, 15.2, 10.5, 5, flash ? '#fff' : '#1b2636');
        drawDiamond(ctx, 0, -6.8, 4.8, 3.4, flash ? '#fff' : '#58c7d9');
        if (spin) {
          ctx.strokeStyle = 'rgba(130, 232, 255, 0.75)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(0, -6.5, 7.6, time * 18, time * 18 + Math.PI * 1.1);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.translate(x + e.w / 2, y + e.h);
      if (e.dir < 0) ctx.scale(-1, 1);
      // Scuttling iron legs
      const st = wobble * 1.8;
      fillRR(ctx, -5 + st, -3.5, 3.2, 3.5, 1, '#121721');
      fillRR(ctx, -1 - st, -3.5, 3.2, 3.5, 1, '#121721');
      fillRR(ctx, 3 + st, -3.5, 3.2, 3.5, 1, '#121721');
      // Armored curved beetle shell
      fillRR(ctx, -7.6, -14.8, 12.8, 11.4, 5.2, flash ? '#fff' : '#1f2b3d');
      // Glowing embedded rune crystal ridge
      drawDiamond(ctx, -1.6, -10.8, 3.6, 2.8, flash ? '#fff' : '#52c4d6');
      drawDiamond(ctx, -1.6, -10.8, 1.5, 1.2, '#e2f9ff');
      // Horned pincer head
      fillRR(ctx, 2.2, -13.5, 6.2, 7.8, 2.8, flash ? '#fff' : '#2d3b52');
      ctx.strokeStyle = '#9aa8bd';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(6.2, -11.8); ctx.lineTo(10, -16);
      ctx.stroke();
      if (!flash) drawCircle(ctx, 5.6, -9.8, 1.2, '#7ef0ff');
      ctx.restore();
    } else if (e.type === 'soldier') {
      // Hollow Archer — hooded phantom ranger with rune crossbow + LOS-clipped laser sight!
      if (e.telegraph > 0 && e.sightEnd) {
        drawTelegraphLine(ctx, x + e.w / 2, y + 10, e.sightEnd.x - camX, e.sightEnd.y, time, '#f08675');
      }
      ctx.save();
      ctx.translate(x + e.w / 2, y + e.h);
      if (e.dir < 0) ctx.scale(-1, 1);
      // Tattered hovering cloak hem
      ctx.fillStyle = flash ? '#fff' : '#1c202e';
      ctx.beginPath();
      ctx.moveTo(-4.8, -14);
      ctx.lineTo(4.6, -14);
      ctx.lineTo(5.6, -2);
      ctx.lineTo(1.8, -4.5);
      ctx.lineTo(-1.2, -1.2);
      ctx.lineTo(-5.8, -3.5);
      ctx.closePath();
      ctx.fill();
      // Pointed dark ranger hood
      ctx.fillStyle = flash ? '#fff' : '#2a3045';
      ctx.beginPath();
      ctx.moveTo(-6, -13.5);
      ctx.lineTo(-4.2, -21.2);
      ctx.lineTo(0.8, -23);
      ctx.lineTo(4.8, -18.5);
      ctx.lineTo(4.5, -13.2);
      ctx.closePath();
      ctx.fill();
      // Hollow shadow mask + glowing amber eye
      fillRR(ctx, 0.2, -19.2, 4.2, 4.8, 1.8, '#0c0e14');
      if (!flash) drawCircle(ctx, 2.7, -16.8, 1.3, e.telegraph > 0 ? '#ffe09e' : '#f08c6e');
      // Sleek rune crossbow pointing straight ahead
      fillRR(ctx, 1.5, -11.8, 10.2, 2.4, 1, '#4c5770');
      ctx.strokeStyle = e.telegraph > 0 ? '#ffbc7d' : '#f07c6b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(9.5, -15); ctx.lineTo(11.5, -10.6); ctx.lineTo(9.5, -6.2);
      ctx.stroke();
      ctx.restore();
    } else if (e.type === 'turret') {
      // Eye Obelisk — floating stone sentinel with orbiting ring & LOS sight beam!
      const ox = x + 8;
      const oy = y + 8 + Math.sin(time * 3 + e.animSeed) * 1.4;
      if (e.telegraph > 0 && e.sightEnd) {
        drawTelegraphLine(ctx, ox, oy, e.sightEnd.x - camX, e.sightEnd.y, time, '#ff7d6e');
      }
      // Orbiting stone rune ring
      ctx.save();
      ctx.strokeStyle = TB.hexRgba(e.telegraph > 0 ? '#ffb580' : '#80a8d4', 0.45);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(ox, oy, 10.5, 4.2, Math.sin(time * 1.5 + e.animSeed) * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // Floating dark prism pylon
      drawDiamond(ctx, ox, oy, 7.6, 9.2, flash ? '#fff' : '#262d40');
      drawDiamond(ctx, ox, oy, 5.2, 6.4, flash ? '#fff' : '#141722');
      // Luminous tracking iris
      const ex = ox + Math.cos(e.angle) * 2.2;
      const ey = oy + Math.sin(e.angle) * 2.2;
      drawCircle(ctx, ox, oy, 4.2, e.telegraph > 0 ? 'rgba(255, 190, 120, 0.35)' : 'rgba(240, 100, 110, 0.28)');
      drawCircle(ctx, ex, ey, 2.5, e.telegraph > 0 ? '#ffd88a' : '#e86875');
      drawCircle(ctx, ex, ey, 1.0, '#fff5eb');
    } else if (e.type === 'drone') {
      // Wraith Mote — horned spectral skull-lantern with floating tattered shroud!
      const ox = x + 8;
      const oy = y + 6;
      // Ghostly tattered shroud tail trailing behind
      ctx.fillStyle = flash ? '#fff' : 'rgba(42, 46, 72, 0.85)';
      ctx.beginPath();
      ctx.moveTo(ox + 2, oy - 3);
      ctx.lineTo(ox + 14, oy - 1 + wobble * 2);
      ctx.lineTo(ox + 10, oy + 4);
      ctx.lineTo(ox + 15, oy + 8 - wobble * 2);
      ctx.lineTo(ox + 2, oy + 5);
      ctx.closePath();
      ctx.fill();
      // Spectral halo
      drawCircle(ctx, ox, oy, 9.5, TB.hexRgba(e.telegraph > 0 ? '#ffc77d' : '#967eff', 0.22));
      // Horned dark lantern core
      fillRR(ctx, x + 2, y + 1.5, 12, 10.5, 4.5, flash ? '#fff' : '#25213d');
      ctx.strokeStyle = flash ? '#fff' : '#988eb8';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(ox - 4, y + 2); ctx.lineTo(ox - 6.5, y - 3);
      ctx.moveTo(ox + 4, y + 2); ctx.lineTo(ox + 6.5, y - 3);
      ctx.stroke();
      if (!flash) {
        drawCircle(ctx, ox - 2, oy + 0.5, 2.0, e.telegraph > 0 ? '#ffd88a' : '#a88aff');
        drawCircle(ctx, ox - 2, oy + 0.5, 0.9, '#ffffff');
      }
    } else if (e.type === 'brute') {
      // Obsidian Knight — towering armored vanguard with glowing runic tower shield
      ctx.save();
      ctx.translate(x + e.w / 2, y + e.h);
      if (e.dir < 0) ctx.scale(-1, 1);
      fillRR(ctx, -6, -5.5, 4.8, 5.5, 1.4, '#111420');
      fillRR(ctx, 1.2, -5.5, 4.8, 5.5, 1.4, '#111420');
      fillRR(ctx, -7.2, -20.5, 14.4, 15.8, 3.2, flash ? '#fff' : '#262b3d');
      fillRR(ctx, -5.5, -24.8, 10.8, 7.2, 2.8, flash ? '#fff' : '#353c54');
      // Horned knight crest
      ctx.fillStyle = '#9aa8bd';
      ctx.beginPath();
      ctx.moveTo(-2, -24.5); ctx.lineTo(0.5, -29.5); ctx.lineTo(3, -24.5);
      ctx.closePath();
      ctx.fill();
      if (!flash) fillRR(ctx, 0.8, -22.2, 4.2, 1.4, 0.6, '#7ce0ff');
      // Massive runic tower shield
      fillRR(ctx, 4.4, -23.0, 5.8, 22, 2.0, '#1c2a3b');
      fillRR(ctx, 5.8, -21.2, 3.0, 18.4, 1.2, '#3d728f');
      ctx.fillStyle = '#80e4ff';
      ctx.fillRect(6.9, -18.5, 1.0, 13.0);
      ctx.restore();
    } else if (e.type === 'hopper') {
      // Rift Fang — coiled violet shadow wyrmling that leaps gracefully!
      const stretch = e.vy < -35 ? 1.18 : e.onGround ? 0.9 : 1.0;
      ctx.save();
      ctx.translate(x + e.w / 2, y + e.h);
      ctx.scale(1 / Math.sqrt(stretch), stretch);
      ctx.strokeStyle = flash ? '#fff' : '#6f4a9c';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4, -1);
      ctx.quadraticCurveTo(4, -4, -3.5, -7);
      ctx.stroke();
      fillRR(ctx, -6.2, -14.5, 12.4, 9.2, 4.4, flash ? '#fff' : '#34244d');
      // Glowing violet dorsal crest & eye
      drawDiamond(ctx, 0, -15.2, 2.4, 3.0, '#b98cff');
      drawCircle(ctx, 2.8, -10.2, 1.5, '#f094ff');
      drawCircle(ctx, -2.2, -10.2, 1.3, '#c98aff');
      ctx.restore();
    } else if (e.type === 'piranha') {
      // Abyssal Maw — jagged shadowy spine-tendril rising from rune obelisks!
      ctx.strokeStyle = flash ? '#fff' : '#2a1f3d';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(x + 7, y + 10);
      ctx.quadraticCurveTo(x + 7 + Math.sin(time * 3.5) * 3, y + 10 + (e.stemH || 12) * 0.5, x + 7, y + 10 + (e.stemH || 12));
      ctx.stroke();
      const chomp = 0.5 + 0.5 * Math.sin(time * 9);
      fillRR(ctx, x + 0.5, y, 13.5, 11.5, 4.5, flash ? '#fff' : '#331c3d');
      drawDiamond(ctx, x + 7.2, y + 4.2, 3.6, 2.6, '#b78eff');
      // Luminous jaws
      fillRR(ctx, x + 2.5, y + 8.5 - chomp * 2, 9.5, 2.2 + chomp * 1.4, 0.8, '#0c0812');
      ctx.fillStyle = '#e8d9ff';
      ctx.fillRect(x + 4, y + 8 - chomp * 2, 1.5, 2);
      ctx.fillRect(x + 9, y + 8 - chomp * 2, 1.5, 2);
    }

    if (e.hp < e.maxHp && e.maxHp > 1) {
      const bw = Math.max(12, e.w);
      const pct = TB.clamp(e.hp / e.maxHp, 0, 1);
      fillRR(ctx, x, y - 5.5, bw, 2.4, 1.2, 'rgba(10,12,20,0.75)');
      fillRR(ctx, x + 0.4, y - 5.1, (bw - 0.8) * pct, 1.6, 0.8, '#f07c7c');
    }

    // Crimson Aggro "!" Alert Diamond when monster locks onto Kaelen's distraction!
    if (e.alertTimer > 0) {
      const ax = x + e.w / 2;
      const ay = y - 11 - (1 - Math.min(1, e.alertTimer / 0.5)) * 3;
      ctx.save();
      ctx.globalAlpha = TB.clamp(e.alertTimer * 2, 0, 1);
      drawDiamond(ctx, ax, ay, 4.2, 5.2, '#e86875');
      ctx.fillStyle = '#fff5f5';
      ctx.fillRect(ax - 0.7, ay - 2.6, 1.4, 3.0);
      ctx.fillRect(ax - 0.7, ay + 1.2, 1.4, 1.2);
      ctx.restore();
    }
  };

  function drawTelegraphLine(ctx, x1, y1, x2, y2, time, color) {
    ctx.save();
    ctx.strokeStyle = TB.hexRgba(color || '#f08675', 0.35 + 0.3 * Math.sin(time * 28));
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    // Crisp lock-on impact diamond on target/wall point
    drawDiamond(ctx, x2, y2, 2.5, 2.5, TB.hexRgba(color || '#f08675', 0.72));
    ctx.restore();
  }

  // ---- Original Boss: Warden of the Pale Gate (crowned floating obsidian colossus!) ----
  TB.drawBoss = function (ctx, b, camX, time) {
    const x = b.x - camX;
    const y = b.y + Math.sin(time * 3.0) * 3.0;
    const flash = b.hitFlash > 0;
    const enraged = b.hp < b.maxHp * 0.45;
    const aura = enraged ? '#f06e7e' : '#9d7aff';

    ctx.save();

    // Looming spectral cloak aura behind colossus
    const halo = ctx.createRadialGradient(x + 28, y + 26, 8, x + 28, y + 26, 48);
    halo.addColorStop(0, TB.hexRgba(aura, 0.32));
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    drawCircle(ctx, x + 28, y + 26, 48, halo);

    // Floating tattered shadow mantle wings behind hull
    ctx.fillStyle = flash ? '#fff' : '#181426';
    ctx.beginPath();
    ctx.moveTo(x + 18, y + 10);
    ctx.lineTo(x + 68, y + 4 + Math.sin(time * 4) * 5);
    ctx.lineTo(x + 58, y + 32);
    ctx.lineTo(x + 70, y + 52 - Math.sin(time * 4) * 4);
    ctx.lineTo(x + 16, y + 46);
    ctx.closePath();
    ctx.fill();

    // Armored floating obsidian chest chassis
    fillRR(ctx, x + 2, y + 6, 52, 42, 10, flash ? '#ffffff' : '#1b1d2e');
    fillRR(ctx, x + 5, y + 3, 46, 42, 9, flash ? '#ffffff' : '#2d314a');
    // Glowing armor rib seams
    ctx.fillStyle = TB.hexRgba(aura, 0.48);
    ctx.fillRect(x + 8, y + 18, 40, 1.4);
    ctx.fillRect(x + 10, y + 34, 36, 1.4);

    // Inviting Crowned Helm Weak-Point (subtle pulsing halo!)
    const crownPulse = 0.5 + 0.5 * Math.sin(time * 5.2);
    drawCircle(ctx, x + 28, y - 6, 14 + crownPulse * 2, TB.hexRgba('#6ee2ff', 0.2));
    // Dark horned sovereign helm
    fillRR(ctx, x + 16, y - 10, 24, 15, 6, flash ? '#fff' : '#252940');
    // Floating golden-violet lightning crown prongs
    ctx.fillStyle = '#c4a6ff';
    ctx.beginPath();
    ctx.moveTo(x + 16, y - 10); ctx.lineTo(x + 13, y - 20); ctx.lineTo(x + 21, y - 12);
    ctx.lineTo(x + 28, y - 23); ctx.lineTo(x + 35, y - 12); ctx.lineTo(x + 43, y - 20); ctx.lineTo(x + 40, y - 10);
    ctx.closePath();
    ctx.fill();
    // Sharp glowing twin eyes
    fillRR(ctx, x + 19, y - 4, 6, 2.2, 1, enraged ? '#ff8596' : '#7ae8ff');
    fillRR(ctx, x + 31, y - 4, 6, 2.2, 1, enraged ? '#ff8596' : '#7ae8ff');

    // Fractured Astral Core Reactor inside chest
    const coreCol = b.chargeTimer > 0
      ? (Math.floor(time * 18) % 2 === 0 ? '#ffffff' : '#7ae8ff')
      : aura;
    drawDiamond(ctx, x + 14, y + 26, 9.5, 11.5, '#10101a');
    drawDiamond(ctx, x + 14, y + 26, 7.2, 8.8, coreCol);
    drawDiamond(ctx, x + 14, y + 26, 3.0, 3.8, '#f5fbff');

    // Twin detached hovering rune gauntlet cannons
    for (const cy of [12, 36]) {
      const hover = Math.sin(time * 5 + cy) * 2.2;
      fillRR(ctx, x - 12, y + cy + hover, 16, 7.8, 3, '#222638');
      drawCircle(ctx, x - 10, y + cy + 3.9 + hover, 2.2, b.chargeTimer > 0 ? '#ffffff' : '#7ae8ff');
    }

    // Crackling lightning around boss when charging or enraged!
    if (b.chargeTimer > 0 || enraged) {
      const tick = Math.floor(time * 20);
      TB.drawLightning(ctx, x + 28, y - 18, x + 4, y + 26, aura, 1.0, 5, 8, tick);
    }

    ctx.restore();
  };

  // ---- Spectral Rift Wisp-Pod Capsule ----
  TB.drawCapsule = function (ctx, c, camX, time) {
    const x = c.x - camX;
    const y = c.y;
    const flap = Math.sin(time * 12) * 3;
    drawCircle(ctx, x + 9, y + 5.5, 13, 'rgba(130, 212, 255, 0.16)');
    ctx.fillStyle = 'rgba(165, 224, 255, 0.65)';
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 5); ctx.lineTo(x - 7, y + 1 + flap); ctx.lineTo(x - 4, y + 9 + flap * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 5); ctx.lineTo(x + 25, y + 1 + flap); ctx.lineTo(x + 22, y + 9 + flap * 0.4);
    ctx.closePath();
    ctx.fill();
    fillRR(ctx, x + 1, y, 16, 11, 5.5, '#191f30');
    drawDiamond(ctx, x + 9, y + 5.5, 4.4, 4.4, '#7cd9f5');
    drawDiamond(ctx, x + 9, y + 5.5, 2.0, 2.0, '#f4fcff');
  };

  // ---- Faceted Mana Shards, Gate Cores & Relic Medallions ----
  TB.drawPickup = function (ctx, pk, camX, time) {
    const x = pk.x - camX;
    const y = pk.y;
    if (x < -20 || x > TB.W + 20) return;

    if (pk.kind === 'coin') {
      // Faceted glowing cyan Mana Shard
      const cx = x + pk.w / 2;
      const cy = y + pk.h / 2 + Math.sin(time * 4.2 + (pk.seed || 0)) * 1.4;
      const spin = Math.max(0.32, Math.abs(Math.cos(time * 4.2 + (pk.seed || 0))));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(spin, 1);
      drawCircle(ctx, 0, 0, 6.2, 'rgba(110, 212, 255, 0.16)');
      drawDiamond(ctx, 0, 0, 4.6, 5.8, '#265c80');
      drawDiamond(ctx, 0, 0, 3.6, 4.8, '#7adcf5');
      drawDiamond(ctx, -0.5, -0.8, 1.6, 2.2, '#f0fbff');
      ctx.restore();
      return;
    }

    if (pk.kind === 'star_coin') {
      // Radiant Violet-Cyan Gate Core Crystal
      const cx = x + pk.w / 2;
      const cy = y + pk.h / 2 + Math.sin(time * 4.0) * 1.7;
      drawCircle(ctx, cx, cy, 12, 'rgba(182, 138, 255, 0.25)');
      drawDiamond(ctx, cx, cy, 6.2, 7.6, '#482d7a');
      drawDiamond(ctx, cx, cy, 5.0, 6.4, '#b88aff');
      drawDiamond(ctx, cx, cy, 2.4, 3.2, '#f8f2ff');
      return;
    }

    const palettes = {
      SPREAD: ['#4d2c78', '#e5d4ff'],
      LASER: ['#1d5673', '#d6f8ff'],
      RAPID: ['#284b7a', '#d9ecff'],
      FIRE: ['#543382', '#f0e0ff'],
      SHIELD: ['#27527d', '#d8f0ff'],
      STAR: ['#633f99', '#f7ecff'],
      ONEUP: ['#285e54', '#d8f5eb'],
      NOVA: ['#5c328a', '#f2e0ff'],
    };
    const [bg, fg] = palettes[pk.kind] || ['#384259', '#eef4ff'];
    const bob = Math.sin(time * 5 + x * 0.1) * 1.2;
    const cx = x + 7;
    const cy = y + 7 + bob;

    drawCircle(ctx, cx, cy, 10.5, TB.hexRgba(fg, 0.16));
    fillRR(ctx, x, y + bob, 14, 14, 4.2, '#111420');
    fillRR(ctx, x + 1.1, y + 1.1 + bob, 11.8, 11.8, 3.5, bg);
    ctx.strokeStyle = TB.hexRgba(fg, 0.62);
    ctx.lineWidth = 0.85;
    rrect(ctx, x + 1.6, y + 1.6 + bob, 10.8, 10.8, 3.0);
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.strokeStyle = fg;
    if (pk.kind === 'SPREAD') {
      drawDiamond(ctx, cx - 2.6, cy + 1.4, 1.3, 1.8, fg);
      drawDiamond(ctx, cx + 2.6, cy + 1.4, 1.3, 1.8, fg);
      drawDiamond(ctx, cx, cy - 2.0, 1.5, 2.0, fg);
    } else if (pk.kind === 'LASER') {
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx - 3.2, cy + 2.8); ctx.lineTo(cx + 3.2, cy - 2.8); ctx.stroke();
      drawCircle(ctx, cx + 3.2, cy - 2.8, 1.2, fg);
    } else if (pk.kind === 'RAPID') {
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy - 2); ctx.lineTo(cx - 0.6, cy); ctx.lineTo(cx - 3, cy + 2);
      ctx.moveTo(cx + 0.6, cy - 2); ctx.lineTo(cx + 3, cy); ctx.lineTo(cx + 0.6, cy + 2);
      ctx.stroke();
    } else if (pk.kind === 'FIRE') {
      drawDiamond(ctx, cx, cy, 2.8, 4.0, fg);
    } else if (pk.kind === 'SHIELD') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3.5); ctx.lineTo(cx + 3.1, cy - 1.8); ctx.lineTo(cx + 2.4, cy + 1.8);
      ctx.lineTo(cx, cy + 3.6); ctx.lineTo(cx - 2.4, cy + 1.8); ctx.lineTo(cx - 3.1, cy - 1.8);
      ctx.closePath();
      ctx.fill();
    } else if (pk.kind === 'STAR') {
      drawDiamond(ctx, cx, cy, 3.6, 3.6, fg);
      drawCircle(ctx, cx, cy, 1.8, '#ffffff');
    } else if (pk.kind === 'ONEUP') {
      drawCircle(ctx, cx - 1.8, cy - 1, 1.9, fg);
      drawCircle(ctx, cx + 1.8, cy - 1, 1.9, fg);
      ctx.beginPath(); ctx.moveTo(cx - 3.6, cy - 0.2); ctx.lineTo(cx, cy + 3.4); ctx.lineTo(cx + 3.6, cy - 0.2); ctx.fill();
    } else if (pk.kind === 'NOVA') {
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, Math.PI * 2); ctx.stroke();
      drawCircle(ctx, cx, cy, 1.3, fg);
    }
  };

  // ---- Waygate Monolith Checkpoint Pylon ----
  TB.drawMilestoneFlag = function (ctx, mf, camX, time) {
    const x = mf.x - camX;
    if (x < -48 || x > TB.W + 48) return;
    const baseY = mf.groundY;
    const lit = mf.passed;
    const glowCol = lit ? '#70f0cb' : '#7ac8ff';
    if (lit) drawCircle(ctx, x + 4, baseY - 36, 22, TB.hexRgba(glowCol, 0.22));
    // Carved stone monolith pillar
    ctx.fillStyle = '#1b2030';
    ctx.beginPath();
    ctx.moveTo(x - 1, baseY);
    ctx.lineTo(x + 1, baseY - 52);
    ctx.lineTo(x + 5, baseY - 58);
    ctx.lineTo(x + 9, baseY - 52);
    ctx.lineTo(x + 11, baseY);
    ctx.closePath();
    ctx.fill();
    // Glowing rune seam
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.fillStyle = TB.hexRgba(glowCol, lit ? 0.9 : 0.4 + pulse * 0.25);
    ctx.fillRect(x + 4, baseY - 46, 2, 34);
    drawDiamond(ctx, x + 5, baseY - 52, 2.5, 3.4, glowCol);

    ctx.fillStyle = lit ? '#dffef5' : 'rgba(220, 232, 248, 0.78)';
    ctx.font = '600 6px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mf.meters + 'm', x + 5, baseY - 63);
  };

  // ---- Timed Lightning Spire Floor Hazard ----
  TB.drawLightningSpire = function (ctx, sp, camX, time) {
    const x = sp.x - camX;
    if (x < -40 || x > TB.W + 40) return;
    const cycle = (time + sp.phase) % sp.period;
    const warnStart = sp.period - 1.15;
    const strikeStart = sp.period - 0.34;
    const gy = sp.groundY;

    // Ground rune plinth
    fillRR(ctx, x - 9, gy - 3, 18, 4, 1.5, '#1d2233');
    drawDiamond(ctx, x, gy - 1, 5.5, 2.2, '#435578');

    if (cycle >= warnStart && cycle < strikeStart) {
      const pct = (cycle - warnStart) / (strikeStart - warnStart);
      ctx.save();
      ctx.globalAlpha = 0.28 + pct * 0.48;
      ctx.strokeStyle = '#7cd9f5';
      ctx.lineWidth = 1 + pct * 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, gy - 2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawCircle(ctx, x, gy - 1, 5 + pct * 6, TB.hexRgba('#7cd9f5', 0.22 + pct * 0.25));
      ctx.restore();
    } else if (cycle >= strikeStart) {
      const tick = Math.floor(time * 28);
      TB.drawLightning(ctx, x, 0, x, gy - 2, '#7cd9f5', 2.4, 9, 8, tick + sp.phase * 10);
      drawCircle(ctx, x, gy - 2, 14, 'rgba(130, 224, 255, 0.42)');
    }
  };

  // ---- Opening Cinematic Cutscene: Kaelen Draws the Horde So Friends Reach the Villain ----
  TB.drawIntroCutscene = function (ctx, t, totalDur) {
    const W = TB.W;
    const H = TB.H;
    const biome = TB.BIOMES[0];

    // Sky & ominous storm backdrop
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0d111e');
    sky.addColorStop(0.58, '#1d2740');
    sky.addColorStop(1, '#36486b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Subtle twinkling stars
    for (let i = 0; i < 48; i++) {
      const sx = TB.hash(i * 13) * W;
      const sy = TB.hash(i * 29) * H * 0.55;
      drawCircle(ctx, sx, sy, i % 6 === 0 ? 1.1 : 0.6, TB.hexRgba('#dceeff', 0.28 + 0.5 * Math.abs(Math.sin(t * 2 + i))));
    }

    // Scene progression
    const scene = t < 2.4 ? 0 : t < 5.0 ? 1 : 2;
    const rx = W * 0.68;
    const ry = H * 0.30;

    // Towering Villain Citadel Spire silhouette behind the Rift Gate
    ctx.fillStyle = '#101424';
    ctx.beginPath();
    ctx.moveTo(rx - 52, H);
    ctx.lineTo(rx - 36, H * 0.44);
    ctx.lineTo(rx - 18, H * 0.36);
    ctx.lineTo(rx, H * 0.16);
    ctx.lineTo(rx + 18, H * 0.36);
    ctx.lineTo(rx + 36, H * 0.44);
    ctx.lineTo(rx + 52, H);
    ctx.closePath();
    ctx.fill();

    // Expanding dimensional breach glow
    const breachOpen = TB.clamp(t / 1.4, 0.15, 1);
    const halo = ctx.createRadialGradient(rx, ry, 4, rx, ry, 110 * breachOpen);
    halo.addColorStop(0, 'rgba(183, 142, 255, 0.46)');
    halo.addColorStop(0.45, 'rgba(124, 217, 245, 0.18)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(rx, ry, 110 * breachOpen, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#9cd8ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(rx, ry, 16 * breachOpen, 28 * breachOpen, 0.08, 0, Math.PI * 2);
    ctx.stroke();

    // Distant jagged mountains
    drawRidgeLayer(ctx, t * 14, 0.3, H * 0.72, 46, 78, 17, '#161e33', '#7cd9f5', true);

    // Upper Stealth Aqueduct (Lyra & Renn's secret path to the villain!)
    const upY = H * 0.50;
    ctx.fillStyle = '#1f2840';
    ctx.fillRect(0, upY, W, 6);
    for (let ax = 20; ax < W; ax += 64) {
      ctx.fillRect(ax, upY + 6, 8, H - upY);
    }

    // Lower Battleground Ledge (Kaelen's decoy stand!)
    const lowY = H * 0.78;
    ctx.fillStyle = '#1b2233';
    ctx.fillRect(0, lowY, W, H - lowY);
    ctx.fillStyle = '#5382a3';
    ctx.fillRect(0, lowY, W, 3);

    // Helper: draw clean silhouette hunter
    const drawAlly = (ax, ay, scarfCol, facing) => {
      ctx.save();
      ctx.translate(ax, ay);
      if (facing < 0) ctx.scale(-1, 1);
      fillRR(ctx, -3.5, -18, 7, 13, 3, '#101424');
      fillRR(ctx, -3, -6, 2.5, 6, 1, '#0b0e18');
      fillRR(ctx, 1, -6, 2.5, 6, 1, '#0b0e18');
      drawCircle(ctx, 0.5, -21, 3.3, '#e8d4c5');
      fillRR(ctx, -3.5, -24.5, 7.5, 3.8, 2, '#0f1424');
      ctx.strokeStyle = scarfCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-2, -16.5);
      ctx.quadraticCurveTo(-9, -15 + Math.sin(t * 10) * 2.5, -15, -13);
      ctx.stroke();
      ctx.restore();
    };

    if (scene === 0) {
      // Allies dashing silently toward the Citadel Spire on upper aqueduct!
      const p = t / 2.4;
      const ax = W * 0.16 + p * W * 0.36;
      drawAlly(ax, upY, '#7ae8c4', 1);
      drawAlly(ax - 22, upY, '#7cd9f5', 1);
      // Kaelen silhouetted on lower ledge watching the sky crack
      drawAlly(W * 0.24, lowY, '#b78eff', 1);
      if (t > 0.7 && t < 0.92) {
        TB.drawLightning(ctx, rx, 0, rx - 35, lowY, '#b78eff', 2.4, 8, 12, t * 20);
      }
    } else if (scene === 1) {
      // The Pact: Lyra & Renn vault rightward along the upper spire; Kaelen draws Fang Blade!
      const p = (t - 2.4) / 2.6;
      drawAlly(W * 0.45 + p * W * 0.32, upY - Math.sin(p * Math.PI * 2) * 4, '#7ae8c4', 1);
      drawAlly(W * 0.38 + p * W * 0.32, upY, '#7cd9f5', 1);

      const kx = W * 0.26;
      const fakeP = {
        x: kx, y: lowY - 20, w: 12, h: 20, vx: 0, vy: 0, facing: 1, aimX: 1, aimY: -0.05,
        onGround: true, crouching: false, flipping: false, runAnim: 0, muzzleFlash: p > 0.55 ? 0.05 : 0,
        recoil: 0, weapon: 'RIFLE', shield: false, starTimer: p > 0.45 ? 1 : 0, invuln: 0, scaleX: 1, scaleY: 1,
        trail: [{ x: kx, y: lowY - 14 }, { x: kx - 6, y: lowY - 13.5 }, { x: kx - 12, y: lowY - 12.8 }, { x: kx - 19, y: lowY - 13.2 }, { x: kx - 26, y: lowY - 12.2 }],
        ghosts: [],
      };
      TB.drawPlayer(ctx, fakeP, 0, t);
    } else {
      // The Distraction Begins: Lightning hits & monster horde alerts onto Kaelen!
      const p = (t - 5.0) / 2.2;
      const kx = W * 0.24 + p * 36;
      const fakeP = {
        x: kx, y: lowY - 20, w: 12, h: 20, vx: 120, vy: 0, facing: 1, aimX: 1, aimY: 0,
        onGround: true, crouching: false, flipping: false, runAnim: t * 1.4, muzzleFlash: p > 0.35 ? 0.05 : 0,
        recoil: 0, weapon: 'RIFLE', shield: false, starTimer: 1, invuln: 0, scaleX: 1, scaleY: 1,
        trail: [{ x: kx, y: lowY - 14 }, { x: kx - 7, y: lowY - 13 }, { x: kx - 15, y: lowY - 12.4 }, { x: kx - 22, y: lowY - 13 }, { x: kx - 30, y: lowY - 12 }],
        ghosts: [],
      };
      TB.drawPlayer(ctx, fakeP, 0, t);

      if (p < 0.22) {
        TB.drawLightning(ctx, W * 0.56, 0, W * 0.56, lowY, '#7cd9f5', 2.8, 9, 13, t * 26);
      }

      // Pack of Ash Imps & Hollow Archer turning with crimson "!" aggro diamonds!
      for (let i = 0; i < 4; i++) {
        const ex = W * 0.58 + i * 30 - p * 42;
        const e = {
          type: i === 2 ? 'soldier' : 'goombot',
          x: ex, y: lowY - (i === 2 ? 22 : 14), w: 14, h: i === 2 ? 22 : 14,
          dir: -1, vx: -40, vy: 0, hitFlash: 0, telegraph: 0, animSeed: i * 1.7,
          hp: 1, maxHp: 1, alertTimer: p > 0.1 ? 0.9 : 0,
        };
        TB.drawEnemy(ctx, e, 0, t, fakeP);
      }
    }

    // Cinematic letterbox bars gliding in/out smoothly
    const barMax = H * 0.1;
    const barFade = t > totalDur - 0.55 ? TB.clamp((totalDur - t) / 0.55, 0, 1) : 1;
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, W, barMax * barFade);
    ctx.fillRect(0, H - barMax * barFade, W, barMax * barFade);

    // Soft caption inside bottom letterbox bar
    if (barFade > 0.5) {
      ctx.save();
      ctx.globalAlpha = barFade;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '500 8.5px "Outfit", system-ui, sans-serif';
      const lines = [
        'The sky broke above the city. The Sovereign unsealed the Dungeon Gate.',
        'Renn & Lyra slip up the high spire — Kaelen draws every beast below.',
        '"Go. I will keep the horde chasing me. Don’t look back."',
      ];
      ctx.fillStyle = '#e8f1ff';
      ctx.fillText(lines[scene], W / 2, H - (barMax * 0.5));
      ctx.restore();
    }

    // Smooth fade-in from dark at very start / seamless flash-fade at end
    if (t < 0.4) {
      ctx.fillStyle = 'rgba(5, 7, 13, ' + (1 - t / 0.4).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    } else if (t > totalDur - 0.35) {
      ctx.fillStyle = 'rgba(130, 210, 255, ' + (((t - (totalDur - 0.35)) / 0.35) * 0.45).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  };

  // ---- Summoned Shadow Legion Warrior ("Arise!") ----
  TB.drawShadowKnight = function (ctx, k, camX, time) {
    const x = k.x - camX;
    const y = k.y;
    const fade = TB.clamp(k.life / 0.45, 0, 1);
    const dir = k.vx >= 0 ? 1 : -1;
    ctx.save();
    ctx.globalAlpha = 0.88 * fade;
    ctx.translate(x + k.w / 2, y + k.h);
    if (dir < 0) ctx.scale(-1, 1);

    // Glowing violet aura behind knight
    const aura = ctx.createRadialGradient(0, -13, 2, 0, -13, 22);
    aura.addColorStop(0, 'rgba(168, 120, 255, 0.36)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    drawCircle(ctx, 0, -13, 22, aura);

    // Tattered smoke cape trailing behind
    ctx.fillStyle = '#140f24';
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-22, -16 + Math.sin(time * 18 + k.seed) * 3);
    ctx.lineTo(-16, -8);
    ctx.lineTo(-24, -4 - Math.sin(time * 16 + k.seed) * 2.5);
    ctx.lineTo(-4, -3);
    ctx.closePath();
    ctx.fill();

    // Dark obsidian armor torso & horned helm
    fillRR(ctx, -6, -21, 12, 16, 3.5, '#0f0c1c');
    fillRR(ctx, -5, -20, 10, 14, 3, '#2b204d');
    fillRR(ctx, -4.5, -28, 9, 8, 3, '#17112b');
    // Horns & glowing cyan eyes
    ctx.fillStyle = '#a985ff';
    ctx.beginPath();
    ctx.moveTo(-3.5, -27); ctx.lineTo(-6, -34); ctx.lineTo(-1, -28);
    ctx.moveTo(3.5, -27); ctx.lineTo(6, -34); ctx.lineTo(1, -28);
    ctx.fill();
    fillRR(ctx, 0.6, -24.5, 3.4, 1.4, 0.7, '#7cf0ff');

    // Sweeping giant spectral greatsword arc
    ctx.strokeStyle = '#b78eff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(6, -12, 14, -1.1, 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#e8f9ff';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(7, -12, 13.5, -0.85, 0.65);
    ctx.stroke();

    ctx.restore();
  };

  // ---- Homing Spectral Dagger (Blade Tempest) ----
  TB.drawHomingBlade = function (ctx, b, camX) {
    const x = b.x - camX;
    const y = b.y;
    const ang = Math.atan2(b.vy, b.vx);
    ctx.save();
    // Luminous curved tail ribbon
    if (b.trail && b.trail.length > 1) {
      ctx.strokeStyle = 'rgba(183, 142, 255, 0.48)';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.trail[0].x - camX, b.trail[0].y);
      for (let i = 1; i < b.trail.length; i++) ctx.lineTo(b.trail[i].x - camX, b.trail[i].y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = '#7ce6ff';
    ctx.beginPath();
    ctx.moveTo(6.5, 0);
    ctx.lineTo(-4.5, -2.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4.5, 2.5);
    ctx.closePath();
    ctx.fill();
    drawCircle(ctx, 2, 0, 1.4, '#ffffff');
    ctx.restore();
  };

  // ---- Abyssal Dive-Slam Ground Shockwave Crest ----
  TB.drawGroundWave = function (ctx, wv, camX) {
    const x = wv.x - camX;
    const y = wv.y;
    const a = TB.clamp(wv.life / wv.maxLife, 0, 1);
    const dir = wv.vx >= 0 ? 1 : -1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    const g = ctx.createLinearGradient(0, -24, 0, 2);
    g.addColorStop(0, '#eefaff');
    g.addColorStop(0.38, '#7cd9f5');
    g.addColorStop(1, '#8c62eb');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(-2, -14, 6, -24);
    ctx.quadraticCurveTo(10, -10, 4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  TB.drawHUD = function () {};
})();
