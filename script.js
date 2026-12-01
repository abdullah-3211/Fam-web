// ΔBD Family Web - script (combined in original order)

// --- block 1 ---
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: -9999, y: -9999, active: false };
  let mode = 'home';

  // Clans created from the family trees; they appear in the home galaxy
  const clanRegistry = [];
  const clanPairs = new Map();   // related clans: key "a|b" -> { a, b, rels }

  /* =========================================================
     LOGIN BACKGROUND: green spiderweb with a crawling spider
     ========================================================= */
  function createLoginBg(canvas) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, R = 0;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      R = Math.hypot(W, H) / 2 * 0.95;
    }

    const SPOKES = 18, RINGS = 10;

    function draw(t) {
      const cx = W / 2, cy = H / 2;
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, W, H);

      const breathe = 0.5 + 0.5 * Math.sin(t * 0.0006);
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.7);
      glow.addColorStop(0, `rgba(60,255,122,${0.05 + breathe * 0.03})`);
      glow.addColorStop(1, 'rgba(60,255,122,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(210,235,220,0.13)';
      ctx.beginPath();
      for (let i = 0; i < SPOKES; i++) {
        const a = (i / SPOKES) * Math.PI * 2 + Math.sin(t * 0.00025 + i) * 0.004;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      }
      ctx.stroke();

      const points = [];
      for (let j = 1; j <= RINGS; j++) {
        const baseR = R * Math.pow(j / RINGS, 0.92);
        const row = [];
        ctx.beginPath();
        for (let i = 0; i <= SPOKES; i++) {
          const idx = i % SPOKES;
          const a = (idx / SPOKES) * Math.PI * 2 + Math.sin(t * 0.00025 + idx) * 0.004;
          const rr = baseR * (1 + 0.018 * Math.sin(t * 0.0009 + idx * 0.7 + j * 0.9));
          const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
          row.push([x, y]);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(210,235,220,0.09)';
        ctx.stroke();
        points.push(row);
      }

      if (pointer.active) {
        const mg = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 160);
        mg.addColorStop(0, 'rgba(60,255,122,0.22)');
        mg.addColorStop(1, 'rgba(60,255,122,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(pointer.x - 160, pointer.y - 160, 320, 320);
      }

      for (let j = 0; j < points.length; j++) {
        for (let i = 0; i < SPOKES; i++) {
          const [x, y] = points[j][i];
          const tw = 0.5 + 0.5 * Math.sin(t * 0.002 + i * 1.3 + j * 2.1);
          const near = pointer.active && Math.hypot(x - pointer.x, y - pointer.y) < 160;
          ctx.fillStyle = near ? 'rgba(60,255,122,0.9)' : `rgba(230,250,240,${0.12 + tw * 0.2})`;
          ctx.beginPath();
          ctx.arc(x, y, near ? 1.8 : 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const sx = W * 0.84;
      const drop = 0.5 + 0.5 * Math.sin(t * 0.00045);
      const sy = H * (0.08 + drop * 0.32);
      ctx.strokeStyle = 'rgba(230,240,235,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, sy); ctx.stroke();

      const legSwing = Math.sin(t * 0.004) * 3;
      ctx.strokeStyle = 'rgba(235,245,240,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let k = -2; k <= 2; k++) {
        const off = k * 3.2;
        ctx.moveTo(sx, sy + 2); ctx.lineTo(sx - 9 + legSwing * (k % 2 ? 1 : -1), sy + off + 2);
        ctx.moveTo(sx, sy + 2); ctx.lineTo(sx + 9 - legSwing * (k % 2 ? 1 : -1), sy + off + 2);
      }
      ctx.stroke();
      ctx.fillStyle = '#0c0e0d';
      ctx.strokeStyle = 'rgba(60,255,122,0.5)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 2, 3.2, 4.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    return { resize, draw };
  }

  /* =========================================================
     HOME BACKGROUND: asymmetric white family web with join points
     ========================================================= */
  function createHomeBg(canvas, tip) {
    const ctx = canvas.getContext('2d');
    const TAU = Math.PI * 2;
    let W = 0, H = 0, dpr = 1, U = 1;
    let hoverFam = -1;

    // Camera: world units are scaled by s = U * zoom. Camera centre is (camX, camY).
    const ZMIN = 0.0008, ZMAX = 120;
    let INIT_ZOOM = 0.3, zoomReady = false;
    let zoom = INIT_ZOOM, camX = 0, camY = 0;
    let suppressTap = false;
    const touches = new Map();
    let tapCandidate = null;
    let lastTapX = -99, lastTapY = -99, lastTapTime = 0;
    let dragStart = null, pinchDist = 0;
    const held = new Set();
    let shiftHeld = false;
    let lastT = null;

    const CREST_R = 0.011;   // crest radius in world units

    function mulberry32(seed) {
      return function () {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    const rand = mulberry32(20261111);
    const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const hash = (x, y, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };

    /* ---------- Sharp crystal crests ---------- */
    function star(c, cx, cy, R, r, n) {
      c.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const rad = i % 2 === 0 ? R : r;
        const a = -Math.PI / 2 + (i / (n * 2)) * TAU;
        const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
      c.fill();
    }
    function diamond(c, r) {
      c.beginPath();
      c.moveTo(0, -r); c.lineTo(r * 0.7, 0); c.lineTo(0, r); c.lineTo(-r * 0.7, 0);
      c.closePath();
    }

    const CREST_COLORS = ['#cfe3ff', '#ffe14d', '#ffb347', '#9be7ff', '#ff6b4a', '#b388ff', '#ffd166', '#3cff7a', '#ff7eb6'];
    let curCol = '#ffffff';
    const CRESTS = [
      (c) => {
        c.beginPath(); c.arc(-0.05, 0.02, 0.62, 0, TAU); c.fill();
        c.fillStyle = '#05070a';
        c.beginPath(); c.arc(0.22, -0.1, 0.52, 0, TAU); c.fill();
        c.fillStyle = curCol;
        star(c, 0.5, -0.5, 0.2, 0.08, 4);
      },
      (c) => {
        c.beginPath();
        [[0.2, -0.78], [-0.42, 0.08], [-0.02, 0.08], [-0.2, 0.78], [0.42, -0.1], [0.02, -0.1]]
          .forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
        c.closePath(); c.fill();
      },
      (c) => { star(c, 0, 0, 0.8, 0.42, 12); },
      (c) => {
        c.lineWidth = 0.13;
        c.beginPath();
        c.moveTo(-0.6, -0.6); c.lineTo(0.6, 0.6);
        c.moveTo(0.6, -0.6); c.lineTo(-0.6, 0.6);
        c.stroke();
        c.lineWidth = 0.1;
        c.beginPath();
        c.moveTo(-0.42, 0.18); c.lineTo(-0.18, 0.42);
        c.moveTo(0.42, 0.18); c.lineTo(0.18, 0.42);
        c.stroke();
      },
      (c) => {
        c.beginPath();
        c.moveTo(0, -0.85);
        c.bezierCurveTo(0.5, -0.4, 0.62, 0.1, 0.45, 0.35);
        c.arc(0, 0.35, 0.45, 0, Math.PI, false);
        c.bezierCurveTo(-0.62, 0.1, -0.5, -0.4, 0, -0.85);
        c.fill();
        c.fillStyle = '#05070a';
        c.beginPath();
        c.moveTo(0, -0.1);
        c.bezierCurveTo(0.22, 0.15, 0.25, 0.3, 0.12, 0.38);
        c.arc(0, 0.38, 0.12, 0, Math.PI, false);
        c.bezierCurveTo(-0.25, 0.3, -0.22, 0.15, 0, -0.1);
        c.fill();
        c.fillStyle = curCol;
      },
      (c) => {
        c.lineWidth = 0.12;
        diamond(c, 0.95); c.stroke();
        diamond(c, 0.5); c.fill();
      },
      (c) => {
        c.beginPath();
        [[-0.8, 0.55], [-0.8, -0.2], [-0.4, 0.15], [0, -0.6], [0.4, 0.15], [0.8, -0.2], [0.8, 0.55]]
          .forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
        c.closePath(); c.fill();
      },
      (c) => {
        c.beginPath();
        c.moveTo(-0.9, 0);
        c.quadraticCurveTo(0, -0.62, 0.9, 0);
        c.quadraticCurveTo(0, 0.62, -0.9, 0);
        c.fill();
        c.fillStyle = '#05070a';
        c.beginPath(); c.ellipse(0, 0, 0.13, 0.44, 0, 0, TAU); c.fill();
        c.fillStyle = curCol;
      },
      (c) => {
        c.lineWidth = 0.1;
        [-160, -125, -90, -55, -20].forEach((deg) => {
          const a = deg * Math.PI / 180;
          c.beginPath();
          c.moveTo(0, 0.75);
          c.lineTo(Math.cos(a) * 0.95, 0.75 + Math.sin(a) * 0.95);
          c.stroke();
        });
        c.beginPath(); c.arc(0, 0.75, 0.12, 0, TAU); c.fill();
      }
    ];

    // Crystal crest centred at (x, y) with world radius R
    function drawCrystal(x, y, R, kind, hovered, breathe, col) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(R, R);
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'butt';

      const hex = (rad) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 3;
          const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      hex(1.2 + breathe * 0.03);
      ctx.strokeStyle = `rgba(255,255,255,${hovered ? 0.7 : 0.2 + breathe * 0.15})`;
      ctx.lineWidth = 0.025;
      ctx.stroke();

      hex(1);
      const g = ctx.createRadialGradient(-0.35, -0.45, 0.05, 0, 0, 1.1);
      g.addColorStop(0, 'rgba(255,255,255,0.32)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.06)');
      g.addColorStop(1, 'rgba(0,0,0,0.95)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.05;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 0.02;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a), Math.sin(a));
        ctx.stroke();
      }
      hex(0.66);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(-0.62, -0.56);
      ctx.lineTo(-0.1, -0.9);
      ctx.lineTo(-0.28, -0.18);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.scale(0.6, 0.6);
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      curCol = col;
      CRESTS[kind % CRESTS.length](ctx);
      ctx.restore();

      ctx.restore();
    }

    /* ---------- Distant galaxies (named, around the home galaxy) ---------- */
    function spiral(out, n, size, arms, tilt, rot, bright) {
      for (let i = 0; i < n; i++) {
        const u = Math.pow(rand(), 0.6);
        const r = size * u;
        const arm = i % arms;
        const th = arm * TAU / arms + 3.4 * u + (rand() - 0.5) * 0.55;
        let x = Math.cos(th) * r + gauss() * size * 0.04;
        let y = Math.sin(th) * r * tilt + gauss() * size * 0.04;
        const cr = Math.cos(rot), sr = Math.sin(rot);
        out.push(x * cr - y * sr, x * sr + y * cr, bright * (1 - u * 0.7) * (0.5 + rand() * 0.5));
      }
    }
    function blob(out, n, size, tilt, rot, bright) {
      for (let i = 0; i < n; i++) {
        const x = gauss() * size, y = gauss() * size * tilt;
        const cr = Math.cos(rot), sr = Math.sin(rot);
        out.push(x * cr - y * sr, x * sr + y * cr, bright * (0.4 + rand() * 0.6));
      }
    }
    function ring(out, n, R, w, bright) {
      for (let i = 0; i < n; i++) {
        const th = rand() * TAU;
        const rr = R + gauss() * w;
        out.push(Math.cos(th) * rr, Math.sin(th) * rr * 0.8, bright * (0.5 + rand() * 0.5));
      }
    }
    function jet(out, n, dir, len, bright) {
      for (let i = 0; i < n; i++) {
        const u = rand();
        const d = u * len;
        out.push(Math.cos(dir) * d + gauss() * 0.01, Math.sin(dir) * d + gauss() * 0.01, bright * (1 - u) * 0.9);
      }
    }

    const galaxies = [];
    function addGalaxy(name, cx, cy, size, build, core, arm) {
      const local = [];
      build(local);
      const pts = new Float32Array(local.length);
      for (let i = 0; i < local.length; i += 3) {
        pts[i] = local[i] + cx;
        pts[i + 1] = local[i + 1] + cy;
        pts[i + 2] = local[i + 2];
      }
      galaxies.push({ name, cx, cy, size, pts, core, arm });
    }
    addGalaxy('Triangulum (M33)', -3.3, -1.5, 0.55, (p) => spiral(p, 420, 0.55, 2, 0.55, 0.4, 0.9), '#ffe7b0', '#9ec8ff');
    addGalaxy('Whirlpool (M51)', -2.0, 2.4, 0.48, (p) => spiral(p, 420, 0.48, 2, 0.8, -0.3, 1.0), '#fff3cf', '#8db9ff');
    addGalaxy('Companion', -1.55, 2.85, 0.12, (p) => blob(p, 90, 0.12, 0.7, 0.3, 0.8), '#ffd6a0', '#ffd6a0');
    addGalaxy('Cartwheel', 3.5, -1.4, 0.32, (p) => { ring(p, 260, 0.3, 0.035, 0.9); blob(p, 40, 0.05, 1, 0, 1.0); }, '#ffd27a', '#8fd0ff');
    addGalaxy('Virgo A (M87)', -3.6, 0.3, 0.22, (p) => blob(p, 260, 0.22, 0.9, 0, 0.9), '#fff4d6', '#ffd58e');
    addGalaxy('', -3.6, 0.3, 0.25, (p) => jet(p, 120, -0.35, 0.9, 0.8), '#a9dcff', '#a9dcff');
    addGalaxy('NGC 1232', 1.4, 3.5, 0.42, (p) => spiral(p, 340, 0.42, 2, 0.6, 1.1, 0.85), '#ffe9b8', '#9cc8ff');
    addGalaxy('Canis Major Dwarf', 4.4, -3.2, 0.5, (p) => blob(p, 300, 0.5, 0.6, 0.5, 0.55), '#ffb070', '#ffb070');

    /* ---------- Sun and eight planets beside the galaxy ---------- */
    const SUN = { x: 3.5, y: 1.9 };
    // Orbit radii are compressed so all eight planets fit on screen; "real" is the true distance in AU (1 unit = 100 million km)
    const PLANETS = [
      { name: 'Mercury', r: 0.17, real: 0.579, size: 1.4, ph: 0.3 },
      { name: 'Venus', r: 0.23, real: 1.082, size: 2.0, ph: 2.1 },
      { name: 'Earth', r: 0.30, real: 1.496, size: 2.1, ph: 4.0 },
      { name: 'Mars', r: 0.37, real: 2.279, size: 1.8, ph: 1.2 },
      { name: 'Jupiter', r: 0.52, real: 7.786, size: 3.4, ph: 5.1 },
      { name: 'Saturn', r: 0.66, real: 14.33, size: 3.0, ph: 0.8 },
      { name: 'Uranus', r: 0.80, real: 28.72, size: 2.4, ph: 3.6 },
      { name: 'Neptune', r: 0.93, real: 44.95, size: 2.4, ph: 2.6 }
    ];

    /* ---------- Background star field ---------- */
    const bgStars = [];
    for (let i = 0; i < 2000; i++) {
      bgStars.push({ x: (rand() - 0.5) * 14, y: (rand() - 0.5) * 9, s: 0.4 + rand() * 1.0, a: 0.2 + rand() * 0.6 });
    }

    /* ---------- The home galaxy: family webs ---------- */
    const FAMILIES = 2400;
    const ARMS = 4;
    const DEST_LINK_R = 0.16;
    const fams = [];

    for (let i = 0; i < FAMILIES; i++) {
      const core = rand() < 0.1;
      const r = core ? 0.03 + rand() * 0.13 : 0.16 + Math.pow(rand(), 0.9) * 1.8;
      const arm = i % ARMS;
      const theta0 = core
        ? rand() * TAU
        : (arm * TAU) / ARMS + 2.2 * Math.log(1 + r * 3.5) + (rand() - 0.5) * (0.25 + r * 0.5);

      const S = 5 + Math.floor(rand() * 3);
      const K = 2 + Math.floor(rand() * 2);
      const Rw = 0.024 + rand() * 0.012;

      const spokes = [];
      let a0 = rand() * TAU;
      for (let s = 0; s < S; s++) { spokes.push(a0); a0 += (TAU / S) * (0.6 + rand() * 0.8); }
      const scale = TAU / (spokes[S - 1] - spokes[0] + TAU / S);
      for (let s = 0; s < S; s++) spokes[s] = spokes[0] + (spokes[s] - spokes[0]) * scale;

      const members = [];
      const rings = [];
      for (let k = 1; k <= K; k++) {
        const row = [];
        for (let s = 0; s < S; s++) {
          const a = spokes[s] + (rand() - 0.5) * 0.14;
          const rr = Rw * (k / K) * (0.8 + rand() * 0.4);
          row.push(members.length);
          members.push({ ox: Math.cos(a) * rr * 1.1, oy: Math.sin(a) * rr, outer: k === K, ph: rand() * 10 });
        }
        rings.push(row);
      }

      const localEdges = [];
      for (let s = 0; s < S; s++) {
        localEdges.push([-1, rings[0][s]]);
        for (let k = 0; k < K - 1; k++) {
          if (rand() < 0.9) localEdges.push([rings[k][s], rings[k + 1][s]]);
        }
      }
      for (let k = 0; k < K; k++) {
        for (let s = 0; s < S; s++) {
          if (rand() < 0.8) localEdges.push([rings[k][s], rings[k][(s + 1) % S]]);
        }
      }

      fams.push({
        r,
        theta0,
        toCore: r < DEST_LINK_R,
        crest: Math.floor(rand() * 9),
        phase: rand() * 10,
        bright: rand(),
        members,
        localEdges,
        bx: Math.cos(theta0) * r,
        by: Math.sin(theta0) * r * 0.62
      });
    }

    // Each family links to its two nearest neighbours
    const CELL = 0.1;
    const grid = new Map();
    fams.forEach((f, i) => {
      const key = Math.floor(f.bx / CELL) + ',' + Math.floor(f.by / CELL);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(i);
    });
    const d2 = (i, j) => (fams[i].bx - fams[j].bx) ** 2 + (fams[i].by - fams[j].by) ** 2;
    const bonds = [];
    const seen = new Set();
    fams.forEach((f, i) => {
      const cx = Math.floor(f.bx / CELL), cy = Math.floor(f.by / CELL);
      const cand = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const list = grid.get((cx + dx) + ',' + (cy + dy));
          if (list) for (const j of list) if (j !== i) cand.push(j);
        }
      }
      cand.sort((a, b) => d2(i, a) - d2(i, b));
      for (const j of cand.slice(0, 2)) {
        const key = Math.min(i, j) + '-' + Math.max(i, j);
        if (!seen.has(key)) {
          seen.add(key);
          bonds.push([i, j, rand() * 10]);
        }
      }
    });

    const pos = new Float32Array(FAMILIES * 2);
    const vis = new Uint8Array(FAMILIES);
    const memBuf = new Float32Array(64);

    /* ---------- Deep space beyond the galaxy (1 unit = 100 million km) ---------- */
    // Asteroids, comets, meteoroids and meteors sit beyond 200,000,000 km.
    // Exoplanets, black holes, dark matter halos, globular clusters and satellite galaxies sit beyond 500,000,000 km.
    const KM_PER_UNIT = 1e8;
    let hoverVisit = -1;
    let flight = null;

    const polar = (rMin, rMax) => {
      const a = rand() * TAU, r = rMin + rand() * (rMax - rMin);
      return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.62 };
    };
    const flatten = (fn) => { const out = []; fn(out); return new Float32Array(out); };
    const offsetPts = (arr, cx, cy) => {
      const p = new Float32Array(arr.length);
      for (let i = 0; i < arr.length; i += 3) { p[i] = arr[i] + cx; p[i + 1] = arr[i + 1] + cy; p[i + 2] = arr[i + 2]; }
      return p;
    };
    const fmtKm = (km) => (km < 1e7 ? Math.round(km / 100) * 100 : Math.round(km / 1e6) * 1e6).toLocaleString('en-US') + ' km';

    // Colour helpers and real colours for the planets, stars and exoplanets
    const hexA = (hex, a) => {
      const n = parseInt(hex.slice(1), 16);
      return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
    };
    const h3 = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

    const SOLAR_SKIN = {
      Sun:     { type: 'star', base: '#fff1c4' },
      Mercury: { type: 'rock', base: '#8c8580' },
      Venus:   { type: 'gas', base: '#e8cf9a', bands: ['#f3deb0', '#d9b77a', '#f6e7c4'] },
      Earth:   { type: 'earth', base: '#2d6fc4' },
      Mars:    { type: 'rock', base: '#c1502e', cap: true },
      Jupiter: { type: 'gas', base: '#d9b48a', bands: ['#c8925c', '#f2e0c2', '#a86b3c', '#e8cba3', '#b97a4a'], spot: true },
      Saturn:  { type: 'gas', base: '#e6d19a', bands: ['#f0dfb0', '#d8bd7c', '#f5e8c4'], rings: true },
      Uranus:  { type: 'gas', base: '#9fe3e8', bands: ['#bff0f2', '#8fd7de', '#d2f7f8'] },
      Neptune: { type: 'gas', base: '#3f63d9', bands: ['#4f78ea', '#2d4fb8', '#6c8ff0'], spot: true }
    };
    const STAR_COLORS = ['#ffb27a', '#ffe6b0', '#cfe0ff', '#ff9f7a'];
    const EXO_SKINS = [
      { type: 'rock', base: '#a5785a' },
      { type: 'earth', base: '#2f6fb5' },
      { type: 'rock', base: '#d9b47a' },
      { type: 'gas', base: '#bfe6f2', bands: ['#e7f8ff', '#9fd7ea', '#dff3fb'] },
      { type: 'gas', base: '#c58f5a', bands: ['#e8c39a', '#b5713f', '#f1d9b5'], spot: true }
    ];
    // Real asteroid colours: rocky (stony, carbonaceous, metallic) and heated (glowing orange-red)
    const ROCK_COLS = ['#8b7355', '#a88b6a', '#6b6259', '#7d6b58', '#9c8a78'];
    const HEAT_COLS = ['#ff7a3d', '#ff9a4d', '#ffb070', '#e8552b', '#ffd08a'];
    let visitView = null;

    // Asteroids and meteoroids (beyond 200,000,000 km)
    const beltRaw = [];
    for (let i = 0; i < 140; i++) {
      const a = rand() * TAU, r = 2.2 + rand() * 1.6;
      beltRaw.push(Math.cos(a) * r, Math.sin(a) * r * 0.62, 0.3 + rand() * 0.7);
    }
    const beltPts = new Float32Array(beltRaw);
    const heatRaw = [];
    for (let i = 0; i < 40; i++) {
      const a = rand() * TAU, r = 2.6 + rand() * 1.4;
      heatRaw.push(Math.cos(a) * r, Math.sin(a) * r * 0.62, 0.5 + rand() * 0.5);
    }
    const heatPts = new Float32Array(heatRaw);
    const mtdRaw = [];
    for (let i = 0; i < 40; i++) {
      const a = rand() * TAU, r = 2.3 + rand() * 2.4;
      mtdRaw.push(Math.cos(a) * r, Math.sin(a) * r * 0.62, 0.3 + rand() * 0.6);
    }
    const meteoroidPts = new Float32Array(mtdRaw);

    const meteors = [];
    for (let i = 0; i < 8; i++) {
      const a = rand() * TAU, r = 2.4 + rand() * 2.6;
      meteors.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.62, ang: rand() * TAU, len: 0.03 + rand() * 0.05 });
    }

    const comets = [];
    for (let i = 0; i < 10; i++) {
      const a = rand() * TAU, r = 2.6 + rand() * 1.8;
      comets.push({ name: 'Comet ' + String.fromCharCode(65 + i), x: Math.cos(a) * r, y: Math.sin(a) * r * 0.62, ang: a, len: 0.12 + rand() * 0.12 });
    }

    // Exoplanet systems (beyond 500,000,000 km)
    const EXO_NAMES = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'];
    const PLANET_LETTERS = ['b', 'c', 'd'];
    const exoSystems = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rand() * 0.4, r = 5.4 + rand() * 3.2;
      const planets = [];
      const np = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < np; k++) {
        planets.push({ name: PLANET_LETTERS[k], r: 0.05 + k * 0.035 + rand() * 0.02, ph: rand() * TAU, size: 1.2 + rand() * 1.6, skin: EXO_SKINS[Math.floor(rand() * EXO_SKINS.length)] });
      }
      exoSystems.push({ name: 'Exo ' + EXO_NAMES[i], x: Math.cos(a) * r, y: Math.sin(a) * r * 0.62, planets, color: STAR_COLORS[Math.floor(rand() * STAR_COLORS.length)] });
    }

    // Black holes, dark matter halos, globular clusters and satellite galaxies (beyond 500,000,000 km)
    const blackHoles = ['Black hole Nyx', 'Black hole Erebus', 'Black hole Kali'].map((name) => ({ name, ...polar(5.6, 8.5) }));
    const halos = [];
    for (let i = 0; i < 6; i++) {
      const q = polar(5, 9);
      halos.push({ name: 'Dark matter halo ' + (i + 1), x: q.x, y: q.y, pts: offsetPts(flatten((o) => blob(o, 90, 0.5, 0.6, rand() * TAU, 0.25)), q.x, q.y) });
    }
    const globulars = [];
    for (let i = 0; i < 6; i++) {
      const q = polar(5.5, 9);
      globulars.push({ name: 'Globular cluster ' + (i + 1), x: q.x, y: q.y, pts: offsetPts(flatten((o) => blob(o, 140, 0.07, 1, 0, 0.9)), q.x, q.y) });
    }
    const satellites = [];
    for (let i = 0; i < 6; i++) {
      const q = polar(5.5, 9);
      satellites.push({ name: 'Satellite galaxy ' + (i + 1), x: q.x, y: q.y, pts: offsetPts(flatten((o) => spiral(o, 110, 0.16, 2, 0.55, rand() * TAU, 0.9)), q.x, q.y) });
    }

    // Everything the user can visit: tap or hover to see its distance, tap to fly there
    const visitables = [];
    const addVisit = (name, km, from, kind, zoomTo, get) => visitables.push({ name, km, from, kind, zoomTo, get });

    addVisit('Sun', Math.hypot(SUN.x, SUN.y) * KM_PER_UNIT, 'from the galaxy centre', 'planet', 2.2, () => SUN);
    PLANETS.forEach((p) => addVisit(p.name, p.real * KM_PER_UNIT, 'from the Sun', 'planet', 3.0, (t) => {
      const a = p.ph + t * 0.000004 / Math.pow(p.r, 1.5);
      return { x: SUN.x + Math.cos(a) * p.r, y: SUN.y + Math.sin(a) * p.r };
    }));
    exoSystems.forEach((sys) => {
      addVisit(sys.name, Math.hypot(sys.x, sys.y) * KM_PER_UNIT, 'from the galaxy centre', 'exo', 1.4, () => sys);
      sys.planets.forEach((pl) => addVisit(sys.name + ' ' + pl.name, pl.r * KM_PER_UNIT, 'from its star', 'exo', 3.0, (t) => {
        const a = pl.ph + t * 0.000004 / Math.pow(pl.r, 1.5);
        return { x: sys.x + Math.cos(a) * pl.r, y: sys.y + Math.sin(a) * pl.r };
      }));
    });
    comets.forEach((c) => addVisit(c.name, Math.hypot(c.x, c.y) * KM_PER_UNIT, 'from the galaxy centre', 'outer', 1.6, () => c));
    for (let i = 0; i < beltPts.length; i += 3) {
      const x = beltPts[i], y = beltPts[i + 1];
      addVisit('Rocky asteroid ' + (i / 3 + 1), Math.hypot(x, y) * KM_PER_UNIT, 'from the galaxy centre', 'rock', 1.0, () => ({ x, y }));
      visitables[visitables.length - 1].skin = { type: 'rock', base: ROCK_COLS[(i / 3) % ROCK_COLS.length] };
    }
    for (let i = 0; i < heatPts.length; i += 3) {
      const x = heatPts[i], y = heatPts[i + 1];
      addVisit('Heated asteroid ' + (i / 3 + 1), Math.hypot(x, y) * KM_PER_UNIT, 'from the galaxy centre', 'heat', 1.0, () => ({ x, y }));
      visitables[visitables.length - 1].skin = { type: 'heat', base: HEAT_COLS[(i / 3) % HEAT_COLS.length] };
    }
    blackHoles.forEach((b) => addVisit(b.name, Math.hypot(b.x, b.y) * KM_PER_UNIT, 'from the galaxy centre', 'deep', 1.2, () => b));
    halos.forEach((h) => addVisit(h.name, Math.hypot(h.x, h.y) * KM_PER_UNIT, 'from the galaxy centre', 'deep', 0.8, () => h));
    globulars.forEach((g) => addVisit(g.name, Math.hypot(g.x, g.y) * KM_PER_UNIT, 'from the galaxy centre', 'deep', 1.2, () => g));
    satellites.forEach((s) => addVisit(s.name, Math.hypot(s.x, s.y) * KM_PER_UNIT, 'from the galaxy centre', 'deep', 1.2, () => s));
    // Moons (orbit radii compressed like the planets; "km" is the true distance from the planet)
    const MOONS = [
      { name: 'Moon', planet: 'Earth', r: 0.035, km: 384400, size: 1.6, ph: 0.5 },
      { name: 'Phobos', planet: 'Mars', r: 0.012, km: 9376, size: 1.0, ph: 1.0 },
      { name: 'Deimos', planet: 'Mars', r: 0.019, km: 23460, size: 1.0, ph: 2.0 },
      { name: 'Io', planet: 'Jupiter', r: 0.05, km: 421700, size: 1.6, ph: 0.2 },
      { name: 'Europa', planet: 'Jupiter', r: 0.065, km: 671000, size: 1.4, ph: 1.7 },
      { name: 'Ganymede', planet: 'Jupiter', r: 0.082, km: 1070400, size: 1.8, ph: 3.1 },
      { name: 'Callisto', planet: 'Jupiter', r: 0.105, km: 1882700, size: 1.7, ph: 4.4 },
      { name: 'Titan', planet: 'Saturn', r: 0.09, km: 1221870, size: 2.0, ph: 0.9 },
      { name: 'Enceladus', planet: 'Saturn', r: 0.06, km: 238000, size: 1.2, ph: 2.4 },
      { name: 'Titania', planet: 'Uranus', r: 0.05, km: 435910, size: 1.3, ph: 1.1 },
      { name: 'Triton', planet: 'Neptune', r: 0.05, km: 354759, size: 1.5, ph: 3.3 }
    ];
    const MOON_SKIN = {
      'Moon': { type: 'photo', base: '#b9b9b9' },
      'Phobos': { type: 'rock', base: '#7a6f66' },
      'Deimos': { type: 'rock', base: '#8a8076' },
      'Io': { type: 'rock', base: '#e2b44f' },
      'Europa': { type: 'rock', base: '#ece3d0' },
      'Ganymede': { type: 'rock', base: '#9d978e' },
      'Callisto': { type: 'rock', base: '#5f5852' },
      'Titan': { type: 'gas', base: '#d89a4a', bands: ['#e9b46a', '#c98236', '#f0c98a'] },
      'Enceladus': { type: 'rock', base: '#f4f9fc' },
      'Titania': { type: 'rock', base: '#a9a39c' },
      'Triton': { type: 'rock', base: '#d8b6c0' }
    };
    const planetPos = (p, t) => {
      const a = p.ph + t * 0.000004 / Math.pow(p.r, 1.5);
      return { x: SUN.x + Math.cos(a) * p.r, y: SUN.y + Math.sin(a) * p.r };
    };
    const moonPos = (m, t) => {
      const pp = planetPos(PLANETS.find((p) => p.name === m.planet), t);
      const a = m.ph + t * 0.0000008 / Math.pow(m.r, 1.5);
      return { x: pp.x + Math.cos(a) * m.r, y: pp.y + Math.sin(a) * m.r };
    };
    MOONS.forEach((m) => addVisit(m.name, m.km, 'from ' + m.planet, 'moon', 2.6, (t) => moonPos(m, t)));
    visitables.forEach((v) => { if (MOON_SKIN[v.name]) v.skin = MOON_SKIN[v.name]; });

    visitables.forEach((v) => { if (SOLAR_SKIN[v.name]) v.skin = Object.assign({ name: v.name }, SOLAR_SKIN[v.name], { type: 'sprite' }); });
    { const ev = visitables.find((v) => v.name === 'Earth'); if (ev) ev.skin = { type: 'earthphoto', base: '#2d6fb0' }; }
    exoSystems.forEach((sys) => {
      const sv = visitables.find((x) => x.name === sys.name);
      if (sv) sv.skin = { type: 'star', base: sys.color };
      sys.planets.forEach((pl) => {
        const v = visitables.find((x) => x.name === sys.name + ' ' + pl.name);
        if (v) v.skin = pl.skin;
      });
    });

    // Fade rules: outer objects fade in as you zoom out; planets fade in as you zoom in;
    // deep-space objects fade in when zoomed far out.
    function outerFade() { return Math.max(0.55, clamp((0.7 - zoom) / 0.45, 0, 1)); }
    function alphaFor(kind) {
      if (kind === 'planet') return Math.max(0.6, clamp((zoom - 0.03) / 0.08, 0, 1));
      if (kind === 'moon') return Math.max(0.35, clamp((zoom - 0.06) / 0.14, 0, 1));
      if (kind === 'exo') return Math.max(0.5, clamp((zoom - 0.15) / 0.25, 0, 1), clamp((0.45 - zoom) / 0.25, 0, 1));
      if (kind === 'clan') return clamp((zoom - 0.12) / 0.2, 0, 1);
      if (kind === 'rock' || kind === 'heat') return clamp((zoom - 0.1) / 0.2, 0, 1);
      if (kind === 'deep') return Math.max(0.45, clamp((0.45 - zoom) / 0.25, 0, 1));
      return outerFade();
    }

    function findVisit(px, py, t) {
      let best = -1, bestD = Infinity;
      for (let i = 0; i < visitables.length; i++) {
        const v = visitables[i];
        if (alphaFor(v.kind) < 0.2) continue;
        const p = v.get(t);
        const s = toScreen(p.x, p.y);
        const d = Math.hypot(s.x - px, s.y - py);
        if (d < 16 && d < bestD) { bestD = d; best = i; }
      }
      return best;
    }

    function showVisitTip(i, t) {
      const v = visitables[i];
      const p = v.get(t);
      const sp = toScreen(p.x, p.y);
      tip.textContent = v.name + ' · ' + fmtKm(v.km) + ' ' + v.from;
      tip.style.left = sp.x + 'px';
      tip.style.top = sp.y + 'px';
      tip.classList.add('show');
    }

    function startFlight(v, t) {
      flight = { v, fixed: null, zoomTo: null, t0: t, dur: 1500, sx: camX, sy: camY, sz: zoom };
    }

    function startReturn(back, t) {
      flight = { v: null, fixed: { x: back.x, y: back.y }, zoomTo: back.z, t0: t, dur: 1100, sx: camX, sy: camY, sz: zoom };
    }

    function updateFlight(t) {
      if (!flight) return;
      const p = clamp((t - flight.t0) / flight.dur, 0, 1);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const tgt = flight.v ? flight.v.get(t) : flight.fixed;
      const tz = flight.v ? flight.v.zoomTo : flight.zoomTo;
      camX = flight.sx + (tgt.x - flight.sx) * e;
      camY = flight.sy + (tgt.y - flight.sy) * e;
      zoom = Math.exp(Math.log(flight.sz) + (Math.log(tz) - Math.log(flight.sz)) * e);
      if (p >= 1) {
        if (flight.v && flight.v.skin) visitView = { v: flight.v, t0: t, back: { x: flight.sx, y: flight.sy, z: flight.sz } };
        flight = null;
      }
    }

    function drawDeepSpace(t, PX, fade, inView) {
      // Asteroids (grey-brown), meteoroids, meteors (warm white) and comets (icy blue-white)
      if (fade > 0.01) {
        const hs = PX * 0.6;
        const ra = alphaFor('rock');
        if (ra > 0.01) {
          for (let i = 0; i < beltPts.length; i += 3) {
            const x = beltPts[i], y = beltPts[i + 1];
            if (!inView(x, y, 0.02)) continue;
            ctx.fillStyle = ROCK_COLS[(i / 3) % ROCK_COLS.length];
            ctx.globalAlpha = ra * beltPts[i + 2];
            ctx.beginPath(); ctx.arc(x, y, 1.8 * PX, 0, TAU); ctx.fill();
          }
          for (let i = 0; i < heatPts.length; i += 3) {
            const x = heatPts[i], y = heatPts[i + 1];
            if (!inView(x, y, 0.02)) continue;
            ctx.fillStyle = HEAT_COLS[(i / 3) % HEAT_COLS.length];
            ctx.globalAlpha = ra * 0.25;
            ctx.beginPath(); ctx.arc(x, y, 4 * PX, 0, TAU); ctx.fill();
            ctx.globalAlpha = ra;
            ctx.beginPath(); ctx.arc(x, y, 2 * PX, 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        for (let i = 0; i < meteoroidPts.length; i += 3) {
          const x = meteoroidPts[i], y = meteoroidPts[i + 1];
          if (!inView(x, y, 0.01)) continue;
          ctx.fillStyle = '#d9cbb0';
          ctx.globalAlpha = fade * meteoroidPts[i + 2] * 0.6;
          ctx.fillRect(x - hs, y - hs, hs * 2, hs * 2);
        }
        ctx.strokeStyle = '#ffe2b0';
        ctx.lineWidth = 1.2 * PX;
        for (const m of meteors) {
          if (!inView(m.x, m.y, m.len)) continue;
          ctx.globalAlpha = fade * 0.85;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x + Math.cos(m.ang) * m.len, m.y + Math.sin(m.ang) * m.len);
          ctx.stroke();
        }
        for (const c of comets) {
          if (!inView(c.x, c.y, c.len)) continue;
          ctx.globalAlpha = fade;
          ctx.strokeStyle = 'rgba(207,239,255,0.5)';
          ctx.lineWidth = 1.6 * PX;
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(c.x + Math.cos(c.ang) * c.len, c.y + Math.sin(c.ang) * c.len);
          ctx.stroke();
          ctx.fillStyle = '#cfefff';
          ctx.beginPath(); ctx.arc(c.x, c.y, 2.2 * PX, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Dark matter halos (blue-violet), globular clusters (yellow-white), satellite galaxies, black holes (orange ring)
      const df = alphaFor('deep');
      if (df > 0.01) {
        for (const h of halos) {
          if (!inView(h.x, h.y, 1)) continue;
          const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 0.9);
          g.addColorStop(0, hexA('#8ea8ff', 0.16 * df));
          g.addColorStop(1, hexA('#8ea8ff', 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(h.x, h.y, 0.9, 0, TAU); ctx.fill();
          ctx.fillStyle = '#8ea8ff';
          const hs = PX * 0.7;
          for (let i = 0; i < h.pts.length; i += 3) {
            ctx.globalAlpha = df * h.pts[i + 2] * 0.35;
            ctx.fillRect(h.pts[i] - hs, h.pts[i + 1] - hs, hs * 2, hs * 2);
          }
        }
        for (const gc of globulars) {
          if (!inView(gc.x, gc.y, 0.2)) continue;
          ctx.fillStyle = '#ffe1a8';
          const hs = PX * 0.8;
          for (let i = 0; i < gc.pts.length; i += 3) {
            ctx.globalAlpha = df * gc.pts[i + 2] * 0.9;
            ctx.fillRect(gc.pts[i] - hs, gc.pts[i + 1] - hs, hs * 2, hs * 2);
          }
        }
        for (const sg of satellites) {
          if (!inView(sg.x, sg.y, 0.3)) continue;
          const g = ctx.createRadialGradient(sg.x, sg.y, 0, sg.x, sg.y, 0.22);
          g.addColorStop(0, hexA('#ffd08a', 0.16 * df));
          g.addColorStop(1, hexA('#ffd08a', 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(sg.x, sg.y, 0.22, 0, TAU); ctx.fill();
          ctx.fillStyle = '#dfe9ff';
          const hs = PX * 0.7;
          for (let i = 0; i < sg.pts.length; i += 3) {
            ctx.globalAlpha = df * sg.pts[i + 2] * 0.85;
            ctx.fillRect(sg.pts[i] - hs, sg.pts[i + 1] - hs, hs * 2, hs * 2);
          }
        }
        for (const b of blackHoles) {
          if (!inView(b.x, b.y, 0.2)) continue;
          const g = ctx.createRadialGradient(b.x, b.y, 0.02, b.x, b.y, 0.14);
          g.addColorStop(0, hexA('#ffb347', 0.35 * df));
          g.addColorStop(1, hexA('#ffb347', 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(b.x, b.y, 0.14, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#000000';
          ctx.beginPath(); ctx.arc(b.x, b.y, 0.03, 0, TAU); ctx.fill();
          ctx.strokeStyle = hexA('#ffb347', 0.95 * df);
          ctx.lineWidth = 2.2 * PX;
          ctx.beginPath(); ctx.arc(b.x, b.y, 0.036, 0, TAU); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Exoplanet systems: each star in its own colour, with its planets in their real colours
      const ea = alphaFor('exo');
      if (ea > 0.01) {
        for (const sys of exoSystems) {
          if (!inView(sys.x, sys.y, 0.6)) continue;
          const g = ctx.createRadialGradient(sys.x, sys.y, 0, sys.x, sys.y, 0.05);
          g.addColorStop(0, hexA(sys.color, 0.5 * ea));
          g.addColorStop(1, hexA(sys.color, 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(sys.x, sys.y, 0.05, 0, TAU); ctx.fill();
          ctx.globalAlpha = ea;
          ctx.fillStyle = sys.color;
          ctx.beginPath(); ctx.arc(sys.x, sys.y, 4 * PX, 0, TAU); ctx.fill();
          ctx.strokeStyle = `rgba(255,255,255,${0.15 * ea})`;
          ctx.lineWidth = PX * 0.8;
          for (const pl of sys.planets) {
            ctx.beginPath(); ctx.arc(sys.x, sys.y, pl.r, 0, TAU); ctx.stroke();
          }
          for (const pl of sys.planets) {
            const a = pl.ph + t * 0.000004 / Math.pow(pl.r, 1.5);
            ctx.fillStyle = pl.skin.base;
            ctx.beginPath();
            ctx.arc(sys.x + Math.cos(a) * pl.r, sys.y + Math.sin(a) * pl.r, pl.size * PX * 0.9, 0, TAU);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
    }

    function drawVisitLabels(t) {
      if (visitView) { drawVisitOverlay(t); return; }
      ctx.font = '500 10px "Sora", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const nameZoom = { planet: 0.25, moon: 0.6, exo: 0.35, deep: 0.4, outer: 0.4, rock: 0.9, heat: 0.9 };
      for (const v of visitables) {
        if (zoom < (nameZoom[v.kind] || 0.4)) continue;
        const a = alphaFor(v.kind);
        if (a < 0.3) continue;
        const p = v.get(t);
        const sp = toScreen(p.x, p.y);
        if (sp.x < -120 || sp.x > W + 120 || sp.y < -40 || sp.y > H + 40) continue;
        ctx.fillStyle = `rgba(255,255,255,${0.85 * a})`;
        ctx.fillText(v.name, sp.x, sp.y + 8);
      }
    }

    function drawPlanetSkin(cx, cy, R, s, t) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();

      if (s.type === 'star') {
        const g = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, s.base);
        g.addColorStop(1, '#3a1a00');
        ctx.fillStyle = g;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        for (let i = 0; i < 160; i++) {
          const ang = h3(i, 1, 2) * TAU + t * 0.00004 * (i % 3);
          const rr = Math.sqrt(h3(i, 3, 4)) * R * 0.92;
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, R * (0.025 + h3(i, 5, 6) * 0.03), 0, TAU);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = s.base;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

        if (s.bands) {
          const n = s.bands.length * 3;
          const bh = (R * 2) / n;
          for (let i = 0; i < n; i++) {
            const y0 = cy - R + i * bh + bh / 2;
            ctx.strokeStyle = s.bands[i % s.bands.length];
            ctx.lineWidth = bh * 0.95;
            ctx.beginPath();
            for (let x = cx - R; x <= cx + R + 0.1; x += R * 0.05) {
              const y = y0 + Math.sin((x - cx) / R * 5 + t * 0.0002 * (i % 2 ? 1 : -1) + i) * R * 0.035;
              if (x <= cx - R) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        }
        if (s.spot) {
          ctx.fillStyle = 'rgba(230,140,100,0.5)';
          ctx.beginPath(); ctx.ellipse(cx + R * 0.3, cy + R * 0.22, R * 0.26, R * 0.14, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#c4553a';
          ctx.beginPath(); ctx.ellipse(cx + R * 0.3, cy + R * 0.22, R * 0.2, R * 0.1, 0, 0, TAU); ctx.fill();
        }
        if (s.type === 'heat') {
          const g = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.2, R * 0.05, cx, cy, R);
          g.addColorStop(0, '#fff3c4');
          g.addColorStop(0.35, '#ffb070');
          g.addColorStop(0.7, '#e8552b');
          g.addColorStop(1, '#3a0f00');
          ctx.fillStyle = g;
          ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
          for (let i = 0; i < 16; i++) {
            const ang = h3(i, 31, 32) * TAU;
            const rr = Math.sqrt(h3(i, 33, 34)) * R * 0.85;
            const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr;
            ctx.strokeStyle = 'rgba(255,208,122,0.85)';
            ctx.lineWidth = R * 0.03;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + Math.cos(ang + 1.2) * R * 0.35, y + Math.sin(ang + 1.2) * R * 0.35);
            ctx.stroke();
          }
        }
        if (s.type === 'sprite' && s.name && window.planetSprites && window.planetSprites[s.name]) {
          ctx.drawImage(window.planetSprites[s.name], cx - R, cy - R, R * 2, R * 2);
        }
        if (s.type === 'earthphoto' && window.earthSurface) {
          ctx.drawImage(window.earthSurface, cx - R, cy - R, R * 2, R * 2);
        }
        if (s.type === 'photo' && window.moonSprite) {
          ctx.drawImage(window.moonSprite, cx - R, cy - R, R * 2, R * 2);
        }
        if (s.type === 'rock') {
          for (let i = 0; i < 24; i++) {
            const ang = h3(i, 7, 8) * TAU, rr = Math.sqrt(h3(i, 9, 10)) * R * 0.85;
            const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr;
            const cr = R * (0.025 + h3(i, 11, 12) * 0.07);
            ctx.fillStyle = 'rgba(40,25,15,0.35)';
            ctx.beginPath(); ctx.arc(x, y, cr, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.14)';
            ctx.lineWidth = R * 0.012;
            ctx.beginPath(); ctx.arc(x + cr * 0.25, y + cr * 0.25, cr, 0, TAU); ctx.stroke();
          }
          if (s.cap) {
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.9, R * 0.35, R * 0.14, 0, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.ellipse(cx, cy + R * 0.92, R * 0.3, R * 0.12, 0, 0, TAU); ctx.fill();
          }
        }
        if (s.type === 'earth') {
          for (let i = 0; i < 9; i++) {
            const ang = h3(i, 13, 14) * TAU + t * 0.00003;
            const rr = Math.sqrt(h3(i, 15, 16)) * R * 0.7;
            ctx.fillStyle = i % 2 ? 'rgba(76,175,80,0.92)' : 'rgba(141,110,63,0.92)';
            ctx.beginPath();
            ctx.ellipse(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.9, R * (0.12 + h3(i, 17, 18) * 0.12), R * (0.07 + h3(i, 19, 20) * 0.08), ang, 0, TAU);
            ctx.fill();
          }
          for (let i = 0; i < 7; i++) {
            const ang = h3(i, 21, 22) * TAU + t * 0.00005 * (1 + (i % 2));
            const rr = Math.sqrt(h3(i, 23, 24)) * R * 0.8;
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath(); ctx.ellipse(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, R * 0.25, R * 0.07, ang * 0.5, 0, TAU); ctx.fill();
          }
        }
      }

      // Light from the upper left, darkening towards the edge
      const sh = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.45, R * 0.1, cx, cy, R * 1.05);
      sh.addColorStop(0, 'rgba(255,255,255,0.12)');
      sh.addColorStop(0.6, 'rgba(0,0,0,0.25)');
      sh.addColorStop(1, 'rgba(0,0,0,0.9)');
      ctx.fillStyle = sh;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.restore();

      if (s.type !== 'star') {
        ctx.strokeStyle = hexA(s.base, 0.45);
        ctx.lineWidth = R * 0.05;
        ctx.beginPath(); ctx.arc(cx, cy, R * 1.01, 0, TAU); ctx.stroke();
      }
      if (s.rings) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.25);
        ctx.scale(1, 0.3);
        const rings = [[1.25, 1.42, 'rgba(220,200,150,0.6)'], [1.48, 1.72, 'rgba(240,225,180,0.5)'], [1.8, 2.05, 'rgba(200,180,130,0.4)']];
        for (const [r0, r1, col] of rings) {
          ctx.strokeStyle = col;
          ctx.lineWidth = R * (r1 - r0);
          ctx.beginPath(); ctx.arc(0, 0, R * (r0 + r1) / 2, 0, TAU); ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawVisitOverlay(t) {
      const a = clamp((t - visitView.t0) / 700, 0, 1);
      const v = visitView.v;
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(0,0,0,${0.92 * a})`;
      ctx.fillRect(0, 0, W, H);
      const R = Math.min(W, H) * 0.26;
      const cx = W / 2, cy = H / 2 - R * 0.25;
      ctx.globalAlpha = a;
      drawPlanetSkin(cx, cy, R, v.skin, t);
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 22px "Audiowide", "Sora", sans-serif';
      ctx.fillText(v.name, cx, cy + R + 44);
      ctx.fillStyle = '#c8c8c8';
      ctx.font = '500 13px "Sora", system-ui, sans-serif';
      ctx.fillText(fmtKm(v.km) + ' ' + v.from, cx, cy + R + 68);
      ctx.fillStyle = '#7d7d7d';
      ctx.font = '12px "Sora", system-ui, sans-serif';
      ctx.fillText('Tap anywhere to return to the galaxy', cx, cy + R + 92);
      ctx.globalAlpha = 1;
    }

    /* ---------- Camera helpers ---------- */
    function scale() { return U * zoom; }

    function toScreen(x, y) {
      const s = scale();
      return { x: W / 2 + (x - camX) * s, y: H / 2 + (y - camY) * s };
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      U = Math.min(W, H) * 0.92;
      if (!zoomReady) {
        // Fit the galaxy and its neighbours (radius about 4.4 world units) inside the shorter side
        INIT_ZOOM = Math.min(0.3, (0.45 * Math.min(W, H)) / (9.0 * U));
        zoom = INIT_ZOOM;
        zoomReady = true;
      }
    }

    function zoomAt(px, py, factor) {
      const old = scale();
      const wx = camX + (px - W / 2) / old;
      const wy = camY + (py - H / 2) / old;
      zoom = clamp(zoom * factor, ZMIN, ZMAX);
      const s = scale();
      camX = wx - (px - W / 2) / s;
      camY = wy - (py - H / 2) / s;
    }

    function zoomBy(f) { zoomAt(W / 2, H / 2, f); }
    function resetView() { zoom = INIT_ZOOM; camX = 0; camY = 0; }

    // Clan view: fly straight to a closer galaxy view where the clan crests are clear
    // and the glowing (heated) asteroid belt starts to appear at the edges.
    function focusClanView() {
      flight = null; visitView = null;
      const base = (W / 2) / (0.92 * Math.min(W, H) * 2.8);   // ~2.8 world units visible across half the width
      const z = clamp(base, 0.25, 0.4);
      startReturn({ x: 0, y: 0, z }, performance.now());
    }

    // 0 = galaxy stars, 1 = crest rings, 2 = full family webs
    function levelOfDetail() {
      const cpx = CREST_R * scale();
      return cpx < 3.2 ? 0 : cpx < 9 ? 1 : 2;
    }

    function computePositions(t) {
      for (let i = 0; i < FAMILIES; i++) {
        const f = fams[i];
        const th = f.theta0 + t * 0.000012 / (0.15 + f.r);
        pos[2 * i] = Math.cos(th) * f.r + Math.sin(t * 0.0004 + f.phase) * 0.0015;
        pos[2 * i + 1] = Math.sin(th) * f.r * 0.62 + Math.cos(t * 0.0005 + f.phase) * 0.0015;
      }
    }

    function findNode(px, py) {
      if (levelOfDetail() === 0) return -1;
      const reach = CREST_R * scale() + 10;
      let best = -1, bestD = Infinity;
      for (let i = 0; i < FAMILIES; i++) {
        const s = toScreen(pos[2 * i], pos[2 * i + 1]);
        const d = Math.hypot(s.x - px, s.y - py);
        if (d < reach && d < bestD) { bestD = d; best = i; }
      }
      return best;
    }

    /* ---------- Clans in the galaxy ---------- */
    const CLAN_MIN = 0.035;
    let hoverClan = -1;
    function clanR() { return CREST_R; }

    function findClan(px, py) {
      if (!clanRegistry.length || alphaFor('clan') < 0.05) return -1;
      // Generous tap area around each crest so it is easy to hit with a finger
      const reach = Math.max(clanR() * scale() + 12, 34);
      let best = -1, bestD = Infinity;
      for (let i = 0; i < clanRegistry.length; i++) {
        const k = clanRegistry[i];
        const s = toScreen(k.x, k.y);
        const d = Math.hypot(s.x - px, s.y - py);
        if (d < reach && d < bestD) { bestD = d; best = i; }
      }
      return best;
    }

    function showClanTip(i) {
      const k = clanRegistry[i];
      const sp = toScreen(k.x, k.y);
      tip.textContent = k.name + ' clan';
      tip.style.left = sp.x + 'px';
      tip.style.top = sp.y + 'px';
      tip.classList.add('show');
    }

    /* ---------- Drawing ---------- */
    function draw(t) {
      if (lastT === null) lastT = t;
      const dt = Math.min(50, t - lastT) / 1000;
      lastT = t;

      // Arrow keys pan the camera; Shift moves faster
      if (held.size) {
        const sp = (shiftHeld ? 1400 : 520) * dt / scale();
        let dx = 0, dy = 0;
        if (held.has('ArrowLeft')) dx -= 1;
        if (held.has('ArrowRight')) dx += 1;
        if (held.has('ArrowUp')) dy -= 1;
        if (held.has('ArrowDown')) dy += 1;
        camX += dx * sp;
        camY += dy * sp;
      }

      updateFlight(t);
      computePositions(t);
      const lod = levelOfDetail();
      const s = scale();
      const PX = 1 / s;                 // one CSS pixel in world units
      const hw = W / 2 / s, hh = H / 2 / s;
      const fade = Math.max(0.55, clamp((0.7 - zoom) / 0.45, 0, 1));   // outer objects fade in as you zoom out
      const inView = (x, y, r) => Math.abs(x - camX) < hw + r && Math.abs(y - camY) < hh + r;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - camX * s), dpr * (H / 2 - camY * s));

      // Background stars
      ctx.fillStyle = '#ffffff';
      const CELLW = Math.max(1.2, (2 * hw) / 40, (2 * hh) / 30);
      const gx0 = Math.floor((camX - hw) / CELLW), gx1 = Math.floor((camX + hw) / CELLW);
      const gy0 = Math.floor((camY - hh) / CELLW), gy1 = Math.floor((camY + hh) / CELLW);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gy = gy0; gy <= gy1; gy++) {
          for (let k = 0; k < 4; k++) {
            const x = (gx + hash(gx, gy, k * 4)) * CELLW;
            const y = (gy + hash(gx, gy, k * 4 + 1)) * CELLW;
            const hs = (0.4 + hash(gx, gy, k * 4 + 2) * 0.9) * PX * 0.5;
            ctx.globalAlpha = 0.2 + hash(gx, gy, k * 4 + 3) * 0.6;
            ctx.fillRect(x - hs, y - hs, hs * 2, hs * 2);
          }
        }
      }
      ctx.globalAlpha = 1;

      // Named galaxies around the home galaxy
      if (fade > 0.01) {
        for (const g of galaxies) {
          if (!inView(g.cx, g.cy, g.size * 1.5)) continue;
          const halo = ctx.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.size * 1.2);
          halo.addColorStop(0, hexA(g.arm, 0.12 * fade));
          halo.addColorStop(0.6, hexA(g.arm, 0.04 * fade));
          halo.addColorStop(1, hexA(g.arm, 0));
          ctx.fillStyle = halo;
          ctx.beginPath(); ctx.arc(g.cx, g.cy, g.size * 1.2, 0, TAU); ctx.fill();
          const gl = ctx.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.size * 0.5);
          gl.addColorStop(0, hexA(g.core, 0.5 * fade));
          gl.addColorStop(0.5, hexA(g.core, 0.14 * fade));
          gl.addColorStop(1, hexA(g.core, 0));
          ctx.fillStyle = gl;
          ctx.beginPath(); ctx.arc(g.cx, g.cy, g.size * 0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = hexA('#fffdf5', 0.6 * fade);
          ctx.beginPath(); ctx.arc(g.cx, g.cy, g.size * 0.12, 0, TAU); ctx.fill();
          const p = g.pts;
          const coreR2 = (g.size * 0.3) * (g.size * 0.3);
          for (let k = 0; k < p.length; k += 3) {
            const dx = p[k] - g.cx, dy = p[k + 1] - g.cy;
            ctx.fillStyle = dx * dx + dy * dy < coreR2 ? g.core : g.arm;
            ctx.globalAlpha = fade * p[k + 2] * 0.85;
            ctx.fillRect(p[k] - PX * 0.7, p[k + 1] - PX * 0.7, PX * 1.4, PX * 1.4);
          }
          ctx.globalAlpha = 1;
        }
      }

      // Sun, all eight planets and their moons, in their real colours: visible as you zoom in
      const pfSun = alphaFor('planet');
      if (pfSun > 0.01 && inView(SUN.x, SUN.y, 1.2)) {
        ctx.strokeStyle = `rgba(255,255,255,${0.12 * pfSun})`;
        ctx.lineWidth = PX * 0.8;
        for (const p of PLANETS) {
          ctx.beginPath(); ctx.arc(SUN.x, SUN.y, p.r, 0, TAU); ctx.stroke();
        }
        const sg = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, 0.08);
        sg.addColorStop(0, hexA('#ffcc66', 0.5 * pfSun));
        sg.addColorStop(1, hexA('#ffcc66', 0));
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(SUN.x, SUN.y, 0.08, 0, TAU); ctx.fill();
        ctx.globalAlpha = pfSun;
        ctx.fillStyle = SOLAR_SKIN.Sun.base;
        ctx.beginPath(); ctx.arc(SUN.x, SUN.y, 6 * PX, 0, TAU); ctx.fill();
        for (const p of PLANETS) {
          const pp = planetPos(p, t);
          // Earth keeps at least 7 CSS pixels in radius, so the photo stays visible on the home galaxy
          const pr = Math.max(p.size * PX * 0.9, p.name === 'Earth' ? 7 * PX : 0);
          if (p.name === 'Earth' && window.earthSprite) {
            ctx.drawImage(window.earthSprite, pp.x - pr, pp.y - pr, pr * 2, pr * 2);
          } else if (window.planetSprites && window.planetSprites[p.name]) {
            ctx.drawImage(window.planetSprites[p.name], pp.x - pr, pp.y - pr, pr * 2, pr * 2);
          } else {
            ctx.fillStyle = SOLAR_SKIN[p.name].base;
            ctx.beginPath(); ctx.arc(pp.x, pp.y, pr, 0, TAU); ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }

      // Moons: each with its own orbit around its planet
      const pfMoon = alphaFor('moon');
      if (pfMoon > 0.01) {
        for (const m of MOONS) {
          const pp = planetPos(PLANETS.find((p) => p.name === m.planet), t);
          if (!inView(pp.x, pp.y, 0.2)) continue;
          ctx.strokeStyle = `rgba(255,255,255,${0.12 * pfMoon})`;
          ctx.lineWidth = PX * 0.7;
          ctx.beginPath(); ctx.arc(pp.x, pp.y, m.r, 0, TAU); ctx.stroke();
          const mp = moonPos(m, t);
          ctx.globalAlpha = pfMoon;
          const mr = m.size * PX * 0.8;
          if (m.name === 'Moon' && window.moonSprite) {
            ctx.drawImage(window.moonSprite, mp.x - mr, mp.y - mr, mr * 2, mr * 2);
          } else {
            ctx.fillStyle = MOON_SKIN[m.name].base;
            ctx.beginPath(); ctx.arc(mp.x, mp.y, mr, 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }

      // Asteroids, comets, exoplanets, black holes, halos, clusters and satellite galaxies
      drawDeepSpace(t, PX, fade, inView);

      // Destiny core (centre of the home galaxy)
      const br = 0.5 + 0.5 * Math.sin(t * 0.0016);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.14);
      glow.addColorStop(0, 'rgba(255,255,255,0.35)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 0.14, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 9 * PX, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.2 + br * 0.25})`;
      ctx.lineWidth = PX;
      ctx.beginPath(); ctx.arc(0, 0, (16 + br * 6) * PX, 0, TAU); ctx.stroke();

      // Family webs
      for (let i = 0; i < FAMILIES; i++) {
        vis[i] = inView(pos[2 * i], pos[2 * i + 1], 0.05) ? 1 : 0;
      }

      if (lod === 0) {
        for (let i = 0; i < FAMILIES; i++) {
          if (!vis[i]) continue;
          const f = fams[i];
          ctx.fillStyle = `rgba(255,255,255,${0.4 + f.bright * 0.55})`;
          ctx.beginPath();
          ctx.arc(pos[2 * i], pos[2 * i + 1], (0.8 + f.bright * 1.2) * PX, 0, TAU);
          ctx.fill();
        }
      } else if (lod === 1) {
        ctx.lineWidth = PX;
        for (let i = 0; i < FAMILIES; i++) {
          if (!vis[i]) continue;
          const f = fams[i];
          const X = pos[2 * i], Y = pos[2 * i + 1];
          ctx.strokeStyle = `rgba(255,255,255,${0.5 + f.bright * 0.3})`;
          ctx.beginPath(); ctx.arc(X, Y, CREST_R, 0, TAU); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(X, Y, CREST_R * 0.35, 0, TAU); ctx.fill();
        }
      } else {
        ctx.lineCap = 'round';

        // Bonds between neighbouring families
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 0.9 * PX;
        ctx.beginPath();
        for (const [i, j, ph] of bonds) {
          if (!vis[i] && !vis[j]) continue;
          const ax = pos[2 * i], ay = pos[2 * i + 1], bx = pos[2 * j], by = pos[2 * j + 1];
          const dx = bx - ax, dy = by - ay;
          const len = Math.hypot(dx, dy) || 1;
          const sway = Math.sin(t * 0.0005 + ph) * 0.03;
          ctx.moveTo(ax, ay);
          ctx.quadraticCurveTo((ax + bx) / 2 - dy / len * sway, (ay + by) / 2 + dx / len * sway, bx, by);
        }
        ctx.stroke();

        // Threads from the destiny core to the nearest families
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        for (let i = 0; i < FAMILIES; i++) {
          if (!fams[i].toCore || !vis[i]) continue;
          ctx.moveTo(0, 0);
          ctx.lineTo(pos[2 * i], pos[2 * i + 1]);
        }
        ctx.stroke();

        // Signals along the bonds
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (const [i, j, ph] of bonds) {
          if (!vis[i] && !vis[j]) continue;
          const ax = pos[2 * i], ay = pos[2 * i + 1], bx = pos[2 * j], by = pos[2 * j + 1];
          const dx = bx - ax, dy = by - ay;
          const len = Math.hypot(dx, dy) || 1;
          const sway = Math.sin(t * 0.0005 + ph) * 0.03;
          const qx = (ax + bx) / 2 - dy / len * sway, qy = (ay + by) / 2 + dx / len * sway;
          const p = (t * 0.00009 + ph) % 1, q = 1 - p;
          ctx.beginPath();
          ctx.arc(q * q * ax + 2 * q * p * qx + p * p * bx, q * q * ay + 2 * q * p * qy + p * p * by, 1.5 * PX, 0, TAU);
          ctx.fill();
        }

        // Each visible family: its web, members and crest
        for (let i = 0; i < FAMILIES; i++) {
          if (!vis[i]) continue;
          const f = fams[i];
          const X = pos[2 * i], Y = pos[2 * i + 1];
          const m = f.members;

          for (let k = 0; k < m.length; k++) {
            const sway = Math.sin(t * 0.0009 + m[k].ph) * 0.0012;
            memBuf[2 * k] = X + m[k].ox + sway;
            memBuf[2 * k + 1] = Y + m[k].oy + sway * 0.8;
          }

          ctx.strokeStyle = 'rgba(255,255,255,0.26)';
          ctx.lineWidth = 1.1 * PX;
          ctx.beginPath();
          for (const [a, b] of f.localEdges) {
            const ax = a < 0 ? X : memBuf[2 * a], ay = a < 0 ? Y : memBuf[2 * a + 1];
            ctx.moveTo(ax, ay);
            ctx.lineTo(memBuf[2 * b], memBuf[2 * b + 1]);
          }
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          for (let k = 0; k < m.length; k++) {
            ctx.beginPath();
            ctx.arc(memBuf[2 * k], memBuf[2 * k + 1], (m[k].outer ? 4.2 : 3.4) * PX, 0, TAU);
            ctx.fill();
          }

          const breathe = 0.5 + 0.5 * Math.sin(t * 0.0016 + f.phase);
          drawCrystal(X, Y, CREST_R, f.crest, i === hoverFam, breathe, CREST_COLORS[f.crest]);
        }
      }

      // Clans added from the family trees: crests linked to the centre and to related clans
      const clanA = alphaFor('clan');
      if (clanRegistry.length && clanA > 0.01) {
        ctx.globalAlpha = clanA;
        const R = clanR();
        const find = (key) => clanRegistry.find((k) => k.key === key);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1.2 * PX;
        ctx.beginPath();
        for (const k of clanRegistry) { ctx.moveTo(0, 0); ctx.lineTo(k.x, k.y); }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1 * PX;
        ctx.beginPath();
        for (const pr of clanPairs.values()) {
          const A = find(pr.a), B = find(pr.b);
          if (!A || !B) continue;
          const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
          const dx = B.x - A.x, dy = B.y - A.y;
          const len = Math.hypot(dx, dy) || 1;
          const bow = 0.12 * len;
          ctx.moveTo(A.x, A.y);
          ctx.quadraticCurveTo(mx - dy / len * bow, my + dx / len * bow, B.x, B.y);
        }
        ctx.stroke();

        clanRegistry.forEach((k, i) => {
          if (lod === 0) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(k.x, k.y, 1.6 * PX, 0, TAU); ctx.fill();
          } else {
            const breathe = 0.5 + 0.5 * Math.sin(t * 0.0016 + i);
            drawCrystal(k.x, k.y, R, k.crest, i === hoverClan, breathe, CREST_COLORS[k.crest]);
          }
        });
      }

      ctx.globalAlpha = 1;

      // Labels, drawn in screen pixels
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      if (clanRegistry.length && alphaFor('clan') > 0.3) {
        ctx.font = '700 12px "Sora", system-ui, sans-serif';
        ctx.fillStyle = '#ffffff';
        const cr = clanR() * scale();
        for (const k of clanRegistry) {
          const sp = toScreen(k.x, k.y);
          ctx.fillText((k.localNames && k.localNames[lang]) || k.name, sp.x, sp.y + cr + 8);
        }
      }

      if (zoom >= 0.35 && fade > 0.2) {
        ctx.font = '600 11px "Sora", system-ui, sans-serif';
        ctx.fillStyle = `rgba(255,255,255,${0.85 * fade})`;
        for (const g of galaxies) {
          if (!g.name || !inView(g.cx, g.cy, g.size)) continue;
          const sp = toScreen(g.cx, g.cy - g.size - 0.02);
          ctx.fillText(g.name, sp.x, sp.y);
        }
      }

      drawVisitLabels(t);

      if (lod === 2 && CREST_R * s >= 26) {
        ctx.font = '600 11px "Sora", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        const cpx = CREST_R * s;
        for (let i = 0; i < FAMILIES; i++) {
          if (!vis[i]) continue;
          const sp = toScreen(pos[2 * i], pos[2 * i + 1]);
          ctx.fillText('Family ' + (i + 1), sp.x, sp.y + cpx * 1.3 + 6);
        }
      }
    }

    function showTip(i) {
      const sp = toScreen(pos[2 * i], pos[2 * i + 1]);
      tip.textContent = 'Family ' + (i + 1);
      tip.style.left = sp.x + 'px';
      tip.style.top = sp.y + 'px';
      tip.classList.add('show');
    }

    function updateHover(t) {
      hoverClan = findClan(pointer.x, pointer.y);
      hoverVisit = hoverClan >= 0 ? -1 : findVisit(pointer.x, pointer.y, t);
      hoverFam = hoverClan >= 0 || hoverVisit >= 0 ? -1 : findNode(pointer.x, pointer.y);
      canvas.style.cursor = hoverClan >= 0 || hoverVisit >= 0 || hoverFam >= 0 ? 'pointer' : 'default';
      if (hoverClan >= 0) showClanTip(hoverClan);
      else if (hoverVisit >= 0) showVisitTip(hoverVisit, t);
      else if (hoverFam >= 0) showTip(hoverFam);
      else tip.classList.remove('show');
    }

    function clearHover() { hoverFam = -1; hoverClan = -1; hoverVisit = -1; tip.classList.remove('show'); }

    function tapAt(x, y) {
      const tapNow = performance.now();
      if (tapNow - lastTapTime < 450 && Math.hypot(x - lastTapX, y - lastTapY) < 12) return;   // same tap already handled
      lastTapTime = tapNow; lastTapX = x; lastTapY = y;
      if (visitView) { const b = visitView.back; visitView = null; startReturn(b, performance.now()); return; }
      if (suppressTap) { suppressTap = false; return; }
      const ci = findClan(x, y);
      if (ci >= 0) { showGroupView('clan', clanRegistry[ci].name); return; }
      const now = performance.now();
      const vi = findVisit(x, y, now);
      if (vi >= 0) {
        const v = visitables[vi];
        startFlight(v, now);
        toast('Visiting ' + v.name + ' · ' + fmtKm(v.km) + ' ' + v.from);
        return;
      }
      const idx = findNode(x, y);
      if (idx < 0) return;
      showTip(idx);
      clearTimeout(tip._t);
      tip._t = setTimeout(() => tip.classList.remove('show'), 1600);
    }

    function isHidden() {
      return document.getElementById('homeScreen').classList.contains('hidden');
    }

    /* ---------- Input ---------- */
    canvas.addEventListener('wheel', (e) => {
      if (isHidden()) return;
      flight = null;
      visitView = null;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : 1;
      if (e.ctrlKey) {
        zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * unit * 0.01));
        return;
      }
      let dx = e.deltaX * unit, dy = e.deltaY * unit;
      if (e.shiftKey) { dx = (e.deltaY + e.deltaX) * unit; dy = 0; }
      camX += dx / scale();
      camY += dy / scale();
    }, { passive: false });

    canvas.addEventListener('dblclick', (e) => {
      if (isHidden()) return;
      zoomAt(e.clientX, e.clientY, 2.2);
    });

    canvas.addEventListener('pointerdown', (e) => {
      flight = null;
      visitView = null;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 1) {
        dragStart = { x: e.clientX, y: e.clientY, camX, camY, moved: false };
        suppressTap = false;
        tapCandidate = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
      } else if (touches.size === 2) {
        tapCandidate = null;
        const [a, b] = [...touches.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
        dragStart = null;
        suppressTap = true;
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinchDist);
        pinchDist = d;
        suppressTap = true;
      } else if (touches.size === 1 && dragStart) {
        const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
        if (Math.hypot(dx, dy) > 5) { dragStart.moved = true; if (tapCandidate) tapCandidate.moved = true; }
        if (dragStart.moved) {
          camX = dragStart.camX - dx / scale();
          camY = dragStart.camY - dy / scale();
          suppressTap = true;
        }
      }
    });

    function endPointer(e) {
      const tap = tapCandidate;
      tapCandidate = null;
      touches.delete(e.pointerId);
      if (tap && tap.id === e.pointerId && !tap.moved && touches.size === 0 && e.type === 'pointerup') {
        suppressTap = false;
        tapAt(tap.x, tap.y);
      }
      if (touches.size < 2) pinchDist = 0;
      if (touches.size === 0) {
        dragStart = null;
      } else if (touches.size === 1) {
        const p = [...touches.values()][0];
        dragStart = { x: p.x, y: p.y, camX, camY, moved: true };
      }
    }
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);

    window.addEventListener('keydown', (e) => {
      if (isHidden() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      flight = null;
      visitView = null;
      shiftHeld = e.shiftKey;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        held.add(e.key);
        e.preventDefault();
      } else if (e.key === '+' || e.key === '=') {
        zoomBy(1.25);
      } else if (e.key === '-' || e.key === '_') {
        zoomBy(0.8);
      } else if (e.key === '0') {
        resetView();
      }
    });
    window.addEventListener('keyup', (e) => {
      held.delete(e.key);
      shiftHeld = e.shiftKey;
    });

    return { resize, draw, updateHover, clearHover, tapAt, zoomBy, resetView, focusClanView };
  }

  /* =========================================================
     Wiring
     ========================================================= */
  const homeCanvas = document.getElementById('homeWeb');
  const tip = document.getElementById('tip');
  const homeBg = createHomeBg(homeCanvas, tip);
  window.__homeBg = homeBg;

  function renderCurrent(t) {
    homeBg.draw(t);
  }

  function loop(t) {
    if (mode === 'home' && pointer.active) homeBg.updateHover(t);
    renderCurrent(t);
    if (!reduceMotion) requestAnimationFrame(loop);
  }

  function resizeAll() {
    homeBg.resize();
    renderCurrent(0);
  }

  window.addEventListener('resize', resizeAll);
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
  });
  window.addEventListener('pointerleave', () => {
    pointer.active = false;
    homeBg.clearHover();
  });
  homeCanvas.addEventListener('click', (e) => homeBg.tapAt(e.clientX, e.clientY));

  function holdZoom(btn, factor) {
    let delay = null, repeat = null;
    const step = (f) => homeBg.zoomBy(f);
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      step(factor);
      delay = setTimeout(() => { repeat = setInterval(() => step(Math.pow(factor, 0.25)), 40); }, 250);
    });
    const end = () => { clearTimeout(delay); clearInterval(repeat); delay = repeat = null; };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointerleave', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('click', (e) => { if (e.detail === 0) step(factor); }); // keyboard activation
  }
  holdZoom(document.getElementById('zoomIn'), 1.12);
  holdZoom(document.getElementById('zoomOut'), 1 / 1.12);
  document.getElementById('zoomReset').addEventListener('click', () => homeBg.resetView());

  resizeAll();
  requestAnimationFrame(loop);

  /* ---------- Direct home entry (no login) ---------- */
  const homeScreen = document.getElementById('homeScreen');
  const hint = document.getElementById('hint');
  const addBtn = document.getElementById('addBtn');
  homeScreen.classList.remove('hidden');
  mode = 'home';
  hint.textContent = 'Drag to explore the galaxy. Ctrl + scroll or pinch to zoom between planets and deep space. Tap a planet or object to visit it. Tap a crest to open its family.';
  homeCanvas.classList.add('on');
  renderCurrent(performance.now());

  const projectScreen = document.getElementById('projectScreen');
  const projectGrid = document.getElementById('projectGrid');
  const emptyMsg = document.getElementById('emptyMsg');
  const projectModal = document.getElementById('projectModal');
  const projectForm = document.getElementById('projectForm');
  const projTitle = document.getElementById('projTitle');
  const projDesc = document.getElementById('projDesc');
  const projError = document.getElementById('projError');
  const PROJECTS_STORAGE_KEY = 'abd-family-web-projects-v1';
  // Multi-user Supabase cloud storage. Each authenticated user owns a private row;
  // database RLS enforces owner_id = auth.uid(). The legacy owner-only tables remain untouched.
  const ABD_OWNER_EMAIL = 'niyasabdullah927@gmail.com';
  const ABD_SUPABASE_URL = 'https://wfalfjckzfibvrvpnfhx.supabase.co';
  const ABD_SUPABASE_KEY = 'sb_publishable_xVFufGOMyk6f5PwWp4DnKA_IuN7DVmL';
  const abdSupabase = window.supabase.createClient(ABD_SUPABASE_URL, ABD_SUPABASE_KEY);
  let abdCloudReady = false;
  let abdCloudUser = null;
  let abdCloudSaveTimer = null;
  let abdCloudBusy = false;
  let abdGoogleOtpVerifiedSessionId = '';
  let abdGoogleOtpChallengeSessionId = '';
  let abdGoogleOtpStartingSessionId = '';
  function abdSerializeProjects() {
    return projects.map((project) => ({
      title: project.title, desc: project.desc, date: project.date, saved: !!project.saved,
      version: '2.2', childNumbersV21: !!project.childNumbersV21,
      tree: project.tree ? {
        nextId: project.tree.nextId,
        people: (project.tree.people || []).map(({ img, ...person }) => person)
      } : null
    }));
  }
  function abdCloudStatus(message, isError = false) {
    const el = document.getElementById('abdCloudStatus');
    if (el) { el.textContent = message; el.classList.toggle('error', !!isError); }
  }
  function abdShowGate(message = '') {
    const gate = document.getElementById('abdCloudGate');
    if (gate) gate.classList.remove('hidden');
    abdCloudStatus(message || 'Sign in with your email to access your private projects.');
  }
  function abdHideGate() {
    const gate = document.getElementById('abdCloudGate');
    if (gate) gate.classList.add('hidden');
  }
  async function abdSyncFromCloud(user) {
    if (abdCloudBusy) return;
    abdCloudBusy = true;
    try {
      abdCloudStatus('Loading your private projects…');
      const { data: cloudRow, error: readError } = await abdSupabase
        .from('user_family_projects').select('projects').eq('owner_id', user.id).maybeSingle();
      if (readError) throw readError;
      if (!cloudRow) {
        let initialProjects = [];
        // Migrate the original owner's legacy cloud/local data once. Other accounts start empty.
        if ((user.email || '').toLowerCase() === ABD_OWNER_EMAIL) {
          const { data: legacyRow, error: legacyError } = await abdSupabase
            .from('family_web_data').select('projects').eq('id', 'primary').maybeSingle();
          if (legacyError) throw legacyError;
          if (legacyRow && Array.isArray(legacyRow.projects) && legacyRow.projects.length) {
            initialProjects = legacyRow.projects;
          } else {
            initialProjects = abdSerializeProjects();
          }
          if (initialProjects.length) {
            await abdSupabase.from('family_web_backups').insert({
              snapshot: { projects: initialProjects, reason: 'before-multi-user-migration' },
              created_by: user.id
            }).then(({ error }) => { if (error) throw error; });
          }
        }
        const { error: insertError } = await abdSupabase.from('user_family_projects').insert({
          owner_id: user.id, projects: initialProjects
        });
        if (insertError) throw insertError;
        projects.splice(0, projects.length, ...initialProjects);
        abdCloudStatus(initialProjects.length ? 'Your existing projects were safely migrated.' : 'Your private workspace is ready. Create your first project.');
      } else {
        const remote = Array.isArray(cloudRow.projects) ? cloudRow.projects : [];
        remote.forEach(migrateProject);
        projects.splice(0, projects.length, ...remote);
        projects.forEach(restoreProjectImages);
        abdCloudStatus('Signed in. Your private projects are loaded.');
      }
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(abdSerializeProjects()));
      abdCloudUser = user;
      abdCloudReady = true;
      const displayName = user.user_metadata?.full_name || user.user_metadata?.name || (user.email || 'Family member').split('@')[0];
      const shown = document.getElementById('profileShownName'); if (shown) shown.textContent = displayName;
      const loginBtn = document.getElementById('sideLoginBtn'); if (loginBtn) loginBtn.querySelector('span').textContent = 'Account';
      renderProjects();
      // After cloud OTP verification, enter the authenticated app directly.
      document.getElementById('authHost')?.classList.add('hidden');
      abdHideGate();
    } catch (error) {
      console.error('Supabase connection error:', error);
      abdCloudStatus(error.message || 'Could not connect to the cloud. Please try again.', true);
    } finally {
      abdCloudBusy = false;
    }
  }
  async function abdSaveToCloud() {
    if (!abdCloudReady || !abdCloudUser) return;
    const { error } = await abdSupabase.from('user_family_projects').upsert({
      owner_id: abdCloudUser.id, projects: abdSerializeProjects(), updated_at: new Date().toISOString()
    }, { onConflict: 'owner_id' });
    if (error) {
      console.error('Cloud save failed:', error);
      abdCloudStatus('Cloud save failed. Your local copy is still saved; check your connection.', true);
    } else {
      abdCloudStatus('Your changes are synced privately.');
    }
  }
  function abdQueueCloudSave() {
    if (!abdCloudReady) return;
    clearTimeout(abdCloudSaveTimer);
    abdCloudSaveTimer = setTimeout(abdSaveToCloud, 650);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('abdCloudLoginForm');
    const email = document.getElementById('abdCloudEmail');
    const submit = document.getElementById('abdCloudSubmit');
    const otpStep = document.getElementById('abdCloudOtpStep');
    const emailStep = document.getElementById('abdCloudEmailStep');
    const otpInput = document.getElementById('abdCloudOtp');
    const otpEmail = document.getElementById('abdCloudOtpEmail');
    const verify = document.getElementById('abdCloudVerify');
    const resend = document.getElementById('abdCloudResend');
    const changeEmail = document.getElementById('abdCloudChangeEmail');
    const signOut = document.getElementById('abdCloudSignOut');
    document.addEventListener('abd:show-cloud-gate', () => abdShowGate('Sign in with your email to access your private projects.'));
    document.addEventListener('abd:sign-out-cloud', async () => { await abdSupabase.auth.signOut(); });
    let pendingCloudEmail = '';
    async function sendCloudOtp() {
      const address = (email?.value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) {
        abdCloudStatus('Enter a valid email address to continue.', true); return;
      }
      submit.disabled = true;
      abdCloudStatus('Sending your 6-digit verification code…');
      try {
        const { error } = await abdSupabase.auth.signInWithOtp({
          email: address, options: { shouldCreateUser: true }
        });
        if (error) throw error;
        pendingCloudEmail = address;
        otpEmail.textContent = address;
        otpInput.value = '';
        emailStep.hidden = true;
        otpStep.hidden = false;
        otpInput.focus();
        abdCloudStatus('Code sent. Enter it here to verify your email and open your projects.');
      } catch (error) {
        abdCloudStatus(error.message || 'Could not send the verification code. Please try again.', true);
      } finally { submit.disabled = false; }
    }
    if (form) form.addEventListener('submit', (event) => { event.preventDefault(); sendCloudOtp(); });
    if (verify) verify.addEventListener('click', async () => {
      const token = (otpInput.value || '').replace(/\D/g, '').slice(0, 6);
      if (token.length !== 6) { abdCloudStatus('Enter all 6 digits from the email.', true); return; }
      verify.disabled = true;
      abdCloudStatus('Verifying your code…');
      try {
        const { data, error } = await abdSupabase.auth.verifyOtp({
          email: pendingCloudEmail, token, type: 'email'
        });
        if (error) throw error;
        if (data?.user) await abdSyncFromCloud(data.user);
      } catch (error) {
        abdCloudStatus(error.message || 'That code could not be verified. Check it and try again.', true);
      } finally { verify.disabled = false; }
    });
    if (resend) resend.addEventListener('click', sendCloudOtp);
    if (changeEmail) changeEmail.addEventListener('click', () => {
      otpStep.hidden = true; emailStep.hidden = false; otpInput.value = '';
      abdCloudStatus('Enter the email address you want to use.');
    });
    if (otpInput) otpInput.addEventListener('input', () => { otpInput.value = otpInput.value.replace(/\D/g, '').slice(0, 6); });
    if (signOut) signOut.addEventListener('click', async () => {
      await abdSupabase.auth.signOut();
      abdCloudReady = false; abdCloudUser = null;
      projects.splice(0, projects.length);
      renderProjects();
      abdShowGate('You are signed out. Sign in with your own email to continue.');
    });
    function abdGetJwtSessionId(session) {
      try {
        const token = session?.access_token || '';
        const part = token.split('.')[1];
        if (!part) return '';
        const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(atob(normalized + '='.repeat((4 - normalized.length % 4) % 4)));
        return typeof payload.session_id === 'string' ? payload.session_id : '';
      } catch (_) { return ''; }
    }
    function abdIsGoogleUser(user) {
      const providers = Array.isArray(user?.app_metadata?.providers) ? user.app_metadata.providers : [];
      return providers.includes('google') || user?.app_metadata?.provider === 'google';
    }
    async function abdHandleAuthenticatedSession(session) {
      const user = session?.user;
      if (!user) return;
      if (!abdIsGoogleUser(user)) {
        abdGoogleOtpChallengeSessionId = '';
        await abdSyncFromCloud(user);
        return;
      }
      const sessionId = abdGetJwtSessionId(session);
      if (!sessionId) {
        abdCloudStatus('Could not identify this Google login session. Please sign in again.', true);
        return;
      }
      if (abdGoogleOtpVerifiedSessionId === sessionId) {
        await abdSyncFromCloud(user);
        return;
      }
      // A page refresh should keep a previously verified Supabase session verified.
      const { data: priorVerification, error: priorVerificationError } = await abdSupabase
        .from('otp_verified_sessions').select('session_id').eq('session_id', sessionId).maybeSingle();
      if (!priorVerificationError && priorVerification?.session_id === sessionId) {
        abdGoogleOtpVerifiedSessionId = sessionId;
        await abdSyncFromCloud(user);
        return;
      }
      if (abdGoogleOtpChallengeSessionId === sessionId) {
        document.dispatchEvent(new CustomEvent('abd:google-otp-required', { detail: { email: user.email || '' } }));
        return;
      }
      if (abdGoogleOtpStartingSessionId === sessionId) return;
      abdGoogleOtpStartingSessionId = sessionId;
      abdCloudStatus('Sending a secure sign-in code to your Google email…');
      try {
        const { data, error } = await abdSupabase.functions.invoke('google-email-otp', { body: { action: 'send' } });
        if (error) throw error;
        if (!data?.ok) throw new Error(data?.error || 'Could not send the verification code.');
        abdGoogleOtpChallengeSessionId = sessionId;
        document.dispatchEvent(new CustomEvent('abd:google-otp-required', { detail: { email: data.email || user.email || '' } }));
        abdCloudStatus('A 6-digit code has been sent to your Google email.');
      } catch (error) {
        console.error('Google email OTP send failed:', error);
        document.dispatchEvent(new CustomEvent('abd:google-otp-error', { detail: { email: user.email || '', message: error.message || 'Could not send the verification code.' } }));
        abdCloudStatus(error.message || 'Could not send the verification code. Please try again.', true);
      } finally {
        abdGoogleOtpStartingSessionId = '';
      }
    }
    abdSupabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) setTimeout(() => abdHandleAuthenticatedSession(session), 0);
      else {
        abdCloudReady = false; abdCloudUser = null;
        abdGoogleOtpVerifiedSessionId = '';
        abdGoogleOtpChallengeSessionId = '';
        // Visitors remain in guest mode; authentication is opened only from Profile.
      }
    });
    abdSupabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) abdHandleAuthenticatedSession(data.session);
      // No session: keep the globe/project experience available as Guest.
    });
  });
  // Projects saved by older versions are brought up to v2.1: child numbers must be 1 to 10, anything else is removed
  function migrateProject(project) {
    if (!project || !project.tree || !Array.isArray(project.tree.people)) return;
    const people = project.tree.people;
    const byId = new Map(people.map((q) => [q.id, q]));
    people.forEach((person) => {
      (person.links || []).forEach((l) => {
        if (l.order !== undefined && !(Number.isInteger(l.order) && l.order >= 1 && l.order <= 10)) delete l.order;
      });
    });
    if (project.childNumbersV21) return;
    // One-time: number existing children under each parent in the order they were added (1 to 10)
    people.forEach((parent) => {
      const kids = people.filter((c) => c !== parent && (c.links || []).some((l) => l.id === parent.id && l.rel === 'Child'));
      kids.slice(0, 10).forEach((c, i) => {
        const link = c.links.find((l) => l.id === parent.id && l.rel === 'Child');
        if (link && link.order === undefined) link.order = i + 1;
      });
    });
    // The same number shows on the other parent's thread too
    const spouseIdsOf = (q) => people.filter((o) => o.id !== q.id && (
      (q.links || []).some((l) => l.id === o.id && l.rel === 'Spouse') ||
      (o.links || []).some((l) => l.id === q.id && l.rel === 'Spouse'))).map((o) => o.id);
    people.forEach((child) => {
      (child.links || []).forEach((l) => {
        if (l.rel !== 'Child' || !l.order) return;
        const par = byId.get(l.id);
        if (!par) return;
        spouseIdsOf(par).forEach((sid) => {
          const other = child.links.find((m) => m.id === sid && m.rel === 'Child');
          if (other && !other.order) other.order = l.order;
        });
      });
    });
    project.childNumbersV21 = true;
  }
  function loadProjects() {
    try {
      const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(parsed) ? parsed : [];
      list.forEach(migrateProject);
      return list;
    } catch (err) { console.warn('Could not load saved projects', err); return []; }
  }
  const projects = loadProjects();
  function persistProjects() {
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(abdSerializeProjects()));
      abdQueueCloudSave();
    } catch (err) {
      console.error('Project save failed', err);
      toast('Could not save locally. Check browser storage space.');
    }
  }
  // Rebuild image objects from the saved photo data when a project is opened.
  function restoreProjectImages(project) {
    if (!project.tree || !Array.isArray(project.tree.people)) return;
    project.tree.people.forEach((person) => {
      if (person.photo && !person.img) {
        const im = new Image();
        im.onload = () => { person.img = im; };
        im.src = person.photo;
      }
    });
  }

  let openMenu = -1;

  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2000);
  }

  function menuItem(label, fn, danger) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'menu-item' + (danger ? ' danger' : '');
    b.textContent = label;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      openMenu = -1;
      fn();
    });
    return b;
  }

  function saveProject(i) {
    projects[i].saved = true;
    persistProjects();
    renderProjects();
    toast('Project saved');
  }

  function deleteProject(i) {
    const p = projects[i];
    if (!p) return;
    askConfirm('Delete project?', '"' + p.title + '" and all its people will be removed.', () => {
      const index = projects.indexOf(p);
      if (index < 0) return;
      projects.splice(index, 1);
      rebuildClanRegistry();
      rebuildPairs();
      safePersist();
      renderProjects();
      toast('Project deleted');
    });
  }

  const ARTIFACT_URL = "https://claude.ai/artifact/AF3EGuF7rs1tzPCUSkMyJ4";

  async function getDb() {
    try {
      return window.claude ? await window.claude.use('db') : null;
    } catch (e) {
      return null;
    }
  }

  async function shareLink(link, title) {
    if (navigator.share) {
      try {
        await navigator.share({ title, url: link });
        toast('Shared');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      toast('Link copied. Anyone signed in can open it.');
    } catch (err) {
      toast('Link: ' + link);
    }
  }

  // Portable read-only sharing: project data travels inside the URL fragment.
  // Viewers do not need an account or access to the owner's browser storage.
  // Shorter link: short field names and defaults left out; the same URL-safe base64 as before
  function compactShare(d) {
    const o = { f: 'a', t: d.title || '' };
    if (d.description) o.d = d.description;
    o.p = (d.people || []).map((q) => {
      const row = [q.id, q.first || '', q.last || '', q.clan || '',
        q.gender === 'male' ? 'm' : q.gender === 'female' ? 'f' : '',
        q.status === 'deceased' ? 'd' : 'l', q.isMe ? 1 : 0];
      const links = (q.links || []).map((l) => [l.id, l.rel]);
      if (links.length) row.push(links);
      return row;
    });
    return o;
  }
  function expandShare(o) {
    return {
      format: 'abd-family-web-shared', version: 1, title: o.t || '', description: o.d || '',
      people: (o.p || []).map((r) => ({
        id: r[0], first: r[1] || '', last: r[2] || '', clan: r[3] || '',
        gender: r[4] === 'm' ? 'male' : r[4] === 'f' ? 'female' : '',
        status: r[5] === 'd' ? 'deceased' : 'living', isMe: !!r[6],
        links: (r[7] || []).map((l) => ({ id: l[0], rel: l[1] }))
      }))
    };
  }
  function encodeShortShare(data) {
    const bytes = new TextEncoder().encode(JSON.stringify(compactShare(data)));
    let binary = '';
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function encodeShareData(data) {
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    let binary = '';
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  async function shareProject(i, showOnly) {
    const p = projects[i];
    const shareData = {
      format: 'abd-family-web-shared',
      version: 1,
      title: p.title,
      description: p.desc || '',
      people: (p.tree && Array.isArray(p.tree.people) ? p.tree.people : []).map((q) => ({
        id: q.id, first: q.first || '', last: q.last || '', clan: q.clan || '',
        gender: q.gender || '', status: q.status || 'living', isMe: !!q.isMe,
        links: (q.links || []).map((l) => ({ id: l.id, rel: l.rel }))
      }))
    };

    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.protocol !== 'http:') {
      toast('Host this website online first to create a public HTTPS link.');
      return;
    }

    const link = location.origin + location.pathname + '#s=' + encodeShortShare(shareData);
    if (showOnly) { showShareScreen(p.title, link); return; }
    await shareLink(link, p.title);
  }

  function renderProjects() {
    projectGrid.textContent = '';
    emptyMsg.style.display = projects.length ? 'none' : 'block';
    projects.forEach((p, i) => {
      const isOpen = openMenu === i;
      const card = document.createElement('article');
      card.className = 'project-card' + (isOpen ? ' menu-open' : '');

      const top = document.createElement('div');
      top.className = 'card-top';

      const h = document.createElement('h3');
      h.textContent = p.title;

      const wrap = document.createElement('div');
      wrap.className = 'menu-wrap';

      const dots = document.createElement('button');
      dots.type = 'button';
      dots.className = 'dots-btn';
      dots.textContent = '⋮';
      dots.setAttribute('aria-label', 'Project options');
      dots.setAttribute('aria-expanded', String(isOpen));
      dots.addEventListener('click', (e) => {
        e.stopPropagation();
        openMenu = isOpen ? -1 : i;
        renderProjects();
      });

      const menu = document.createElement('div');
      menu.className = 'menu' + (isOpen ? '' : ' hidden');
      menu.addEventListener('click', (e) => e.stopPropagation());
      menu.append(
        menuItem('Rename', () => openRename(i)),
        menuItem('Save', () => saveProject(i)),
        menuItem('Share', () => shareProject(i)),
        menuItem('Settings', () => { renderProjects(); showSettings(p); }),
        menuItem('Delete', () => deleteProject(i), true)
      );

      wrap.append(dots, menu);
      top.append(h, wrap);

      const d = document.createElement('p');
      d.textContent = p.desc || 'No description yet.';

      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = 'Project ' + (i + 1) + ' · ' + p.date;
      if (p.saved) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'Saved';
        meta.append(badge);
      }

      const cv = document.createElement('button');
      cv.type = 'button';
      cv.className = 'white-clay';
      cv.style.marginTop = '12px';
      cv.textContent = 'Clan view';
      cv.addEventListener('click', (e) => { e.stopPropagation(); pgFrom = 'projects'; openProjectGalaxy(p); });
      card.append(top, d, meta, cv);
      card.addEventListener('click', () => openTree(p));
      projectGrid.append(card);
    });
  }

  function openProjectModal() {
    projectForm.reset();
    projError.textContent = '';
    projectModal.classList.remove('hidden');
    setTimeout(() => projTitle.focus(), 50);
  }

  function closeProjectModal() {
    projectModal.classList.add('hidden');
  }

  function showProjects() {
    homeScreen.classList.add('hidden');
    projectScreen.classList.remove('hidden');
    projectScreen.scrollTop = 0;
    renderProjects();
  }

  function backToHome() {
    closeProjectModal();
    projectScreen.classList.add('hidden');
    homeScreen.classList.remove('hidden');
  }

  projectForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = projTitle.value.trim();
    if (!title) {
      projError.textContent = 'Please enter a project title.';
      projTitle.focus();
      return;
    }
    projects.push({ title, desc: projDesc.value.trim(), date: new Date().toLocaleDateString(), tree: null });
    persistProjects();
    closeProjectModal();
    openTree(projects[projects.length - 1]);
  });

  /* ----- Family tree logic ----- */
  /* ----- Languages for the family web ----- */
  const LANGS = [
    { code: 'en', name: 'English' },
    { code: 'ta', name: 'தமிழ்' },
    { code: 'ml', name: 'മലയാളം' },
    { code: 'ar', name: 'العربية' },
    { code: 'hi', name: 'हिन्दी' },
    { code: 'ja', name: '日本語' },
    { code: 'zh', name: '中文 (普通话)' }
  ];
  const I18N = {
    en: { rel_Father: 'Father', rel_Mother: 'Mother', rel_Sibling: 'Sibling', rel_Friend: 'Friend', rel_Spouse: 'Spouse', rel_Child: 'Child', rel_Other: 'Other',
      male: 'Male', female: 'Female', living: 'Living', deceased: 'Deceased', clan: 'clan', born: 'Born', me: 'me',
      addRelative: 'Add relative', modify: 'Modify', deleteBtn: 'Delete', close: 'Close', addPerson: '+ Add person', back: 'Back',
      language: 'Language', thread: 'thread', threads: 'threads',
      hint_full: 'Drag to move people or look around. Pinch to zoom. Tap for details.',
      hint_empty: 'Add yourself (me) to start your family web.' },
    ta: { rel_Father: 'அப்பா', rel_Mother: 'அம்மா', rel_Sibling: 'உடன்பிறப்பு', rel_Friend: 'நண்பர்', rel_Spouse: 'வாழ்க்கைத் துணை', rel_Child: 'குழந்தை', rel_Other: 'மற்றவை',
      male: 'ஆண்', female: 'பெண்', living: 'உயிருடன்', deceased: 'மறைந்தவர்', clan: 'வம்சம்', born: 'பிறப்பு', me: 'நான்',
      addRelative: 'உறவினரைச் சேர்', modify: 'திருத்து', deleteBtn: 'நீக்கு', close: 'மூடு', addPerson: '+ நபரைச் சேர்', back: 'பின்',
      language: 'மொழி', thread: 'இணைப்பு', threads: 'இணைப்புகள்',
      hint_full: 'ஒருவரை இழுத்து நகர்த்தலாம். பின்னணியை இழுத்து சுற்றிப் பார்க்கலாம். ஸ்க்ரோல் அல்லது பிஞ்ச் செய்து பெரிதாக்கலாம். விவரம் காண தட்டவும்.',
      hint_empty: 'உங்கள் குடும்ப வலையைத் தொடங்க உங்களைச் (நான்) சேர்க்கவும்.' },
    ml: { rel_Father: 'അച്ഛൻ', rel_Mother: 'അമ്മ', rel_Sibling: 'സഹോദരൻ/സഹോദരി', rel_Friend: 'സുഹൃത്ത്', rel_Spouse: 'ജീവിതപങ്കാളി', rel_Child: 'മകൻ/മകൾ', rel_Other: 'മറ്റുള്ളവ',
      male: 'പുരുഷൻ', female: 'സ്ത്രീ', living: 'ജീവിച്ചിരിക്കുന്നു', deceased: 'മരിച്ചു', clan: 'കുലം', born: 'ജനനം', me: 'ഞാൻ',
      addRelative: 'ബന്ധുവിനെ ചേർക്കുക', modify: 'മാറ്റുക', deleteBtn: 'ഇല്ലാതാക്കുക', close: 'അടയ്ക്കുക', addPerson: '+ ആളെ ചേർക്കുക', back: 'തിരികെ',
      language: 'ഭാഷ', thread: 'ബന്ധം', threads: 'ബന്ധങ്ങൾ',
      hint_full: 'ഒരാളെ വലിച്ചു നീക്കാം. പശ്ചാത്തലം വലിച്ചു ചുറ്റും നോക്കാം. സ്ക്രോൾ അല്ലെങ്കിൽ പിഞ്ച് ചെയ്ത് സൂം ചെയ്യാം. വിവരങ്ങൾ കാണാൻ തൊടുക.',
      hint_empty: 'കുടുംബ വല തുടങ്ങാൻ നിങ്ങളെ (ഞാൻ) ചേർക്കുക.' },
    ar: { rel_Father: 'الأب', rel_Mother: 'الأم', rel_Sibling: 'أخ/أخت', rel_Friend: 'صديق', rel_Spouse: 'زوج/زوجة', rel_Child: 'ابن/ابنة', rel_Other: 'أخرى',
      male: 'ذكر', female: 'أنثى', living: 'على قيد الحياة', deceased: 'متوفى', clan: 'عشيرة', born: 'تاريخ الميلاد', me: 'أنا',
      addRelative: 'إضافة قريب', modify: 'تعديل', deleteBtn: 'حذف', close: 'إغلاق', addPerson: '+ إضافة شخص', back: 'رجوع',
      language: 'اللغة', thread: 'رابط', threads: 'روابط',
      hint_full: 'اسحب الشخص لتحريكه، أو اسحب الخلفية للتجول. قرّب بالتمرير أو بالقرص. اضغط على الشخص لعرض التفاصيل.',
      hint_empty: 'أضف نفسك (أنا) لبدء شبكة العائلة.' },
    hi: { rel_Father: 'पिता', rel_Mother: 'माता', rel_Sibling: 'भाई/बहन', rel_Friend: 'मित्र', rel_Spouse: 'जीवनसाथी', rel_Child: 'संतान', rel_Other: 'अन्य',
      male: 'पुरुष', female: 'महिला', living: 'जीवित', deceased: 'मृत', clan: 'कुल', born: 'जन्म', me: 'मैं',
      addRelative: 'रिश्तेदार जोड़ें', modify: 'बदलें', deleteBtn: 'हटाएं', close: 'बंद करें', addPerson: '+ व्यक्ति जोड़ें', back: 'वापस',
      language: 'भाषा', thread: 'कड़ी', threads: 'कड़ियाँ',
      hint_full: 'किसी व्यक्ति को खींचकर हिलाएँ, या पृष्ठभूमि खींचकर देखें। स्क्रोल या पिंच करके ज़ूम करें। विवरण के लिए टैप करें।',
      hint_empty: 'अपनी पारिवारिक कड़ी शुरू करने के लिए खुद को (मैं) जोड़ें।' },
    ja: { rel_Father: '父', rel_Mother: '母', rel_Sibling: '兄弟姉妹', rel_Friend: '友人', rel_Spouse: '配偶者', rel_Child: '子', rel_Other: 'その他',
      male: '男性', female: '女性', living: '存命', deceased: '死去', clan: '一族', born: '生年月日', me: '自分',
      addRelative: '親族を追加', modify: '編集', deleteBtn: '削除', close: '閉じる', addPerson: '+ 人物を追加', back: '戻る',
      language: '言語', thread: '関係', threads: '関係',
      hint_full: '人物をドラッグして移動、背景をドラッグして見回せます。スクロールまたはピンチで拡大縮小。タップで詳細を表示します。',
      hint_empty: '家系図を始めるために、自分（me）を追加してください。' },
    zh: { rel_Father: '父亲', rel_Mother: '母亲', rel_Sibling: '兄弟姐妹', rel_Friend: '朋友', rel_Spouse: '配偶', rel_Child: '子女', rel_Other: '其他',
      male: '男', female: '女', living: '在世', deceased: '已故', clan: '宗族', born: '出生', me: '我',
      addRelative: '添加亲属', modify: '修改', deleteBtn: '删除', close: '关闭', addPerson: '+ 添加成员', back: '返回',
      language: '语言', thread: '关系线', threads: '关系线',
      hint_full: '拖动人物可移动，拖动背景可环视。滚动或捏合可缩放。点击人物查看详情。',
      hint_empty: '添加你自己（我）开始你的家族网络。' }
  };
  let lang = 'en';
  const T = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
  const TR_REL = (rel) => {
    const k = 'rel_' + rel;
    return (I18N[lang] && I18N[lang][k]) || I18N.en[k] ? T(k) : rel;
  };

  const OTHER_LANGS = LANGS.filter((l) => l.code !== 'en');
  function personName(p) {
    return (p.localNames && p.localNames[lang]) || (p.first + ' ' + p.last);
  }
  function clanName(name) {
    const c = clanRegistry.find((k) => k.key === String(name || '').trim().toLowerCase());
    return (c && c.localNames && c.localNames[lang]) || name;
  }
  function collectLocalNames() {
    const out = {};
    OTHER_LANGS.forEach((l) => {
      const v = (document.getElementById('lnName_' + l.code) || {}).value;
      if (v && v.trim()) out[l.code] = v.trim();
    });
    return out;
  }
  function collectClanLocal() {
    const out = {};
    OTHER_LANGS.forEach((l) => {
      const v = (document.getElementById('lnClan_' + l.code) || {}).value;
      if (v && v.trim()) out[l.code] = v.trim();
    });
    return out;
  }
  function applyClanLocal(clan) {
    if (!clan) return;
    const loc = collectClanLocal();
    if (Object.keys(loc).length) clan.localNames = Object.assign({}, clan.localNames || {}, loc);
  }
  // One row per language in the add-person form: person name and clan name
  function buildLocalNameRows() {
    const box = document.getElementById('localNameRows');
    if (!box) return;
    OTHER_LANGS.forEach((l) => {
      const row = document.createElement('div');
      row.className = 'local-name-row';
      const tag = document.createElement('span');
      tag.className = 'local-tag';
      tag.textContent = l.name;
      const n = document.createElement('input');
      n.className = 'input';
      n.id = 'lnName_' + l.code;
      n.type = 'text';
      n.placeholder = 'Name';
      n.autocomplete = 'off';
      const c = document.createElement('input');
      c.className = 'input';
      c.id = 'lnClan_' + l.code;
      c.type = 'text';
      c.placeholder = 'Clan';
      c.autocomplete = 'off';
      row.append(tag, n, c);
      box.append(row);
    });
  }

  const CLANS = ['Moon', 'Thunder', 'Sun', 'Blade', 'Flame', 'Gem', 'Crown', 'Eye', 'Feather'];
  const NODE_R = 30;
  const RELATIONS = ['Father', 'Mother', 'Sibling', 'Friend', 'Spouse', 'Child', 'Other'];
  const treeScreen = document.getElementById('treeScreen');
  const treeCanvas = document.getElementById('treeCanvas');
  const tctx = treeCanvas.getContext('2d');
  const treeTitle = document.getElementById('treeTitle');
  const treeHint = document.getElementById('treeHint');
  const personCard = document.getElementById('personCard');
  const personModal = document.getElementById('personModal');
  const personForm = document.getElementById('personForm');
  const pFirst = document.getElementById('pFirst');
  const pLast = document.getElementById('pLast');
  const pDob = document.getElementById('pDob');
