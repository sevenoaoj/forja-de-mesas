import {blocksSight,visionSector,explorationRows,recordExploration} from '../vision-model.mjs';

const QUALITY_PROFILES = {
  performance: {maxDim: 768,  bloom: 0.72, godrays: false, animate: false, blurScale: 0.55},
  balanced:    {maxDim: 1024, bloom: 1.0,  godrays: false, animate: true,  blurScale: 1.0},
  cinematic:   {maxDim: 1280, bloom: 1.25, godrays: true,  animate: true,  blurScale: 1.15}
};

const SOFTNESS_PROFILES = {
  sharp:    {sightBlur: 0,    memBlur: 1.5, coneStop: 0.88, baseStop: 0.9},
  soft:     {sightBlur: 3.5,  memBlur: 6.5, coneStop: 0.72, baseStop: 0.65},
  ethereal: {sightBlur: 7.0,  memBlur: 11,  coneStop: 0.58, baseStop: 0.5}
};

const MEMORY_ALPHA = {
  light:  0.56,
  medium: 0.40,
  dark:   0.25
};

const canvasStates = new WeakMap();

export function canUseLightingCanvas(host) {
  if (!host?.ownerDocument?.createElement) return false;
  try {
    const test = host.ownerDocument.createElement('canvas');
    return Boolean(test && typeof test.getContext === 'function' && test.getContext('2d'));
  } catch {
    return false;
  }
}

