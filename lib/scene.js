/* Canvas painter: sky, sun, moon, clouds, landscape and weather for one place. */
(function (root) {
  const Astro = root.WorldWindowAstro;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c, a = 1) => `rgba(${c.map(Math.round).join(",")},${a})`;
  const TAU = Math.PI * 2;
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (str) => [...str].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

  // sun altitude -> sky colours (top, middle, horizon)
  const SKY = [
    [-18, [4, 7, 20], [9, 15, 38], [20, 28, 58]],
    [-10, [9, 15, 44], [28, 36, 84], [70, 62, 108]],
    [-4, [26, 40, 92], [96, 80, 138], [226, 124, 104]],
    [1, [52, 84, 148], [178, 138, 158], [255, 168, 96]],
    [8, [62, 118, 190], [136, 176, 212], [250, 216, 168]],
    [22, [44, 116, 204], [110, 172, 228], [200, 224, 238]],
    [90, [30, 100, 196], [92, 162, 228], [186, 218, 240]]
  ];
  function skyColours(alt) {
    if (alt <= SKY[0][0]) return SKY[0].slice(1);
    const i = SKY.findIndex((k) => alt <= k[0]);
    const a = SKY[i - 1], b = SKY[i], t = (alt - a[0]) / (b[0] - a[0]);
    return [1, 2, 3].map((n) => mix(a[n], b[n], t));
  }

  /* ---------- building blocks for landscapes; s = scene, g = 2d context ---------- */
  function hills(s, o) {
    const { g, W, H } = s, r = rng(s.seed + (o.seed || 0));
    const waves = [1, 2.3, 4.7, 9.1, 19].map((f, i) => [f, r() * TAU, Math.pow(o.rough || 0.35, i)]);
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 2; x += 2) {
      let y = 0;
      for (const [f, p, a] of waves) {
        const v = Math.sin((x / W) * f * (o.freq || 3) + p);
        y += a * (o.sharp ? 1 - 2 * Math.abs(v) : v);
      }
      g.lineTo(x, (o.y - o.amp * y) * H);
    }
    g.lineTo(W, H); g.closePath();
    g.fillStyle = s.col(o.c, o.d || 0); g.fill();
  }
  function ground(s, y, c, d) {
    const { g, W, H } = s, gr = g.createLinearGradient(0, y * H, 0, H);
    gr.addColorStop(0, s.col(c, d || 0.25)); gr.addColorStop(1, s.col(mix(c, [0, 0, 0], 0.35), 0));
    g.fillStyle = gr; g.fillRect(0, y * H, W, H);
  }
  function city(s, o) {
    const { g, W, H, U } = s, r = rng(s.seed + (o.seed || 0));
    const base = o.y * H, lit = s.night * (o.lit === undefined ? 0.5 : o.lit);
    for (let x = (o.x0 || 0) * W - 4; x < (o.x1 || 1) * W;) {
      const w = U * (0.035 + r() * 0.055) * (o.w || 1), h = U * (o.min + Math.pow(r(), 1.8) * (o.max - o.min));
      g.fillStyle = s.col(mix(o.c, [0, 0, 0], r() * 0.18), o.d || 0);
      g.fillRect(x, base - h, w + 0.5, h + 1);
      if (o.roof) { g.beginPath(); g.moveTo(x, base - h); g.lineTo(x + w / 2, base - h - w * 0.45); g.lineTo(x + w, base - h); g.fill(); }
      else if (r() > 0.8) g.fillRect(x + w * 0.45, base - h - U * 0.03, 1.5, U * 0.03);
      const st = Math.max(4, U * 0.011);
      for (let yy = base - h + st; yy < base - st; yy += st * 1.25)
        for (let xx = x + st * 0.6; xx < x + w - st * 0.7; xx += st) {
          const on = r();
          if (on < lit) { g.fillStyle = `rgba(255,${190 + Math.floor(on * 110)},${110 + Math.floor(on * 160)},${0.85 * s.night})`; g.fillRect(xx, yy, st * 0.42, st * 0.55); }
        }
      x += w + (r() > 0.75 ? U * 0.012 : 0);
    }
  }
  function water(s, y, c) { // mirrors everything painted so far
    const { g, W, H, canvas } = s, top = y * H;
    g.save(); g.beginPath(); g.rect(0, top, W, H - top); g.clip();
    const gr = g.createLinearGradient(0, top, 0, H);
    gr.addColorStop(0, css(mix(s.sky[2], s.raw(c), 0.35))); gr.addColorStop(1, css(mix(s.sky[0], s.raw(c), 0.65)));
    g.fillStyle = gr; g.fillRect(0, top, W, H - top);
    g.globalAlpha = 0.33; g.translate(0, top * 2); g.scale(1, -1);
    g.drawImage(canvas, 0, 0, canvas.width, Math.floor(top * s.dpr), 0, 0, W, top);
    g.restore(); s.water = y;
  }
  // landmark helper: origin at the base, y up, height 1 = h * U
  function at(s, x, y, h, fn) {
    const { g, W, H, U } = s;
    g.save(); g.translate(x * W, y * H); g.scale(h * U, -h * U); fn(g); g.restore();
  }
  const poly = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
  const sym = (g, pts) => poly(g, pts.concat(pts.slice().reverse().map(([x, y]) => [-x, y])));
  function glow(s, x, y, rad, c, a) {
    if (a <= 0.01) return;
    const { g, W, H, U } = s, R = rad * U, gr = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, R);
    gr.addColorStop(0, css(c, a)); gr.addColorStop(1, css(c, 0));
    g.fillStyle = gr; g.fillRect(x * W - R, y * H - R, 2 * R, 2 * R);
  }
  function palm(s, x, y, h, lean) {
    at(s, x, y, h, (g) => {
      g.strokeStyle = g.fillStyle = s.col([58, 50, 38]); g.lineCap = "round"; g.lineWidth = 0.035;
      g.beginPath(); g.moveTo(0, -0.05); g.quadraticCurveTo(lean * 0.2, 0.5, lean, 0.9); g.stroke();
      g.fillStyle = s.col([38, 84, 48]);
      for (let i = 0; i < 9; i++) {
        const a = -0.45 + (i / 8) * (Math.PI + 0.9), L = 0.42, ex = lean + Math.cos(a) * L, ey = 0.9 + Math.sin(a) * L * 0.55 - 0.13;
        const mx = lean + Math.cos(a) * L * 0.55, my = 0.9 + Math.sin(a) * L * 0.8 + 0.07;
        g.beginPath(); g.moveTo(lean, 0.9); g.quadraticCurveTo(mx, my + 0.03, ex, ey); g.quadraticCurveTo(mx, my - 0.07, lean, 0.9); g.fill();
      }
    });
  }
  function acacia(s, x, y, h) {
    at(s, x, y, h, (g) => {
      g.strokeStyle = s.col([48, 36, 26]); g.lineWidth = 0.05; g.lineCap = "round";
      g.beginPath(); g.moveTo(0, -0.02); g.quadraticCurveTo(0.02, 0.35, 0, 0.45);
      for (const e of [-0.42, -0.15, 0.2, 0.46]) { g.moveTo(0, 0.42); g.quadraticCurveTo(e * 0.5, 0.6, e, 0.78); }
      g.stroke(); g.fillStyle = s.col([66, 84, 40]);
      for (const [ex, ey, rx] of [[-0.35, 0.8, 0.34], [0.32, 0.82, 0.36], [0, 0.9, 0.42]]) { g.beginPath(); g.ellipse(ex, ey, rx, 0.085, 0, 0, TAU); g.fill(); }
    });
  }
  function firs(s, y, n, h, c, seed) {
    const r = rng(s.seed + seed);
    for (let i = 0; i < n; i++) at(s, (i + r()) / n, y + r() * 0.02, h * (0.6 + r() * 0.7), (g) => {
      g.fillStyle = s.col(mix(c, [0, 0, 0], r() * 0.3), 0.05);
      sym(g, [[0.03, -0.1], [0.03, 0.08], [0.24, 0.08], [0.1, 0.38], [0.18, 0.38], [0.07, 0.68], [0.12, 0.68], [0, 1]]);
    });
  }
  function cabins(s, y, xs, c) {
    for (const [i, x] of xs.entries()) at(s, x, y + (i % 3) * 0.006, 0.05 + (i % 2) * 0.012, (g) => {
      g.fillStyle = s.col(c[i % c.length]); g.fillRect(-0.6, 0, 1.2, 0.6);
      g.fillStyle = s.col([225, 230, 238]); poly(g, [[-0.72, 0.55], [0, 1.1], [0.72, 0.55]]);
      g.fillStyle = css(mix(s.raw([70, 80, 95]), [255, 200, 110], s.night));
      g.fillRect(-0.38, 0.18, 0.22, 0.24); g.fillRect(0.14, 0.18, 0.22, 0.24);
    });
  }

  /* ---------- the places ---------- */
  const SCENES = {
    paris(s) {
      city(s, { y: 0.8, min: 0.04, max: 0.09, c: [150, 150, 165], d: 0.6, seed: 1, roof: 1 });
      glow(s, 0.56, 0.55, 0.5, [255, 180, 80], 0.35 * s.night);
      at(s, 0.56, 0.82, 0.78, (g) => {
        g.fillStyle = css(mix(s.raw([104, 84, 70]), [236, 166, 74], s.night * 0.85));
        g.beginPath(); g.moveTo(-0.2, 0); g.quadraticCurveTo(-0.07, 0.25, -0.022, 0.62); g.lineTo(-0.01, 0.92); g.lineTo(0, 1); g.lineTo(0.01, 0.92);
        g.lineTo(0.022, 0.62); g.quadraticCurveTo(0.07, 0.25, 0.2, 0); g.lineTo(0.125, 0);
        g.quadraticCurveTo(0.11, 0.13, 0, 0.135); g.quadraticCurveTo(-0.11, 0.13, -0.125, 0); g.closePath();
        g.moveTo(-0.06, 0.2); g.lineTo(0.06, 0.2); g.lineTo(0.035, 0.335); g.lineTo(-0.035, 0.335); g.closePath();
        g.moveTo(-0.022, 0.38); g.lineTo(0.022, 0.38); g.lineTo(0.006, 0.6); g.lineTo(-0.006, 0.6); g.closePath();
        g.fill("evenodd");
        g.fillRect(-0.125, 0.165, 0.25, 0.022); g.fillRect(-0.065, 0.345, 0.13, 0.016); g.fillRect(-0.03, 0.9, 0.06, 0.012);
        g.strokeStyle = g.fillStyle; g.lineWidth = 0.006; g.beginPath();
        for (let y = 0.2; y < 0.6; y += 0.045) { const w = 0.062 * Math.pow(1 - (y - 0.2) / 0.55, 1.1) + 0.008; g.moveTo(-w, y); g.lineTo(w * 0.8, y + 0.045); g.moveTo(w, y); g.lineTo(-w * 0.8, y + 0.045); }
        g.stroke();
      });
      city(s, { y: 0.86, min: 0.05, max: 0.1, c: [176, 164, 148], d: 0.2, seed: 2, roof: 1 });
      water(s, 0.86, [50, 78, 96]);
    },
    fuji(s) {
      hills(s, { y: 0.7, amp: 0.02, c: [96, 120, 150], d: 0.65, seed: 1 });
      const { g, W, H } = s, slope = () => { g.beginPath(); g.moveTo(-0.1 * W, 0.78 * H); g.bezierCurveTo(0.22 * W, 0.7 * H, 0.36 * W, 0.5 * H, 0.47 * W, 0.335 * H); g.lineTo(0.5 * W, 0.342 * H); g.lineTo(0.53 * W, 0.332 * H); g.lineTo(0.56 * W, 0.34 * H); g.bezierCurveTo(0.67 * W, 0.5 * H, 0.82 * W, 0.7 * H, 1.15 * W, 0.78 * H); g.closePath(); };
      slope(); g.fillStyle = s.col([72, 92, 130], 0.3); g.fill();
      g.save(); slope(); g.clip(); g.fillStyle = s.col([244, 247, 255], 0.1); g.beginPath(); g.moveTo(0, 0.3 * H); g.lineTo(W, 0.3 * H);
      const r = rng(5); for (let i = 16; i >= 0; i--) g.lineTo((0.28 + i * 0.03) * W, (i % 2 ? 0.46 + r() * 0.07 : 0.415 + r() * 0.02) * H);
      g.fill(); g.restore();
      hills(s, { y: 0.765, amp: 0.018, c: [46, 84, 70], d: 0.3, seed: 3 });
      firs(s, 0.805, 34, 0.07, [34, 66, 50], 4);
      at(s, 0.2, 0.82, 0.33, (g) => { // pagoda
        for (let i = 0; i < 5; i++) {
          const w = 0.2 - i * 0.022, y = i * 0.155;
          g.fillStyle = css(mix(s.raw([176, 52, 40]), [255, 170, 80], s.night * 0.6)); g.fillRect(-w * 0.62, y, w * 1.24, 0.11);
          g.fillStyle = s.col([44, 44, 54]);
          g.beginPath(); g.moveTo(-w * 1.25, y + 0.1); g.quadraticCurveTo(-w * 0.7, y + 0.115, -w * 0.5, y + 0.16); g.lineTo(w * 0.5, y + 0.16); g.quadraticCurveTo(w * 0.7, y + 0.115, w * 1.25, y + 0.1); g.quadraticCurveTo(0, y + 0.085, -w * 1.25, y + 0.1); g.fill();
        }
        g.fillRect(-0.007, 0.77, 0.014, 0.23);
      });
      water(s, 0.82, [40, 80, 110]);
    },
    serengeti(s) {
      hills(s, { y: 0.73, amp: 0.02, c: [126, 116, 128], d: 0.65, seed: 1 });
      ground(s, 0.765, [190, 152, 78], 0.35);
      acacia(s, 0.84, 0.785, 0.09); acacia(s, 0.47, 0.78, 0.065); acacia(s, 0.6, 0.785, 0.05);
      const r = rng(9);
      for (let i = 0; i < 9; i++) at(s, 0.38 + i * 0.045 + r() * 0.02, 0.81 + r() * 0.025, 0.03, (g) => { // herd
        g.fillStyle = s.col([58, 46, 40], 0.1); g.beginPath(); g.ellipse(0, 0.62, 0.5, 0.24, 0.08, 0, TAU); g.fill();
        g.fillRect(-0.38, 0, 0.09, 0.6); g.fillRect(-0.2, 0, 0.08, 0.5); g.fillRect(0.14, 0, 0.08, 0.5); g.fillRect(0.3, 0, 0.09, 0.6);
        g.beginPath(); g.ellipse(-0.58, 0.68, 0.19, 0.1, 0.7, 0, TAU); g.fill();
      });
      hills(s, { y: 0.9, amp: 0.012, c: [150, 116, 56], d: 0.08, seed: 6 });
      acacia(s, 0.2, 0.9, 0.42);
    },
    newyork(s) {
      city(s, { y: 0.84, min: 0.12, max: 0.34, c: [120, 138, 164], d: 0.65, seed: 1, lit: 0.35 });
      city(s, { y: 0.84, min: 0.1, max: 0.32, c: [104, 110, 128], d: 0.35, seed: 2 });
      at(s, 0.5, 0.84, 0.7, (g) => {
        g.fillStyle = s.col([136, 130, 130], 0.15);
        sym(g, [[0.1, 0], [0.1, 0.22], [0.078, 0.22], [0.078, 0.62], [0.058, 0.62], [0.058, 0.72], [0.036, 0.72], [0.036, 0.77], [0.018, 0.79], [0.014, 0.86], [0.004, 0.88], [0.003, 1]]);
        const r = rng(3);
        for (let y = 0.03; y < 0.7; y += 0.018) for (let x = -0.068; x < 0.06; x += 0.016) if (r() < 0.5 * s.night) { g.fillStyle = `rgba(255,214,150,${0.85 * s.night})`; g.fillRect(x, y, 0.007, 0.01); }
        g.fillStyle = `rgba(190,215,255,${0.8 * s.night})`; sym(g, [[0.036, 0.72], [0.036, 0.77], [0.018, 0.79], [0.014, 0.86]]);
      });
      city(s, { y: 0.87, min: 0.05, max: 0.19, c: [84, 78, 82], d: 0.08, seed: 7 });
      water(s, 0.87, [44, 66, 88]);
    },
    tromso(s) {
      s.aurora = true;
      hills(s, { y: 0.6, amp: 0.06, c: [214, 226, 244], d: 0.5, seed: 11, sharp: 1, freq: 2.4, rough: 0.42 });
      hills(s, { y: 0.7, amp: 0.035, c: [178, 196, 222], d: 0.3, seed: 15, sharp: 1, freq: 3, rough: 0.4 });
      hills(s, { y: 0.78, amp: 0.012, c: [232, 238, 248], d: 0.12, seed: 9 });
      firs(s, 0.795, 26, 0.06, [40, 62, 60], 3);
      cabins(s, 0.815, [0.1, 0.2, 0.33, 0.52, 0.63, 0.78, 0.9], [[172, 48, 40], [196, 150, 60], [70, 96, 120]]);
      water(s, 0.825, [28, 56, 82]);
    },
    giza(s) {
      city(s, { y: 0.76, min: 0.015, max: 0.05, c: [190, 164, 130], d: 0.65, seed: 1, lit: 0.3 });
      ground(s, 0.755, [214, 176, 118], 0.35);
      const pyr = (x, y, h, d) => at(s, x, y, h, (g) => {
        g.fillStyle = s.col([222, 184, 124], d); poly(g, [[-0.78, 0], [0, 1], [0.24, 0]]);
        g.fillStyle = s.col([146, 112, 76], d); poly(g, [[0.24, 0], [0, 1], [0.78, 0]]);
        g.strokeStyle = s.col([120, 92, 62], d, 0.28); g.lineWidth = 0.004; g.beginPath();
        for (let t = 0.05; t < 0.97; t += 0.05) { const k = 1 - t; g.moveTo(-0.78 * k, t); g.lineTo(0.24 * k, t); g.lineTo(0.78 * k, t); } g.stroke();
      });
      pyr(0.86, 0.775, 0.2, 0.35); pyr(0.58, 0.79, 0.37, 0.2); pyr(0.2, 0.815, 0.42, 0.1);
      hills(s, { y: 0.865, amp: 0.016, c: [204, 160, 100], d: 0.08, seed: 4, rough: 0.2 });
      for (let i = 0; i < 4; i++) camel(s, 0.52 + i * 0.1, 0.872 + (i % 2) * 0.004, 0.06);
    },
    maldives(s) {
      water(s, 0.68, [24, 168, 186]);
      hills(s, { y: 0.685, amp: 0.006, c: [40, 104, 70], d: 0.45, seed: 2, freq: 1.4 });
      s.g.clearRect(0, 0.683 * s.H, s.W, s.H); water(s, 0.683, [24, 168, 186]);
      const { g, W, H } = s; // bungalows
      for (let i = 0; i < 4; i++) at(s, 0.53 + i * 0.13, 0.735 - i * 0.008, 0.085 - i * 0.012, (c) => {
        c.fillStyle = s.col([92, 68, 48], 0.1); for (const x of [-0.45, -0.1, 0.25, 0.42]) c.fillRect(x, -0.25, 0.05, 0.4);
        c.fillRect(-0.95, 0.06, 1.55, 0.06); c.fillStyle = css(mix(s.raw([150, 112, 76]), [255, 196, 110], s.night * 0.8)); c.fillRect(-0.45, 0.1, 0.9, 0.36);
        c.fillStyle = s.col([120, 92, 58], 0.1); poly(c, [[-0.65, 0.42], [-0.12, 1], [0.12, 1], [0.65, 0.42]]);
      });
      g.beginPath(); g.moveTo(0, 0.86 * H); g.bezierCurveTo(0.3 * W, 0.84 * H, 0.6 * W, 0.93 * H, 0.95 * W, H); g.lineTo(0, H); g.fillStyle = s.col([246, 226, 184]); g.fill();
      palm(s, 0.12, 0.9, 0.52, 0.3); palm(s, 0.04, 0.9, 0.4, 0.24);
    },
    london(s) {
      city(s, { y: 0.82, min: 0.04, max: 0.16, c: [132, 142, 158], d: 0.65, seed: 1 });
      const { g, W, H, U } = s, cx = 0.24 * W, cy = 0.66 * H, R = 0.17 * U; // wheel
      g.strokeStyle = css(mix(s.raw([214, 220, 230]), [150, 130, 255], s.night * 0.8)); g.lineWidth = U * 0.006;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); g.lineWidth = U * 0.0014; g.beginPath();
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } g.stroke();
      g.fillStyle = g.strokeStyle; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.beginPath(); g.arc(cx + Math.cos(a) * R * 1.05, cy + Math.sin(a) * R * 1.05, U * 0.007, 0, TAU); g.fill(); }
      g.lineWidth = U * 0.007; g.beginPath(); g.moveTo(cx - R * 0.5, 0.84 * H); g.lineTo(cx, cy); g.lineTo(cx + R * 0.5, 0.84 * H); g.stroke();
      const stone = css(mix(s.raw([190, 160, 108]), [224, 160, 76], s.night * 0.65));
      glow(s, 0.76, 0.7, 0.4, [255, 180, 90], 0.25 * s.night);
      at(s, 0.66, 0.85, 0.17, (c) => { c.fillStyle = stone; c.fillRect(-1.1, 0, 4, 0.62); for (let x = -1.1; x < 2.8; x += 0.2) { poly(c, [[x, 0.6], [x + 0.03, 0.85], [x + 0.06, 0.6]]); } c.fillStyle = s.col([66, 54, 44]); for (let x = -1.02; x < 2.8; x += 0.12) c.fillRect(x, 0.12, 0.045, 0.34); });
      at(s, 0.72, 0.85, 0.62, (c) => {
        c.fillStyle = stone; c.fillRect(-0.055, 0, 0.11, 0.62); c.fillRect(-0.068, 0.6, 0.136, 0.15);
        c.fillStyle = s.col([70, 66, 70]); sym(c, [[0.068, 0.75], [0.04, 0.83], [0.04, 0.87], [0.006, 0.97], [0.002, 1.02]]);
        c.fillStyle = css(mix(s.raw([240, 236, 220]), [255, 244, 200], s.night)); c.beginPath(); c.arc(0, 0.675, 0.052, 0, TAU); c.fill();
        c.strokeStyle = "#222"; c.lineWidth = 0.007; c.beginPath(); // the clock shows the real local time
        const t = s.clock, m = (t.m / 60) * TAU, h = ((t.h % 12) / 12 + t.m / 720) * TAU;
        c.moveTo(0, 0.675); c.lineTo(Math.sin(m) * 0.042, 0.675 + Math.cos(m) * 0.042); c.moveTo(0, 0.675); c.lineTo(Math.sin(h) * 0.026, 0.675 + Math.cos(h) * 0.026); c.stroke();
        c.strokeStyle = s.col([120, 98, 66], 0, 0.6); c.lineWidth = 0.004; c.beginPath(); for (const x of [-0.03, 0, 0.03]) { c.moveTo(x, 0.03); c.lineTo(x, 0.58); } c.stroke();
      });
      water(s, 0.85, [72, 84, 84]);
    },
    uluru(s) {
      ground(s, 0.72, [190, 98, 54], 0.4);
      const { g, W, H } = s; g.beginPath(); g.moveTo(0.08 * W, 0.735 * H);
      g.bezierCurveTo(0.12 * W, 0.6 * H, 0.17 * W, 0.56 * H, 0.27 * W, 0.55 * H); g.bezierCurveTo(0.45 * W, 0.525 * H, 0.68 * W, 0.535 * H, 0.8 * W, 0.575 * H); g.bezierCurveTo(0.9 * W, 0.61 * H, 0.91 * W, 0.68 * H, 0.95 * W, 0.735 * H); g.closePath();
      g.fillStyle = s.col(mix([188, 84, 46], [236, 78, 30], s.golden), 0.12); g.fill(); g.save(); g.clip();
      const r = rng(4); g.strokeStyle = s.col([104, 42, 28], 0, 0.3);
      for (let i = 0; i < 40; i++) { const x = (0.1 + r() * 0.84) * W; g.lineWidth = 1 + r() * W * 0.008; g.beginPath(); g.moveTo(x, (0.54 + r() * 0.05) * H); g.quadraticCurveTo(x + (r() - 0.5) * 20, 0.65 * H, x + (r() - 0.5) * 30, 0.74 * H); g.stroke(); } g.restore();
      for (let i = 0; i < 90; i++) { const t = Math.pow(r(), 1.5), y = 0.735 + t * 0.26, z = 0.006 + t * 0.05; at(s, r(), y, z, (c) => { c.fillStyle = s.col(mix([96, 112, 58], [196, 172, 96], r()), 0.2 * (1 - t)); c.beginPath(); c.ellipse(0, 0.25, 0.8, 0.5, 0, 0, TAU); c.fill(); }); }
    },
    sanfrancisco(s) {
      hills(s, { y: 0.72, amp: 0.035, c: [110, 128, 128], d: 0.55, seed: 2 });
      water(s, 0.78, [40, 88, 110]);
      const { g, W, H, U } = s, red = s.col([206, 72, 44], 0.08), deck = 0.71 * H, top = 0.36 * H, a = 0.27 * W, b = 0.83 * W;
      g.strokeStyle = g.fillStyle = red;
      const cable = (x) => (x < a ? top + (deck - top) * 1.02 * Math.pow((a - x) / (0.36 * W), 1.1) : x > b ? top + (deck - top) * Math.pow((x - b) / (0.36 * W), 1.1) : top + (deck - top) * 0.95 * (1 - Math.pow((x - (a + b) / 2) / ((b - a) / 2), 2)));
      g.lineWidth = U * 0.008; g.beginPath(); for (let x = 0; x <= W; x += 3) g.lineTo(x, cable(x)); g.stroke();
      g.lineWidth = U * 0.0018; g.beginPath(); for (let x = 4; x < W; x += U * 0.022) { g.moveTo(x, cable(x)); g.lineTo(x, deck); } g.stroke();
      g.fillRect(0, deck, W, U * 0.02); g.lineWidth = U * 0.003; g.beginPath(); for (let x = 0; x < W; x += U * 0.04) { g.moveTo(x, deck + U * 0.02); g.lineTo(x + U * 0.02, deck + U * 0.045); g.lineTo(x + U * 0.04, deck + U * 0.02); } g.stroke(); g.fillRect(0, deck + U * 0.043, W, U * 0.005);
      for (const x of [a, b]) {
        for (const o of [-1, 1]) g.fillRect(x + o * U * 0.027 - U * 0.009, top - U * 0.012, U * 0.018, 0.83 * H - top);
        for (const k of [0, 0.25, 0.5, 0.75]) g.fillRect(x - U * 0.03, top + k * (deck - top), U * 0.06, U * 0.022);
        g.fillStyle = s.col([150, 146, 140]); g.fillRect(x - U * 0.055, 0.82 * H, U * 0.11, U * 0.03); g.fillStyle = red;
        glow(s, x / W, top / H, 0.06, [255, 60, 40], 0.9 * s.night);
      }
      for (let x = U * 0.03; x < W; x += U * 0.09) glow(s, x / W, deck / H, 0.025, [255, 200, 110], 0.9 * s.night);
    },
    zermatt(s) {
      hills(s, { y: 0.63, amp: 0.05, c: [206, 218, 236], d: 0.55, seed: 8, sharp: 1, freq: 2.6, rough: 0.42 });
      at(s, 0.56, 0.8, 0.76, (g) => {
        g.fillStyle = s.col([232, 238, 248], 0.15); poly(g, [[-0.72, 0], [-0.4, 0.28], [-0.25, 0.42], [-0.15, 0.68], [-0.07, 0.86], [0.03, 0.93], [0.07, 0.9], [0.12, 0.74], [0.24, 0.46], [0.38, 0.3], [0.7, 0]]);
        g.fillStyle = s.col([112, 126, 154], 0.15); poly(g, [[0.03, 0.93], [0.07, 0.9], [0.12, 0.74], [0.24, 0.46], [0.38, 0.3], [0.7, 0], [0.12, 0], [0.02, 0.3], [0.05, 0.52], [-0.01, 0.7]]);
        g.fillStyle = s.col([96, 104, 124], 0.2); for (const p of [[[-0.15, 0.66], [-0.08, 0.72], [-0.1, 0.5]], [[-0.3, 0.37], [-0.16, 0.46], [-0.2, 0.24]], [[-0.05, 0.6], [-0.01, 0.62], [-0.04, 0.38]], [[-0.12, 0.3], [-0.04, 0.36], [-0.08, 0.14]]]) poly(g, p);
      });
      hills(s, { y: 0.79, amp: 0.025, c: [58, 86, 76], d: 0.25, seed: 3 });
      firs(s, 0.84, 30, 0.1, [34, 62, 50], 6);
      hills(s, { y: 0.875, amp: 0.008, c: [236, 241, 250], d: 0.05, seed: 5 });
      cabins(s, 0.9, [0.08, 0.2, 0.3, 0.45, 0.58, 0.72, 0.88], [[104, 68, 44], [130, 88, 56]]);
    },
    agra(s) {
      hills(s, { y: 0.765, amp: 0.012, c: [70, 104, 70], d: 0.5, seed: 1 });
      glow(s, 0.5, 0.62, 0.55, [255, 226, 190], 0.18 * s.night);
      const m = css(mix(s.raw(mix([244, 238, 232], [255, 206, 170], s.golden * 0.7)), [206, 200, 206], s.night * 0.45)), sh = s.col([150, 140, 150], 0.1);
      at(s, 0.5, 0.81, 0.5, (g) => {
        const dome = (x, y, w, h) => { g.beginPath(); g.moveTo(x - w * 0.82, y); g.bezierCurveTo(x - w * 1.35, y + h * 0.5, x - w * 0.5, y + h * 0.72, x, y + h); g.bezierCurveTo(x + w * 0.5, y + h * 0.72, x + w * 1.35, y + h * 0.5, x + w * 0.82, y); g.fill(); g.fillRect(x - 0.004, y + h * 0.95, 0.008, h * 0.3); };
        g.fillStyle = m; g.fillRect(-0.86, 0, 1.72, 0.08);
        for (const [x, h] of [[-0.8, 0.72], [0.8, 0.72], [-0.58, 0.62], [0.58, 0.62]]) { sym2(g, x, h); dome(x, 0.08 + h, 0.032, 0.07); }
        g.fillRect(-0.4, 0.08, 0.8, 0.36); g.fillRect(-0.14, 0.08, 0.28, 0.43); g.fillRect(-0.15, 0.44, 0.3, 0.12);
        dome(0, 0.56, 0.17, 0.35); for (const x of [-0.27, 0.27]) { g.fillRect(x - 0.06, 0.44, 0.12, 0.05); dome(x, 0.49, 0.065, 0.14); }
        g.fillStyle = sh; const arch = (x, y, w, h) => { g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w, y + h * 0.65); g.quadraticCurveTo(x - w, y + h * 0.88, x, y + h); g.quadraticCurveTo(x + w, y + h * 0.88, x + w, y + h * 0.65); g.lineTo(x + w, y); g.fill(); };
        arch(0, 0.08, 0.085, 0.34); for (const x of [-0.33, -0.21, 0.21, 0.33]) { arch(x, 0.1, 0.035, 0.13); arch(x, 0.27, 0.035, 0.13); }
      });
      ground(s, 0.81, [84, 128, 70], 0.2);
      const { g, W, H } = s; g.save(); g.beginPath(); g.moveTo(0.44 * W, 0.825 * H); g.lineTo(0.56 * W, 0.825 * H); g.lineTo(0.72 * W, H); g.lineTo(0.28 * W, H); g.closePath(); g.clip(); water(s, 0.825, [60, 120, 150]); g.restore(); s.water = 0;
      for (const d of [-1, 1]) for (let i = 0; i < 6; i++) at(s, 0.5 + d * (0.1 + i * i * 0.008 + i * 0.022), 0.835 + i * 0.022 + i * i * 0.002, 0.05 + i * 0.018, (c) => { c.fillStyle = s.col([36, 78, 48], 0.1); c.beginPath(); c.ellipse(0, 0.5, 0.17, 0.55, 0, 0, TAU); c.fill(); });
    },
    rio(s) {
      hills(s, { y: 0.69, amp: 0.045, c: [104, 132, 142], d: 0.6, seed: 4 });
      const { g, W, H } = s, hump = (x, y, w, h, c, d) => { g.beginPath(); g.moveTo((x - w) * W, y * H); g.bezierCurveTo((x - w * 0.5) * W, (y - h * 0.5) * H, (x - w * 0.4) * W, (y - h) * H, x * W, (y - h) * H); g.bezierCurveTo((x + w * 0.45) * W, (y - h) * H, (x + w * 0.5) * W, (y - h * 0.35) * H, (x + w) * W, y * H); g.fillStyle = s.col(c, d); g.fill(); };
      hump(0.78, 0.8, 0.19, 0.25, [84, 104, 96], 0.3); hump(0.56, 0.8, 0.16, 0.1, [66, 104, 74], 0.25);
      hump(0.24, 0.84, 0.42, 0.37, [52, 92, 62], 0.12);
      glow(s, 0.24, 0.42, 0.22, [255, 240, 210], 0.5 * s.night);
      at(s, 0.24, 0.475, 0.15, (c) => { c.fillStyle = css(mix(s.raw([226, 224, 216]), [255, 244, 224], s.night * 0.8)); c.fillRect(-0.1, 0, 0.2, 0.18); sym(c, [[0.085, 0.16], [0.07, 0.5], [0.1, 0.7], [0.46, 0.73], [0.46, 0.79], [0.06, 0.84], [0.03, 0.86]]); c.beginPath(); c.ellipse(0, 0.92, 0.045, 0.07, 0, 0, TAU); c.fill(); });
      city(s, { y: 0.835, x0: 0.42, min: 0.02, max: 0.075, c: [216, 206, 194], d: 0.2, seed: 5, w: 0.6 });
      water(s, 0.835, [26, 108, 138]);
    },
    sahara(s) {
      const { g, W, H } = s, dune = (px, py, lx, rx, by, d) => {
        g.beginPath(); g.moveTo(lx * W, by * H); g.bezierCurveTo((lx + (px - lx) * 0.5) * W, by * H, (px - 0.12) * W, (py + 0.03) * H, px * W, py * H); g.bezierCurveTo((px + 0.1) * W, (py + 0.08) * H, (px + 0.02) * W, (by - 0.1) * H, (px + 0.16) * W, by * H); g.lineTo(lx * W, H); g.fillStyle = s.col([232, 152, 84], d); g.fill();
        g.beginPath(); g.moveTo(px * W, py * H); g.bezierCurveTo((px + 0.1) * W, (py + 0.08) * H, (px + 0.02) * W, (by - 0.1) * H, (px + 0.16) * W, by * H); g.lineTo(rx * W, by * H); g.bezierCurveTo((px + (rx - px) * 0.5) * W, (by - 0.02) * H, (px + 0.16) * W, (py + 0.07) * H, px * W, py * H); g.fillStyle = s.col([146, 78, 48], d); g.fill();
      };
      hills(s, { y: 0.69, amp: 0.02, c: [206, 140, 90], d: 0.5, seed: 2, rough: 0.2 });
      dune(0.72, 0.5, 0.05, 1.3, 0.82, 0.25); ground(s, 0.815, [220, 142, 78], 0.15);
      dune(0.26, 0.62, -0.5, 0.9, 0.92, 0.1); ground(s, 0.915, [214, 134, 72], 0.05);
      for (let i = 0; i < 5; i++) camel(s, 0.44 + i * 0.1, 0.917, 0.07);
    },
    sydney(s) {
      const { g, W, H, U } = s;
      city(s, { y: 0.8, x0: 0.45, min: 0.06, max: 0.28, c: [124, 144, 168], d: 0.55, seed: 3 });
      g.strokeStyle = s.col([92, 100, 112], 0.3); const ax = -0.12 * W, bx = 0.52 * W, n = 22; // harbour bridge
      const y1 = (t) => (0.78 - 0.23 * 4 * t * (1 - t)) * H, y2 = (t) => (0.735 - 0.235 * 4 * t * (1 - t)) * H, X = (t) => ax + t * (bx - ax);
      g.lineWidth = U * 0.006; for (const f of [y1, y2]) { g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(X(i / 40), f(i / 40)); g.stroke(); }
      g.lineWidth = U * 0.0025; g.beginPath(); for (let i = 1; i < n; i++) { const t = i / n; g.moveTo(X(t), y2(t)); g.lineTo(X(t), Math.max(y1(t), 0.72 * H)); g.moveTo(X(t), y1(t)); g.lineTo(X(t + 1 / n), y2(t + 1 / n)); } g.stroke();
      g.fillStyle = g.strokeStyle; g.fillRect(0, 0.72 * H, 0.62 * W, U * 0.012);
      g.fillStyle = s.col([190, 172, 146], 0.25); g.fillRect(0.5 * W, 0.66 * H, U * 0.045, 0.16 * H);
      at(s, 0.6, 0.845, 0.25, (c) => {
        c.fillStyle = s.col([160, 128, 108], 0.05); c.fillRect(-0.85, 0, 2.1, 0.16);
        const shell = (x, w, h, k) => { c.fillStyle = css(mix(s.raw(mix([250, 248, 242], [255, 196, 150], s.golden * 0.6)), [214, 208, 232], s.night * 0.6)); c.beginPath(); c.moveTo(x, 0.15); c.quadraticCurveTo(x + k * w * 0.1, h * 0.8, x + k * w, h); c.quadraticCurveTo(x + k * w * 0.95, h * 0.4, x + k * w * 0.62, 0.15); c.fill(); c.fillStyle = css(mix(s.raw([118, 110, 120]), [255, 190, 110], s.night * 0.7)); c.beginPath(); c.moveTo(x + k * w, h); c.quadraticCurveTo(x + k * w * 0.95, h * 0.4, x + k * w * 0.62, 0.15); c.lineTo(x + k * w * 0.84, 0.15); c.quadraticCurveTo(x + k * w * 1.05, h * 0.5, x + k * w, h); c.fill(); };
        shell(1.05, 0.34, 0.5, -1); shell(0.62, 0.42, 0.72, 1); shell(0.28, 0.5, 0.95, 1); shell(-0.12, 0.5, 0.78, 1); shell(-0.42, 0.42, 0.56, 1); shell(-0.36, 0.34, 0.42, -1);
      });
      water(s, 0.845, [26, 84, 124]);
    },
    singapore(s) {
      city(s, { y: 0.83, min: 0.08, max: 0.38, c: [126, 148, 172], d: 0.55, seed: 2, x1: 0.42 });
      city(s, { y: 0.83, min: 0.03, max: 0.1, c: [120, 138, 150], d: 0.5, seed: 4, x0: 0.4 });
      at(s, 0.66, 0.83, 0.46, (g) => {
        for (const x of [-0.42, 0, 0.42]) {
          g.fillStyle = s.col([150, 166, 184], 0.12); poly(g, [[x - 0.14, 0], [x - 0.085, 0.84], [x + 0.085, 0.84], [x + 0.12, 0]]);
          g.fillStyle = s.col([84, 98, 120], 0.12); poly(g, [[x - 0.02, 0], [x + 0.03, 0.55], [x + 0.06, 0]]);
          const r = rng(7 + x * 50); for (let y = 0.05; y < 0.82; y += 0.03) for (let i = -0.08; i < 0.08; i += 0.026) if (r() < 0.55 * s.night) { g.fillStyle = `rgba(255,216,150,${0.85 * s.night})`; g.fillRect(x + i, y, 0.013, 0.013); }
        }
        g.fillStyle = css(mix(s.raw([222, 226, 230]), [190, 170, 255], s.night * 0.6)); g.beginPath(); g.moveTo(-0.68, 0.9); g.quadraticCurveTo(0, 0.96, 0.66, 0.9); g.quadraticCurveTo(0.52, 0.83, 0.2, 0.835); g.lineTo(-0.5, 0.835); g.closePath(); g.fill();
        g.fillStyle = s.col([50, 96, 60]); for (let x = -0.5; x < 0.5; x += 0.075) { g.beginPath(); g.arc(x, 0.935, 0.022, 0, TAU); g.fill(); }
      });
      at(s, 0.27, 0.84, 0.13, (g) => { // lotus-shaped museum
        g.fillStyle = css(mix(s.raw([240, 240, 242]), [230, 190, 255], s.night * 0.5)); for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(i * 0.34 - 0.1, 0.1, i * 0.3, 0.95 - Math.abs(i) * 0.13); g.quadraticCurveTo(i * 0.14 + 0.16, 0.3, 0, 0); g.fill(); }
      });
      water(s, 0.84, [34, 84, 104]);
    }
  };
  function sym2(g, x, h) { poly(g, [[x - 0.03, 0.08], [x - 0.02, 0.08 + h], [x + 0.02, 0.08 + h], [x + 0.03, 0.08]]); g.fillRect(x - 0.034, 0.08 + h * 0.62, 0.068, 0.014); g.fillRect(x - 0.03, 0.07 + h, 0.06, 0.014); }
  function camel(s, x, y, h) {
    at(s, x, y, h, (g) => {
      g.fillStyle = g.strokeStyle = s.col([70, 44, 30], 0.05); g.lineWidth = 0.06; g.lineCap = "round";
      g.beginPath(); g.ellipse(0, 0.58, 0.36, 0.14, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, 0.72, 0.15, 0.15, 0, 0, TAU); g.fill();
      g.beginPath(); for (const l of [-0.27, -0.18, 0.18, 0.27]) { g.moveTo(l, 0.5); g.lineTo(l + 0.02, 0); } g.moveTo(-0.3, 0.6); g.quadraticCurveTo(-0.5, 0.5, -0.5, 0.88); g.lineTo(-0.63, 0.86); g.stroke();
    });
  }
  // any custom place without its own painter
  const GENERIC = {
    city(s) { city(s, { y: 0.84, min: 0.08, max: 0.26, c: [122, 138, 162], d: 0.6, seed: 1 }); city(s, { y: 0.88, min: 0.05, max: 0.2, c: [90, 94, 110], d: 0.15, seed: 2 }); ground(s, 0.88, [80, 90, 84]); },
    mountains(s) { hills(s, { y: 0.58, amp: 0.07, c: [200, 212, 232], d: 0.5, seed: 1, sharp: 1, freq: 2.4, rough: 0.42 }); hills(s, { y: 0.72, amp: 0.035, c: [80, 110, 104], d: 0.3, seed: 2 }); hills(s, { y: 0.83, amp: 0.02, c: [60, 96, 66], d: 0.12, seed: 3 }); firs(s, 0.9, 24, 0.13, [34, 62, 46], 4); ground(s, 0.9, [70, 106, 64], 0.1); },
    coast(s) { hills(s, { y: 0.7, amp: 0.03, c: [90, 120, 120], d: 0.5, seed: 1 }); water(s, 0.74, [30, 110, 140]); hills(s, { y: 0.93, amp: 0.012, c: [226, 204, 160], d: 0.05, seed: 2, freq: 1.5 }); },
    countryside(s) { hills(s, { y: 0.7, amp: 0.025, c: [110, 140, 130], d: 0.55, seed: 1 }); hills(s, { y: 0.78, amp: 0.025, c: [110, 150, 80], d: 0.3, seed: 2 }); firs(s, 0.82, 18, 0.06, [44, 80, 50], 3); hills(s, { y: 0.87, amp: 0.02, c: [140, 160, 76], d: 0.1, seed: 4 }); }
  };
  Object.assign(SCENES, GENERIC);

  class WorldWindowScene {
    constructor(canvas, { width, height, fps = 20, now = () => Date.now() }) {
      Object.assign(this, { canvas, W: width, H: height, fps, now });
      this.dpr = Math.min(2, root.devicePixelRatio || 1);
      const make = (c) => { c.width = Math.round(width * this.dpr); c.height = Math.round(height * this.dpr); const g = c.getContext("2d"); g.scale(this.dpr, this.dpr); return g; };
      this.g = make(canvas);
      this.skyC = document.createElement("canvas"); this.skyG = make(this.skyC);
      this.landC = document.createElement("canvas"); this.landG = make(this.landC);
      const r = rng(42);
      this.stars = Array.from({ length: 170 }, () => [r() * width, Math.pow(r(), 1.2) * height * 0.72, 0.4 + r() * 1.1, r() * TAU]);
      this.parts = Array.from({ length: 260 }, () => [r(), r(), 0.5 + r() * 0.5, r() * TAU]);
      this.clouds = Array.from({ length: 16 }, (_, i) => ({ x: ((i * 0.618 + 0.35) % 1) * 1.7, y: 0.03 + r() * 0.42, k: 0.55 + r() * 0.8, sp: i % 4 }));
      this.weather = null; this.key = "";
    }
    setPlace(p) { this.place = p; this.key = ""; }
    setWeather(w) { this.weather = w; this.key = ""; }
    start() { if (!this.timer) { this.draw(); this.timer = setInterval(() => this.draw(), 1000 / this.fps); } }
    stop() { clearInterval(this.timer); this.timer = null; }

    /* Slow-moving parts are painted once a minute and reused, which keeps a Raspberry Pi cool. */
    prepare(ms) {
      const key = `${Math.floor(ms / 60000)}`;
      if (key === this.key) return;
      this.key = key;
      const { W, H, place: p } = this, g = this.skyG, w = this.weather || { code: 0, cloud: 15, wind: 8 };
      const code = w.code;
      const sun = Astro.sun(ms, p.lat, p.lon), moon = Astro.moon(ms, p.lat, p.lon), alt = sun.alt;
      const wet = code >= 51, over = Math.max(wet ? 0.75 : 0, smooth(40, 100, w.cloud));
      const light = smooth(-9, 10, alt), night = 1 - smooth(-6, 3, alt);
      const golden = clamp(1 - Math.abs(alt - 2) / 9) * (1 - over * 0.8);
      const grey = mix([16, 19, 28], [150, 160, 172], light);
      const sky = skyColours(alt).map((c, i) => mix(c, mix(grey, [0, 0, 0], i === 0 ? 0.2 : 0), over * 0.82));
      Object.assign(this, { sun, over, light, night, sky, code, wind: w.wind, cloud: wet ? Math.max(75, w.cloud) : w.cloud });

      const gr = g.createLinearGradient(0, 0, 0, H * 0.8);
      sky.forEach((c, i) => gr.addColorStop([0, 0.5, 1][i], css(c)));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);

      const view = p.lat >= sun.dec ? 180 : 0; // look towards the side where the sun culminates
      const pos = (o) => { const d = ((o.az - view + 540) % 360) - 180; return [W * (0.5 + d / 230), H * (0.76 - (o.alt / 80) * 0.72)]; };
      const disc = (o, R, c, halo, a) => {
        const [x, y] = pos(o), hg = g.createRadialGradient(x, y, 0, x, y, R * halo);
        hg.addColorStop(0, css(c, 0.6 * a)); hg.addColorStop(0.25, css(c, 0.22 * a)); hg.addColorStop(1, css(c, 0));
        g.fillStyle = hg; g.fillRect(0, 0, W, H); return [x, y];
      };
      const U = Math.min(W, H);
      this.starA = night * (1 - over); this.sunPos = null;
      if (moon.alt > -2) {
        const a = (0.25 + 0.75 * night) * (1 - over * 0.9), R = U * 0.032, lit = (1 - Math.cos(moon.phase * TAU)) / 2;
        const [x, y] = disc(moon, R, [210, 222, 255], 7, a * lit * night);
        g.save(); g.globalAlpha = a; g.translate(x, y); if ((moon.phase > 0.5) !== (view === 0)) g.scale(-1, 1);
        g.fillStyle = "#f2f0e4"; g.beginPath(); g.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); // lit limb, then terminator
        g.ellipse(0, 0, Math.abs(1 - 2 * lit) * R, R, 0, Math.PI / 2, -Math.PI / 2, lit < 0.5); g.fill(); g.restore();
      }
      if (alt > -7) {
        const a = (1 - over * 0.92) * smooth(-7, 0, alt), c = mix([255, 138, 62], [255, 248, 224], smooth(0, 18, alt));
        const R = U * 0.036, [x, y] = disc(sun, R, c, 11, a);
        g.fillStyle = css(mix(c, [255, 255, 255], 0.45), a); g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
        this.sunPos = [x, y, c, a];
      }
      this.paintClouds();

      // landscape
      const raw = (c) => {
        let o = mix(mix(mix(c, [18, 26, 54], 0.72).map((v) => v * 0.68), c, light), [255, 128, 62], golden * 0.22);
        const l = (o[0] + o[1] + o[2]) / 3; return mix(o, [l * 0.86, l * 0.9, l * 0.96], over * 0.5);
      };
      const haze = (code === 45 || code === 48 ? 0.35 : 0) + over * 0.1;
      const s = {
        g: this.landG, canvas: this.landC, W, H, U, dpr: this.dpr, seed: hash(p.id || "x"), sky, night, golden, raw, clock: localClock(ms, p.tz), water: 0,
        col: (c, d = 0, a = 1) => css(mix(raw(c), sky[2], clamp(d + haze)), a)
      };
      s.g.clearRect(0, 0, W, H);
      (SCENES[p.scene] || GENERIC.countryside)(s);
      this.water = s.water; this.aurora = s.aurora;
    }
    paintClouds() {
      const base = mix(mix([24, 28, 42], [255, 255, 255], this.light), mix([30, 34, 44], [136, 144, 156], this.light), this.over * 0.75);
      const tint = mix(base, this.sky[2], 0.28), shade = mix(tint, mix([10, 12, 22], [110, 124, 150], this.light), 0.5);
      this.sprites = [0, 1, 2, 3].map((n) => {
        const c = document.createElement("canvas"), r = rng(70 + n); c.width = 360; c.height = 170; const g = c.getContext("2d");
        for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 26; i++) {
          const t = r(), x = 55 + t * 250, h = Math.sin(t * Math.PI), R = 18 + h * 34 * (0.6 + r() * 0.5), y = 118 - h * 38 * r() - pass * 10 + (1 - pass) * 8;
          const gr = g.createRadialGradient(x, y, 0, x, y, R), col = pass ? tint : shade;
          gr.addColorStop(0, css(col, 0.42)); gr.addColorStop(0.6, css(col, 0.2)); gr.addColorStop(1, css(col, 0)); g.fillStyle = gr; g.fillRect(x - R, y - R, 2 * R, 2 * R);
        }
        return c;
      });
    }
    draw() {
      if (!this.place) return;
      const ms = this.now(), t = performance.now() / 1000;
      this.prepare(ms);
      const { g, W, H, code } = this, U = Math.min(W, H);
      g.drawImage(this.skyC, 0, 0, W, H);
      if (this.starA > 0.03) {
        g.fillStyle = "#fff";
        for (const [x, y, r, p] of this.stars) { g.globalAlpha = this.starA * (0.55 + 0.4 * Math.sin(t * 1.3 + p)); g.fillRect(x, y, r, r); }
        g.globalAlpha = 1;
      }
      if (this.aurora && this.starA > 0.1) this.drawAurora(t);
      const n = Math.round((this.cloud / 100) * this.clouds.length), v = 0.0012 + this.wind * 0.00016;
      for (let i = 0; i < n; i++) {
        const c = this.clouds[i], w = W * 0.62 * c.k, x = (((c.x + t * v * (0.6 + c.k * 0.5)) % 1.7) - 0.45) * W;
        g.drawImage(this.sprites[c.sp], x, c.y * H - w * 0.2, w * 1.15, w * 0.52);
      }
      g.drawImage(this.landC, 0, 0, W, H);
      if (this.water) this.drawWater(t);
      const snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
      const rain = code >= 51 && !snow;
      if (code === 45 || code === 48) this.drawFog(t);
      if (rain) this.drawRain(t, code >= 95 || code === 65 || code === 82 ? 1 : code <= 57 ? 0.3 : code === 61 || code === 80 ? 0.5 : 0.75);
      if (snow) this.drawSnow(t, code === 71 || code === 85 ? 0.45 : code === 73 ? 0.7 : 1);
      if (code >= 95) { // soft, rare flashes
        const k = Math.floor(t / 9), f = t - k * 9 - 2 - rng(k)() * 5;
        if (f > 0 && f < 0.5) { g.fillStyle = `rgba(214,224,255,${0.4 * (1 - f / 0.5)})`; g.fillRect(0, 0, W, H * 0.86); }
      }
    }
    drawWater(t) {
      const { g, W, H } = this, top = this.water * H, h = H - top;
      const sp = this.sunPos && this.sunPos[3] > 0.15 ? this.sunPos : null;
      for (let i = 0; i < 60; i++) {
        const [a, b, k, p] = this.parts[i], y = top + 2 + Math.pow(b, 1.6) * h, z = (y - top) / h, tw = Math.max(0, Math.sin(t * (0.7 + k) + p));
        const near = sp && i % 2 === 0, x = near ? sp[0] + (a - 0.5) * W * (0.1 + z * 0.22) : a * W, w = W * (0.012 + z * 0.06) * k;
        g.fillStyle = near ? css(sp[2], 0.65 * tw * sp[3]) : css(mix(this.sky[2], [255, 255, 255], 0.25 * this.light), 0.28 * tw);
        g.fillRect(x - w / 2, y, w, 1 + z * 1.6);
      }
    }
    drawAurora(t) {
      const { g, W, H } = this; g.save(); g.globalCompositeOperation = "lighter";
      for (let b = 0; b < 2; b++) for (let x = 0; x < W; x += 5) {
        const u = x / W, y = H * (0.3 + b * 0.1 + 0.06 * Math.sin(u * 5 + t * 0.13 + b * 2) + 0.025 * Math.sin(u * 13 - t * 0.2));
        const a = this.starA * (0.13 + 0.1 * Math.sin(u * 21 + t * 0.5 + b) + 0.05 * Math.sin(u * 47 - t * 0.8)), h = H * (0.2 + 0.05 * Math.sin(u * 9 + t * 0.3));
        if (a <= 0.01) continue;
        const gr = g.createLinearGradient(0, y - h, 0, y + 14); gr.addColorStop(0, "rgba(130,60,200,0)"); gr.addColorStop(0.45, `rgba(70,160,170,${a * 0.6})`); gr.addColorStop(0.9, `rgba(70,255,150,${a * 1.7})`); gr.addColorStop(1, "rgba(70,255,150,0)");
        g.fillStyle = gr; g.fillRect(x, y - h, 5, h + 14);
      }
      g.restore();
    }
    drawRain(t, k) {
      const { g, W, H } = this, slant = clamp(this.wind / 60, 0, 0.6); g.strokeStyle = css(mix([120, 135, 165], [225, 235, 248], this.light), 0.42); g.lineWidth = 1; g.beginPath();
      for (let i = 0; i < 260 * k; i++) { const [a, b, s] = this.parts[i], f = (b + t * 1.5 * s) % 1, y = f * H * 1.1 - 20, x = ((a + f * slant * 0.5) % 1) * W, L = H * 0.035 * s; g.moveTo(x, y); g.lineTo(x + L * slant, y + L); }
      g.stroke();
    }
    drawSnow(t, k) {
      const { g, W, H } = this, drift = clamp(this.wind / 50, 0, 0.8); g.fillStyle = css(mix([150, 165, 200], [255, 255, 255], this.light), 0.88); g.beginPath();
      for (let i = 0; i < 230 * k; i++) { const [a, b, s, p] = this.parts[i], f = (b + t * 0.085 * s) % 1, x = ((a + f * drift + Math.sin(t * 0.7 + p) * 0.012 + 1) % 1) * W, y = f * H * 1.04 - 8, r = 0.7 + (s - 0.5) * 4; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
      g.fill();
    }
    drawFog(t) {
      const { g, W, H } = this, c = mix(this.sky[2], [200, 206, 214], 0.3 * this.light);
      for (let i = 0; i < 3; i++) { const y = H * (0.5 + i * 0.14 + 0.02 * Math.sin(t * 0.1 + i * 2)), h = H * 0.2, gr = g.createLinearGradient(0, y - h, 0, y + h); gr.addColorStop(0, css(c, 0)); gr.addColorStop(0.5, css(c, 0.5)); gr.addColorStop(1, css(c, 0)); g.fillStyle = gr; g.fillRect(0, y - h, W, 2 * h); }
    }
  }
  function localClock(ms, tz) {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(ms);
    const get = (k) => Number(p.find((x) => x.type === k).value);
    return { h: get("hour"), m: get("minute") };
  }
  root.WorldWindowScene = WorldWindowScene;
})(window);