const pDeath = document.getElementById('pDeath');
const pBio = document.getElementById('pBio');
const pMarriage = document.getElementById('pMarriage');
  const pClan = document.getElementById('pClan');
  const pLinks = document.getElementById('pLinks');
  const linkGroup = document.getElementById('linkGroup');
  const pPreview = document.getElementById('pPreview');
  const pPlaceholder = document.getElementById('pPlaceholder');
  const pError = document.getElementById('pError');
  const pModalTitle = document.getElementById('pModalTitle');
  const pGalleryInput = document.getElementById('pGalleryInput');
  const pFileInput = document.getElementById('pFileInput');
  const clanList = document.getElementById('clanList');

  CLANS.forEach((c) => {
    const o = document.createElement('option');
    o.value = c;
    o.textContent = c + ' clan';
    pClan.append(o);
  });

  buildLocalNameRows();
  let treeProject = null;
  let pendingPhoto = null;
  let pendingIsMe = false;
  let editingPersonId = null;
  let selectedId = null;
  const tv = { W: 0, H: 0, dpr: 1, zoom: 1, camX: 0, camY: 0 };
  const ttouches = new Map();
  let tPinch = 0;
  let tDrag = null;       // { kind: 'node' | 'pan', ... }
  let tMoved = false;

  function people() { return treeProject ? treeProject.tree.people : []; }
  function personById(id) { return people().find((p) => p.id === id); }

  function treeResize() {
    tv.dpr = Math.min(window.devicePixelRatio || 1, 2);
    tv.W = window.innerWidth;
    tv.H = window.innerHeight;
    treeCanvas.width = tv.W * tv.dpr;
    treeCanvas.height = tv.H * tv.dpr;
  }
  window.addEventListener('resize', treeResize);

  function toWorld(sx, sy) {
    return { x: (sx - tv.W / 2) / tv.zoom + tv.camX, y: (sy - tv.H / 2) / tv.zoom + tv.camY };
  }

  function zoomTreeAt(px, py, factor) {
    const before = toWorld(px, py);
    tv.zoom = Math.min(4, Math.max(0.06, tv.zoom * factor));
    tv.camX = before.x - (px - tv.W / 2) / tv.zoom;
    tv.camY = before.y - (py - tv.H / 2) / tv.zoom;
  }

  function personAt(sx, sy) {
    const w = toWorld(sx, sy);
    const list = people();
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (Math.hypot(w.x - p.x, w.y - p.y) < NODE_R + 8 / tv.zoom) return p;
    }
    return null;
  }

  // Place a new person near the first person they connect to, away from others
  function layoutNew(links) {
    if (!links.length) return { x: 0, y: 0 };
    const base = personById(links[0].id);
    let a = Math.hypot(base.x, base.y) < 1
      ? Math.random() * Math.PI * 2
      : Math.atan2(base.y, base.x) + (Math.random() - 0.5) * 1.6;
    const d = 160 + Math.random() * 40;
    let x = base.x + Math.cos(a) * d, y = base.y + Math.sin(a) * d;
    for (let k = 0; k < 24; k++) {
      if (!people().some((q) => Math.hypot(q.x - x, q.y - y) < NODE_R * 3.2)) break;
      a += 0.45;
      x = base.x + Math.cos(a) * d;
      y = base.y + Math.sin(a) * d;
    }
    return { x, y };
  }

  /* ----- Auto family links: spouses share their children -----
     A link on a person means "this person is <rel> of that person".
     Child of P:  child.links has { id: P, rel: 'Child' }   Parent of Q: parent.links has { id: Q, rel: 'Father' | 'Mother' } */
  function linkedAny(a, b) {
    return a.links.some((l) => l.id === b.id) || b.links.some((l) => l.id === a.id);
  }
  function spousesOf(x) {
    return people().filter((q) => q.id !== x.id && (
      x.links.some((l) => l.id === q.id && l.rel === 'Spouse') ||
      q.links.some((l) => l.id === x.id && l.rel === 'Spouse')));
  }
  function parentsOf(x) {
    return people().filter((q) => q.id !== x.id && (
      x.links.some((l) => l.id === q.id && l.rel === 'Child') ||
      q.links.some((l) => l.id === x.id && (l.rel === 'Father' || l.rel === 'Mother'))));
  }
  function childrenOf(x) {
    return people().filter((q) => q.id !== x.id && parentsOf(q).some((pp) => pp.id === x.id));
  }
  // A child's number under one parent is shown on the other parent's thread too (same child, same number)
  function syncChildOrders(child) {
    const ordered = child.links.find((l) => l.rel === 'Child' && l.order);
    if (!ordered) return;
    const par = personById(ordered.id);
    if (!par) return;
    const spouseIds = spousesOf(par).map((s) => s.id);
    child.links.forEach((l) => {
      if (l.rel === 'Child' && !l.order && spouseIds.includes(l.id)) l.order = ordered.order;
    });
  }
  // Run after a person is added or modified. Returns the people whose links changed.
  function autoSpouseChildren(x) {
    const changed = new Set();
    const addChild = (child, parent) => {
      if (!child || !parent || child.id === parent.id || linkedAny(child, parent)) return;
      child.links.push({ id: parent.id, rel: 'Child' });
      changed.add(child);
    };
    // x is a child: it is also the child of its parent's spouse (only when that parent has one spouse)
    parentsOf(x).forEach((par) => {
      const sp = spousesOf(par);
      if (sp.length === 1) addChild(x, sp[0]);
    });
    // x is a parent: its children are also children of x's spouse (only when x has one spouse)
    const mySp = spousesOf(x);
    if (mySp.length === 1) childrenOf(x).forEach((c) => addChild(c, mySp[0]));
    // x has a spouse: children with only one parent so far get the other partner as their second parent
    mySp.forEach((sp) => {
      childrenOf(x).forEach((c) => { if (parentsOf(c).length === 1) addChild(c, sp); });
      childrenOf(sp).forEach((c) => { if (parentsOf(c).length === 1) addChild(c, x); });
    });
    changed.delete(x);
    return [...changed];
  }

  function applyTreeLabels() {
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('treeBackBtn', T('back'));
    set('addPersonBtn', T('addPerson'));
    set('pcAddRelative', T('addRelative'));
    set('pcDelete', T('deleteBtn'));
    set('pcModify', T('modify'));
    set('pcClose', T('close'));
    document.getElementById('langBtn').setAttribute('aria-label', T('language'));
    treeHint.textContent = people().length ? T('hint_full') : T('hint_empty');
  }

  function updateTreeHint() {
    if (isViewOnly()) { treeHint.textContent = READ_ONLY_HINT; return; }
    applyTreeLabels();
  }

  function legacyTreeHint() {
    treeHint.textContent = people().length
      ? 'Drag to move people or look around. Pinch to zoom. Tap for details.'
      : 'Add yourself (me) to start your family web.';
  }

  function titleCaseWords(value) {
    return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase().replace(/(^|[\s'-])([\p{L}])/gu, (_, sep, ch) => sep + ch.toLocaleUpperCase());
  }

  function buildPersonLinkRows(personBeingEdited = null, onlyPerson = null, presetRel = null) {
    pLinks.textContent = '';
    (onlyPerson ? [onlyPerson] : people().filter(p => !personBeingEdited || p.id !== personBeingEdited.id)).forEach((p) => {
      const row = document.createElement('div');
      row.className = 'link-row';
      const cb = document.createElement('input');
      cb.type = 'checkbox'; cb.value = p.id;
      const oldLink = personBeingEdited?.links?.find(l => l.id === p.id);
      cb.checked = oldLink ? true : (onlyPerson ? true : (!personBeingEdited && p.isMe));
      const who = document.createElement('span');
      who.className = 'who';
      who.textContent = p.first + ' ' + p.last + (p.isMe ? ' (me)' : '');
      const sel = document.createElement('select');
      sel.className = 'rel-select';
      sel.setAttribute('aria-label', 'Relation to ' + p.first);
      RELATIONS.forEach((r) => { const o = document.createElement('option'); o.value = r; o.textContent = TR_REL(r); sel.append(o); });
      const txt = document.createElement('input');
      txt.type = 'text'; txt.className = 'input rel-text';
      txt.placeholder = 'Describe the relation (e.g. Cousin, Uncle, Godparent)'; txt.maxLength = 40;
      const isCustom = oldLink && !RELATIONS.includes(oldLink.rel);
      sel.value = isCustom ? 'Other' : (oldLink?.rel || presetRel || 'Friend');
      txt.value = isCustom ? oldLink.rel : '';
      txt.classList.toggle('is-hidden', sel.value !== 'Other');
      sel.addEventListener('change', () => txt.classList.toggle('is-hidden', sel.value !== 'Other'));
      row.append(cb, who, sel, txt); pLinks.append(row);
    });
  }

  let pendingChildLink = null;   // { parentId, order } chosen in the Child 1-10 popup
  function openPersonModal(isMe, personBeingEdited = null, onlyPerson = null, presetRel = null) {
    editingPersonId = personBeingEdited ? personBeingEdited.id : null;
    pendingIsMe = personBeingEdited ? !!personBeingEdited.isMe : isMe;
    pendingPhoto = null;
    personForm.reset();
    pPreview.src = '';
    pPreview.classList.add('is-hidden');
    pPlaceholder.classList.remove('is-hidden');
    pError.textContent = '';
    clanList.textContent = '';
    clanRegistry.forEach((c) => { const o = document.createElement('option'); o.value = c.name; clanList.append(o); });
    pModalTitle.textContent = personBeingEdited ? 'Modify person' : (onlyPerson ? 'Add relative of ' + onlyPerson.first : (isMe ? 'Add yourself (me)' : 'Add family or friend'));
    linkGroup.classList.toggle('is-hidden', pendingIsMe && !personBeingEdited);
    buildPersonLinkRows(personBeingEdited, onlyPerson, presetRel);
    if (personBeingEdited) {
      pFirst.value = personBeingEdited.first;
      pLast.value = personBeingEdited.last;
      pDob.value = personBeingEdited.dob || '';
      pDeath.value = personBeingEdited.death || '';
      pBio.value = personBeingEdited.bio || '';
      pMarriage.value = personBeingEdited.marriageDate || '';
      const clanRec = clanRegistry.find((k) => k.key === String(personBeingEdited.clan || '').toLowerCase());
      OTHER_LANGS.forEach((l) => {
        const pn = document.getElementById('lnName_' + l.code), pc = document.getElementById('lnClan_' + l.code);
        if (pn) pn.value = (personBeingEdited.localNames || {})[l.code] || '';
        if (pc) pc.value = (clanRec && clanRec.localNames && clanRec.localNames[l.code]) || '';
      });
      pClan.value = personBeingEdited.clan;
      const gender = personForm.querySelector('input[name="gender"][value="' + personBeingEdited.gender + '"]');
      const status = personForm.querySelector('input[name="status"][value="' + personBeingEdited.status + '"]');
      if (gender) gender.checked = true;
      if (status) status.checked = true;
      if (personBeingEdited.photo) { pPreview.src = personBeingEdited.photo; pPreview.classList.remove('is-hidden'); pPlaceholder.classList.add('is-hidden'); }
    }
    personModal.classList.remove('hidden');
    setTimeout(() => pFirst.focus(), 50);
  }

  function closePersonModal() {
    pendingChildLink = null;
    personModal.classList.add('hidden');
  }

  function setPhoto(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      pendingPhoto = String(reader.result || '');
      pPreview.src = pendingPhoto;
      pPreview.classList.remove('is-hidden');
      pPlaceholder.classList.add('is-hidden');
    };
    reader.onerror = () => { pError.textContent = 'Could not read this photo. Please try another file.'; };
    reader.readAsDataURL(file);
  }

  pGalleryInput.addEventListener('change', (e) => setPhoto(e.target.files[0]));
  pFileInput.addEventListener('change', (e) => setPhoto(e.target.files[0]));
  document.getElementById('galleryBtn').addEventListener('click', () => { pGalleryInput.value = ''; pGalleryInput.click(); });
  document.getElementById('fileBtn').addEventListener('click', () => { pFileInput.value = ''; pFileInput.click(); });
  document.getElementById('pCancel').addEventListener('click', () => { editingPersonId = null; closePersonModal(); });
  pLinks.addEventListener('change', () => linkGroup.classList.remove('needs-link'));
  [pFirst, pLast, pClan].forEach(input => input.addEventListener('input', () => { const a = input.selectionStart, b = input.selectionEnd; input.value = titleCaseWords(input.value); try { input.setSelectionRange(a, b); } catch (_) {} }));
  personModal.addEventListener('click', (e) => { if (e.target === personModal) closePersonModal(); });

  personForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const first = titleCaseWords(pFirst.value);
    const last = titleCaseWords(pLast.value);
    const clan = titleCaseWords(pClan.value);
    const gender = personForm.elements.gender.value;
    const status = personForm.elements.status.value;
    const dob = pDob.value || '';
    const death = pDeath.value || '';
    const bio = pBio.value.trim();
    const today = new Date().toISOString().slice(0, 10);
    if (dob && dob > today) { pError.textContent = 'Date of birth cannot be in the future.'; return; }
    if (death && death > today) { pError.textContent = 'Date of death cannot be in the future.'; return; }
    const marriageDate = pMarriage.value || '';
    if (marriageDate && marriageDate > today) { pError.textContent = 'Marriage date cannot be in the future.'; return; }
    if (dob && death && death < dob) { pError.textContent = 'Date of death cannot be before the date of birth.'; return; }
    const rows = [...pLinks.querySelectorAll('.link-row')].filter(r => r.querySelector('input[type=checkbox]').checked);
    if (rows.some(r => r.querySelector('select').value === 'Other' && !r.querySelector('.rel-text').value.trim())) {
      pError.textContent = 'Describe the "Other" relation in the text box.'; return;
    }
    const oldLinks = (editingPersonId !== null && personById(editingPersonId)) ? personById(editingPersonId).links : [];
    const links = rows.map(r => {
      const id = Number(r.querySelector('input[type=checkbox]').value);
      const rel = r.querySelector('select').value === 'Other' ? r.querySelector('.rel-text').value.trim() : r.querySelector('select').value;
      const link = { id, rel };
      const kept = oldLinks.find(l => l.id === id && l.rel === rel && l.order);
      if (kept) link.order = kept.order;
      if (pendingChildLink && pendingChildLink.parentId === id && rel === 'Child') link.order = pendingChildLink.order;
      return link;
    });
    if (!first || !last) { pError.textContent = 'Please enter the first and last name.'; return; }
    if (!clan) { pError.textContent = 'Please type a clan name.'; return; }
    if (!gender) { pError.textContent = 'Please choose male or female.'; return; }
    if (!status) { pError.textContent = 'Please choose living or deceased.'; return; }
    const otherPeople = people().some((q) => !editingPersonId || q.id !== editingPersonId);
    if (otherPeople && !links.length) {
      pError.textContent = 'Connection is required: tick at least one family member or friend and choose their relation.';
      linkGroup.classList.add('needs-link');
      linkGroup.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const t = treeProject.tree;
    const editing = editingPersonId !== null ? personById(editingPersonId) : null;
    if (editing) {
      editing.first = first; editing.last = last; editing.clan = clan;
      editing.gender = gender; editing.status = status; editing.dob = dob; editing.links = links;
      editing.death = death; editing.bio = bio; editing.marriageDate = marriageDate;
      editing.localNames = collectLocalNames();
      editing.clanLocalNames = collectClanLocal();
      const linksBefore = editing.links.length;
      const autoEdited = autoSpouseChildren(editing);
      syncChildOrders(editing);
      const autoSelf = editing.links.length - linksBefore;
      if (pendingPhoto) editing.photo = pendingPhoto;
      if (pendingPhoto) { editing.img = null; const im = new Image(); im.onload = () => { editing.img = im; }; im.src = pendingPhoto; }
      else if (editing.photo && !editing.img) { const im = new Image(); im.onload = () => { editing.img = im; }; im.src = editing.photo; }
      rebuildClanRegistry();
      applyClanLocal(clanRegistry.find((k) => k.key === clan.toLowerCase()));
      persistProjects(); histPush();
      selectedId = editing.id;
      closePersonModal(); updateTreeHint(); showPersonCard(editing);
      toast(autoEdited.length || autoSelf > 0 ? 'Person updated. Spouse and children linked automatically' : 'Person details updated');
      editingPersonId = null;
      return;
    }

    const pos = pendingIsMe ? {x:0,y:0} : layoutNew(links);
    const person = { id:t.nextId++, first, last, clan, gender, status, dob, death, bio, marriageDate, localNames: collectLocalNames(), clanLocalNames: collectClanLocal(), photo:pendingPhoto, img:null, x:pos.x, y:pos.y, links, isMe:pendingIsMe };
    if (pendingPhoto) { const im = new Image(); im.onload = () => { person.img = im; }; im.src = pendingPhoto; }
    t.people.push(person);
    const before = person.links.length;
    const autoChanged = autoSpouseChildren(person);
    syncChildOrders(person);
    const autoAdded = (person.links.length - before) + autoChanged.length;
    const reg = registerClan(clan, person, treeProject);
    person.clan = reg.clan.name;
    applyClanLocal(reg.clan);
    recordClanPairs(person, treeProject);
    autoChanged.forEach((q) => recordClanPairs(q, treeProject));
    persistProjects(); histPush();
    selectedId = person.id; closePersonModal(); updateTreeHint();
    if (autoAdded > 0) { toast('Spouse and children linked automatically (' + autoAdded + ' thread' + (autoAdded > 1 ? 's' : '') + ' added)'); return; }
    toast(reg.isNew ? 'Clan "' + reg.clan.name + '" added to the galaxy' : (pendingIsMe ? 'You are the first thread of the web' : 'Connected to the web'));
  });

  const INVERSE_REL = { Father: 'Child', Mother: 'Child', Child: 'Parent', Spouse: 'Spouse', Sibling: 'Sibling', Friend: 'Friend', Other: 'Other' };
  const ordinal = (n) => {
    const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || 'th');
  };

  // Everyone related to this person, labelled from this person's point of view
  function relativesOf(p) {
    const out = [];
    people().forEach((q) => {
      q.links.forEach((l) => {
        if (l.id === p.id) out.push({ label: TR_REL(l.rel), rel: l.rel, person: q }); // q is l.rel of p
      });
    });
    p.links.forEach((l) => {
      const q = personById(l.id);
      if (q) {
        // A parent is shown as Father or Mother, by their gender
        const inv = l.rel === 'Child' ? (q.gender === 'female' ? 'Mother' : 'Father') : (INVERSE_REL[l.rel] || l.rel);
        out.push({ label: TR_REL(inv), rel: inv, person: q }); // p is l.rel of q
      }
    });
    const count = {};
    out.forEach((r) => { count[r.rel] = (count[r.rel] || 0) + 1; });
    const seen = {};
    return out.map((r) => {
      seen[r.rel] = (seen[r.rel] || 0) + 1;
      const num = count[r.rel] > 1 ? ordinal(seen[r.rel]) + ' ' : '';
      return { label: num + r.label, name: personName(r.person), id: r.person.id, rel: r.rel };
    });
  }

  // Numbers repeated relations: "1st spouse", "2nd spouse"
  function numbered(list) {
    const total = {}, seen = {};
    list.forEach((r) => { total[r.label] = (total[r.label] || 0) + 1; });
    return list.map((r) => {
      seen[r.label] = (seen[r.label] || 0) + 1;
      return { label: total[r.label] > 1 ? ordinal(seen[r.label]) + ' ' + r.label : r.label, name: r.name };
    });
  }

  // Linked by: people who connected to this person, with the relation they chose
  // Connected to: people this person connected to, with the relation from this person's side
  function linkGroups(p) {
    const linkedBy = [], connectedTo = [];
    people().forEach((q) => {
      q.links.forEach((l) => {
        if (l.id === p.id) linkedBy.push({ label: TR_REL(l.rel), name: personName(q) });
      });
    });
    p.links.forEach((l) => {
      const q = personById(l.id);
      if (q) connectedTo.push({ label: TR_REL(INVERSE_REL[l.rel] || l.rel), name: personName(q) });
    });
    return { linkedBy, connectedTo };
  }

  function showPersonCard(p) {
    const connections = p.links.length + people().filter((q) => q.links.some((l) => l.id === p.id)).length;
    const relList = document.getElementById('pcRelList');
    relList.textContent = '';
    const addRow = (label, name) => {
      const row = document.createElement('div');
      row.className = 'pc-rel-row';
      const lab = document.createElement('span');
      lab.className = 'pc-rel-label';
      lab.textContent = label;
      const nm = document.createElement('span');
      nm.className = 'pc-rel-name';
      nm.textContent = name;
      row.append(lab, nm);
      relList.append(row);
    };
    const rels = relativesOf(p);
    if (!rels.length) {
      const none = document.createElement('p');
      none.className = 'pc-rel-empty';
      none.textContent = 'No relatives connected yet.';
      relList.append(none);
    }
    // Father, Mother, Spouse, Child, Sibling, then the rest
    const rank = { Father: 0, Mother: 1, Spouse: 2, Child: 3, Sibling: 4, Friend: 5, Other: 6, Parent: 0 };
    rels.slice().sort((a, b) => (rank[a.rel] ?? 6) - (rank[b.rel] ?? 6))
      .forEach((r) => addRow(r.label, r.name));
    document.getElementById('pcName').textContent = personName(p) + (p.isMe ? ' (' + T('me') + ')' : '');
    document.getElementById('pcInfo').textContent =
      clanName(p.clan) + ' ' + T('clan') + ' · ' + (p.gender === 'male' ? T('male') : T('female')) + ' · ' +
      (p.status === 'deceased' ? T('deceased') : T('living')) + ' · ' +
      connections + ' ' + (connections === 1 ? T('thread') : T('threads'));
    const pcBio = document.getElementById('pcBio');
    if (pcBio) pcBio.textContent = p.bio || '';
    const pcPhoto = document.getElementById('pcPhoto');
    if (pcPhoto) {
      pcPhoto.textContent = '';
      if (p.photo) {
        const im = document.createElement('img');
        im.src = p.photo; im.alt = '';
        pcPhoto.appendChild(im);
      } else {
        const ini = document.createElement('span');
        ini.className = 'pc-photo-ini';
        ini.textContent = (((p.first || '')[0] || '') + ((p.last || '')[0] || '')).toUpperCase() || '?';
        pcPhoto.appendChild(ini);
      }
    }
    const pcEvents = document.getElementById('pcEvents');
    if (pcEvents) {
      pcEvents.textContent = '';
      const add = (t) => { const li = document.createElement('li'); li.textContent = t; pcEvents.appendChild(li); };
      if (p.dob) add('Born ' + p.dob);
      if (p.death) add('Died ' + p.death);
      (p.links || []).forEach((l) => {
        if (l.rel !== 'Spouse') return;
        const other = personById(l.id);
        if (!other) return;
        const d = p.marriageDate || other.marriageDate || '';
        add('Married ' + personName(other) + (d ? ' on ' + d : ' (date not recorded)'));
      });
    }
    personCard.classList.add('show');
  }

  document.getElementById('pcClose').addEventListener('click', () => personCard.classList.remove('show'));
  // Relation popup: Parents, Spouse, Child, Sibling; each opens the add relative form
  const relPickModal = document.getElementById('relPickModal');
  const RELATIVE_CHOICES = [
    { label: 'Parents', rel: 'Father' },
    { label: TR_REL('Spouse'), rel: 'Spouse' },
    { label: TR_REL('Child'), rel: 'Child' },
    { label: TR_REL('Sibling'), rel: 'Sibling' },
    { label: TR_REL('Friend'), rel: 'Friend' }
  ];
  function openRelPick(p) {
    const list = document.getElementById('relPickList');
    list.textContent = '';
    RELATIVE_CHOICES.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'white-clay';
      b.style.width = '100%';
      b.textContent = c.label;
      b.addEventListener('click', () => {
        relPickModal.classList.add('hidden');
        personCard.classList.remove('show');
        if (c.rel === 'Child') { openChildOrder(p); return; }
        openPersonModal(false, null, p, c.rel);
      });
      list.append(b);
    });
    relPickModal.classList.remove('hidden');
  }
  // Child: first pick which child number this is for the parent, then the add form opens
  const childOrderModal = document.getElementById('childOrderModal');
  function openChildOrder(p) {
    document.getElementById('childOrderTitle').textContent = 'Which child of ' + p.first + '?';
    const grid = document.getElementById('childOrderList');
    grid.textContent = '';
    for (let n = 1; n <= 10; n++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'white-clay';
      b.textContent = 'Child ' + n;
      b.addEventListener('click', () => {
        childOrderModal.classList.add('hidden');
        pendingChildLink = { parentId: p.id, order: n };
        openPersonModal(false, null, p, 'Child');
      });
      grid.append(b);
    }
    childOrderModal.classList.remove('hidden');
  }
  document.getElementById('childOrderClose').addEventListener('click', () => childOrderModal.classList.add('hidden'));
  document.getElementById('relPickClose').addEventListener('click', () => relPickModal.classList.add('hidden'));
  relPickModal.addEventListener('click', (e) => { if (e.target === relPickModal) relPickModal.classList.add('hidden'); });
  document.getElementById('pcAddRelative').addEventListener('click', () => {
    const p = personById(selectedId);
    if (p) openRelPick(p);
  });
  document.getElementById('pcModify').addEventListener('click', () => { const p = personById(selectedId); if (p) { personCard.classList.remove('show'); openPersonModal(false, p); } });
  document.getElementById('addPersonBtn').addEventListener('click', () => openPersonModal(people().length === 0));
  document.getElementById('treeBackBtn').addEventListener('click', closeTree);
  document.getElementById('arrangeBtn').addEventListener('click', arrangeTree);
  document.getElementById('restoreLayoutBtn').addEventListener('click', restoreTreeLayout);

  // ---- Family history: events by year, birth and marriage records, generations
  const histPeople = () => (treeProject && treeProject.tree ? treeProject.tree.people : []);
  const histById = (id) => histPeople().find((q) => String(q.id) === String(id));
  function histParents(p) {
    const set = new Set();
    histPeople().forEach((q) => (q.links || []).forEach((l) => {
      if (String(l.id) === String(p.id) && l.rel === 'Child') set.add(String(q.id));
    }));
    (p.links || []).forEach((l) => { if (l.rel === 'Father' || l.rel === 'Mother' || l.rel === 'Parent') set.add(String(l.id)); });
    return [...set].map(histById).filter(Boolean);
  }
  function histGenerations() {
    const gen = new Map(), visiting = new Set();
    const g = (p) => {
      const key = String(p.id);
      if (gen.has(key)) return gen.get(key);
      if (visiting.has(key)) return 0;
      visiting.add(key);
      const parents = histParents(p);
      const v = parents.length ? 1 + Math.max(...parents.map(g)) : 0;
      visiting.delete(key); gen.set(key, v);
      return v;
    };
    histPeople().forEach(g);
    return gen;
  }
  function histMarriages() {
    const out = [], seen = new Set();
    histPeople().forEach((p) => (p.links || []).forEach((l) => {
      if (l.rel !== 'Spouse') return;
      const other = histById(l.id);
      if (!other) return;
      const key = [String(p.id), String(other.id)].sort().join('|');
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ a: p, b: other, date: p.marriageDate || other.marriageDate || '' });
    }));
    return out;
  }
  function histEvents() {
    const ev = [];
    histPeople().forEach((p) => {
      if (p.dob) ev.push({ date: p.dob, kind: 'birth', text: personName(p) + ' was born' });
      if (p.death) ev.push({ date: p.death, kind: 'death', text: personName(p) + ' passed away' });
    });
    return ev.sort((x, y) => x.date.localeCompare(y.date));
  }
  const histEl = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  };
  function renderHistory() {
    const evBox = document.getElementById('histEvents');
    evBox.textContent = '';
    document.getElementById('histTitle').textContent = treeProject ? (treeProject.title || 'Family history') : 'Family history';
    if (!treeProject || !histPeople().length) {
      const msg = !treeProject
        ? 'Open a project first, then tap Family history.'
        : 'No people in this project yet. Add people with their dates to build the history.';
      evBox.appendChild(histEl('p', 'hist-empty', msg));
      return;
    }
    // 1. Family events by year
    const events = histEvents();
    if (!events.length) evBox.appendChild(histEl('p', 'hist-empty', 'No dated events yet. Add birth, death or marriage dates to fill the timeline.'));
    let lastYear = null, list = null;
    events.forEach((e) => {
      const y = e.date.slice(0, 4);
      if (y !== lastYear) {
        evBox.appendChild(histEl('h3', 'hist-year', y));
        list = histEl('ul', 'hist-list');
        evBox.appendChild(list);
        lastYear = y;
      }
      list.appendChild(histEl('li', 'hist-item hist-' + e.kind, e.text));
    });
  }
  function openHistory() {
    document.getElementById('treeScreen').classList.add('hidden');
    document.getElementById('historyScreen').classList.remove('hidden');
    renderHistory();
  }
  document.getElementById('historyBackBtn').addEventListener('click', () => {
    document.getElementById('historyScreen').classList.add('hidden');
    document.getElementById('treeScreen').classList.remove('hidden');
  });

  // Shared links open the tree read-only (view, pan, zoom, tap for details; no editing)
  let treeReadOnly = false;
  const READ_ONLY_HINT = 'View only. Drag the background to look around. Scroll or pinch to zoom. Tap someone to see their details.';
  // View-only button: the user can look at the tree but not edit it
  let treeViewMode = false;
  const isViewOnly = () => treeReadOnly || treeViewMode;
  function setViewMode(on) {
    treeViewMode = on;
    document.body.classList.toggle('tree-readonly', on || treeReadOnly);
    const b = document.getElementById('viewBtn');
    if (b) {
      b.setAttribute('aria-pressed', String(on));
      b.title = on ? 'View only is on (tap to edit)' : 'View only';
      b.setAttribute('aria-label', b.title);
    }
    updateTreeHint();
  }
  document.getElementById('viewBtn').addEventListener('click', () => setViewMode(!treeViewMode));

  function openTree(p) {
    if (!treeReadOnly) setViewMode(false);
    treeProject = p;
    setRestoreUI();
    restoreProjectImages(p);
    if (!p.tree) p.tree = { people: [], nextId: 1 };
    histReset(); exitFocus();
    treeTitle.textContent = p.title;
    projectScreen.classList.add('hidden');
    treeScreen.classList.remove('hidden');
    treeResize();
    tv.zoom = 1; tv.camX = 0; tv.camY = 0;
    if (p.tree.people.length > 1) fitTreeView();
    selectedId = null;
    personCard.classList.remove('show');
    updateTreeHint();
    if (!p.tree.people.length) openPersonModal(true);
  }

  function leaveSharedTree() {
    treeReadOnly = false;
    document.body.classList.remove('tree-readonly');
    document.body.classList.remove('tree-shared');
    exitFocus(); closePersonModal();
    personCard.classList.remove('show');
    treeScreen.classList.add('hidden');
    history.replaceState(null, '', location.pathname + location.search);
    homeScreen.classList.remove('hidden');
    // The popup history step (history.back) can land on the entry that still holds the link;
    // clear the shared-link hash once that step has finished
    setTimeout(() => {
      if (/^#(shared-|s=)/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    }, 150);
  }

  function closeTree() {
    if (treeReadOnly) { leaveSharedTree(); return; }
    setViewMode(false);
    exitFocus();
    closePersonModal();
    personCard.classList.remove('show');
    treeScreen.classList.add('hidden');
    projectScreen.classList.remove('hidden');
    renderProjects();
  }

  // Pointer input: drag a person, drag the background to pan, pinch or wheel to zoom
  treeCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomTreeAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });

  treeCanvas.addEventListener('pointerdown', (e) => {
    ttouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ttouches.size === 1) {
      tMoved = false;
      const hit = personAt(e.clientX, e.clientY);
      tDrag = (hit && !isViewOnly())
        ? { kind: 'node', id: hit.id, x0: e.clientX, y0: e.clientY }
        : { kind: 'pan', x0: e.clientX, y0: e.clientY, camX: tv.camX, camY: tv.camY };
    } else if (ttouches.size === 2) {
      const [a, b] = [...ttouches.values()];
      tPinch = Math.hypot(a.x - b.x, a.y - b.y);
      tDrag = null;
      tMoved = true;
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!ttouches.has(e.pointerId)) return;
    ttouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ttouches.size === 2) {
      const [a, b] = [...ttouches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (tPinch > 0) zoomTreeAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / tPinch);
      tPinch = d;
      return;
    }
    if (!tDrag) return;
    const dx = e.clientX - tDrag.x0, dy = e.clientY - tDrag.y0;
    if (Math.hypot(dx, dy) > 5) tMoved = true;
    if (!tMoved) return;
    if (tDrag.kind === 'node') {
      const p = personById(tDrag.id);
      const w = toWorld(e.clientX, e.clientY);
      if (p) { p.x = w.x; p.y = w.y; }
    } else {
      tv.camX = tDrag.camX - dx / tv.zoom;
      tv.camY = tDrag.camY - dy / tv.zoom;
    }
  });

  function endTreePointer(e) {
    if (!ttouches.has(e.pointerId)) return;
    const wasSingle = ttouches.size === 1;
    ttouches.delete(e.pointerId);
    if (ttouches.size < 2) tPinch = 0;
    if (wasSingle && !tMoved && e.type === 'pointerup') {
      const hit = personAt(e.clientX, e.clientY);
      if (hit) { selectedId = hit.id; showPersonCard(hit); }
      else personCard.classList.remove('show');
    }
    if (ttouches.size === 0) { if (tMoved && treeProject) { persistProjects(); if (tDrag && tDrag.kind === 'node') histPush(); } tDrag = null; tMoved = false; }
  }
  window.addEventListener('pointerup', endTreePointer);
  window.addEventListener('pointercancel', endTreePointer);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePersonModal();
  });

  // Each clan has its own colour (60 distinct colours; spread by the golden angle so the first ones differ most)
  const CLAN_COLORS = (() => {
    const out = [];
    for (let i = 0; i < 60; i++) {
      const hue = Math.round((i * 137.508) % 360);
      const sat = [92, 78, 100][i % 3];
      const lig = [60, 70, 54][Math.floor(i / 3) % 3];
      out.push('hsl(' + hue + ' ' + sat + '% ' + lig + '%)');
    }
    return out;
  })();
  let clanColorMap = new Map();   // clan key -> colour
  const clanKeyOf = (p) => String(p.clan || '').trim().toLowerCase();
  const clanColorOf = (p) => clanColorMap.get(clanKeyOf(p)) || CLAN_COLORS[0];
  // Clans get colours in the order they first appear in the web, so a clan keeps its colour as people are added
  function refreshClanColors() {
    const next = new Map();
    (treeProject && treeProject.tree ? treeProject.tree.people : []).forEach((p) => {
      const k = clanKeyOf(p);
      if (!next.has(k)) next.set(k, CLAN_COLORS[next.size % CLAN_COLORS.length]);
    });
    clanColorMap = next;
  }

  // Draw the web thread
  function drawPerson(p, t, PX) {
    const R = NODE_R;
    const sel = p.id === selectedId;
    const gc = clanColorOf(p);
    tctx.globalAlpha = p.status === 'deceased' ? 0.5 : 1;

    // Ring in the colour of the person's clan
    tctx.strokeStyle = gc;
    tctx.lineWidth = 3.2 * PX;
    tctx.beginPath();
    tctx.arc(p.x, p.y, R + 5 * PX, 0, Math.PI * 2);
    tctx.stroke();
    // Me: green outer ring. Selected: white outer ring.
    if (p.isMe) {
      tctx.strokeStyle = 'rgba(60,255,122,0.95)';
      tctx.lineWidth = 2.4 * PX;
      tctx.beginPath(); tctx.arc(p.x, p.y, R + 11 * PX, 0, Math.PI * 2); tctx.stroke();
    }
    if (sel) {
      tctx.strokeStyle = 'rgba(255,255,255,0.9)';
      tctx.lineWidth = 1.6 * PX;
      tctx.beginPath(); tctx.arc(p.x, p.y, R + (p.isMe ? 17 : 11) * PX, 0, Math.PI * 2); tctx.stroke();
    }

    // Photo or initials: circle tinted with the clan colour
    tctx.fillStyle = '#070808';
    tctx.beginPath(); tctx.arc(p.x, p.y, R, 0, Math.PI * 2); tctx.fill();
    tctx.save();
    tctx.globalAlpha *= 0.28;
    tctx.fillStyle = gc;
    tctx.beginPath(); tctx.arc(p.x, p.y, R, 0, Math.PI * 2); tctx.fill();
    tctx.restore();
    if (p.img) {
      tctx.save();
      tctx.beginPath(); tctx.arc(p.x, p.y, R, 0, Math.PI * 2); tctx.clip();
      const ratio = p.img.width / p.img.height;
      let dw, dh;
      if (ratio > 1) { dh = R * 2; dw = dh * ratio; } else { dw = R * 2; dh = dw / ratio; }
      tctx.drawImage(p.img, p.x - dw / 2, p.y - dh / 2, dw, dh);
      tctx.restore();
    } else {
      tctx.fillStyle = '#ffffff';
      tctx.font = '600 ' + Math.round(R * 0.7) + 'px "Sora", system-ui, sans-serif';
      tctx.textAlign = 'center';
      tctx.textBaseline = 'middle';
      tctx.fillText((p.first[0] || '') + (p.last[0] || ''), p.x, p.y);
    }

    // Gender badge (bottom-left): blue for male, pink for female
    const gx = p.x - R * 0.72, gy = p.y + R * 0.72;
    const genderColor = p.gender === 'male' ? '#2f80ff' : '#ff4fa3';
    tctx.fillStyle = genderColor;
    tctx.strokeStyle = genderColor;
    tctx.lineWidth = 1.2 * PX;
    tctx.beginPath(); tctx.arc(gx, gy, 11, 0, Math.PI * 2); tctx.fill(); tctx.stroke();
    tctx.fillStyle = '#fff';
    tctx.font = '600 13px "Sora", system-ui, sans-serif';
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';
    tctx.fillText(p.gender === 'male' ? '♂' : '♀', gx, gy + 1);

    // Clan badge (top-right)
    const cx = p.x + R * 0.72, cy = p.y - R * 0.72;
    tctx.fillStyle = '#fff';
    tctx.beginPath(); tctx.arc(cx, cy, 11, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#000';
    tctx.font = '700 11px "Sora", system-ui, sans-serif';
    tctx.fillText(p.clan[0], cx, cy + 1);

    // Names
    tctx.textAlign = 'center';
    tctx.textBaseline = 'top';
    tctx.fillStyle = '#ffffff';
    tctx.font = '600 13px "Sora", system-ui, sans-serif';
    tctx.fillText(personName(p), p.x, p.y + R + 12);
    tctx.fillStyle = '#9a9a9a';
    tctx.font = '11px "Sora", system-ui, sans-serif';
    tctx.fillText(clanName(p.clan) + ' ' + T('clan') + (p.status === 'deceased' ? ' · †' : ''), p.x, p.y + R + 30);

    if (p.isMe) {
      tctx.fillStyle = '#3cff7a';
      tctx.font = '700 11px "Sora", system-ui, sans-serif';
      tctx.textBaseline = 'bottom';
      tctx.fillText(T('me').toUpperCase(), p.x, p.y - R - (sel ? 22 : 16));
    }
    tctx.globalAlpha = 1;
  }

  function drawTree(t) {
    const { W, H, dpr, zoom, camX, camY } = tv;
    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tctx.fillStyle = '#000';
    tctx.fillRect(0, 0, W, H);
    tctx.setTransform(dpr * zoom, 0, 0, dpr * zoom,
      dpr * (W / 2 - camX * zoom), dpr * (H / 2 - camY * zoom));

    const PX = 1 / zoom;
    const list = people();
    const byId = new Map(list.map((p) => [p.id, p]));

    // Threads
    tctx.lineCap = 'round';
    for (const p of list) {
      for (const link of p.links) {
        const lid = link.id;
        const q = byId.get(lid);
        if (!q) continue;
        const dx = q.x - p.x, dy = q.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        const sway = Math.sin(t * 0.0007 + p.id * 1.3 + lid) * 0.06 * len;
        const cx = (p.x + q.x) / 2 - dy / len * sway;
        const cy = (p.y + q.y) / 2 + dx / len * sway;
        tctx.strokeStyle = 'rgba(255,255,255,0.35)';
        tctx.lineWidth = 1.4 * PX;
        tctx.beginPath();
        tctx.moveTo(p.x, p.y);
        tctx.quadraticCurveTo(cx, cy, q.x, q.y);
        tctx.stroke();

        const pr = (t * 0.00012 + p.id * 0.37) % 1, qq = 1 - pr;
        tctx.fillStyle = 'rgba(255,255,255,0.9)';
        tctx.beginPath();
        tctx.arc(qq * qq * p.x + 2 * qq * pr * cx + pr * pr * q.x,
                 qq * qq * p.y + 2 * qq * pr * cy + pr * pr * q.y, 2.2 * PX, 0, Math.PI * 2);
        tctx.fill();
      }
    }

    // Relation labels on the threads (Father, Sibling, Friend...)
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';
    tctx.font = '600 11px "Sora", system-ui, sans-serif';
    for (const p of list) {
      for (const link of p.links) {
        const q = byId.get(link.id);
        if (!q) continue;
        const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        const threadLabel = TR_REL(link.rel) + (link.rel === 'Child' && link.order ? ' ' + link.order : '');
        const tw = tctx.measureText(threadLabel).width;
        tctx.fillStyle = 'rgba(0,0,0,0.9)';
        tctx.strokeStyle = 'rgba(255,255,255,0.5)';
        tctx.lineWidth = 1 * PX;
        tctx.beginPath();
        tctx.roundRect(mx - tw / 2 - 8 * PX, my - 9 * PX, tw + 16 * PX, 18 * PX, 9 * PX);
        tctx.fill();
        tctx.stroke();
        tctx.fillStyle = '#ffffff';
        tctx.fillText(threadLabel, mx, my + 1 * PX);
      }
    }

    refreshClanColors();
    for (const p of list) drawPerson(p, t, PX);
  }

  function treeLoop(t) {
    if (!treeScreen.classList.contains('hidden')) drawTree(t);
    requestAnimationFrame(treeLoop);
  }
  requestAnimationFrame(treeLoop);

  /* ----- Related clans ----- */
  function addClanPair(nameA, nameB, rel) {
    const a = nameA.toLowerCase(), b = nameB.toLowerCase();
    if (a === b) return;
    const [x, y] = a < b ? [a, b] : [b, a];
    const key = x + '|' + y;
    if (!clanPairs.has(key)) clanPairs.set(key, { a: x, b: y, rels: new Set() });
    clanPairs.get(key).rels.add(rel);
  }

  function recordClanPairs(person, pr) {
    const byId = new Map(pr.tree.people.map((q) => [q.id, q]));
    for (const l of person.links) {
      const q = byId.get(l.id);
      if (q) addClanPair(person.clan, q.clan, l.rel);
    }
  }

  function relatedClans(key) {
    const out = [];
    clanPairs.forEach((pr) => {
      if (pr.a !== key && pr.b !== key) return;
      const other = pr.a === key ? pr.b : pr.a;
      const c = clanRegistry.find((k) => k.key === other);
      if (c) out.push({ clan: c, rels: [...pr.rels] });
    });
    return out;
  }

  /* ----- Clans, families and search ----- */
  const groupModal = document.getElementById('groupModal');
  const gKind = document.getElementById('gKind');
  const gTitle = document.getElementById('gTitle');
  const gSub = document.getElementById('gSub');
  const gList = document.getElementById('gList');
  const homeSearch = document.getElementById('homeSearch');
  const searchResults = document.getElementById('searchResults');

  function rebuildClanRegistry() {
    const oldPositions = new Map(clanRegistry.map(c => [c.key, {x:c.x, y:c.y, crest:c.crest}]));
    clanRegistry.length = 0;
    clanPairs.clear();
    allPeople().forEach(({person, pr}) => {
      person.clan = titleCaseWords(person.clan);
      const reg = registerClan(person.clan, person, pr);
      person.clan = reg.clan.name;
    });
    clanRegistry.forEach(c => { const old = oldPositions.get(c.key); if (old) { c.x = old.x; c.y = old.y; c.crest = old.crest; } });
    allPeople().forEach(({person, pr}) => recordClanPairs(person, pr));
  }

  function registerClan(name, person, pr) {
    const clean = name.trim().replace(/\s+/g, ' ');
    const key = clean.toLowerCase();
    let c = clanRegistry.find((k) => k.key === key);
    let isNew = false;
    if (!c) {
      const i = clanRegistry.length;
      const a = i * 2.39996 + 0.7;          // golden-angle spacing around the galaxy
      const r = 0.9 + ((i * 0.37) % 1) * 0.9;
      let h = 0;
      for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      c = { name: clean, key, crest: h % 9, x: Math.cos(a) * r, y: Math.sin(a) * r * 0.62, members: [] };
      clanRegistry.push(c);
      isNew = true;
    }
    c.members.push({ person, pr, project: pr.title });
    // Clan names typed for each language stay with the people who belong to the clan
    if (person && person.clanLocalNames) c.localNames = Object.assign({}, c.localNames || {}, person.clanLocalNames);
    return { clan: c, isNew };
  }

  function allPeople() {
    const out = [];
    projects.forEach((pr) => {
      if (pr.tree) pr.tree.people.forEach((person) => out.push({ person, pr, project: pr.title }));
    });
    return out;
  }

  // Restore the galaxy's clan crests and cross-clan links from saved projects.
  rebuildClanRegistry();

  function memberRow(p, pr, project) {
    const row = document.createElement('div');
    row.className = 'member-row';

    const thumb = document.createElement('div');
    thumb.className = 'member-thumb';
    if (p.photo) {
      const img = document.createElement('img');
      img.src = p.photo;
      img.alt = '';
      img.decoding = 'async';
      thumb.append(img);
    } else {
      thumb.textContent = (p.first[0] || '') + (p.last[0] || '');
    }

    const info = document.createElement('div');
    info.className = 'member-info';
    const name = document.createElement('strong');
    name.textContent = p.first + ' ' + p.last + (p.isMe ? ' (me)' : '');
    const meta = document.createElement('span');
    meta.textContent = p.clan + ' clan · ' + (p.gender === 'male' ? 'Male' : 'Female') + ' · ' +
      (p.status === 'deceased' ? 'Deceased' : 'Living') + ' · ' + project;
    info.append(name, meta);

    row.append(thumb, info);
    row.addEventListener('click', () => {
      groupModal.classList.add('hidden');
      openTree(pr);
      selectedId = p.id;
      showPersonCard(p);
    });
    return row;
  }

  // Generation of each person in a project's tree: a parent is one generation above their child,
  // so the most senior people get the lowest numbers. Sibling, friend, spouse and other links keep the same generation.
  function computeGens(pr) {
    const gen = new Map();
    const list = pr.tree ? pr.tree.people : [];
    const adj = new Map(list.map((p) => [p.id, []]));
    const deltaFor = (rel) => (rel === 'Father' || rel === 'Mother') ? 1 : (rel === 'Child' ? -1 : 0);
    for (const p of list) {
      for (const l of p.links) {
        if (!adj.has(l.id)) continue;
        const d = deltaFor(l.rel);
        adj.get(p.id).push([l.id, d]);
        adj.get(l.id).push([p.id, -d]);
      }
    }
    for (const p of list) {
      if (gen.has(p.id)) continue;
      gen.set(p.id, 0);
      const queue = [p.id];
      while (queue.length) {
        const u = queue.shift();
        for (const [v, d] of adj.get(u)) {
          if (!gen.has(v)) { gen.set(v, gen.get(u) + d); queue.push(v); }
        }
      }
    }
    if (gen.size) {
      const min = Math.min(...gen.values());
      gen.forEach((g, id) => gen.set(id, g - min));
    }
    return gen;
  }

  function sortByGeneration(items) {
    const cache = new Map();
    const genOf = (it) => {
      if (!cache.has(it.pr)) cache.set(it.pr, computeGens(it.pr));
      return cache.get(it.pr).get(it.person.id) || 0;
    };
    return items
      .map((it, i) => ({ it, i, g: genOf(it) }))
      .sort((a, b) => a.g - b.g || a.i - b.i)
      .map((x) => x.it);
  }

  // Generation of each person in a project: parents above children, siblings and friends level
  function generationMap(pr) {
    const list = pr.tree ? pr.tree.people : [];
    const byId = new Map(list.map((p) => [p.id, p]));
    const adj = new Map(list.map((p) => [p.id, []]));
    for (const p of list) {
      for (const l of p.links) {
        if (!byId.has(l.id)) continue;
        // "Father"/"Mother": the other person is one generation below; "Child": one generation above
        const d = l.rel === 'Father' || l.rel === 'Mother' ? 1 : l.rel === 'Child' ? -1 : 0;
        adj.get(p.id).push({ to: l.id, d });
        adj.get(l.id).push({ to: p.id, d: -d });
      }
    }
    const gen = new Map();
    for (const p of list) {
      if (gen.has(p.id)) continue;
      gen.set(p.id, 0);
      const queue = [p.id];
      while (queue.length) {
        const id = queue.shift();
        for (const e of adj.get(id)) {
          if (!gen.has(e.to)) { gen.set(e.to, gen.get(id) + e.d); queue.push(e.to); }
        }
      }
    }
    const min = Math.min(0, ...gen.values());
    gen.forEach((v, k) => gen.set(k, v - min));
    return gen;
  }

  // Oldest generation first (top of the list), then the rest in the order they were added
  function sortByGeneration(items) {
    const cache = new Map();
    items.forEach((it) => {
      if (!cache.has(it.pr)) cache.set(it.pr, generationMap(it.pr));
      it.gen = cache.get(it.pr).get(it.person.id) || 0;
    });
    return items.slice().sort((a, b) => a.gen - b.gen);
  }

  /* ----- Auto layout: one row per generation, couples side by side, children under their parents ----- */
  function layoutGenerations(list) {
    const SP = 180, ROW_H = 240, STAG = 110, GAP = 210, GAP_S = 95, CROWD = 8;
    const pos = new Map();
    if (!list.length) return { pos, minX: 0, maxX: 0, minY: 0, maxY: 0 };
    const gen = generationMap({ tree: { people: list } });
    const byId = new Map(list.map((p) => [p.id, p]));

    // Spouses form one unit that moves as a block
    const uf = new Map(list.map((p) => [p.id, p.id]));
    const find = (a) => { while (uf.get(a) !== a) { uf.set(a, uf.get(uf.get(a))); a = uf.get(a); } return a; };
    list.forEach((p) => p.links.forEach((l) => {
      if (l.rel === 'Spouse' && byId.has(l.id) && gen.get(l.id) === gen.get(p.id)) {
        const a = find(p.id), b = find(l.id); if (a !== b) uf.set(b, a);
      }
    }));
    const unitsMap = new Map();
    list.forEach((p) => {
      const r = find(p.id);
      if (!unitsMap.has(r)) unitsMap.set(r, { members: [], gen: gen.get(p.id) || 0, x: 0, desired: 0, parents: new Set(), children: new Set(), others: new Set() });
      unitsMap.get(r).members.push(p);
    });
    const units = [...unitsMap.values()];
    const unitOf = new Map();
    units.forEach((u) => { u.members.sort((a, b) => a.id - b.id); u.members.forEach((m) => unitOf.set(m.id, u)); });
    list.forEach((p) => p.links.forEach((l) => {
      const q = byId.get(l.id); if (!q) return;
      const up = unitOf.get(p.id), uq = unitOf.get(q.id);
      if (up === uq) return;
      if (l.rel === 'Child') { up.parents.add(uq); uq.children.add(up); }
      else if (l.rel === 'Father' || l.rel === 'Mother') { up.children.add(uq); uq.parents.add(up); }
      else { up.others.add(uq); uq.others.add(up); }
    }));

    const rows = new Map();
    units.forEach((u) => { if (!rows.has(u.gen)) rows.set(u.gen, []); rows.get(u.gen).push(u); });
    const gens = [...rows.keys()].sort((a, b) => a - b);
    const halfW = (u) => (u.members.length - 1) * SP / 2;
    const crowded = (row) => row.reduce((n, u) => n + u.members.length, 0) > CROWD;
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

    function placeRow(row) {
      const gap = crowded(row) ? GAP_S : GAP;
      row.forEach((u, i) => {
        const min = i === 0 ? -Infinity : row[i - 1].x + halfW(row[i - 1]) + gap + halfW(u);
        u.x = Math.max(u.desired, min);
      });
      const shift = mean(row.map((u) => u.desired - u.x));
      row.forEach((u) => { u.x += shift; });
    }
    const sortPlace = (row) => { row.sort((a, b) => a.desired - b.desired || a.x - b.x); placeRow(row); };

    // Start: each row grouped by clan, then name
    gens.forEach((g) => {
      const row = rows.get(g);
      row.sort((a, b) => {
        const ka = (a.members[0].clan || '').toLowerCase() + '|' + (a.members[0].first || '').toLowerCase();
        const kb = (b.members[0].clan || '').toLowerCase() + '|' + (b.members[0].first || '').toLowerCase();
        return ka < kb ? -1 : ka > kb ? 1 : 0;
      });
      row.forEach((u, i) => { u.desired = i * GAP; });
      placeRow(row);
    });

    const pull = (u, first, second, third) => {
      for (const set of [first, second, third]) {
        if (set && set.size) return mean([...set].map((v) => v.x));
      }
      return u.x;
    };
    const down = () => gens.forEach((g) => { const row = rows.get(g); row.forEach((u) => { u.desired = pull(u, u.parents, u.others, u.children); }); sortPlace(row); });
    const up = () => gens.slice().reverse().forEach((g) => { const row = rows.get(g); row.forEach((u) => { u.desired = pull(u, u.children, u.others, u.parents); }); sortPlace(row); });
    for (let i = 0; i < 4; i++) { down(); up(); }
    down();

    // Rows: one per generation; crowded rows zig-zag so names do not collide
    let y = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const g0 = gens[0], g1 = gens[gens.length - 1];
    for (let g = g0; g <= g1; g++) {
      const row = rows.get(g) || [];
      const stag = crowded(row);
      row.forEach((u, i) => {
        const yy = y + (stag && i % 2 ? STAG : 0);
        u.members.forEach((m, k) => {
          const xx = u.x + (k - (u.members.length - 1) / 2) * SP;
          pos.set(m.id, { x: xx, y: yy });
          minX = Math.min(minX, xx); maxX = Math.max(maxX, xx); minY = Math.min(minY, yy); maxY = Math.max(maxY, yy);
        });
      });
      y += ROW_H + (stag ? STAG : 0);
    }
    return { pos, minX, maxX, minY, maxY };
  }

  // Fit the whole web on the screen (never zoomed in past 100%)
  function fitTreeView() {
    const list = people();
    if (!list.length) return;
    const xs = list.map((p) => p.x), ys = list.map((p) => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const w = (maxX - minX) + 220, h = (maxY - minY) + 120;
    tv.zoom = Math.min(1, Math.max(0.06, Math.min(tv.W / w, (tv.H - 200) / h)));   // leaves room for the title and key on top
    tv.camX = (minX + maxX) / 2;
    tv.camY = (minY + maxY) / 2 - 30 / tv.zoom;
  }

  // Arrange sorts people by generation and remembers where they were;
  // the Restore button puts that remembered layout back
  let arrangeSaved = null;   // Map of person id -> {x, y} before the last arrange
  let arrangeOwner = null;   // the tree project that layout belongs to
  function setRestoreUI() {
    const btn = document.getElementById('restoreLayoutBtn');
    const arranged = !!(arrangeSaved && arrangeOwner === treeProject);
    btn.disabled = !arranged;
    document.getElementById('arrangeBtn').disabled = arranged;
  }
  function arrangeTree() {
    const list = people();
    if (list.length < 2) { toast('Add more people to arrange them'); return; }
    arrangeOwner = treeProject;
    arrangeSaved = new Map(list.map((p) => [p.id, { x: p.x, y: p.y }]));
    const L = layoutGenerations(list);
    const cx = (L.minX + L.maxX) / 2;
    list.forEach((p) => { const q = L.pos.get(p.id); if (q) { p.x = q.x - cx; p.y = q.y - L.minY; } });
    persistProjects(); histPush();
    fitTreeView();
    setRestoreUI();
    toast('Arranged by generation: oldest at the top');
  }
  function restoreTreeLayout() {
    if (!arrangeSaved || arrangeOwner !== treeProject) { toast('Arrange the tree first'); return; }
    people().forEach((p) => { const s = arrangeSaved.get(p.id); if (s) { p.x = s.x; p.y = s.y; } });
    arrangeSaved = null; arrangeOwner = null;
    persistProjects(); histPush();
    fitTreeView();
    setRestoreUI();
    toast('Back to your previous layout');
  }

  function showGroupView(kind, key) {
    let items, title, sub;
    let related = [];
    if (kind === 'clan') {
      const c = clanRegistry.find((k) => k.name === key);
      if (!c) return;
      items = c.members.map((m) => ({ person: m.person, pr: m.pr, project: m.pr.title }));
      title = c.name + ' clan';
      related = relatedClans(c.key);
      gKind.textContent = 'Clan';
      sub = items.length + (items.length === 1 ? ' member' : ' members') + ' in this clan';
    } else {
      const lower = key.toLowerCase();
      items = allPeople().filter((x) => x.person.last.toLowerCase() === lower);
      title = key;
      gKind.textContent = 'Family';
      sub = items.length + (items.length === 1 ? ' member' : ' members') + ' with this family name';
    }
    items = sortByGeneration(items);
    gTitle.textContent = title;
    gSub.textContent = sub;
    gList.textContent = '';
    if (!items.length) {
      const em = document.createElement('p');
      em.className = 'search-empty';
      em.textContent = 'No members yet.';
      gList.append(em);
    }
    items = sortByGeneration(items);
    // Members grouped under a heading per generation, oldest first
    let lastGen = null;
    items.forEach((it) => {
      if (it.gen !== lastGen) {
        lastGen = it.gen;
        const h = document.createElement('p');
        h.className = 'lbl gen-head';
        h.textContent = 'Generation ' + (it.gen + 1);
        gList.append(h);
      }
      gList.append(memberRow(it.person, it.pr, it.project));
    });
    if (related.length) {
      const h = document.createElement('p');
      h.className = 'lbl';
      h.textContent = 'Related clans';
      const chips = document.createElement('div');
      chips.className = 'related-list';
      related.forEach((r) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'related-chip';
        b.append(document.createTextNode(r.clan.name + ' clan '), Object.assign(document.createElement('small'), { textContent: '· ' + r.rels.join(', ') }));
        b.addEventListener('click', () => showGroupView('clan', r.clan.name));
        chips.append(b);
      });
      gList.append(h, chips);
    }
    groupModal.classList.remove('hidden');
    closeSearch();
  }

  document.getElementById('gClose').addEventListener('click', () => groupModal.classList.add('hidden'));
  groupModal.addEventListener('click', (e) => { if (e.target === groupModal) groupModal.classList.add('hidden'); });

  function buildResults(q) {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    const out = [];

    clanRegistry.forEach((c) => {
      if (c.key.includes(query)) {
        out.push({ kind: 'Clan', label: c.name + ' clan', sub: c.members.length + ' members', open: () => showGroupView('clan', c.name) });
      }
    });

    const everyone = allPeople();
    const fams = new Map();
    everyone.forEach(({ person }) => {
      const k = person.last.toLowerCase();
      if (!fams.has(k)) fams.set(k, { name: person.last, count: 0 });
      fams.get(k).count++;
    });
    fams.forEach((v, k) => {
      if (k.includes(query)) {
        out.push({ kind: 'Family', label: v.name, sub: v.count + (v.count === 1 ? ' member' : ' members'), open: () => showGroupView('family', v.name) });
      }
    });

    everyone.forEach(({ person, pr, project }) => {
      const full = (person.first + ' ' + person.last).toLowerCase();
      if (full.includes(query)) {
        out.push({
          kind: 'Person',
          label: person.first + ' ' + person.last,
          sub: person.clan + ' clan · ' + project,
          open: () => { openTree(pr); selectedId = person.id; showPersonCard(person); }
        });
      }
    });

    return out.slice(0, 10);
  }

  function closeSearch() { searchResults.classList.remove('open'); }

  function renderSearch() {
    const q = homeSearch.value;
    searchResults.textContent = '';
    if (!q.trim()) { closeSearch(); return; }
    const res = buildResults(q);
    if (!res.length) {
      const em = document.createElement('div');
      em.className = 'search-empty';
      em.textContent = 'No clan, family or person found.';
      searchResults.append(em);
    }
    res.forEach((r) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'search-item';
      const s = document.createElement('small');
      s.textContent = r.kind + ' · ' + r.sub;
      b.append(document.createTextNode(r.label), s);
      b.addEventListener('click', () => { closeSearch(); homeSearch.value = ''; r.open(); });
      searchResults.append(b);
    });
    searchResults.classList.add('open');
  }

  homeSearch.addEventListener('input', renderSearch);
  homeSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { homeSearch.value = ''; closeSearch(); homeSearch.blur(); }
    if (e.key === 'Enter') {
      const first = searchResults.querySelector('.search-item');
      if (first) first.click();
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) closeSearch(); });

  /* ----- Settings: export and import ----- */
  const settingsScreen = document.getElementById('settingsScreen');
  const exportMsg = document.getElementById('exportMsg');
  const importMsg = document.getElementById('importMsg');
  const importPreview = document.getElementById('importPreview');
  const importBtn = document.getElementById('importBtn');
  const importInput = document.getElementById('importInput');
  const chosenName = document.getElementById('chosenName');
  let pendingImport = null;
  let settingsFromProfile = false;   // true when Settings was opened from the profile page

  // null = all projects (gear icon); a project object = that project only (three-dot menu)
  let settingsProject = null;

  function showSettings(project) {
    settingsProject = project && project.title !== undefined ? project : null;
    const one = !!settingsProject;
    document.getElementById('settingsTitle').textContent = one ? 'Project settings' : 'Settings';
    document.getElementById('exportTitle').textContent = one ? 'Export ' + settingsProject.title : 'Export data';
    document.getElementById('exportDesc').textContent = one
      ? 'Saves only this project, with its clan and family members and their relations, as its own CSV or JSON file on this device. The file name has the project name and the date.'
      : 'Saves every project, with its clan and family members and their relations, as a file on this device. The file name includes the date.';
    document.getElementById('importCard').classList.toggle('is-hidden', one);
    document.getElementById('exportBox').classList.add('is-hidden');
    lastExport = '';
    projectScreen.classList.add('hidden');
    settingsScreen.classList.remove('hidden');
    settingsScreen.scrollTop = 0;
    exportMsg.textContent = '';
    importMsg.textContent = '';
  }

  function backFromSettings() {
    settingsScreen.classList.add('hidden');
    if (settingsFromProfile) {
      settingsFromProfile = false;
      homeScreen.classList.remove('hidden');
      setProfileOpen(true);
      return;
    }
    projectScreen.classList.remove('hidden');
    renderProjects();
  }

  // The list of projects, with their people, in a plain form
  function exportList() {
    const src = settingsProject && projects.includes(settingsProject) ? [settingsProject] : projects;
    return src.map((pr) => ({
      title: pr.title,
      description: pr.desc || '',
      people: (pr.tree ? pr.tree.people : []).map((p) => ({
        id: p.id, first: p.first, last: p.last, clan: p.clan, gender: p.gender,
        status: p.status, dob: p.dob || '', isMe: !!p.isMe,
        links: p.links.map((l) => ({ id: l.id, rel: l.rel })),
        photo: typeof p.photo === 'string' && p.photo.startsWith('data:image/') ? p.photo : null
      }))
    }));
  }

  function csvCell(v) {
    const s = String(v == null ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function buildCSV(list) {
    const head = ['project_title', 'project_description', 'person_id', 'first_name', 'last_name', 'clan', 'gender', 'status', 'is_me', 'links', 'dob'];
    const lines = [head.join(',')];
    for (const pr of list) {
      if (!pr.people.length) {
        lines.push([pr.title, pr.description, '', '', '', '', '', '', '', '', ''].map(csvCell).join(','));
        continue;
      }
      for (const p of pr.people) {
        const links = p.links.map((l) => String(l.id) + ':' + String(l.rel).replace(/[|:]/g, ' ')).join('|');
        lines.push([pr.title, pr.description, p.id, p.first, p.last, p.clan, p.gender, p.status, p.isMe ? 'yes' : 'no', links, p.dob || ''].map(csvCell).join(','));
      }
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  let lastExport = '';

  function setMsg(el, text, ok) {
    el.textContent = text;
    el.classList.toggle('ok', !!ok);
  }

  async function saveFile(filename, data, mime) {
    setMsg(exportMsg, 'Preparing the file…', false);
    let downloads = null;
    try {
      downloads = window.claude ? await window.claude.use('downloads') : null;
    } catch (e) {
      downloads = null;
    }
    if (downloads) {
      try {
        const r = await downloads.save({ filename, data });
        setMsg(exportMsg, r.status === 'saved' ? 'Saved ' + filename + ' to your device.' : 'The file was sent to the place you chose.', true);
        return;
      } catch (err) {
        if (err && err.code === 'declined') { setMsg(exportMsg, 'Export cancelled.', false); return; }
        // any other problem: try a normal browser download instead
      }
    }
    try {
      const url = URL.createObjectURL(new Blob([data], { type: mime }));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setMsg(exportMsg, 'Downloading ' + filename + '. Check your downloads folder. If nothing was saved, tap "Show data as text" and copy it.', true);
    } catch (e) {
      setMsg(exportMsg, 'This view cannot download files. Tap "Show data as text" and copy it into a file named ' + filename + '.', false);
    }
  }

  async function exportData(kind) {
    const list = exportList();
    const stamp = new Date().toISOString().slice(0, 10);
    const data = kind === 'csv'
      ? buildCSV(list)
      : JSON.stringify({ format: 'abd-family-web', version: 1, exported: new Date().toISOString(), projects: list }, null, 2);
    lastExport = data;
    const slug = settingsProject && settingsProject.title
      ? settingsProject.title.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'project'
      : '';
    const name = slug ? 'ABD-' + slug + '-' + stamp : 'ABD-family-web-' + stamp;
    await saveFile(name + '.' + kind, data, kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json');
  }

  // Shared check for one person from a file
  function cleanPerson(p, warnings) {
    const first = String(p.first || '').trim();
    const last = String(p.last || '').trim();
    const clan = String(p.clan || '').trim();
    const gender = String(p.gender || '').trim().toLowerCase();
    const status = String(p.status || 'living').trim().toLowerCase() === 'deceased' ? 'deceased' : 'living';
    if (!first || !last || !clan || (gender !== 'male' && gender !== 'female')) {
      warnings.push((first + ' ' + last).trim() || 'unnamed person');
      return null;
    }
    const links = (Array.isArray(p.links) ? p.links : [])
      .map((l) => ({ id: Number(l.id), rel: String(l.rel || '').trim() }))
      .filter((l) => l.id && l.rel);
    const photo = typeof p.photo === 'string' && p.photo.startsWith('data:image/') ? p.photo : null;
    const dob = /^\d{4}-\d{2}-\d{2}$/.test(String(p.dob || '').trim()) ? String(p.dob).trim() : '';
    return { id: Number(p.id) || 0, first, last, clan, gender, status, dob, isMe: !!p.isMe, links, photo };
  }

  function csvToList(text) {
    const rows = parseCSV(text).filter((r) => r.some((x) => x.trim() !== ''));
    if (!rows.length) throw new Error('The CSV file is empty.');
    const head = rows[0].map((h) => h.trim().toLowerCase());
    if (head.indexOf('project_title') < 0) throw new Error('The CSV file needs a project_title column.');
    const warnings = [];
    const byTitle = new Map();
    for (let r = 1; r < rows.length; r++) {
      const cell = (name) => { const i = head.indexOf(name); return i >= 0 ? (rows[r][i] || '').trim() : ''; };
      const title = cell('project_title') || 'Imported project';
      if (!byTitle.has(title)) byTitle.set(title, { title, description: cell('project_description'), people: [] });
      if (!cell('first_name') && !cell('last_name')) continue;
      const links = cell('links').split('|').filter(Boolean).map((part) => {
        const k = part.indexOf(':');
        return k < 0 ? null : { id: Number(part.slice(0, k)), rel: part.slice(k + 1) };
      }).filter(Boolean);
      const person = cleanPerson({
        id: cell('person_id'), first: cell('first_name'), last: cell('last_name'), clan: cell('clan'),
        gender: cell('gender'), status: cell('status'), dob: cell('dob'), isMe: cell('is_me').toLowerCase() === 'yes', links
      }, warnings);
      if (person) byTitle.get(title).people.push(person);
    }
    return { projects: [...byTitle.values()], warnings };
  }

  function jsonToList(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('This file is not valid JSON.'); }
    const arr = Array.isArray(data) ? data : data.projects;
    if (!Array.isArray(arr)) throw new Error('The JSON file needs a "projects" list.');
    const warnings = [];
    const out = arr.map((pr) => ({
      title: String(pr.title || '').trim() || 'Imported project',
      description: String(pr.description || ''),
      people: (Array.isArray(pr.people) ? pr.people : []).map((p) => cleanPerson(p, warnings)).filter(Boolean)
    }));
    return { projects: out, warnings };
  }

  // Parses CSV text into rows, handling quoted commas and line breaks
  function parseCSV(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
        } else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  async function handleImportFile(file) {
    setMsg(importMsg, '', false);
    importPreview.textContent = '';
    if (!file) { chosenName.textContent = 'No file chosen'; return; }
    chosenName.textContent = file.name;
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      const isJSON = /\.json$/i.test(file.name) || /^\s*[\[{]/.test(text);
      const parsed = isJSON ? jsonToList(text) : csvToList(text);
      const people = parsed.projects.reduce((n, pr) => n + pr.people.length, 0);
      if (!people && !parsed.projects.length) {
        setMsg(importMsg, 'No people or projects were found in this file.', false);
        return;
      }
      const r = importProjects(parsed);
      setMsg(importMsg, 'Imported ' + r.people + (r.people === 1 ? ' person' : ' people') + ' into ' +
        parsed.projects.map((p) => p.title).join(', ') + '.', true);
      if (parsed.warnings.length) {
        const w = document.createElement('p');
        w.className = 'import-warn';
        w.textContent = parsed.warnings.length + ' person(s) skipped because a name, clan or gender was missing: ' +
          parsed.warnings.slice(0, 3).join(', ') + (parsed.warnings.length > 3 ? ' …' : '');
        importPreview.append(w);
      }
      toast('Import complete');
    } catch (err) {
      setMsg(importMsg, err.message || 'This file could not be read.', false);
    }
    importInput.value = '';
  }

  // Adds the people to the project named in the file (creating the project if needed)
  function importProjects(list) {
    let peopleCount = 0;
    const touched = new Set();
    for (const item of list.projects) {
      let pr = projects.find((p) => p.title.toLowerCase() === item.title.toLowerCase());
      if (!pr) {
        pr = { title: item.title, desc: item.description || '', date: new Date().toLocaleDateString(), tree: { people: [], nextId: 1 } };
        projects.push(pr);
      }
      if (!pr.tree) pr.tree = { people: [], nextId: 1 };
      const t = pr.tree;

      // New ids, so imported people never clash with existing ones
      const idMap = new Map();
      const incoming = item.people.map((p) => {
        const id = t.nextId++;
        idMap.set(p.id, id);
        return { ...p, id };
      });
      incoming.forEach((p) => {
        p.links = p.links.map((l) => ({ id: idMap.get(l.id), rel: l.rel })).filter((l) => l.id !== undefined);
      });

      // Place the people by generation: oldest row on top, couples side by side, children under their parents.
      // A project that already has people gets the imported block to the right of them.
      const L = layoutGenerations(incoming);
      const placed = new Map();
      let shiftX, shiftY;
      if (t.people.length) {
        shiftX = Math.max(...t.people.map((q) => q.x)) + 300 - L.minX;
        shiftY = Math.min(...t.people.map((q) => q.y)) - L.minY;
      } else {
        shiftX = -(L.minX + L.maxX) / 2;
        shiftY = -L.minY;
      }
      incoming.forEach((p) => {
        const q = L.pos.get(p.id) || { x: 0, y: 0 };
        placed.set(p.id, { x: q.x + shiftX, y: q.y + shiftY });
      });

      const created = [];
      incoming.forEach((p) => {
        const pos = placed.get(p.id);
        const person = {
          id: p.id, first: p.first, last: p.last, clan: p.clan, gender: p.gender, status: p.status, dob: p.dob || '',
          photo: p.photo, img: null,
          x: pos.x, y: pos.y, links: p.links, isMe: p.isMe
        };
        if (p.photo) {
          const im = new Image();
          im.onload = () => { person.img = im; };
          im.src = p.photo;
        }
        t.people.push(person);
        const reg = registerClan(p.clan, person, pr);
        person.clan = reg.clan.name;
        created.push(person);
        peopleCount++;
      });
      created.forEach((person) => recordClanPairs(person, pr));
      touched.add(pr);
    }
    persistProjects();
    renderProjects();
    return { people: peopleCount, projects: touched.size };
  }

  function commitImport() {
    if (!pendingImport) return;
    const r = importProjects(pendingImport);
    importMsg.textContent = 'Imported ' + r.people + (r.people === 1 ? ' person' : ' people') + ' into ' +
      r.projects + (r.projects === 1 ? ' project.' : ' projects.');
    pendingImport = null;
    importBtn.disabled = true;
    importPreview.textContent = '';
    chosenName.textContent = 'No file chosen';
    importInput.value = '';
    toast('Import complete');
  }

  document.getElementById('showTextBtn').addEventListener('click', () => {
    const box = document.getElementById('exportBox');
    box.value = lastExport || buildCSV(exportList());
    box.classList.remove('is-hidden');
    box.focus();
    box.select();
  });
  document.getElementById('settingsBtn').addEventListener('click', () => showSettings(null));
  document.getElementById('settingsBackBtn').addEventListener('click', backFromSettings);
  document.getElementById('exportCsvBtn').addEventListener('click', () => exportData('csv'));
  document.getElementById('exportJsonBtn').addEventListener('click', () => exportData('json'));
  document.getElementById('chooseFileBtn').addEventListener('click', () => { importInput.value = ''; importInput.click(); });
  importInput.addEventListener('change', (e) => handleImportFile(e.target.files[0]));
  importBtn.addEventListener('click', commitImport);

  /* ----- Language picker ----- */
  const langModal = document.getElementById('langModal');
  const langList = document.getElementById('langList');

  // Interface wording per language. Names, clans and anything typed by people are never translated.
  const TRANS = {
    ja: {
      'About us': '私たちについて', 'Help': 'ヘルプ', 'Projects': 'プロジェクト', 'Search clan or family': '氏族または家族を検索', 'Profile': 'プロフィール',
      'Zoom in': '拡大', 'Zoom out': '縮小', 'Reset': 'リセット', 'Full screen view': '全画面表示', 'Back': '戻る', 'Close': '閉じる', 'Next': '次へ',
      '+ Add new project': '+ 新しいプロジェクトを追加', 'Settings': '設定', 'No projects yet. Tap "+ Add new project" to start.': 'まだプロジェクトがありません。「+ 新しいプロジェクトを追加」をタップして始めましょう。',
      'Drag to explore the galaxy. Ctrl + scroll or pinch to zoom between planets and deep space. Tap a planet or object to visit it. Tap a crest to open its family.': '銀河をドラッグして探索できます。Ctrl + スクロールまたはピンチで惑星と宇宙空間の間を拡大縮小できます。惑星や物体をタップして訪れ、紋章をタップするとその家族が開きます。',
      'Family tree': '家系図', 'Undo': '元に戻す', 'Redo': 'やり直す', 'Language': '言語', 'Arrange by generation': '世代順に整列', 'Restore previous layout': '以前のレイアウトに戻す',
      '+ Add person': '+ 人物を追加', 'Add relative': '親族を追加', 'Modify': '編集', 'Delete': '削除',
      'Guest': 'ゲスト', 'Not linked to a Google account': 'Googleアカウントに連携されていません', 'Help & Support': 'ヘルプとサポート', 'Share project': 'プロジェクトを共有', 'Clans': '氏族',
      'Copy link': 'リンクをコピー', 'Anyone with this link can view the project. It is read-only.': 'このリンクを持つ人は誰でもプロジェクトを閲覧できます。閲覧専用です。'
    },
    zh: {
      'About us': '关于我们', 'Help': '帮助', 'Projects': '项目', 'Search clan or family': '搜索宗族或家庭', 'Profile': '个人资料',
      'Zoom in': '放大', 'Zoom out': '缩小', 'Reset': '重置', 'Full screen view': '全屏视图', 'Back': '返回', 'Close': '关闭', 'Next': '下一步',
      '+ Add new project': '+ 新建项目', 'Settings': '设置', 'No projects yet. Tap "+ Add new project" to start.': '还没有项目。点击“+ 新建项目”开始。',
      'Drag to explore the galaxy. Ctrl + scroll or pinch to zoom between planets and deep space. Tap a planet or object to visit it. Tap a crest to open its family.': '拖动即可探索星系。按住 Ctrl 滚动或双指捏合，可在行星与深空之间缩放。点击行星或天体即可前往，点击徽记即可打开其家族。',
      'Family tree': '家谱树', 'Undo': '撤销', 'Redo': '重做', 'Language': '语言', 'Arrange by generation': '按代排列', 'Restore previous layout': '恢复上一布局',
      '+ Add person': '+ 添加成员', 'Add relative': '添加亲属', 'Modify': '修改', 'Delete': '删除',
      'Guest': '访客', 'Not linked to a Google account': '未关联 Google 账户', 'Help & Support': '帮助与支持', 'Share project': '分享项目', 'Clans': '宗族',
      'Copy link': '复制链接', 'Anyone with this link can view the project. It is read-only.': '任何拥有此链接的人都可以查看该项目，且仅供阅读。'
    },
    ta: {
      'About us': 'எங்களைப் பற்றி', 'Help': 'உதவி', 'Projects': 'திட்டங்கள்', 'Search clan or family': 'குலம் அல்லது குடும்பம் தேடுக', 'Profile': 'சுயவிவரம்',
      'Zoom in': 'பெரிதாக்கு', 'Zoom out': 'சிறிதாக்கு', 'Reset': 'மீட்டமை', 'Full screen view': 'முழுத்திரை காட்சி', 'Back': 'பின்செல்', 'Close': 'மூடு', 'Next': 'அடுத்தது',
      '+ Add new project': '+ புதிய திட்டம் சேர்', 'Settings': 'அமைப்புகள்', 'No projects yet. Tap "+ Add new project" to start.': 'இன்னும் திட்டங்கள் இல்லை. தொடங்க "+ புதிய திட்டம் சேர்" என்பதைத் தொடவும்.',
      'Drag to explore the galaxy. Ctrl + scroll or pinch to zoom between planets and deep space. Tap a planet or object to visit it. Tap a crest to open its family.': 'விண்மீனை ஆராய இழுக்கவும். கோள்களுக்கும் ஆழ்வெளிக்கும் இடையே பெரிதாக்க Ctrl + ஸ்குரோல் அல்லது பிஞ்ச் செய்யவும். ஒரு கோள் அல்லது பொருளைத் தொட்டுப் பார்க்கவும். ஒரு சின்னத்தைத் தொட்டு அதன் குடும்பத்தைத் திறக்கவும்.',
      'Family tree': 'குடும்ப மரம்', 'Undo': 'செயல்தவிர்', 'Redo': 'மீண்டும் செய்', 'Language': 'மொழி', 'Arrange by generation': 'தலைமுறை வாரியாக அமை', 'Restore previous layout': 'முந்தைய அமைப்பை மீட்டெடு',
      '+ Add person': '+ நபரைச் சேர்', 'Add relative': 'உறவினரைச் சேர்', 'Modify': 'திருத்து', 'Delete': 'நீக்கு',
      'Guest': 'விருந்தினர்', 'Not linked to a Google account': 'Google கணக்குடன் இணைக்கப்படவில்லை', 'Help & Support': 'உதவி & ஆதரவு', 'Share project': 'திட்டத்தைப் பகிர்', 'Clans': 'குலங்கள்',
      'Copy link': 'இணைப்பை நகலெடு', 'Anyone with this link can view the project. It is read-only.': 'இந்த இணைப்பு உள்ளவர்கள் திட்டத்தைப் பார்க்கலாம். இது படிக்க மட்டுமே.'
    },
    ml: {
      'About us': 'ഞങ്ങളെക്കുറിച്ച്', 'Help': 'സഹായം', 'Projects': 'പ്രോജക്റ്റുകൾ', 'Search clan or family': 'കുലമോ കുടുംബമോ തിരയുക', 'Profile': 'പ്രൊഫൈൽ',
      'Zoom in': 'സൂം ഇൻ', 'Zoom out': 'സൂം ഔട്ട്', 'Reset': 'പുനഃക്രമീകരിക്കുക', 'Full screen view': 'ഫുൾ സ്ക്രീൻ കാഴ്ച', 'Back': 'തിരികെ', 'Close': 'അടയ്ക്കുക', 'Next': 'അടുത്തത്',
      '+ Add new project': '+ പുതിയ പ്രോജക്റ്റ് ചേർക്കുക', 'Settings': 'ക്രമീകരണങ്ങൾ', 'No projects yet. Tap "+ Add new project" to start.': 'ഇതുവരെ പ്രോജക്റ്റുകളൊന്നുമില്ല. തുടങ്ങാൻ "+ പുതിയ പ്രോജക്റ്റ് ചേർക്കുക" ടാപ്പ് ചെയ്യുക.',
      'Drag to explore the galaxy. Ctrl + scroll or pinch to zoom between planets and deep space. Tap a planet or object to visit it. Tap a crest to open its family.': 'ഗാലക്സി പര്യവേക്ഷണം ചെയ്യാൻ വലിച്ചുനീക്കുക. ഗ്രഹങ്ങൾക്കും ആഴമുള്ള ബഹിരാകാശത്തിനും ഇടയിൽ സൂം ചെയ്യാൻ Ctrl + സ്ക്രോൾ അല്ലെങ്കിൽ പിഞ്ച് ചെയ്യുക. ഒരു ഗ്രഹമോ വസ്തുവോ ടാപ്പ് ചെയ്യുക. ഒരു ചിഹ്നം ടാപ്പ് ചെയ്ത് അതിന്റെ കുടുംബം തുറക്കുക.',
      'Family tree': 'കുടുംബവൃക്ഷം', 'Undo': 'പഴയപടിയാക്കുക', 'Redo': 'വീണ്ടും ചെയ്യുക', 'Language': 'ഭാഷ', 'Arrange by generation': 'തലമുറ അനുസരിച്ച് ക്രമീകരിക്കുക', 'Restore previous layout': 'മുൻപത്തെ ലേഔട്ട് തിരികെ കൊണ്ടുവരിക',
      '+ Add person': '+ ആളെ ചേർക്കുക', 'Add relative': 'ബന്ധുവിനെ ചേർക്കുക', 'Modify': 'മാറ്റുക', 'Delete': 'ഇല്ലാതാക്കുക',
      'Guest': 'അതിഥി', 'Not linked to a Google account': 'Google അക്കൗണ്ടുമായി ബന്ധിപ്പിച്ചിട്ടില്ല', 'Help & Support': 'സഹായവും പിന്തുണയും', 'Share project': 'പ്രോജക്റ്റ് പങ്കിടുക', 'Clans': 'കുലങ്ങൾ',
      'Copy link': 'ലിങ്ക് പകർത്തുക', 'Anyone with this link can view the project. It is read-only.': 'ഈ ലിങ്ക് ഉള്ള ആർക്കും പ്രോജക്റ്റ് കാണാം. ഇത് വായിക്കാൻ മാത്രമുള്ളതാണ്.'
    },
    hi: {
      'About us': 'हमारे बारे में', 'Help': 'सहायता', 'Projects': 'प्रोजेक्ट्स', 'Search clan or family': 'कुल या परिवार खोजें', 'Profile': 'प्रोफ़ाइल',
      'Zoom in': 'ज़ूम इन', 'Zoom out': 'ज़ूम आउट', 'Reset': 'रीसेट', 'Full screen view': 'पूर्ण स्क्रीन दृश्य', 'Back': 'वापस', 'Close': 'बंद करें', 'Next': 'अगला',
      '+ Add new project': '+ नया प्रोजेक्ट जोड़ें', 'Settings': 'सेटिंग्स', 'No projects yet. Tap "+ Add new project" to start.': 'अभी कोई प्रोजेक्ट नहीं है। शुरू करने के लिए "+ नया प्रोजेक्ट जोड़ें" दबाएँ।',
      'Drag to explore the galaxy. Ctrl + scroll or pinch to zoom between planets and deep space. Tap a planet or object to visit it. Tap a crest to open its family.': 'आकाशगंगा देखने के लिए खींचें। ग्रहों और गहरे अंतरिक्ष के बीच ज़ूम करने के लिए Ctrl + स्क्रोल या पिंच करें। किसी ग्रह या वस्तु पर जाने के लिए उसे दबाएँ। उसका परिवार खोलने के लिए किसी प्रतीक को दबाएँ।',
      'Family tree': 'पारिवारिक वृक्ष', 'Undo': 'पूर्ववत करें', 'Redo': 'फिर से करें', 'Language': 'भाषा', 'Arrange by generation': 'पीढ़ी के अनुसार व्यवस्थित करें', 'Restore previous layout': 'पिछला लेआउट वापस लाएँ',
      '+ Add person': '+ व्यक्ति जोड़ें', 'Add relative': 'रिश्तेदार जोड़ें', 'Modify': 'बदलें', 'Delete': 'हटाएँ',
      'Guest': 'अतिथि', 'Not linked to a Google account': 'Google खाते से जुड़ा नहीं है', 'Help & Support': 'सहायता और समर्थन', 'Share project': 'प्रोजेक्ट साझा करें', 'Clans': 'कुल',
      'Copy link': 'लिंक कॉपी करें', 'Anyone with this link can view the project. It is read-only.': 'इस लिंक वाला कोई भी प्रोजेक्ट देख सकता है। यह केवल-पढ़ने के लिए है।'
    },
    ar: {
      'About us': 'من نحن', 'Help': 'مساعدة', 'Projects': 'المشاريع', 'Search clan or family': 'ابحث عن عشيرة أو عائلة', 'Profile': 'الملف الشخصي',
      'Zoom in': 'تكبير', 'Zoom out': 'تصغير', 'Reset': 'إعادة ضبط', 'Full screen view': 'عرض ملء الشاشة', 'Back': 'رجوع', 'Close': 'إغلاق', 'Next': 'التالي',
      '+ Add new project': '+ إضافة مشروع جديد', 'Settings': 'الإعدادات', 'No projects yet. Tap "+ Add new project" to start.': 'لا توجد مشاريع بعد. اضغط "+ إضافة مشروع جديد" للبدء.',
      'Drag to explore the galaxy. Ctrl + scroll or pinch to zoom between planets and deep space. Tap a planet or object to visit it. Tap a crest to open its family.': 'اسحب لاستكشاف المجرة. استخدم Ctrl + التمرير أو القرص للتكبير بين الكواكب والفضاء العميق. اضغط على كوكب أو جسم لزيارته. اضغط على شعار لفتح عائلته.',
      'Family tree': 'شجرة العائلة', 'Undo': 'تراجع', 'Redo': 'إعادة', 'Language': 'اللغة', 'Arrange by generation': 'ترتيب حسب الجيل', 'Restore previous layout': 'استعادة التخطيط السابق',
      '+ Add person': '+ إضافة شخص', 'Add relative': 'إضافة قريب', 'Modify': 'تعديل', 'Delete': 'حذف',
      'Guest': 'ضيف', 'Not linked to a Google account': 'غير مرتبط بحساب Google', 'Help & Support': 'المساعدة والدعم', 'Share project': 'مشاركة المشروع', 'Clans': 'العشائر',
      'Copy link': 'نسخ الرابط', 'Anyone with this link can view the project. It is read-only.': 'يمكن لأي شخص لديه هذا الرابط عرض المشروع. وهو للقراءة فقط.'
    }
  };

  let applyingI18n = false;
  let i18nWatching = false;
  // Replace English interface text with the chosen language; anything not in the list is left as typed
  function translateUI() {
    const map = TRANS[lang] || {};
    applyingI18n = true;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    texts.forEach((n) => {
      const p = n.parentNode;
      if (!p || /^(SCRIPT|STYLE|TEXTAREA|INPUT|OPTION)$/.test(p.nodeName)) return;
      if (n._en === undefined) { if (!n.nodeValue.trim()) return; n._en = n.nodeValue; }
      const key = n._en.trim();
      const next = map[key] ? n._en.replace(key, map[key]) : n._en;
      if (n.nodeValue !== next) n.nodeValue = next;
    });
    document.querySelectorAll('[title],[aria-label],[placeholder]').forEach((el) => {
      ['title', 'aria-label', 'placeholder'].forEach((attr) => {
        if (!el.hasAttribute(attr)) return;
        const store = '_en_' + attr;
        if (el[store] === undefined) el[store] = el.getAttribute(attr);
        const key = el[store].trim();
        const next = map[key] || el[store];
        if (el.getAttribute(attr) !== next) el.setAttribute(attr, next);
      });
    });
    applyingI18n = false;
    if (!i18nWatching) {
      i18nWatching = true;
      new MutationObserver(() => {
        if (!applyingI18n && lang !== 'en') requestAnimationFrame(translateUI);
      }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label', 'placeholder'] });
    }
  }

  function setLang(code) {
    lang = code;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    applyTreeLabels();
    translateUI();
  }

  function openLangModal() {
    langList.textContent = '';
    LANGS.forEach((l) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = l.code === lang ? 'clay' : 'white-clay dark';
      b.style.width = '100%';
      b.textContent = l.name;
      b.addEventListener('click', () => { setLang(l.code); langModal.classList.add('hidden'); });
      langList.append(b);
    });
    langModal.classList.remove('hidden');
  }

  document.getElementById('langBtn').addEventListener('click', openLangModal);
  document.getElementById('langClose').addEventListener('click', () => langModal.classList.add('hidden'));
  langModal.addEventListener('click', (e) => { if (e.target === langModal) langModal.classList.add('hidden'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') langModal.classList.add('hidden'); });

  /* ----- Delete project: confirm, then 10 seconds to undo ----- */
  function safePersist() {
    try { persistProjects(); } catch (err) { console.error('Could not save projects', err); }
  }
  const pendingBar = document.getElementById('pendingBar');
  const pendingText = document.getElementById('pendingText');
  let pending = null; // { project, index, left, timer }

  function rebuildPairs() {
    clanPairs.clear();
    projects.forEach((q) => { if (q.tree) q.tree.people.forEach((person) => recordClanPairs(person, q)); });
  }

  function setPendingText() {
    pendingText.textContent = '"' + pending.project.title + '" will be deleted in ' + pending.left + 's';
  }

  function finishPending(message) {
    if (!pending) return;
    clearInterval(pending.timer);
    pending = null;
    pendingBar.classList.add('is-hidden');
    safePersist();
    renderProjects();
    if (message) toast(message);
  }

  function startPendingDelete(p) {
    finishPending();
    const index = projects.indexOf(p);
    if (index < 0) return;
    projects.splice(index, 1);
    rebuildClanRegistry();
    rebuildPairs();
    renderProjects();
    pending = { project: p, index, left: 10, timer: null };
    pending.timer = setInterval(() => {
      if (!pending) return;
      pending.left--;
      if (pending.left <= 0) finishPending('Project deleted');
      else setPendingText();
    }, 1000);
    setPendingText();
    pendingBar.classList.remove('is-hidden');
  }

  document.getElementById('pendingUndo').addEventListener('click', () => {
    if (!pending) return;
    const pd = pending;
    clearInterval(pd.timer);
    pending = null;
    pendingBar.classList.add('is-hidden');
    projects.splice(Math.min(pd.index, projects.length), 0, pd.project);
    rebuildClanRegistry();
    rebuildPairs();
    renderProjects();
    safePersist();
    toast('Project restored');
  });
  document.getElementById('pendingNow').addEventListener('click', () => finishPending('Project deleted'));

  /* ----- Each project's own galaxy (clan view), with zoom and threads ----- */
  const pgScreen = document.getElementById('pgScreen');
  const pgCanvas = document.getElementById('pgCanvas');
  const pgCtx = pgCanvas.getContext('2d');
  const PG_COLORS = ['#cfe3ff', '#ffe14d', '#ffb347', '#9be7ff', '#ff6b4a', '#b388ff', '#ffd166', '#3cff7a', '#ff7eb6'];
  const PG_PALETTES = [
    { pts: ['#8fe6ff', '#4fb8ff', '#e6f7ff'], haze: ['40,140,255', '60,190,255', '20,100,220'], core: 'rgba(230,248,255,0.7)' },
    { pts: ['#d6b8ff', '#8fb3ff', '#ffe1f7'], haze: ['140,90,255', '200,120,255', '90,80,220'], core: 'rgba(250,235,255,0.7)' },
    { pts: ['#fff0b3', '#9fe8ff', '#fff9e6'], haze: ['255,190,90', '120,200,255', '255,140,60'], core: 'rgba(255,248,220,0.7)' },
    { pts: ['#9dffe6', '#4fd8ff', '#e8fffa'], haze: ['60,230,190', '40,160,255', '30,200,170'], core: 'rgba(230,255,250,0.7)' }
  ];
  const PG_ZMIN = 0.3, PG_ZMAX = 4;
  let pg = null;
  let pgFrom = 'projects';

  function pgHash(s) {
    let h = 2166136261;
    for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function pgRandom(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function pgResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    pgCanvas.width = window.innerWidth * dpr;
    pgCanvas.height = window.innerHeight * dpr;
    pgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function pgZoomAt(px, py, factor) {
    const W = window.innerWidth, H = window.innerHeight;
    const oldZ = pg.zoom;
    const wx = (px - (W / 2 + pg.panX)) / oldZ;
    const wy = (py - (H / 2 + pg.panY)) / oldZ;
    pg.zoom = Math.min(PG_ZMAX, Math.max(PG_ZMIN, oldZ * factor));
    pg.panX = px - W / 2 - wx * pg.zoom;
    pg.panY = py - H / 2 - wy * pg.zoom;
  }

  // Opens the members of one clan in this project, oldest generation first
  function openProjectClanMembers(pr, name) {
    const items = (pr.tree ? pr.tree.people : [])
      .filter((q) => q.clan === name)
      .map((person) => ({ person, pr, project: pr.title }));
    const sorted = sortByGeneration(items);
    gKind.textContent = 'Clan in ' + pr.title;
    gTitle.textContent = name + ' clan';
    gSub.textContent = sorted.length + (sorted.length === 1 ? ' member' : ' members') + ' · generation order';
    gList.textContent = '';
    if (!sorted.length) {
      const em = document.createElement('p');
      em.className = 'search-empty';
      em.textContent = 'No members yet.';
      gList.append(em);
    }
    // Members grouped under a heading per generation, oldest first
    let lastGen = null;
    sorted.forEach((it) => {
      if (it.gen !== lastGen) {
        lastGen = it.gen;
        const h = document.createElement('p');
        h.className = 'lbl gen-head';
        h.textContent = 'Generation ' + (it.gen + 1);
        gList.append(h);
      }
      gList.append(memberRow(it.person, it.pr, it.project));
    });
    groupModal.classList.remove('hidden');
  }

  function openProjectGalaxy(pr) {
    const rnd = pgRandom(pgHash(pr.title + '|' + (pr.shareId || '')));
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    const names = [];
    (pr.tree ? pr.tree.people : []).forEach((q) => {
      let n = names.find((x) => x.name === q.clan);
      if (!n) { n = { name: q.clan, key: String(q.clan).toLowerCase(), count: 0 }; names.push(n); }
      n.count++;
    });
    names.forEach((n, k) => {
      n.color = PG_COLORS[pgHash(n.name) % PG_COLORS.length];
      n.angle = k * 2.39996 + rnd() * 0.6;
      n.r = 0.22 + 0.62 * Math.sqrt((k + 1) / (names.length + 1)) + rnd() * 0.05;
    });
    // Each project gets its own real galaxy type: spiral, barred spiral, elliptical or irregular
    const kinds = ['spiral', 'spiral', 'barred', 'elliptical', 'irregular'];
    const kind = kinds[Math.floor(rnd() * kinds.length)];
    const palette = PG_PALETTES[Math.floor(rnd() * PG_PALETTES.length)];
    const gal = { kind, palette, rot: rnd() * Math.PI * 2, tilt: 0.5 + rnd() * 0.4 };
    const pick = () => palette.pts[Math.floor(rnd() * palette.pts.length)];
    const arms = [];
    const addPoint = (x, y, s, b) => arms.push({ x, y, s, b, col: pick(), ph: rnd() * 6.28 });
    if (kind === 'spiral' || kind === 'barred') {
      const n = kind === 'barred' ? 2 : 2 + Math.floor(rnd() * 3);
      const k = 2.5 + rnd() * 2.2;
      for (let i = 0; i < 1500; i++) {
        const arm = i % n;
        const u = Math.pow(rnd(), 0.7);
        const th = arm * (Math.PI * 2 / n) + k * Math.log(1 + u * 5) + gauss() * 0.16 * (1 - u * 0.5);
        const r = (kind === 'barred' ? 0.42 : 0) + u * (kind === 'barred' ? 0.55 : 0.95);
        addPoint(Math.cos(th) * r, Math.sin(th) * r, 0.4 + rnd() * 1.1, 0.3 + rnd() * 0.6 * (1 - u * 0.6));
      }
      if (kind === 'barred') {
        for (let i = 0; i < 220; i++) addPoint((rnd() * 2 - 1) * 0.42, gauss() * 0.05, 0.5 + rnd() * 0.9, 0.5 + rnd() * 0.4);
      }
      for (let i = 0; i < 260; i++) {
        const r = Math.pow(rnd(), 1.8) * 0.28, th = rnd() * Math.PI * 2;
        addPoint(Math.cos(th) * r, Math.sin(th) * r, 0.6 + rnd() * 1.2, 0.6 + rnd() * 0.4);
      }
      for (let i = 0; i < 300; i++) {
        const r = Math.sqrt(rnd()) * 0.95, th = rnd() * Math.PI * 2;
        addPoint(Math.cos(th) * r, Math.sin(th) * r, 0.3 + rnd() * 0.6, 0.12 + rnd() * 0.15);
      }
    } else if (kind === 'elliptical') {
      for (let i = 0; i < 900; i++) {
        const x = gauss() * 0.42, y = gauss() * 0.42;
        addPoint(x, y, 0.4 + rnd() * 1.1, Math.max(0.12, 0.9 - Math.hypot(x, y) * 1.4));
      }
    } else {
      const clumps = [];
      for (let q = 0; q < 6; q++) clumps.push({ x: (rnd() - 0.5) * 1.3, y: (rnd() - 0.5) * 1.3 });
      for (let i = 0; i < 900; i++) {
        const cl = clumps[i % clumps.length];
        addPoint(cl.x + gauss() * 0.14, cl.y + gauss() * 0.14, 0.4 + rnd() * 1.0, 0.35 + rnd() * 0.5);
      }
    }
    // Background stars that twinkle
    const stars = [];
    for (let i = 0; i < 380; i++) {
      stars.push({ x: rnd() - 0.5, y: rnd() - 0.5, s: 0.4 + rnd() * 1.1, a: 0.25 + rnd() * 0.7, f: 0.0015 + rnd() * 0.004, ph: rnd() * 6.28 });
    }
    // Soft blue nebula haze
    const haze = [];
    const hazeCols = gal.palette.haze;
    for (let i = 0; i < 6; i++) {
      haze.push({ x: rnd() * 1.2 - 0.6, y: rnd() - 0.5, r: 0.5 + rnd() * 0.6, a: 0.07 + rnd() * 0.07, col: hazeCols[i % 3] });
    }
    pg = { pr, names, arms, gal, stars, haze, zoom: 1, panX: 0, panY: 0, drag: null, moved: false, hits: [], touches: new Map(), pinch: 0 };
    document.getElementById('pgTitle').textContent = pr.title;
    document.getElementById('pgHint').textContent = names.length
      ? 'Tap a clan crest to see its members in generation order. Scroll or pinch to zoom.'
      : 'No clans in this project yet.';
    projectScreen.classList.add('hidden');
    pgScreen.classList.remove('hidden');
    pgResize();
  }

  function drawProjectGalaxy(t) {
    if (!pg || pgScreen.classList.contains('hidden')) return;
    const W = window.innerWidth, H = window.innerHeight, c = pgCtx;
    const cx = W / 2 + pg.panX, cy = H / 2 + pg.panY;
    const R = Math.min(W, H) * 0.42 * pg.zoom;
    const rot = t * 0.000015;

    // Deep blue-black sky
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#02040a';
    c.fillRect(0, 0, W, H);

    c.globalCompositeOperation = 'lighter';
    // Nebula haze
    pg.haze.forEach((hz) => {
      const x = cx + hz.x * R, y = cy + hz.y * R * 0.6, rr = hz.r * R;
      const g = c.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, 'rgba(' + hz.col + ',' + hz.a + ')');
      g.addColorStop(1, 'rgba(' + hz.col + ',0)');
      c.fillStyle = g;
      c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    });

    // Background stars, twinkling
    pg.stars.forEach((st) => {
      const tw = 0.55 + 0.45 * Math.sin(t * st.f + st.ph);
      c.fillStyle = '#cfeaff';
      c.globalAlpha = st.a * tw;
      c.beginPath();
      c.arc((st.x + 0.5) * W, (st.y + 0.5) * H, st.s, 0, Math.PI * 2);
      c.fill();
    });

    // Glowing spiral arms
    const gca = Math.cos(pg.gal.rot + rot), gsa = Math.sin(pg.gal.rot + rot);
    pg.arms.forEach((d) => {
      const Y = d.y * pg.gal.tilt;
      const x = cx + (d.x * gca - Y * gsa) * R * 1.7;
      const y = cy + (d.x * gsa + Y * gca) * R * 1.7;
      const tw = 0.7 + 0.3 * Math.sin(t * 0.002 + d.ph);
      c.fillStyle = d.col;
      c.globalAlpha = d.b * tw;
      c.beginPath(); c.arc(x, y, d.s, 0, Math.PI * 2); c.fill();
    });

    // Bright blue-white core
    const core = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.45);
    core.addColorStop(0, pg.gal.palette.core);
    core.addColorStop(0.3, 'rgba(90,200,255,0.3)');
    core.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 1;
    c.fillStyle = core;
    c.beginPath(); c.arc(cx, cy, R * 0.45, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = 'source-over';

    // Clan positions on the screen
    pg.names.forEach((n) => {
      const a = n.angle + rot;
      n.x = cx + Math.cos(a) * n.r * R;
      n.y = cy + Math.sin(a) * n.r * R * 0.6;
    });

    // Neon threads: from the centre to each clan, and between related clans
    c.save();
    c.shadowColor = '#4fd2ff';
    c.shadowBlur = 10;
    c.strokeStyle = 'rgba(120,220,255,0.55)';
    c.lineWidth = 1.2;
    c.beginPath();
    pg.names.forEach((n) => { c.moveTo(cx, cy); c.lineTo(n.x, n.y); });
    c.stroke();
    c.beginPath();
    clanPairs.forEach((pair) => {
      const A = pg.names.find((n) => n.key === pair.a), B = pg.names.find((n) => n.key === pair.b);
      if (!A || !B) return;
      c.moveTo(A.x, A.y);
      c.lineTo(B.x, B.y);
    });
    c.stroke();
    c.restore();

    // Clan crests with a neon halo
    pg.hits = [];
    const k = Math.min(1.3, Math.max(0.8, pg.zoom));
    pg.names.forEach((n, i) => {
      const x = n.x, y = n.y;
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.002 + i);
      c.save();
      c.shadowColor = '#7fe0ff';
      c.shadowBlur = 16 + pulse * 8;
      c.strokeStyle = '#7fe0ff';
      c.lineWidth = 1.5;
      c.globalAlpha = 0.35 + pulse * 0.25;
      c.beginPath(); c.arc(x, y, 22 * k, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 1;
      c.fillStyle = '#000';
      c.beginPath(); c.arc(x, y, 14 * k, 0, Math.PI * 2); c.fill();
      c.lineWidth = 2.5;
      c.strokeStyle = n.color;
      c.stroke();
      c.restore();
      c.fillStyle = n.color;
      c.font = '700 ' + Math.round(13 * k) + 'px "Sora", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText((n.name || '?').charAt(0).toUpperCase(), x, y + 1);
      c.fillStyle = '#e6f7ff';
      c.font = '600 ' + Math.round(12 * k) + 'px "Sora", system-ui, sans-serif';
      c.textBaseline = 'top';
      c.fillText(n.name + ' clan', x, y + 26 * k);
      c.fillStyle = '#8fb8d0';
      c.font = Math.round(11 * k) + 'px "Sora", system-ui, sans-serif';
      c.fillText(n.count + (n.count === 1 ? ' member' : ' members'), x, y + 42 * k);
      pg.hits.push({ name: n.name, x, y });
    });
    c.globalAlpha = 1;
  }

  function pgLoop(t) {
    drawProjectGalaxy(t);
    requestAnimationFrame(pgLoop);
  }
  requestAnimationFrame(pgLoop);

  pgCanvas.addEventListener('wheel', (e) => {
    if (!pg) return;
    e.preventDefault();
    pgZoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });

  pgCanvas.addEventListener('pointerdown', (e) => {
    if (!pg) return;
    pg.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pg.touches.size === 1) {
      pg.drag = { x: e.clientX, y: e.clientY, panX: pg.panX, panY: pg.panY };
      pg.moved = false;
    } else if (pg.touches.size === 2) {
      const [a, b] = [...pg.touches.values()];
      pg.pinch = Math.hypot(a.x - b.x, a.y - b.y);
      pg.drag = null;
      pg.moved = true;
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!pg || !pg.touches.has(e.pointerId)) return;
    pg.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pg.touches.size === 2) {
      const [a, b] = [...pg.touches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pg.pinch > 0) pgZoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pg.pinch);
      pg.pinch = d;
      return;
    }
    if (pg.drag) {
      const dx = e.clientX - pg.drag.x, dy = e.clientY - pg.drag.y;
      if (Math.hypot(dx, dy) > 6) pg.moved = true;
      pg.panX = pg.drag.panX + dx;
      pg.panY = pg.drag.panY + dy;
    }
  });

  function pgEndPointer(e) {
    if (!pg || !pg.touches.has(e.pointerId)) return;
    const wasTap = pg.touches.size === 1 && !pg.moved && e.type === 'pointerup';
    pg.touches.delete(e.pointerId);
    if (pg.touches.size < 2) pg.pinch = 0;
    if (pg.touches.size === 0) pg.drag = null;
    if (!wasTap) return;
    let best = null, bestD = 36;   // generous tap area around each crest, so one tap is enough
    pg.hits.forEach((h) => {
      const d = Math.hypot(h.x - e.clientX, h.y - e.clientY);
      if (d < bestD) { bestD = d; best = h; }
    });
    if (best) openProjectClanMembers(pg.pr, best.name);
  }
  window.addEventListener('pointerup', pgEndPointer);
  window.addEventListener('pointercancel', pgEndPointer);
  window.addEventListener('resize', () => { if (!pgScreen.classList.contains('hidden')) pgResize(); });

  document.getElementById('pgZoomIn').addEventListener('click', () => { if (pg) pgZoomAt(window.innerWidth / 2, window.innerHeight / 2, 1.25); });
  document.getElementById('pgZoomOut').addEventListener('click', () => { if (pg) pgZoomAt(window.innerWidth / 2, window.innerHeight / 2, 0.8); });
  document.getElementById('pgZoomReset').addEventListener('click', () => { if (pg) { pg.zoom = 1; pg.panX = 0; pg.panY = 0; } });

  document.getElementById('pgBackBtn').addEventListener('click', () => {
    pgScreen.classList.add('hidden');
    if (pgFrom === 'tree' && treeProject) {
      treeScreen.classList.remove('hidden');
    } else {
      projectScreen.classList.remove('hidden');
      renderProjects();
    }
  });
  document.getElementById('treeClanBtn').addEventListener('click', () => {
    if (!treeProject) return;
    pgFrom = 'tree';
    treeScreen.classList.add('hidden');
    openProjectGalaxy(treeProject);
  });

  /* ----- Delete person (with confirmation) ----- */
  const confirmModal = document.getElementById('confirmModal');
  let confirmAction = null;

  function askConfirm(title, text, onYes) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmText').textContent = text;
    confirmAction = onYes;
    confirmModal.classList.remove('hidden');
    setTimeout(() => document.getElementById('confirmNo').focus(), 50);
  }

  function closeConfirm() {
    confirmAction = null;
    confirmModal.classList.add('hidden');
  }

  document.getElementById('confirmYes').addEventListener('click', () => {
    const fn = confirmAction;
    closeConfirm();
    try {
      if (fn) fn();
    } catch (err) {
      console.error(err);
      toast('Delete failed: ' + (err && err.message ? err.message : 'unknown error'));
    }
  });
  document.getElementById('confirmNo').addEventListener('click', closeConfirm);
  confirmModal.addEventListener('click', (e) => { if (e.target === confirmModal) closeConfirm(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeConfirm(); });

  function deletePerson(p) {
    const pr = treeProject;
    if (!pr || !pr.tree) return;
    pr.tree.people = pr.tree.people.filter((q) => q !== p);
    pr.tree.people.forEach((q) => { q.links = q.links.filter((l) => l.id !== p.id); });

    // Remove them from clan lists, and drop clans that have no members left
    clanRegistry.forEach((c) => { c.members = c.members.filter((m) => m.person !== p); });
    for (let i = clanRegistry.length - 1; i >= 0; i--) {
      if (!clanRegistry[i].members.length) clanRegistry.splice(i, 1);
    }

    // Rebuild the related-clan threads from what is left
    clanPairs.clear();
    projects.forEach((q) => { if (q.tree) q.tree.people.forEach((person) => recordClanPairs(person, q)); });

    if (selectedId === p.id) selectedId = null;
    personCard.classList.remove('show');
    updateTreeHint();
    persistProjects(); histPush();
    toast('Person deleted');
  }

  document.getElementById('pcDelete').addEventListener('click', () => {
    const p = personById(selectedId);
    if (!p) return;
    personCard.classList.remove('show');
    askConfirm(
      'Delete ' + p.first + ' ' + p.last + '?',
      'This removes them and all their connections from the family web. This cannot be undone.',
      () => deletePerson(p)
    );
  });

  /* ----- Shared project view ----- */
  const sharedScreen = document.getElementById('sharedScreen');
  const sharedList = document.getElementById('sharedList');

  function showSharedMessage(text) {
    sharedList.textContent = '';
    const em = document.createElement('p');
    em.className = 'search-empty';
    em.textContent = text;
    sharedList.append(em);
  }

  function renderSharedProject(d) {
    document.getElementById('sharedTitle').textContent = d.title || 'Shared project';
    document.getElementById('sharedDesc').textContent = d.description || 'No description.';
    sharedList.textContent = '';
    const people = Array.isArray(d.people) ? d.people : [];
    if (!people.length) {
      showSharedMessage('No people in this project yet.');
      return;
    }
    people.forEach((q) => {
      const row = document.createElement('div');
      row.className = 'member-row';
      row.style.cursor = 'default';
      const thumb = document.createElement('div');
      thumb.className = 'member-thumb';
      thumb.textContent = (q.first?.[0] || '') + (q.last?.[0] || '');
      const info = document.createElement('div');
      info.className = 'member-info';
      const name = document.createElement('strong');
      name.textContent = (q.first || '') + ' ' + (q.last || '') + (q.isMe ? ' (me)' : '');
      const meta = document.createElement('span');
      const rels = (q.links || []).map((l) => {
        const other = people.find((o) => o.id === l.id);
        return other ? l.rel + ' of ' + other.first + ' ' + other.last : null;
      }).filter(Boolean);
      meta.textContent = (q.clan || 'Unknown') + ' clan · ' +
        (q.gender === 'male' ? 'Male' : q.gender === 'female' ? 'Female' : 'Not specified') + ' · ' +
        (q.status === 'deceased' ? 'Deceased' : 'Living') +
        (rels.length ? ' · ' + rels.join(' · ') : '');
      info.append(name, meta);
      row.append(thumb, info);
      sharedList.append(row);
    });
  }

  // Build the family tree from a shared link and show it read-only
  function openSharedTree(d) {
    const list = (Array.isArray(d.people) ? d.people : []).map((q) => ({
      id: q.id, first: q.first || '', last: q.last || '', clan: q.clan || '',
      gender: q.gender || '', status: q.status || 'living', isMe: !!q.isMe,
      links: (q.links || []).map((l) => ({ id: l.id, rel: l.rel })), x: 0, y: 0
    }));
    if (!list.length) { showSharedMessage('No people in this project yet.'); return; }
    if (list.length > 1) {
      const L = layoutGenerations(list);
      const cx = (L.minX + L.maxX) / 2;
      list.forEach((p) => { const q = L.pos.get(p.id); if (q) { p.x = q.x - cx; p.y = q.y - L.minY; } });
    }
    const maxId = list.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
    const project = {
      title: d.title || 'Shared project', desc: d.description || '', date: '', saved: false,
      tree: { people: list, nextId: maxId + 1 }
    };
    treeReadOnly = true;
    document.body.classList.add('tree-readonly');
    document.body.classList.add('tree-shared');
    homeScreen.classList.add('hidden');
    projectScreen.classList.add('hidden');
    sharedScreen.classList.add('hidden');
    openTree(project);
    updateTreeHint();
  }

  async function openSharedFromHash() {
    const inline = location.hash.match(/^#shared-data=([A-Za-z0-9_-]+)$/);
    const short = location.hash.match(/^#s=([A-Za-z0-9_-]+)$/);
    const legacy = location.hash.match(/^#shared-([a-z0-9]+)$/i);
    if (!inline && !short && !legacy) return;

    homeScreen.classList.add('hidden');
    projectScreen.classList.add('hidden');
    sharedScreen.classList.remove('hidden');
    document.getElementById('sharedTitle').textContent = 'Shared project';
    document.getElementById('sharedDesc').textContent = '';
    sharedList.textContent = '';
    showSharedMessage('Loading shared project…');

    if (inline || short) {
      try {
        const encoded = (short || inline)[1].replace(/-/g, '+').replace(/_/g, '/');
        const binary = atob(encoded + '='.repeat((4 - encoded.length % 4) % 4));
        const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
        const parsed = JSON.parse(new TextDecoder().decode(bytes));
        const data = short ? expandShare(parsed) : parsed;
        if (!data || data.format !== 'abd-family-web-shared' || !Array.isArray(data.people)) {
          throw new Error('Invalid shared project');
        }
        openSharedTree(data);
      } catch (err) {
        showSharedMessage('This shared project link is invalid or incomplete.');
      }
      return;
    }

    // Keep older database-backed share links working where that service exists.
    const db = await getDb();
    if (!db) {
      showSharedMessage('This is an older share link. Create a new link from the project menu.');
      return;
    }
    try {
      const snap = await db.doc('shared/' + legacy[1]).get();
      if (!snap.exists) {
        showSharedMessage('This shared project is not available.');
        return;
      }
      openSharedTree(snap.data());
    } catch (err) {
      showSharedMessage('This shared project could not be loaded.');
    }
  }

  document.getElementById('sharedBackBtn').addEventListener('click', () => {
    sharedScreen.classList.add('hidden');
    history.replaceState(null, '', location.pathname + location.search);
    homeScreen.classList.remove('hidden');
  });

  /* ----- About us ----- */
  const aboutScreen = document.getElementById('aboutScreen');
  let aboutReturn = 'home';
  function showAbout(from) {
    aboutReturn = from;
    if (from === 'home') homeScreen.classList.add('hidden');
    else projectScreen.classList.add('hidden');
    aboutScreen.classList.remove('hidden');
    aboutScreen.scrollTop = 0;
  }
  function backFromAbout() {
    aboutScreen.classList.add('hidden');
    if (aboutReturn === 'home') homeScreen.classList.remove('hidden');
    else { projectScreen.classList.remove('hidden'); renderProjects(); }
  }
  document.getElementById('aboutBtn').addEventListener('click', () => showAbout('home'));
  document.getElementById('aboutBtnProjects').addEventListener('click', () => showAbout('projects'));
  const profilePage = document.getElementById('profilePage');
  const profileScrim = document.getElementById('profileScrim');
  function setProfileOpen(open) {
    profilePage.classList.toggle('open', open);
    profileScrim.classList.toggle('open', open);
  }
  document.getElementById('profileBtn').addEventListener('click', () => { updateProfileCounts(); setProfileOpen(true); });
  profileScrim.addEventListener('click', () => setProfileOpen(false));
  document.getElementById('profileHelp').addEventListener('click', () => { setProfileOpen(false); openHelp(); returnToProfileWhenClosed(helpModal); });
  document.getElementById('profileAbout').addEventListener('click', () => { setProfileOpen(false); showAbout('home'); returnToProfileWhenClosed(document.getElementById('aboutScreen')); });
  document.getElementById('profileLanguage').addEventListener('click', () => { setProfileOpen(false); openLangModal(); returnToProfileWhenClosed(langModal); });
  // Share page: shows the link for one project
  const shareScreen = document.getElementById('shareScreen');
  const shareLinkBox = document.getElementById('shareLinkBox');
  let shareReturnHome = true;
  function showShareScreen(title, link) {
    shareReturnHome = !homeScreen.classList.contains('hidden');
    homeScreen.classList.add('hidden');
    projectScreen.classList.add('hidden');
    document.getElementById('shareProjName').textContent = title;
    shareLinkBox.value = link;
    shareScreen.classList.remove('hidden');
    shareScreen.scrollTop = 0;
  }
  document.getElementById('shareBackBtn').addEventListener('click', () => {
    shareScreen.classList.add('hidden');
    if (shareReturnHome) homeScreen.classList.remove('hidden');
    else { projectScreen.classList.remove('hidden'); renderProjects(); }
  });
  document.getElementById('shareCopyBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(shareLinkBox.value); toast('Link copied'); }
    catch (err) { shareLinkBox.select(); toast('Select the link and copy it'); }
  });
  document.getElementById('shareNativeBtn').addEventListener('click', () =>
    shareLink(shareLinkBox.value, document.getElementById('shareProjName').textContent));
  const profileSharePage = document.getElementById('profileSharePage');
  const profileShareItems = document.getElementById('profileShareItems');
  function buildShareLink(p) {
    const shareData = {
      format: 'abd-family-web-shared', version: 1, title: p.title, description: p.desc || '',
      people: (p.tree && Array.isArray(p.tree.people) ? p.tree.people : []).map((q) => ({
        id: q.id, first: q.first || '', last: q.last || '', clan: q.clan || '',
        gender: q.gender || '', status: q.status || 'living', isMe: !!q.isMe,
        links: (q.links || []).map((l) => ({ id: l.id, rel: l.rel }))
      }))
    };
    return location.origin + location.pathname + '#s=' + encodeShortShare(shareData);
  }
  // Share page: one link per saved project, shown on its own page
  function openProfileSharePage() {
    homeScreen.classList.add('hidden');
    profileShareItems.textContent = '';
    const canLink = location.protocol === 'https:' || location.protocol === 'http:' || location.hostname === 'localhost';
    if (!projects.length) {
      const em = document.createElement('p');
      em.textContent = 'No projects to share yet.';
      profileShareItems.append(em);
    }
    if (!canLink) {
      const em = document.createElement('p');
      em.textContent = 'Host this website online first to create a public HTTPS link.';
      profileShareItems.append(em);
    }
    if (canLink) projects.forEach((p) => {
      const card = document.createElement('div');
      card.style.cssText = 'background:linear-gradient(160deg,#1a1d1e 0%,#0d0f10 70%);border-radius:30px;padding:20px;margin-bottom:18px;box-shadow:0 0 0 1px rgba(60,255,122,.12);';
      const name = document.createElement('p');
      name.textContent = p.title;
      name.style.cssText = 'font-family:Audiowide,Sora,sans-serif;font-size:1.05rem;margin:0 0 12px;';
      const box = document.createElement('textarea');
      box.className = 'input';
      box.readOnly = true;
      box.rows = 3;
      box.style.width = '100%';
      box.value = buildShareLink(p);
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'white-clay dark';
      copy.style.marginTop = '12px';
      copy.textContent = 'Copy link';
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(box.value); toast('Link copied'); }
        catch (err) { box.select(); toast('Select the link and copy it'); }
      });
      card.append(name, box, copy);
      profileShareItems.append(card);
    });
    profileSharePage.classList.remove('hidden');
    profileSharePage.scrollTop = 0;
  }
  document.getElementById('profileShareBack').addEventListener('click', () => {
    profileSharePage.classList.add('hidden');
    homeScreen.classList.remove('hidden');
  });
  document.getElementById('profileShare').addEventListener('click', () => { setProfileOpen(false); openProfileSharePage(); returnToProfileWhenClosed(profileSharePage); });
  // When a page opened from the profile closes (Back), the profile opens again
  function returnToProfileWhenClosed(node) {
    if (!node) return;
    const mo = new MutationObserver(() => {
      if (node.classList.contains('hidden')) { mo.disconnect(); setProfileOpen(true); }
    });
    mo.observe(node, { attributes: true, attributeFilter: ['class'] });
  }
  // Counts for the Projects and Clans rows
  function updateProfileCounts() {
    rebuildClanRegistry();
    document.getElementById('profileProjectCount').textContent = projects.length;
    document.getElementById('profileClanCount').textContent = clanRegistry.length;
  }
  // Projects row opens the projects page
  document.getElementById('profileProjectsRow').addEventListener('click', () => {
    setProfileOpen(false);
    treeScreen.classList.add('hidden');
    homeScreen.classList.add('hidden');
    projectScreen.classList.remove('hidden');
    renderProjects();
  });
  // Clans row opens the clan view: crests with details on tap
  document.getElementById('profileClansRow').addEventListener('click', () => {
    setProfileOpen(false);
    document.getElementById('clanViewBtn').click();
  });
  // Log out is shown only when a Google account is linked (guest mode hides it)
  let googleAccount = null;
  const profileLogoutBtn = document.getElementById('profileLogout');
  function renderAccount() {
    profileLogoutBtn.style.display = googleAccount ? 'flex' : 'none';
  }
  profileLogoutBtn.addEventListener('click', () => {
    googleAccount = null;
    renderAccount();
    setProfileOpen(false);
    setProfileOpen(true);
  });
  renderAccount();
  document.getElementById('profileSettings').addEventListener('click', () => {
    setProfileOpen(false);
    settingsFromProfile = true;
    showSettings(null);
  });
  document.getElementById('aboutBackBtn').addEventListener('click', backFromAbout);

  /* ----- Rename project ----- */
  const renameModal = document.getElementById('renameModal');
  const renTitle = document.getElementById('renTitle');
  const renDesc = document.getElementById('renDesc');
  const renError = document.getElementById('renError');
  let renameIdx = -1;

  function openRename(i) {
    renameIdx = i;
    renTitle.value = projects[i].title;
    renDesc.value = projects[i].desc || '';
    renError.textContent = '';
    renameModal.classList.remove('hidden');
    setTimeout(() => { renTitle.focus(); renTitle.select(); }, 50);
  }

  function closeRename() { renameModal.classList.add('hidden'); }

  document.getElementById('renameForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = renTitle.value.trim();
    if (!title) { renError.textContent = 'Please enter a project title.'; renTitle.focus(); return; }
    projects[renameIdx].title = title;
    projects[renameIdx].desc = renDesc.value.trim();
    persistProjects();
    closeRename();
    renderProjects();
    toast('Project renamed');
  });
  document.getElementById('renCancel').addEventListener('click', closeRename);
  renameModal.addEventListener('click', (e) => { if (e.target === renameModal) closeRename(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeRename(); });

  renderProjects();
  addBtn.addEventListener('click', showProjects);
  document.getElementById('backBtn').addEventListener('click', backToHome);
  document.getElementById('newProjectBtn').addEventListener('click', openProjectModal);
  document.getElementById('cancelProjectBtn').addEventListener('click', closeProjectModal);
  projectModal.addEventListener('click', (e) => { if (e.target === projectModal) closeProjectModal(); });
  document.addEventListener('click', () => {
    if (openMenu !== -1) { openMenu = -1; renderProjects(); }
  });
  window.addEventListener('beforeunload', persistProjects);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeProjectModal();
      if (openMenu !== -1) { openMenu = -1; renderProjects(); }
    }
  });
  /* ----- Undo / redo (family web tree) ----- */
  const undoBtn = document.getElementById('undoBtn');
  const redoBtn = document.getElementById('redoBtn');
  let hStates = [], hIdx = -1;
  function histSnap() {
    if (!treeProject || !treeProject.tree) return '';
    return JSON.stringify({ nextId: treeProject.tree.nextId, people: treeProject.tree.people.map(({ img, ...q }) => q) });
  }
  function histUI() {
    undoBtn.disabled = !(hIdx > 0);
    redoBtn.disabled = !(hIdx >= 0 && hIdx < hStates.length - 1);
  }
  function histReset() { hStates = [histSnap()]; hIdx = 0; histUI(); }
  function histPush() {
    const s = histSnap();
    if (s === hStates[hIdx]) { histUI(); return; }
    hStates = hStates.slice(0, hIdx + 1);
    hStates.push(s);
    if (hStates.length > 40) hStates.shift();
    hIdx = hStates.length - 1;
    histUI();
  }
  function histApply(i) {
    if (!treeProject || i < 0 || i >= hStates.length) return;
    hIdx = i;
    const d = JSON.parse(hStates[i]);
    treeProject.tree.nextId = d.nextId;
    treeProject.tree.people = d.people;
    restoreProjectImages(treeProject);
    rebuildClanRegistry();
    persistProjects();
    selectedId = null;
    personCard.classList.remove('show');
    updateTreeHint();
    histUI();
  }
  function undo() { if (hIdx > 0) { histApply(hIdx - 1); toast('Undone'); } }
  function redo() { if (hIdx < hStates.length - 1) { histApply(hIdx + 1); toast('Redone'); } }
  undoBtn.addEventListener('click', undo);
  redoBtn.addEventListener('click', redo);
  document.addEventListener('keydown', (e) => {
    if (treeScreen.classList.contains('hidden')) return;
    if (isViewOnly()) return;
    if (!document.getElementById('personModal').classList.contains('hidden')) return;
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '')) return;
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    else if (k === 'y') { e.preventDefault(); redo(); }
  });

  /* ----- Full screen / focus view (home + tree) ----- */
  function inFocus() { return document.body.classList.contains('focus-mode'); }
  function fsUI() {
    const on = inFocus();
    ['fsHome', 'fsTree', 'fsPg'].forEach((id) => {
      const b = document.getElementById(id);
      b.setAttribute('aria-label', on ? 'Exit full screen view' : 'Full screen view');
      b.title = on ? 'Exit full screen view' : 'Full screen view';
    });
  }
  function enterFocus() {
    document.body.classList.add('focus-mode');
    fsUI();
    const el = document.documentElement;
    try {
      if (el.requestFullscreen) { const r = el.requestFullscreen(); if (r && r.catch) r.catch(() => {}); }
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch (err) { /* browsers without the Fullscreen API still get the clean view */ }
  }
  function exitFocus() {
    if (!inFocus()) return;
    document.body.classList.remove('focus-mode');
    fsUI();
    try {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (err) {}
  }
  ['fsHome', 'fsTree', 'fsPg'].forEach((id) => document.getElementById(id).addEventListener('click', () => { if (inFocus()) exitFocus(); else enterFocus(); }));
  const onFsChange = () => { if (!document.fullscreenElement && !document.webkitFullscreenElement && inFocus()) exitFocus(); };
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') exitFocus(); });

  /* ----- Help: image by image guide with a working practice model ----- */
  const helpModal = document.getElementById('helpModal');
  const hpStage = document.getElementById('hpStage');
  const SV = (b) => '<svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"><rect width="320" height="180" fill="#050505"/>' + b + '</svg>';
  const hb = (x, y, w, t, light) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="20" rx="8" fill="' + (light ? '#ececec' : '#2a2a2a') + '"/><text x="' + (x + w / 2) + '" y="' + (y + 13.5) + '" text-anchor="middle" font-size="8.5" font-weight="600" fill="' + (light ? '#000' : '#eee') + '">' + t + '</text>';
  const hi = (x, y, g) => '<rect x="' + x + '" y="' + y + '" width="20" height="20" rx="7" fill="#2a2a2a"/>' + (g || '<circle cx="' + (x + 10) + '" cy="' + (y + 10) + '" r="5" fill="none" stroke="#eee" stroke-width="1.3"/>');
  const hn = (x, y, t, g, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 15) + '" fill="#111" stroke="' + (g ? '#3cff7a' : '#bbb') + '" stroke-width="1.6"/><text x="' + x + '" y="' + (y + 3) + '" text-anchor="middle" font-size="8" fill="#eee">' + t + '</text>';
  const hl = (a, b, c, d) => '<line x1="' + a + '" y1="' + b + '" x2="' + c + '" y2="' + d + '" stroke="#5a605d" stroke-width="1.3"/>';
  const ht = (x, y) => '<circle class="hp-tap" cx="' + x + '" cy="' + y + '" r="6" fill="none" stroke="#3cff7a" stroke-width="2"/><circle cx="' + x + '" cy="' + y + '" r="3.2" fill="#3cff7a"/>';
  const hx = (x, y, t, s, f) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="' + (s || 9) + '" fill="' + (f || '#8b918e') + '">' + t + '</text>';
  const brand = '<text x="14" y="22" font-size="9" fill="#fff" font-weight="600">ΔBD <tspan fill="#3cff7a">FAMILY WEB</tspan></text>';
  const topIcons = (extra) => hi(220, 10) + hi(246, 10) + hb(272, 10, 40, 'Add', true) + (extra || '');
  const STEPS = [
    { t: 'Welcome to the galaxy', d: 'The home page is a galaxy of clan crests. Drag to look around, pinch (or Ctrl + scroll) to zoom, and tap a crest to see the family inside it.',
      s: () => SV(hl(80, 100, 160, 80) + hl(160, 80, 240, 110) + hl(160, 80, 150, 40) + hn(80, 100, 'Nair', 0) + hn(160, 80, 'Pillai', 1, 19) + hn(240, 110, 'Menon', 0) + hn(150, 40, 'Iyer', 0, 12) + ht(160, 80) + hx(160, 168, 'Tap a crest to open its family')) },
    { t: 'Add a project', d: 'Press "Projects" at the top right. A project is one family web, for example "My family". Then press "+ Add new project" and give it a name.',
      s: () => SV(brand + hi(14, 36) + hi(40, 36, '<text x="50" y="50" text-anchor="middle" font-size="11" fill="#eee">?</text>') + '<rect x="68" y="36" width="140" height="20" rx="10" fill="#101010"/>' + hx(138, 50, 'Search clan or family', 8) + hb(222, 36, 84, 'Projects', true) + ht(264, 46) + hx(160, 120, 'Top bar of the home page', 9)) },
    { t: 'Open your project', d: 'Your projects are listed as cards. Tap a card to open its family web, or use the ⋮ menu to rename, save, share, open its settings or delete it.',
      s: () => SV(hx(60, 26, 'Projects', 12, '#fff') + hb(200, 12, 108, '+ Add new project', true) + '<rect x="16" y="50" width="130" height="80" rx="14" fill="#101010" stroke="#333"/>' + hx(81, 84, 'My family', 11, '#fff') + hx(81, 102, 'Tap to open', 8) + ht(81, 90) + '<rect x="160" y="50" width="130" height="80" rx="14" fill="#101010" stroke="#222"/>') },
    { t: 'Add yourself first', d: 'In the family web page press "+ Add person". Fill the name, clan, gender and status, then choose "Me" for the very first person. You become the first thread of the web.',
      s: () => SV(hi(172, 10, '<path d="M6 10h8M10 6v8" stroke="#eee" stroke-width="1.4"/>') + hb(200, 10, 40, 'Back') + hb(246, 10, 66, '+ Add person', true) + ht(279, 20) + hn(160, 100, 'Me', 1, 20)) },
    { t: 'Add relatives and friends', d: 'Tap anyone in the web to open their card, then press "Add relative". Pick who they are connected to and the relation, such as Father, Sibling or Friend.',
      s: () => SV(hl(160, 50, 90, 80) + hl(160, 50, 230, 80) + hn(160, 50, 'Me', 1) + hn(90, 80, 'Father') + hn(230, 80, 'Mother') + '<rect x="50" y="112" width="220" height="56" rx="14" fill="#0b0b0b" stroke="#444"/>' + hb(58, 144, 48, 'Add relative', true) + hb(110, 144, 36, 'Delete') + hb(150, 144, 40, 'Modify', true) + hb(194, 144, 38, 'Close') + hx(160, 130, 'Me · Living · 1 thread', 8) + ht(82, 154)) },
    { t: 'Move, zoom and look around', d: 'Drag a person to move them. Drag empty space to pan. Pinch with two fingers, or Ctrl + scroll on a computer, to zoom. Use the + and − keys or the zoom buttons on the home page too.',
      s: () => SV(hl(90, 100, 160, 70) + hl(160, 70, 230, 100) + hn(90, 100, 'Dad') + hn(230, 100, 'Mom') + '<g class="hp-move">' + hn(160, 70, 'Me', 1) + '<circle cx="160" cy="70" r="4" fill="#3cff7a"/></g>' + hx(160, 160, 'Drag a person to move it')) },
    { t: 'Undo and redo', d: 'Made a mistake? Use the arrows at the top right of the family web page. Undo steps back through added, edited, deleted or moved people, and redo brings them back. On a computer you can also press Ctrl + Z and Ctrl + Y.',
      s: () => SV(hi(206, 10, '<path d="M8 12 5 9l3-3M5 9h6a3 3 0 0 1 0 6H9" fill="none" stroke="#eee" stroke-width="1.3"/>') + hi(232, 10, '<path d="m12 12 3-3-3-3M15 9H9a3 3 0 0 0 0 6h2" fill="none" stroke="#eee" stroke-width="1.3"/>') + hb(258, 10, 54, 'Add person', true) + ht(216, 20) + hn(120, 100, 'Me', 1) + hn(200, 120, 'New') + hl(120, 100, 200, 120) + hx(160, 168, 'Undo removes "New"; redo brings it back')) },
    { t: 'Full screen view', d: 'Press the corner button at the bottom left, on the home page or the family web page, to hide all tools and see only the family members and clan webs. Press it again, or Esc, to bring the tools back.',
      s: () => SV(hl(90, 70, 160, 90) + hl(160, 90, 235, 60) + hn(90, 70, 'Dad') + hn(160, 90, 'Me', 1) + hn(235, 60, 'Mom') + '<rect x="12" y="144" width="24" height="24" rx="8" fill="#2a2a2a"/><path d="M19 152v-3h3M33 152v-3h-3M19 160v3h3M33 160v3h-3" transform="translate(-6 3)" fill="none" stroke="#eee" stroke-width="1.3"/>' + ht(24, 156) + hx(190, 164, 'Only the web, no buttons')) },
    { t: 'Arrange by generation', d: 'Press the arrange icon at the top of the family web page to tidy everyone into rows, one row per generation. Imported files are arranged this way automatically.',
      s: () => SV(hi(194, 10, '<path d="M6 7h8M5 10h10M6 13h8" stroke="#eee" stroke-width="1.4" fill="none"/>') + hi(220, 10) + hb(246, 10, 66, '+ Add person', true) + ht(204, 20) + hl(110, 70, 160, 110) + hl(210, 70, 160, 110) + hl(160, 110, 160, 150) + hn(110, 70, 'Dad') + hn(210, 70, 'Mom') + hn(160, 110, 'Me', 1) + hn(160, 150, 'Son', 0, 13) + hx(50, 74, 'Gen 1', 8) + hx(50, 114, 'Gen 2', 8) + hx(50, 154, 'Gen 3', 8)) },
    { t: 'Clan view (galaxy)', d: 'Press the galaxy button at the bottom of the family web page to see the clans of that project as crests in space. Tap a clan crest to see its members in generation order.',
      s: () => SV('<circle cx="160" cy="90" r="44" fill="none" stroke="#2a2f2d" stroke-width="1"/><circle cx="160" cy="90" r="72" fill="none" stroke="#1c201e" stroke-width="1"/>' + hn(160, 90, 'Nair', 1, 19) + hn(108, 62, 'Menon', 0, 14) + hn(214, 118, 'Pillai', 0, 14) + hn(122, 140, 'Iyer', 0, 12) + ht(160, 90) + hx(160, 172, 'Tap a clan crest to see its members')) },
    { t: 'Choose your language', d: 'Press the globe icon on the family web page to show names and labels in English, Tamil, Malayalam, Arabic, Hindi, Japanese or Mandarin. Arabic switches the page to right to left.',
      s: () => SV(hi(194, 10, '<circle cx="204" cy="20" r="6" fill="none" stroke="#3cff7a" stroke-width="1.3"/><path d="M198 20h12" stroke="#3cff7a" stroke-width="1.2"/>') + ht(204, 20) + hb(70, 44, 180, 'English', true) + hb(70, 70, 180, 'தமிழ்') + hb(70, 96, 180, 'മലയാളം') + hb(70, 122, 180, 'العربية') + hx(160, 168, 'Pick a language from the list')) },
    { t: 'Save, share and keep a copy', d: 'In a project\u2019s ⋮ menu use Save to mark it saved, or Share to get a read-only link that anyone can open. Press the gear icon on the projects page to export everything as CSV or JSON, or to import a file again.',
      s: () => SV('<rect x="170" y="20" width="120" height="108" rx="12" fill="#0b0b0b" stroke="#444"/>' + hx(230, 40, 'Rename', 9, '#eee') + hx(230, 58, 'Save', 9, '#eee') + hx(230, 76, 'Share', 9, '#3cff7a') + hx(230, 94, 'Settings', 9, '#eee') + hx(230, 112, 'Delete', 9, '#ff7a7a') + ht(230, 72) + '<rect x="20" y="40" width="130" height="70" rx="14" fill="#101010" stroke="#333"/>' + hx(85, 70, 'My family', 11, '#fff') + hx(85, 90, '⋮ Project options', 8) + hx(160, 160, 'Export and import: gear icon on the Projects page')) },
    { t: 'Try it yourself', d: 'This small model works like the real thing. Drag the people, tap one to select it, add a person to connect to it, then try Undo and Redo.', live: true }
  ];
  let hpI = 0;
  const hpDots = document.getElementById('hpDots');
  STEPS.forEach((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Step ' + (i + 1)); b.addEventListener('click', () => hpGo(i)); hpDots.append(b); });

  // Practice model
  const PNAMES = ['Father', 'Mother', 'Sibling', 'Friend', 'Uncle', 'Cousin', 'Aunt', 'Niece'];
  let pm = null, pS = [], pI = 0, pSel = 0, pDrag = null, pMoved = false;
  const pSeed = () => ({ n: [{ x: 160, y: 80, t: 'Me' }, { x: 90, y: 50, t: 'Dad' }, { x: 230, y: 50, t: 'Mom' }], l: [[0, 1], [0, 2]], k: 0 });
  function pSnapPush() { const s = JSON.stringify(pm); if (s === pS[pI]) return; pS = pS.slice(0, pI + 1); pS.push(s); pI = pS.length - 1; pDraw(); }
  function pDraw() {
    const sv = document.getElementById('hpLive'); if (!sv) return;
    let o = '<rect width="320" height="160" fill="#050505"/>';
    pm.l.forEach(([a, b]) => { o += hl(pm.n[a].x, pm.n[a].y, pm.n[b].x, pm.n[b].y); });
    pm.n.forEach((q, i) => { o += '<g data-i="' + i + '">' + hn(q.x, q.y, q.t, i === pSel, 15) + '</g>'; });
    sv.innerHTML = o;
    document.getElementById('pUndo').disabled = pI <= 0;
    document.getElementById('pRedo').disabled = pI >= pS.length - 1;
  }
  function pLoad(i) { pI = i; pm = JSON.parse(pS[i]); if (pSel >= pm.n.length) pSel = 0; pDraw(); }
  function pAdd() {
    if (pm.n.length >= 12) return;
    const base = pm.n[pSel], a = pm.k * 1.1 + 0.6, k = pm.n.length;
    const x = Math.min(300, Math.max(20, base.x + Math.cos(a) * 52)), y = Math.min(140, Math.max(20, base.y + Math.sin(a) * 46));
    pm.n.push({ x, y, t: PNAMES[pm.k % PNAMES.length] }); pm.l.push([pSel, k]); pm.k++; pSel = k; pSnapPush();
  }
  function pStart() { pm = pSeed(); pS = [JSON.stringify(pm)]; pI = 0; pSel = 0; pDraw(); }
  function pBuild() {
    hpStage.innerHTML = '<div class="hp-practice"><svg id="hpLive" viewBox="0 0 320 160" aria-label="Practice family web"></svg><div class="hp-practice-bar"><button class="white-clay" type="button" id="pAdd">+ Person</button><button class="white-clay" type="button" id="pUndo">Undo</button><button class="white-clay" type="button" id="pRedo">Redo</button><button class="white-clay" type="button" id="pReset">Reset</button></div></div>';
    const sv = document.getElementById('hpLive');
    const pt = (e) => { const r = sv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 320, y: (e.clientY - r.top) / r.height * 160 }; };
    sv.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('[data-i]'); if (!g) return;
      pDrag = Number(g.dataset.i); pSel = pDrag; pMoved = false; sv.setPointerCapture(e.pointerId); pDraw();
    });
    sv.addEventListener('pointermove', (e) => {
      if (pDrag === null) return; const p = pt(e);
      pm.n[pDrag].x = Math.min(305, Math.max(15, p.x)); pm.n[pDrag].y = Math.min(145, Math.max(15, p.y)); pMoved = true; pDraw();
    });
    const up = () => { if (pDrag === null) return; pDrag = null; if (pMoved) pSnapPush(); };
    sv.addEventListener('pointerup', up); sv.addEventListener('pointercancel', up);
    document.getElementById('pAdd').addEventListener('click', pAdd);
    document.getElementById('pUndo').addEventListener('click', () => { if (pI > 0) pLoad(pI - 1); });
    document.getElementById('pRedo').addEventListener('click', () => { if (pI < pS.length - 1) pLoad(pI + 1); });
    document.getElementById('pReset').addEventListener('click', pStart);
    pStart();
  }

  function hpGo(i) {
    hpI = Math.max(0, Math.min(STEPS.length - 1, i));
    const s = STEPS[hpI];
    document.getElementById('hpCount').textContent = 'Step ' + (hpI + 1) + ' of ' + STEPS.length;
    document.getElementById('hpTitle').textContent = s.t;
    document.getElementById('hpText').textContent = s.d;
    if (s.live) pBuild(); else hpStage.innerHTML = s.s();
    [...hpDots.children].forEach((b, k) => b.classList.toggle('on', k === hpI));
    document.getElementById('hpPrev').disabled = hpI === 0;
    document.getElementById('hpPrev').style.opacity = hpI === 0 ? '0.4' : '';
    document.getElementById('hpNext').textContent = hpI === STEPS.length - 1 ? 'Done' : 'Next';
  }
  function openHelp() { helpModal.classList.remove('hidden'); hpGo(0); }
  function closeHelp() { helpModal.classList.add('hidden'); }
  document.getElementById('helpBtn').addEventListener('click', openHelp);
  document.getElementById('hpClose').addEventListener('click', closeHelp);
  document.getElementById('hpPrev').addEventListener('click', () => hpGo(hpI - 1));
  document.getElementById('hpNext').addEventListener('click', () => { if (hpI === STEPS.length - 1) closeHelp(); else hpGo(hpI + 1); });
  helpModal.addEventListener('click', (e) => { if (e.target === helpModal) closeHelp(); });
  document.addEventListener('keydown', (e) => {
    if (helpModal.classList.contains('hidden')) return;
    if (e.key === 'Escape') closeHelp();
    else if (e.key === 'ArrowRight') hpGo(hpI + 1);
    else if (e.key === 'ArrowLeft') hpGo(hpI - 1);
  });
  // Swipe between steps on touch screens (not on the practice model)
  let swX = null;
  hpStage.addEventListener('pointerdown', (e) => { swX = STEPS[hpI].live ? null : e.clientX; });
  hpStage.addEventListener('pointerup', (e) => {
    if (swX === null) return;
    const dx = e.clientX - swX; swX = null;
    if (Math.abs(dx) > 50) hpGo(hpI + (dx < 0 ? 1 : -1));
  });

  /* ----- Tree page -> galaxy clan view ----- */
  document.getElementById('clanViewBtn').addEventListener('click', () => {
    exitFocus();
    closePersonModal();
    personCard.classList.remove('show');
    rebuildClanRegistry();
    treeScreen.classList.add('hidden');
    projectScreen.classList.add('hidden');
    homeScreen.classList.remove('hidden');
    if (window.__homeBg) window.__homeBg.focusClanView();
  });

  openSharedFromHash();

  // The authentication UI is defined later in this classic script, outside this app IIFE.
  // Expose only the existing client and narrow helper functions it already needs.
  window.abdSupabase = abdSupabase;
  window.abdSyncFromCloud = abdSyncFromCloud;
  window.abdCloudStatus = abdCloudStatus;
  window.abdHandleAuthenticatedSession = abdHandleAuthenticatedSession;
  window.abdCompleteGoogleOtp = async function () {
    const { data, error } = await abdSupabase.auth.getSession();
    if (error) throw error;
    const session = data.session;
    if (!session?.user) throw new Error('Your Google session expired. Please sign in again.');
    const tokenPart = (session.access_token || '').split('.')[1] || '';
    const normalized = tokenPart.replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(normalized + '='.repeat((4 - normalized.length % 4) % 4)));
    abdGoogleOtpVerifiedSessionId = claims.session_id || '';
    if (!abdGoogleOtpVerifiedSessionId) throw new Error('Could not verify this login session. Please sign in again.');
    abdGoogleOtpChallengeSessionId = '';
    await abdSyncFromCloud(session.user);
  };
})();