function hexToRgb(hex) {
  const clean = String(hex || '#ffb347').replace('#', '');
  const n = parseInt(clean.length === 6 ? clean : 'ffb347', 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lightModulation(light, timeSec, index, allowAnim) {
  const anim = light.animation || 'static';
  if (!allowAnim || anim === 'static') return {radiusMul: 1, alphaMul: 1};
  const phase = index * 1.97 + (light.x || 0) * 0.73 + (light.y || 0) * 1.13;
  if (anim === 'torch') {
    const w = Math.sin(timeSec * 5.2 + phase) * 0.55 + Math.sin(timeSec * 11.7 + phase * 1.7) * 0.3 + Math.sin(timeSec * 19.3 + phase * 0.6) * 0.15;
    return {radiusMul: 1 + w * 0.048, alphaMul: 1 + w * 0.09};
  }
  if (anim === 'pulse') {
    const w = Math.sin(timeSec * 1.85 + phase);
    return {radiusMul: 1 + w * 0.085, alphaMul: 1 + w * 0.15};
  }
  if (anim === 'candle') {
    const w = Math.sin(timeSec * 8.4 + phase) * 0.6 + Math.sin(timeSec * 15.1 + phase * 2.1) * 0.4;
    return {radiusMul: 1 + w * 0.024, alphaMul: 1 + w * 0.055};
  }
  return {radiusMul: 1, alphaMul: 1};
}

function drawWallShadows(ctx, ox, oy, walls, grid, sx, sy) {
  if (!walls?.length) return;
  const far = Math.hypot(grid.columns, grid.rows) + 2;
  ctx.beginPath();
  for (const wall of walls) {
    if (!blocksSight(wall)) continue;
    let ax = wall.x - ox, ay = wall.y - oy, bx = wall.toX - ox, by = wall.toY - oy;
    const cross = ax * by - ay * bx;
    if (Math.abs(cross) < 1e-10) continue;
    if (cross < 0) { [ax, bx] = [bx, ax]; [ay, by] = [by, ay]; }
    const fa = far / Math.hypot(ax, ay), fb = far / Math.hypot(bx, by);
    const x1 = (ox + ax) * sx, y1 = (oy + ay) * sy;
    const x2 = (ox + ax * fa) * sx, y2 = (oy + ay * fa) * sy;
    const x3 = (ox + bx * fb) * sx, y3 = (oy + by * fb) * sy;
    const x4 = (ox + bx) * sx, y4 = (oy + by) * sy;
    // Extend far edge outward along the bisector so no gap opens on wide walls
    const mx = ((ax * fa + bx * fb) * 0.5), my = ((ay * fa + by * fb) * 0.5);
    const mLen = Math.hypot(mx, my) || 1;
    const fx = (ox + mx / mLen * far * 1.45) * sx, fy = (oy + my / mLen * far * 1.45) * sy;
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(fx, fy);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
  }
  ctx.fill();
}

function traceSector(ctx, cx, cy, r, angle, rotation) {
  ctx.beginPath();
  if (!angle || angle >= 360) {
    ctx.arc(cx, cy, Math.max(0.01, r), 0, Math.PI * 2);
  } else {
    const start = (rotation - 90 - angle / 2) * Math.PI / 180;
    const end = start + angle * Math.PI / 180;
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, Math.max(0.01, r), start, end);
    ctx.closePath();
  }
}

function ensureState(host, doc) {
  let state = canvasStates.get(host);
  if (!state) {
    const makeCanvas = () => doc.createElement('canvas');
    const cover = makeCanvas();
    cover.className = 'vtt-darkness-canvas vtt-darkness-cover';
    cover.setAttribute('aria-hidden', 'true');
    const light = makeCanvas();
    light.className = 'vtt-lighting-canvas';
    light.setAttribute('aria-hidden', 'true');
    host.replaceChildren(cover, light);
    state = {
      cover, coverCtx: cover.getContext('2d'),
      light, lightCtx: light.getContext('2d'),
      sight: makeCanvas(), sightCtx: null,
      unobstructed: makeCanvas(), unobstructedCtx: null,
      scratch: makeCanvas(), scratchCtx: null,
      memory: makeCanvas(), memoryCtx: null,
      godray: makeCanvas(), godrayCtx: null,
      trails: new Map(),
      memKey: '',
      w: 0, h: 0
    };
    state.sightCtx = state.sight.getContext('2d');
    state.unobstructedCtx = state.unobstructed.getContext('2d');
    state.scratchCtx = state.scratch.getContext('2d');
    state.memoryCtx = state.memory.getContext('2d');
    state.godrayCtx = state.godray.getContext('2d');
    canvasStates.set(host, state);
  }
  return state;
}

function computeExploredRows(row, table, sources, state, drags) {
  const trails = state.trails;
  for (const [id, trail] of trails) {
    if (drags?.get(id) !== trail.dragId) trails.delete(id);
  }
  for (const token of sources) {
    const dragId = drags?.get(token.id);
    if (!dragId || !token.characterId || !token.visionSource) continue;
    let trail = trails.get(token.id);
    if (!trail) { trail = {dragId, fog: {}}; trails.set(token.id, trail); }
    if (trail.last && Math.hypot(token.x - trail.last.x, token.y - trail.last.y) < 0.12 && Math.abs(token.rotation - trail.last.rotation) < 2) continue;
    trail.last = {x: token.x, y: token.y, rotation: token.rotation};
    recordExploration(trail.fog, token, table.grid, table.walls || []);
  }
  const ids = row.master ? sources.map(t => t.characterId) : Object.keys(table.fog?.memory || {});
  const rows = explorationRows(table.fog?.memory, new Set(ids), table.grid);
  for (const trail of trails.values()) {
    const extra = explorationRows(trail.fog.memory, Object.keys(trail.fog.memory || {}), table.grid);
    for (let y = 0; y < rows.length; y++) rows[y] |= extra[y];
  }
  return rows;
}

export function hasAnimatedLights(table, quality = 'cinematic') {
  const q = QUALITY_PROFILES[quality] || QUALITY_PROFILES.cinematic;
  if (!q.animate) return false;
  return Boolean(table?.lights?.some(l => l.animation && l.animation !== 'static'));
}

export function renderLightingCanvas(host, row, table, tokens, sources, options = {}) {
  const fullSpectator = !row.master && row.role === 'spectator' && row.state?.spectatorVision === 'full';
  const war = !fullSpectator && Boolean(table.fog?.enabled && table.fog.mode === 'war');
  const darknessEnabled = !fullSpectator && Boolean(table.darkness?.enabled);
  const lights = table.lights || [];
  if (!darknessEnabled && !war && !lights.length) {
    if (canvasStates.has(host)) { host.replaceChildren(); canvasStates.delete(host); }
    return false;
  }

  const qualityKey = options.visualQuality || 'cinematic';
  const q = QUALITY_PROFILES[qualityKey] || QUALITY_PROFILES.cinematic;
  const soft = SOFTNESS_PROFILES[options.fogSoftness || 'soft'] || SOFTNESS_PROFILES.soft;
  const memAlpha = MEMORY_ALPHA[options.memoryContrast || 'medium'] ?? MEMORY_ALPHA.medium;
  const reducedMotion = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const allowAnim = q.animate && !reducedMotion;

  const {columns, rows} = table.grid;
  const aspect = Math.max(0.1, columns / Math.max(1, rows));
  const w = aspect >= 1 ? q.maxDim : Math.max(128, Math.round(q.maxDim * aspect));
  const h = aspect >= 1 ? Math.max(128, Math.round(q.maxDim / aspect)) : q.maxDim;
  const sx = w / columns, sy = h / rows, unit = (sx + sy) * 0.5;

  const state = ensureState(host, host.ownerDocument);
  if (state.w !== w || state.h !== h) {
    state.w = w; state.h = h;
    for (const c of [state.cover, state.light, state.sight, state.unobstructed, state.scratch, state.memory]) {
      c.width = w; c.height = h;
    }
    state.godray.width = Math.max(64, Math.round(w * 0.5));
    state.godray.height = Math.max(64, Math.round(h * 0.5));
    state.memKey = '';
  }

  const walls = table.walls || [];
  const hasSightWalls = walls.some(blocksSight);
  const playerView = !row.master || Boolean(options.preview);
  const restrictLocal = !war && playerView && lights.some(l => l.scope === 'local');
  const restrictGlobal = !war && playerView && hasSightWalls && lights.some(l => l.scope !== 'local');
  const needSight = darknessEnabled || war || restrictLocal || restrictGlobal;

  // 1. Build composite live sight mask on state.sight (white = currently seen)
  const sightCtx = state.sightCtx;
  if (needSight) {
    sightCtx.clearRect(0, 0, w, h);
    const sCtx = state.scratchCtx;
    const sightBlurPx = soft.sightBlur * q.blurScale;
    for (const token of sources) {
      const s = visionSector(token, table.grid);
      sCtx.clearRect(0, 0, w, h);
      sCtx.globalCompositeOperation = 'source-over';
      const cx = s.x * sx, cy = s.y * sy;
      if (s.enabled && s.radius > 0) {
        const rPx = Math.max(1, s.radius * unit);
        const grad = sCtx.createRadialGradient(cx, cy, 0, cx, cy, rPx);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(soft.coneStop, 'rgba(255,255,255,1)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        sCtx.fillStyle = grad;
        traceSector(sCtx, cx, cy, rPx, s.angle, s.rotation);
        sCtx.fill();
      }
      const basePx = Math.max(1, s.base * unit);
      const bGrad = sCtx.createRadialGradient(cx, cy, 0, cx, cy, basePx);
      bGrad.addColorStop(0, 'rgba(255,255,255,1)');
      bGrad.addColorStop(soft.baseStop, 'rgba(255,255,255,1)');
      bGrad.addColorStop(1, 'rgba(255,255,255,0)');
      sCtx.fillStyle = bGrad;
      sCtx.beginPath();
      sCtx.arc(cx, cy, basePx, 0, Math.PI * 2);
      sCtx.fill();

      if (hasSightWalls) {
        sCtx.globalCompositeOperation = 'destination-out';
        sCtx.fillStyle = '#000';
        drawWallShadows(sCtx, s.x, s.y, walls, table.grid, sx, sy);
        sCtx.globalCompositeOperation = 'source-over';
      }
      sightCtx.save();
      if (sightBlurPx > 0.25) sightCtx.filter = `blur(${sightBlurPx.toFixed(1)}px)`;
      sightCtx.drawImage(state.scratch, 0, 0);
      sightCtx.restore();
    }
  }

  // 1b. Build unobstructed mask (union of wall-unblocked regions for all observers) for global lights
  if (restrictGlobal) {
    const uCtx = state.unobstructedCtx;
    uCtx.clearRect(0, 0, w, h);
    const sCtx = state.scratchCtx;
    for (const token of sources) {
      const s = visionSector(token, table.grid);
      sCtx.clearRect(0, 0, w, h);
      sCtx.globalCompositeOperation = 'source-over';
      sCtx.fillStyle = '#fff';
      sCtx.fillRect(0, 0, w, h);
      sCtx.globalCompositeOperation = 'destination-out';
      sCtx.fillStyle = '#000';
      drawWallShadows(sCtx, s.x, s.y, walls, table.grid, sx, sy);
      sCtx.globalCompositeOperation = 'source-over';
      uCtx.drawImage(state.scratch, 0, 0);
    }
  }

  // 2. Render Darkness & War Fog cover on state.cover
  const coverCtx = state.coverCtx;
  coverCtx.clearRect(0, 0, w, h);
  if (darknessEnabled || war) {
    coverCtx.globalCompositeOperation = 'source-over';
    if (war) {
      const mist = coverCtx.createRadialGradient(w * 0.32, h * 0.24, 0, w * 0.32, h * 0.24, Math.hypot(w, h) * 0.95);
      mist.addColorStop(0, '#2e2d42');
      mist.addColorStop(0.52, '#1c2030');
      mist.addColorStop(1, '#0d111d');
      coverCtx.fillStyle = mist;
      coverCtx.fillRect(0, 0, w, h);

      // Explored war-fog memory (cached until explored cells change)
      const exploredRows = computeExploredRows(row, table, sources, state, options.drags);
      const memKey = `${w}x${h}:${options.fogSoftness}:${q.blurScale}:` + exploredRows.map(b => b.toString(36)).join(',');
      if (state.memKey !== memKey) {
        state.memKey = memKey;
        const mCtx = state.memoryCtx;
        mCtx.clearRect(0, 0, w, h);
        mCtx.save();
        mCtx.beginPath();
        for (let y = 0; y < exploredRows.length; y++) {
          const bits = exploredRows[y];
          if (!bits) continue;
          for (let x = 0; x < columns; x++) {
            if (bits & (1n << BigInt(x))) {
              const start = x;
              while (x + 1 < columns && (bits & (1n << BigInt(x + 1)))) x++;
              mCtx.rect(start * sx, y * sy, (x - start + 1) * sx, sy);
            }
          }
        }
        // Clip strictly to explored cells so blur never leaks into unexplored territory
        mCtx.clip();
        const memBlurPx = soft.memBlur * q.blurScale;
        if (memBlurPx > 0.25) mCtx.filter = `blur(${memBlurPx.toFixed(1)}px)`;
        mCtx.fillStyle = '#fff';
        mCtx.fill();
        mCtx.restore();
      }
      coverCtx.save();
      coverCtx.globalCompositeOperation = 'destination-out';
      const darkFactor = darknessEnabled ? (table.darkness.level ?? 100) / 100 : 1;
      coverCtx.globalAlpha = Math.max(0.15, Math.min(0.75, memAlpha + (1 - darkFactor) * 0.3));
      coverCtx.drawImage(state.memory, 0, 0);
      coverCtx.restore();
    } else {
      const level = Math.max(0, Math.min(1, (table.darkness.level ?? 100) / 100));
      coverCtx.fillStyle = `rgba(9, 11, 20, ${level})`;
      coverCtx.fillRect(0, 0, w, h);
    }

    // Punch out live sight
    coverCtx.globalCompositeOperation = 'destination-out';
    coverCtx.drawImage(state.sight, 0, 0);

    // Punch out lights in standard darkness, and in GM (non-preview) view of War Fog
    if ((!war || !playerView) && lights.length) {
      const timeSec = (globalThis.performance?.now?.() ?? Date.now()) * 0.001;
      const sCtx = state.scratchCtx;
      for (let i = 0; i < lights.length; i++) {
        const l = lights[i];
        const mod = lightModulation(l, timeSec, i, allowAnim);
        const cx = l.x * sx, cy = l.y * sy, rPx = Math.max(1, l.radius * unit * mod.radiusMul);
        sCtx.clearRect(0, 0, w, h);
        sCtx.globalCompositeOperation = 'source-over';
        const grad = sCtx.createRadialGradient(cx, cy, 0, cx, cy, rPx);
        grad.addColorStop(0, `rgba(255,255,255,${Math.min(1, 0.92 * mod.alphaMul)})`);
        grad.addColorStop(0.38, `rgba(255,255,255,${Math.min(1, 0.70 * mod.alphaMul)})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        sCtx.fillStyle = grad;
        traceSector(sCtx, cx, cy, rPx, l.angle, l.rotation);
        sCtx.fill();
        if (hasSightWalls) {
          sCtx.globalCompositeOperation = 'destination-out';
          sCtx.fillStyle = '#000';
          drawWallShadows(sCtx, l.x, l.y, walls, table.grid, sx, sy);
          sCtx.globalCompositeOperation = 'source-over';
        }
        if (l.scope === 'local' && restrictLocal) {
          sCtx.globalCompositeOperation = 'destination-in';
          sCtx.drawImage(state.sight, 0, 0);
          sCtx.globalCompositeOperation = 'source-over';
        } else if (l.scope !== 'local' && restrictGlobal) {
          sCtx.globalCompositeOperation = 'destination-in';
          sCtx.drawImage(state.unobstructed, 0, 0);
          sCtx.globalCompositeOperation = 'source-over';
        }
        coverCtx.drawImage(state.scratch, 0, 0);
      }
    }
    coverCtx.globalCompositeOperation = 'source-over';
  }

  // 3. Render Cinematographic Additive Lighting (Bloom + Optional Godrays) on state.light
  const lightCtx = state.lightCtx;
  lightCtx.clearRect(0, 0, w, h);
  if (lights.length) {
    const timeSec = (globalThis.performance?.now?.() ?? Date.now()) * 0.001;
    const sCtx = state.scratchCtx;
    const gCtx = state.godrayCtx;
    const gw = state.godray.width, gh = state.godray.height;
    const gsx = gw / columns, gsy = gh / rows, gUnit = (gsx + gsy) * 0.5;
    const mistBoost = table.atmosphere?.weather === 'mist'
      ? ({light: 1.12, medium: 1.25, heavy: 1.38}[table.atmosphere.level] ?? 1.2)
      : table.atmosphere?.weather === 'dust' ? 1.15 : 1.0;

    lightCtx.save();
    lightCtx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      const mod = lightModulation(l, timeSec, i, allowAnim);
      const [r, g, b] = hexToRgb(l.color);
      const cx = l.x * sx, cy = l.y * sy;
      const rPx = Math.max(1, l.radius * unit * mod.radiusMul);

      // Draw wall-occluded 2-stage Bloom (core + wide halo) on scratch
      sCtx.clearRect(0, 0, w, h);
      sCtx.globalCompositeOperation = 'source-over';
      const haloR = rPx * (1 + 0.14 * q.bloom);
      const grad = sCtx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
      const coreAlpha = Math.min(0.92, 0.68 * q.bloom * mod.alphaMul * mistBoost);
      const midAlpha = Math.min(0.65, 0.36 * q.bloom * mod.alphaMul * mistBoost);
      const softCoreR = Math.min(255, Math.round(r + (255 - r) * 0.45));
      const softCoreG = Math.min(255, Math.round(g + (255 - g) * 0.45));
      const softCoreB = Math.min(255, Math.round(b + (255 - b) * 0.45));
      grad.addColorStop(0, `rgba(${softCoreR},${softCoreG},${softCoreB},${coreAlpha.toFixed(3)})`);
      grad.addColorStop(0.24, `rgba(${r},${g},${b},${midAlpha.toFixed(3)})`);
      grad.addColorStop(0.65, `rgba(${r},${g},${b},${(midAlpha * 0.36).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      sCtx.fillStyle = grad;
      traceSector(sCtx, cx, cy, haloR, l.angle, l.rotation);
      sCtx.fill();

      if (hasSightWalls) {
        sCtx.globalCompositeOperation = 'destination-out';
        sCtx.fillStyle = '#000';
        drawWallShadows(sCtx, l.x, l.y, walls, table.grid, sx, sy);
        sCtx.globalCompositeOperation = 'source-over';
      }
      if (l.scope === 'local' && restrictLocal) {
        sCtx.globalCompositeOperation = 'destination-in';
        sCtx.drawImage(state.sight, 0, 0);
        sCtx.globalCompositeOperation = 'source-over';
      } else if (l.scope !== 'local' && restrictGlobal) {
        sCtx.globalCompositeOperation = 'destination-in';
        sCtx.drawImage(state.unobstructed, 0, 0);
        sCtx.globalCompositeOperation = 'source-over';
      }
      lightCtx.drawImage(state.scratch, 0, 0);

      // Volumetric Godrays (crepuscular shafts through doorways, windows & pillars)
      if (q.godrays && (hasSightWalls || (l.angle && l.angle < 360))) {
        const gcx = l.x * gsx, gcy = l.y * gsy, gr = Math.max(1, l.radius * gUnit * mod.radiusMul);
        gCtx.clearRect(0, 0, gw, gh);
        gCtx.globalCompositeOperation = 'source-over';
        const gGrad = gCtx.createRadialGradient(gcx, gcy, 0, gcx, gcy, gr);
        gGrad.addColorStop(0, `rgba(${softCoreR},${softCoreG},${softCoreB},${(0.32 * mod.alphaMul * mistBoost).toFixed(3)})`);
        gGrad.addColorStop(0.5, `rgba(${r},${g},${b},${(0.14 * mod.alphaMul * mistBoost).toFixed(3)})`);
        gGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        gCtx.fillStyle = gGrad;
        traceSector(gCtx, gcx, gcy, gr, l.angle, l.rotation);
        gCtx.fill();
        if (hasSightWalls) {
          gCtx.globalCompositeOperation = 'destination-out';
          gCtx.fillStyle = '#000';
          drawWallShadows(gCtx, l.x, l.y, walls, table.grid, gsx, gsy);
          gCtx.globalCompositeOperation = 'source-over';
        }
        // Composite godray shafts onto scratch first so observer visibility mask clips them cleanly
        sCtx.clearRect(0, 0, w, h);
        sCtx.save();
        sCtx.globalCompositeOperation = 'lighter';
        for (const [scale, alpha] of [[1.08, 0.34], [1.18, 0.24], [1.30, 0.15]]) {
          sCtx.save();
          sCtx.globalAlpha = alpha;
          sCtx.translate(cx, cy);
          sCtx.scale(scale, scale);
          sCtx.translate(-cx, -cy);
          sCtx.drawImage(state.godray, 0, 0, w, h);
          sCtx.restore();
        }
        sCtx.restore();
        if (l.scope === 'local' && restrictLocal) {
          sCtx.globalCompositeOperation = 'destination-in';
          sCtx.drawImage(state.sight, 0, 0);
          sCtx.globalCompositeOperation = 'source-over';
        } else if (l.scope !== 'local' && restrictGlobal) {
          sCtx.globalCompositeOperation = 'destination-in';
          sCtx.drawImage(state.unobstructed, 0, 0);
          sCtx.globalCompositeOperation = 'source-over';
        }
        lightCtx.drawImage(state.scratch, 0, 0);
      }
    }
    lightCtx.restore();

    // Clip all lighting to live sight for players (or GM preview) when in War Fog
    if (war && playerView) {
      lightCtx.save();
      lightCtx.globalCompositeOperation = 'destination-in';
      lightCtx.drawImage(state.sight, 0, 0);
      lightCtx.restore();
    }
  }

  return true;
}
