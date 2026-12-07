(function () {
  'use strict';
  var CFG = window.ZEON_CONFIG, M = window.ZeonMarket, PF = window.ZEON_PORTFOLIOS;
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = RM.matches;
  if (reduce) root.classList.add('rm');
  var NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) { var e = doc.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var nf2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function pct(v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 1 : d) + '%'; }
  function dir(v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; }
  var timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  var dayFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
  var hmFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
  var holFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long' });
  var demo = (new URLSearchParams(location.search).get('demo') || '').toLowerCase();
  if (demo !== 'live' && demo !== 'closed') demo = '';
  var yr = $('#yr'); if (yr) yr.textContent = M.istParts().y;

  /* ================= seeded sample series ================= */
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  // 60 monthly steps whose compound growth matches the sample CAGR exactly.
  function series(seed, cagr, vol, common) {
    var r = rng(seed), n = 60, z = [], i;
    for (i = 0; i < n; i++) z.push(0.65 * common[i] + 0.35 * gauss(r));
    var m = z.reduce(function (a, b) { return a + b; }, 0) / n;
    var sd = Math.sqrt(z.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / n) || 1;
    var mu = Math.log(1 + cagr) / 12, s = vol / Math.sqrt(12), v = [100];
    for (i = 0; i < n; i++) v.push(v[i] * Math.exp(mu + s * (z[i] - m) / sd));
    return v;
  }
  var cr = rng(2026), common = [];
  for (var ci = 0; ci < 60; ci++) common.push(gauss(cr));
  // Pick the first seed whose 3-year figures stay close to the 5-year sample
  // CAGR, so the sample numbers look ordinary rather than flattering.
  PF.list.forEach(function (p) {
    for (var k = 0; k < 200; k++) {
      p.port = series(p.seed + k * 7919, p.cagr, p.vol, common);
      p.bench = series(p.seed + k * 7919 + 1000, p.bCagr, p.bVol, common);
      var m3 = metrics(p.port, 36), b3 = metrics(p.bench, 36);
      if (Math.abs(m3.ann - p.cagr * 100) < 1.5 && Math.abs(b3.ann - p.bCagr * 100) < 2 && m3.dd > -p.vol * 110) break;
    }
  });
  // Last point is the end of last month.
  var now = new Date(), endMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
  function monthDate(i) { return new Date(Date.UTC(endMonth.getUTCFullYear(), endMonth.getUTCMonth() - (60 - i), 1)); }
  function metrics(arr, months) {
    var a = arr.slice(arr.length - 1 - months), n = a.length - 1;
    var ann = Math.pow(a[n] / a[0], 12 / n) - 1, rets = [], peak = a[0], dd = 0, i;
    for (i = 1; i <= n; i++) { rets.push(Math.log(a[i] / a[i - 1])); peak = Math.max(peak, a[i]); dd = Math.min(dd, a[i] / peak - 1); }
    var m = rets.reduce(function (x, y) { return x + y; }, 0) / n;
    var vol = Math.sqrt(rets.reduce(function (x, y) { return x + (y - m) * (y - m); }, 0) / (n - 1)) * Math.sqrt(12);
    return { ann: ann * 100, total: (a[n] / a[0] - 1) * 100, vol: vol * 100, dd: dd * 100 };
  }
  function byId(id) { for (var i = 0; i < PF.list.length; i++) if (PF.list[i].id === id) return PF.list[i]; return null; }

  /* ================= charts ================= */
  var gradN = 0;
  function chart(box, p, months, opt) {
    opt = opt || {};
    box.innerHTML = '';
    var W = Math.max(200, box.clientWidth || 320), H = Math.max(80, box.clientHeight || 140);
    var padL = opt.axes ? 40 : 2, padR = 4, padT = 8, padB = opt.axes ? 24 : 4;
    var a = p.port.slice(p.port.length - 1 - months), b = p.bench.slice(p.bench.length - 1 - months);
    var na = a.map(function (v) { return (v / a[0] - 1) * 100; }), nb = b.map(function (v) { return (v / b[0] - 1) * 100; });
    var lo = Math.min(0, Math.min.apply(null, na.concat(nb))), hi = Math.max.apply(null, na.concat(nb));
    var span = hi - lo || 1; lo -= span * 0.06; hi += span * 0.08;
    var X = function (i) { return padL + i / months * (W - padL - padR); };
    var Y = function (v) { return padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB); };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': p.name + ', sample performance over ' + (months / 12) + ' years against ' + p.benchmark });
    var id = 'g' + (++gradN);
    var defs = svgEl('defs', {}), lg = svgEl('linearGradient', { id: id, x1: 0, y1: 0, x2: 0, y2: 1 });
    lg.appendChild(svgEl('stop', { offset: '0', 'stop-color': '#2F4FB5', 'stop-opacity': '.20' }));
    lg.appendChild(svgEl('stop', { offset: '1', 'stop-color': '#2F4FB5', 'stop-opacity': '0' }));
    defs.appendChild(lg); svg.appendChild(defs);
    if (opt.axes) {
      var stepV = span > 120 ? 50 : span > 60 ? 25 : span > 24 ? 10 : 5;
      for (var g = Math.ceil(lo / stepV) * stepV; g <= hi; g += stepV) {
        svg.appendChild(svgEl('line', { x1: padL, x2: W - padR, y1: Y(g), y2: Y(g), stroke: g === 0 ? '#C5CEDB' : '#E9EDF2', 'stroke-width': 1 }));
        var t = svgEl('text', { x: padL - 8, y: Y(g) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#66738C' }); t.textContent = (g > 0 ? '+' : '') + g + '%'; svg.appendChild(t);
      }
      var yrs = {};
      for (var i = 0; i <= months; i++) {
        var d = monthDate(60 - months + i);
        if (d.getUTCMonth() === 0 && !yrs[d.getUTCFullYear()]) {
          yrs[d.getUTCFullYear()] = 1;
          var tx = svgEl('text', { x: X(i), y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: '#66738C' }); tx.textContent = d.getUTCFullYear(); svg.appendChild(tx);
        }
      }
    } else {
      svg.appendChild(svgEl('line', { x1: padL, x2: W - padR, y1: Y(0), y2: Y(0), stroke: '#E3E8EF', 'stroke-width': 1, 'stroke-dasharray': '2 4' }));
    }
    function line(arr) { return arr.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(''); }
    var pd = line(na);
    var area = svgEl('path', { d: pd + 'L' + X(months).toFixed(1) + ' ' + (H - padB) + 'L' + X(0).toFixed(1) + ' ' + (H - padB) + 'Z', fill: 'url(#' + id + ')' });
    var bl = svgEl('path', { d: line(nb), fill: 'none', stroke: '#9AA6BB', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', 'stroke-linecap': 'round' });
    var pl = svgEl('path', { d: pd, fill: 'none', stroke: '#0E1D36', 'stroke-width': opt.axes ? 2.2 : 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    var dot = svgEl('circle', { cx: X(months), cy: Y(na[months]), r: 3.6, fill: '#0E1D36', stroke: '#fff', 'stroke-width': 2 });
    svg.appendChild(area); svg.appendChild(bl); svg.appendChild(pl); svg.appendChild(dot);
    box.appendChild(svg);
    var tag = doc.createElement('span'); tag.className = 'tag'; tag.textContent = 'Sample'; tag.style.cssText = 'position:absolute;left:0;top:0';
    if (opt.tag !== false && !opt.axes) box.appendChild(tag);
    return { line: pl, area: area, bench: bl, dot: dot, len: pl.getTotalLength ? pl.getTotalLength() : 1000 };
  }
  function setDraw(c, t) {
    if (!c) return;
    c.line.style.strokeDasharray = c.len; c.line.style.strokeDashoffset = c.len * (1 - t);
    c.area.style.opacity = t; c.bench.style.opacity = Math.min(1, t * 1.6); c.dot.style.opacity = t > .98 ? 1 : 0;
  }

  /* ================= portfolio pieces ================= */
  function stripHTML(p) { return '<div class="strip" role="img" aria-label="Sector mix: ' + p.sectors.map(function (s) { return s.name + ' ' + Math.round(s.w) + '%'; }).join(', ') + '">' + p.sectors.map(function (s) { return '<i style="width:calc(' + s.w.toFixed(2) + '% - 2px);background:' + s.color + '"></i>'; }).join('') + '</div>'; }
  function legendHTML(p, n) { return '<div class="legend">' + p.sectors.slice(0, n).map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + ' ' + Math.round(s.w) + '%</span>'; }).join('') + (p.sectors.length > n ? '<span>+' + (p.sectors.length - n) + ' more</span>' : '') + '</div>'; }
  function statsHTML(m, p, withMin) {
    return '<div class="stats">' +
      '<div class="stat"><b data-v="' + m.ann.toFixed(1) + '" data-s="1">' + pct(m.ann) + '</b><span>Return a year, 3 years</span></div>' +
      '<div class="stat"><b data-v="' + m.dd.toFixed(1) + '" data-s="1">' + pct(m.dd) + '</b><span>Worst fall, 3 years</span></div>' +
      (withMin ? '<div class="stat"><b>' + p.holdings.length + '</b><span>Holdings</span></div>'
               : '<div class="stat"><b data-v="' + m.vol.toFixed(1) + '">' + m.vol.toFixed(1) + '%</b><span>Volatility</span></div>') +
      '</div>';
  }
  var arrowSVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // Each sample portfolio gets its own colour and initials, used on cards and in the app screens.
  var PF_COLORS = ['#1D3763', '#2E8F8C', '#B98A35', '#2F4FB5', '#6E5AA8', '#C2667A'];
  PF.list.forEach(function (p, i) {
    p.color = PF_COLORS[i % PF_COLORS.length];
    p.initials = p.name.split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
  });
  var feat = byId(PF.featured);

  /* ================= grid of portfolio cards ================= */
  var grid = $('#grid'), filters = $('#filters');
  function buildGrid() {
    filters.innerHTML = PF.groups.map(function (g, i) { return '<button class="chip" aria-pressed="' + (i === 0) + '" data-g="' + esc(g) + '">' + esc(g) + '</button>'; }).join('');
    grid.innerHTML = PF.list.map(function (p) {
      var m = metrics(p.port, 36);
      return '<a class="card" href="#p=' + p.id + '" data-id="' + p.id + '" data-g="' + esc(p.group) + '" data-rise style="text-decoration:none;color:inherit">' +
        '<div class="pc-head"><span class="pc-av" style="background:' + p.color + '" aria-hidden="true">' + esc(p.initials) + '</span><div style="flex:1;min-width:0"><h3>' + esc(p.name) + '</h3><div class="pc-sub">' + esc(p.line) + '</div></div></div>' +
        '<div class="chartbox" data-chart="' + p.id + '"></div>' +
        '<div class="legend"><span><i></i>Portfolio</span><span><i class="b"></i>' + esc(p.benchmark) + '</span></div>' +
        statsHTML(m, p, false) +
        '<div class="alloc">' + stripHTML(p) + '</div>' +
        '<div class="card-foot"><span>' + esc(p.risk) + ' risk, from <strong>' + esc(p.minimum) + '</strong></span><span class="open-link">View' + arrowSVG + '</span></div>' +
        '</a>';
    }).join('');
    drawCards();
    filters.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      $$('.chip', filters).forEach(function (c) { c.setAttribute('aria-pressed', c === b); });
      var g = b.getAttribute('data-g');
      $$('.card', grid).forEach(function (c) { c.classList.toggle('hidden', g !== 'All' && c.getAttribute('data-g') !== g); });
      drawCards(); onScroll();
    });
    grid.addEventListener('click', function (e) { var c = e.target.closest('.card'); if (c) { e.preventDefault(); openSheet(c.getAttribute('data-id')); } });
  }
  function drawCards() {
    $$('[data-chart]', grid).forEach(function (box) { if (box.offsetParent) chart(box, byId(box.getAttribute('data-chart')), 36, { axes: false }); });
  }

  /* ================= portfolio sheet ================= */
  var sheet = $('#sheet'), shBody = $('#shBody'), current = null, period = 36, sheetChart = null, quoteCache = {};
  function sheetHTML(p) {
    return '<section><div class="notice" style="margin-top:0"><span class="tag">Sample</span><span>Returns, weights and minimum are sample data for this concept. Live prices are real and can be delayed.</span></div></section>' +
      '<section><h3>Performance <span class="tag">Sample</span></h3>' +
      '<div class="periods" role="group" aria-label="Period">' + [12, 36, 60].map(function (m) { return '<button data-m="' + m + '" aria-pressed="' + (m === period) + '">' + (m / 12) + 'Y</button>'; }).join('') + '</div>' +
      '<div class="chartbox" id="shChart"></div>' +
      '<div class="legend"><span><i></i>' + esc(p.name) + '</span><span><i class="b"></i>' + esc(p.benchmark) + '</span></div>' +
      '<div class="mgrid" id="shMetrics"></div>' +
      '<p class="sh-note"><span class="ph" title="Placeholder: Zeon Capital’s own past-performance disclaimer">Past performance does not indicate future returns. Zeon Capital’s performance disclaimer goes here.</span></p></section>' +
      '<section><h3>About this portfolio</h3><p class="about">' + esc(p.about) + '</p>' +
      '<div class="facts"><div><span>Minimum investment</span><strong>' + esc(p.minimum) + '</strong></div><div><span>Rebalanced</span><strong>' + esc(p.rebalance) + '</strong></div>' +
      '<div><span>Risk</span><strong>' + esc(p.risk) + '</strong></div><div><span>Benchmark</span><strong>' + esc(p.benchmark) + '</strong></div></div></section>' +
      '<section><h3>Sector mix <span class="tag">Sample</span></h3>' + stripHTML(p) +
      '<ul class="sec-list">' + p.sectors.map(function (s) { return '<li><i style="background:' + s.color + '"></i><span>' + esc(s.name) + '</span><span>' + s.w.toFixed(1) + '%</span></li>'; }).join('') + '</ul></section>' +
      '<section><h3>Holdings <span class="tag">Sample weights</span></h3>' +
      '<table class="hold"><thead><tr><th scope="col">Company</th><th scope="col">Weight</th><th scope="col" id="pxHead">Price</th></tr></thead><tbody>' +
      p.holdings.map(function (h) { return '<tr data-s="' + esc(h.s) + '"><td>' + esc(h.n) + '<small>' + esc(h.sector) + '</small></td><td class="w">' + h.w.toFixed(1) + '%</td><td class="px"><span class="flat">—</span></td></tr>'; }).join('') +
      '</tbody></table><div class="today" id="shToday" hidden></div><p class="sh-note" id="shPxNote">Loading prices…</p></section>';
  }
  function renderMetrics(p) {
    var m = metrics(p.port, period), b = metrics(p.bench, period), y = period / 12;
    $('#shMetrics').innerHTML =
      '<div><b>' + pct(m.ann) + '</b><span>Return a year, ' + y + 'Y</span></div>' +
      '<div><b>' + pct(b.ann) + '</b><span>' + esc(p.benchmark) + ', a year</span></div>' +
      '<div><b>' + m.vol.toFixed(1) + '%</b><span>Volatility</span></div>' +
      '<div><b>' + pct(m.dd) + '</b><span>Worst fall</span></div>';
  }
  function drawSheetChart(animate) {
    sheetChart = chart($('#shChart'), current, period, { axes: true });
    renderMetrics(current);
    if (animate && !reduce) {
      setDraw(sheetChart, 0);
      var t0 = performance.now(), c = sheetChart;
      (function f(t) { var k = ease(clamp((t - t0) / 900, 0, 1)); setDraw(c, k); if (k < 1) requestAnimationFrame(f); })(t0);
    }
  }
  function openSheet(id, fromHash) {
    var p = byId(id); if (!p) return;
    current = p; period = 36;
    $('#shTitle').textContent = p.name;
    $('#shSub').textContent = p.group + ', ' + p.risk.toLowerCase() + ' risk';
    $('#shAsk').href = 'mailto:invest@zeoncapital.example?subject=' + encodeURIComponent('About the ' + p.name + ' portfolio');
    shBody.innerHTML = sheetHTML(p);
    shBody.scrollTop = 0;
    if (!sheet.open) { sheet.classList.remove('closing'); if (sheet.showModal) sheet.showModal(); else sheet.setAttribute('open', ''); }
    root.style.overflow = 'hidden';
    if (!fromHash && location.hash !== '#p=' + id) history.pushState({ p: id }, '', '#p=' + id);
    requestAnimationFrame(function () { drawSheetChart(true); });
    loadHoldingPrices(p);
  }
  function closeSheet(fromHistory) {
    if (!sheet.open) return;
    var done = function () { sheet.classList.remove('closing'); if (sheet.close) sheet.close(); else sheet.removeAttribute('open'); root.style.overflow = ''; };
    if (reduce) done(); else { sheet.classList.add('closing'); setTimeout(done, 300); }
    if (!fromHistory && /^#p=/.test(location.hash)) history.back();
  }
  $('#shClose').addEventListener('click', function () { closeSheet(); });
  sheet.addEventListener('cancel', function (e) { e.preventDefault(); closeSheet(); });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
  shBody.addEventListener('click', function (e) {
    var b = e.target.closest('.periods button'); if (!b) return;
    period = +b.getAttribute('data-m');
    $$('.periods button', shBody).forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    drawSheetChart(true);
  });
  $('#shAsk').addEventListener('click', function () { /* mailto opens; sheet stays */ });
  window.addEventListener('popstate', function () {
    var m = /^#p=([a-z]+)$/.exec(location.hash);
    if (m) openSheet(m[1], true); else closeSheet(true);
  });
  // Drag the grab handle down to close on phones
  (function () {
    var y0 = null, dy = 0, head = $('.sh-head');
    function start(e) { if (window.innerWidth >= 900) return; y0 = e.touches[0].clientY; dy = 0; sheet.style.transition = 'none'; }
    function move(e) { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); sheet.style.transform = 'translateY(' + dy + 'px)'; }
    function end() { if (y0 == null) return; y0 = null; sheet.style.transition = 'transform .25s'; sheet.style.transform = ''; if (dy > 110) closeSheet(); }
    [$('.sh-grab'), head].forEach(function (el) { el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchmove', move, { passive: true }); el.addEventListener('touchend', end); });
  })();

  function fetchQuotes(symbols) {
    if (!CFG.quotesEndpoint) return Promise.reject(new Error('no endpoint'));
    var url = CFG.quotesEndpoint + '?symbols=' + encodeURIComponent(symbols.join(','));
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    return fetch(url, { signal: ctl ? ctl.signal : undefined, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { clearTimeout(t); var by = {}; (d.quotes || []).forEach(function (q) { if (q && typeof q.price === 'number') by[q.symbol] = q; }); d.by = by; return d; },
            function (e) { clearTimeout(t); throw e; });
  }
  function loadHoldingPrices(p) {
    var st = M.status(new Date()), live = st.state === 'live';
    var head = $('#pxHead'); if (head) head.textContent = live ? 'Live price' : 'Last price';
    var key = p.id, c = quoteCache[key];
    var use = function (d) {
      if (current !== p) return;
      var wsum = 0, move = 0;
      p.holdings.forEach(function (h) {
        var q = d.by[h.s], td = shBody.querySelector('tr[data-s="' + h.s.replace(/"/g, '') + '"] .px');
        if (!td) return;
        if (!q) { td.innerHTML = '<span class="flat">—</span>'; return; }
        td.innerHTML = '₹' + nf2.format(q.price) + '<small class="' + dir(q.changePct) + '">' + pct(q.changePct || 0, 2) + '</small>';
        if (typeof q.changePct === 'number') { wsum += h.w; move += h.w * q.changePct; }
      });
      var today = $('#shToday'), note = $('#shPxNote');
      if (wsum > 0 && today) {
        var v = move / wsum;
        today.hidden = false;
        today.innerHTML = '<span>' + (live ? 'Today' : 'Last session') + ', using live prices and sample weights</span><strong class="' + dir(v) + '">' + pct(v, 2) + '</strong>';
      }
      if (note) note.textContent = 'Prices from Yahoo Finance’s public feed, as of ' + hmFmt.format(d.asOf ? new Date(d.asOf) : new Date()) + ' IST. They can be delayed.';
    };
    if (c && Date.now() - c.t < 30000) { use(c.d); return; }
    fetchQuotes(p.holdings.map(function (h) { return h.s; })).then(function (d) { quoteCache[key] = { t: Date.now(), d: d }; use(d); })
      .catch(function () { var n = $('#shPxNote'); if (n && current === p) n.textContent = 'Prices could not load right now. Weights and the sample figures above are unaffected.'; });
  }


  /* ================= app screens (concept mockups) =================
     Static illustrations of the Zeon app. Nothing here places or simulates an order:
     buttons are plain divs, and every figure on them is a labelled sample. */
  var nf0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  function rupees(v) { return '₹' + nf0.format(Math.round(v)); }
  function parseRupees(s) { return +String(s).replace(/[^\d]/g, '') || 0; }
  var sparkN = 0;
  // A line (and optional soft area and dashed benchmark) in a 100 x 40 box that stretches to fit.
  function sparkSVG(arr, o) {
    o = o || {};
    var W = 100, H = 40, all = o.bench ? arr.concat(o.bench) : arr;
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), sp = hi - lo || 1;
    lo -= sp * .08; hi += sp * .1;
    var X = function (i, n) { return i / (n - 1) * W; }, Y = function (v) { return (1 - (v - lo) / (hi - lo)) * H; };
    var d = function (a) { return a.map(function (v, i) { return (i ? 'L' : 'M') + X(i, a.length).toFixed(2) + ' ' + Y(v).toFixed(2); }).join(''); };
    var id = 'sp' + (++sparkN), col = o.color || '#0B1B34', s = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">';
    if (o.fill !== false) s += '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (o.fillColor || col) + '" stop-opacity="' + (o.fillOp || .18) + '"/><stop offset="1" stop-color="' + (o.fillColor || col) + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + d(arr) + 'L' + W + ' ' + H + 'L0 ' + H + 'Z" fill="url(#' + id + ')"/>';
    if (o.bench) s += '<path d="' + d(o.bench) + '" fill="none" stroke="#A3AEC0" stroke-width="1.4" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>';
    s += '<path d="' + d(arr) + '" fill="none" stroke="' + col + '" stroke-width="' + (o.sw || 2) + '" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
    return s + '</svg>';
  }
  function rel(a, months) { var x = a.slice(a.length - 1 - months); return x.map(function (v) { return v / x[0] * 100; }); }
  var ICON = {
    home: '<svg viewBox="0 0 24 24"><path d="M4 11l8-6.5 8 6.5V20h-5v-5H9v5H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    explore: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15 9l-1.8 4.2L9 15l1.8-4.2z" fill="currentColor"/></svg>',
    orders: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 9h6M9 13h6M9 17h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    me: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 20c1.4-3.4 4-5 7-5s5.6 1.6 7 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20a2 2 0 004 0" fill="none" stroke="#0B1B34" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M14.5 6l-6 6 6 6" fill="none" stroke="#0B1B34" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    swap: '<svg viewBox="0 0 24 24"><path d="M5 9h12l-3-3M19 15H7l3 3" fill="none" stroke="#8C6519" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3.5l7 3v5c0 4.6-3 7.6-7 9-4-1.4-7-4.4-7-9v-5z" fill="#E3F5EC" stroke="#0E9F6A" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4" fill="none" stroke="#0E9F6A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    zmark: '<svg viewBox="0 0 32 32"><use href="#zmark"/></svg>'
  };
  var statusIcons = '<svg viewBox="0 0 66 14" aria-hidden="true"><g fill="#0A1322"><rect x="0" y="9" width="3" height="5" rx="1"/><rect x="5" y="6.5" width="3" height="7.5" rx="1"/><rect x="10" y="4" width="3" height="10" rx="1"/><rect x="15" y="1.5" width="3" height="12.5" rx="1"/><path d="M30 13.2l-2.4-2.6a3.4 3.4 0 014.8 0zM25.4 8.4a6.6 6.6 0 019.2 0l-1.4 1.5a4.6 4.6 0 00-6.4 0zM23.2 6.1a9.8 9.8 0 0113.6 0l-1.4 1.5a7.8 7.8 0 00-10.8 0z"/><rect x="42" y="1.5" width="21" height="11" rx="3.2" fill="none" stroke="#0A1322" stroke-opacity=".45"/><rect x="44" y="3.5" width="15" height="7" rx="1.6"/><rect x="64.2" y="5" width="1.6" height="4" rx=".8" fill-opacity=".45"/></g></svg>';
  function statusBar() { return '<div class="ph-island"></div><div class="ph-status"><b class="ph-time">9:41</b>' + statusIcons + '</div>'; }
  function tabbar(on) {
    return '<div class="tabbar">' + [['home', 'Home'], ['explore', 'Explore'], ['orders', 'Orders'], ['me', 'Account']].map(function (t) {
      return '<span class="' + (t[0] === on ? 'on' : '') + '">' + ICON[t[0]] + t[1] + '</span>';
    }).join('') + '</div>';
  }
  function av(p, size) { return '<span class="a-av" style="background:' + p.color + (size ? ';' + size : '') + '">' + esc(p.initials) + '</span>'; }
  function hAv(h) {
    var c = PF.sectors[h.sector] || '#6A7488', ini = h.n.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
    return '<span class="a-av" style="background:' + c + '">' + esc(ini) + '</span>';
  }

  // Sample account figures (made up for the concept; the two holdings add up to the total).
  var ACC = { total: 1248560, gain: 186240, rows: [{ p: feat, v: 782410, r: 18.2 }, { p: byId('emerging') || PF.list[1], v: 466150, r: 16.4 }] };

  function homeScreen() {
    var spark = sparkSVG(rel(feat.port, 36), { color: '#E2BC72', fillColor: '#E2BC72', fillOp: .28, sw: 2.2 });
    return '<div class="scr">' +
      '<div class="a-head"><span class="a-logo">' + ICON.zmark + '</span><span class="t"><small>Welcome back</small><b>Your portfolios</b></span><span class="a-ic">' + ICON.bell + '</span></div>' +
      '<div class="a-card navy"><div class="a-lbl"><span>Current value</span><span class="a-tag" style="background:rgba(226,188,114,.16);color:#F1CB82;border-color:rgba(226,188,114,.4)">Sample</span></div>' +
      '<div class="a-big">' + rupees(ACC.total) + '</div><div class="a-chg">+' + rupees(ACC.gain) + ' (+' + (ACC.gain / (ACC.total - ACC.gain) * 100).toFixed(1) + '%) overall</div>' +
      '<div class="a-spark">' + spark + '</div><div class="a-pills"><span>1M</span><span>6M</span><span>1Y</span><span class="on">3Y</span></div></div>' +
      '<div class="a-sec"><b>Your portfolios</b><span>See all</span></div>' +
      ACC.rows.map(function (r) {
        return '<div class="a-item">' + av(r.p) + '<span class="t"><b>' + esc(r.p.name) + '</b><small>' + r.p.holdings.length + ' stocks, ' + esc(r.p.risk.toLowerCase()) + ' risk</small></span>' +
          '<span class="r"><b>' + rupees(r.v) + '</b><small class="up">+' + r.r.toFixed(1) + '%</small></span></div>';
      }).join('') +
      '<div class="a-banner"><span class="a-ic">' + ICON.swap + '</span><span class="t"><b>Rebalance ready</b><small>' + esc(feat.name) + ', 3 changes</small></span></div>' +
      tabbar('home') + '</div>';
  }
  function exploreScreen() {
    return '<div class="scr">' +
      '<div class="a-head"><span class="t"><small>Portfolios by Zeon Capital</small><b>Explore</b></span><span class="a-tag">Sample</span></div>' +
      '<div class="a-search">' + ICON.search + 'Search portfolios or stocks</div>' +
      '<div class="a-chips">' + PF.groups.map(function (g, i) { return '<span class="' + (i ? '' : 'on') + '">' + esc(g) + '</span>'; }).join('') + '</div>' +
      PF.list.slice(0, 3).map(function (p) {
        var m = metrics(p.port, 36);
        return '<div class="a-pf"><div class="top">' + av(p) + '<span class="t"><b>' + esc(p.name) + '</b><small>' + esc(p.risk) + ' risk, ' + p.holdings.length + ' stocks</small></span><span class="a-mini">' + sparkSVG(rel(p.port, 36), { fill: false, color: p.color, sw: 1.8 }) + '</span></div>' +
          '<div class="bot"><span><span>3Y return a year</span><b class="' + dir(m.ann) + '">' + pct(m.ann) + '</b></span><span style="text-align:right"><span>Minimum</span><b>' + esc(p.minimum) + '</b></span></div></div>';
      }).join('') +
      tabbar('explore') + '</div>';
  }
  function detailScreen() {
    var m = metrics(feat.port, 36), b = metrics(feat.bench, 36);
    return '<div class="scr">' +
      '<div class="a-bk"><span class="a-ic">' + ICON.back + '</span><span class="a-tag">Sample figures</span></div>' +
      '<div style="display:flex;align-items:center;gap:1em">' + av(feat) + '<div><div class="a-title">' + esc(feat.name) + '</div></div></div>' +
      '<div class="a-sub">' + esc(feat.group) + ', ' + esc(feat.risk.toLowerCase()) + ' risk, ' + feat.holdings.length + ' stocks</div>' +
      '<div class="a-ret"><b class="up">' + pct(m.ann) + '</b><span>a year over 3Y, vs ' + pct(b.ann) + ' for ' + esc(feat.benchmark) + '</span></div>' +
      '<div class="a-chart">' + sparkSVG(rel(feat.port, 36), { bench: rel(feat.bench, 36), color: '#0B1B34', fillColor: '#3B6BF0', fillOp: .16, sw: 2.2 }) + '</div>' +
      '<div class="a-leg"><span><i></i>Portfolio</span><span><i class="b"></i>' + esc(feat.benchmark) + '</span></div>' +
      '<div class="a-tabs"><span class="on">Holdings</span><span>Sectors</span><span>Why we own them</span></div>' +
      feat.holdings.slice(0, 4).map(function (h) {
        return '<div class="a-item" data-s="' + esc(h.s) + '">' + hAv(h) + '<span class="t"><b>' + esc(h.n) + '</b><small>' + esc(h.sector) + ', ' + h.w.toFixed(1) + '% weight</small></span>' +
          '<span class="r"><b class="mp">—</b><small class="mc flat">&nbsp;</small></span></div>';
      }).join('') + '</div>';
  }
  function ordersScreen() {
    var amt = parseRupees(feat.minimum), n = feat.holdings.length;
    return '<div class="scr">' +
      '<div class="a-bk"><span class="a-ic">' + ICON.back + '</span><span class="a-tag">Illustration</span></div>' +
      '<div class="a-title">Review your orders</div><div class="a-sub">' + esc(feat.name) + ', ' + n + ' buy orders</div>' +
      '<div class="a-sum"><div><span>Amount</span><b>' + esc(feat.minimum) + '</b></div><div><span>Orders</span><b>' + n + ' buys</b></div></div>' +
      '<div class="a-sec" style="margin-top:1.2em"><b>Basket</b><span style="color:var(--ink-3);font-weight:500">' + n + ' stocks</span></div>' +
      feat.holdings.slice(0, 3).map(function (h) {
        return '<div class="a-item">' + hAv(h) + '<span class="t"><b>' + esc(h.n) + '</b><small>Buy, ' + h.w.toFixed(1) + '% of amount</small></span><span class="r"><b>' + rupees(amt * h.w / 100) + '</b></span></div>';
      }).join('') +
      '<div class="a-sub" style="text-align:center;margin-top:.3em">and ' + (n - 3) + ' more</div>' +
      '<div class="a-via">' + ICON.shield + '<span><b>Placed via Dhankirti Wealth</b><small>Shares go to your own demat account</small></span></div>' +
      '<div class="a-cta">Approve ' + n + ' orders</div></div>';
  }
  function rebalanceScreen() {
    var hs = feat.holdings, ch = [{ h: hs[0], k: 'trim', from: hs[0].w, to: hs[0].w - 1 }, { h: hs[5], k: 'add', from: hs[5].w, to: hs[5].w + 0.5 }, { h: hs[11], k: 'add', from: hs[11].w, to: hs[11].w + 0.5 }];
    return '<div class="scr">' +
      '<div class="a-bk"><span class="a-ic">' + ICON.back + '</span><span class="a-tag">Sample</span></div>' +
      '<div class="a-title">Rebalance ready</div><div class="a-sub">' + esc(feat.name) + ', 3 changes</div>' +
      '<div class="a-note"><b>Why now</b><p>The quarterly review found three holdings away from their target weights. Each change below comes with its reason.</p></div>' +
      '<div class="a-sec"><b>Changes</b></div>' +
      ch.map(function (c) {
        return '<div class="a-item">' + hAv(c.h) + '<span class="t"><b>' + esc(c.h.n) + '</b><span class="a-kind ' + (c.k === 'add' ? 'k-add' : 'k-trim') + '">' + (c.k === 'add' ? 'ADD' : 'TRIM') + '</span> <small style="display:inline">Back to its target weight</small></span>' +
          '<span class="r a-mv"><i>' + c.from.toFixed(1) + '%</i> → ' + c.to.toFixed(1) + '%</span></div>';
      }).join('') +
      '<div class="a-via" style="margin-top:auto">' + ICON.shield + '<span><b>Nothing changes until you approve</b><small>Orders go out via Dhankirti Wealth</small></span></div>' +
      '<div class="a-cta">Review and approve</div></div>';
  }

  var heroScreen = $('#heroScreen'), appScreens = $('#appScreens'), appScr = [];
  function buildScreens() {
    heroScreen.innerHTML = statusBar() + homeScreen();
    appScreens.innerHTML = statusBar() + exploreScreen() + detailScreen() + ordersScreen() + rebalanceScreen();
    appScr = $$('.scr', appScreens);
    appScr[0].classList.add('on');
    setPhoneTime();
  }
  var phoneTimeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
  var lastPT = '';
  function setPhoneTime() {
    var t = phoneTimeFmt.format(new Date()).replace(/\s?[ap]\.?m\.?$/i, '');
    if (t === lastPT) return; lastPT = t;
    $$('.ph-time').forEach(function (b) { b.textContent = t; });
  }

  // Partner dashboard inside the browser frame (sample clients, fictional names)
  function buildDash() {
    var side = [['Overview', 1], ['Clients'], ['Portfolios'], ['Rebalances'], ['Reports'], ['Settings']];
    var clients = [['Asha Mehta', 'AM', '#2F4FB5', feat.name, 2465000, 0], ['Rohan Iyer', 'RI', '#2E8F8C', 'Emerging Leaders', 1810000, 1], ['Sneha Kapoor', 'SK', '#B98A35', 'Steady Income', 1290000, 0], ['Nikhil Desai', 'ND', '#6E5AA8', feat.name, 3120000, 1], ['Kavya Rao', 'KR', '#C2667A', 'Digital India', 960000, 0]];
    var bars = PF.list.map(function (p, i) { return { p: p, w: [34, 21, 16, 12, 10, 7][i] || 5 }; });
    $('#dash').innerHTML =
      '<div class="br-bar"><i></i><i></i><i></i><span class="br-url"><svg viewBox="0 0 12 12"><rect x="2.5" y="5" width="7" height="5" rx="1.2" fill="#6A7488"/><path d="M4 5V4a2 2 0 014 0v1" fill="none" stroke="#6A7488" stroke-width="1.2"/></svg>partners.zeon (concept)</span></div>' +
      '<div class="dsh"><div class="dsh-side"><div class="lg">' + ICON.zmark + 'Zeon</div>' +
      side.map(function (s) { return '<span class="' + (s[1] ? 'on' : '') + '"><svg viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' + s[0] + '</span>'; }).join('') + '</div>' +
      '<div class="dsh-main"><div class="dsh-top"><b>Overview</b><span class="a-tag">Sample data</span><span class="sp"><i></i><em>Add client</em></span></div>' +
      '<div class="dsh-kpis">' +
        '<div class="dsh-kpi"><span>Clients</span><b>128</b><small class="up">+6 this month</small></div>' +
        '<div class="dsh-kpi"><span>Assets on Zeon</span><b>₹42.6 Cr</b><small class="flat">Across 6 portfolios</small></div>' +
        '<div class="dsh-kpi"><span>Rebalances pending</span><b>9</b><small style="color:#8C6519">Need client approval</small></div>' +
        '<div class="dsh-kpi"><span>Orders this month</span><b>1,204</b><small class="flat">via Dhankirti Wealth</small></div>' +
      '</div><div class="dsh-row"><div class="dsh-card"><h4>Clients <small>Sorted by value</small></h4><table class="dsh-t"><thead><tr><th>Client</th><th>Portfolio</th><th>Value</th><th>Status</th></tr></thead><tbody>' +
        clients.map(function (c) { return '<tr><td><span class="nm"><i style="background:' + c[2] + '">' + c[1] + '</i>' + c[0] + '</span></td><td>' + esc(c[3]) + '</td><td>' + rupees(c[4]) + '</td><td><span class="st ' + (c[5] ? 'st-p">Rebalance due' : 'st-ok">Up to date') + '</span></td></tr>'; }).join('') +
      '</tbody></table></div><div class="dsh-card"><h4>Assets by portfolio <small>Share of total</small></h4>' +
        '<div style="display:flex;flex-direction:column;gap:1em;margin-top:1.2em">' + bars.map(function (b) {
          return '<div><div style="display:flex;justify-content:space-between;font-size:1.05em"><span>' + esc(b.p.name) + '</span><b>' + b.w + '%</b></div><div style="height:.7em;border-radius:1em;background:var(--soft-2);margin-top:.4em;overflow:hidden"><div style="height:100%;width:' + (b.w / 34 * 100) + '%;background:' + b.p.color + ';border-radius:1em"></div></div></div>';
        }).join('') + '</div></div></div></div></div>';
  }

  // Donut of the featured portfolio's sample sector mix
  function arc(cx, cy, r, a0, a1) {
    var p0 = [cx + r * Math.sin(a0), cy - r * Math.cos(a0)], p1 = [cx + r * Math.sin(a1), cy - r * Math.cos(a1)];
    return 'M' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + 'A' + r + ' ' + r + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2);
  }
  var ringPaths = [];
  function buildRing() {
    var el = $('#ringArt'); if (!el) return;
    var parts = feat.sectors, tot = parts.reduce(function (s, x) { return s + x.w; }, 0), a = 0, s = '<svg viewBox="0 0 200 200" aria-hidden="true">';
    s += '<circle cx="100" cy="100" r="74" fill="none" stroke="rgba(140,101,25,.12)" stroke-width="22"/>';
    parts.forEach(function (x) {
      var span = x.w / tot * Math.PI * 2, g = .045;
      s += '<path class="rg" d="' + arc(100, 100, 74, a + g / 2, a + span - g / 2) + '" fill="none" stroke="' + x.color + '" stroke-width="22" pathLength="100"/>';
      a += span;
    });
    s += '<text x="100" y="98" text-anchor="middle" font-size="30" font-weight="700" fill="#0A1322" letter-spacing="-1.2">' + feat.holdings.length + '</text>' +
      '<text x="100" y="120" text-anchor="middle" font-size="12" fill="#6A7488">holdings, sample</text></svg>';
    el.innerHTML = s;
    ringPaths = $$('.rg', el);
  }

  // Live bits on the mockups: market chip by the hero phone, the market tile, and prices on the detail screen.
  var fMkt = $('#fMkt'), fMktI = $('#fMktI'), fMktT = $('#fMktT'), fMktS = $('#fMktS'), tileQ = $('#tileQ'), tileQs = $('#tileQs'), mockKey = '';
  function updateMock(s) {
    var live = s.state === 'live', nifty = null;
    if (quotes && quotes.list) quotes.list.forEach(function (q) { if (q.s === '^NSEI') nifty = q; });
    var key = s.state + (nifty ? nifty.price.toFixed(2) : '');
    if (key === mockKey) return; mockKey = key;
    fMktI.classList.toggle('is-live', live); fMktI.classList.toggle('is-pre', s.state === 'preopen');
    fMktT.textContent = 'Nifty 50' + (nifty ? ' ' + nf2.format(nifty.price) : '');
    fMktS.innerHTML = live ? (nifty ? '<span class="' + dir(nifty.change) + '">' + pct(nifty.changePct || 0, 2) + '</span> today, ' + (quotes.simulated ? 'demo' : 'live') : 'Market open') :
      s.state === 'preopen' ? 'Pre-open session' : 'Market closed' + (nifty ? ', last close' : '');
    tileQ.textContent = 'Nifty 50' + (nifty ? ' ' + nf2.format(nifty.price) : '');
    tileQs.innerHTML = live ? (nifty ? '<span class="' + dir(nifty.change) + '">' + pct(nifty.changePct || 0, 2) + '</span> today, ' + (quotes.simulated ? 'simulated for the demo' : 'from the live feed') : 'Market open') :
      'Market closed' + (nifty ? ', showing the last close' : '');
    $('#tileDot').style.background = live ? '#0E9F6A' : '#6A7488';
  }
  var mockPxAt = 0;
  function loadMockPrices() {
    if (Date.now() - mockPxAt < 20000) return; mockPxAt = Date.now();
    var hs = feat.holdings.slice(0, 4);
    fetchQuotes(hs.map(function (h) { return h.s; })).then(function (d) {
      hs.forEach(function (h) {
        var q = d.by[h.s], row = appScreens.querySelector('.a-item[data-s="' + h.s + '"]'); if (!row || !q) return;
        $('.mp', row).textContent = '₹' + nf2.format(q.price);
        var c = $('.mc', row); c.className = 'mc ' + dir(q.changePct); c.textContent = pct(q.changePct || 0, 2);
      });
    }).catch(function () {});
  }

  /* ================= scroll engine ================= */
  var vh = window.innerHeight, vw = window.innerWidth;
  function prog(el) { var r = el.getBoundingClientRect(), d = r.height - vh; return d > 0 ? clamp(-r.top / d, 0, 1) : (r.top < 0 ? 1 : 0); }
  function visible(el) { var r = el.getBoundingClientRect(); return r.bottom > -50 && r.top < vh + 50; }
  function tf(el, y, s, o) { el.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)' + (s != null && s !== 1 ? ' scale(' + s.toFixed(4) + ')' : ''); if (o != null) el.style.opacity = o.toFixed(3); }

  // Hero: the phone and the cards around it drift at different speeds.
  var hero = $('#hero'), heroDev = $('#heroDevice'), heroCopy = $('#heroCopy'), heroPhone = $('#heroPhone'), floats = [[$('#fMkt'), -.2], [$('#fReb'), -.34], [$('#fOrd'), -.1]];
  var wideMQ = window.matchMedia('(min-width:960px)');
  function heroFrame() {
    if (!visible(hero)) return;
    if (!wideMQ.matches) {
      // Phones and tablets: the parallax plays inside the navy stage, which clips it, so nothing reaches the text.
      if (heroCopy.style.opacity) { heroCopy.style.translate = ''; heroCopy.style.opacity = ''; }
      var r = heroDev.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      if (sda) return; // CSS scroll timeline drives it on the compositor.
      var t = clamp((vh - r.top) / (vh + r.height), 0, 1);
      var e = ease(clamp((vh - r.top - 60) / (r.height * .7), 0, 1));
      heroPhone.style.translate = '0 ' + (t * 40).toFixed(1) + 'px';
      heroPhone.style.rotate = ((1 - e) * -3).toFixed(2) + 'deg';
      floats[0][0].style.translate = '-50% ' + (t * 16).toFixed(1) + 'px';
      floats[1][0].style.translate = ((1 - e) * 80).toFixed(1) + 'px ' + (-t * 64).toFixed(1) + 'px';
      floats[1][0].style.opacity = e.toFixed(3);
      var e2 = ease(clamp((vh - r.top - 160) / (r.height * .7), 0, 1));
      floats[2][0].style.translate = (-(1 - e2) * 80).toFixed(1) + 'px ' + (-t * 34).toFixed(1) + 'px';
      floats[2][0].style.opacity = e2.toFixed(3);
      return;
    }
    if (heroPhone.style.rotate) {
      heroPhone.style.rotate = '';
      floats.forEach(function (f) { f[0].style.opacity = ''; });
    }
    var y = Math.max(0, window.pageYOffset), k = Math.min(y, vh);
    heroPhone.style.translate = '0 ' + (k * .1).toFixed(1) + 'px';
    floats.forEach(function (f) { f[0].style.translate = '0 ' + (k * f[1]).toFixed(1) + 'px'; });
    var c = clamp(k / (vh * .8), 0, 1);
    heroCopy.style.translate = '0 ' + (k * .18).toFixed(1) + 'px';
    heroCopy.style.opacity = (1 - c * .9).toFixed(3);
  }
  // Intro: the phone rises and the cards pop in one after another.
  function heroIntro() {
    if (reduce || !heroPhone.animate) return;
    var els = [heroPhone].concat(floats.map(function (f) { return f[0]; }));
    els.forEach(function (el, i) {
      el.animate(i ? [{ opacity: 0, transform: 'translateY(18px) scale(.92)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 0, transform: 'translateY(60px) rotate(-3deg)' }, { opacity: 1, transform: 'none' }],
        { duration: i ? 700 : 1100, delay: i ? 500 + i * 160 : 80, easing: 'cubic-bezier(.2,.7,.1,1)', fill: 'backwards' });
    });
    heroCopy.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,.7,.1,1)', fill: 'backwards' });
  }

  // Product scene: the screen and caption follow scroll progress.
  var appSec = $('#app'), appPhone = $('#appPhone'), caps = $$('.acap'), dots = $$('#appDots b'), appIdx = 0;
  function setScreen(i) {
    if (i === appIdx) return; appIdx = i;
    appScr.forEach(function (s, j) { s.classList.toggle('on', j === i); s.classList.toggle('past', j < i); });
    caps.forEach(function (c, j) { c.classList.toggle('on', j === i); });
    if (i === 1) loadMockPrices();
  }
  function appFrame() {
    var r = appSec.getBoundingClientRect();
    if (r.bottom < -50 || r.top > vh + 50) return;
    var p = prog(appSec), q = seg(p, .02, .96) * 4;
    setScreen(Math.min(3, Math.floor(q)));
    dots.forEach(function (d, i) { d.style.transform = 'scaleX(' + clamp(q - i, 0, 1).toFixed(3) + ')'; });
    if (io) return;
    var e = ease(clamp((vh - r.top) / vh, 0, 1));
    appPhone.style.transform = 'translate3d(0,' + ((1 - e) * 90).toFixed(1) + 'px,0) rotate(' + ((1 - e) * 4).toFixed(2) + 'deg)';
  }

  // Partner dashboard: tilted back as it arrives, flat once in view.
  var dashTilt = $('#dashTilt');
  function dashFrame() {
    if (io || !visible(dashTilt)) return;
    var r = dashTilt.getBoundingClientRect(), t = ease(clamp((vh - r.top) / (vh * .75), 0, 1));
    dashTilt.style.transform = 'rotateX(' + ((1 - t) * (wideMQ.matches ? 24 : 10)).toFixed(2) + 'deg) scale(' + (.86 + .14 * t).toFixed(4) + ') translate3d(0,' + ((1 - t) * 40).toFixed(1) + 'px,0)';
  }

  // The ring draws itself as it comes into view.
  function ringFrame() {
    if (io || !ringPaths.length) return;
    var r = ringPaths[0].ownerSVGElement.getBoundingClientRect();
    if (r.bottom < -50 || r.top > vh + 50) return;
    var t = ease(clamp((vh - r.top) / (vh * .6), 0, 1));
    ringPaths.forEach(function (p) { p.style.strokeDasharray = (100 * t).toFixed(2) + ' 100'; });
  }

  var rises = [];
  function collectRises() { rises = $$('[data-rise]'); }
  function riseFrame() {
    if (io) return;
    rises.forEach(function (el) {
      if (el.offsetParent === null) return;
      var r = el.getBoundingClientRect();
      if (r.top > vh + 40 || r.bottom < -40) return;
      var t = ease(clamp((vh - r.top) / (vh * .3), 0, 1));
      tf(el, (1 - t) * 40, .975 + .025 * t, .3 + .7 * t);
    });
  }

  var nav = $('#nav'), lastY = window.pageYOffset, ticking = false;
  function navFrame() {
    var y = window.pageYOffset;
    nav.classList.toggle('scrolled', y > 8);
    if (!root.classList.contains('menu-open')) {
      if (y > lastY + 6 && y > 300) nav.classList.add('hide');
      else if (y < lastY - 6 || y < 300) nav.classList.remove('hide');
    }
    lastY = y;
  }
  // Phones: reveals are class toggles with CSS transitions, so scrolling never waits on script.
  var sda = !reduce && window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'), io = false, ioObs = null;
  if (sda) root.classList.add('sda');
  function setIO() {
    var want = !reduce && !wideMQ.matches && 'IntersectionObserver' in window;
    if (want === io) return;
    io = want; root.classList.toggle('io', io);
    var els = rises.concat([dashTilt, appPhone, $('#ringArt')]).filter(Boolean);
    els.forEach(function (el) { el.style.transform = ''; el.style.opacity = ''; });
    ringPaths.forEach(function (p) { p.style.strokeDasharray = ''; });
    if (ioObs) { ioObs.disconnect(); ioObs = null; }
    if (!io) { els.forEach(function (el) { el.classList.remove('in'); }); return; }
    ioObs = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); ioObs.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { if (!el.classList.contains('in')) ioObs.observe(el); });
  }
  wideMQ.addEventListener && wideMQ.addEventListener('change', function () { setIO(); onScroll(); });
  function frame() {
    ticking = false;
    navFrame();
    if (reduce) return;
    heroFrame(); appFrame(); dashFrame(); ringFrame(); riseFrame();
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  var rzT = null;
  window.addEventListener('resize', function () {
    var w = window.innerWidth, h = window.innerHeight;
    // Phones change innerHeight as the address bar hides; only redraw on real size changes.
    if (w !== vw || Math.abs(h - vh) > 120) {
      vw = w; vh = h;
      clearTimeout(rzT); rzT = setTimeout(function () { drawCards(); if (sheet.open && current) drawSheetChart(false); onScroll(); }, 150);
    } else vh = h;
    onScroll();
  });

  // Reduced motion: no scroll effects; the product scene steps through its screens when its dots are tapped.
  function finalStates() {
    ringPaths.forEach(function (p) { p.style.strokeDasharray = 'none'; });
    dots.forEach(function (d, i) { d.style.transform = 'scaleX(' + (i === 0 ? 1 : 0) + ')'; });
    var dw = $('#appDots'); dw.removeAttribute('aria-hidden');
    dots.forEach(function (d, i) {
      var b = d.parentNode; b.setAttribute('role', 'button'); b.tabIndex = 0; b.setAttribute('aria-label', 'Show screen ' + (i + 1)); b.style.cursor = 'pointer'; b.style.height = '8px';
      var go = function () { setScreen(i); dots.forEach(function (x, j) { x.style.transform = 'scaleX(' + (j === i ? 1 : 0) + ')'; }); };
      b.addEventListener('click', go); b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  /* ================= menu ================= */
  var menuBtn = $('#menuBtn');
  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open); menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
  }
  menuBtn.addEventListener('click', function () { setMenu(!root.classList.contains('menu-open')); });
  $$('#drawer a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('menu-open')) setMenu(false); });

  /* ================= market status + ticker ================= */
  function status() {
    var s = M.status(new Date());
    if (demo === 'live') { var pp = M.istParts(); s = { state: 'live', closesAt: null, progress: clamp((pp.min - 555) / 375, 0.05, 0.95), demo: true }; }
    else if (demo === 'closed') { var no = M.nextOpen(new Date()); s = { state: 'closed', reason: 'Demo', nextOpenAt: no ? no.at : null, progress: 0, demo: true }; }
    return s;
  }
  function untilText(ms) {
    var m = Math.max(0, Math.round(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60;
    return d ? d + 'd ' + h + 'h' : h ? h + 'h ' + mm + 'm' : mm + 'm';
  }
  function openText(at, short) {
    if (!at) return 'Next session to be announced';
    var same = M.istParts(at).iso === M.istParts().iso;
    return 'Opens ' + (same ? 'today' : dayFmt.format(at)) + ', ' + hmFmt.format(at) + (short ? '' : ' IST');
  }
  var quotes = null, quoteErr = false, poll = null, lastState = null, tickerKey = '';
  var sim = null;
  function simulated() {
    if (!sim) sim = CFG.ticker.map(function (x, i) { var base = [24000, 80000, 52000, 1400, 1700, 1300, 1500, 3500, 1600, 800, 450, 3600, 1800, 1100, 2400][i] || 1000; return { s: x.s, n: x.n, prev: base, price: base * (1 + (Math.random() - .5) * .02) }; });
    sim.forEach(function (q) { q.price *= 1 + (Math.random() - .5) * .0016; });
    return { simulated: true, asOf: new Date(), list: sim.map(function (q) { var c = q.price - q.prev; return { s: q.s, n: q.n, price: q.price, change: c, changePct: c / q.prev * 100 }; }) };
  }
  function refreshQuotes() {
    if (demo === 'live') { quotes = simulated(); quoteErr = false; render(true); return; }
    fetchQuotes(CFG.ticker.map(function (x) { return x.s; })).then(function (d) {
      var list = CFG.ticker.filter(function (x) { return d.by[x.s]; }).map(function (x) { var q = d.by[x.s]; return { s: x.s, n: x.n, price: q.price, change: q.change, changePct: q.changePct }; });
      if (!list.length) throw new Error('empty');
      quotes = { list: list, asOf: d.asOf ? new Date(d.asOf) : new Date() }; quoteErr = false;
      loadMockPrices();
    }).catch(function () { quoteErr = true; if (quotes) quotes.stale = true; }).then(function () { render(true); });
  }
  function startPoll(ms) { stopPoll(); refreshQuotes(); poll = setInterval(refreshQuotes, ms); }
  function stopPoll() { clearInterval(poll); poll = null; }

  var tkState = $('#tkState'), tkLabel = $('#tkLabel'), tkRun = $('#tkRun'), tkClock = $('#tkClock');
  function setTicker(html, moving, key) {
    if (key === tickerKey) return; tickerKey = key;
    tkRun.classList.remove('moving');
    tkRun.innerHTML = moving ? html + html : html;
    if (moving) { var w = tkRun.scrollWidth / 2; tkRun.style.setProperty('--dur', Math.max(24, w / 60) + 's'); void tkRun.offsetWidth; tkRun.classList.add('moving'); }
  }
  function quoteItems() {
    return quotes.list.map(function (q) {
      return '<span class="q"><b>' + esc(q.n) + '</b><span class="p">' + nf2.format(q.price) + '</span><span class="c ' + dir(q.change) + '">' + (typeof q.changePct === 'number' ? pct(q.changePct, 2) : '') + '</span></span>';
    }).join('');
  }
  var narrow = window.matchMedia('(max-width:560px)');
  function renderTicker(s) {
    tkState.classList.toggle('is-live', s.state === 'live');
    tkState.classList.toggle('is-pre', s.state === 'preopen');
    if (s.state === 'live') {
      tkLabel.textContent = quotes && quotes.simulated ? 'Live, simulated' : 'Live';
      if (quotes && quotes.list.length) setTicker(quoteItems(), true, 'q' + quotes.asOf.getTime() + (quotes.stale ? 's' : ''));
      else if (quoteErr) setTicker('<div class="tk-msg"><strong>Market open</strong><span>Live prices unavailable right now</span></div>', false, 'err');
      else setTicker('<div class="tk-msg"><span>Loading prices</span></div>', false, 'load');
      return;
    }
    if (s.state === 'preopen') {
      tkLabel.textContent = 'Pre-open';
      setTicker('<div class="tk-msg"><strong>Pre-open session</strong><span>Trading starts at 09:15 IST</span></div>', false, 'pre');
      return;
    }
    tkLabel.textContent = 'Closed';
    var why = s.reason && s.reason !== 'Demo' ? s.reason : '';
    var msg = '<strong>Stock market closed</strong>' + (why && !narrow.matches ? '<span>' + esc(why) + '</span>' : '') + '<span>' + esc(openText(s.nextOpenAt, narrow.matches)) + '</span>';
    setTicker('<div class="tk-msg">' + msg + '</div>', false, 'c' + msg);
  }

  var mkState = $('#mkState'), mkLabel = $('#mkLabel'), mkClock = $('#mkClock'), mkBig = $('#mkBig'), mkSub = $('#mkSub'), sessFill = $('#sessFill'), idx = $('#idx');
  function renderPanel(s) {
    mkState.classList.toggle('is-live', s.state === 'live');
    mkState.classList.toggle('is-pre', s.state === 'preopen');
    var now = new Date();
    if (s.state === 'live') {
      mkLabel.textContent = s.demo ? 'Open (demo)' : 'Open';
      mkBig.textContent = 'Trading now';
      mkSub.textContent = s.closesAt ? 'Closes at ' + hmFmt.format(s.closesAt) + ' IST, in ' + untilText(s.closesAt - now) : 'Normal trading session';
    } else if (s.state === 'preopen') {
      mkLabel.textContent = 'Pre-open'; mkBig.textContent = 'Opening soon'; mkSub.textContent = 'Normal trading starts at 09:15 IST';
    } else {
      mkLabel.textContent = 'Closed';
      mkBig.textContent = s.nextOpenAt ? 'Opens in ' + untilText(s.nextOpenAt - now) : 'Closed';
      mkSub.textContent = (s.reason && s.reason !== 'Demo' ? s.reason + '. ' : '') + openText(s.nextOpenAt);
    }
    sessFill.style.transform = 'scaleX(' + (s.state === 'live' ? (s.progress || 0) : 0) + ')';
    if (quotes && quotes.list.length) {
      var live = s.state === 'live';
      idx.innerHTML = quotes.list.slice(0, 3).map(function (q) {
        return '<div class="idx-row"><span>' + esc(q.n) + (live ? '' : ', last close') + '</span><span><strong>' + nf2.format(q.price) + '</strong><em class="' + dir(q.change) + '">' + pct(q.changePct || 0, 2) + '</em></span></div>';
      }).join('');
    }
    if (quotes && quotes.simulated) $('#idxNote').textContent = 'Demo mode: these prices are simulated, not real.';
  }
  function renderHols() {
    var list = M.upcomingHolidays ? M.upcomingHolidays(new Date(), 4) : [];
    $('#hols').innerHTML = list.length ? list.map(function (h) { return '<li><span>' + esc(h.name) + '</span><span>' + holFmt.format(new Date(h.date + 'T00:00:00Z')) + '</span></li>'; }).join('')
      : '<li><span>No more holidays on the loaded calendar</span><span></span></li>';
  }
  function render(fromQuotes) {
    var s = status();
    if (s.state !== lastState) {
      lastState = s.state;
      if (s.state === 'live') startPoll(demo === 'live' ? 4000 : CFG.pollMs);
      else { stopPoll(); if (!quotes) refreshQuotes(); }
    }
    renderTicker(s); renderPanel(s); updateMock(s);
  }
  function tick() {
    var t = timeFmt.format(new Date()) + ' IST';
    tkClock.textContent = t; mkClock.textContent = t; setPhoneTime();
    render(false);
  }


  /* ================= boot ================= */
  buildGrid();
  buildScreens(); buildDash(); buildRing();
  collectRises();
  renderHols();
  tick(); setInterval(tick, 1000);
  narrow.addEventListener && narrow.addEventListener('change', function () { tickerKey = ''; render(); });
  if (reduce) finalStates();
  setIO(); frame(); heroIntro();
  setTimeout(loadMockPrices, 1500);
  RM.addEventListener && RM.addEventListener('change', function () { location.reload(); });
  var m0 = /^#p=([a-z]+)$/.exec(location.hash);
  if (m0 && byId(m0[1])) openSheet(m0[1], true);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { drawCards(); onScroll(); });
})();
