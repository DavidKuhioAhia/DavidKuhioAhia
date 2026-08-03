/*
 * app.js — UI, tools and history for the marbling tank.
 *
 * History is an op list, not a stack of bitmaps: undo replays, save serialises,
 * and export re-runs the same ops at print resolution.
 */
(function () {
  'use strict';

  var UNIT_W = Marbling.UNIT_W;

  var DEFAULT_PALETTE = [
    '#12263a', '#c0392b', '#e8b04b', '#1e7a6f',
    '#7d3c98', '#f2f0e6', '#e07a5f', '#2d4a7c'
  ];

  var state = {
    aspect: 1,
    bg: '#f3ecdd',
    grain: true,
    tool: 'drop',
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
  var canvas, ctx, wrap;
  var pxW = 0, pxH = 0;
  var grainPattern = null;
  var guide = null;      // transient drag overlay
  var drag = null;
  var groupSeq = 1;      // ties a preset's ops together for undo

  /* ------------------------------------------------------------ elements */

  function $(id) { return document.getElementById(id); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function num(id) { return parseFloat($(id).value); }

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

  function makeGrain() {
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
    return g;
  }

  // Paper grain + a soft vignette, so it reads as a marbled sheet rather than
  // flat vector fills. Applied identically on screen and on export.
  function overlayPaper(c, w, h) {
    if (!grainPattern) grainPattern = c.createPattern(makeGrain(), 'repeat');
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'multiply';
    c.globalAlpha = 0.16;
    c.fillStyle = grainPattern;
    c.fillRect(0, 0, w, h);

    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    var r = Math.max(w, h);
    var vg = c.createRadialGradient(w / 2, h / 2, r * 0.32, w / 2, h / 2, r * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(40,28,14,0.20)');
    c.fillStyle = vg;
    c.fillRect(0, 0, w, h);
    c.restore();
  }

  function draw() {
    if (!ctx) return;
    m.render(ctx, pxW, pxH, state.bg);
    if (state.grain) overlayPaper(ctx, pxW, pxH);
    if (guide) drawGuide();
    $('pointCount').textContent = m.pointCount.toLocaleString();
    $('opCount').textContent = state.cursor;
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

  /* ------------------------------------------------------------- history */

  function commit(op) {
    if (state.cursor < state.ops.length) state.ops.length = state.cursor;
    state.ops.push(op);
    state.cursor++;
    syncHistoryButtons();
  }

  function rebuild() {
    m = new Marbling({ aspect: state.aspect });
    for (var i = 0; i < state.cursor; i++) m.applyOp(state.ops[i]);
  }

  // A preset is a hundred-odd ops but one gesture as far as the user is
  // concerned, so ops tagged with the same group id undo and redo together.
  function undo() {
    if (state.cursor === 0) return;
    var g = state.ops[state.cursor - 1].grp;
    if (g == null) state.cursor--;
    else while (state.cursor > 0 && state.ops[state.cursor - 1].grp === g) state.cursor--;
    syncHistoryButtons();
    scheduleRebuild();
  }

  // Undo replays from the start, which is slow on a busy tank — coalesce
  // repeated presses into a single rebuild at the final cursor.
  var rebuildPending = false;
  function scheduleRebuild() {
    if (rebuildPending) return;
    rebuildPending = true;
    busy(true, 'Rewinding…');
    setTimeout(function () {
      rebuildPending = false;
      rebuild();
      busy(false);
      draw();
    }, 16);
  }

  function redo() {
    if (state.cursor >= state.ops.length) return;
    var g = state.ops[state.cursor].grp;
    do {
      m.applyOp(state.ops[state.cursor]);
      state.cursor++;
    } while (g != null && state.cursor < state.ops.length && state.ops[state.cursor].grp === g);
    syncHistoryButtons();
    draw();
  }

  function clearTank(keepName) {
    state.ops = [];
    state.cursor = 0;
    if (!keepName) { state.designId = null; state.designName = 'Untitled'; $('designName').value = ''; }
    rebuild();
    syncHistoryButtons();
    draw();
  }

  function syncHistoryButtons() {
    $('undo').disabled = state.cursor === 0;
    $('redo').disabled = state.cursor >= state.ops.length;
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

  function onDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    canvas.setPointerCapture(e.pointerId);
    var p = toUnits(e);

    drag = { start: p, last: p, snap: m.snapshot(), tool: state.tool, moved: false };

    if (state.tool === 'drop') {
      drag.color = nextColor();
      drag.r = num('dropRadius');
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
      m.opStylus({ pts: [drag.last.x, drag.last.y, p.x, p.y], z: num('stylusRadius'), s: num('stylusStrength') });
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
      m.opVortex({ x: drag.start.x, y: drag.start.y, a: drag.theta, s: num('vortexRadius') });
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

  function onUp(e) {
    if (!drag) return;
    var p = drag.last;

    if (drag.tool === 'drop') {
      m.restore(drag.snap);
      applyAndCommit({ t: 'drop', x: drag.start.x, y: drag.start.y, r: drag.r, c: drag.color });

    } else if (drag.tool === 'stylus') {
      if (drag.pts.length >= 4) {
        m.restore(drag.snap);
        applyAndCommit({ t: 'stylus', pts: drag.pts, z: num('stylusRadius'), s: num('stylusStrength') });
      } else {
        m.restore(drag.snap);
      }

    } else if (drag.tool === 'vortex') {
      m.restore(drag.snap);
      if (Math.abs(drag.theta) > 0.01) {
        applyAndCommit({ t: 'vortex', x: drag.start.x, y: drag.start.y, a: drag.theta, s: num('vortexRadius') });
      }

    } else {
      m.restore(drag.snap);
      if (drag.moved) applyAndCommit(tineOp(drag.start, p));
    }

    drag = null;
    guide = null;
    draw();
  }

  function previewDrop() {
    m.restore(drag.snap);
    m.opDrop({ x: drag.start.x, y: drag.start.y, r: drag.r, c: drag.color });
    guide = { kind: 'circle', x: drag.start.x, y: drag.start.y, r: drag.r };
    draw();
  }

  function tineOp(a, b) {
    var op = {
      t: 'tine', x0: a.x, y0: a.y, x1: b.x, y1: b.y,
      sp: num('rakeSpacing'), lam: num('rakeDecay'), al: num('rakeReach'),
      single: $('rakeSingle').checked
    };
    if (state.tool === 'wave') {
      op.wa = num('waveAmp');
      op.wl = num('waveLen');
      op.wp = 0;
    }
    return op;
  }

  function applyAndCommit(op) {
    m.applyOp(op);
    commit(op);
  }

  /* ------------------------------------------------------------- presets */

  // Traditional patterns are just recipes of the same ops, so they land in
  // history and stay editable afterwards.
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
        ops.push({ t: 'drop', x: Math.random() * UNIT_W, y: Math.random() * H, r: r, c: nextColor() });
        area += Math.PI * r * r;
      }
    }

    if (name === 'stone' || name === 'scatter') {
      if (name === 'stone') {
        stoneBase(ops, 2.8);
      } else {
        for (i = 0; i < 24; i++) {
          ops.push({ t: 'drop', x: Math.random() * UNIT_W, y: Math.random() * H, r: 70 + Math.random() * 60, c: nextColor() });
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

    var grp = 'p' + (groupSeq++);
    busy(true, 'Working the bath…');
    setTimeout(function () {
      for (var k = 0; k < ops.length; k++) {
        ops[k].grp = grp;
        applyAndCommit(ops[k]);
      }
      busy(false);
      draw();
    }, 16);
  }

  /* -------------------------------------------------------------- export */

  function renderToCanvas(pxWidth) {
    var w = Math.round(pxWidth);
    var h = Math.round(pxWidth * state.aspect);
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var cc = c.getContext('2d');

    // Replay at a finer vertex spacing so a big export isn't a coarse polygon
    // blow-up of the on-screen geometry.
    var target = Math.max(0.35, UNIT_W / w * 1.4);
    var hi = Marbling.replay(state.ops.slice(0, state.cursor), {
      aspect: state.aspect, maxSeg: target, pointBudget: 2600000
    });
    hi.render(cc, w, h, state.bg);
    if (state.grain) overlayPaper(cc, w, h);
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
    var size = parseInt($('exportSize').value, 10);
    busy(true, 'Rendering ' + size + 'px…');
    setTimeout(function () {
      try {
        var c = renderToCanvas(size);
        c.toBlob(function (blob) {
          download(URL.createObjectURL(blob), safeName() + '-' + size + '.png');
          busy(false);
        }, 'image/png');
      } catch (err) {
        busy(false);
        alert('Export failed: ' + err.message);
      }
    }, 16);
  }

  function serialize() {
    return {
      format: 'marbling/v1',
      name: state.designName,
      aspect: state.aspect,
      bg: state.bg,
      grain: state.grain,
      palette: state.palette,
      ops: state.ops.slice(0, state.cursor)
    };
  }

  function loadDesign(data, id) {
    if (!data || data.format !== 'marbling/v1' || !Array.isArray(data.ops)) {
      alert('That file is not a marbling design.');
      return;
    }
    state.aspect = data.aspect || 1;
    state.bg = data.bg || state.bg;
    state.grain = data.grain !== false;
    if (Array.isArray(data.palette) && data.palette.length) state.palette = data.palette.slice();
    state.ops = data.ops;
    state.cursor = data.ops.length;
    state.designId = id || null;
    state.designName = data.name || 'Untitled';
    state.colorIndex = 0;

    $('aspect').value = String(state.aspect);
    $('bgColor').value = state.bg;
    $('grain').checked = state.grain;
    $('designName').value = state.designName;
    renderPalette();
    syncHistoryButtons();

    busy(true, 'Replaying design…');
    setTimeout(function () {
      rebuild();
      busy(false);
      resize();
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

    var thumbCanvas = renderToCanvas(320);
    var entry = {
      id: state.designId,
      name: name,
      savedAt: Date.now(),
      thumb: thumbCanvas.toDataURL('image/jpeg', 0.72),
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
      var forTools = p.dataset.panel.split(' ');
      p.hidden = forTools.indexOf(t) === -1;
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
      b.addEventListener('click', function () { runPreset(b.dataset.preset); });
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
    $('grain').addEventListener('change', function (e) { state.grain = e.target.checked; draw(); });
    $('aspect').addEventListener('change', function (e) {
      state.aspect = parseFloat(e.target.value);
      rebuild();      // ops are in units, so a taller tank just re-runs them
      resize();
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
        e.shiftKey ? redo() : undo();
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

    renderPalette();
    renderGallery();
    selectTool('drop');
    syncHistoryButtons();
    resize();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