/* ----- Back navigation: phone back gesture, Android back button, browser back and in-app Back buttons ----- */
(() => {
  const el = (id) => document.getElementById(id);
  const press = (id) => { const b = el(id); if (b) b.click(); };
  const shown = (id) => () => !el(id).classList.contains('hidden');

  // Every screen and popup that sits on top of the home page, and how it closes
  const layers = [
    { node: el('helpModal'), open: shown('helpModal'), close: () => press('hpClose') },
    { node: el('groupModal'), open: shown('groupModal'), close: () => press('gClose') },
    { node: el('personModal'), open: shown('personModal'), close: () => press('pCancel') },
    { node: el('langModal'), open: shown('langModal'), close: () => press('langClose') },
    { node: el('relPickModal'), open: shown('relPickModal'), close: () => press('relPickClose') },
    { node: el('childOrderModal'), open: shown('childOrderModal'), close: () => press('childOrderClose') },
    { node: el('confirmModal'), open: shown('confirmModal'), close: () => press('confirmNo') },
    { node: el('renameModal'), open: shown('renameModal'), close: () => press('renCancel') },
    { node: el('projectModal'), open: shown('projectModal'), close: () => press('cancelProjectBtn') },
    { node: el('personCard'), open: () => el('personCard').classList.contains('show'), close: () => press('pcClose') },
    { node: el('pgScreen'), open: shown('pgScreen'), close: () => press('pgBackBtn') },
    { node: el('treeScreen'), open: shown('treeScreen'), close: () => press('treeBackBtn') },
    { node: el('settingsScreen'), open: shown('settingsScreen'), close: () => press('settingsBackBtn') },
    { node: el('sharedScreen'), open: shown('sharedScreen'), close: () => press('sharedBackBtn') },
    { node: el('aboutScreen'), open: shown('aboutScreen'), close: () => press('aboutBackBtn') },
    { node: el('projectScreen'), open: shown('projectScreen'), close: () => press('backBtn') },
  ];

  const stack = [];          // open layers, oldest first
  let hasSentinel = false;   // true while one extra history entry stands for "something is open"
  let pendingPops = 0;       // history moves we made ourselves, to ignore their popstate

  // Keep the history in step with what is open on screen
  function sync() {
    const openNow = layers.filter((L) => L.open());
    for (let i = stack.length - 1; i >= 0; i--) {
      if (!openNow.includes(stack[i])) stack.splice(i, 1);
    }
    for (const L of openNow) {
      if (!stack.includes(L)) stack.push(L);
    }
    if (stack.length && !hasSentinel) {
      history.pushState({ layers: stack.length }, '');
      hasSentinel = true;
    } else if (!stack.length && hasSentinel) {
      hasSentinel = false;
      pendingPops++;
      history.back();
    }
  }

  // A Back gesture or button press closes the top-most open layer
  window.addEventListener('popstate', () => {
    if (pendingPops > 0) { pendingPops--; return; }
    hasSentinel = false;
    const top = stack.pop();
    if (top) top.close();
    sync();
  });

  // Any change to what is shown (opening or closing a screen or popup) updates the history
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });

  // Swipe right from the left edge: the top page follows your finger, then slides away or springs back
  const EASE = 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)';
  let swipe = null;
  const finishSwipe = (node, slideOut) => {
    node.style.transition = EASE;
    node.style.transform = slideOut ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)';
    setTimeout(() => {
      node.style.transition = '';
      node.style.transform = '';
      if (slideOut) {
        const top = stack.pop();
        if (top) top.close();
      }
      sync();
    }, 220);
  };
  window.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    if (e.touches.length !== 1 || t.clientX > 32 || !stack.length) { swipe = null; return; }
    const top = stack[stack.length - 1];
    swipe = { x: t.clientX, y: t.clientY, t: Date.now(), lock: null, dx: 0, node: top.node };
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (!swipe || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
    if (swipe.lock === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) swipe.lock = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
    if (swipe.lock !== 'h' || !swipe.node) return;
    swipe.dx = Math.max(0, dx);
    swipe.node.style.transition = 'none';
    swipe.node.style.transform = 'translate3d(' + swipe.dx + 'px, 0, 0)';
  }, { passive: true });
  window.addEventListener('touchcancel', () => {
    if (swipe && swipe.node && swipe.lock === 'h') finishSwipe(swipe.node, false);
    swipe = null;
  }, { passive: true });
  window.addEventListener('touchend', (e) => {
    if (!swipe) return;
    const t = e.changedTouches[0];
    const dx = swipe.lock === 'h' ? swipe.dx : 0, dt = Date.now() - swipe.t;
    const node = swipe.node, wasHorizontal = swipe.lock === 'h';
    swipe = null;
    if (!wasHorizontal || !node) return;
    const go = stack.length && (dx > window.innerWidth * 0.35 || (dx > 50 && dt < 250));
    finishSwipe(node, !!go);
  }, { passive: true });

  sync();
})();

