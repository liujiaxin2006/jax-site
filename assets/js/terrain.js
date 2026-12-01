/* Jax · Wire-Mountain Terrain Engine v3
 * True 3D perspective camera parallax + pure moonlight ridge gleam +
 * sky-beam summit focus + wind-responsive rain. Zero rubber bulging, zero muddy glow. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ACCENT = '#ff5b1f';

  /* Shared breeze state between hero camera and rain */
  let windOffset = 0;

  function terrainHeight(x, z) {
    const peak = (cx, cz, sx, sz, a) => a * Math.exp(-(Math.abs((x - cx) / sx) ** 1.35 + Math.abs((z - cz) / sz) ** 1.65));
    const mass = peak(-6, 20, 4.8, 7.5, 6.8) + peak(5, 28, 4.7, 7.2, 6.1) + peak(-8, 43, 5, 7, 6.6) + peak(12, 42, 4.8, 8, 7.2) +
      peak(-16, 33, 4.7, 9, 5.2) + peak(18, 24, 6, 8, 6.3) + peak(-6, 7, 4, 5, 2.6) + peak(5, 8, 3.8, 5, 3.4) +
      peak(-1, 49, 3.5, 5, 4.5) + peak(-19, 48, 4, 5, 4.1);
    const folds = 1 + .075 * Math.sin(x * 1.9 + z * .54) + .035 * Math.sin(x * 4.1 - z * 1.08) + .018 * Math.sin(x * 8.4 + z * 1.9);
    const valley = .85 * Math.exp(-1 * ((x - (-2 + z * .1)) / 2.7) ** 2 - ((z - 23) / 18) ** 2);
    return .25 + mass * folds - valley + .10 * Math.sin(x * .7 + z * .3);
  }

  function makeProjector(W, H, opts = {}) {
    const small = W < 760;
    const cx = opts.cx ?? (small ? W * .48 : W * .68);
    const s = opts.scale ?? (small ? 1.25 : .98);
    const yb = opts.yBase ?? (small ? .72 : .51);
    return (u, v, camX = 0, camY = 0) => {
      const x = (u - .5) * 48, z = 52 - v * 48, a = terrainHeight(x, z);
      const invZ = 1 / (z + 7);
      return {
        x: cx + (x - camX) * W * s * invZ,
        y: H * yb + (5.5 - a + camY) * H * 1.25 * invZ,
        px: -W * s * invZ,
        py: H * 1.25 * invZ
      };
    };
  }

  function buildGrid(rows, cols, project) {
    const grid = [];
    for (let r = 0; r <= rows; r++) {
      const v = (r / rows) ** 1.28;
      const line = new Array(cols + 1);
      for (let c = 0; c <= cols; c++) {
        const p = project(c / cols, v, 0, 0);
        line[c] = { bx: p.x, by: p.y, px: p.px, py: p.py, x: p.x, y: p.y };
      }
      grid.push(line);
    }
    return grid;
  }

  function applyCamera(grid, camX, camY) {
    for (let r = 0; r < grid.length; r++) {
      const line = grid[r];
      for (let c = 0; c < line.length; c++) {
        const p = line[c];
        p.x = p.bx + camX * p.px;
        p.y = p.by + camY * p.py;
      }
    }
  }

  function drawGrid(ctx, grid, W, H, lw, pointer, radius) {
    const rows = grid.length - 1, cols = grid[0].length - 1;
    ctx.lineWidth = lw;
    for (let r = 0; r <= rows; r++) {
      const line = grid[r];
      // 1. True 3D ridge occlusion
      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        const p = line[c];
        c ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
      }
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
      ctx.fillStyle = '#000'; ctx.fill();

      // 2. Crisp monochrome ridge line
      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        const p = line[c];
        c ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
      }
      const baseAlpha = .42 + (r / rows) * .42;
      ctx.strokeStyle = `rgba(242,240,234,${baseAlpha})`;
      ctx.stroke();

      // 3. Pure moonlight silver-white gleam near pointer (subtle, zero color mud)
      if (pointer && radius) {
        const midY = line[cols >> 1].y;
        if (Math.abs(midY - pointer.y) < radius * 1.8) {
          ctx.save();
          const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, radius);
          g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
          g.addColorStop(0.55, 'rgba(255, 255, 255, 0.18)');
          g.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = lw * 1.25;
          ctx.stroke();
          ctx.restore();
        }
      }

      // 4. Mesh cross-connectors
      if (r) {
        const prev = grid[r - 1];
        ctx.beginPath();
        for (let c = 0; c <= cols; c += 2) {
          const a = prev[c], b = line[c];
          ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          if (c % 6 === 0 && c < cols - 1) {
            const d = prev[c + 2];
            ctx.moveTo(b.x, b.y); ctx.lineTo(d.x, d.y);
          }
        }
        ctx.strokeStyle = `rgba(242,240,234,${.08 + (r / rows) * .21})`;
        ctx.stroke();
      }
    }
  }

  /* ---------- Interactive Hero ---------- */
  function initHero() {
    const hero = document.querySelector('.hero');
    const canvas = document.getElementById('landscape');
    if (!hero || !canvas) return;
    const ctx = canvas.getContext('2d');
    const stage = hero.parentElement;
    const markers = [...hero.querySelectorAll('.marker')];
    const stops = markers.map(m => ({ u: +m.dataset.u, v: +m.dataset.v }));
    const peek = hero.querySelector('.peek');
    const hint = hero.querySelector('#hint');
    const live = hero.querySelector('#announce');
    const copy = hero.querySelector('.hero-copy');
    const peaks = hero.querySelector('.peaks');
    const bar = hero.querySelector('.hero-bar');
    const uMin = stops[0].u - .024, uMax = stops[stops.length - 1].u + .012;
    const quick = () => document.documentElement.dataset.mode === 'quick';

    let W = 0, H = 0, ratio = 1, grid = [], project = null;
    let pointer = null, smoothPtr = null, hoverPeak = -1;
    let camX = 0, camY = 0, targetCamX = 0, targetCamY = 0;
    let pos = uMin, target = null, dir = 0, last = 0, lastPaint = 0, visible = true, dirty = true, lastNear = -2;

    function walkV(u) {
      if (u <= stops[0].u) return clamp(stops[0].v + (stops[0].u - u) * 1.5, .05, .85);
      for (let i = 1; i < stops.length; i++) {
        if (u <= stops[i].u) { const a = stops[i - 1], b = stops[i], t = (u - a.u) / (b.u - a.u); return a.v + (b.v - a.v) * t; }
      }
      return stops[stops.length - 1].v;
    }
    const nearIndex = () => stops.findIndex(s => Math.abs(s.u - pos) < .012);

    function build() {
      W = hero.clientWidth; H = hero.clientHeight; ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
      const small = W < 760;
      project = makeProjector(W, H);
      grid = buildGrid(small ? 72 : 122, small ? 108 : 196, project);
      applyCamera(grid, camX, camY);
      updateSkyline();
      positionMarkers();
      dirty = true; render(performance.now());
    }

    function updateSkyline() {
      const sky = new Float32Array(Math.ceil(W / 4) + 1).fill(H * .72);
      for (const line of grid) for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i];
        const s = Math.max(0, Math.floor(a.x / 4)), e = Math.min(sky.length - 1, Math.ceil(b.x / 4));
        for (let px = s; px <= e; px++) {
          const m = clamp((px * 4 - a.x) / ((b.x - a.x) || 1), 0, 1);
          sky[px] = Math.min(sky[px], a.y + (b.y - a.y) * m);
        }
      }
      window.jaxSkyline = sky;
    }

    function positionMarkers() {
      markers.forEach((m, i) => {
        const p = project(stops[i].u, stops[i].v, camX, camY);
        m.style.left = p.x + 'px';
        m.style.top = p.y + 'px';
      });
    }

    function trace(from, to, n) {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const u = from + (to - from) * i / n;
        const p = project(u, walkV(u), camX, camY);
        i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
      }
    }

    function render(now) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);

      const R = W < 760 ? 0 : 135;
      drawGrid(ctx, grid, W, H, W < 760 ? .6 : .72, smoothPtr && !reduced.matches ? smoothPtr : null, R);

      const near = nearIndex();
      const focusIdx = hoverPeak >= 0 ? hoverPeak : near;

      // Trail: dashed ahead, solid behind walker; illuminates subtly toward hovered summit
      ctx.save();
      ctx.setLineDash([3, 6]); ctx.lineWidth = 1.25; ctx.strokeStyle = 'rgba(255,91,31,.48)';
      trace(uMin, uMax, 100); ctx.stroke();

      if (hoverPeak >= 0 && stops[hoverPeak].u > pos + .005) {
        ctx.setLineDash([4, 4]); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(242,240,234,.75)';
        trace(pos, stops[hoverPeak].u, 60); ctx.stroke();
      }

      ctx.setLineDash([]); ctx.lineWidth = 2.1; ctx.strokeStyle = ACCENT;
      if (pos > uMin + .001) {
        trace(uMin, pos, Math.max(2, Math.round(100 * (pos - uMin) / (uMax - uMin))));
        ctx.stroke();
      }
      ctx.restore();

      // Summit dots + vertical starlight beam when hovering/visiting a summit
      stops.forEach((s, idx) => {
        const p = project(s.u, s.v, camX, camY);
        if (idx === focusIdx && !reduced.matches) {
          // Delicate 1px vertical sky beam down to the summit
          const beamH = Math.min(220, p.y * 0.65);
          const bg = ctx.createLinearGradient(p.x, p.y - beamH, p.x, p.y);
          bg.addColorStop(0, 'rgba(255,255,255,0)');
          bg.addColorStop(0.7, 'rgba(255,255,255,0.22)');
          bg.addColorStop(1, 'rgba(255,255,255,0.75)');
          ctx.save();
          ctx.strokeStyle = bg; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p.x, p.y - beamH); ctx.lineTo(p.x, p.y - 62); ctx.stroke();
          ctx.restore();

          // Calm hairline ripple ring in crisp white
          const phase = ((now || 0) * 0.0011) % 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4 + phase * 15, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255,255,255,${(1 - phase) * 0.55})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.fillStyle = idx === focusIdx ? ACCENT : '#fff';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2); ctx.fill();
      });

      // Walker dot
      const w = project(pos, walkV(pos), camX, camY);
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(w.x, w.y, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ACCENT; ctx.lineWidth = 1.7; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(w.x, w.y, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.font = '500 11.5px "JetBrains Mono",Consolas,monospace';
      ctx.fillStyle = 'rgba(242,240,234,.88)';
      ctx.fillText('Jax', w.x + 13, w.y + 4);

      if (near !== lastNear) {
        markers.forEach((m, i) => m.setAttribute('aria-current', String(i === near)));
        if (hint) hint.textContent = near >= 0 ? `已抵达「${markers[near].dataset.title}」· 按回车展开` : '移动视角感受立体山脊 · 点击山峰直达章节';
        lastNear = near;
      }
    }

    function stepScene() {
      let changed = false;
      if (!reduced.matches && W >= 760) {
        const dx = targetCamX - camX, dy = targetCamY - camY;
        if (Math.abs(dx) > .001 || Math.abs(dy) > .001) {
          camX += dx * .065;
          camY += dy * .065;
          windOffset = -camX * 9;
          applyCamera(grid, camX, camY);
          positionMarkers();
          changed = true;
        }
      }
      if (pointer) {
        if (!smoothPtr) { smoothPtr = { x: pointer.x, y: pointer.y }; changed = true; }
        else {
          const sx = pointer.x - smoothPtr.x, sy = pointer.y - smoothPtr.y;
          if (Math.abs(sx) > .2 || Math.abs(sy) > .2) {
            smoothPtr.x += sx * .18; smoothPtr.y += sy * .18; changed = true;
          }
        }
      } else if (smoothPtr) {
        smoothPtr = null; changed = true;
      }
      return changed;
    }

    function show(i) {
      if (i < 0 || !peek) return;
      const d = markers[i].dataset;
      peek.querySelector('.k').textContent = `SUMMIT ${d.no} · ${d.kicker}`;
      peek.querySelector('strong').textContent = d.title;
      peek.querySelector('.metric').textContent = d.metric;
      peek.querySelector('p').textContent = d.desc;
      const go = peek.querySelector('.go');
      go.href = d.href;
      go.textContent = d.cta || '查看详情 →';
      if (d.modal === 'contact') go.dataset.openContact = 'true';
      else delete go.dataset.openContact;
      peek.hidden = false;
      if (live) live.textContent = `${d.title}：${d.desc}`;
    }
    peek?.querySelector('.x')?.addEventListener('click', () => { peek.hidden = true; });

    function goTo(i) {
      if (peek) peek.hidden = true;
      dir = 0; target = stops[i].u;
      if (reduced.matches) { pos = target; target = null; render(performance.now()); show(i); }
    }
    window.JaxHero = { goTo };

    function frame(now) {
      const dt = Math.min((now - (last || now)) / 1000, .05); last = now;
      if (visible) {
        let moving = false;
        if (dir) { const np = clamp(pos + dir * dt * .15, uMin, uMax); moving = np !== pos; pos = np; }
        else if (target !== null) {
          const d = target - pos; pos += Math.sign(d) * Math.min(Math.abs(d), dt * .3); moving = true;
          if (Math.abs(target - pos) < .0005) { pos = target; target = null; show(nearIndex()); }
        }
        if (now - lastPaint >= 28) {
          const camChanged = stepScene();
          const pulsing = (hoverPeak >= 0 || nearIndex() >= 0) && !reduced.matches;
          if (camChanged || moving || dirty || pulsing) { render(now); dirty = false; }
          lastPaint = now;
        }
      }
      requestAnimationFrame(frame);
    }

    hero.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * W / r.width;
      const y = (e.clientY - r.top) * H / r.height;
      pointer = { x, y };
      // Normalize cursor (-0.5 .. +0.5) into subtle 3D camera shift
      targetCamX = ((x / (W || 1)) - .5) * 1.35;
      targetCamY = ((y / (H || 1)) - .5) * 0.55;
    }, { passive: true });

    hero.addEventListener('pointerleave', () => {
      pointer = null;
      targetCamX = 0;
      targetCamY = 0;
    });

    markers.forEach((m, i) => {
      m.addEventListener('pointerenter', () => { hoverPeak = i; });
      m.addEventListener('pointerleave', () => { if (hoverPeak === i) hoverPeak = -1; });
      m.addEventListener('click', () => goTo(i));
    });

    const WALK = ['arrowleft', 'a', 'arrowright', 'd'];
    addEventListener('keydown', e => {
      if (!visible || quick() || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target.closest && e.target.closest('input,textarea,select,dialog,[contenteditable],.pd-card')) return;
      const k = e.key.toLowerCase();
      if (WALK.includes(k)) { e.preventDefault(); dir = (k === 'arrowleft' || k === 'a') ? -1 : 1; target = null; if (peek) peek.hidden = true; }
      if (k === 'enter' && !e.target.closest('a,button')) show(nearIndex());
    });
    addEventListener('keyup', e => { if (WALK.includes(e.key.toLowerCase()) && dir) { dir = 0; show(nearIndex()); } });
    addEventListener('blur', () => { dir = 0; });

    [['#walk-left', -1], ['#walk-right', 1]].forEach(([sel, sign]) => {
      const b = hero.querySelector(sel); if (!b) return;
      b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); dir = sign; target = null; if (peek) peek.hidden = true; });
      b.addEventListener('pointerup', () => { dir = 0; show(nearIndex()); });
      b.addEventListener('pointercancel', () => { dir = 0; });
      b.addEventListener('click', e => {
        if (e.detail !== 0) return;
        const next = sign > 0 ? stops.findIndex(s => s.u > pos + .013) : stops.map(s => s.u < pos - .013).lastIndexOf(true);
        if (next >= 0) goTo(next);
      });
    });

    function onScroll() {
      if (reduced.matches || quick()) { copy.style.transform = copy.style.opacity = canvas.style.transform = peaks.style.opacity = bar.style.opacity = ''; return; }
      const p = clamp(-stage.getBoundingClientRect().top / (innerHeight * .5), 0, 1);
      copy.style.transform = `translateY(${-p * 72}px)`; copy.style.opacity = String(1 - p * 1.15);
      canvas.style.transform = `translateY(${-p * 36}px) scale(${1 + p * .08})`;
      peaks.style.opacity = String(Math.max(0, 1 - p * 1.4)); bar.style.opacity = String(Math.max(0, 1 - p * 1.4));
      if (p > .6 && peek) peek.hidden = true;
    }
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('jax:mode', () => { onScroll(); requestAnimationFrame(build); });

    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(hero);
    let raf = 0; new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(build); }).observe(hero);
    build(); onScroll(); requestAnimationFrame(frame);
  }

  /* ---------- Wind-Responsive Rain stopping at the ridge line ---------- */
  function initRain() {
    const hero = document.querySelector('.hero');
    const sky = document.getElementById('rain');
    if (!hero || !sky) return;
    const ctx = sky.getContext('2d');
    let W = 0, H = 0, ratio = 1, visible = true, prev = 0;
    const rand = v => { const r = Math.sin(v * 127.1 + 311.7) * 43758.5453; return r - Math.floor(r); };
    function size() { W = hero.clientWidth; H = hero.clientHeight; ratio = Math.min(devicePixelRatio || 1, 2); sky.width = W * ratio; sky.height = H * ratio; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); paint(performance.now()); }
    function paint(t) {
      ctx.clearRect(0, 0, W, H);
      const count = Math.round(W / (W < 760 ? 3.4 : 1.7));
      const skyline = window.jaxSkyline;
      for (let i = 0; i < count; i++) {
        const x = rand(i + 8) * W;
        const len = (.18 + rand(i + 31) * .54) * H;
        const limit = Math.max(H * .15, Math.min(H * .72, skyline?.[Math.min(skyline.length - 1, Math.floor(x / 4))] ?? H * .48)) - 5;
        const drift = reduced.matches ? 0 : t * .0016 * (.45 + rand(i + 74));
        const end = Math.min(limit, (rand(i + 96) * limit + drift) % (limit + len));
        const alpha = .08 + Math.pow(rand(i + 121), 2) * .52;
        const slant = windOffset * (len / H);
        const g = ctx.createLinearGradient(x - slant, end - len, x, end);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.25, `rgba(255,255,255,${alpha * .5})`);
        g.addColorStop(.85, `rgba(255,255,255,${alpha})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = i % 11 === 0 ? .95 : .42;
        ctx.beginPath(); ctx.moveTo(x - slant, end - len); ctx.lineTo(x, end); ctx.stroke();
      }
    }
    function loop(t) { if (visible && !reduced.matches && t - prev > 42) { paint(t); prev = t; } requestAnimationFrame(loop); }
    new ResizeObserver(size).observe(hero);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(hero);
    size(); requestAnimationFrame(loop);
  }

  /* ---------- Static terrain texture for page background ---------- */
  function initBackground() {
    const el = document.querySelector('.terrain-bg');
    if (!el) return;
    const W = 1600, H = 1000, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    drawGrid(ctx, buildGrid(92, 160, makeProjector(W, H, { cx: W * .5, scale: 1.05, yBase: .42 })), W, H, .8, null, 0);
    el.style.backgroundImage = `url(${c.toDataURL('image/webp', .82)})`;
  }

  initHero();
  initRain();
  (window.requestIdleCallback || (f => setTimeout(f, 200)))(initBackground);
})();
