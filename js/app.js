/*
 * app.js — UI, tools and history for the marbling tank.
 *
 * History is an op list, not a stack of bitmaps: undo replays, save serialises,
 * and export re-runs the same ops at print resolution.
 *
 * Two things move the ink. Each tool applies an instantaneous closed-form
 * displacement (crisp, exact, the classical marbling maps), and it also shoves
 * momentum into the fluid velocity field, which keeps working the bath for a
 * few seconds afterwards. The Flow control splits a gesture between the two:
 * at 0 the water is inert and you get the classical behaviour, turned up the
 * bath sloshes, sheds vortices behind the needle, and settles.
 *
 * Elapsed simulation is recorded in history as `sim` ops, so a design still
 * replays exactly — including at export resolution, since the fluid grid is a
 * fixed size in tank units no matter how many pixels are being rendered.
 */
(function () {
  'use strict';

  var UNIT_W = Marbling.UNIT_W;

  var SIM_DT = 1 / 30;        // fixed timestep; recorded step counts replay exactly
  var SIM_MAX_STEPS = 120;    // 4s; low viscosity needs the room to come to rest
  var SIM_EPS = 1.5;          // units/sec below which the bath reads as still
  var RESAMPLE_EVERY = 3;     // re-tessellate every Nth advection step
  var SPEED_K = 2.2;          // displacement -> initial speed, given the damping

  var DEFAULT_PALETTE = [
    '#12263a', '#c0392b', '#e8b04b', '#1e7a6f',
    '#7d3c98', '#f2f0e6', '#e07a5f', '#2d4a7c'
  ];

  var state = {
    aspect: 1,
    bg: '#f3ecdd',
    finish: 'paper',
    tool: 'drop',
    flow: 0.55,
    visc: 0.35,
    palette: DEFAULT_PALETTE.slice(),
    colorIndex: 0,
    colorMode: 'cycle',
    fixedColor: DEFAULT_PALETTE[0],
    ops: [],
    cursor: 0,           // number of ops currently applied
    designId: null,
    designName: 'Untitled'
  };

  var m = new Marbling({ aspect: state.aspect });
  var fluid = new Fluid(m.unitW, m.unitH);
  var canvas, ctx, wrap;
  var pxW = 0, pxH = 0;
  var grainPattern = null;
  var guide = null;      // transient drag overlay
  var drag = null;
  var groupSeq = 1;      // ties a preset's ops together for undo
  var building = false;  // an async replay is in flight; input is locked out

  /* ------------------------------------------------------------ elements */

  function $(id) { return document.getElementById(id); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function num(id) { return parseFloat($(id).value); }

  // Thin size sloshes for a while; thick size grabs the ink and stops.
  function damping() { return 0.9 + state.visc * 1.6; }

  /* -------------------------------------------------------------- canvas */

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    // clientWidth/Height include the wrap's padding, so take it back off —
    // otherwise the tank overflows its box on the constrained axis.
    var cs = getComputedStyle(wrap);
    var padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    var padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    var cssW = Math.max(80, wrap.clientWidth - padX);
    var cssH = Math.max(80, wrap.clientHeight - padY);
    // Fit the tank inside the available box at the chosen aspect.
    var boxW = Math.min(cssW, cssH / state.aspect);
    var boxH = boxW * state.aspect;

    canvas.style.width = boxW + 'px';
    canvas.style.height = boxH + 'px';
    pxW = Math.max(1, Math.round(boxW * dpr));
    pxH = Math.max(1, Math.round(boxH * dpr));
    canvas.width = pxW;
    canvas.height = pxH;
    draw();
  }

  var grainCanvas = null;
  function makeGrain() {
    if (grainCanvas) return grainCanvas;
    var g = document.createElement('canvas');
    g.width = g.height = 220;
    var gc = g.getContext('2d');
    var img = gc.createImageData(220, 220);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 200 + Math.random() * 55;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    gc.putImageData(img, 0, 0);
    grainCanvas = g;
    return g;
  }

  /*
   * "Paper" is the sheet after it has been lifted and dried; "Wet" is the
   * surface of the bath, still under a film of water.
   *
   * Both are baked into offscreen layers and blitted, because they are
   * redrawn on every frame of a settling bath and re-rasterising a
   * full-canvas pattern fill plus two gradients each time costs more than the
   * whole fluid step. The multiply layer starts white (neutral) and the screen
   * layer starts black (neutral), so a plain drawImage reproduces the stack.
   */
  var overlayCache = null;

  function getOverlay(w, h, finish) {
    if (overlayCache && overlayCache.w === w && overlayCache.h === h && overlayCache.finish === finish) {
      return overlayCache;
    }
    var mul = document.createElement('canvas');
    mul.width = w; mul.height = h;
    var mc = mul.getContext('2d');
    mc.fillStyle = '#ffffff';
    mc.fillRect(0, 0, w, h);

    if (finish === 'paper') {
      mc.globalAlpha = 0.16;
      mc.fillStyle = mc.createPattern(makeGrain(), 'repeat');
      mc.fillRect(0, 0, w, h);
      mc.globalAlpha = 1;
    } else if (finish === 'wet') {
      var dp = mc.createLinearGradient(0, 0, w * 0.6, h);
      dp.addColorStop(0, 'rgba(255,255,255,1)');
      dp.addColorStop(1, 'rgba(196,206,216,1)');
      mc.globalAlpha = 0.35;
      mc.fillStyle = dp;
      mc.fillRect(0, 0, w, h);
      mc.globalAlpha = 1;
    }

    var r = Math.max(w, h);
    var vg = mc.createRadialGradient(w / 2, h / 2, r * 0.32, w / 2, h / 2, r * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, finish === 'wet' ? 'rgba(10,22,34,0.30)' : 'rgba(40,28,14,0.24)');
    mc.fillStyle = vg;
    mc.fillRect(0, 0, w, h);

    var scr = null;
    if (finish === 'wet') {
      // A broad off-centre highlight, the way a still liquid surface catches
      // the light.
      scr = document.createElement('canvas');
      scr.width = w; scr.height = h;
      var sc = scr.getContext('2d');
      sc.fillStyle = '#000000';
      sc.fillRect(0, 0, w, h);
      var hl = sc.createRadialGradient(w * 0.32, h * 0.22, 0, w * 0.32, h * 0.22, r * 0.85);
      hl.addColorStop(0, 'rgba(255,255,255,0.20)');
      hl.addColorStop(0.45, 'rgba(200,225,255,0.06)');
      hl.addColorStop(1, 'rgba(0,0,0,0)');
      sc.fillStyle = hl;
      sc.fillRect(0, 0, w, h);
    }

    overlayCache = { w: w, h: h, finish: finish, mul: mul, scr: scr };
    return overlayCache;
  }

  function applyFinish(c, w, h, finish) {
    if (finish === 'none') return;
    var ov = getOverlay(w, h, finish);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (ov.scr) {
      c.globalCompositeOperation = 'screen';
      c.drawImage(ov.scr, 0, 0);
    }
    c.globalCompositeOperation = 'multiply';
    c.drawImage(ov.mul, 0, 0);
    c.restore();
  }

  /*
   * Frames drawn mid-gesture or mid-settle are thinned; every frame that comes
   * to rest is drawn in full. On a heavy bath this is the difference between a
   * comb that tracks the pointer and one that lags behind it — drawing is by
   * far the most expensive thing in the loop, and a preview outline a couple of
   * vertices coarser is not visible while it is moving.
   */
  function draw() {
    if (!ctx) return;
    var moving = drag !== null || simRaf !== 0;
    var stride = (moving && m.pointCount > 90000) ? 3 : 1;
    m.render(ctx, pxW, pxH, state.bg, stride);
    applyFinish(ctx, pxW, pxH, state.finish);
    if (guide) drawGuide();
    $('pointCount').textContent = m.pointCount.toLocaleString();
    $('opCount').textContent = countStrokes();
  }

  // sim ops are bookkeeping, not gestures — don't count them as strokes.
  function countStrokes() {
    var n = 0;
    for (var i = 0; i < state.cursor; i++) if (state.ops[i].t !== 'sim') n++;
    return n;
  }

  function drawGuide() {
    var s = pxW / UNIT_W;
    ctx.save();
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.lineWidth = 1.5 / s * (pxW / 800);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.setLineDash([6, 5]);

    if (guide.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(guide.x, guide.y, Math.max(guide.r, 1), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.arc(guide.x, guide.y, Math.max(guide.r, 1) + 1.2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (guide.kind === 'tines') {
      var dx = guide.x1 - guide.x0, dy = guide.y1 - guide.y0;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var ax = dx / len, ay = dy / len, nx = -ay, ny = ax;
      var reach = UNIT_W * 2;
      var count = guide.single ? 0 : Math.ceil(UNIT_W * 1.5 / guide.sp);
      for (var k = -count; k <= count; k++) {
        var ox = nx * k * guide.sp, oy = ny * k * guide.sp;
        ctx.beginPath();
        ctx.moveTo(guide.x0 + ox - ax * reach, guide.y0 + oy - ay * reach);
        ctx.lineTo(guide.x0 + ox + ax * reach, guide.y0 + oy + ay * reach);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,90,60,0.95)';
      ctx.lineWidth = 3 / s * (pxW / 800);
      ctx.beginPath();
      ctx.moveTo(guide.x0, guide.y0);
      ctx.lineTo(guide.x1, guide.y1);
      ctx.stroke();
    } else if (guide.kind === 'vortex') {
      ctx.beginPath();
      ctx.arc(guide.x, guide.y, guide.s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(guide.x, guide.y, guide.s * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------- forcing */

  /*
   * Give the water the momentum this gesture put into it. The spatial profile
   * matches each tool's displacement profile, and the magnitude is set so that
   * a parcel carried by the decaying field travels about as far as the
   * displacement the tool gave up (SPEED_K ~ 1/decay-time).
   *
   * Drops inject nothing on purpose: an expanding disc of ink is exactly the
   * area-conserving map opDrop already applies, and a radial burst is pure
   * divergence — the projection would delete it anyway.
   */
  function injectImpulse(ff, op) {
    var gain = op.fl || 0;
    if (gain <= 0) return;

    if (op.t === 'tine') {
      var dx = op.x1 - op.x0, dy = op.y1 - op.y0;
      var M = Math.sqrt(dx * dx + dy * dy);
      if (M < 0.5) return;
      var ax = dx / M, ay = dy / M, nx = -ay, ny = ax;
      var lambda = Math.min(0.999, Math.max(0.001, op.lam));
      var kk = -Math.log(lambda) / Math.max(0.5, op.al);
      var cutoff = 9.0 / kk;
      var spacing = Math.max(1, op.sp);
      var b0 = nx * op.x0 + ny * op.y0;
      var waveAmp = op.wa || 0, waveK = (Math.PI * 2) / Math.max(1, op.wl || 1), wavePh = op.wp || 0;
      var reach = Math.ceil((cutoff + waveAmp) / spacing) + 1;
      var v0 = M * gain * SPEED_K;

      ff.addImpulse(function (x, y, out) {
        var pN = nx * x + ny * y;
        var wob = waveAmp !== 0 ? waveAmp * Math.sin(waveK * (ax * x + ay * y) + wavePh) : 0;
        var kc = Math.round((pN - b0) / spacing);
        var lo = op.single ? 0 : kc - reach, hi = op.single ? 0 : kc + reach;
        var u = 0;
        for (var t = lo; t <= hi; t++) {
          var d = pN - (b0 + t * spacing) - wob;
          if (d < 0) d = -d;
          if (d > cutoff) continue;
          u += Math.exp(-kk * d);
        }
        out[0] = ax * v0 * u;
        out[1] = ay * v0 * u;
      });

    } else if (op.t === 'stylus') {
      // Same z/(d + z) profile the displacement uses. A compact Gaussian blob
      // sheds a tidier vortex pair, but it confines the stroke to a narrow
      // tube — so raising Flow would quietly shrink the needle's reach instead
      // of just changing when the ink moves.
      var z = Math.max(2, op.z);
      var strength = (op.s == null ? 1 : op.s) * gain * SPEED_K;
      var pts = op.pts;
      for (var i = 2; i < pts.length; i += 2) {
        (function (sx, sy, mx, my) {
          if (mx === 0 && my === 0) return;
          ff.addImpulse(function (x, y, out) {
            var ddx = x - sx, ddy = y - sy;
            var g = z / (Math.sqrt(ddx * ddx + ddy * ddy) + z);
            out[0] = mx * g;
            out[1] = my * g;
          });
        })(pts[i - 2], pts[i - 1], (pts[i] - pts[i - 2]) * strength, (pts[i + 1] - pts[i - 1]) * strength);
      }

    } else if (op.t === 'vortex') {
      var cx = op.x, cy = op.y;
      var sigma = Math.max(1, op.s), inv2 = 1 / (2 * sigma * sigma);
      var omega = op.a * gain * SPEED_K;
      ff.addImpulse(function (x, y, out) {
        var ddx = x - cx, ddy = y - cy;
        var env = Math.exp(-(ddx * ddx + ddy * ddy) * inv2);
        if (env < 0.01) return;
        out[0] = -ddy * omega * env;
        out[1] = ddx * omega * env;
      });
    }
  }

  /* ---------------------------------------------------------- replay core */

  /*
   * Replays an op list into a fresh bath. Runs in time slices so a long replay
   * (deep undo, or a high-resolution export) can show progress instead of
   * locking the tab for twenty seconds.
   */
  function bathRunner(ops, count, opts) {
    var mm = new Marbling(opts);
    var ff = new Fluid(mm.unitW, mm.unitH);
    var i = 0, simI = 0;

    return {
      m: mm,
      fluid: ff,
      done: function () { return i >= count; },
      progress: function () { return count ? i / count : 1; },
      // Run for up to `ms` milliseconds; pass 0 to run to completion.
      run: function (ms) {
        var t0 = Date.now();
        while (i < count) {
          var op = ops[i];
          if (op.t === 'sim') {
            while (simI < op.n) {
              ff.step(SIM_DT, op.vis, op.dmp);
              simI++;
              mm.advect(ff, SIM_DT, simI % RESAMPLE_EVERY === 0);
              if (ms && Date.now() - t0 > ms) return;
            }
            simI = 0;
            mm.retessellate();
          } else {
            mm.applyOp(op);
            injectImpulse(ff, op);
          }
          i++;
          if (ms && Date.now() - t0 > ms) return;
        }
      }
    };
  }

  /* ------------------------------------------------------------- history */

  var pendingSteps = 0;    // simulated steps not yet written into history

  function flushSim() {
    if (pendingSteps <= 0) return;
    var op = { t: 'sim', n: pendingSteps, vis: simVis, dmp: simDmp };
    // Settling belongs to the stroke that caused it, so they undo together.
    var prev = state.ops[state.cursor - 1];
    op.grp = prev ? prev.grp : 's' + (groupSeq++);
    state.ops.length = state.cursor;
    state.ops.push(op);
    state.cursor++;
    pendingSteps = 0;
  }

  function commit(op) {
    flushSim();
    if (state.cursor < state.ops.length) state.ops.length = state.cursor;
    if (op.grp == null) op.grp = 's' + (groupSeq++);
    state.ops.push(op);
    state.cursor++;
    syncHistoryButtons();
  }

  /* Checkpoints ------------------------------------------------------------
   * With a fluid in the loop, replaying from scratch means re-running every
   * simulated step, which can take seconds. Keep a few recent snapshots so the
   * undo people actually use is instant; deeper undo falls back to a replay.
   */
  var checkpoints = [];
  var CHECKPOINT_MAX = 6;

  function pushCheckpoint() {
    if (m.pointCount > 450000) { checkpoints.length = 0; return; }
    checkpoints.push({ cursor: state.cursor, mSnap: m.snapshot(), fSnap: fluid.snapshot() });
    while (checkpoints.length > CHECKPOINT_MAX) checkpoints.shift();
  }

  function restoreCheckpoint(cursor) {
    for (var i = checkpoints.length - 1; i >= 0; i--) {
      if (checkpoints[i].cursor === cursor) {
        m.restore(checkpoints[i].mSnap);
        fluid.restore(checkpoints[i].fSnap);
        checkpoints.length = i + 1;    // anything newer is no longer reachable
        return true;
      }
    }
    return false;
  }

  function rebuild(then) {
    var runner = bathRunner(state.ops, state.cursor, { aspect: state.aspect });
    m = runner.m;
    fluid = runner.fluid;
    checkpoints.length = 0;
    pendingSteps = 0;

    // Cheap replays finish in one slice; long ones animate their progress.
    runner.run(60);
    if (runner.done()) {
      busy(false);
      draw();
      if (then) then();
      return;
    }

    building = true;
    busy(true, 'Replaying…');
    (function slice() {
      runner.run(60);
      draw();
      if (runner.done()) {
        building = false;
        busy(false);
        if (then) then();
      } else {
        busy(true, 'Replaying… ' + Math.round(runner.progress() * 100) + '%');
        setTimeout(slice, 0);
      }
    })();
  }

  function undo() {
    if (building || state.cursor === 0) return;
    stopSim();
    flushSim();
    var g = state.ops[state.cursor - 1].grp;
    if (g == null) state.cursor--;
    else while (state.cursor > 0 && state.ops[state.cursor - 1].grp === g) state.cursor--;
    syncHistoryButtons();

    if (restoreCheckpoint(state.cursor)) {
      draw();
      return;
    }
    rebuild();
  }

  function redo() {
    if (building || state.cursor >= state.ops.length) return;
    stopSim();
    var g = state.ops[state.cursor].grp;
    var from = state.cursor;
    do {
      state.cursor++;
    } while (g != null && state.cursor < state.ops.length && state.ops[state.cursor].grp === g);

    var runner = bathRunner(state.ops, state.cursor, { aspect: state.aspect });
    void from;
    m = runner.m;
    fluid = runner.fluid;
    checkpoints.length = 0;
    runner.run(0);
    syncHistoryButtons();
    pushCheckpoint();
    draw();
  }

  function clearTank(keepName) {
    stopSim();
    state.ops = [];
    state.cursor = 0;
    pendingSteps = 0;
    checkpoints.length = 0;
    if (!keepName) { state.designId = null; state.designName = 'Untitled'; $('designName').value = ''; }
    m = new Marbling({ aspect: state.aspect });
    fluid = new Fluid(m.unitW, m.unitH);
    syncHistoryButtons();
    draw();
  }

  function syncHistoryButtons() {
    $('undo').disabled = state.cursor === 0;
    $('redo').disabled = state.cursor >= state.ops.length;
  }

  /* --------------------------------------------------------- the sim loop */

  var simRaf = 0, simAcc = 0, simLast = 0, simSteps = 0;
  var simVis = 0, simDmp = 0;   // frozen for the length of a run

  function startSim() {
    if (state.flow <= 0) return;
    if (fluid.maxSpeed() < SIM_EPS) return;
    simSteps = 0;
    simVis = state.visc;
    simDmp = damping();
    if (simRaf) return;
    simLast = performance.now();
    simAcc = 0;
    $('flowing').classList.add('on');
    simRaf = requestAnimationFrame(simTick);
  }

  function stopSim() {
    if (simRaf) cancelAnimationFrame(simRaf);
    simRaf = 0;
    $('flowing').classList.remove('on');
  }

  function simTick(now) {
    simRaf = 0;
    if (drag) {                 // hold the bath still while a gesture is live
      simLast = now;
      simRaf = requestAnimationFrame(simTick);
      return;
    }

    var dt = Math.min(0.2, (now - simLast) / 1000);
    simLast = now;
    simAcc += dt;

    // One step per frame at most. When the machine can keep up, the
    // accumulator paces the bath to real time; when it can't, the bath simply
    // settles over more wall-clock seconds instead of lurching two steps at a
    // time and making the next frame slower still. Either way the recorded
    // step count is what replays.
    // Step to keep pace with real time, drawing once per frame. On a heavy
    // bath, drawing costs far more than stepping, so the bath still settles in
    // the few seconds it should — you just see fewer frames of it doing so.
    var ran = 0;
    while (simAcc >= SIM_DT && ran < 4) {
      fluid.step(SIM_DT, simVis, simDmp);
      simSteps++;
      pendingSteps++;
      m.advect(fluid, SIM_DT, simSteps % RESAMPLE_EVERY === 0);
      simAcc -= SIM_DT;
      ran++;
    }
    if (simAcc > SIM_DT) simAcc = SIM_DT;   // never bank unbounded debt
    if (ran) draw();

    if (simSteps >= SIM_MAX_STEPS || fluid.maxSpeed() < SIM_EPS) {
      m.retessellate();           // matches the replay path's closing pass
      stopSim();
      flushSim();
      syncHistoryButtons();
      pushCheckpoint();
      draw();
      return;
    }
    simRaf = requestAnimationFrame(simTick);
  }

  /* --------------------------------------------------------------- color */

  function nextColor() {
    if (state.colorMode === 'fixed') return state.fixedColor;
    if (state.colorMode === 'random') {
      return state.palette[Math.floor(Math.random() * state.palette.length)];
    }
    var c = state.palette[state.colorIndex % state.palette.length];
    state.colorIndex++;
    return c;
  }

  function renderPalette() {
    var host = $('palette');
    host.innerHTML = '';
    state.palette.forEach(function (col, i) {
      var b = document.createElement('button');
      b.className = 'swatch' + (state.colorMode === 'fixed' && col === state.fixedColor ? ' active' : '');
      b.style.background = col;
      b.title = col + ' — click to paint with it, right-click to remove';
      b.addEventListener('click', function () {
        state.fixedColor = col;
        state.colorMode = 'fixed';
        $('colorMode').value = 'fixed';
        state.colorIndex = i;
        renderPalette();
      });
      b.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        if (state.palette.length <= 1) return;
        state.palette.splice(i, 1);
        if (state.fixedColor === col) state.fixedColor = state.palette[0];
        renderPalette();
      });
      host.appendChild(b);
    });
  }

  /* --------------------------------------------------------- coordinates */

  function toUnits(e) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width * UNIT_W,
      y: (e.clientY - r.top) / r.height * (UNIT_W * state.aspect)
    };
  }

  /* --------------------------------------------------------- drag  logic */

  // How much of a gesture is delivered instantly versus handed to the water.
  function instantK() { return 1 - state.flow * 0.65; }

  function onDown(e) {
    if (building) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    canvas.setPointerCapture(e.pointerId);
    var p = toUnits(e);

    drag = { start: p, last: p, snap: m.snapshot(), tool: state.tool, moved: false };

    if (state.tool === 'drop') {
      drag.color = nextColor();
      drag.r = num('dropRadius');
      drag.seed = (Math.random() * 0xffffffff) >>> 0;
      previewDrop();
    } else if (state.tool === 'stylus') {
      drag.pts = [p.x, p.y];
    } else if (state.tool === 'vortex') {
      drag.theta = 0;
      guide = { kind: 'vortex', x: p.x, y: p.y, s: num('vortexRadius') };
      draw();
    } else {
      guide = { kind: 'tines', x0: p.x, y0: p.y, x1: p.x, y1: p.y, sp: num('rakeSpacing'), single: $('rakeSingle').checked };
      draw();
    }
  }

  function onMove(e) {
    if (!drag) return;
    var p = toUnits(e);
    drag.moved = true;

    if (drag.tool === 'drop') {
      var dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 4) drag.r = d;
      previewDrop();

    } else if (drag.tool === 'stylus') {
      // Applied as you go — a needle's effect depends on the path it took.
      var mx = p.x - drag.last.x, my = p.y - drag.last.y;
      if (mx * mx + my * my < 1) return;
      drag.pts.push(p.x, p.y);
      m.opStylus({
        pts: [drag.last.x, drag.last.y, p.x, p.y],
        z: num('stylusRadius'), s: num('stylusStrength'), k: instantK()
      });
      drag.last = p;
      draw();

    } else if (drag.tool === 'vortex') {
      // Accumulate the angle swept around the centre so you can wind it up.
      // Both ends of the step must be clear of the centre, or the very first
      // move sweeps a bogus angle measured from the centre point itself.
      var DEAD = 8;
      var r0 = Math.hypot(drag.last.x - drag.start.x, drag.last.y - drag.start.y);
      var r1 = Math.hypot(p.x - drag.start.x, p.y - drag.start.y);
      if (r0 > DEAD && r1 > DEAD) {
        var da = Math.atan2(p.y - drag.start.y, p.x - drag.start.x) -
                 Math.atan2(drag.last.y - drag.start.y, drag.last.x - drag.start.x);
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        drag.theta += da;
      }
      drag.last = p;
      m.restore(drag.snap);
      m.opVortex(vortexOp(drag));
      guide = { kind: 'vortex', x: drag.start.x, y: drag.start.y, s: num('vortexRadius') };
      draw();

    } else {
      drag.last = p;
      m.restore(drag.snap);
      m.opTine(tineOp(drag.start, p));
      guide = { kind: 'tines', x0: drag.start.x, y0: drag.start.y, x1: p.x, y1: p.y, sp: num('rakeSpacing'), single: $('rakeSingle').checked };
      draw();
    }
  }

  function onUp() {
    if (!drag) return;
    var p = drag.last;

    if (drag.tool === 'drop') {
      m.restore(drag.snap);
      applyAndCommit({
        t: 'drop', x: drag.start.x, y: drag.start.y, r: drag.r, c: drag.color,
        wob: num('dropWobble'), sd: drag.seed
      });

    } else if (drag.tool === 'stylus') {
      m.restore(drag.snap);
      if (drag.pts.length >= 4) {
        applyAndCommit({
          t: 'stylus', pts: drag.pts, z: num('stylusRadius'), s: num('stylusStrength'),
          k: instantK(), fl: state.flow
        });
      }

    } else if (drag.tool === 'vortex') {
      m.restore(drag.snap);
      if (Math.abs(drag.theta) > 0.01) applyAndCommit(vortexOp(drag));

    } else {
      m.restore(drag.snap);
      if (drag.moved) applyAndCommit(tineOp(drag.start, p));
    }

    drag = null;
    guide = null;
    draw();
    startSim();
    if (!simRaf) pushCheckpoint();
  }

  function previewDrop() {
    m.restore(drag.snap);
    m.opDrop({
      x: drag.start.x, y: drag.start.y, r: drag.r, c: drag.color,
      wob: num('dropWobble'), sd: drag.seed
    });
    guide = { kind: 'circle', x: drag.start.x, y: drag.start.y, r: drag.r };
    draw();
  }

  function tineOp(a, b) {
    var op = {
      t: 'tine', x0: a.x, y0: a.y, x1: b.x, y1: b.y,
      sp: num('rakeSpacing'), lam: num('rakeDecay'), al: num('rakeReach'),
      single: $('rakeSingle').checked, k: instantK(), fl: state.flow
    };
    if (state.tool === 'wave') {
      op.wa = num('waveAmp');
      op.wl = num('waveLen');
      op.wp = 0;
    }
    return op;
  }

  function vortexOp(d) {
    return {
      t: 'vortex', x: d.start.x, y: d.start.y, a: d.theta,
      s: num('vortexRadius'), k: instantK(), fl: state.flow
    };
  }

  function applyAndCommit(op) {
    m.applyOp(op);
    injectImpulse(fluid, op);
    commit(op);
  }

  /* ------------------------------------------------------------- presets */

  // Traditional patterns are just recipes of the same ops, so they land in
  // history and stay editable afterwards. They run purely kinematically
  // (k = 1, no impulse): a marbler combing a nonpareil works against a settled
  // bath, and a hundred settling passes would take a hundred times as long.
  function runPreset(name) {
    var H = UNIT_W * state.aspect;
    var ops = [];
    var i, x, y;

    // A marbler floods the whole bath with colour before touching a comb, so
    // the base needs a good multiple of the tank's area in ink — otherwise
    // combing stretches it thin and bare paper shows through.
    function stoneBase(ops, coverage) {
      var target = UNIT_W * H * coverage;
      var area = 0;
      while (area < target) {
        var r = 55 + Math.random() * 55;
        ops.push({
          t: 'drop', x: Math.random() * UNIT_W, y: Math.random() * H, r: r, c: nextColor(),
          wob: 0.035, sd: (Math.random() * 0xffffffff) >>> 0
        });
        area += Math.PI * r * r;
      }
    }

    if (name === 'stone' || name === 'scatter') {
      if (name === 'stone') {
        stoneBase(ops, 2.8);
      } else {
        for (i = 0; i < 24; i++) {
          ops.push({
            t: 'drop', x: Math.random() * UNIT_W, y: Math.random() * H, r: 70 + Math.random() * 60,
            c: nextColor(), wob: 0.05, sd: (Math.random() * 0xffffffff) >>> 0
          });
        }
      }

    } else if (name === 'getgel' || name === 'nonpareil' || name === 'chevron') {
      // Base stone, then the vertical back-and-forth stylus pass.
      stoneBase(ops, 3.0);
      var step = 55;
      for (i = 0, x = step / 2; x < UNIT_W; x += step, i++) {
        var down = i % 2 === 0;
        ops.push({
          t: 'tine', x0: x, y0: down ? 0 : H, x1: x, y1: down ? H : 0,
          sp: 1000, lam: 0.25, al: 26, single: true
        });
      }
      if (name === 'nonpareil' || name === 'chevron') {
        // Fine comb straight across the combed base.
        ops.push({ t: 'tine', x0: 0, y0: H / 2, x1: 46, y1: H / 2, sp: 26, lam: 0.3, al: 11, single: false });
      }
      if (name === 'chevron') {
        // Wide comb pulled the other way, alternating — makes the zigzag.
        var s2 = 120;
        for (i = 0, y = s2 / 2; y < H; y += s2, i++) {
          ops.push({
            t: 'tine', x0: UNIT_W / 2, y0: y, x1: UNIT_W / 2 + (i % 2 ? -90 : 90), y1: y,
            sp: 1000, lam: 0.3, al: 30, single: true
          });
        }
      }

    } else if (name === 'feather') {
      stoneBase(ops, 3.0);
      ops.push({ t: 'tine', x0: 0, y0: H / 2, x1: 60, y1: H / 2, sp: 30, lam: 0.28, al: 13, single: false });
      ops.push({ t: 'tine', x0: UNIT_W / 2, y0: 0, x1: UNIT_W / 2, y1: 130, sp: 150, lam: 0.3, al: 42, single: false });
      ops.push({ t: 'tine', x0: UNIT_W / 2, y0: H, x1: UNIT_W / 2, y1: H - 130, sp: 150, lam: 0.3, al: 42, single: false });

    } else if (name === 'wavy') {
      stoneBase(ops, 3.0);
      ops.push({ t: 'tine', x0: 0, y0: H / 2, x1: 70, y1: H / 2, sp: 42, lam: 0.3, al: 16, single: false, wa: 34, wl: 260, wp: 0 });
      ops.push({ t: 'tine', x0: UNIT_W / 2, y0: 0, x1: UNIT_W / 2, y1: 70, sp: 42, lam: 0.3, al: 16, single: false, wa: 34, wl: 260, wp: 1.6 });
    }

    stopSim();
    var grp = 'p' + (groupSeq++);
    busy(true, 'Working the bath…');
    setTimeout(function () {
      for (var k = 0; k < ops.length; k++) {
        ops[k].grp = grp;
        applyAndCommit(ops[k]);
      }
      busy(false);
      checkpoints.length = 0;
      pushCheckpoint();
      draw();
    }, 16);
  }

  /* -------------------------------------------------------------- export */

  // Replay at a finer vertex spacing so a big export isn't a coarse polygon
  // blow-up of the on-screen geometry. Sliced, because with a fluid in the
  // history this can run for a while.
  function renderToCanvasAsync(pxWidth, onDone) {
    var w = Math.round(pxWidth);
    var h = Math.round(pxWidth * state.aspect);
    var target = Math.max(0.35, UNIT_W / w * 1.4);
    var runner = bathRunner(state.ops, state.cursor, {
      aspect: state.aspect, maxSeg: target, pointBudget: 2600000
    });

    (function slice() {
      runner.run(70);
      if (!runner.done()) {
        busy(true, 'Rendering ' + w + 'px… ' + Math.round(runner.progress() * 100) + '%');
        setTimeout(slice, 0);
        return;
      }
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      var cc = c.getContext('2d');
      runner.m.render(cc, w, h, state.bg);
      applyFinish(cc, w, h, state.finish);
      onDone(c);
    })();
  }

  // Small synchronous render, for gallery thumbnails.
  function renderThumb(pxWidth) {
    var w = Math.round(pxWidth), h = Math.round(pxWidth * state.aspect);
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var cc = c.getContext('2d');
    m.render(cc, w, h, state.bg);
    applyFinish(cc, w, h, state.finish);
    return c;
  }

  function download(blobUrl, filename) {
    var a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function safeName() {
    return (state.designName || 'marbling').trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-') || 'marbling';
  }

  function exportPng() {
    if (building) return;
    var size = parseInt($('exportSize').value, 10);
    stopSim();
    building = true;
    busy(true, 'Rendering ' + size + 'px…');
    setTimeout(function () {
      renderToCanvasAsync(size, function (c) {
        c.toBlob(function (blob) {
          download(URL.createObjectURL(blob), safeName() + '-' + size + '.png');
          building = false;
          busy(false);
        }, 'image/png');
      });
    }, 16);
  }

  function serialize() {
    return {
      format: 'marbling/v1',
      name: state.designName,
      aspect: state.aspect,
      bg: state.bg,
      finish: state.finish,
      flow: state.flow,
      visc: state.visc,
      palette: state.palette,
      ops: state.ops.slice(0, state.cursor)
    };
  }

  function loadDesign(data, id) {
    if (!data || data.format !== 'marbling/v1' || !Array.isArray(data.ops)) {
      alert('That file is not a marbling design.');
      return;
    }
    stopSim();
    state.aspect = data.aspect || 1;
    state.bg = data.bg || state.bg;
    // Designs written before the fluid existed carry a `grain` flag instead.
    state.finish = data.finish || (data.grain === false ? 'none' : 'paper');
    if (data.flow != null) state.flow = data.flow;
    if (data.visc != null) state.visc = data.visc;
    if (Array.isArray(data.palette) && data.palette.length) state.palette = data.palette.slice();
    state.ops = data.ops;
    state.cursor = data.ops.length;
    state.designId = id || null;
    state.designName = data.name || 'Untitled';
    state.colorIndex = 0;

    $('aspect').value = String(state.aspect);
    $('bgColor').value = state.bg;
    $('finish').value = state.finish;
    $('flow').value = state.flow;
    $('visc').value = state.visc;
    $$('input[type=range]').forEach(function (r) { r.dispatchEvent(new Event('input')); });
    $('designName').value = state.designName;
    renderPalette();
    syncHistoryButtons();

    busy(true, 'Replaying design…');
    setTimeout(function () {
      rebuild(function () { resize(); });
    }, 16);
  }

  function exportJson() {
    var blob = new Blob([JSON.stringify(serialize())], { type: 'application/json' });
    download(URL.createObjectURL(blob), safeName() + '.marbling.json');
  }

  /* ------------------------------------------------------------- gallery */

  function saveToGallery() {
    var name = $('designName').value.trim() || 'Untitled';
    state.designName = name;
    if (!state.designId) state.designId = Gallery.newId();

    var entry = {
      id: state.designId,
      name: name,
      savedAt: Date.now(),
      thumb: renderThumb(320).toDataURL('image/jpeg', 0.72),
      data: serialize()
    };

    var res = Gallery.save(entry);
    if (!res.ok) {
      alert(res.error);
      return;
    }
    renderGallery();
    flash(res.trimmed ? 'Saved (older designs trimmed to fit)' : 'Saved “' + name + '”');
  }

  function renderGallery() {
    var host = $('galleryList');
    var items = Gallery.list();
    host.innerHTML = '';
    if (!items.length) {
      host.innerHTML = '<p class="empty">Nothing saved yet. Marble something, name it, and hit Save.</p>';
      return;
    }
    items.forEach(function (it) {
      var card = document.createElement('div');
      card.className = 'card' + (it.id === state.designId ? ' current' : '');

      var img = document.createElement('img');
      img.src = it.thumb;
      img.alt = it.name;
      img.addEventListener('click', function () { loadDesign(it.data, it.id); renderGallery(); });
      card.appendChild(img);

      var bar = document.createElement('div');
      bar.className = 'card-bar';
      var label = document.createElement('span');
      label.textContent = it.name;
      label.title = it.name + ' — saved ' + new Date(it.savedAt).toLocaleString();
      bar.appendChild(label);

      var del = document.createElement('button');
      del.textContent = '×';
      del.title = 'Delete';
      del.addEventListener('click', function () {
        if (!confirm('Delete “' + it.name + '”?')) return;
        Gallery.remove(it.id);
        if (state.designId === it.id) state.designId = null;
        renderGallery();
      });
      bar.appendChild(del);
      card.appendChild(bar);
      host.appendChild(card);
    });
  }

  /* --------------------------------------------------------------- chrome */

  function busy(on, msg) {
    var el = $('busy');
    el.textContent = msg || '';
    el.classList.toggle('on', !!on);
  }

  var flashTimer = null;
  function flash(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { el.classList.remove('on'); }, 2200);
  }

  function selectTool(t) {
    state.tool = t;
    $$('.tool').forEach(function (b) { b.classList.toggle('active', b.dataset.tool === t); });
    $$('[data-panel]').forEach(function (p) {
      p.hidden = p.dataset.panel.split(' ').indexOf(t) === -1;
    });
    canvas.dataset.tool = t;
  }

  /* ----------------------------------------------------------------- init */

  function init() {
    canvas = $('tank');
    ctx = canvas.getContext('2d');
    wrap = $('canvasWrap');

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    $$('.tool').forEach(function (b) {
      b.addEventListener('click', function () { selectTool(b.dataset.tool); });
    });
    $$('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () { if (!building) runPreset(b.dataset.preset); });
    });

    $('undo').addEventListener('click', undo);
    $('redo').addEventListener('click', redo);
    $('clear').addEventListener('click', function () {
      if (state.cursor && !confirm('Clear the tank? Saved designs are untouched.')) return;
      clearTank(false);
    });

    $('addColor').addEventListener('change', function (e) {
      state.palette.push(e.target.value);
      renderPalette();
    });
    $('colorMode').addEventListener('change', function (e) {
      state.colorMode = e.target.value;
      renderPalette();
    });
    $('bgColor').addEventListener('input', function (e) { state.bg = e.target.value; draw(); });
    $('finish').addEventListener('change', function (e) { state.finish = e.target.value; draw(); });
    $('flow').addEventListener('input', function (e) { state.flow = parseFloat(e.target.value); });
    $('visc').addEventListener('input', function (e) {
      if (simRaf) { flushSim(); syncHistoryButtons(); }   // bank steps at the old thickness
      state.visc = parseFloat(e.target.value);
      simVis = state.visc;
      simDmp = damping();
    });
    $('aspect').addEventListener('change', function (e) {
      state.aspect = parseFloat(e.target.value);
      stopSim();
      rebuild(function () { resize(); });   // ops are in units, so a taller tank just re-runs them
    });

    $('exportPng').addEventListener('click', exportPng);
    $('exportJson').addEventListener('click', exportJson);
    $('importJson').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try { loadDesign(JSON.parse(reader.result), null); }
        catch (err) { alert('Could not read that file: ' + err.message); }
      };
      reader.readAsText(f);
      e.target.value = '';
    });

    $('saveDesign').addEventListener('click', saveToGallery);
    $('newDesign').addEventListener('click', function () {
      if (state.cursor && !confirm('Start a new design? Unsaved work is lost.')) return;
      clearTank(false);
    });

    // Live value readouts next to each slider.
    $$('input[type=range]').forEach(function (r) {
      var out = document.querySelector('[data-for="' + r.id + '"]');
      if (!out) return;
      var show = function () { out.textContent = r.value; };
      r.addEventListener('input', show);
      show();
    });

    document.addEventListener('keydown', function (e) {
      if (/input|select|textarea/i.test(e.target.tagName)) return;
      var mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      var map = { d: 'drop', r: 'rake', w: 'wave', s: 'stylus', v: 'vortex' };
      if (map[e.key.toLowerCase()]) selectTool(map[e.key.toLowerCase()]);
      if (e.key === '[' || e.key === ']') {
        var el = $('dropRadius');
        el.value = Math.max(+el.min, Math.min(+el.max, +el.value + (e.key === ']' ? 5 : -5)));
        el.dispatchEvent(new Event('input'));
      }
    });

    window.addEventListener('resize', resize);

    $('flow').value = state.flow;
    $('visc').value = state.visc;
    $('finish').value = state.finish;
    renderPalette();
    renderGallery();
    selectTool('drop');
    syncHistoryButtons();
    resize();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
