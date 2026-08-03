/*
 * fluid.js — the velocity field the bath actually moves through.
 *
 * A Stam "Stable Fluids" solver: semi-Lagrangian advection, viscous diffusion
 * and a pressure projection that keeps the flow divergence-free. Only velocity
 * is simulated — colour is carried by the polygon curves in marbling.js, which
 * get advected through this field, so the ink stays perfectly crisp while
 * moving like liquid.
 *
 * Incompressibility is the important part. It is what stops ink bunching up or
 * tearing, and it is what turns a straight shove from a needle into a pair of
 * counter-rotating vortices trailing behind it.
 *
 * The grid is a fixed resolution in tank units regardless of the pixel size
 * being rendered, so a design's flow replays identically at any export size.
 */
(function (global) {
  'use strict';

  var GRID = 128;          // interior cells across the tank's width
  var PROJECT_ITERS = 16;
  var MAX_DIFFUSE = 0.24;  // explicit diffusion is stable below 0.25

  function Fluid(unitW, unitH) {
    this.nx = GRID + 2;
    this.ny = Math.max(3, Math.round(GRID * (unitH / unitW))) + 2;
    this.h = unitW / GRID;   // tank units per cell
    this.unitW = unitW;
    this.unitH = unitH;

    var n = this.nx * this.ny;
    this.u = new Float32Array(n);
    this.v = new Float32Array(n);
    this.u0 = new Float32Array(n);
    this.v0 = new Float32Array(n);
    this.p = new Float32Array(n);
    this.div = new Float32Array(n);
    this._s = [0, 0];
  }

  /* ---------------------------------------------------------- boundaries */

  // The tank has walls: no flow through them, free slip along them.
  // b = 1 for the x-velocity, 2 for the y-velocity, 0 for a scalar.
  Fluid.prototype.setBnd = function (b, x) {
    var nx = this.nx, ny = this.ny, j, i;
    for (j = 1; j < ny - 1; j++) {
      x[j * nx] = b === 1 ? -x[1 + j * nx] : x[1 + j * nx];
      x[nx - 1 + j * nx] = b === 1 ? -x[nx - 2 + j * nx] : x[nx - 2 + j * nx];
    }
    for (i = 1; i < nx - 1; i++) {
      x[i] = b === 2 ? -x[i + nx] : x[i + nx];
      x[i + (ny - 1) * nx] = b === 2 ? -x[i + (ny - 2) * nx] : x[i + (ny - 2) * nx];
    }
    x[0] = 0.5 * (x[1] + x[nx]);
    x[nx - 1] = 0.5 * (x[nx - 2] + x[nx - 1 + nx]);
    x[(ny - 1) * nx] = 0.5 * (x[1 + (ny - 1) * nx] + x[(ny - 2) * nx]);
    x[nx - 1 + (ny - 1) * nx] = 0.5 * (x[nx - 2 + (ny - 1) * nx] + x[nx - 1 + (ny - 2) * nx]);
  };

  Fluid.prototype.linSolve = function (b, x, x0, a, c, iters) {
    var nx = this.nx, ny = this.ny, invC = 1 / c, k, i, j, it;
    for (it = 0; it < iters; it++) {
      for (j = 1; j < ny - 1; j++) {
        for (i = 1; i < nx - 1; i++) {
          k = i + j * nx;
          x[k] = (x0[k] + a * (x[k - 1] + x[k + 1] + x[k - nx] + x[k + nx])) * invC;
        }
      }
      this.setBnd(b, x);
    }
  };

  /* ------------------------------------------------------------ the step */

  Fluid.prototype.advectField = function (b, d, d0, u, v, dt) {
    var nx = this.nx, ny = this.ny;
    var dtc = dt / this.h;      // seconds of travel, expressed in cells
    var i, j, k, x, y, i0, i1, j0, j1, s0, s1, t0, t1;

    for (j = 1; j < ny - 1; j++) {
      for (i = 1; i < nx - 1; i++) {
        k = i + j * nx;
        // Trace this cell's contents back to where they came from.
        x = i - dtc * u[k];
        y = j - dtc * v[k];
        if (x < 0.5) x = 0.5; else if (x > nx - 1.5) x = nx - 1.5;
        if (y < 0.5) y = 0.5; else if (y > ny - 1.5) y = ny - 1.5;
        i0 = x | 0; i1 = i0 + 1;
        j0 = y | 0; j1 = j0 + 1;
        s1 = x - i0; s0 = 1 - s1;
        t1 = y - j0; t0 = 1 - t1;
        d[k] = s0 * (t0 * d0[i0 + j0 * nx] + t1 * d0[i0 + j1 * nx]) +
               s1 * (t0 * d0[i1 + j0 * nx] + t1 * d0[i1 + j1 * nx]);
      }
    }
    this.setBnd(b, d);
  };

  // Subtract off the gradient of pressure, leaving a divergence-free field.
  Fluid.prototype.project = function () {
    var nx = this.nx, ny = this.ny, h = this.h;
    var u = this.u, v = this.v, p = this.p, div = this.div;
    var i, j, k;

    for (j = 1; j < ny - 1; j++) {
      for (i = 1; i < nx - 1; i++) {
        k = i + j * nx;
        div[k] = -0.5 * h * (u[k + 1] - u[k - 1] + v[k + nx] - v[k - nx]);
        p[k] = 0;
      }
    }
    this.setBnd(0, div);
    this.setBnd(0, p);
    this.linSolve(0, p, div, 1, 4, PROJECT_ITERS);

    for (j = 1; j < ny - 1; j++) {
      for (i = 1; i < nx - 1; i++) {
        k = i + j * nx;
        u[k] -= 0.5 * (p[k + 1] - p[k - 1]) / h;
        v[k] -= 0.5 * (p[k + nx] - p[k - nx]) / h;
      }
    }
    this.setBnd(1, u);
    this.setBnd(2, v);
  };

  /*
   * One explicit diffusion pass. Stam solves this implicitly so it stays
   * stable at any viscosity, but that costs two extra Gauss-Seidel solves per
   * step — over half the frame budget here. At 30 steps a second, an explicit
   * pass held below the stability limit accumulates all the syrupiness a
   * marbling size needs for a fraction of the cost.
   */
  Fluid.prototype.diffuse = function (b, x, tmp, a) {
    var nx = this.nx, ny = this.ny, i, j, k;
    tmp.set(x);
    for (j = 1; j < ny - 1; j++) {
      for (i = 1; i < nx - 1; i++) {
        k = i + j * nx;
        x[k] = tmp[k] + a * (tmp[k - 1] + tmp[k + 1] + tmp[k - nx] + tmp[k + nx] - 4 * tmp[k]);
      }
    }
    this.setBnd(b, x);
  };

  Fluid.prototype.step = function (dt, visc, damp) {
    var u = this.u, v = this.v, u0 = this.u0, v0 = this.v0, i;

    if (visc > 0) {
      var a = Math.min(MAX_DIFFUSE, visc * MAX_DIFFUSE);
      this.diffuse(1, u, u0, a);
      this.diffuse(2, v, v0, a);
    }

    // Momentum carries itself along — this is what makes wakes and swirls.
    u0.set(u); v0.set(v);
    this.advectField(1, u, u0, u0, v0, dt);
    this.advectField(2, v, v0, u0, v0, dt);
    this.project();

    if (damp > 0) {
      var kd = Math.exp(-damp * dt);
      for (i = 0; i < u.length; i++) { u[i] *= kd; v[i] *= kd; }
    }
  };

  /* ------------------------------------------------------------- forcing */

  // fn(x, y, out) receives a cell centre in tank units and writes the velocity
  // to add there. Whatever divergence it introduces is projected away on the
  // next step, which is exactly right: water cannot be squeezed.
  Fluid.prototype.addImpulse = function (fn) {
    var nx = this.nx, ny = this.ny, h = this.h, out = this._s;
    var i, j, k;
    for (j = 1; j < ny - 1; j++) {
      for (i = 1; i < nx - 1; i++) {
        out[0] = 0; out[1] = 0;
        fn((i - 0.5) * h, (j - 0.5) * h, out);
        if (out[0] === 0 && out[1] === 0) continue;
        k = i + j * nx;
        this.u[k] += out[0];
        this.v[k] += out[1];
      }
    }
  };

  /* ------------------------------------------------------------ sampling */

  Fluid.prototype.sample = function (x, y, out) {
    var nx = this.nx, ny = this.ny;
    var ci = x / this.h + 0.5, cj = y / this.h + 0.5;
    if (ci < 0.5) ci = 0.5; else if (ci > nx - 1.5) ci = nx - 1.5;
    if (cj < 0.5) cj = 0.5; else if (cj > ny - 1.5) cj = ny - 1.5;

    var i0 = ci | 0, i1 = i0 + 1, j0 = cj | 0, j1 = j0 + 1;
    var s1 = ci - i0, s0 = 1 - s1, t1 = cj - j0, t0 = 1 - t1;
    var a = i0 + j0 * nx, b = i0 + j1 * nx, c = i1 + j0 * nx, d = i1 + j1 * nx;

    out[0] = s0 * (t0 * this.u[a] + t1 * this.u[b]) + s1 * (t0 * this.u[c] + t1 * this.u[d]);
    out[1] = s0 * (t0 * this.v[a] + t1 * this.v[b]) + s1 * (t0 * this.v[c] + t1 * this.v[d]);
    return out;
  };

  // Fastest thing moving anywhere, in units/second — used to decide when the
  // bath has settled enough to stop simulating.
  Fluid.prototype.maxSpeed = function () {
    var u = this.u, v = this.v, best = 0, s, i;
    for (i = 0; i < u.length; i++) {
      s = u[i] * u[i] + v[i] * v[i];
      if (s > best) best = s;
    }
    return Math.sqrt(best);
  };

  Fluid.prototype.snapshot = function () {
    return { u: this.u.slice(0), v: this.v.slice(0) };
  };

  Fluid.prototype.restore = function (snap) {
    this.u.set(snap.u);
    this.v.set(snap.v);
  };

  global.Fluid = Fluid;
  global.Fluid.GRID = GRID;
})(window);
