/* Clawd albañil — reutiliza sprite, paleta y física de index.html (2251-2428) */
(function (global) {
  'use strict';

  const ROWS = [
    '....HHHH.....', '...HWHHHH....', '..BBBBBBBBB..', '..CCCCCCCCC..', '..CCeCCCeCC..',
    '..CCeCCCeCC..', 'AACCCCCCCCCAA', '..cCCCCCCCc..', '..C.C...C.C..', '..C.C...C.C..'
  ];
  const PAL = { H: '#f2c14e', W: '#fff1b0', B: '#b8892a', C: '#d97757', e: '#d97757', c: '#7a3220', A: '#7a3220' };
  const PIEL = '#d97757', LUZ = '#f0a385', SOMBRA = '#b25d42', INK = '#0c0a12', BLANCO = '#f3f0ec';
  const FONT = {
    A: '111101111101101', D: '110101101101110', E: '111100110100111', H: '101101111101101',
    I: '111010010010111', L: '100100100100111', N: '101111111101101', O: '111101101101111',
    S: '111100111001111', T: '111010010010010', Z: '111001010100111', '!': '010010010000010', '¡': '010000010010010'
  };
  const K = 4, H = 76, FY = 74;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function crearClawdObra(canvas) {
    const ctx = canvas.getContext('2d');
    let W = 640, dpr = 1, theme = 'dark', lang = 'es', reduce = false, seen = true, raf = 0, last = 0;
    let fx = 120, vx = 0, h = 0, vh = 0, sq = 0, sqv = 0, hx = null, hy = 0, hvy = 0;
    let drop = 0, sit = 0, lx = 0, ly = 0, st = 'idle', stT = 0, crouch = 0;
    let ptr = null, idle = 0, wave = 0, mark = 0, walked = 0, blinkAt = -1, zT = 0;
    let parts = [], slot = { x: 140, w: 180, active: true }, facing = 1, bubbleText = '', job = null;

    const box = (a, b, w, hh, c, al = 1) => { ctx.globalAlpha = al; ctx.fillStyle = c; ctx.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(hh)); ctx.globalAlpha = 1; };
    const seg = (a, b, c, d, w, col) => { const n = Math.ceil(Math.hypot(c - a, d - b)) || 1; for (let i = 0; i <= n; i++) box(a + (c - a) * i / n - w / 2, b + (d - b) * i / n - w / 2, w, w, col); };
    const text = (str, x0, y0, k, col, al = 1) => { let cx = x0; for (const ch of str) { const g = FONT[ch]; if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') box(cx + (i % 3) * k, y0 + Math.floor(i / 3) * k, k, k, col, al); cx += 4 * k; } };
    const ring = (cx, cy, r, col, al) => { for (let a = 0; a < 6.3; a += 0.6 / Math.max(r, 1)) box(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, col, al); };
    const go = (s) => { st = s; stT = 0; };

    const polvo = (px, n, f = 1, spread = 46) => {
      for (let i = 0; i < n; i++) parts.push({ k: 'polvo', x: px + (Math.random() - 0.5) * 10, y: FY - 2, vx: (Math.random() - 0.5) * spread * f, vy: -8 - Math.random() * 18 * f, age: 0, life: 0.42 + Math.random() * 0.34 });
    };
    const chispas = (px, n) => {
      const cols = ['#FF7529', '#FFD494', '#FF4A52', '#FFF7ED'];
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI * (0.15 + Math.random() * 0.7), spd = 48 + Math.random() * 76;
        parts.push({ k: 'chispa', x: px + (Math.random() - 0.5) * 8, y: FY - 4, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, col: cols[i % cols.length], age: 0, life: 0.28 + Math.random() * 0.25 });
      }
    };
    const despertar = () => { if (job) return; go('wake'); mark = 0.85; vh = 115; sqv -= 4.5; idle = 0; };

    function resize() {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(260, Math.round(rect.width || 640));
      dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      fx = clamp(fx, 34, W - 34);
      if (hx !== null) hx = clamp(hx, 8, W - 60);
      if (reduce) draw(0);
    }

    function setSlot(x, w, active = true) {
      slot = { x: clamp(x, 20, Math.max(40, W - 20)), w: Math.max(48, w || 140), active };
      if (!job && st === 'idle' && hx === null) fx = clamp(slot.x - 42, 36, W - 36);
      if (reduce) {
        fx = clamp(slot.x > W * 0.5 ? slot.x - 46 : slot.x + 46, 36, W - 36);
        hx = fx - 6.5 * K; hy = FY - 10 * K;
        draw(0);
      }
    }

    function atento() {
      if (reduce || job) return;
      if (st === 'sit' || st === 'sleep' || st === 'tired') despertar();
      idle = 0;
    }

    function clavarLadrillo(opts) {
      const tx = clamp(opts.targetX ?? slot.x, 42, W - 42);
      const standX = tx - 40 >= 34 ? tx - 40 : clamp(tx + 40, 34, W - 34);
      const dir = tx >= standX ? 1 : -1;

      if (reduce) {
        fx = standX; facing = dir; vx = 0; h = 0; vh = 0; sq = 0; sit = 0; drop = 0;
        go('idle'); wave = 1.4; bubbleText = lang === 'en' ? 'SET!' : '¡LISTO!';
        hx = fx - 6.5 * K; hy = FY - 10 * K;
        if (opts.onPlace) opts.onPlace();
        if (opts.onImpact) opts.onImpact(3);
        if (opts.onDone) opts.onDone();
        draw(0);
        return;
      }

      job = { targetX: tx, standX, dir, phase: 'receive', strike: 0, strikeT: 0, struck: false, onPlace: opts.onPlace, onImpact: opts.onImpact, onDone: opts.onDone };
      go('receive'); sit = 0; drop = 0; idle = 0; wave = 0; mark = 0.55; vh = 115; sqv -= 5;
      facing = standX >= fx ? 1 : -1;
      startLoop();
    }

    function update(dt, t) {
      stT += dt;
      if (job) {
        if (job.phase === 'receive') {
          vx += (0 - vx) * Math.min(1, dt * 10);
          if (stT > 0.24 && h === 0) { job.phase = 'carry'; go('carry'); }
        } else if (job.phase === 'carry') {
          const dx = job.standX - fx;
          facing = dx >= 0 ? 1 : -1;
          if (Math.abs(dx) <= 6) {
            fx = job.standX; vx = 0; facing = job.dir; sqv += 3;
            job.phase = 'hammer'; job.strike = 0; job.strikeT = 0; job.struck = false;
            go('hammer');
            if (job.onPlace) job.onPlace();
          } else {
            const vd = Math.sign(dx) * Math.min(320, Math.max(150, Math.abs(dx) * 5.5));
            vx += (vd - vx) * Math.min(1, dt * 14);
          }
        } else if (job.phase === 'hammer') {
          vx = 0; facing = job.dir; job.strikeT += dt;
          const dur = job.strike === 2 ? 0.34 : 0.27, hitAt = job.strike === 2 ? 0.19 : 0.15;
          crouch = job.strikeT < hitAt ? 0.12 : 0;
          if (!job.struck && job.strikeT >= hitAt) {
            job.struck = true;
            const n = job.strike + 1, impactX = fx + job.dir * 34;
            sqv += n === 3 ? 8.5 : 6.2; hvy -= n === 3 ? 110 : 75;
            polvo(impactX, n === 3 ? 11 : 6, n === 3 ? 1.5 : 1.05, 72);
            chispas(impactX, n === 3 ? 10 : 4);
            if (job.onImpact) job.onImpact(n);
          }
          if (job.strikeT >= dur) {
            job.strike++; job.strikeT = 0; job.struck = false;
            if (job.strike >= 3) {
              crouch = 0; const doneCb = job.onDone; job = null;
              go('celebrate'); vh = 122; sqv -= 5.5; wave = 2.0;
              bubbleText = lang === 'en' ? 'SET!' : '¡LISTO!';
              if (doneCb) doneCb();
            }
          }
        }
      } else {
        const dx = ptr ? ptr.x - fx : 0, rendido = st === 'tired' || st === 'sit' || st === 'sleep';
        if (rendido) {
          if (ptr && Math.abs(dx) > 22) despertar();
          else if (st === 'tired' && stT > 1.6) go('sit');
          else if (st === 'sit' && stT > 0.8) go('sleep');
          else if (st === 'sleep' && stT > 16) despertar();
        } else if (st === 'wake' && stT > 0.65 && h === 0) go('idle');
        else if (st === 'celebrate' && stT > 1.8 && h === 0) go('idle');

        const libre = (!rendido && st !== 'wake' && st !== 'celebrate') || h > 0;
        const vd = libre && ptr && Math.abs(dx) > 6 ? Math.sign(dx) * Math.min(68, Math.abs(dx) * 2.6) : 0;
        vx += (vd - vx) * Math.min(1, dt * (h > 0 ? 3 : 9));
        if (Math.abs(vx) > 6) facing = vx >= 0 ? 1 : -1;
        if (st === 'idle' || st === 'walk') {
          const w = Math.abs(vx) > 5 && h === 0;
          if (st === 'walk' && !w) sqv += 2.2;
          st = w ? 'walk' : 'idle';
        }
        if (!ptr && st === 'idle') { if ((idle += dt) > 12) { go('sit'); idle = 0; } } else if (ptr) idle = 0;
      }

      fx = clamp(fx + vx * dt, 30, W - 30);
      if (Math.abs(vx) > 5 && h === 0) {
        const p0 = Math.floor(walked / 5); walked += Math.abs(vx) * dt;
        if (Math.floor(walked / 5) !== p0 && Math.floor(walked / 5) % 2 === 0) polvo(fx - Math.sign(vx) * 14, 2, 0.45, 36);
      }
      if (h > 0 || vh > 0) {
        vh -= 760 * dt; h += vh * dt;
        if (h <= 0) { sqv += -vh / 24; h = 0; vh = 0; polvo(fx - 10, 3, 0.8); polvo(fx + 10, 3, 0.8); }
      }
      const tgt = crouch > 0 ? 0.26 : h > 0 ? (vh > 0 ? -0.18 : -0.05) : st === 'carry' ? 0.04 + Math.sin(t * 14) * 0.03 : st === 'sleep' ? 0.04 + Math.sin(t * 1.7) * 0.045 : st === 'idle' ? Math.sin(t * 2.4) * 0.022 : 0;
      sqv += (-(sq - tgt) * 220 - sqv * 15) * dt; sq = clamp(sq + sqv * dt, -0.3, 0.42);
      sit += ((st === 'sit' || st === 'sleep' ? 1 : 0) - sit) * Math.min(1, dt * 8);
      drop += ((st === 'sleep' ? 5 : 0) - drop) * Math.min(1, dt * 3);

      const aimX = job ? job.targetX : (ptr ? ptr.x : slot.x);
      lx += (clamp((aimX - fx) / 14, -3, 3) - lx) * Math.min(1, dt * 12);
      ly += ((ptr && !job ? clamp((ptr.y - 54) / 14, -2, 1) : (job && job.phase === 'hammer' ? 1 : 0)) - ly) * Math.min(1, dt * 12);
      wave = Math.max(0, wave - dt); mark = Math.max(0, mark - dt);
      if (t - blinkAt > 0.15 && Math.random() < dt / 3.4) blinkAt = t;
      if (st === 'sleep' && (zT -= dt) < 0) { zT = 1.15; parts.push({ k: 'z', x: fx + 15, y: FY - 38, age: 0, life: 2.3 }); }
      parts = parts.filter(p => (p.age += dt) < p.life);

      const walking = st === 'walk' || st === 'carry', stp = walking ? Math.floor(walked / 5) % 4 : -1;
      const tX = fx - 6.5 * K + Math.round(clamp(vx / 22, -2, 2));
      const tY = FY - h + sit * 8 + (stp === 1 || stp === 3 ? -1 : 0) - 7 * K * (1 - sq) - 3 * K + drop;
      if (hx === null) { hx = tX; hy = tY; }
      hx += (tX - hx) * Math.min(1, dt * 14);
      hvy += ((tY - hy) * 300 - hvy * 16) * dt; hy = Math.min(hy + hvy * dt, tY + 3);
    }

    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      const isLight = theme === 'light';
      const lineCol = isLight ? '#DDC9CB' : '#3A2229', tickCol = isLight ? '#8E797D' : '#6A4E56';
      const accCol = isLight ? '#B8141C' : '#FF4A52', dustCol = isLight ? '#8E797D' : '#9E8F94';
      const bubbleBg = isLight ? '#17191C' : BLANCO, bubbleFg = isLight ? '#FFFDFC' : INK;

      box(0, FY, W, 1, lineCol);
      for (let x = 24; x < W - 16; x += 48) box(x, FY - 3, 1, 3, tickCol, 0.55);
      if (slot.active) {
        const sx0 = clamp(slot.x - slot.w / 2, 0, W), sx1 = clamp(slot.x + slot.w / 2, 0, W);
        box(sx0, FY - 1, Math.max(8, sx1 - sx0), 2, accCol, 0.85);
        box(sx0, FY - 5, 1, 5, accCol, 0.9); box(sx1 - 1, FY - 5, 1, 5, accCol, 0.9);
      }
      const sw = 34 * (1 - Math.min(h, 30) / 45);
      box(fx - sw / 2, FY, sw, 2, isLight ? '#17191C' : '#000000', isLight ? 0.18 : 0.45);

      const sy = 1 - sq, sx = 1 + sq * 0.6, cw = K * sx, ch = K * sy;
      const walking = st === 'walk' || st === 'carry', step = walking ? Math.floor(walked / 5) % 4 : -1;
      const bob = step === 1 || step === 3 ? -1 : 0, lean = Math.round(clamp(vx / 22, -2, 2));
      const bottom = FY - h + sit * 8 + bob, left = fx - 6.5 * cw;
      const cX = (c, r) => left + c * cw + (r <= 5 ? lean : 0), cY = (r) => bottom - (10 - r) * ch;
      const cell = (c, r, col, dy = 0) => { const a = Math.round(cX(c, r)), b = Math.round(cY(r) + dy); box(a, b, Math.round(cX(c + 1, r)) - a, Math.round(cY(r + 1) + dy) - b, col); };

      for (let r = 3; r < 10; r++) {
        if (sit > 0.5 && r >= 8) continue;
        [...ROWS[r]].forEach((chr, c) => {
          if (chr === '.') return;
          if (chr === 'A') {
            if (st === 'carry' || st === 'hammer' || (c > 6 && wave)) return;
            return cell(c, r, PAL.A, st === 'sleep' ? 3 : step >= 0 ? ((c < 6) === (step < 2) ? -1 : 1) : 0);
          }
          if (r === 9 && step >= 0 && ((step === 0 && (c === 2 || c === 8)) || (step === 2 && (c === 4 || c === 10)))) return;
          if (r === 9 && h > 0 && vh > 40 && (c === 4 || c === 8)) return;
          cell(c, r, PAL[chr]);
        });
      }
      box(cX(2, 3) + 1, cY(3), cX(11, 3) - cX(2, 3) - 2, 1, LUZ);
      for (let r = 3; r < 8; r++) box(cX(11, r) - 1, cY(r), 1, ch, SOMBRA);

      const cara = st === 'carry' || st === 'hammer' ? 'esfuerzo' : st === 'sit' || st === 'sleep' ? 'dormido' : st === 'wake' || st === 'receive' ? 'sorpresa' : wave || st === 'celebrate' ? 'feliz' : (!reduce && t - blinkAt < 0.15) ? 'parpadeo' : 'normal';
      [4, 8].forEach((c, i) => {
        const mira = cara === 'normal' || cara === 'sorpresa';
        const ex = Math.round(cX(c, 4) + (mira ? lx : 0)), ey = Math.round(cY(4) + (mira ? ly : 0));
        const ew = Math.max(3, Math.round(cw)), eh = Math.round(2 * ch);
        if (cara === 'normal') { box(ex, ey, ew, eh, INK); box(ex + 1, ey + 1, 1, 2, '#fff', 0.8); }
        else if (cara === 'parpadeo') box(ex, ey + eh / 2, ew, 2, INK);
        else if (cara === 'feliz') { box(ex - 1, ey + 3, 2, 3, INK); box(ex, ey + 1, ew, 2, INK); box(ex + ew - 1, ey + 3, 2, 3, INK); }
        else if (cara === 'esfuerzo') { (i ? [2, 0, 2] : [0, 2, 0]).forEach((d, j) => box(ex + d, ey + 1 + j * 2, 2, 2, INK)); }
        else if (cara === 'dormido') { box(ex - 1, ey + 4, 2, 2, INK); box(ex, ey + 5, ew, 2, INK); box(ex + ew - 1, ey + 4, 2, 2, INK); }
        else { box(ex - 1, ey - 1, ew + 2, eh + 2, INK); box(ex, ey, 2, 2, '#fff'); }
      });
      if (cara === 'feliz' || cara === 'dormido') for (const c of [3, 9]) box(cX(c, 6), cY(6) + 1, cw, 2, LUZ);
      if (cara === 'esfuerzo') box(cX(5, 6) + 1, cY(6) + 2, cw * 3 - 2, 1, INK);

      for (let r = 0; r < 3; r++) [...ROWS[r]].forEach((chr, c) => { if (chr !== '.') box(hx + c * K, hy + r * K, K, K, PAL[chr]); });
      box(hx + 3 * K, hy + 2 * K, 5 * K, 1, '#fff1b0', 0.55);

      const hombro = (c) => [cX(c, 6) + cw / 2, cY(6) + ch / 2];
      if (st === 'receive' || st === 'carry') {
        const bx = fx + facing * 12 - 9, by = cY(5) + (step === 1 || step === 3 ? -1 : 0);
        box(bx, by, 18, 11, isLight ? '#FFFDFC' : '#21141A');
        box(bx, by, 18, 2, accCol);
        box(bx, by + 10, 18, 1, isLight ? '#8E797D' : '#3A2229');
        box(bx, by, 1, 11, isLight ? '#8E797D' : '#3A2229');
        box(bx + 17, by, 1, 11, isLight ? '#8E797D' : '#3A2229');
        const [lx0, ly0] = hombro(1), [rx0, ry0] = hombro(11);
        seg(lx0, ly0, bx + 2, by + 6, 3, PIEL); seg(rx0, ry0, bx + 16, by + 6, 3, PIEL);
      }

      if (st === 'hammer' && job) {
        const dur = job.strike === 2 ? 0.34 : 0.27, hitAt = job.strike === 2 ? 0.19 : 0.15;
        const [ax, ay] = hombro(job.dir > 0 ? 11 : 1);
        const ang = job.strikeT < hitAt
          ? (job.dir > 0 ? -0.7 - Math.sin((job.strikeT / hitAt) * Math.PI * 0.5) * 1.45 : -2.44 + Math.sin((job.strikeT / hitAt) * Math.PI * 0.5) * 1.45)
          : (job.dir > 0 ? -2.15 + Math.min(1, ((job.strikeT - hitAt) / (dur - hitAt)) * 2.8) * 2.55 : -0.99 - Math.min(1, ((job.strikeT - hitAt) / (dur - hitAt)) * 2.8) * 2.55);
        const hx0 = ax + Math.cos(ang) * 14, hy0 = ay + Math.sin(ang) * 14;
        const mx1 = hx0 + Math.cos(ang) * 14, my1 = hy0 + Math.sin(ang) * 14;
        seg(ax, ay, hx0, hy0, 4, PIEL);
        seg(hx0, hy0, mx1, my1, 3, '#b8892a');
        const px = -Math.sin(ang), py = Math.cos(ang);
        seg(mx1 - px * 6, my1 - py * 6, mx1 + px * 6, my1 + py * 6, 5, isLight ? '#2B3036' : '#D3C9CB');
        box(mx1 - 2, my1 - 2, 4, 4, accCol);
      }

      if (wave && st !== 'carry' && st !== 'hammer') {
        const [ax, ay] = hombro(11), ang = reduce ? -1.15 : (-1.05 + Math.sin(t * 13) * 0.42);
        const px = ax + Math.cos(ang) * 17, py = ay + Math.sin(ang) * 17;
        seg(ax, ay, px, py, 4, PIEL); box(px - 3, py - 2, 6, 4, PIEL);
        if (wave > 0.2 && bubbleText) {
          const tw = bubbleText.length * 8 + 6, bx = clamp(fx + 20, 4, W - tw - 4), by = clamp(Math.round(hy - 20), 2, H - 24);
          box(bx, by, tw, 16, bubbleBg); box(bx + 1, by - 1, tw - 2, 1, bubbleBg); box(bx + 1, by + 16, tw - 2, 1, bubbleBg);
          box(bx + 4, by + 17, 5, 2, bubbleBg); box(bx + 2, by + 19, 3, 2, bubbleBg);
          text(bubbleText, bx + 4, by + 3, 2, bubbleFg);
        }
      }

      if (mark) text('!', fx - 4, Math.max(2, hy - 16 - (1 - mark) * 5), 3, '#f2c14e');
      if (st === 'sleep' && !reduce) { const b = (t * 0.45) % 1; ring(cX(11, 6) + 3, cY(6) + 1, 1 + b * 5, isLight ? '#5E565A' : '#9fd8ff', b > 0.93 ? 0.2 : 0.75); }

      for (const p of parts) {
        const k = p.age / p.life, al = 1 - k;
        if (p.k === 'polvo') { const r = 1 + k * 3.2; box(p.x + p.vx * p.age - r, p.y + p.vy * p.age - r, 2 * r, 2 * r, dustCol, al * 0.62); }
        else if (p.k === 'chispa') box(p.x + p.vx * p.age, p.y + p.vy * p.age + 210 * p.age * p.age, 3, 3, p.col, al);
        else text('Z', p.x + p.age * 10 + Math.sin(p.age * 3) * 3, p.y - p.age * 14, k < 0.4 ? 1 : 2, isLight ? '#5E565A' : '#e8ecf5', al);
      }
    }

    function frame(now) {
      if (reduce || !seen || document.hidden) { raf = 0; return; }
      const t = now / 1000; let rem = Math.min(0.25, last ? t - last : 0); last = t;
      while (rem > 0) { const d = Math.min(rem, 1 / 60); update(d, t); rem -= d; }
      if (hx === null) update(0, t);
      draw(t);
      raf = requestAnimationFrame(frame);
    }
    const startLoop = () => { if (!reduce && seen && !document.hidden && !raf) { last = 0; raf = requestAnimationFrame(frame); } };
    const stopLoop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } };

    const onPointer = (e) => { if (reduce) return; const r = canvas.getBoundingClientRect(); ptr = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') ptr = null; });
    canvas.addEventListener('click', () => {
      if (job) return;
      if (st === 'sit' || st === 'sleep' || st === 'tired') despertar();
      else { bubbleText = lang === 'en' ? 'HI!' : '¡HOLA!'; wave = 2.0; if (reduce) draw(0); }
    });

    new IntersectionObserver(([en]) => { seen = Boolean(en && en.isIntersecting); if (seen && !reduce && !document.hidden) startLoop(); else stopLoop(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopLoop(); else if (seen && !reduce) startLoop(); });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => resize()).observe(canvas);
    else global.addEventListener('resize', resize);

    resize(); update(0, 0); draw(0);

    return {
      setTheme(t) { theme = t === 'light' ? 'light' : 'dark'; if (reduce || !raf) draw(0); },
      setLang(l) {
        lang = l === 'en' ? 'en' : 'es';
        if (wave > 0 && bubbleText) {
          if (bubbleText === '¡HOLA!' || bubbleText === 'HI!') bubbleText = lang === 'en' ? 'HI!' : '¡HOLA!';
          if (bubbleText === '¡LISTO!' || bubbleText === 'SET!') bubbleText = lang === 'en' ? 'SET!' : '¡LISTO!';
        }
        if (reduce || !raf) draw(0);
      },
      setReducedMotion(isReduce) {
        reduce = Boolean(isReduce);
        if (reduce) {
          stopLoop(); parts = []; wave = 0; sit = 0; drop = 0; h = 0; vh = 0; sq = 0; st = 'idle';
          hx = fx - 6.5 * K; hy = FY - 10 * K; draw(0);
        } else startLoop();
      },
      setSlot, atento, clavarLadrillo, resize
    };
  }

  global.crearClawdObra = crearClawdObra;
})(window);