// --- block 2 ---
(function introGlobe() {
    const intro = document.getElementById('introScreen');
    const content = document.getElementById('introContent');
    const cv = document.getElementById('globe');
    const g = cv.getContext('2d');
    const TAU = Math.PI * 2;
    if (/^#(shared-|s=)/.test(location.hash)) { intro.classList.add('hidden'); return; }
    const homeScreen = document.getElementById('homeScreen');
    let seenBefore = false;
    try { seenBefore = localStorage.getItem('bdFamilyVisited') === '1'; } catch (e) {}
    const firstVisit = !seenBefore;
    if (firstVisit) { try { localStorage.setItem('bdFamilyVisited', '1'); } catch (e) {} }

    let W = 0, H = 0, R = 100, cx = 0, cy = 0;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      R = Math.min(W, H) * 0.34;
      cx = W / 2; cy = H * 0.42;
    }

    // Points spread evenly over a sphere
    const DOTS = 700;
    const dots = [];
    for (let i = 0; i < DOTS; i++) {
      const y = 1 - 2 * (i + 0.5) / DOTS, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      dots.push({ x: r * Math.cos(th), y, z: r * Math.sin(th) });
    }
    const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

    // Nodes, each linked to its two nearest nodes by curved threads
    // Hub points: each hub spreads threads out to many points across the globe
    const nodes = [];
    for (let i = 0; i < 60; i++) nodes.push(dots[Math.floor(Math.random() * DOTS)]);
    function makeArc(a, b) {
      const S = 36, om = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))), pts = [];
      for (let k = 0; k <= S; k++) {
        const s = k / S, lift = 1 + 0.14 * Math.sin(Math.PI * s);
        const wa = om > 1e-4 ? Math.sin((1 - s) * om) / Math.sin(om) : 1 - s;
        const wb = om > 1e-4 ? Math.sin(s * om) / Math.sin(om) : s;
        pts.push({ x: (a.x * wa + b.x * wb) * lift, y: (a.y * wa + b.y * wb) * lift, z: (a.z * wa + b.z * wb) * lift });
      }
      return { pts, ph: Math.random() };
    }
    const arcs = [];
    const HUBS = 5, SPOKES = 11;
    for (let h = 0; h < HUBS; h++) {
      const targets = nodes.map((_, j) => j).filter((j) => j !== h).sort(() => Math.random() - 0.5).slice(0, SPOKES);
      targets.forEach((j) => arcs.push(makeArc(nodes[h], nodes[j])));
    }

    // Spin the globe, then tilt it a little
    function rot(p, ry) {
      const c = Math.cos(ry), s = Math.sin(ry);
      const x = p.x * c + p.z * s, z = -p.x * s + p.z * c;
      const ct = Math.cos(0.35), st = Math.sin(0.35);
      return { x, y: p.y * ct - z * st, z: p.y * st + z * ct };
    }
    const proj = (p) => ({ x: cx + p.x * R, y: cy - p.y * R, z: p.z });

    function draw(t) {
      const ry = t * 0.0009;
      g.fillStyle = '#000';
      g.fillRect(0, 0, W, H);
      const hg = g.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.5);
      hg.addColorStop(0, 'rgba(60,255,122,0.10)');
      hg.addColorStop(1, 'rgba(60,255,122,0)');
      g.fillStyle = hg;
      g.fillRect(0, 0, W, H);

      for (const d of dots) {
        const p = proj(rot(d, ry));
        g.fillStyle = 'rgba(230,240,235,' + (p.z > 0 ? 0.18 + 0.55 * p.z : 0.04) + ')';
        g.fillRect(p.x - 0.7, p.y - 0.7, 1.4, 1.4);
      }

      g.lineWidth = 1;
      for (const arc of arcs) {
        const P = arc.pts.map((q) => proj(rot(q, ry)));
        for (let k = 0; k < P.length - 1; k++) {
          const z = (P[k].z + P[k + 1].z) / 2;
          g.strokeStyle = 'rgba(255,255,255,' + (z > 0 ? 0.15 + 0.6 * z : 0.03) + ')';
          g.beginPath();
          g.moveTo(P[k].x, P[k].y);
          g.lineTo(P[k + 1].x, P[k + 1].y);
          g.stroke();
        }
        const idx = Math.min(P.length - 1, Math.floor(((t * 0.00028 + arc.ph) % 1) * P.length));
        const q = P[idx];
        if (q.z > 0) {
          g.fillStyle = 'rgba(255,255,255,0.95)';
          g.beginPath(); g.arc(q.x, q.y, 1.8, 0, TAU); g.fill();
        }
      }

      for (const n of nodes) {
        const p = proj(rot(n, ry));
        if (p.z <= 0) {
          g.fillStyle = 'rgba(255,255,255,0.12)';
          g.beginPath(); g.arc(p.x, p.y, 2, 0, TAU); g.fill();
          continue;
        }
        const gl = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10);
        gl.addColorStop(0, 'rgba(255,255,255,0.6)');
        gl.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gl;
        g.beginPath(); g.arc(p.x, p.y, 10, 0, TAU); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(p.x, p.y, nodes.indexOf(n) < 5 ? 4.5 : 2.8, 0, TAU); g.fill();
      }
    }

    let running = true;
    const start = performance.now();
    function frame(now) {
      if (!running) return;
      try { draw(now - start); } catch (err) { running = false; console.error(err); }
      requestAnimationFrame(frame);
    }

    function enter() {
      running = false;
      intro.classList.add('hidden');
      homeScreen.classList.remove('hidden');
    }

    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(frame);
    // Cloud account verification is handled by the OTP gate; do not show the
    // legacy demo login screen after the intro animation.
    if (!firstVisit) setTimeout(() => content.classList.add('show'), 1000);
    document.getElementById('enterBtn').addEventListener('click', enter);
  })();

