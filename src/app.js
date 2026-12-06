(function () {
  'use strict';
  var CFG = window.ZEON_CONFIG;
  var M = window.ZeonMarket;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ?demo=live forces an open market with simulated prices (clearly labelled);
  // ?demo=closed forces the closed state. Handy for showing both in a pitch.
  var demo = (new URLSearchParams(location.search).get('demo') || '').toLowerCase();
  if (demo !== 'live' && demo !== 'closed') demo = '';

  var nf2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  var dayFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
  var hmFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
  var holFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  var yr = $('#yr'); if (yr) yr.textContent = M.istParts().y;

  /* ---------------- market state ---------------- */
  function currentStatus() {
    var s = M.status(new Date());
    if (demo === 'live') {
      var p = M.istParts();
      s = { state: 'live', reason: null, closesAt: null, nextOpenAt: null, calendarCovered: true, demo: true,
        progress: Math.min(1, Math.max(0, (p.min - 555) / 375)) || 0.42 };
    } else if (demo === 'closed') {
      s = { state: 'closed', reason: 'Demo', nextOpenAt: M.nextOpen(new Date()) ? M.nextOpen(new Date()).at : null, progress: 0, calendarCovered: true, demo: true };
    }
    return s;
  }

  function untilText(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    if (d) return d + 'd ' + h + 'h';
    if (h) return h + 'h ' + mm + 'm';
    return mm + 'm';
  }
  function openText(at) {
    if (!at) return 'Next session to be announced';
    var sameDay = M.istParts(at).iso === M.istParts().iso;
    return 'Opens ' + (sameDay ? 'today' : dayFmt.format(at)) + ', ' + hmFmt.format(at) + ' IST';
  }

  /* ---------------- quotes ---------------- */
  var quotes = null;        // { list:[{n,s,price,change,changePct}], asOf, simulated, stale }
  var quoteError = false;
  var pollTimer = null;
  var lastState = null;

  // Simulated quotes for demo mode only. Bases are arbitrary round numbers,
  // not real prices, and everything is labelled "Simulated" on screen.
  var sim = null;
  function simulated() {
    if (!sim) {
      sim = CFG.symbols.map(function (x, i) {
        var base = [24000, 80000, 52000, 1400, 1700, 1300, 1500, 3500, 1600, 800, 450, 3600, 1800, 1100, 2400][i] || 1000;
        return { s: x.s, n: x.n, prev: base, price: base * (1 + (Math.random() - 0.5) * 0.02) };
      });
    }
    sim.forEach(function (q) { q.price = q.price * (1 + (Math.random() - 0.5) * 0.0016); });
    return {
      simulated: true, asOf: new Date(),
      list: sim.map(function (q) { var c = q.price - q.prev; return { s: q.s, n: q.n, price: q.price, change: c, changePct: c / q.prev * 100 }; })
    };
  }

  function fetchQuotes() {
    if (demo === 'live') { quotes = simulated(); quoteError = false; render(true); return; }
    if (!CFG.quotesEndpoint) { quoteError = true; render(true); return; }
    var url = CFG.quotesEndpoint + (CFG.quotesEndpoint.indexOf('?') > -1 ? '&' : '?') + 'symbols=' + encodeURIComponent(CFG.symbols.map(function (x) { return x.s; }).join(','));
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    fetch(url, { signal: ctl ? ctl.signal : undefined, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        var byS = {};
        (data.quotes || []).forEach(function (q) { if (q && typeof q.price === 'number') byS[q.symbol] = q; });
        var list = CFG.symbols.filter(function (x) { return byS[x.s]; }).map(function (x) {
          var q = byS[x.s]; return { s: x.s, n: x.n, price: q.price, change: q.change, changePct: q.changePct };
        });
        if (!list.length) throw new Error('empty');
        quotes = { list: list, asOf: data.asOf ? new Date(data.asOf) : new Date(), source: data.source || '' };
        quoteError = false;
      })
      .catch(function () { quoteError = true; if (quotes) quotes.stale = true; })
      .then(function () { clearTimeout(t); render(true); });
  }

  function startPolling() {
    if (pollTimer) return;
    fetchQuotes();
    pollTimer = setInterval(fetchQuotes, demo === 'live' ? 4000 : CFG.pollMs);
  }
  function stopPolling() { clearInterval(pollTimer); pollTimer = null; }

  function dir(v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; }
  function arrow(v) { return v > 0 ? '▲' : v < 0 ? '▼' : '•'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------------- rendering ---------------- */
  var tbStatus = $('#tbStatus'), tbLabel = $('#tbLabel'), tbRun = $('#tbRun'), tbTrack = $('#tbTrack');
  var lastTickerKey = '';

  function setTicker(html, moving) {
    tbRun.classList.remove('is-moving');
    tbRun.innerHTML = html;
    if (moving) {
      // duplicate once for a seamless loop, then pace at ~70px/s
      tbRun.innerHTML = html + html;
      var w = tbRun.scrollWidth / 2;
      tbRun.style.setProperty('--dur', Math.max(20, w / 70) + 's');
      void tbRun.offsetWidth;
      if (!reduceMotion) tbRun.classList.add('is-moving');
    }
  }

  function quoteItems() {
    return quotes.list.map(function (q) {
      var d = dir(q.change);
      var pct = typeof q.changePct === 'number' ? (q.changePct > 0 ? '+' : '') + q.changePct.toFixed(2) + '%' : '';
      return '<span class="q"><b>' + esc(q.n) + '</b><span class="p">' + nf2.format(q.price) + '</span><span class="c ' + d + '">' + arrow(q.change) + ' ' + pct + '</span></span>';
    }).join('');
  }

  function renderTicker(s, force) {
    tbStatus.classList.toggle('is-live', s.state === 'live');
    tbStatus.classList.toggle('is-pre', s.state === 'preopen');
    var html, moving = false, key;
    if (s.state === 'live') {
      tbLabel.innerHTML = 'Market live' + (quotes && quotes.simulated ? '<span class="tb-tag">Simulated</span>' : '');
      if (quotes && quotes.list.length) {
        html = quoteItems(); moving = true;
        if (quotes.stale) html = '<span class="q"><span class="c flat">Delayed · last update ' + hmFmt.format(quotes.asOf) + ' IST</span></span>' + html;
      } else if (quoteError) {
        html = '<div class="tb-closed"><strong>Market open</strong><span class="sep"></span><span>Live quotes unavailable right now</span>' + (s.closesAt ? '<span class="sep"></span><span>Closes ' + hmFmt.format(s.closesAt) + ' IST</span>' : '') + '</div>';
      } else {
        html = '<div class="tb-closed"><span>Fetching quotes</span></div>';
      }
      key = 'live|' + html;
    } else {
      tbLabel.textContent = s.state === 'preopen' ? 'Pre-open' : 'Market closed';
      var why = s.state === 'preopen' ? 'Pre-open session' : (s.reason === 'Weekend' ? 'Weekend' : s.reason === 'Before open' || s.reason === 'After close' || s.reason === 'Demo' ? null : s.reason);
      html = '<div class="tb-closed"><strong>Stock market closed</strong>' +
        (why ? '<span class="sep"></span><span>' + esc(why) + '</span>' : '') +
        '<span class="sep"></span><span>' + openText(s.nextOpenAt) + '</span>' +
        (s.nextOpenAt ? '<span class="sep"></span><span>in ' + untilText(s.nextOpenAt - Date.now()) + '</span>' : '') + '</div>';
      key = 'closed|' + html;
    }
    if (force || key !== lastTickerKey) { lastTickerKey = key; setTicker(html, moving); }
  }

  var mClock = $('#mClock'), mState = $('#mState'), mStateText = $('#mStateText'), mDetail = $('#mDetail'), mFill = $('#mFill');
  var mQuotes = $('#mQuotes'), mAsOf = $('#mAsOf'), heroSession = $('#heroSession');

  function renderPanel(s) {
    mState.classList.toggle('is-live', s.state === 'live');
    mState.classList.toggle('is-pre', s.state === 'preopen');
    if (s.state === 'live') {
      mStateText.textContent = s.demo ? 'Market live (demo)' : 'Market live';
      mDetail.textContent = s.closesAt ? 'Closes at ' + hmFmt.format(s.closesAt) + ' IST, in ' + untilText(s.closesAt - Date.now()) + '.' : 'Simulated session for demonstration.';
      heroSession.innerHTML = 'NSE · BSE<br><b class="up">● Market live</b>';
    } else {
      mStateText.textContent = s.state === 'preopen' ? 'Pre-open session' : 'Stock market closed';
      var why = s.reason && ['Before open', 'After close', 'Pre-open session', 'Demo'].indexOf(s.reason) === -1 ? s.reason + '. ' : '';
      mDetail.textContent = why + openText(s.nextOpenAt) + (s.nextOpenAt ? ', in ' + untilText(s.nextOpenAt - Date.now()) + '.' : '.');
      heroSession.innerHTML = 'NSE · BSE<br><b>Market closed</b> · ' + openText(s.nextOpenAt).replace('Opens ', 'opens ');
    }
    mFill.style.transform = 'scaleX(' + (s.progress || 0) + ')';
  }

  function renderQuotesPanel(s) {
    if (s.state === 'live' && quotes && quotes.list.length) {
      mQuotes.innerHTML = '<div class="qgrid">' + quotes.list.slice(0, 6).map(function (q) {
        var d = dir(q.change);
        return '<div class="qcell"><b>' + esc(q.n) + '</b>' + nf2.format(q.price) + ' <span class="' + d + '">' + arrow(q.change) + ' ' + (typeof q.changePct === 'number' ? Math.abs(q.changePct).toFixed(2) + '%' : '') + '</span></div>';
      }).join('') + '</div>';
      mAsOf.textContent = (quotes.simulated ? 'SIMULATED · ' : quotes.stale ? 'DELAYED · ' : '') + hmFmt.format(quotes.asOf) + ' IST';
    } else if (s.state === 'live') {
      mQuotes.innerHTML = '<p class="qempty">' + (quoteError ? 'The market is open, but live quotes couldn\'t be loaded. They\'ll appear here when the feed responds.' : 'Fetching quotes.') + '</p>';
      mAsOf.textContent = '';
    } else {
      mQuotes.innerHTML = '<p class="qempty">The market is closed, so there are no live quotes right now. Prices return here and in the ticker when trading resumes.<br><span class="mono" style="color:var(--text)">' + openText(s.nextOpenAt) + '</span></p>';
      mAsOf.textContent = '';
    }
  }

  function renderHolidays() {
    var list = M.upcomingHolidays(new Date(), 4);
    var ul = $('#mHolidays');
    var covered = M.COVERED_YEARS;
    var nextYear = M.istParts().y + 1;
    var html = list.map(function (h) {
      var p = h.date.split('-');
      return '<li>' + esc(h.name) + '<span>' + holFmt.format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]))) + '</span></li>';
    }).join('');
    if (covered.indexOf(nextYear) === -1) {
      html += '<li style="color:var(--mute)">' + nextYear + ' holiday list<span>Awaiting NSE circular</span></li>';
    }
    ul.innerHTML = html || '<li>No holidays left in the loaded calendar</li>';
  }

  function render(force) {
    var s = currentStatus();
    renderTicker(s, force);
    renderPanel(s);
    renderQuotesPanel(s);
    if (s.state !== lastState) {
      lastState = s.state;
      if (s.state === 'live') startPolling(); else { stopPolling(); quotes = null; quoteError = false; }
    }
  }

  var tbClock = $('#tbClock');
  function tick() {
    var t = timeFmt.format(new Date());
    tbClock.textContent = t;
    mClock.firstChild.nodeValue = t;
    render(false);
  }
  renderHolidays();
  tick();
  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { lastState = null; tick(); } });

  /* ---------------- nav ---------------- */
  var nav = $('#nav');
  function onScroll() { nav.classList.toggle('is-scrolled', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------------- partner card glow ---------------- */
  $$('.p-card').forEach(function (c) {
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* ---------------- diagram grid ---------------- */
  (function () {
    var g = $('#dgrid'); if (!g) return;
    var out = '';
    for (var x = 0; x <= 800; x += 40) out += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="550"/>';
    for (var y = 0; y <= 550; y += 40) out += '<line x1="0" y1="' + y + '" x2="800" y2="' + y + '"/>';
    g.innerHTML = out;
  })();

  /* ---------------- hero canvas: flowing market lines ---------------- */
  var hero = { zoom: 0, fade: 0 };
  (function () {
    var cv = $('#heroCanvas'); if (!cv) return;
    var ctx = cv.getContext && cv.getContext('2d'); if (!ctx) return;
    var W, H, dpr;
    var N = 160;
    function walk(seed, vol) {
      var a = [], v = 0.5;
      for (var i = 0; i < N; i++) { v += (Math.sin(i * 0.11 + seed) * 0.004) + (Math.random() - 0.5) * vol; v = Math.max(0.12, Math.min(0.88, v)); a.push(v); }
      return a;
    }
    var lines = [
      { d: walk(1, 0.018), c: [122, 240, 255], w: 2.2, a: 1, speed: 0.55 },
      { d: walk(3, 0.012), c: [157, 140, 255], w: 1.4, a: 0.5, speed: 0.4 },
      { d: walk(7, 0.010), c: [255, 255, 255], w: 1, a: 0.16, speed: 0.3 }
    ];
    var offset = 0;
    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function step(arr, vol) {
      arr.shift();
      var last = arr[arr.length - 1], prev = arr[arr.length - 2];
      var v = last + (last - prev) * 0.55 + (Math.random() - 0.5) * vol + (0.5 - last) * 0.01;
      arr.push(Math.max(0.12, Math.min(0.88, v)));
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      var z = hero.zoom;
      // grid
      ctx.strokeStyle = 'rgba(255,255,255,0.035)'; ctx.lineWidth = 1;
      var gs = 64 * (1 + z * 1.5);
      for (var gx = ((-offset * 6) % gs + gs) % gs; gx < W; gx += gs) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (var gy = 0; gy < H; gy += gs) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      var top = H * (0.30 - z * 0.25), span = H * (0.6 + z * 0.55);
      var dx = W / (N - 8);
      var frac = offset % 1;
      lines.forEach(function (L, li) {
        var pts = [];
        for (var i = 0; i < N; i++) pts.push([(i - frac) * dx - dx * 2, top + (1 - L.d[i]) * span * (li === 0 ? 1 : 0.9)]);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (var j = 1; j < pts.length - 1; j++) {
          var mx = (pts[j][0] + pts[j + 1][0]) / 2, my = (pts[j][1] + pts[j + 1][1]) / 2;
          ctx.quadraticCurveTo(pts[j][0], pts[j][1], mx, my);
        }
        var c = L.c, alpha = L.a * (1 - hero.fade * 0.6);
        if (li === 0) {
          ctx.save();
          ctx.lineTo(W + dx, H); ctx.lineTo(-dx * 2, H); ctx.closePath();
          var g = ctx.createLinearGradient(0, top, 0, H);
          g.addColorStop(0, 'rgba(122,240,255,' + (0.16 * alpha) + ')'); g.addColorStop(1, 'rgba(122,240,255,0)');
          ctx.fillStyle = g; ctx.fill(); ctx.restore();
          ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
          for (j = 1; j < pts.length - 1; j++) { mx = (pts[j][0] + pts[j + 1][0]) / 2; my = (pts[j][1] + pts[j + 1][1]) / 2; ctx.quadraticCurveTo(pts[j][0], pts[j][1], mx, my); }
          ctx.shadowColor = 'rgba(122,240,255,0.8)'; ctx.shadowBlur = 18;
        }
        ctx.strokeStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
        ctx.lineWidth = L.w * (1 + z); ctx.stroke(); ctx.shadowBlur = 0;
        if (li === 0) {
          var hp = pts[pts.length - 10];
          ctx.fillStyle = 'rgba(122,240,255,' + alpha + ')';
          ctx.beginPath(); ctx.arc(hp[0], hp[1], 4 + z * 3, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(122,240,255,' + (0.25 * alpha) + ')';
          ctx.beginPath(); ctx.arc(hp[0], hp[1], 12 + 6 * Math.sin(performance.now() / 400), 0, Math.PI * 2); ctx.stroke();
        }
      });
    }
    var last = performance.now();
    function loop(now) {
      var dt = Math.min(64, now - last); last = now;
      var adv = dt / 1000 * lines[0].speed * 3;
      offset += adv;
      while (offset >= 1) {
        offset -= 1;
        lines.forEach(function (L, i) { step(L.d, [0.02, 0.014, 0.01][i]); });
      }
      draw();
      if (!document.hidden) requestAnimationFrame(loop); else setTimeout(function () { requestAnimationFrame(loop); }, 500);
    }
    resize();
    window.addEventListener('resize', resize);
    if (reduceMotion) draw(); else requestAnimationFrame(loop);
  })();

  /* ---------------- sparkline loop (capability 02) ---------------- */
  (function () {
    var line = $('#sparkLine'), fill = $('#sparkFill'), dot = $('#sparkDot');
    if (!line) return;
    var pts = [], n = 40, v = 100;
    for (var i = 0; i < n; i++) { v += (Math.random() - 0.45) * 8; pts.push(v); }
    function paint() {
      var mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts);
      var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + (i * 380 / (n - 1)).toFixed(1) + ' ' + (170 - (p - mn) / (mx - mn || 1) * 150).toFixed(1); }).join(' ');
      line.setAttribute('d', d);
      fill.setAttribute('d', d + ' L380 180 L0 180 Z');
      dot.setAttribute('cx', 380); dot.setAttribute('cy', (170 - (pts[n - 1] - mn) / (mx - mn || 1) * 150).toFixed(1));
    }
    paint();
    if (!reduceMotion) setInterval(function () { pts.shift(); v = pts[pts.length - 1] + (Math.random() - 0.46) * 8; pts.push(v); paint(); }, 700);
  })();

  /* ---------------- statement words ---------------- */
  var st = $('#statement');
  if (st) st.innerHTML = st.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + esc(w) + '</span>'; }).join(' ');

  /* ---------------- scroll scenes ---------------- */
  if (reduceMotion || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  if (window.Lenis) {
    var lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        var el = id.length > 1 && document.querySelector(id);
        if (!el && id !== '#top') return;
        e.preventDefault();
        lenis.scrollTo(id === '#top' ? 0 : el, { offset: id === '#top' ? 0 : -(38 + 64) });
      });
    });
  }

  // Intro
  gsap.from('#heroTitle .line > span', { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.09, delay: 0.15 });
  gsap.from('[data-hero-fade]', { opacity: 0, y: 24, duration: 1, ease: 'power3.out', stagger: 0.08, delay: 0.5 });
  gsap.from('.tickerbar', { yPercent: -100, duration: 0.8, ease: 'power3.out' });

  // Hero: pin, title recedes, chart zooms in
  gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=120%', scrub: 0.6, pin: true } })
    .to('#heroTitle', { scale: 0.86, yPercent: -18, opacity: 0, ease: 'power2.in' }, 0)
    .to('[data-hero-fade]', { opacity: 0, y: -40, stagger: 0.03 }, 0)
    .to(hero, { zoom: 1, ease: 'power1.inOut' }, 0)
    .to(hero, { fade: 1 }, 0.5);

  // Statement word reveal
  gsap.to('#statement .w', { opacity: 1, stagger: 0.06, ease: 'none',
    scrollTrigger: { trigger: '.statement', start: 'top 70%', end: 'bottom 60%', scrub: true } });

  var mm = gsap.matchMedia();
  mm.add('(min-width: 981px)', function () {
    // Flow: four steps, wires light up, packets travel
    var steps = $$('#flowSteps .step'), bars = $$('#flowProgress i');
    var nodes = ['#n1', '#n2', '#n3', '#n4', '#n5'].map(function (s) { return $(s); });
    var wires = ['#w1', '#w2', '#w3', '#w4'].map(function (s) { return $(s); });
    var tl = gsap.timeline({ scrollTrigger: { trigger: '.flow', start: 'top top', end: '+=300%', scrub: 0.5, pin: true,
      onUpdate: function (self) {
        var p = self.progress * 4;
        bars.forEach(function (b, i) { b.style.setProperty('--p', Math.max(0, Math.min(1, p - i))); });
        var lit = Math.min(4, Math.floor(p + 0.35) + 1);
        nodes.forEach(function (n, i) { n.classList.toggle('on', i < lit); });
      } } });
    steps.forEach(function (s, i) {
      if (i > 0) tl.fromTo(s, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.3 }, i);
      if (i < steps.length - 1) tl.to(s, { opacity: 0, y: -30, duration: 0.3 }, i + 0.7);
      tl.to(wires[i], { strokeDashoffset: 0, duration: 0.8, ease: 'none' }, i);
    });
    tl.to({}, { duration: 0.3 }, 4);

    // Capabilities: horizontal scroll
    var track = $('#capsTrack');
    var dist = function () { return track.scrollWidth - window.innerWidth; };
    gsap.to(track, { x: function () { return -dist(); }, ease: 'none',
      scrollTrigger: { trigger: '.caps', start: 'top top', end: function () { return '+=' + dist(); }, scrub: 0.6, pin: true, invalidateOnRefresh: true } });
  });

  // Packets: loop forever along the four wires
  (function () {
    var g = $('#packets'); if (!g) return;
    var NS = 'http://www.w3.org/2000/svg';
    function packet(path, back, delay) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', 4.5); c.setAttribute('class', 'packet' + (back ? ' back' : ''));
      g.appendChild(c);
      var tl = gsap.timeline({ repeat: -1, delay: delay, repeatDelay: 0.4 });
      path.forEach(function (seg) {
        tl.fromTo(c, { attr: { cx: seg[0], cy: seg[1] }, opacity: 1 }, { attr: { cx: seg[2], cy: seg[3] }, duration: seg[4], ease: 'power1.inOut' });
      });
      tl.to(c, { opacity: 0, duration: 0.2 });
    }
    var out = [[170, 140, 330, 140, 0.7], [470, 140, 630, 140, 0.7], [700, 200, 700, 350, 0.6]];
    var back = [[630, 410, 170, 410, 1.2]];
    for (var i = 0; i < 3; i++) packet(out, false, i * 0.8);
    for (i = 0; i < 2; i++) packet(back, true, 1.6 + i * 1.2);
  })();

  // Capability visuals idle animation
  gsap.to('.v-book .bar', { scaleX: function () { return 0.55 + Math.random() * 0.6; }, duration: 1.4, ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: { each: 0.15, from: 'random' }, repeatRefresh: true });
  gsap.to('.v-bars div', { scaleY: function () { return 0.6 + Math.random() * 0.5; }, duration: 1.6, ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: 0.12, repeatRefresh: true });
  gsap.to('.v-limits .fill', { width: function () { return (40 + Math.random() * 45) + '%'; }, duration: 2.2, ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: 0.3, repeatRefresh: true });
  gsap.to('.v-console .r', { borderColor: 'rgba(122,240,255,.45)', duration: 0.5, repeat: -1, yoyo: true, repeatDelay: 1.6, stagger: { each: 1.1, repeat: -1, yoyo: true } });

  // Partners
  gsap.from('.p-card', { y: 60, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1, scrollTrigger: { trigger: '.p-grid', start: 'top 80%' } });

  // Numbers: circle reveal, then counting
  gsap.to('.numbers', { clipPath: 'circle(75% at 50% 50%)', ease: 'none', scrollTrigger: { trigger: '.numbers', start: 'top 85%', end: 'top 15%', scrub: true } });
  $$('[data-count]').forEach(function (el) {
    var o = { v: 0 }, to = +el.getAttribute('data-count');
    gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', onUpdate: function () { el.textContent = Math.round(o.v); },
      scrollTrigger: { trigger: el, start: 'top 85%' } });
  });

  // Markets cards
  gsap.from('.m-card', { y: 50, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.12, scrollTrigger: { trigger: '.m-grid', start: 'top 80%' } });

  // Approach: stacked cards scale back as the next one arrives
  var cards = $$('.s-card');
  cards.forEach(function (c, i) {
    if (i === cards.length - 1) return;
    gsap.to(c, { scale: 0.92, opacity: 0.5, ease: 'none',
      scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top ' + (38 + 64 + 32) + 'px', scrub: true } });
  });

  // Contact
  gsap.from('.contact h2', { y: 80, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.contact', start: 'top 75%' } });

  window.addEventListener('load', function () { ScrollTrigger.refresh(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
})();
