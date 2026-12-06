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
    var tag = doc.createElement('span'); tag.className = 'tag'; tag.textContent = 'Sample'; tag.style.cssText = 'position:absolute;right:0;top:0';
    if (opt.tag !== false) box.appendChild(tag);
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

  // Featured card (scene 2)
  var feat = byId(PF.featured), featChart = null, featCard = $('#featCard');
  function buildFeatured() {
    var m = metrics(feat.port, 36);
    featCard.innerHTML = '<div class="pc-head"><div><h3>' + esc(feat.name) + '</h3><div class="pc-sub">' + esc(feat.group) + ', ' + esc(feat.risk.toLowerCase()) + ' risk</div></div><span class="tag">Sample</span></div>' +
      '<div class="chartbox" id="featChart"></div>' +
      '<div class="legend"><span><i></i>' + esc(feat.name) + '</span><span><i class="b"></i>' + esc(feat.benchmark) + '</span></div>' +
      statsHTML(m, feat, true) +
      '<div class="alloc">' + stripHTML(feat) + legendHTML(feat, 4) + '</div>';
    featChart = chart($('#featChart'), feat, 36, { axes: false, tag: false });
    var c1 = $('#capOne'); if (c1) c1.textContent = feat.name + ' holds ' + feat.holdings.length + ' of India’s largest businesses, each chosen for a long record of growing earnings.';
    featCard.addEventListener('click', function () { openSheet(feat.id); });
    featCard.style.cursor = 'pointer';
  }

  // Grid of cards
  var grid = $('#grid'), filters = $('#filters'), cardCharts = [];
  function buildGrid() {
    filters.innerHTML = PF.groups.map(function (g, i) { return '<button class="chip" aria-pressed="' + (i === 0) + '" data-g="' + esc(g) + '">' + esc(g) + '</button>'; }).join('');
    grid.innerHTML = PF.list.map(function (p) {
      var m = metrics(p.port, 36);
      return '<a class="card" href="#p=' + p.id + '" data-id="' + p.id + '" data-g="' + esc(p.group) + '" data-rise style="text-decoration:none;color:inherit">' +
        '<div class="pc-head"><div><h3>' + esc(p.name) + '</h3><div class="pc-sub">' + esc(p.line) + '</div></div></div>' +
        '<div class="chartbox" data-chart="' + p.id + '"></div>' +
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

  /* ================= market visuals ================= */
  // Each background is built from Zeon's own world: a session chart in the hero,
  // allocation rings behind the featured portfolio, an order book between the
  // featured and the grid, and a day's session tape before the markets panel.
  // Every SVG is drawn at the real pixel size of its box and rebuilt on resize.
  function sized(el) { var r = el.getBoundingClientRect(); return { W: Math.max(320, Math.round(r.width || window.innerWidth)), H: Math.max(480, Math.round(r.height || window.innerHeight)) }; }
  function layer(el, cls) {
    var d = doc.createElement('div'); d.className = 'ly' + (cls ? ' ' + cls : '');
    el.appendChild(d); return d;
  }
  function svgIn(d, W, H) { var s = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' }); d.appendChild(s); return s; }
  function grad(svg, id, x2, y2, stops) {
    var defs = svg.querySelector('defs') || svg.appendChild(svgEl('defs', {}));
    var g = svgEl('linearGradient', { id: id, x1: 0, y1: 0, x2: x2, y2: y2 });
    stops.forEach(function (s) { g.appendChild(svgEl('stop', { offset: s[0], 'stop-color': s[1], 'stop-opacity': s[2] == null ? 1 : s[2] })); });
    defs.appendChild(g); return 'url(#' + id + ')';
  }
  var SESSION = ['09:15', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '15:30'];
  function sessX(i, W, padL, padR) { // minutes since 09:15 mapped to x
    var t = SESSION[i].split(':'), m = (+t[0]) * 60 + (+t[1]) - 555;
    return padL + m / 375 * (W - padL - padR);
  }
  function walk(seed, n, drift, vol) {
    var r = rng(seed), c = 100, out = [];
    for (var i = 0; i < n; i++) {
      var o = c; c = o * (1 + drift + gauss(r) * vol);
      out.push({ o: o, c: c, h: Math.max(o, c) * (1 + r() * vol * .7), l: Math.min(o, c) * (1 - r() * vol * .7), v: .3 + r() * .7 + Math.abs(c - o) / o / vol * .25 });
    }
    return out;
  }
  function smooth(arr, k) { var e = arr[0], out = []; arr.forEach(function (v) { e = e + (v - e) * k; out.push(e); }); return out; }
  function pathOf(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); }
  function stepped(pts) { var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1); for (var i = 1; i < pts.length; i++) d += 'H' + pts[i][0].toFixed(1) + 'V' + pts[i][1].toFixed(1); return d; }

  /* --- hero: a trading session in four layers --- */
  var heroScape = { el: $('#heroScape'), drawn: false };
  function buildHero() {
    var S = heroScape, el = S.el; el.innerHTML = '';
    var z = sized(el), W = z.W, H = z.H, narrowScr = W < 700;
    var n = narrowScr ? 34 : 66, padL = narrowScr ? 14 : 40, padR = narrowScr ? 14 : 40;
    var top = H * (narrowScr ? .64 : .6), bot = H * (narrowScr ? .9 : .88);
    var cs = walk(20261, n, .0024, .011);
    var lo = Infinity, hi = -Infinity; cs.forEach(function (k) { lo = Math.min(lo, k.l); hi = Math.max(hi, k.h); });
    var X = function (i) { return padL + (i + .5) / n * (W - padL - padR); };
    var Y = function (v) { return bot - (v - lo) / (hi - lo) * (bot - top); };
    var bw = Math.max(2, (W - padL - padR) / n * .56);

    // 1. terminal grid: a fine dot matrix with the session's hours along the bottom
    var g = svgIn(S.grid = layer(el), W, H), step = narrowScr ? 22 : 28;
    var dots = '';
    for (var gy = H * .32; gy < H * .93; gy += step) for (var gx = (W % step) / 2; gx < W; gx += step) dots += 'M' + gx.toFixed(1) + ' ' + gy.toFixed(1) + 'h.01';
    g.appendChild(svgEl('path', { d: dots, stroke: 'rgba(214,224,240,.16)', 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
    g.appendChild(svgEl('line', { x1: 0, x2: W, y1: H * .93, y2: H * .93, stroke: 'rgba(214,224,240,.12)', 'stroke-width': 1 }));
    SESSION.forEach(function (t, i) {
      if (narrowScr && (i % 2 || i === 6) && i !== SESSION.length - 1) return;
      var x = sessX(i, W, padL, padR);
      g.appendChild(svgEl('line', { x1: x, x2: x, y1: H * .93, y2: H * .93 + 5, stroke: 'rgba(214,224,240,.3)', 'stroke-width': 1 }));
      var tx = svgEl('text', { x: x, y: H * .93 + 19, 'text-anchor': i === 0 ? 'start' : i === SESSION.length - 1 ? 'end' : 'middle', fill: 'rgba(214,224,240,.34)', 'font-size': 10, 'font-family': 'IBM Plex Sans, system-ui, sans-serif', 'letter-spacing': '.12em' });
      tx.textContent = t; g.appendChild(tx);
    });

    // 2. a second, quieter instrument far behind
    var v = svgIn(S.vol = layer(el), W, H), gw = smooth(walk(777, n, .0012, .009).map(function (k) { return k.c; }), .35);
    var glo = Math.min.apply(null, gw), ghi = Math.max.apply(null, gw);
    v.appendChild(svgEl('path', { d: pathOf(gw.map(function (q, i) { return [X(i), top - H * .06 + (1 - (q - glo) / (ghi - glo)) * (bot - top) * .8]; })), fill: 'none', stroke: 'rgba(157,180,230,.22)', 'stroke-width': 1, 'stroke-dasharray': '2 4' }));

    // 3. candles
    var c = svgIn(S.candles = layer(el), W, H);
    cs.forEach(function (k, i) {
      var up = k.c >= k.o, col = 'rgba(200,214,240,' + (up ? .34 : .22) + ')', x = X(i);
      c.appendChild(svgEl('line', { x1: x, x2: x, y1: Y(k.h).toFixed(1), y2: Y(k.l).toFixed(1), stroke: col, 'stroke-width': 1 }));
      var y1 = Y(Math.max(k.o, k.c)), y2 = Y(Math.min(k.o, k.c));
      c.appendChild(svgEl('rect', { x: (x - bw / 2).toFixed(1), y: y1.toFixed(1), width: bw.toFixed(1), height: Math.max(1.2, y2 - y1).toFixed(1), rx: 1, fill: up ? 'rgba(14,29,54,.6)' : 'rgba(200,214,240,.16)', stroke: col, 'stroke-width': 1 }));
    });

    // 4. the price line, nearest and brightest; it draws in once on load
    var lsv = svgIn(S.line = layer(el), W, H);
    var closes = smooth(cs.map(function (k) { return k.c; }), .45);
    var pts = closes.map(function (v_, i) { return [X(i), Y(v_) - H * .035]; });
    var stroke = grad(lsv, 'hl' + (++gradN), 1, 0, [['0', '#C9A35A', .15], ['.35', '#D9B46A', .9], ['1', '#F6E2B0']]);
    var fill = grad(lsv, 'ha' + (++gradN), 0, 1, [['0', '#E2BC72', .16], ['.6', '#E2BC72', .03], ['1', '#E2BC72', 0]]);
    var fid = 'hb' + (++gradN), flt = svgEl('filter', { id: fid, x: '-10%', y: '-50%', width: '120%', height: '200%' });
    flt.appendChild(svgEl('feGaussianBlur', { stdDeviation: narrowScr ? 5 : 8 }));
    lsv.querySelector('defs').appendChild(flt);
    var d = pathOf(pts);
    S.area = lsv.appendChild(svgEl('path', { d: d + 'L' + pts[pts.length - 1][0].toFixed(1) + ' ' + (H * 1.5).toFixed(0) + 'L' + pts[0][0].toFixed(1) + ' ' + (H * 1.5).toFixed(0) + 'Z', fill: fill }));
    S.glow = lsv.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'rgba(240,206,140,.55)', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', filter: 'url(#' + fid + ')' }));
    S.path = lsv.appendChild(svgEl('path', { d: d, fill: 'none', stroke: stroke, 'stroke-width': narrowScr ? 1.6 : 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    var e = pts[pts.length - 1];
    S.dot = svgEl('g', {});
    S.dot.appendChild(svgEl('line', { x1: e[0], x2: W, y1: e[1], y2: e[1], stroke: 'rgba(246,226,176,.35)', 'stroke-dasharray': '1 4' }));
    S.dot.appendChild(svgEl('circle', { cx: e[0], cy: e[1], r: 8, fill: 'rgba(246,226,176,.3)', 'class': 'pulse' }));
    S.dot.appendChild(svgEl('circle', { cx: e[0], cy: e[1], r: 3.5, fill: '#FBEBC4' }));
    lsv.appendChild(S.dot);
    S.len = S.path.getTotalLength ? S.path.getTotalLength() : 2000;
    [S.path, S.glow].forEach(function (p) { p.style.strokeDasharray = S.len; });
    S.grid.style.transformOrigin = S.vol.style.transformOrigin = S.candles.style.transformOrigin = S.line.style.transformOrigin = '80% 85%';
    heroDraw(S.drawn || reduce ? 1 : 0);
  }
  function heroDraw(t) {
    var S = heroScape;
    [S.path, S.glow].forEach(function (p) { p.style.strokeDashoffset = (S.len * (1 - t)).toFixed(1); });
    S.area.style.opacity = ease(seg(t, .5, 1)).toFixed(3);
    S.dot.style.opacity = t >= .98 ? 1 : 0;
  }
  function heroIntro() {
    if (reduce || heroScape.drawn) return;
    var t0 = performance.now();
    (function f(t) { var k = ease(clamp((t - t0) / 2200, 0, 1)); heroDraw(k); if (k < 1) requestAnimationFrame(f); else heroScape.drawn = true; })(t0);
  }

  /* --- featured: allocation rings from the featured portfolio's sample weights --- */
  var ringScape = { el: $('#ringScape') };
  function arc(cx, cy, r, a0, a1) {
    var p0 = [cx + r * Math.sin(a0), cy - r * Math.cos(a0)], p1 = [cx + r * Math.sin(a1), cy - r * Math.cos(a1)];
    return 'M' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + 'A' + r + ' ' + r + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1);
  }
  function donut(svg, cx, cy, r, parts, sw, gap, op) {
    var a = 0, tot = parts.reduce(function (s, x) { return s + x.w; }, 0);
    parts.forEach(function (x) {
      var span = x.w / tot * Math.PI * 2, g_ = Math.min(gap, span * .3);
      svg.appendChild(svgEl('path', { d: arc(cx, cy, r, a + g_ / 2, a + span - g_ / 2), fill: 'none', stroke: x.color, 'stroke-width': sw, 'stroke-opacity': op, 'stroke-linecap': 'butt' }));
      a += span;
    });
  }
  function buildRings() {
    var S = ringScape, el = S.el; el.innerHTML = '';
    var z = sized(el), W = z.W, H = z.H, wide = W >= 900;
    var cx = wide ? W * .7 : W * .5, cy = wide ? H * .54 : H * .56, R = wide ? Math.min(H * .4, W * .26) : Math.min(W * .62, H * .36);
    var secColor = {}; feat.sectors.forEach(function (s) { secColor[s.name] = s.color; });
    S.rings = [];
    function ring(fn) { var d = layer(el); d.style.transformOrigin = cx.toFixed(0) + 'px ' + cy.toFixed(0) + 'px'; fn(svgIn(d, W, H)); S.rings.push(d); }
    ring(function (s) { // tick dial
      var d_ = '', D = '';
      for (var i = 0; i < 180; i++) {
        var a = i / 180 * Math.PI * 2, r1 = R * 1.2, r2 = r1 + (i % 15 ? 5 : 12);
        var seg_ = 'M' + (cx + r1 * Math.sin(a)).toFixed(1) + ' ' + (cy - r1 * Math.cos(a)).toFixed(1) + 'L' + (cx + r2 * Math.sin(a)).toFixed(1) + ' ' + (cy - r2 * Math.cos(a)).toFixed(1);
        if (i % 15) d_ += seg_; else D += seg_;
      }
      s.appendChild(svgEl('path', { d: d_, stroke: 'rgba(214,224,240,.1)', 'stroke-width': 1 }));
      s.appendChild(svgEl('path', { d: D, stroke: 'rgba(226,188,114,.45)', 'stroke-width': 1 }));
    });
    var mono = feat.sectors.map(function (x, i) { return { w: x.w, color: i === 0 ? '#E2BC72' : 'rgba(214,224,240,' + (.42 - i * .035).toFixed(2) + ')' }; });
    ring(function (s) { donut(s, cx, cy, R, mono, wide ? 4 : 3, .05, 1); });
    ring(function (s) { donut(s, cx, cy, R * .86, feat.holdings.map(function (h, i) { return { w: h.w, color: 'rgba(214,224,240,' + (i % 2 ? .1 : .18) + ')' }; }), wide ? 10 : 8, .025, 1); });
    ring(function (s) {
      s.appendChild(svgEl('circle', { cx: cx, cy: cy, r: R * .62, fill: 'none', stroke: 'rgba(214,224,240,.12)', 'stroke-dasharray': '1 6', 'stroke-linecap': 'round', 'stroke-width': 2 }));
      s.appendChild(svgEl('circle', { cx: cx, cy: cy, r: R * 1.36, fill: 'none', stroke: 'rgba(214,224,240,.06)', 'stroke-width': 1 }));
    });
  }

  /* --- bands --- */
  var bandScapes = [];
  function buildDepth(el) {
    el.innerHTML = '';
    var z = sized(el), W = z.W, H = z.H, mid = W / 2, r = rng(7781), S = { el: el, ls: [] };
    // far: the order book's ladder, size bars only
    var far = layer(el), s0 = svgIn(far, W, H), rowH = W < 700 ? 18 : 22;
    for (var y = H * .42; y < H; y += rowH) {
      var lb = (.15 + r() * .75) * mid * .9, la = (.15 + r() * .75) * mid * .9;
      s0.appendChild(svgEl('rect', { x: (mid - 6 - lb).toFixed(1), y: y.toFixed(1), width: lb.toFixed(1), height: rowH - 6, rx: 2, fill: 'rgba(157,180,230,.06)' }));
      s0.appendChild(svgEl('rect', { x: (mid + 6).toFixed(1), y: y.toFixed(1), width: la.toFixed(1), height: rowH - 6, rx: 2, fill: 'rgba(226,188,114,.05)' }));
    }
    S.ls.push({ el: far, k: .5 });
    // two depth curves, cumulative size growing away from the mid price
    function depthLayer(seed, hMax, base, opB, opA, k) {
      var d = layer(el), s = svgIn(d, W, H), rr = rng(seed), steps = W < 700 ? 14 : 24, bid = [], ask = [], cb = 0, ca = 0;
      for (var i = 0; i <= steps; i++) { cb += .4 + rr() * 1.2; ca += .4 + rr() * 1.2; bid.push(cb); ask.push(ca); }
      var mx = Math.max(cb, ca), sp = W * .012;
      var bp = bid.map(function (v_, i) { return [mid - sp - i / steps * (mid - sp), base - v_ / mx * hMax]; });
      var ap = ask.map(function (v_, i) { return [mid + sp + i / steps * (mid - sp), base - v_ / mx * hMax]; });
      var bd = stepped(bp), ad = stepped(ap);
      s.appendChild(svgEl('path', { d: bd + 'V' + H + 'H' + (mid - sp) + 'Z', fill: 'rgba(157,180,230,' + opB + ')' }));
      s.appendChild(svgEl('path', { d: ad + 'V' + H + 'H' + (mid + sp) + 'Z', fill: 'rgba(226,188,114,' + opA + ')' }));
      s.appendChild(svgEl('path', { d: bd, fill: 'none', stroke: 'rgba(190,206,240,.5)', 'stroke-width': 1 }));
      s.appendChild(svgEl('path', { d: ad, fill: 'none', stroke: 'rgba(240,206,140,.5)', 'stroke-width': 1 }));
      S.ls.push({ el: d, k: k });
    }
    depthLayer(31, H * .46, H * .9, .07, .06, .34);
    depthLayer(57, H * .34, H * .96, .12, .1, .18);
    // nearest: the paper the portfolios sit on, shaped like the book
    var near = layer(el), sn = svgIn(near, W, H), rr = rng(91), steps = W < 700 ? 10 : 18, pts = [], i;
    var cum = 0, side = [];
    for (i = 0; i <= steps; i++) { cum += .4 + rr() * 1.1; side.push(cum); }
    var base = H, hMax = H * .3, mnH = H * .1, sp = W * .012;
    var L = side.map(function (v_, j) { return [mid - sp - j / steps * (mid - sp), base - mnH - v_ / cum * hMax]; }).reverse();
    var Rr = side.map(function (v_, j) { return [mid + sp + j / steps * (mid - sp), base - mnH - v_ / cum * hMax * .92]; });
    var dPaper = 'M0 ' + H + 'V' + L[0][1].toFixed(1);
    for (i = 1; i < L.length; i++) dPaper += 'H' + L[i][0].toFixed(1) + 'V' + L[i][1].toFixed(1);
    dPaper += 'H' + (mid - sp).toFixed(1) + 'V' + (base - mnH).toFixed(1) + 'H' + (mid + sp).toFixed(1) + 'V' + Rr[0][1].toFixed(1);
    for (i = 1; i < Rr.length; i++) dPaper += 'H' + Rr[i][0].toFixed(1) + 'V' + Rr[i][1].toFixed(1);
    dPaper += 'H' + W + 'V' + H + 'Z';
    sn.appendChild(svgEl('path', { d: dPaper, fill: '#F2F4F6' }));
    // mid price marker
    var my = base - mnH;
    sn.appendChild(svgEl('line', { x1: mid, x2: mid, y1: my - H * .22, y2: my, stroke: '#E2BC72', 'stroke-width': 1, 'stroke-dasharray': '1 4' }));
    sn.appendChild(svgEl('circle', { cx: mid, cy: my - H * .22, r: 10, fill: 'rgba(217,164,65,.35)', 'class': 'pulse' }));
    sn.appendChild(svgEl('circle', { cx: mid, cy: my - H * .22, r: 4.5, fill: '#D9A441' }));
    var lab = svgEl('text', { x: mid, y: my - H * .22 - 16, 'text-anchor': 'middle', fill: 'rgba(242,244,246,.7)', 'font-size': 11, 'font-family': 'IBM Plex Sans, system-ui, sans-serif', 'letter-spacing': '.08em' });
    lab.textContent = 'BID  ·  ASK'; sn.appendChild(lab);
    S.ls.push({ el: near, k: 0 });
    return S;
  }
  function buildSession(el) {
    el.innerHTML = '';
    var z = sized(el), W = z.W, H = z.H, S = { el: el, ls: [], tapes: [] }, narrowScr = W < 700;
    var padL = narrowScr ? 16 : 48, padR = padL;
    // far: faint intraday lines of several stocks
    var far = layer(el), s0 = svgIn(far, W, H);
    [401, 409, 433].forEach(function (seed, j) {
      var w_ = walk(seed, 75, .0003 * (j - 1), .004).map(function (k) { return k.c; }), lo = Math.min.apply(null, w_), hi = Math.max.apply(null, w_);
      var pts = w_.map(function (v_, i) { return [i / 74 * W, H * (.5 + j * .06) + (1 - (v_ - lo) / (hi - lo)) * H * .16]; });
      s0.appendChild(svgEl('path', { d: pathOf(pts), fill: 'none', stroke: 'rgba(22,42,75,' + (.1 - j * .02) + ')', 'stroke-width': 1.5 }));
    });
    S.ls.push({ el: far, k: .42 });
    // tapes
    [H * .47, H * .535].forEach(function (y, j) {
      var t = doc.createElement('div'); t.className = 'tape'; t.style.top = y.toFixed(0) + 'px';
      el.appendChild(t); S.tapes.push({ el: t, dir: j ? 1 : -1 });
    });
    fillTapes(S);
    // nearest: the day's line; everything under it is the navy markets section
    var near = layer(el), sn = svgIn(near, W, H);
    var w_ = smooth(walk(1215, 76, .0006, .0045).map(function (k) { return k.c; }), .5), lo = Math.min.apply(null, w_), hi = Math.max.apply(null, w_);
    var pts = w_.map(function (v_, i) { return [i / 75 * W, H * .66 + (1 - (v_ - lo) / (hi - lo)) * H * .14]; });
    var d = pathOf(pts);
    sn.appendChild(svgEl('path', { d: d + 'L' + W + ' ' + H + 'L0 ' + H + 'Z', fill: '#0E1D36' }));
    sn.appendChild(svgEl('path', { d: d, fill: 'none', stroke: '#D9A441', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    SESSION.forEach(function (t, i) {
      if (narrowScr && (i % 2 || i === 6) && i !== SESSION.length - 1) return;
      var x = sessX(i, W, padL, padR), tx = svgEl('text', { x: x, y: H - 22, 'text-anchor': i === 0 ? 'start' : i === SESSION.length - 1 ? 'end' : 'middle', fill: 'rgba(214,224,240,.4)', 'font-size': 10.5, 'font-family': 'IBM Plex Sans, system-ui, sans-serif', 'letter-spacing': '.04em' });
      tx.textContent = t; sn.appendChild(tx);
      sn.appendChild(svgEl('line', { x1: x, x2: x, y1: H - 40, y2: H - 34, stroke: 'rgba(214,224,240,.3)' }));
    });
    S.ls.push({ el: near, k: 0 });
    return S;
  }
  function tapeHTML() {
    var items;
    if (quotes && quotes.list && quotes.list.length && !quotes.simulated) {
      items = quotes.list.map(function (q) { return '<span><b>' + esc(q.n) + '</b>' + nf2.format(q.price) + ' <em class="' + dir(q.change) + '">' + pct(q.changePct || 0, 2) + '</em></span>'; });
    } else items = CFG.ticker.map(function (t) { return '<span><b>' + esc(t.n) + '</b></span>'; });
    var once = items.join('');
    return once + once + once;
  }
  function fillTapes(S) { S.tapes.forEach(function (t, j) { t.el.innerHTML = tapeHTML(); t.el.style.left = j ? '-60%' : '-10%'; }); }

  function buildScapes() {
    buildHero(); buildRings();
    bandScapes = $$('.band [data-scape]').map(function (el) { return el.getAttribute('data-scape') === 'depth' ? buildDepth(el) : buildSession(el); });
  }

  /* --- how it works: an order's path, scroll-driven --- */
  var FLOW = [
    { n: 'You', icon: 'M-5 6c0-4 2.5-6 5-6s5 2 5 6M0-1.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6' },
    { n: 'Zeon', icon: 'M-5-5h10L-5 5h10' },
    { n: 'Dhankirti', icon: 'M-6 6h12M-5 3V-2M0 3V-2M5 3V-2M-6-3L0-7l6 4' },
    { n: 'NSE / BSE', icon: 'M-6 5h12M-4 5V1M0 5V-3M4 5V-6' },
    { n: 'Your demat', icon: 'M-6-4h12v9h-12zM-6-1h12M-1 2h2' }
  ];
  var FLOW_ON = [[0, 1], [0, 1, 2], [2, 3, 4], [1, 0]];
  var FLOW_PATH = [[0, 1], [1, 2], [2, 3, 4], [1, 0]];
  var flowBox = $('#flow'), flowNodes = [], flowWires = [], flowPk = null, FX = [];
  function buildFlow() {
    if (!flowBox) return;
    var W = 360, H = 76, cy = 26;
    var s = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true', focusable: 'false' });
    FX = FLOW.map(function (_, i) { return 26 + i * (W - 52) / (FLOW.length - 1); });
    for (var i = 0; i < FLOW.length - 1; i++) flowWires.push(s.appendChild(svgEl('line', { 'class': 'wire', x1: FX[i] + 18, x2: FX[i + 1] - 18, y1: cy, y2: cy })));
    FLOW.forEach(function (f, i) {
      var g = svgEl('g', { 'class': 'fn', transform: 'translate(' + FX[i] + ' ' + cy + ')' });
      g.appendChild(svgEl('circle', { r: 17 }));
      g.appendChild(svgEl('path', { d: f.icon }));
      var t = svgEl('text', { y: 36, 'text-anchor': 'middle' }); t.textContent = f.n; g.appendChild(t);
      s.appendChild(g); flowNodes.push(g);
    });
    flowPk = s.appendChild(svgEl('circle', { 'class': 'pk', r: 4, cx: FX[0], cy: cy }));
    flowBox.appendChild(s);
    flowStep(0, 0);
  }
  function flowStep(a, t) {
    if (!flowPk) return;
    flowNodes.forEach(function (g, i) { g.classList.toggle('on', FLOW_ON[a].indexOf(i) >= 0); });
    var path = FLOW_PATH[a];
    flowWires.forEach(function (w, i) {
      var on = false; for (var j = 0; j < path.length - 1; j++) if (Math.min(path[j], path[j + 1]) === i) on = true;
      w.classList.toggle('on', on);
    });
    var legs = path.length - 1, u = ease(clamp(t, 0, 1)) * legs, k = Math.min(legs - 1, Math.floor(u)), f = u - k;
    var x = FX[path[k]] + (FX[path[k + 1]] - FX[path[k]]) * f;
    flowPk.setAttribute('cx', x.toFixed(1));
    flowPk.style.opacity = (t > .02 && t < .98) ? 1 : 0;
  }

  /* ================= scroll engine ================= */
  var vh = window.innerHeight, vw = window.innerWidth;
  function prog(el) { var r = el.getBoundingClientRect(), d = r.height - vh; return d > 0 ? clamp(-r.top / d, 0, 1) : (r.top < 0 ? 1 : 0); }
  function visible(el) { var r = el.getBoundingClientRect(); return r.bottom > -50 && r.top < vh + 50; }
  function tf(el, y, s, o) { el.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)' + (s != null && s !== 1 ? ' scale(' + s.toFixed(4) + ')' : ''); if (o != null) el.style.opacity = o.toFixed(3); }

  var hero = $('#hero'), heroCopy = $('#heroCopy'), heroAfter = $('#heroAfter'), cue = $('#cue');
  // Split the after-text into words for the scroll-lit statement
  var afterP = $('#heroAfterText'), words = [];
  afterP.innerHTML = afterP.textContent.split(' ').map(function (w) { return '<span class="w">' + esc(w) + '</span>'; }).join(' ');
  words = $$('.w', afterP);
  function heroFrame() {
    if (!visible(hero)) return;
    var p = prog(hero), H = vh;
    var S = heroScape, k = ease(seg(p, 0, .75)), dim = 1 - .55 * seg(p, .52, .68);
    if (S.grid) {
      S.grid.style.transform = 'translate3d(0,' + (p * H * .05).toFixed(1) + 'px,0)';
      S.vol.style.transform = 'translate3d(' + (-k * vw * .02).toFixed(1) + 'px,' + (-k * H * .04).toFixed(1) + 'px,0)';
      S.candles.style.transform = 'translate3d(' + (-k * vw * .04).toFixed(1) + 'px,' + (-k * H * .14).toFixed(1) + 'px,0) scale(' + (1 + k * .06).toFixed(4) + ')';
      S.line.style.transform = 'translate3d(' + (-k * vw * .07).toFixed(1) + 'px,' + (-k * H * .26).toFixed(1) + 'px,0) scale(' + (1 + k * .16).toFixed(4) + ')';
      S.el.style.opacity = dim.toFixed(3);
    }
    var c = seg(p, 0, .34);
    tf(heroCopy, -c * H * .28, 1 - c * .06, 1 - ease(c));
    heroCopy.style.visibility = c >= 1 ? 'hidden' : '';
    cue.style.opacity = (1 - seg(p, 0, .06)).toFixed(2);
    var a = seg(p, .6, .7);
    heroAfter.style.opacity = a.toFixed(3);
    tf(heroAfter.firstElementChild, (1 - a) * 30, 1);
    var lit = seg(p, .66, .96) * words.length;
    words.forEach(function (w, i) { w.classList.toggle('lit', i < lit); });
  }

  var featured = $('#featured'), caps = $$('.cap'), featStrip = null, featStats = null;
  function featFrame() {
    if (!visible(featured)) return;
    var p = prog(featured);
    var e = ease(seg(p, 0, .14));
    tf(featCard, (1 - e) * 70, .94 + .06 * e, e);
    setDraw(featChart, ease(seg(p, .14, .46)));
    if (!featStrip) { featStrip = $$('.strip i', featCard); featStats = $$('.stat b[data-v]', featCard); }
    var s = seg(p, .48, .74);
    featStrip.forEach(function (seg_, i) { var t = clamp(s * featStrip.length - i, 0, 1); seg_.style.transform = 'scaleX(' + ease(t).toFixed(3) + ')'; });
    var n = ease(seg(p, .14, .46));
    featStats.forEach(function (b) { var v = +b.getAttribute('data-v'); b.textContent = b.getAttribute('data-s') ? pct(v * n) : (v * n).toFixed(1) + '%'; });
    if (ringScape.rings) {
      var rs = [12, 38, -64, 22], sc = .86 + .14 * e + .06 * p;
      ringScape.rings.forEach(function (d, i) { d.style.transform = 'rotate(' + (p * rs[i]).toFixed(2) + 'deg) scale(' + (sc + i * .012 * p).toFixed(4) + ')'; d.style.opacity = e.toFixed(3); });
    }
    var ci = p < .3 ? 0 : p < .58 ? 1 : 2;
    caps.forEach(function (c, i) { c.classList.toggle('on', i === ci); });
  }

  var how = $('#how'), steps = $$('.step'), railFill = $('#railFill');
  function howFrame() {
    if (!visible(how)) return;
    var p = prog(how), a = Math.min(3, Math.floor(seg(p, .05, .92) * 4));
    steps.forEach(function (s, i) { s.classList.toggle('on', i === a); s.classList.toggle('done', i < a); });
    railFill.style.transform = 'scaleY(' + seg(p, .05, .92).toFixed(3) + ')';
    var q = seg(p, .05, .92) * 4; flowStep(a, (q - a) * 1.15);
  }

  var bands = $$('.band');
  function bandFrame() {
    bands.forEach(function (b, bi) {
      if (!visible(b)) return;
      var r = b.getBoundingClientRect(), t = clamp((vh - r.top) / (vh + r.height), 0, 1), c = t - .5;
      var S = bandScapes[bi]; if (!S) return;
      S.ls.forEach(function (l) { l.el.style.transform = 'translate3d(0,' + (c * vh * l.k).toFixed(1) + 'px,0)'; });
      if (S.tapes) S.tapes.forEach(function (tp) { tp.el.style.transform = 'translate3d(' + (tp.dir * c * vw * .5).toFixed(1) + 'px,' + (c * vh * .26).toFixed(1) + 'px,0)'; });
      var copy = b.querySelector('.band-copy');
      tf(copy, c * vh * .35, 1, seg(t, .22, .4) * (1 - seg(t, .62, .78)));
    });
  }

  var rises = [];
  function collectRises() { rises = $$('[data-rise]'); }
  function riseFrame() {
    rises.forEach(function (el) {
      if (el.offsetParent === null) return;
      var r = el.getBoundingClientRect();
      if (r.top > vh + 40 || r.bottom < -40) return;
      var t = ease(clamp((vh - r.top) / (vh * .3), 0, 1));
      tf(el, (1 - t) * 48, .965 + .035 * t, .25 + .75 * t);
    });
  }

  var nav = $('#nav'), lastY = window.pageYOffset, ticking = false;
  function navFrame() {
    var y = window.pageYOffset;
    if (!root.classList.contains('menu-open')) {
      if (y > lastY + 6 && y > 240) nav.classList.add('hide');
      else if (y < lastY - 6 || y < 240) nav.classList.remove('hide');
    }
    lastY = y;
  }
  function frame() {
    ticking = false;
    navFrame();
    if (reduce) return;
    heroFrame(); featFrame(); howFrame(); bandFrame(); riseFrame();
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  var rzT = null;
  window.addEventListener('resize', function () {
    var w = window.innerWidth, h = window.innerHeight;
    // Phones change innerHeight as the address bar hides; only redraw on real size changes.
    if (w !== vw || Math.abs(h - vh) > 120) {
      vw = w; vh = h;
      clearTimeout(rzT); rzT = setTimeout(function () { buildScapes(); featChart = chart($('#featChart'), feat, 36, { axes: false, tag: false }); drawCards(); if (sheet.open && current) drawSheetChart(false); onScroll(); }, 150);
    }
    onScroll();
  });

  function finalStates() {
    setDraw(featChart, 1);
    $$('.strip i', featCard).forEach(function (s) { s.style.transform = 'none'; });
    $$('.step').forEach(function (s) { s.classList.add('on'); });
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
      bandScapes.forEach(function (S) { if (S.tapes) fillTapes(S); });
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
    renderTicker(s); renderPanel(s);
  }
  function tick() {
    var t = timeFmt.format(new Date()) + ' IST';
    tkClock.textContent = t; mkClock.textContent = t;
    render(false);
  }

  /* ================= boot ================= */
  buildFeatured();
  buildGrid();
  buildScapes(); buildFlow();
  collectRises();
  renderHols();
  tick(); setInterval(tick, 1000);
  narrow.addEventListener && narrow.addEventListener('change', function () { tickerKey = ''; render(); });
  if (reduce) finalStates(); else { setDraw(featChart, 0); $$('.strip i', featCard).forEach(function (s) { s.style.transform = 'scaleX(0)'; }); }
  frame(); heroIntro();
  RM.addEventListener && RM.addEventListener('change', function () { location.reload(); });
  var m0 = /^#p=([a-z]+)$/.exec(location.hash);
  if (m0 && byId(m0[1])) openSheet(m0[1], true);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { featChart = chart($('#featChart'), feat, 36, { axes: false, tag: false }); if (!reduce) { featFrame(); } else setDraw(featChart, 1); drawCards(); });
})();