// --- block 3 ---
(function authGate() {
const authHost = document.getElementById('authHost');
const root = authHost.attachShadow({ mode: 'open' });
const authStyles = document.createElement('link'); authStyles.rel = 'stylesheet'; authStyles.href = 'style.css'; root.appendChild(authStyles);
root.appendChild(document.getElementById('authTpl').content.cloneNode(true));

/* ---------- Background: rotating 3D sphere of points and threads ---------- */
(() => {
  const c = root.getElementById('web');
  const ctx = c.getContext('2d');
  const card = root.getElementById('card');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GREEN = [255, 255, 255];
  let W, H, dpr, R, N;
  let pts = [], edges = [], stars = [];
  let ry = 0, rx = 0.38, t = 0;

  // Fibonacci sphere: evenly spread points on a unit sphere
  function build() {
    N = Math.min(420, Math.max(180, Math.round((W * H) / 3000)));
    pts = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      pts.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * 2 - 1, glow: Math.random() < .18 });
    }
    // thread each point to its 3 nearest neighbours on the sphere
    const seen = new Set();
    edges = [];
    for (let i = 0; i < N; i++) {
      const d = pts.map((p, j) => ({ j, d: (p.x - pts[i].x) ** 2 + (p.y - pts[i].y) ** 2 + (p.z - pts[i].z) ** 2 }))
        .filter(o => o.j !== i).sort((a, b) => a.d - b.d).slice(0, 5);
      for (const { j } of d) {
        const k = Math.min(i, j) * N + Math.max(i, j);
        if (!seen.has(k)) { seen.add(k); edges.push([i, j]); }
      }
    }
    stars = Array.from({ length: 90 }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random() * 1.1 + .2, a: Math.random() * .5 + .15
    }));
  }

  function resize() {
    dpr = devicePixelRatio || 1;
    W = innerWidth; H = innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.hypot(W, H) * .52;
    build();
  }

  // rotate a unit vector by ry (around Y) then rx (around X), then project
  function project(p) {
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const x1 = p.x * cy + p.z * sy;
    const z1 = -p.x * sy + p.z * cy;
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const y2 = p.y * cx - z1 * sx;
    const z2 = p.y * sx + z1 * cx;
    const k = 1 / (1 + z2 * .22);                 // gentle perspective
    return { x: W / 2 + x1 * W * .5 * k, y: H / 2 + y2 * H * .5 * k, z: z2, k };
  }

  // Spider-web background: radial silk spokes, sagging concentric rings, white hub
  function drawSpiderWeb() {
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, S = 24, RINGS = 16;
    const maxR = Math.hypot(W, H) / 2, step = maxR / RINGS;
    const spin = reduce ? 0 : t * .0008;
    const angs = Array.from({ length: S }, (_, i) => spin + (i / S) * Math.PI * 2);

    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath();
    for (const a of angs) { ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR); }
    ctx.stroke();

    const nodes = [];
    for (let k = 1; k <= RINGS; k++) {
      const r = step * k * (1 + Math.sin(t * .01 + k) * .004);
      const ring = angs.map(a => ({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }));
      ctx.strokeStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath();
      for (let i = 0; i < S; i++) {
        const p = ring[i], q = ring[(i + 1) % S];
        const am = angs[i] + Math.PI / S;
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(cx + Math.cos(am) * r * .94, cy + Math.sin(am) * r * .94, q.x, q.y);
      }
      ctx.stroke();
      nodes.push(...ring);
    }

    ctx.fillStyle = 'rgba(255,255,255,.55)';
    for (const p of nodes) { ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, 6.283); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 6.283); ctx.fill();

    // silk threads from the card corners and edges to the nearest web nodes
    const rc = card.getBoundingClientRect();
    const mx = rc.left + rc.width / 2, my = rc.top + rc.height / 2;
    const anchors = [
      [rc.left, rc.top], [rc.right, rc.top], [rc.left, rc.bottom], [rc.right, rc.bottom],
      [mx, rc.top], [mx, rc.bottom], [rc.left, my], [rc.right, my]
    ];
    for (const [ax, ay] of anchors) {
      const near = nodes
        .map(p => ({ p, d: Math.hypot(p.x - ax, p.y - ay) }))
        .sort((u, v) => u.d - v.d).slice(0, 2);
      for (const { p, d } of near) {
        if (d > 420) continue;
        const sag = Math.sin(t * .02 + d) * 8;
        ctx.strokeStyle = `rgba(255,255,255,${.2 + (1 - d / 420) * .3})`;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo((ax + p.x) / 2 + sag, (ay + p.y) / 2 - sag, p.x, p.y);
        ctx.stroke();
      }
    }
  }

  let P = [];
  function frame() {
    t += 1;
    drawSpiderWeb();
    requestAnimationFrame(frame);
    return;
    if (!reduce) ry += .0009;
    rx = .38 + Math.sin(t * .004) * .08;

    ctx.clearRect(0, 0, W, H);

    // faint stars
    for (const s of stars) {
      ctx.fillStyle = `rgba(255,255,255,${s.a * .6})`;
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.283); ctx.fill();
    }

    P = pts.map(project);

    // sphere shell for depth
    const grd = ctx.createRadialGradient(W / 2, H / 2, R * .6, W / 2, H / 2, R * 1.05);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(.92, 'rgba(255,255,255,0.02)');
    grd.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.beginPath(); ctx.arc(W / 2, H / 2, R * 1.05, 0, 6.283); ctx.fill();

    // threads: curved arcs across the sphere surface (slerp-like)
    const S = 16;
    for (const [i, j] of edges) {
      const a = pts[i], b = pts[j];
      const front = (P[i].z + P[j].z) / 2;
      const alpha = front > 0 ? .06 + front * .26 : .03 + (front + 1) * .03;
      ctx.strokeStyle = `rgba(${GREEN[0]},${GREEN[1]},${GREEN[2]},${alpha})`;
      ctx.lineWidth = front > 0 ? 1 : .6;
      ctx.beginPath();
      for (let s = 0; s <= S; s++) {
        const u = s / S;
        let x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, z = a.z + (b.z - a.z) * u;
        const bow = Math.sin(u * Math.PI) * .15;
        const q = project({ x: x + bow * (b.y - a.y), y: y - bow * (b.x - a.x), z });
        s ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
      }
      ctx.stroke();
    }

    // points: 3D depth-shaded, brighter ones glow
    for (let i = 0; i < N; i++) {
      const p = P[i], d = (p.z + 1) / 2;
      const r = (1 + d * 2.2) * (p.k > 1 ? 1 : .9);
      const a = .15 + d * .85;
      if (pts[i].glow && d > .55) {
        ctx.shadowColor = 'rgba(255,255,255,.9)';
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = pts[i].glow && d > .55
        ? `rgba(255,255,255,${a})`
        : `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.fill();
      ctx.shadowBlur = 0;
    }

    // threads from the card to the nearest front-facing points
    const r = card.getBoundingClientRect();
    const mx = r.left + r.width / 2, my = r.top + r.height / 2;
    const anchors = [
      [r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom],
      [mx, r.top], [mx, r.bottom], [r.left, my], [r.right, my]
    ];
    for (const [ax, ay] of anchors) {
      const near = P.map((p, i) => ({ p, d: Math.hypot(p.x - ax, p.y - ay), z: p.z, i }))
        .filter(o => o.z > -.1)
        .sort((u, v) => u.d - v.d).slice(0, 2);
      for (const o of near) {
        if (o.d > 420) continue;
        const sag = Math.sin(t * .02 + o.d) * 10;
        const cxp = (ax + o.p.x) / 2 - (o.p.y - ay) * .15 + sag;
        const cyp = (ay + o.p.y) / 2 + (o.p.x - ax) * .15 - sag;
        ctx.strokeStyle = `rgba(255,255,255,${.2 + (1 - o.d / 420) * .3})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cxp, cyp, o.p.x, o.p.y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc(ax, ay, 2, 0, 6.283); ctx.fill();
    }

    requestAnimationFrame(frame);
  }

  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();

