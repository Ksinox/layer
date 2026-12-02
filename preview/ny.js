/* LAYER TEAM — новогодняя анимация события «подарочный срок» (15 декабря – 8 января).
   Самостоятельный модуль без зависимостей: гирлянда лаймовых огоньков, по которой бежит волна,
   редкий тонкий снег с лаймовыми искрами, мягкое свечение сверху.

   var ny = NY.mount(container, { mode: 'sheet' | 'page' });
   ny.burst(x, y);   // праздничный всплеск из точки (координаты относительно container)
   ny.destroy();     // остановить и убрать всё за собой

   Необязательные параметры: height (высота полосы в шторке, по умолчанию 170), top (отступ гирлянды сверху),
   glow (false — без верхнего свечения, если на странице уже есть своё). */
(function (root) {
  'use strict';
  if (root.NY && root.NY.mount) return;

  var doc = root.document;
  var L = '184,243,60';
  var NOOP = { burst: function () {}, destroy: function () {} };
  var CSS = '.ny-host{isolation:isolate}.ny-host-rel{position:relative}' +
    '.ny-layer{position:absolute;left:0;top:0;right:0;bottom:0;z-index:-1;pointer-events:none;overflow:hidden;' +
    'border-radius:inherit;opacity:0;transition:opacity .35s ease;contain:strict}' +
    '.ny-layer.ny-page{position:fixed}.ny-layer.ny-on{opacity:1}' +
    '.ny-layer canvas{position:absolute;left:0;top:0;display:block;pointer-events:none}';
  var SNOW_SCALE = [1, 0.7, 0.5, 0.33];   // ступени упрощения, если кадры долгие
  var FXS = 340;                          // сторона холста всплеска в шторке: он маленький и ездит за точкой

  var styleEl = null, styleRefs = 0, sprites = null;

  function addStyle() {
    if (!styleRefs++) {
      styleEl = doc.createElement('style');
      styleEl.setAttribute('data-ny', '');
      styleEl.textContent = CSS;
      (doc.head || doc.documentElement).appendChild(styleEl);
    }
  }
  function dropStyle() {
    if (styleRefs > 0 && !--styleRefs && styleEl) {
      if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
      styleEl = null;
    }
  }

  // Свечение рисуется один раз в спрайт — в кадре только drawImage.
  function sprite(size, stops) {
    var c = doc.createElement('canvas');
    c.width = c.height = size;
    var x = c.getContext('2d'), h = size / 2, g = x.createRadialGradient(h, h, 0, h, h, h);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    x.fillStyle = g;
    x.fillRect(0, 0, size, size);
    return c;
  }
  function getSprites() {
    if (!sprites) sprites = {
      glowL: sprite(96, [[0, 'rgba(' + L + ',.55)'], [.22, 'rgba(' + L + ',.24)'], [.55, 'rgba(' + L + ',.06)'], [1, 'rgba(' + L + ',0)']]),
      coreL: sprite(32, [[0, 'rgba(246,255,220,1)'], [.3, 'rgba(' + L + ',1)'], [.65, 'rgba(' + L + ',.32)'], [1, 'rgba(' + L + ',0)']]),
      glowW: sprite(96, [[0, 'rgba(255,255,255,.32)'], [.25, 'rgba(255,255,255,.11)'], [.6, 'rgba(255,255,255,.025)'], [1, 'rgba(255,255,255,0)']]),
      coreW: sprite(32, [[0, 'rgba(255,255,255,.9)'], [.35, 'rgba(255,255,255,.5)'], [.7, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]),
      dot: sprite(24, [[0, 'rgba(255,255,255,1)'], [.4, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]),
      spark: sprite(24, [[0, 'rgba(244,255,214,1)'], [.3, 'rgba(' + L + ',.9)'], [1, 'rgba(' + L + ',0)']])
    };
    return sprites;
  }

  function prng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function smooth(v) { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }

  function mount(container, opts) {
    if (!doc || !container || !container.appendChild) return NOOP;
    opts = opts || {};
    if (container.__ny) container.__ny.destroy();

    var page = opts.mode === 'page';
    var bandOpt = opts.height > 0 ? +opts.height : 170;
    var topOpt = opts.top > 0 ? +opts.top : 0;
    var withGlow = opts.glow !== false;
    var SP = getSprites();
    var rnd = prng(page ? 20261231 : 20270101);

    var dead = false, raf = 0, last = 0, t = 0;
    var W = 0, H = 0, bandH = 0, mainH = 0, bgH = 0, dpr = 1, level = 0;
    var inView = true, hidden = !!doc.hidden;
    var mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var reduced = !!(mq && mq.matches);
    var garlands = [], flakes = [], parts = [], bursts = [];
    var sweepX = 0, sweepOn = false, sweepAt = 0.25, sweepSpeed = 240;
    var fAcc = 0, fN = 0, fBad = 0, fxDirty = false, fxShown = false, fxOx = 0, fxOy = 0, waiting = null, pendW = -1, pendH = -1;

    addStyle();
    var addedRel = false;
    try { addedRel = root.getComputedStyle(container).position === 'static'; } catch (e) {}
    container.classList.add('ny-host');
    if (addedRel) container.classList.add('ny-host-rel');

    var layer = doc.createElement('div');
    layer.className = 'ny-layer' + (page ? ' ny-page' : '');
    layer.setAttribute('aria-hidden', 'true');
    var bg = doc.createElement('canvas'), main = doc.createElement('canvas'), fx = null;
    var bgc = bg.getContext('2d'), mc = main.getContext('2d'), fc = null;
    layer.appendChild(bg);
    layer.appendChild(main);
    container.insertBefore(layer, container.firstChild);

    function fit(cv, w, h) {
      cv.width = Math.max(1, Math.round(w * dpr));
      cv.height = Math.max(1, Math.round(h * dpr));
      cv.style.width = w + 'px';
      cv.style.height = h + 'px';
    }

    // Нить из провисающих пролётов; огоньки разложены равным шагом по длине.
    function garland(spans, sag, y0, step, size, power, lineA) {
      var pts = [], n, i, u, x0 = -14, x1, widths = [], sum = 0, px, py, d;
      for (i = 0; i < spans; i++) { widths.push(0.8 + rnd() * 0.4); sum += widths[i]; }
      for (n = 0; n < spans; n++) {
        x1 = x0 + (W + 28) * widths[n] / sum;
        var s = sag * (0.82 + rnd() * 0.36) * Math.min(1.25, Math.max(0.7, (x1 - x0) / 140));
        var seg = Math.max(8, Math.round((x1 - x0) / 3));
        for (i = n ? 1 : 0; i <= seg; i++) {
          u = i / seg;
          pts.push(x0 + (x1 - x0) * u, y0 + s * 4 * u * (1 - u));
        }
        x0 = x1;
      }
      var lamps = [], acc = step * (0.3 + rnd() * 0.5);
      for (i = 2; i < pts.length; i += 2) {
        px = pts[i] - pts[i - 2]; py = pts[i + 1] - pts[i - 1];
        d = Math.sqrt(px * px + py * py);
        while (acc <= d) {
          u = acc / d;
          lamps.push({
            x: pts[i - 2] + px * u, y: pts[i - 1] + py * u + 2.5 * size,
            f: 0.5 + rnd() * 0.9, p: rnd() * 6.283, s: size * (0.88 + rnd() * 0.24),
            w: rnd() < 0.2, k: power
          });
          acc += step;
        }
        acc -= d;
      }
      return { pts: pts, lamps: lamps, a: lineA };
    }

    function newFlake(f, initial) {
      var z = rnd();
      f.x = rnd() * W;
      f.y = initial ? rnd() * mainH : -6;
      f.r = 0.5 + z * z * 1.5;
      f.a = 0.10 + z * 0.28;
      f.vy = (7 + z * 19) * (page ? 1.25 : 1);
      f.sw = 3 + rnd() * 9;
      f.sf = 0.25 + rnd() * 0.6;
      f.ph = rnd() * 6.283;
      f.lime = rnd() < 0.18;
      f.tw = 0.8 + rnd() * 1.6;
      return f;
    }
    function snowTarget() {
      var n = page ? Math.max(26, Math.min(64, W * H / 9000)) : Math.max(12, Math.min(34, W * bandH / 3000));
      return Math.round(n * SNOW_SCALE[level]);
    }

    function layout(w, h) {
      if (dead || w < 2 || h < 2) { W = H = 0; sync(); return; }
      var widthChanged = Math.abs(w - W) > 0.5;
      W = w; H = h;
      dpr = Math.min(root.devicePixelRatio || 1, level >= 3 ? 1 : 2);
      bandH = page ? H : Math.min(H, bandOpt);
      mainH = bandH;
      bgH = page ? Math.min(H, topOpt + 320) : bandH;
      fit(bg, W, bgH);
      fit(main, W, mainH);
      if (fx) fit(fx, FXS, FXS);
      sweepSpeed = Math.max(240, W / 2.2);

      if (widthChanged || !garlands.length) {
        rnd = prng(page ? 20261231 : 20270101);
        var k = page ? 1.25 : 1;
        garlands = [
          garland(Math.max(2, Math.round(W / 200)), 52 * k, topOpt - 6, 30, 0.72, 0.5, 0.055),
          garland(Math.max(3, Math.round(W / 135)), 32 * k, topOpt - 4, 23, 1, 1, 0.11)
        ];
        flakes = [];
      }
      var n = snowTarget();
      while (flakes.length < n) flakes.push(newFlake({}, true));
      flakes.length = n;
      drawBg();
      if (reduced && !fxActive()) drawMain(true);
      sync();
      if (waiting) { var q = waiting; waiting = null; burst(q[0], q[1]); }
    }

    function drawBg() {
      var c = bgc, g, i, j, p;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, bgH);
      if (withGlow) {
        var rx = Math.max(W * 0.78, 260), ry = page ? 300 : bandH * 0.92;
        c.save();
        c.translate(W / 2, topOpt - 14);
        c.scale(1, ry / rx);
        g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, 'rgba(' + L + ',' + (page ? 0.085 : 0.12) + ')');
        g.addColorStop(0.5, 'rgba(' + L + ',' + (page ? 0.028 : 0.04) + ')');
        g.addColorStop(1, 'rgba(' + L + ',0)');
        c.fillStyle = g;
        c.fillRect(-rx, 0, rx * 2, rx);
        c.restore();
      }
      c.lineWidth = 1;
      c.lineJoin = 'round';
      for (i = 0; i < garlands.length; i++) {
        p = garlands[i].pts;
        c.strokeStyle = 'rgba(255,255,255,' + garlands[i].a + ')';
        c.beginPath();
        c.moveTo(p[0], p[1]);
        for (j = 2; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
        c.stroke();
      }
    }

    function drawMain(still) {
      var c = mc, i, j, f, a, s, b, lamps, l, dx, dy, w, k, rv;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, mainH);

      // снег: в шторке гаснет к низу полосы, чтобы не доходить до цен
      var fadeFrom = page ? mainH : mainH * 0.45, fadeLen = mainH - fadeFrom;
      var n = still ? Math.ceil(flakes.length / 2) : flakes.length;
      for (i = 0; i < n; i++) {
        f = flakes[i];
        a = f.a * smooth((f.y + 6) / 18);
        if (!page) a *= 1 - smooth((f.y - fadeFrom) / fadeLen);
        if (f.lime) a *= still ? 1.1 : 0.75 + 0.6 * Math.sin(t * f.tw + f.ph);
        if (a < 0.012) continue;
        s = f.r * (f.lime ? 4.2 : 3.2);
        c.globalAlpha = a > 1 ? 1 : a;
        c.drawImage(f.lime ? SP.spark : SP.dot, f.x - s / 2, f.y - s / 2, s, s);
      }

      // гирлянда
      for (i = 0; i < garlands.length; i++) {
        lamps = garlands[i].lamps;
        for (j = 0; j < lamps.length; j++) {
          l = lamps[j];
          if (still) { b = 0.5 + 0.16 * Math.sin(l.p); rv = 1; }
          else {
            b = 0.38 + 0.12 * Math.sin(t * l.f + l.p);
            if (sweepOn) { dx = (l.x - sweepX) / 58; b += 0.6 * Math.exp(-dx * dx); }
            rv = smooth((t - 0.05 - (l.x / W) * 0.55) / 0.35);   // зажигается слева направо при появлении
          }
          for (k = 0; k < bursts.length; k++) {
            w = bursts[k];
            if (still) b += 0.45 * w.amp;
            else {
              dx = l.x - w.x; dy = l.y - w.y;
              dx = (Math.sqrt(dx * dx + dy * dy) - w.age * 420) / 54;
              b += 0.75 * w.amp * Math.exp(-dx * dx);
            }
          }
          if (rv <= 0) continue;
          if (b > 1.15) b = 1.15;
          s = (20 + 22 * b) * l.s;
          a = (0.26 + 0.62 * b) * l.k * rv;
          c.globalAlpha = a > 1 ? 1 : a;
          c.drawImage(l.w ? SP.glowW : SP.glowL, l.x - s / 2, l.y - s / 2, s, s);
          s = (5 + 1.7 * b) * l.s;
          a = (0.46 + 0.54 * b) * (0.55 + 0.45 * l.k) * rv;
          c.globalAlpha = a > 1 ? 1 : a;
          c.drawImage(l.w ? SP.coreW : SP.coreL, l.x - s / 2, l.y - s / 2, s, s);
        }
      }
      c.globalAlpha = 1;
      if (page) drawFx(c);
    }

    function clearFx() {
      if (!fc) return;
      if (fxDirty) {
        fc.setTransform(1, 0, 0, 1, 0, 0);
        fc.clearRect(0, 0, fx.width, fx.height);
        fxDirty = false;
      }
      if (fxShown && !fxActive()) { fx.style.display = 'none'; fxShown = false; }
    }
    function drawFx(c) {
      var i, w, p, a, s, e;
      if (!c) return;
      if (c === fc) { clearFx(); c.setTransform(dpr, 0, 0, dpr, -fxOx * dpr, -fxOy * dpr); }
      if (!bursts.length && !parts.length) return;
      fxDirty = c === fc;
      for (i = 0; i < bursts.length; i++) {
        w = bursts[i];
        e = Math.min(1, w.age / 0.6);
        a = (1 - e) * (1 - e);
        s = reduced ? 150 : 46 + 130 * (1 - (1 - e) * (1 - e));
        c.globalAlpha = (reduced ? 0.5 * w.amp * w.amp : 0.55 * a);
        c.drawImage(SP.glowL, w.x - s / 2, w.y - s / 2, s, s);
        if (!reduced && a > 0.01) {
          c.globalAlpha = 0.38 * a;
          c.strokeStyle = 'rgb(' + L + ')';
          c.lineWidth = 1;
          c.beginPath();
          c.arc(w.x, w.y, 8 + 64 * (1 - (1 - e) * (1 - e) * (1 - e)), 0, 6.2832);
          c.stroke();
        }
      }
      for (i = 0; i < parts.length; i++) {
        p = parts[i];
        a = 1 - p.life / p.max;
        s = p.r * (1.6 + 2.4 * a);
        c.globalAlpha = Math.min(1, a * a * 1.25) * p.a;
        c.drawImage(p.lime ? SP.spark : SP.dot, p.x - s / 2, p.y - s / 2, s, s);
      }
      c.globalAlpha = 1;
    }

    function fxActive() { return bursts.length > 0 || parts.length > 0; }

    function update(dt, real) {
      var i, f, p, w, drag;
      t += dt;
      if (!reduced) {
        for (i = 0; i < flakes.length; i++) {
          f = flakes[i];
          f.y += f.vy * dt;
          f.x += Math.cos(t * f.sf + f.ph) * f.sw * dt;
          if (f.y > mainH + 6) newFlake(f, false);
        }
        if (sweepOn) {
          sweepX += sweepSpeed * dt;
          if (sweepX > W + 160) { sweepOn = false; sweepAt = t + 4.2 + Math.random() * 3; }
        } else if (t >= sweepAt) { sweepOn = true; sweepX = -160; }
      }
      for (i = bursts.length - 1; i >= 0; i--) {
        w = bursts[i];
        w.age += real;
        w.amp = Math.max(0, 1 - w.age / w.max);
        if (w.age >= w.max) bursts.splice(i, 1);
      }
      drag = Math.exp(-2.4 * dt);
      for (i = parts.length - 1; i >= 0; i--) {
        p = parts[i];
        p.life += real;
        if (p.life >= p.max) { parts.splice(i, 1); continue; }
        p.vx *= drag;
        p.vy = p.vy * drag + 110 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    function degrade() {
      if (level >= SNOW_SCALE.length - 1) return;
      level++;
      if (level >= 3) layout(W, H);
      else flakes.length = Math.min(flakes.length, snowTarget());
    }

    function frame(now) {
      raf = 0;
      if (!shouldRun()) { settle(); return; }
      if (pendW >= 0) { var pw = pendW, ph = pendH; pendW = pendH = -1; layout(pw, ph); if (!shouldRun()) { settle(); return; } }
      var dt = last ? (now - last) / 1000 : 0.016;
      last = now;
      var real = dt > 0.3 ? 0.3 : dt;      // всплеск гаснет по настоящему времени
      if (dt > 0.1) dt = 0.05;             // разовый затык — без рывка и не в счёт
      else if (!reduced && t > 0.6) {
        // упрощаем только при устойчиво долгих кадрах: два окна подряд в среднем дольше 20 мс
        fAcc += dt; fN++;
        if (fN >= 40) {
          if (fAcc / fN > 0.02) { if (++fBad >= 2) { fBad = 0; degrade(); } } else fBad = 0;
          fAcc = 0; fN = 0;
        }
        if (dt > 0.05) dt = 0.05;
      }
      update(dt, real);
      drawMain(reduced);
      if (!page) drawFx(fc);
      if (reduced && !fxActive()) { settle(); return; }
      raf = root.requestAnimationFrame(frame);
    }

    function shouldRun() {
      return !dead && !hidden && inView && W > 1 && (!reduced || fxActive());
    }
    function settle() {
      // остановка: в спокойном режиме оставляем неподвижную картинку
      last = 0; fAcc = 0; fN = 0; fBad = 0;
      if (dead || W < 2) return;
      if (reduced) { parts.length = 0; if (!fxActive()) { clearFx(); drawMain(true); } }
    }
    function sync() {
      if (shouldRun()) { if (!raf) { last = 0; raf = root.requestAnimationFrame(frame); } }
      else if (raf) { root.cancelAnimationFrame(raf); raf = 0; settle(); }
    }

    function onVis() { hidden = !!doc.hidden; sync(); }
    function onMq() {
      reduced = !!mq.matches;
      parts.length = 0; bursts.length = 0; clearFx();
      if (reduced && W > 1) drawMain(true);
      sync();
    }
    function onSize(w, h) {
      if (dead) return;
      if (raf && W > 1) { pendW = w; pendH = h; }   // применим в ближайшем кадре
      else layout(w, h);
    }
    function onWinResize() { onSize(layer.clientWidth, layer.clientHeight); }

    doc.addEventListener('visibilitychange', onVis);
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }

    var ro = null, io = null;
    if (root.ResizeObserver) {
      ro = new root.ResizeObserver(function (es) {
        var r = es[es.length - 1].contentRect;
        onSize(r.width, r.height);
      });
      ro.observe(layer);
    } else {
      root.addEventListener('resize', onWinResize);
      onWinResize();
    }
    if (root.IntersectionObserver) {
      io = new root.IntersectionObserver(function (es) {
        inView = es[es.length - 1].isIntersecting;
        sync();
      });
      io.observe(layer);
    }
    var onTimer = root.setTimeout(function () { onTimer = 0; if (!dead) layer.classList.add('ny-on'); }, 30);

    function burst(x, y) {
      if (dead || hidden || !inView) return;
      if (W < 2) { waiting = [x, y]; return; }   // размер ещё не известен — сработает сразу после него
      x = +x; y = +y;
      if (!isFinite(x) || !isFinite(y)) { x = W / 2; y = Math.min(bandH, H) / 2; }
      else if (page) {
        // слой страницы закреплён на экране, а координаты даны относительно контейнера
        var r = container.getBoundingClientRect();
        x += r.left; y += r.top;
      }
      if (!page && !fx) {
        fx = doc.createElement('canvas');
        fc = fx.getContext('2d');
        fit(fx, FXS, FXS);
        layer.appendChild(fx);
        fxShown = true;
      }
      if (fx) {
        fxOx = Math.round(x - FXS / 2); fxOy = Math.round(y - FXS / 2);
        fx.style.left = fxOx + 'px'; fx.style.top = fxOy + 'px';
        if (!fxShown) { fx.style.display = ''; fxShown = true; }
      }
      if (bursts.length >= 3) bursts.shift();
      bursts.push({ x: x, y: y, age: 0, amp: 1, max: reduced ? 0.7 : 1.5 });
      if (!reduced) {
        var n = level >= 2 ? 10 : 18, i, a, v;
        if (parts.length > 60) parts.splice(0, parts.length - 60);
        for (i = 0; i < n; i++) {
          a = (i + Math.random()) / n * 6.2832;
          v = 90 + Math.random() * 150;
          parts.push({
            x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
            life: 0, max: 0.75 + Math.random() * 0.6, r: 1.2 + Math.random() * 1.8,
            lime: Math.random() < 0.72, a: 0.55 + Math.random() * 0.45
          });
        }
      }
      sync();
    }

    function destroy() {
      if (dead) return;
      dead = true;
      if (raf) { root.cancelAnimationFrame(raf); raf = 0; }
      if (onTimer) root.clearTimeout(onTimer);
      doc.removeEventListener('visibilitychange', onVis);
      if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', onMq); else if (mq.removeListener) mq.removeListener(onMq); }
      if (ro) ro.disconnect(); else root.removeEventListener('resize', onWinResize);
      if (io) io.disconnect();
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      bg.width = bg.height = main.width = main.height = 0;   // сразу отдать память холстов
      if (fx) fx.width = fx.height = 0;
      container.classList.remove('ny-host');
      if (addedRel) container.classList.remove('ny-host-rel');
      if (container.__ny === api) { try { delete container.__ny; } catch (e) { container.__ny = null; } }
      garlands = flakes = parts = bursts = [];
      dropStyle();
    }

    var api = {
      burst: burst,
      destroy: destroy,
      _debug: function () {
        return { level: level, flakes: flakes.length, dpr: dpr, running: !!raf, reduced: reduced, w: W, h: H, band: bandH };
      }
    };
    container.__ny = api;
    return api;
  }

  root.NY = { mount: mount };
})(window);
