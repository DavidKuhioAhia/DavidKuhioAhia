/*
 * marbling.js — the simulation core.
 *
 * The bath is not a pixel grid and not a fluid solver. It is a stack of closed
 * polygonal curves ("drops"), newest on top. Every tool is a closed-form
 * displacement field applied to every vertex of every curve, which is what
 * makes the colours stay crisp no matter how many times you rake them — real
 * marbling ink doesn't diffuse either, it just gets stretched.
 *
 * Formulas follow Lu / Jaffer et al., "Mathematical Marbling".
 *
 * Everything lives in "units": the tank is UNIT_W wide and unitH tall, so a
 * design is resolution independent and can be replayed at any pixel size.
 */
(function (global) {
  'use strict';

  var UNIT_W = 1000;

  // exp(-9) ~= 1.2e-4, below which a tine contributes nothing visible.
  var FALLOFF_CUTOFF = 9.0;

  function Marbling(opts) {
    opts = opts || {};
    this.unitW = UNIT_W;
    this.unitH = UNIT_W * (opts.aspect || 1);
    this.maxSeg = opts.maxSeg || 1.6;      // target edge length, in units
    this.pointBudget = opts.pointBudget || 220000;
    this.baseMaxSeg = this.maxSeg;
    this.drops = [];
    this.pointCount = 0;
  }

  Marbling.prototype.clear = function () {
    this.drops = [];
    this.pointCount = 0;
    this.maxSeg = this.baseMaxSeg;
  };

  /* ---------------------------------------------------------------- state */

  Marbling.prototype.snapshot = function () {
    var snap = new Array(this.drops.length);
    for (var i = 0; i < this.drops.length; i++) {
      var d = this.drops[i];
      snap[i] = {
        color: d.color,
        n: d.n,
        xs: d.xs.slice(0, d.n),
        ys: d.ys.slice(0, d.n)
      };
    }
    return { drops: snap, pointCount: this.pointCount, maxSeg: this.maxSeg };
  };

  Marbling.prototype.restore = function (snap) {
    var drops = new Array(snap.drops.length);
    for (var i = 0; i < snap.drops.length; i++) {
      var s = snap.drops[i];
      drops[i] = { color: s.color, n: s.n, xs: s.xs.slice(0), ys: s.ys.slice(0) };
    }
    this.drops = drops;
    this.pointCount = snap.pointCount;
    this.maxSeg = snap.maxSeg;
  };

  /* ------------------------------------------------------- field plumbing */

  // fn(x, y, out) writes the displaced position into out[0], out[1].
  Marbling.prototype._apply = function (fn) {
    var out = [0, 0];
    for (var i = 0; i < this.drops.length; i++) {
      var d = this.drops[i], xs = d.xs, ys = d.ys, n = d.n;
      for (var j = 0; j < n; j++) {
        fn(xs[j], ys[j], out);
        xs[j] = out[0];
        ys[j] = out[1];
      }
    }
  };

  /* ------------------------------------------------------------- the ops */

  /*
   * Drop. Injecting a disc of radius r at C pushes everything already in the
   * bath radially outward, conserving area:
   *
   *     P' = C + (P - C) * sqrt(1 + r^2 / |P - C|^2)
   */
  // Ops carry an optional strength multiplier `k`. It is how the UI splits a
  // gesture between an instantaneous pull and a shove into the fluid field:
  // k = 1 is the old purely kinematic behaviour, k < 1 leaves the rest of the
  // motion to be delivered by the water over the following seconds.
  function kOf(op) { return op.k == null ? 1 : op.k; }

  // Small deterministic PRNG so a drop's wobble is baked into its seed and
  // replays identically.
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  Marbling.prototype.opDrop = function (op) {
    var cx = op.x, cy = op.y, r = Math.abs(op.r);
    if (r < 0.2) return;
    var r2 = r * r;

    this._apply(function (px, py, out) {
      var dx = px - cx, dy = py - cy;
      var d2 = dx * dx + dy * dy;
      if (d2 < 1e-9) { out[0] = cx + r; out[1] = cy; return; }
      var s = Math.sqrt(1 + r2 / d2);
      out[0] = cx + dx * s;
      out[1] = cy + dy * s;
    });

    var n = Math.max(64, Math.min(3000, Math.ceil(2 * Math.PI * r / this.maxSeg)));
    var xs = new Float64Array(n), ys = new Float64Array(n);

    // A drop of ink hitting size isn't a perfect disc — surface tension and
    // the impact leave it lobed. A few low harmonics on the radius read as
    // organic without disturbing the area meaningfully.
    var wob = op.wob || 0, harm = null;
    if (wob > 0) {
      var rand = rng(op.sd || 1);
      harm = [];
      for (var q = 0; q < 3; q++) {
        harm.push({ m: 2 + Math.floor(rand() * 4), a: wob * (0.4 + rand() * 0.6), p: rand() * Math.PI * 2 });
      }
    }

    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      var rr = r;
      if (harm) {
        for (var q2 = 0; q2 < harm.length; q2++) {
          rr += r * harm[q2].a * Math.sin(harm[q2].m * a + harm[q2].p);
        }
      }
      xs[i] = cx + Math.cos(a) * rr;
      ys[i] = cy + Math.sin(a) * rr;
    }
    this.drops.push({ color: op.c, n: n, xs: xs, ys: ys });
    this._resample();
  };

  /*
   * Tine line / rake. A comb of parallel tines is dragged from (x0,y0) to
   * (x1,y1). Each tine drags the bath along the travel direction A, with the
   * pull decaying by perpendicular distance d from that tine's path:
   *
   *     u = M * lambda^(d / alpha)
   *
   * The comb's tines are spaced along the perpendicular N. `wave` bends each
   * tine path into a sinusoid, which is how you get wavy/serpentine combing.
   */
  Marbling.prototype.opTine = function (op) {
    var dx = op.x1 - op.x0, dy = op.y1 - op.y0;
    var dragLen = Math.sqrt(dx * dx + dy * dy);
    if (dragLen < 0.5) return;
    var M = dragLen * kOf(op);
    if (Math.abs(M) < 1e-4) return;

    var ax = dx / dragLen, ay = dy / dragLen;   // travel direction
    var nx = -ay, ny = ax;             // across the comb
    var lambda = Math.min(0.999, Math.max(0.001, op.lam));
    var alpha = Math.max(0.5, op.al);
    var k = -Math.log(lambda) / alpha; // u = M * exp(-k*d)
    var cutoff = FALLOFF_CUTOFF / k;

    var spacing = Math.max(1, op.sp);
    var b0 = nx * op.x0 + ny * op.y0;  // comb is centred on the drag origin

    var waveAmp = op.wa || 0, waveLen = Math.max(1, op.wl || 1), wavePh = op.wp || 0;
    var waveK = (Math.PI * 2) / waveLen;

    // Which tine indices can reach anywhere on the tank?
    var kLo = -1e9, kHi = 1e9;
    if (op.single) { kLo = 0; kHi = 0; }
    else {
      var W = this.unitW, H = this.unitH;
      var projs = [0, nx * W, ny * H, nx * W + ny * H];
      var pMin = Math.min.apply(null, projs), pMax = Math.max.apply(null, projs);
      var reach = cutoff + waveAmp;
      kLo = Math.floor((pMin - reach - b0) / spacing);
      kHi = Math.ceil((pMax + reach - b0) / spacing);
    }
    var span = Math.ceil((cutoff + waveAmp) / spacing) + 1;

    this._apply(function (px, py, out) {
      var pN = nx * px + ny * py;
      var pA = ax * px + ay * py;
      var wob = waveAmp !== 0 ? waveAmp * Math.sin(waveK * pA + wavePh) : 0;

      var kc = Math.round((pN - b0) / spacing);
      var lo = Math.max(kLo, kc - span), hi = Math.min(kHi, kc + span);

      var u = 0;
      for (var t = lo; t <= hi; t++) {
        var d = pN - (b0 + t * spacing) - wob;
        if (d < 0) d = -d;
        if (d > cutoff) continue;
        u += M * Math.exp(-k * d);
      }
      out[0] = px + ax * u;
      out[1] = py + ay * u;
    });

    this._resample();
  };

  /*
   * Stylus / needle. A single point dragged through the bath. Each mouse step
   * is one tiny drag: everything moves with the needle, falling off as
   * z / (d + z) — long-tailed, like the 2-D flow round a moving obstacle, so a
   * needle pulls distant colour along instead of only shearing what it touches.
   * Path-dependent by nature, so the whole gesture is replayed step by step.
   */
  Marbling.prototype.opStylus = function (op) {
    var pts = op.pts;
    if (!pts || pts.length < 4) return;
    var z = Math.max(0.5, op.z);
    var strength = (op.s == null ? 1 : op.s) * kOf(op);
    if (Math.abs(strength) < 1e-4) return;

    for (var i = 2; i < pts.length; i += 2) {
      var sx = pts[i - 2], sy = pts[i - 1];
      var mx = (pts[i] - sx) * strength, my = (pts[i + 1] - sy) * strength;
      if (mx === 0 && my === 0) continue;
      step(this, sx, sy, mx, my, z);
    }
    this._resample();

    function step(self, sx, sy, mx, my, z) {
      self._apply(function (px, py, out) {
        var dx = px - sx, dy = py - sy;
        var d = Math.sqrt(dx * dx + dy * dy);
        var f = z / (d + z);
        out[0] = px + mx * f;
        out[1] = py + my * f;
      });
    }
  };

  /*
   * Vortex. Rotate about C by an angle that decays with distance — the swirl
   * a needle makes when you spin it in place.
   */
  Marbling.prototype.opVortex = function (op) {
    var cx = op.x, cy = op.y, theta = op.a * kOf(op);
    var sigma = Math.max(1, op.s);
    var inv = 1 / (2 * sigma * sigma);

    this._apply(function (px, py, out) {
      var dx = px - cx, dy = py - cy;
      var d2 = dx * dx + dy * dy;
      var a = theta * Math.exp(-d2 * inv);
      if (a < 1e-5 && a > -1e-5) { out[0] = px; out[1] = py; return; }
      var c = Math.cos(a), s = Math.sin(a);
      out[0] = cx + dx * c - dy * s;
      out[1] = cy + dx * s + dy * c;
    });

    this._resample();
  };

  Marbling.prototype.applyOp = function (op) {
    switch (op.t) {
      case 'drop': this.opDrop(op); break;
      case 'tine': this.opTine(op); break;
      case 'stylus': this.opStylus(op); break;
      case 'vortex': this.opVortex(op); break;
    }
  };

  /* ----------------------------------------------------------- resampling */

  /*
   * Stretching spreads vertices apart, so a curve that started as a smooth
   * circle would degenerate into a few straight chords. After every op we walk
   * each curve, split edges that grew too long and drop vertices that bunched
   * up. Curves dragged far off the tank are discarded.
   */
  Marbling.prototype._resample = function () {
    var maxSeg = this.maxSeg, minSeg = maxSeg * 0.3;
    var margin = this.unitW * 0.35;
    var loX = -margin, hiX = this.unitW + margin;
    var loY = -margin, hiY = this.unitH + margin;
    var killX0 = -this.unitW, killX1 = this.unitW * 2;
    var killY0 = -this.unitH, killY1 = this.unitH * 2;

    var total = 0, kept = [];

    for (var di = 0; di < this.drops.length; di++) {
      var d = this.drops[di], xs = d.xs, ys = d.ys, n = d.n;
      if (n < 3) continue;

      var ax = [], ay = [];
      var lastX = xs[0], lastY = ys[0];
      ax.push(lastX); ay.push(lastY);
      var bx0 = lastX, bx1 = lastX, by0 = lastY, by1 = lastY;

      for (var i = 1; i <= n; i++) {
        var j = i % n;
        var x = xs[j], y = ys[j];
        if (i < n) {
          if (x < bx0) bx0 = x; else if (x > bx1) bx1 = x;
          if (y < by0) by0 = y; else if (y > by1) by1 = y;
        }
        var ex = x - lastX, ey = y - lastY;
        var len = Math.sqrt(ex * ex + ey * ey);

        // Bunched-up vertex: skip it (never on the closing edge).
        if (i < n && len < minSeg) continue;

        if (len > maxSeg) {
          // Only refine edges that are at least partly on-tank; off-screen
          // detail costs points and is never seen.
          var sx0 = Math.min(lastX, x), sx1 = Math.max(lastX, x);
          var sy0 = Math.min(lastY, y), sy1 = Math.max(lastY, y);
          if (sx1 >= loX && sx0 <= hiX && sy1 >= loY && sy0 <= hiY) {
            var steps = Math.min(Math.ceil(len / maxSeg), 128);
            for (var s = 1; s < steps; s++) {
              var t = s / steps;
              ax.push(lastX + ex * t);
              ay.push(lastY + ey * t);
            }
          }
        }
        if (i < n) { ax.push(x); ay.push(y); lastX = x; lastY = y; }
      }

      if (ax.length < 3) continue;
      if (bx1 < killX0 || bx0 > killX1 || by1 < killY0 || by0 > killY1) continue;

      d.xs = Float64Array.from(ax);
      d.ys = Float64Array.from(ay);
      d.n = ax.length;
      total += d.n;
      kept.push(d);
    }

    this.drops = kept;
    this.pointCount = total;

    // Soft ceiling: coarsen rather than stall once a design gets very busy.
    if (total > this.pointBudget) this.maxSeg *= 1.3;
  };

  // Force a re-tessellation pass without moving anything, so a simulation run
  // can end on the same geometry the replay path produces.
  Marbling.prototype.retessellate = function () { this._resample(); };

  /* ------------------------------------------------------------ rendering */

  /*
   * `stride` draws only every Nth vertex. canvas2d spends its time per path
   * vertex rather than per pixel, so this is the one lever that meaningfully
   * changes draw cost. It is for preview frames of a bath in motion, where a
   * slightly coarser outline is invisible; every frame that matters — at rest,
   * on export, in a thumbnail — is drawn at stride 1.
   */
  Marbling.prototype.render = function (ctx, pxW, pxH, bg, stride) {
    var sx = pxW / this.unitW, sy = pxH / this.unitH;
    var st = stride > 1 ? Math.floor(stride) : 1;
    ctx.save();
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.unitW, this.unitH);

    for (var i = 0; i < this.drops.length; i++) {
      var d = this.drops[i], xs = d.xs, ys = d.ys, n = d.n;
      // Never thin a curve down to a shape it no longer resembles.
      var s = (st > 1 && n >= st * 12) ? st : 1;
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0]);
      for (var j = s; j < n; j += s) ctx.lineTo(xs[j], ys[j]);
      ctx.closePath();
      ctx.fillStyle = d.color;
      ctx.fill();
    }
    ctx.restore();
  };

  /* ----------------------------------------------------------- advection */

  /*
   * Carry every vertex along the fluid's velocity field for dt seconds. This
   * is what makes the bath behave like liquid rather than like a sequence of
   * instantaneous warps: momentum left in the field after a stroke keeps
   * working the ink, sheds vortices and slowly settles.
   *
   * Midpoint (RK2) integration — plain Euler visibly cuts corners in a
   * swirling field and shrinks vortices.
   */
  /*
   * Hand-inlined rather than going through _apply + fluid.sample. This runs on
   * every vertex on every simulated step — a quarter of a million points at 30
   * steps a second — and the per-point closure call plus the out[] round trip
   * cost more than the interpolation itself.
   */
  Marbling.prototype.advect = function (fluid, dt, resample) {
    var u = fluid.u, v = fluid.v, nx = fluid.nx;
    var invH = 1 / fluid.h, half = dt * 0.5;
    var maxI = fluid.nx - 1.5, maxJ = fluid.ny - 1.5;
    var di, p, ci, cj, i0, j0, s0, s1, t0, t1, a, b, c, e, vx, vy;

    for (di = 0; di < this.drops.length; di++) {
      var d = this.drops[di], xs = d.xs, ys = d.ys, n = d.n;
      for (p = 0; p < n; p++) {
        var px = xs[p], py = ys[p];

        ci = px * invH + 0.5; cj = py * invH + 0.5;
        if (ci < 0.5) ci = 0.5; else if (ci > maxI) ci = maxI;
        if (cj < 0.5) cj = 0.5; else if (cj > maxJ) cj = maxJ;
        i0 = ci | 0; j0 = cj | 0;
        s1 = ci - i0; s0 = 1 - s1; t1 = cj - j0; t0 = 1 - t1;
        a = i0 + j0 * nx; b = a + nx; c = a + 1; e = c + nx;
        vx = s0 * (t0 * u[a] + t1 * u[b]) + s1 * (t0 * u[c] + t1 * u[e]);
        vy = s0 * (t0 * v[a] + t1 * v[b]) + s1 * (t0 * v[c] + t1 * v[e]);

        // Midpoint: re-sample half a step downstream (RK2).
        ci = (px + vx * half) * invH + 0.5;
        cj = (py + vy * half) * invH + 0.5;
        if (ci < 0.5) ci = 0.5; else if (ci > maxI) ci = maxI;
        if (cj < 0.5) cj = 0.5; else if (cj > maxJ) cj = maxJ;
        i0 = ci | 0; j0 = cj | 0;
        s1 = ci - i0; s0 = 1 - s1; t1 = cj - j0; t0 = 1 - t1;
        a = i0 + j0 * nx; b = a + nx; c = a + 1; e = c + nx;
        vx = s0 * (t0 * u[a] + t1 * u[b]) + s1 * (t0 * u[c] + t1 * u[e]);
        vy = s0 * (t0 * v[a] + t1 * v[b]) + s1 * (t0 * v[c] + t1 * v[e]);

        xs[p] = px + vx * dt;
        ys[p] = py + vy * dt;
      }
    }
    if (resample) this._resample();
  };

  global.Marbling = Marbling;
  global.Marbling.UNIT_W = UNIT_W;
})(window);