/* ---------- App flows ---------- */
const $ = s => root.querySelector(s);
const $$ = s => [...root.querySelectorAll(s)];
const toastEl = $('#toast');
let toastTimer, pendingEmail = '', pendingName = '', pendingPassword = '', otpCode = '';
let googleOtpMode = false;

function toast(msg, ms = 3800) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

function show(id) {
  $$('.view').forEach(v => v.classList.toggle('active', v.id === id));
}

function showAuth(pane) {
  show('auth');
  $$('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.tab === pane ? 'true' : 'false'));
  $('#loginForm').hidden = pane !== 'login';
  $('#signupForm').hidden = pane !== 'signup';
  $('#switchRow').innerHTML = pane === 'login'
    ? "Don't have an account yet? <button class=\"link\" id=\"toSignup\" type=\"button\">Register</button>"
    : "Already have an account? <button class=\"link\" id=\"toLogin\" type=\"button\">Log in</button>";
  $('#toSignup')?.addEventListener('click', () => showAuth('signup'));
  $('#toLogin')?.addEventListener('click', () => showAuth('login'));
}

function setErr(id, msg) {
  const el = root.querySelector(`[data-for="${id}"]`);
  if (el) el.textContent = msg || '';
  root.getElementById(id).style.borderColor = msg ? 'var(--err)' : '';
}

const emailOK = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

function clearErrs(form) {
  form.querySelectorAll('.err').forEach(e => e.textContent = '');
  form.querySelectorAll('input').forEach(i => i.style.borderColor = '');
}

function enterApp(name, email) {
  const initials = name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'BD';
  $('#avatar').textContent = initials;
  $('#pName').textContent = name;
  $('#pMail').textContent = email;
  show('profile');
  toast(`Welcome, ${name.split(' ')[0]}`);
}

function sendOTP(email) {
  pendingEmail = email;
  otpCode = String(Math.floor(100000 + Math.random() * 900000));
  $('#otpEmail').textContent = email;
  $$('#otpBoxes input').forEach(i => i.value = '');
  $('#otpErr').textContent = '';
  show('otp');
  $$('#otpBoxes input')[0].focus();
  // Demo only: a real build emails this code via SMTP.
  toast(`Demo code: ${otpCode}`, 8000);
}

document.addEventListener('abd:google-otp-required', (event) => {
  authHost.classList.remove('hidden');
  googleOtpMode = true;
  pendingEmail = event.detail?.email || '';
  $('#otpEmail').textContent = pendingEmail;
  $$('#otpBoxes input').forEach(i => i.value = '');
  $('#otpErr').textContent = '';
  $('#otp h2').textContent = 'VERIFY GOOGLE SIGN-IN';
  $('#otp .sub').innerHTML = 'Enter the 6-digit security code sent to <strong id="otpEmail"></strong>. It expires in 5 minutes.';
  $('#otpEmail').textContent = pendingEmail;
  $('#verifyBtn').textContent = 'Verify and continue';
  $('#otpBack').hidden = true;
  $('#resendBtn').textContent = 'Send a new code';
  show('otp');
  $$('#otpBoxes input')[0].focus();
});
document.addEventListener('abd:google-otp-error', (event) => {
  authHost.classList.remove('hidden');
  googleOtpMode = true;
  pendingEmail = event.detail?.email || '';
  $('#otpEmail').textContent = pendingEmail;
  $('#otp h2').textContent = 'VERIFY GOOGLE SIGN-IN';
  $('#otp .sub').innerHTML = 'Enter the 6-digit security code sent to <strong id="otpEmail"></strong>. It expires in 5 minutes.';
  $('#otpEmail').textContent = pendingEmail;
  $('#verifyBtn').textContent = 'Verify and continue';
  $('#otpBack').hidden = true;
  $('#resendBtn').textContent = 'Try sending again';
  $('#otpErr').textContent = event.detail?.message || 'Could not send the verification code.';
  show('otp');
});

$$('.tab').forEach(t => t.addEventListener('click', () => showAuth(t.dataset.tab)));
$('#forgotBtn').addEventListener('click', () => { $('#fEmail').value = $('#lEmail').value; show('forgot'); });
$('#forgotBack').addEventListener('click', () => showAuth('login'));
$('#otpBack').addEventListener('click', () => { googleOtpMode = false; $('#otpBack').hidden = false; $('#verifyBtn').textContent = 'Verify email'; $('#otp h2').textContent = 'CHECK YOUR EMAIL'; showAuth('signup'); });

$('#loginForm').addEventListener('submit', e => {
  e.preventDefault();
  clearErrs(e.target);
  const email = $('#lEmail').value, pass = $('#lPass').value;
  let ok = true;
  if (!emailOK(email)) { setErr('lEmail', 'Enter a valid email address.'); ok = false; }
  if (pass.length < 8) { setErr('lPass', 'Password must be at least 8 characters.'); ok = false; }
  if (!ok) return;
  const loginButton = e.target.querySelector('button[type="submit"]');
  loginButton.disabled = true;
  abdCloudStatus('Signing in securely…');
  abdSupabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pass })
    .then(async ({ data, error }) => { if (error) throw error; if (data.session?.user) await window.abdHandleAuthenticatedSession(data.session); })
    .catch(error => toast(error.message || 'Unable to sign in. Check your email and password.'))
    .finally(() => { loginButton.disabled = false; });
});

