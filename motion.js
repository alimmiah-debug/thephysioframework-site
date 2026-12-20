/* =========================================================
   The Physio Framework — motion.js
   Vanilla JS. Uses GSAP ScrollTrigger and Lenis when they load,
   and falls back to plain scroll maths when they don't.
   Content is visible without this file.
   ========================================================= */
(function () {
  'use strict';

  var doc = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var hasST = !!(window.gsap && window.ScrollTrigger);
  var lenis = null;

  // ---- Motion gate ---------------------------------------------------------
  doc.classList.remove('motion-pending');
  if (!reduce) doc.classList.add('motion-ready');

  if (hasST) window.gsap.registerPlugin(window.ScrollTrigger);

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  // ---- Smooth scroll (Lenis) ----------------------------------------------
  if (!reduce && typeof window.Lenis === 'function') {
    try {
      lenis = new window.Lenis({
        duration: 1.15,
        easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
        smoothWheel: true
      });
      if (hasST) {
        lenis.on('scroll', window.ScrollTrigger.update);
        window.gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
        window.gsap.ticker.lagSmoothing(0);
      } else {
        var lenisRaf = function (time) { lenis.raf(time); requestAnimationFrame(lenisRaf); };
        requestAnimationFrame(lenisRaf);
      }
    } catch (e) { lenis = null; }
  }

  // ---- Scroll-linked progress helper --------------------------------------
  // progress 0 when el top hits `a` of viewport, 1 when el bottom hits `b`.
  var scrubbers = [];
  function scrub(el, a, b, cb) {
    if (!el) return;
    if (reduce) { cb(1); return; }
    if (hasST) {
      window.ScrollTrigger.create({
        trigger: el,
        start: 'top ' + (a * 100) + '%',
        end: 'bottom ' + (b * 100) + '%',
        onUpdate: function (s) { cb(s.progress); },
        onRefresh: function (s) { cb(s.progress); }
      });
    } else {
      scrubbers.push({ el: el, a: a, b: b, cb: cb });
    }
  }
  function runScrubbers() {
    if (!scrubbers.length) return;
    var vh = window.innerHeight;
    scrubbers.forEach(function (s) {
      var r = s.el.getBoundingClientRect();
      var range = r.height + (s.a - s.b) * vh;
      var p = range > 0 ? (s.a * vh - r.top) / range : 1;
      s.cb(clamp(p, 0, 1));
    });
  }

  // ---- Header: theme swap + progress bar ----------------------------------
  var header = $('[data-header]');
  var bar = $('[data-progress]');
  var themed = $all('[data-theme]');

  function updateHeader() {
    if (!header) return;
    var probe = header.offsetHeight * 0.5;
    var light = false;
    for (var i = 0; i < themed.length; i++) {
      var r = themed[i].getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) { light = themed[i].getAttribute('data-theme') === 'light'; break; }
    }
    header.classList.toggle('is-light', light);
    if (bar) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
      bar.style.transform = 'scaleX(' + p + ')';
    }
  }

  // Any reveal element that is on screen or already scrolled past is shown,
  // even if an observer never fired (e.g. after a long anchor jump).
  var pendingReveals = [];
  function sweepReveals() {
    if (!pendingReveals.length) return;
    var vh = window.innerHeight;
    pendingReveals = pendingReveals.filter(function (el) {
      if (el.classList.contains('is-in')) return false;
      if (el.getBoundingClientRect().top < vh * 0.96) { el.classList.add('is-in'); return false; }
      return true;
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      updateHeader();
      runScrubbers();
      sweepReveals();
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  // ---- Reveals -------------------------------------------------------------
  var reveals = $all('[data-reveal]');
  pendingReveals = reveals.slice();
  function showAll() { reveals.forEach(function (el) { el.classList.add('is-in'); }); }

  if (reduce || !('IntersectionObserver' in window)) {
    showAll();
  } else {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    reveals.forEach(function (el) { rio.observe(el); });

    // Safety net: anything already on screen after load is shown regardless.
    window.addEventListener('load', function () {
      setTimeout(function () {
        var vh = window.innerHeight;
        reveals.forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.top < vh && r.bottom > 0) el.classList.add('is-in');
        });
      }, 1200);
    });
  }

  // ---- Anchor links (works with or without Lenis) -------------------------
  function scrollToTarget(target) {
    var offset = (header ? header.offsetHeight : 68) + 8;
    if (lenis) {
      lenis.scrollTo(target === 'top' ? 0 : target, { offset: target === 'top' ? 0 : -offset });
    } else if (target === 'top') {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    } else {
      var y = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (href === '#' || a.hasAttribute('data-placeholder-link')) { e.preventDefault(); return; }
    var id = href.slice(1);
    var target = id === 'top' ? 'top' : document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    closeDrawer(false);
    scrollToTarget(target);
    if (target !== 'top') {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      setTimeout(function () { target.focus({ preventScroll: true }); }, reduce ? 0 : 700);
    }
    if (history.replaceState) history.replaceState(null, '', href);
  });

  // ---- Mobile drawer -------------------------------------------------------
  var menuBtn = $('[data-menu-btn]');
  var drawer = $('[data-drawer]');
  if (drawer) $all('.drawer__list li', drawer).forEach(function (li, i) { li.style.setProperty('--i', i); });

  function openDrawer() {
    if (!drawer || !menuBtn) return;
    drawer.hidden = false;
    drawer.classList.remove('is-anim'); void drawer.offsetWidth; drawer.classList.add('is-anim');
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.querySelector('.sr-only').textContent = 'Close menu';
    header.classList.remove('is-light');
    document.body.style.overflow = 'hidden';
    if (lenis) lenis.stop();
    var first = $('a', drawer);
    if (first) first.focus();
  }
  function closeDrawer(returnFocus) {
    if (!drawer || drawer.hidden) return;
    drawer.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.querySelector('.sr-only').textContent = 'Open menu';
    document.body.style.overflow = '';
    if (lenis) lenis.start();
    if (returnFocus !== false) menuBtn.focus();
    updateHeader();
  }
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', function () {
      if (drawer.hidden) openDrawer(); else closeDrawer();
    });
    drawer.addEventListener('click', function (e) { if (e.target === drawer) closeDrawer(); });
    document.addEventListener('keydown', function (e) {
      if (drawer.hidden) return;
      if (e.key === 'Escape') { closeDrawer(); return; }
      if (e.key === 'Tab') {
        var f = $all('a, button', drawer).concat([menuBtn]);
        var i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    window.addEventListener('resize', function () { if (window.innerWidth >= 980) closeDrawer(false); });
  }

  // ---- Hero: flowing movement figures (canvas) -----------------------------
  (function figures() {
    var canvas = $('[data-figures]');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var hero = canvas.parentElement;
    var W = 0, H = 0, dpr = 1, running = false, visible = true, raf = 0;
    var mx = 0, my = 0, tx = 0, ty = 0;

    // Three figures, traced from the Concept A mark (normalised to a box).
    // P0 = foot, P3 = shoulder, head sits above. x by width, y by height.
    var FIG = [
      { p: [[.23, .98], [.00, .70], [.40, .45], [.33, .27]], head: [.265, .19], body: '247,246,242', headC: '247,246,242', ph: 0 },
      { p: [[.44, .90], [.24, .70], [.66, .45], [.58, .19]], head: [.55, .12], body: '26,127,122', headC: '26,127,122', ph: 1.7 },
      { p: [[.68, .85], [.48, .62], [.92, .40], [.86, .13]], head: [.80, .065], body: '82,183,168', headC: '201,106,75', ph: 3.1 }
    ];

    function bez(a, b, c, d, t) {
      var u = 1 - t;
      return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
    }
    function dBez(a, b, c, d, t) {
      var u = 1 - t;
      return 3 * u * u * (b - a) + 6 * u * t * (c - b) + 3 * t * t * (d - c);
    }

    function box() {
      if (W >= 1040) {
        var bh = H * 1.02, bw = bh * 0.52;
        return { x: W * 0.74 - bw / 2 + tx, y: H * 0.11 + ty, w: bw, h: bh };
      }
      var h2 = Math.min(H * 0.5, 720), w2 = h2 * 0.52;
      return { x: W * 0.62 - w2 / 2, y: H - h2 * 1.02, w: w2, h: h2 };
    }

    function pts(f, t, b) {
      // Gentle, slightly offset sway so the three move like a group, not in lockstep.
      var s1 = Math.sin(t * 0.55 + f.ph) * 0.045;
      var s2 = Math.sin(t * 0.43 + f.ph + 1.1) * 0.05;
      var s3 = Math.sin(t * 0.62 + f.ph + 0.4);
      var p = f.p;
      return {
        x: [p[0][0], p[1][0] + s1, p[2][0] + s2, p[3][0] + s3 * 0.018].map(function (v) { return b.x + v * b.w; }),
        y: [p[0][1], p[1][1], p[2][1] + s1 * 0.4, p[3][1] + s3 * 0.012].map(function (v) { return b.y + v * b.h; }),
        hx: b.x + (f.head[0] + s3 * 0.018) * b.w,
        hy: b.y + (f.head[1] + s3 * 0.012) * b.h
      };
    }

    function drawTrail(P, alpha, shift, lw) {
      ctx.beginPath();
      for (var i = 0; i <= 60; i++) {
        var t = -0.55 + (i / 60) * 1.45; // extrapolate below the foot so trails flow off-canvas
        var x = bez(P.x[0], P.x[1], P.x[2], P.x[3], t);
        var y = bez(P.y[0], P.y[1], P.y[2], P.y[3], t);
        var dx = dBez(P.x[0], P.x[1], P.x[2], P.x[3], t);
        var dy = dBez(P.y[0], P.y[1], P.y[2], P.y[3], t);
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        x += (-dy / len) * shift; y += (dx / len) * shift;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.globalAlpha = alpha;
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    function drawBody(P, maxW) {
      var L = [], R = [], N = 48;
      for (var i = 0; i <= N; i++) {
        var t = i / N;
        var x = bez(P.x[0], P.x[1], P.x[2], P.x[3], t);
        var y = bez(P.y[0], P.y[1], P.y[2], P.y[3], t);
        var dx = dBez(P.x[0], P.x[1], P.x[2], P.x[3], t);
        var dy = dBez(P.y[0], P.y[1], P.y[2], P.y[3], t);
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var w = maxW * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.5)), 0.85) * 0.5;
        L.push([x - dy / len * w, y + dx / len * w]);
        R.push([x + dy / len * w, y - dx / len * w]);
      }
      ctx.beginPath();
      ctx.moveTo(L[0][0], L[0][1]);
      for (var j = 1; j < L.length; j++) ctx.lineTo(L[j][0], L[j][1]);
      for (var k = R.length - 1; k >= 0; k--) ctx.lineTo(R[k][0], R[k][1]);
      ctx.closePath();
      ctx.fill();
    }

    function frame(time) {
      var t = time / 1000;
      tx += (mx - tx) * 0.04; ty += (my - ty) * 0.04;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var b = box();
      var maxW = b.h * 0.085;
      ctx.lineCap = 'round';

      FIG.forEach(function (f, idx) {
        // Echo trails: the same figure a moment earlier, fanned out like motion lines.
        ctx.strokeStyle = 'rgb(' + f.body + ')';
        for (var k = 1; k <= 7; k++) {
          var Pk = pts(f, t - k * 0.22, b);
          drawTrail(Pk, 0.2 * (1 - k / 8), (k - 3.5) * b.h * 0.018, 1.1);
        }
        var P = pts(f, t, b);
        ctx.globalAlpha = idx === 0 ? 0.92 : 1;
        ctx.fillStyle = 'rgb(' + f.body + ')';
        drawBody(P, maxW);
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgb(' + f.headC + ')';
        ctx.beginPath();
        ctx.arc(P.hx, P.hy, b.h * 0.047, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    function loop(time) {
      if (!running) return;
      frame(time);
      raf = requestAnimationFrame(loop);
    }
    function start() { if (running || reduce) return; running = true; raf = requestAnimationFrame(loop); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    function resize() {
      var r = hero.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (reduce || !running) frame(4200); // static pose
    }

    resize();
    window.addEventListener('resize', resize);
    if (reduce) return;

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) {
        visible = e[0].isIntersecting;
        if (visible && !document.hidden) start(); else stop();
      }).observe(hero);
    } else { start(); }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else if (visible) start();
    });
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = hero.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width - 0.5) * -22;
      my = ((e.clientY - r.top) / r.height - 0.5) * -14;
    });
  })();

  // ---- Hero: front desk workflow loop -------------------------------------
  (function frontDesk() {
    var desk = $('[data-desk]');
    if (!desk || reduce) return;
    var evs = $all('[data-ev]', desk);
    var clock = $('[data-desk-clock]', desk);
    var meter = $('[data-desk-meter]', desk);
    var stages = $all('[data-desk-stages] li', desk);
    var times = ['10:14', '10:14', '10:16', '10:16', '10:17', '10:17'];
    // Steps 1 and 2 land within half a second, so the card is full on first paint.
    var at = [40, 320, 1800, 3100, 4400, 5700];
    // Which of the four stages (Missed, Auto-text, Reply, Booked) each event belongs to.
    var stageOf = [0, 1, 2, 2, 2, 3];
    var timers = [], visible = true, running = false;

    desk.classList.add('is-running');

    function setStage(s) {
      stages.forEach(function (li, i) {
        li.classList.toggle('is-done', i < s || (s === stages.length - 1 && i === s));
        li.classList.toggle('is-current', i === s && s < stages.length - 1);
      });
    }

    function clear() { timers.forEach(clearTimeout); timers = []; }
    function cycle() {
      if (!visible) { running = false; return; }
      running = true;
      desk.classList.remove('is-fading');
      evs.forEach(function (ev) { ev.classList.remove('is-on'); });
      setStage(-1);
      if (clock) clock.textContent = '10:13';
      if (meter) meter.style.width = '29%';
      evs.forEach(function (ev, i) {
        timers.push(setTimeout(function () {
          ev.classList.add('is-on');
          setStage(stageOf[i]);
          if (clock) clock.textContent = times[i];
          if (meter) meter.style.width = (31 + i * 1.4) + '%';
        }, at[i]));
      });
      timers.push(setTimeout(function () { desk.classList.add('is-fading'); }, 10600));
      timers.push(setTimeout(cycle, 11300));
    }
    if (meter) meter.style.transition = 'width 1s cubic-bezier(.16,1,.3,1)';

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) {
        visible = e[0].isIntersecting;
        if (visible && !running) { clear(); cycle(); }
      }, { threshold: 0.2 }).observe(desk);
    } else { cycle(); }
  })();

  // ---- The problem: scroll-scrubbed session timeline ----------------------
  (function session() {
    var el = $('[data-session]');
    if (!el) return;
    var clock = $('[data-session-clock]', el);
    var calls = $all('[data-call]', el);
    if (!reduce) el.classList.add('is-scrubbed');
    scrub(el, 0.85, 0.5, function (p) {
      el.style.setProperty('--p', p.toFixed(4));
      if (clock) {
        var m = Math.round(p * 45);
        clock.textContent = '10:' + (m < 10 ? '0' + m : m);
      }
      calls.forEach(function (c) {
        c.classList.toggle('is-ringing', !reduce && p >= parseFloat(c.getAttribute('data-call')));
      });
    });
  })();

  // ---- How it works: path drawn on scroll ---------------------------------
  (function steps() {
    var wrap = $('[data-steps]');
    if (!wrap) return;
    var svg = $('.steps__svg', wrap);
    var base = $('[data-steps-base]', wrap);
    var draw = $('[data-steps-draw]', wrap);
    var items = $all('[data-step]', wrap);
    var nodes = $all('[data-step-node]', wrap);
    var total = 0, fracs = [], last = reduce ? 1 : 0;
    var NS = 'http://www.w3.org/2000/svg';

    function centre(n) {
      var w = wrap.getBoundingClientRect();
      var r = n.getBoundingClientRect();
      return { x: r.left - w.left + r.width / 2, y: r.top - w.top + r.height / 2 };
    }

    function layout() {
      var w = wrap.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + w.width + ' ' + w.height);
      svg.setAttribute('width', w.width);
      svg.setAttribute('height', w.height);
      var pts = nodes.map(centre);
      var desktop = window.innerWidth >= 980;
      var segs = [];
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i];
        if (desktop) {
          var dx = b.x - a.x;
          segs.push('C ' + (a.x + dx * 0.5) + ' ' + a.y + ', ' + (b.x - dx * 0.5) + ' ' + b.y + ', ' + b.x + ' ' + b.y);
        } else {
          var dy = b.y - a.y, s = i % 2 ? 1 : -1;
          segs.push('C ' + (a.x + s * 22) + ' ' + (a.y + dy * 0.4) + ', ' + (b.x + s * 22) + ' ' + (b.y - dy * 0.4) + ', ' + b.x + ' ' + b.y);
        }
      }
      var d = 'M ' + pts[0].x + ' ' + pts[0].y + ' ' + segs.join(' ');
      base.setAttribute('d', d);
      draw.setAttribute('d', d);
      total = draw.getTotalLength();

      // Length to each node, so nodes light as the line reaches them.
      var tmp = document.createElementNS(NS, 'path');
      svg.appendChild(tmp);
      fracs = [0];
      for (var j = 1; j < pts.length; j++) {
        tmp.setAttribute('d', 'M ' + pts[0].x + ' ' + pts[0].y + ' ' + segs.slice(0, j).join(' '));
        fracs.push(total ? tmp.getTotalLength() / total : 1);
      }
      svg.removeChild(tmp);
      draw.style.strokeDasharray = total + ' ' + total;
      paint(last);
    }

    function paint(p) {
      last = p;
      draw.style.strokeDashoffset = (total * (1 - p)).toFixed(2);
      items.forEach(function (it, i) { it.classList.toggle('is-lit', p >= fracs[i] - 0.015); });
    }

    if (!reduce) wrap.classList.add('is-scrubbed');
    layout();
    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { layout(); if (hasST) window.ScrollTrigger.refresh(); }, 150);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    window.addEventListener('load', layout);
    scrub(wrap, 0.78, 0.6, paint);
  })();

  // ---- Features: run micro-animations only while visible ------------------
  (function tiles() {
    var tiles = $all('[data-live]');
    if (reduce) {
      $all('svg', document.querySelector('#features') || document).forEach(function (s) {
        if (s.pauseAnimations) s.pauseAnimations();
      });
      return;
    }
    if (!('IntersectionObserver' in window)) { tiles.forEach(function (t) { t.classList.add('is-live'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-live', e.isIntersecting); });
    }, { threshold: 0.15 });
    tiles.forEach(function (t) { io.observe(t); });
  })();

  // ---- FAQ: smooth accordion ----------------------------------------------
  (function faq() {
    var list = $all('[data-faq] details');
    if (reduce || !Element.prototype.animate) return;
    var ease = 'cubic-bezier(.16,1,.3,1)';
    list.forEach(function (d) {
      var summary = $('summary', d);
      var body = $('.faq__body', d);
      var anim = null;
      summary.addEventListener('click', function (e) {
        e.preventDefault();
        if (anim) anim.cancel();
        var startH = d.offsetHeight;
        var closedH = summary.offsetHeight + (d.offsetHeight - d.clientHeight);
        if (!d.open) {
          d.open = true;
          var endH = d.offsetHeight;
          anim = d.animate({ height: [startH + 'px', endH + 'px'] }, { duration: 520, easing: ease });
          if (body) body.animate({ opacity: [0, 1], transform: ['translateY(-6px)', 'none'] }, { duration: 520, easing: ease });
          anim.onfinish = function () { anim = null; refreshST(); };
        } else {
          anim = d.animate({ height: [startH + 'px', closedH + 'px'] }, { duration: 420, easing: ease });
          if (body) body.animate({ opacity: [1, 0] }, { duration: 260, easing: 'ease-out', fill: 'forwards' });
          anim.onfinish = function () { d.open = false; anim = null; refreshST(); };
        }
      });
    });
    function refreshST() { if (hasST) window.ScrollTrigger.refresh(); onScroll(); }
  })();

  // ---- Booking form placeholder -------------------------------------------
  (function form() {
    var f = $('[data-form]');
    if (!f) return;
    var status = $('[data-form-status]', f);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = [];
      ['name', 'clinic', 'email'].forEach(function (n) {
        var input = f.elements[n];
        var v = (input.value || '').trim();
        var ok = n === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : v.length > 0;
        input.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (!ok) bad.push(input);
      });
      status.classList.toggle('is-error', bad.length > 0);
      if (bad.length) {
        status.textContent = 'Please add your name, clinic name and a valid email address.';
        bad[0].focus();
        return;
      }
      status.textContent = 'Thanks. This form is a preview, so nothing was sent. The live version will connect to GoHighLevel.';
    });
  })();

  // ---- Small things --------------------------------------------------------
  var year = $('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  updateHeader();
  runScrubbers();
  if (hasST) {
    window.addEventListener('load', function () { window.ScrollTrigger.refresh(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { window.ScrollTrigger.refresh(); });
  }
})();
