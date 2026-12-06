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

  /* ================= landscapes ================= */
  // Layered ridges drawn from seeded noise. far -> near; the nearest layer
  // carries the colour of the section it fades into.
  var PALETTES = {
    dawn: { sky: 'linear-gradient(180deg,#1B2E55 0%,#3E5486 30%,#8C8FB2 56%,#E9B98C 76%,#F6D7A8 88%)',
      sun: { top: '58%', size: 'min(34vw,240px)', core: '#FFE9C2', glow: 'rgba(255,205,140,.55)' },
      layers: [
        { c: '#9A9CC0', haze: '#D9B9A6', base: .70, amp: .17, oct: 5, seed: 3, rise: .10, sway: 8 },
        { c: '#6E7AA8', haze: '#B59EA8', base: .76, amp: .15, oct: 5, seed: 7, rise: .22, sway: 12 },
        { c: '#4A5A8C', haze: '#7F7F9E', base: .82, amp: .13, oct: 4, seed: 12, rise: .40, sway: 16 },
        { c: '#2A3A66', haze: '#4E5A80', base: .88, amp: .12, oct: 4, seed: 19, rise: .65, sway: 22 },
        { c: '#0E1D36', base: .95, amp: .11, oct: 4, seed: 29, rise: 1.0, sway: 30, solid: true }
      ] },
    morning: { sky: 'linear-gradient(180deg,#0E1D36 0%,#1E3460 22%,#5E77A6 48%,#BFC9DA 72%,#E9E2D6 86%)',
      sun: { top: '50%', size: 'min(26vw,180px)', core: '#FFF3DC', glow: 'rgba(255,236,200,.5)' },
      layers: [
        { c: '#7D8EB4', haze: '#C9CFDD', base: .66, amp: .14, oct: 5, seed: 41, k: .55 },
        { c: '#A2AFCB', haze: '#DADFE8', base: .74, amp: .13, oct: 5, seed: 43, k: .38 },
        { c: '#C6CEDD', haze: '#E7EAF0', base: .82, amp: .11, oct: 4, seed: 47, k: .22 },
        { c: '#F2F4F6', base: .90, amp: .10, oct: 4, seed: 53, k: 0, solid: true }
      ] },
    dusk: { sky: 'linear-gradient(180deg,#F2F4F6 0%,#F1E3D3 24%,#EBC3A0 46%,#C99393 64%,#8A7E9E 80%)',
      sun: { top: '52%', size: 'min(30vw,210px)', core: '#FFE2B0', glow: 'rgba(255,196,130,.55)' },
      layers: [
        { c: '#9C8AA6', haze: '#D7B3A8', base: .66, amp: .15, oct: 5, seed: 61, k: .55 },
        { c: '#6C6A92', haze: '#A795A6', base: .74, amp: .14, oct: 5, seed: 67, k: .38 },
        { c: '#3B4673', haze: '#6A6C8E', base: .82, amp: .12, oct: 4, seed: 71, k: .22 },
        { c: '#0E1D36', base: .90, amp: .10, oct: 4, seed: 79, k: 0, solid: true }
      ] }
  };
  function ridge(L) {
    var r = rng(L.seed * 97 + 5), W = 1600, step = 8, pts = [], o, i, x;
    var ph = [], fr = [];
    for (o = 0; o < L.oct; o++) { ph.push(r() * Math.PI * 2); fr.push(Math.pow(2.03, o) * (1.2 + r() * .6)); }
    // value noise lattice for crisp ridgelines
    var lat = []; for (i = 0; i < 260; i++) lat.push(r());
    function vn(x) { var xi = Math.floor(x), t = x - xi; t = t * t * (3 - 2 * t); return lat[xi % 260] * (1 - t) + lat[(xi + 1) % 260] * t; }
    for (x = 0; x <= W; x += step) {
      var u = x / W, h = 0, a = 1, s = 0;
      for (o = 0; o < L.oct; o++) { h += a * (0.55 * Math.sin(u * fr[o] * Math.PI * 2 + ph[o]) * .5 + .5 * vn(u * fr[o] * 6 + o * 31)); s += a; a *= .52; }
      h = h / s; h = Math.pow(h, 1.35);
      pts.push(x + ' ' + (1000 * L.base - 1000 * L.amp * h * 1.9).toFixed(1));
    }
    return 'M0 3000L' + pts.join('L') + 'L' + W + ' 3000Z';
  }
  var lands = [];
  function buildLand(el) {
    var P = PALETTES[el.getAttribute('data-palette')]; if (!P) return;
    var sky = doc.createElement('div'); sky.className = 'sky'; sky.style.background = P.sky; el.appendChild(sky);
    var sun = doc.createElement('div'); sun.className = 'sun';
    var core = doc.createElement('i'), glow = doc.createElement('i');
    glow.style.cssText = 'top:' + P.sun.top + ';width:calc(' + P.sun.size + ' * 3.2);height:calc(' + P.sun.size + ' * 3.2);transform:translate(-50%,-50%);background:radial-gradient(circle,' + P.sun.glow + ' 0%,rgba(255,255,255,0) 62%)';
    core.style.cssText = 'top:' + P.sun.top + ';width:' + P.sun.size + ';height:' + P.sun.size + ';transform:translate(-50%,-50%);background:radial-gradient(circle at 50% 45%,#fff 0%,' + P.sun.core + ' 46%,rgba(255,226,176,0) 72%)';
    sun.appendChild(glow); sun.appendChild(core); el.appendChild(sun);
    var layers = P.layers.map(function (L, idx) {
      var d = doc.createElement('div'); d.className = 'layer';
      var svg = svgEl('svg', { viewBox: '0 0 1600 1000', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' });
      var fill = L.c;
      if (!L.solid) {
        var gid = 'lg' + (++gradN), lg = svgEl('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: (1000 * (L.base - L.amp * 1.9)).toFixed(0), y2: (1000 * L.base + 120).toFixed(0) });
        lg.appendChild(svgEl('stop', { offset: '0', 'stop-color': L.c }));
        lg.appendChild(svgEl('stop', { offset: '1', 'stop-color': L.haze }));
        var defs = svgEl('defs', {}); defs.appendChild(lg); svg.appendChild(defs); fill = 'url(#' + gid + ')';
      }
      svg.appendChild(svgEl('path', { d: ridge(L), fill: fill }));
      d.appendChild(svg); el.appendChild(d);
      return { el: d, L: L, i: idx };
    });
    var grain = doc.createElement('div'); grain.className = 'grain'; el.appendChild(grain);
    var land = { el: el, sky: sky, sun: sun, layers: layers, P: P };
    lands.push(land);
    return land;
  }
  var heroLand = buildLand($('#heroLand'));
  var bandLands = $$('.band .land').map(buildLand);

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
    heroLand.sky.style.transform = 'translate3d(0,' + (p * H * .08).toFixed(1) + 'px,0)';
    heroLand.sun.style.transform = 'translate3d(0,' + (p * H * .42).toFixed(1) + 'px,0)';
    heroLand.layers.forEach(function (l) {
      var k = ease(seg(p, 0, .72));
      var x = Math.sin(p * Math.PI) * l.L.sway * (l.i % 2 ? 1 : -1) * (vw / 1400);
      l.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + (-k * H * l.L.rise).toFixed(1) + 'px,0)';
    });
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
    var ci = p < .3 ? 0 : p < .58 ? 1 : 2;
    caps.forEach(function (c, i) { c.classList.toggle('on', i === ci); });
  }

  var how = $('#how'), steps = $$('.step'), railFill = $('#railFill');
  function howFrame() {
    if (!visible(how)) return;
    var p = prog(how), a = Math.min(3, Math.floor(seg(p, .05, .92) * 4));
    steps.forEach(function (s, i) { s.classList.toggle('on', i === a); s.classList.toggle('done', i < a); });
    railFill.style.transform = 'scaleY(' + seg(p, .05, .92).toFixed(3) + ')';
  }

  var bands = $$('.band');
  function bandFrame() {
    bands.forEach(function (b, bi) {
      if (!visible(b)) return;
      var r = b.getBoundingClientRect(), t = clamp((vh - r.top) / (vh + r.height), 0, 1), c = t - .5;
      var L = bandLands[bi];
      L.sky.style.transform = 'translate3d(0,' + (c * vh * .3).toFixed(1) + 'px,0)';
      L.sun.style.transform = 'translate3d(0,' + (c * vh * (bi ? .55 : -.25)).toFixed(1) + 'px,0)';
      L.layers.forEach(function (l) { l.el.style.transform = 'translate3d(0,' + (c * vh * l.L.k).toFixed(1) + 'px,0)'; });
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
      clearTimeout(rzT); rzT = setTimeout(function () { featChart = chart($('#featChart'), feat, 36, { axes: false, tag: false }); drawCards(); if (sheet.open && current) drawSheetChart(false); onScroll(); }, 150);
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
  collectRises();
  renderHols();
  tick(); setInterval(tick, 1000);
  narrow.addEventListener && narrow.addEventListener('change', function () { tickerKey = ''; render(); });
  if (reduce) finalStates(); else { setDraw(featChart, 0); $$('.strip i', featCard).forEach(function (s) { s.style.transform = 'scaleX(0)'; }); }
  frame();
  RM.addEventListener && RM.addEventListener('change', function () { location.reload(); });
  var m0 = /^#p=([a-z]+)$/.exec(location.hash);
  if (m0 && byId(m0[1])) openSheet(m0[1], true);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { featChart = chart($('#featChart'), feat, 36, { axes: false, tag: false }); if (!reduce) { featFrame(); } else setDraw(featChart, 1); drawCards(); });
})();