$('#signupForm').addEventListener('submit', e => {
  e.preventDefault();
  clearErrs(e.target);
  const name = $('#sName').value.trim(), email = $('#sEmail').value, pass = $('#sPass').value;
  let ok = true;
  if (name.length < 2) { setErr('sName', 'Enter your full name.'); ok = false; }
  if (!emailOK(email)) { setErr('sEmail', 'Enter a valid email address.'); ok = false; }
  if (pass.length < 8) { setErr('sPass', 'Use at least 8 characters.'); ok = false; }
  if (!ok) return;
  pendingName = name; pendingEmail = email.trim().toLowerCase(); pendingPassword = pass;
  const signupButton = e.target.querySelector('button[type="submit"]');
  signupButton.disabled = true;
  abdCloudStatus('Creating your account and sending verification email…');
  abdSupabase.auth.signUp({ email: pendingEmail, password: pass, options: { data: { full_name: name } } })
    .then(({ data, error }) => { if (error) throw error; $('#otpEmail').textContent = pendingEmail; $$('#otpBoxes input').forEach(i => i.value=''); $('#otpErr').textContent=''; show('otp'); $('#otpBoxes input')[0].focus(); toast('Check your email for the 6-digit verification code.'); })
    .catch(error => toast(error.message || 'Could not create your account.'))
    .finally(() => { signupButton.disabled = false; });
});

const boxes = $$('#otpBoxes input');
boxes.forEach((box, i) => {
  box.addEventListener('input', () => {
    box.value = box.value.replace(/\D/g, '').slice(0, 1);
    if (box.value && boxes[i + 1]) boxes[i + 1].focus();
  });
  box.addEventListener('keydown', e => {
    if (e.key === 'Backspace' && !box.value && boxes[i - 1]) boxes[i - 1].focus();
  });
  box.addEventListener('paste', e => {
    e.preventDefault();
    const digits = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    digits.split('').forEach((d, k) => { if (boxes[k]) boxes[k].value = d; });
    (boxes[Math.min(digits.length, 5)] || box).focus();
  });
});

$('#verifyBtn').addEventListener('click', async () => {
  const code = boxes.map(b => b.value).join('');
  if (code.length < 6) { $('#otpErr').textContent = 'Enter all 6 digits.'; return; }
  $('#otpErr').textContent = '';
  const verifyButton = $('#verifyBtn'); verifyButton.disabled = true;
  try {
    if (googleOtpMode) {
      const { data: result, error } = await abdSupabase.functions.invoke('google-email-otp', { body: { action: 'verify', otp: code } });
      if (error) throw error;
      if (!result?.verified) throw new Error(result?.error || 'Verification failed. Please try again.');
      await window.abdCompleteGoogleOtp();
      googleOtpMode = false;
      $('#otpBack').hidden = false;
      $('#verifyBtn').textContent = 'Verify email';
      $('#otp h2').textContent = 'CHECK YOUR EMAIL';
      toast('Google sign-in verified successfully.');
    } else {
      const { data, error } = await abdSupabase.auth.verifyOtp({ email: pendingEmail, token: code, type: 'signup' });
      if (error) throw error;
      if (data.user) await abdSyncFromCloud(data.user);
    }
  } catch (error) {
    $('#otpErr').textContent = error.message || 'Verification failed. Please try again.';
  } finally { verifyButton.disabled = false; }
});

$('#resendBtn').addEventListener('click', async () => {
  try {
    if (googleOtpMode) {
      const { data, error } = await abdSupabase.functions.invoke('google-email-otp', { body: { action: 'send' } });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.error || 'Could not send a new code.');
      toast('A new security code has been sent.');
    } else {
      const { error } = await abdSupabase.auth.resend({ type: 'signup', email: pendingEmail });
      if (error) throw error;
      toast('A new verification code has been sent.');
    }
  } catch (error) { $('#otpErr').textContent = error.message || 'Could not resend the code.'; }
});

$('#forgot').addEventListener('submit', e => {
  e.preventDefault();
  clearErrs(e.target);
  const email = $('#fEmail').value;
  if (!emailOK(email)) { setErr('fEmail', 'Enter a valid email address.'); return; }
  abdSupabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: location.origin + '/' })
    .then(({ error }) => { if (error) throw error; toast('If that account exists, a password reset email is on its way.'); showAuth('login'); })
    .catch(error => toast(error.message || 'Could not send the reset email.'));
});

$('#googleBtn').addEventListener('click', async () => { try { const { error } = await abdSupabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } }); if (error) throw error; } catch (error) { toast(error.message || 'Google sign-in could not start.'); } });
$('#guestBtn').addEventListener('click', () => { authHost.classList.add('hidden'); closeSideProfile(); document.getElementById('introScreen').classList.add('hidden'); document.getElementById('homeScreen').classList.remove('hidden'); });
showAuth('login');
authHost.classList.add('hidden');
document.addEventListener('abd:open-auth', () => { showAuth('login'); authHost.classList.remove('hidden'); });

$$('.eye').forEach(btn => btn.addEventListener('click', () => {
  const inp = root.getElementById(btn.dataset.eye);
  const reveal = inp.type === 'password';
  inp.type = reveal ? 'text' : 'password';
  btn.textContent = reveal ? 'Hide' : 'Show';
  btn.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
  inp.focus();
}));

$('#logoutBtn').addEventListener('click', () => {
  $('#guestBtn').hidden = false;
  $('#lPass').value = '';
  showAuth('login');
  toast('You have been logged out.');
});
/* ---------- Left panel: galaxy under fiery asteroid attack ---------- */
(() => {
  const cv = root.getElementById('space');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1, t = 0, stars = [], rocks = [], sparks = [], blasts = [];
  const gx = () => W * .6, gy = () => H * .42;

  function resize() {
    const r = cv.getBoundingClientRect();
    dpr = devicePixelRatio || 1;
    W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: 180 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() * 1.2 + .2, a: Math.random() * .6 + .3, tw: Math.random() * 6.28
    }));
  }

  function spawnRock() {
    const fromTop = Math.random() < .5;
    const x = fromTop ? Math.random() * W : -30;
    const y = fromTop ? -30 : Math.random() * H;
    const tx = gx() + (Math.random() - .5) * 50, ty = gy() + (Math.random() - .5) * 50;
    const ang = Math.atan2(ty - y, tx - x), sp = .7 + Math.random() * .4;
    rocks.push({
      x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      size: 14 + Math.random() * 14, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .04,
      verts: Array.from({ length: 18 }, () => .6 + Math.random() * .5),
      craters: Array.from({ length: 5 }, () => ({ x: (Math.random() - .5) * 1.1, y: (Math.random() - .5) * 1.1, r: .08 + Math.random() * .14 })),
      trail: [], dead: false
    });
  }

  function burst(x, y) {
    blasts.push({ x, y, r: 4, life: 1 });
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.28, sp = Math.random() * 4 + 1;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1 });
    }
  }

  function drawGalaxy() {
    const cx = gx(), cy = gy(), spin = t * .0006, R = Math.max(W, H) * .34;
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    core.addColorStop(0, 'rgba(255,236,210,.95)');
    core.addColorStop(.07, 'rgba(255,170,110,.55)');
    core.addColorStop(.3, 'rgba(150,110,255,.2)');
    core.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
    for (let arm = 0; arm < 2; arm++) {
      for (let i = 0; i < 280; i++) {
        const k = i / 280;
        const a = spin + arm * Math.PI + k * 4.4;
        const rad = 8 + k * R * .9;
        const x = cx + Math.cos(a) * rad * 1.3, y = cy + Math.sin(a) * rad * .5;
        ctx.fillStyle = `rgba(220,200,255,${.55 * (1 - k) + .05})`;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  }

  function frame() {
    t += 1;
    ctx.clearRect(0, 0, W, H);

    for (const s of stars) {
      ctx.fillStyle = `rgba(255,255,255,${s.a * (.6 + .4 * Math.sin(t * .03 + s.tw))})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
    drawGalaxy();

    if (!reduce && Math.random() < .008 && rocks.length < 2) spawnRock();

    for (const rk of rocks) {
      rk.x += rk.vx; rk.y += rk.vy; rk.rot += rk.vr;
      rk.trail.push({ x: rk.x, y: rk.y });
      if (rk.trail.length > 34) rk.trail.shift();
      const spd = Math.hypot(rk.vx, rk.vy) || 1, nx = -rk.vy / spd, ny = rk.vx / spd;
      ctx.globalCompositeOperation = 'lighter';
      rk.trail.forEach((p, i) => {
        const f = (i + 1) / rk.trail.length;
        const zig = Math.sin(t * .35 + i * 1.3) * rk.size * .9 * f;
        for (let k = 0; k < 3; k++) {
          const jx = (Math.random() - .5) * rk.size * f * 1.2, jy = (Math.random() - .5) * rk.size * f * 1.2;
          const px = p.x + nx * zig + jx, py = p.y + ny * zig + jy;
          const rr = rk.size * (.12 + f * .45) * (.6 + Math.random() * .6);
          const g = ctx.createRadialGradient(px, py, 0, px, py, rr);
          g.addColorStop(0, `rgba(255,${230 - f * 90},${170 - f * 120},${f * .45})`);
          g.addColorStop(1, 'rgba(255,90,20,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(px, py, rr, 0, 6.283); ctx.fill();
        }
      });
      ctx.globalCompositeOperation = 'source-over';
      if (!rk.streaks) rk.streaks = Array.from({ length: 9 }, () => ({ off: (Math.random() - .5) * rk.size * 2.4, ph: Math.random() * 6.28, len: 40 + Math.random() * 70 }));
      for (const st of rk.streaks) {
        ctx.strokeStyle = 'rgba(255,190,110,.22)'; ctx.lineWidth = .7;
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const u = k / 12, d = u * st.len;
          const wig = Math.sin(t * .4 + st.ph + u * 5) * rk.size * .35 * u;
          const sx = rk.x - (rk.vx / spd) * d + nx * (st.off + wig);
          const sy = rk.y - (rk.vy / spd) * d + ny * (st.off + wig);
          k ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(rk.x, rk.y); ctx.rotate(rk.rot);
      const halo = ctx.createRadialGradient(0, 0, rk.size * .5, 0, 0, rk.size * 3);
      halo.addColorStop(0, 'rgba(255,240,190,.9)'); halo.addColorStop(.35, 'rgba(255,170,60,.5)'); halo.addColorStop(.75, 'rgba(255,120,60,.08)'); halo.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, rk.size * 3, 0, 6.283); ctx.fill();
      const path = () => {
        ctx.beginPath();
        rk.verts.forEach((v, i) => {
          const a = i / rk.verts.length * 6.283, rr = rk.size * v;
          i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        });
        ctx.closePath();
      };
      path();
      const body = ctx.createLinearGradient(rk.size, rk.size, -rk.size * .6, -rk.size * .6);
      body.addColorStop(0, '#ffe7b0'); body.addColorStop(.5, '#b5612e'); body.addColorStop(1, '#3a1d0e');
      ctx.fillStyle = body; ctx.fill();
      ctx.save(); path(); ctx.clip();
      rk.craters.forEach(c => {
        ctx.fillStyle = 'rgba(90,35,10,.4)';
        ctx.beginPath(); ctx.arc(c.x * rk.size, c.y * rk.size, c.r * rk.size, 0, 6.283); ctx.fill();
      });
      if (!rk.speck) rk.speck = Array.from({ length: 70 }, () => ({ x: (Math.random() - .5) * 2, y: (Math.random() - .5) * 2, r: .02 + Math.random() * .05, b: Math.random() }));
      rk.speck.forEach(s => {
        ctx.fillStyle = s.b > .5 ? 'rgba(255,230,180,.3)' : 'rgba(40,15,5,.5)';
        ctx.beginPath(); ctx.arc(s.x * rk.size, s.y * rk.size, s.r * rk.size, 0, 6.283); ctx.fill();
      });
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,200,130,.35)'; ctx.lineWidth = 1; path(); ctx.stroke();
      ctx.restore();

      if (Math.hypot(rk.x - gx(), rk.y - gy()) < 26) { burst(rk.x, rk.y); rk.dead = true; }
      if (rk.x < -60 || rk.x > W + 60 || rk.y < -60 || rk.y > H + 60) rk.dead = true;
    }
    rocks = rocks.filter(r => !r.dead);

    for (const b of blasts) {
      b.r += 2.2; b.life -= .025;
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 2.5);
      g.addColorStop(0, `rgba(255,240,210,${b.life * .9})`);
      g.addColorStop(.4, `rgba(255,120,40,${b.life * .45})`);
      g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.5, 0, 6.283); ctx.fill();
      ctx.strokeStyle = `rgba(255,150,70,${b.life * .7})`; ctx.lineWidth = 2 * b.life + .5;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 3, 0, 6.283); ctx.stroke();
    }
    blasts = blasts.filter(b => b.life > 0);

    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy; s.vy += .03; s.life -= .03;
      ctx.fillStyle = `rgba(255,${150 + s.life * 90},60,${Math.max(s.life, 0)})`;
      ctx.fillRect(s.x, s.y, 2, 2);
    }
    sparks = sparks.filter(s => s.life > 0);

    if (!reduce) requestAnimationFrame(frame);
  }

  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();

/* Side profile: Login opens the sign-in page, Sign out returns to it */
function closeSideProfile() {
  document.getElementById('profilePage').classList.remove('open');
  document.getElementById('profileScrim').classList.remove('open');
}
document.getElementById('sideLoginBtn').addEventListener('click', () => {
  closeSideProfile();
  document.dispatchEvent(new Event('abd:open-auth'));
});
document.getElementById('sideSignoutBtn').addEventListener('click', async () => {
  closeSideProfile();
  try { await abdSupabase.auth.signOut(); } catch (error) { console.error(error); }
  const shown = document.getElementById('profileShownName'); if (shown) shown.textContent = 'Guest';
  const loginBtn = document.getElementById('sideLoginBtn'); if (loginBtn) loginBtn.querySelector('span').textContent = 'Login';
});

/* Open the home page after sign-in or guest */
$('#openHomeBtn').addEventListener('click', () => {
  document.getElementById('profileShownName').textContent = $('#pName').textContent;
  document.getElementById('introScreen').classList.add('hidden');
  document.getElementById('authHost').classList.add('hidden');
  document.getElementById('homeScreen').classList.remove('hidden');
});
})();

// --- block 4 ---
/* Swipe right on the profile panel to go back (close it) */
(function profileSwipe() {
  const panel = document.getElementById('profilePage');
  const scrim = document.getElementById('profileScrim');
  if (!panel) return;
  const CLOSE_AT = 90;            // px dragged before the panel closes
  let startX = 0, startY = 0, dx = 0, tracking = false, horizontal = null;

  panel.addEventListener('touchstart', (e) => {
    if (!panel.classList.contains('open') || e.touches.length !== 1) return;
    const t = e.touches[0];
    startX = t.clientX; startY = t.clientY;
    dx = 0; horizontal = null; tracking = true;
    panel.style.transition = 'none';
  }, { passive: true });

  panel.addEventListener('touchmove', (e) => {
    if (!tracking) return;
    const t = e.touches[0];
    const ddx = t.clientX - startX, ddy = t.clientY - startY;
    if (horizontal === null && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) {
      horizontal = Math.abs(ddx) > Math.abs(ddy);   // ignore mostly-vertical scrolling
    }
    if (!horizontal) return;
    dx = Math.max(0, ddx);                          // only drag to the right
    panel.style.transform = `translateX(${dx}px)`;
  }, { passive: true });

  function finish() {
    if (!tracking) return;
    tracking = false;
    panel.style.transition = '';
    panel.style.transform = '';                     // back to the CSS position
    if (horizontal && dx > CLOSE_AT) {
      panel.classList.remove('open');
      if (scrim) scrim.classList.remove('open');
    }
  }
  panel.addEventListener('touchend', finish);
  panel.addEventListener('touchcancel', finish);
})();

// --- block 5 ---
/* Swipe in from either screen edge (left or right) to go back, on every page */
(function edgeSwipeBack() {
  const EDGE = 32;          // px from the left or right edge where a swipe may start
  const MIN_DX = 70;        // px of horizontal travel needed
  const isOpen = (id) => { const el = document.getElementById(id); return !!el && !el.classList.contains('hidden'); };

  // Top layer first: modals and popups, then pages from the deepest to the home page
  const LAYERS = [
    { open: () => isOpen('helpModal'),   back: 'hpClose' },
    { open: () => isOpen('groupModal'),  back: 'gClose' },
    { open: () => isOpen('personModal'), back: 'pCancel' },
    { open: () => isOpen('langModal'),   back: 'langClose' },
    { open: () => { const c = document.getElementById('personCard'); return !!c && c.classList.contains('show'); }, back: 'pcClose' },
    { open: () => isOpen('aboutScreen'),    back: 'aboutBackBtn' },
    { open: () => isOpen('settingsScreen'), back: 'settingsBackBtn' },
    { open: () => isOpen('sharedScreen'),   back: 'sharedBackBtn' },
    { open: () => isOpen('treeScreen'),     back: 'treeBackBtn' },
    { open: () => isOpen('projectScreen'),  back: 'backBtn' },
    { open: () => isOpen('historyScreen'), back: 'historyBackBtn' }
  ];

  function goBack() {
    // The side profile panel has its own swipe-to-close, so leave it alone here
    if (document.getElementById('profilePage').classList.contains('open')) return;
    // The last five entries of LAYERS are the pages. If none is open we are on the
    // home page, which is the main page to leave from, so swipes do nothing there.
    const PAGE_LAYERS = LAYERS.slice(5);
    if (!PAGE_LAYERS.some(l => l.open())) return;
    const layer = LAYERS.find(l => l.open());   // a popup on a page closes first
    const btn = document.getElementById(layer.back);
    if (btn) btn.click();
  }

  // On the home page, edge swipes must not close anything (home is the main page to leave).
  // The app's popup swipe-to-close is blocked there only; it keeps working on other pages.
  window.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const x = e.touches[0].clientX;
    const atEdge = x <= EDGE || x >= window.innerWidth - EDGE;
    const profileOpen = document.getElementById('profilePage').classList.contains('open');
    const pageOpen = LAYERS.slice(5).some(l => l.open());
    if (atEdge && !profileOpen && !pageOpen) e.stopImmediatePropagation();
  }, { capture: true, passive: true });

  let sx = 0, sy = 0, active = false;
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { active = false; return; }
    const x = e.touches[0].clientX;
    active = (x <= EDGE || x >= window.innerWidth - EDGE);
    sx = x; sy = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (!active) return;
    active = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) >= MIN_DX && Math.abs(dx) > 1.5 * Math.abs(dy)) goBack();
  }, { passive: true });
  document.addEventListener('touchcancel', () => { active = false; }, { passive: true });
})();

// --- block 6 ---
/* Realistic space bodies: lit spheres from the photos for the Moon and Earth, and the Earth seen from orbit */
(function spaceBodies() {
  const MOON_SRC = "data:image/jpeg;base64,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";
  const EARTH_DISC_SRC = "data:image/jpeg;base64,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";
  const EARTH_HORIZON_SRC = "data:image/jpeg;base64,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";
  const loadImg = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = src; });
  // Lit sphere: the photo wrapped onto a ball, lit from the upper left, transparent outside the disc
  function litSphere(img, crop) {
    const sw = crop ? crop.w : img.width, sh = crop ? crop.h : img.height;
    const src = document.createElement("canvas"); src.width = sw; src.height = sh;
    const sc = src.getContext("2d");
    sc.drawImage(img, crop ? crop.x : 0, crop ? crop.y : 0, sw, sh, 0, 0, sw, sh);
    const tex = sc.getImageData(0, 0, sw, sh), td = tex.data;
    const N = 512, R = N / 2 * 0.98, c = N / 2;
    const out = document.createElement("canvas"); out.width = N; out.height = N;
    const octx = out.getContext("2d");
    const px = octx.createImageData(N, N), d = px.data;
    const L = [-0.62, -0.38, Math.sqrt(1 - 0.62 * 0.62 - 0.38 * 0.38)];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const nx = (x + 0.5 - c) / R, ny = (c - y - 0.5) / R, r2 = nx * nx + ny * ny;
        const i = (y * N + x) * 4;
        if (r2 > 1) { d[i + 3] = 0; continue; }
        const nz = Math.sqrt(1 - r2);
        const tx = Math.min(sw - 1, Math.max(0, Math.round((0.5 + nx * 0.48) * sw)));
        const ty = Math.min(sh - 1, Math.max(0, Math.round((0.5 - ny * 0.48) * sh)));
        const ti = (ty * sw + tx) * 4;
        const diffuse = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
        const shade = (0.1 + 0.9 * diffuse) * (0.55 + 0.45 * Math.pow(nz, 0.5));
        d[i] = td[ti] * shade; d[i + 1] = td[ti + 1] * shade; d[i + 2] = td[ti + 2] * shade;
        d[i + 3] = Math.round(255 * Math.min(1, (1 - r2) * 40));
      }
    }
    octx.putImageData(px, 0, 0);
    return out;
  }
  Promise.all([loadImg(MOON_SRC), loadImg(EARTH_DISC_SRC), loadImg(EARTH_HORIZON_SRC)]).then(([moon, earth, horizon]) => {
    window.moonSprite = litSphere(moon, null);
    // Earth: the photo itself, cropped to the globe with a soft edge (no added shading)
    const ec = document.createElement('canvas'); ec.width = 512; ec.height = 512;
    const ex = ec.getContext('2d');
    ex.drawImage(earth, 0, 0, 512, 512);
    ex.globalCompositeOperation = 'destination-in';
    const eg = ex.createRadialGradient(256, 256, 236, 256, 256, 256);
    eg.addColorStop(0, 'rgba(0,0,0,1)'); eg.addColorStop(1, 'rgba(0,0,0,0)');
    ex.fillStyle = eg; ex.fillRect(0, 0, 512, 512);
    window.earthSprite = ec;
    // Close-up of the Earth from orbit: the horizon photo cropped to a square around the limb
    const hc = document.createElement("canvas"); hc.width = 512; hc.height = 512;
    const hx = hc.getContext("2d");
    const sq = Math.min(horizon.width, horizon.height);
    hx.drawImage(horizon, (horizon.width - sq) / 2, 0, sq, sq, 0, 0, 512, 512);
    window.earthSurface = hc;
    // Other planets: surfaces built from noise, lit like the Moon (no photos needed)
    const PLANET_LOOK = {
      Mercury: { kind: 'rock', cols: ['#8f8a85', '#6f6a66', '#b0aaa3', '#5d5853'], craters: 260 },
      Venus:   { kind: 'gas', cols: ['#f3deb0', '#d9b77a', '#f6e7c4', '#e7c98f'], bands: 6, turb: 0.35 },
      Mars:    { kind: 'rock', cols: ['#c1502e', '#9c3c20', '#d9744a', '#6e2c18'], dark: 0.35, cap: '#ece4da' },
      Jupiter: { kind: 'gas', cols: ['#c8925c', '#f2e0c2', '#a86b3c', '#e8cba3', '#b97a4a'], bands: 12, turb: 0.5, spot: [0.62, 0.34] },
      Saturn:  { kind: 'gas', cols: ['#f0dfb0', '#d8bd7c', '#f5e8c4'], bands: 9, turb: 0.25 },
      Uranus:  { kind: 'gas', cols: ['#bff0f2', '#8fd7de', '#d2f7f8'], bands: 4, turb: 0.15 },
      Neptune: { kind: 'gas', cols: ['#4f78ea', '#2d4fb8', '#6c8ff0', '#3a64d6'], bands: 6, turb: 0.3, spot: [0.4, 0.6] }
    };
    const rnd = (seed) => { let x = seed >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; };
    const grid = (seed, gw, gh) => { const r = rnd(seed); const g = new Float32Array(gw * gh); for (let i = 0; i < g.length; i++) g[i] = r(); return g; };
    const vnoise = (g, gw, gh, x, y) => {
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      const xi = (a) => ((a % gw) + gw) % gw, yi = (b) => Math.min(gh - 1, Math.max(0, b));
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = g[yi(y0) * gw + xi(x0)], b = g[yi(y0) * gw + xi(x0 + 1)];
      const c = g[yi(y0 + 1) * gw + xi(x0)], e = g[yi(y0 + 1) * gw + xi(x0 + 1)];
      return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + e * sx) * sy;
    };
    const fbm = (g, gw, gh, x, y, oct) => {
      let amp = 0.5, sum = 0, norm = 0;
      for (let o = 0; o < oct; o++) { sum += amp * vnoise(g, gw, gh, x, y); norm += amp; x *= 2; y *= 2; amp *= 0.5; }
      return sum / norm;
    };
    const hex3 = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    function planetTexture(name, look) {
      const W = 512, H = 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const cx = c.getContext('2d');
      const img = cx.createImageData(W, H), d = img.data;
      const seed = [...name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
      const gw = 16, gh = 8;
      const g1 = grid(seed, gw, gh), g2 = grid(seed + 1, gw, gh);
      const pal = look.cols.map(hex3);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const u = x / W, v = y / H, lat = (v - 0.5) * 2;
          const n1 = fbm(g1, gw, gh, u * gw, v * gh, 4), n2 = fbm(g2, gw, gh, u * gw + 3, v * gh, 3);
          let col;
          if (look.kind === 'gas') {
            const band = Math.floor(((lat + (n1 - 0.5) * look.turb) * 0.5 + 0.5) * look.bands);
            const base = pal[((band % pal.length) + pal.length) % pal.length];
            const detail = 0.9 + 0.2 * n2;
            col = [base[0] * detail, base[1] * detail, base[2] * detail];
            if (look.spot) {
              const dx = ((u - look.spot[0] + 1.5) % 1) - 0.5, dy = v - look.spot[1];
              if ((dx * dx) / 0.012 + (dy * dy) / 0.0035 < 1) col = [col[0] * 0.5 + 120 * 0.5, col[1] * 0.5 + 50 * 0.5, col[2] * 0.5 + 40 * 0.5];
            }
          } else {
            const t = n1 * (pal.length - 1), i0 = Math.floor(t), f = t - i0;
            const a = pal[i0], b = pal[Math.min(pal.length - 1, i0 + 1)];
            col = [a[0] * (1 - f) + b[0] * f, a[1] * (1 - f) + b[1] * f, a[2] * (1 - f) + b[2] * f];
            if (look.dark && n2 < look.dark) col = col.map((k) => k * 0.6);
            if (look.cap && Math.abs(lat) > 0.86) { const k = hex3(look.cap); col = [k[0], k[1], k[2]]; }
          }
          const i = (y * W + x) * 4;
          d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
        }
      }
      cx.putImageData(img, 0, 0);
      if (look.craters) {
        const r = rnd(seed + 7);
        for (let k = 0; k < look.craters; k++) {
          const x = r() * W, y = r() * H, rad = 1.5 + r() * r() * 16;
          cx.globalAlpha = 0.28; cx.fillStyle = '#2a2622';
          cx.beginPath(); cx.arc(x, y, rad, 0, Math.PI * 2); cx.fill();
          cx.globalAlpha = 0.18; cx.fillStyle = '#ffffff';
          cx.beginPath(); cx.arc(x + rad * 0.25, y + rad * 0.25, rad * 0.8, 0, Math.PI * 2); cx.fill();
        }
        cx.globalAlpha = 1;
      }
      return c;
    }
    window.planetSprites = {};
    Object.keys(PLANET_LOOK).forEach((name) => {
      window.planetSprites[name] = litSphere(planetTexture(name, PLANET_LOOK[name]), null);
    });
  });
})();

// --- block 7 ---
/* Person card: swipe down to close (when the card is scrolled to the top) */
(function personCardSwipe() {
  const card = document.getElementById('personCard');
  if (!card) return;
  let startY = 0, dy = 0, tracking = false;
  card.addEventListener('touchstart', (e) => {
    if (!card.classList.contains('show') || card.scrollTop > 0) return;
    startY = e.touches[0].clientY; dy = 0; tracking = true;
    card.classList.add('dragging');
  }, { passive: true });
  card.addEventListener('touchmove', (e) => {
    if (!tracking) return;
    dy = Math.max(0, e.touches[0].clientY - startY);
    card.style.transform = 'translateY(' + dy + 'px)';
  }, { passive: true });
  const finish = () => {
    if (!tracking) return;
    tracking = false;
    card.classList.remove('dragging');
    card.style.transform = '';
    if (dy > 90) document.getElementById('pcClose').click();
    dy = 0;
  };
  card.addEventListener('touchend', finish);
  card.addEventListener('touchcancel', finish);
})();
