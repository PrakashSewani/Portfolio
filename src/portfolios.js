/*
  Sample portfolios for the Zeon Capital concept.
  EVERYTHING HERE IS SAMPLE DATA made up for the pitch: names, holdings,
  weights, minimums, rebalance rhythm and the return curves (generated from
  a seed in app.js). The company names are real NSE listings so live prices
  can load; their inclusion and weights are not a recommendation.
  Replace with Zeon's own portfolios and verified performance before launch.
*/
window.ZEON_PORTFOLIOS = (function () {
  var SECTORS = {
    'Financials': '#2F4FB5',
    'Technology': '#2E8F8C',
    'Consumer': '#C9963A',
    'Energy': '#6E5AA8',
    'Industrials': '#7E9A70',
    'Healthcare': '#C2667A',
    'Materials': '#8C97AB',
    'Utilities': '#4F7FC6',
    'Auto': '#A7744B',
    'Telecom': '#3D6B7A'
  };
  function h(s, n, w, sector) { return { s: s, n: n, w: w, sector: sector }; }

  var list = [
    {
      id: 'compounders', name: 'Bharat Compounders', group: 'Large cap', risk: 'Moderate',
      line: 'Large companies with long records of growing earnings.',
      about: 'A core holding built from India’s largest listed businesses. Each one has grown earnings through more than one economic cycle and funds its growth from its own cash.',
      rebalance: 'Quarterly', minimum: '₹5,00,000', benchmark: 'Nifty 50',
      seed: 11, cagr: 0.142, vol: 0.15, bCagr: 0.118, bVol: 0.15,
      holdings: [
        h('HDFCBANK.NS', 'HDFC Bank', 9, 'Financials'), h('ICICIBANK.NS', 'ICICI Bank', 8, 'Financials'),
        h('RELIANCE.NS', 'Reliance Industries', 8, 'Energy'), h('INFY.NS', 'Infosys', 7, 'Technology'),
        h('BHARTIARTL.NS', 'Bharti Airtel', 7, 'Telecom'), h('TCS.NS', 'Tata Consultancy Services', 6, 'Technology'),
        h('LT.NS', 'Larsen & Toubro', 6, 'Industrials'), h('BAJFINANCE.NS', 'Bajaj Finance', 6, 'Financials'),
        h('KOTAKBANK.NS', 'Kotak Mahindra Bank', 5, 'Financials'), h('HINDUNILVR.NS', 'Hindustan Unilever', 5, 'Consumer'),
        h('TITAN.NS', 'Titan Company', 5, 'Consumer'), h('SUNPHARMA.NS', 'Sun Pharmaceutical', 5, 'Healthcare'),
        h('MARUTI.NS', 'Maruti Suzuki', 5, 'Auto'), h('ASIANPAINT.NS', 'Asian Paints', 4, 'Materials'),
        h('NESTLEIND.NS', 'Nestlé India', 4, 'Consumer'), h('ULTRACEMCO.NS', 'UltraTech Cement', 4, 'Materials')
      ]
    },
    {
      id: 'emerging', name: 'Emerging Leaders', group: 'Mid & small cap', risk: 'High',
      line: 'Mid-sized companies that could lead their industries.',
      about: 'Mid-sized businesses with a widening lead in their niche. Prices swing more than in large caps, so this suits money that can stay invested through rough years.',
      rebalance: 'Monthly', minimum: '₹10,00,000', benchmark: 'Nifty Midcap 150',
      seed: 23, cagr: 0.188, vol: 0.22, bCagr: 0.158, bVol: 0.21,
      holdings: [
        h('PERSISTENT.NS', 'Persistent Systems', 9, 'Technology'), h('POLYCAB.NS', 'Polycab India', 9, 'Industrials'),
        h('DIXON.NS', 'Dixon Technologies', 8, 'Industrials'), h('CUMMINSIND.NS', 'Cummins India', 8, 'Industrials'),
        h('COFORGE.NS', 'Coforge', 8, 'Technology'), h('ASTRAL.NS', 'Astral', 7, 'Materials'),
        h('AUBANK.NS', 'AU Small Finance Bank', 7, 'Financials'), h('SUPREMEIND.NS', 'Supreme Industries', 7, 'Materials'),
        h('PIIND.NS', 'PI Industries', 7, 'Materials'), h('VOLTAS.NS', 'Voltas', 6, 'Consumer'),
        h('FEDERALBNK.NS', 'Federal Bank', 6, 'Financials'), h('TATAELXSI.NS', 'Tata Elxsi', 6, 'Technology'),
        h('MPHASIS.NS', 'Mphasis', 6, 'Technology')
      ]
    },
    {
      id: 'income', name: 'Steady Income', group: 'Income', risk: 'Moderate',
      line: 'Cash-rich businesses with a history of paying dividends.',
      about: 'Mature companies that return much of their profit to shareholders. Built for investors who want a portfolio that pays out along the way.',
      rebalance: 'Half-yearly', minimum: '₹5,00,000', benchmark: 'Nifty Dividend Opportunities 50',
      seed: 37, cagr: 0.121, vol: 0.13, bCagr: 0.112, bVol: 0.14,
      holdings: [
        h('ITC.NS', 'ITC', 10, 'Consumer'), h('COALINDIA.NS', 'Coal India', 9, 'Energy'),
        h('POWERGRID.NS', 'Power Grid Corporation', 9, 'Utilities'), h('NTPC.NS', 'NTPC', 9, 'Utilities'),
        h('ONGC.NS', 'Oil & Natural Gas Corporation', 8, 'Energy'), h('HINDUNILVR.NS', 'Hindustan Unilever', 8, 'Consumer'),
        h('INFY.NS', 'Infosys', 8, 'Technology'), h('TCS.NS', 'Tata Consultancy Services', 8, 'Technology'),
        h('HCLTECH.NS', 'HCL Technologies', 8, 'Technology'), h('SBIN.NS', 'State Bank of India', 8, 'Financials'),
        h('BPCL.NS', 'Bharat Petroleum', 7, 'Energy'), h('BAJAJ-AUTO.NS', 'Bajaj Auto', 8, 'Auto')
      ]
    },
    {
      id: 'financials', name: 'Financials Core', group: 'Thematic', risk: 'Moderately high',
      line: 'Banks, lenders and insurers serving a growing credit market.',
      about: 'Concentrated in the businesses that lend to and insure India’s households and companies, from large private banks to specialist lenders.',
      rebalance: 'Quarterly', minimum: '₹7,50,000', benchmark: 'Nifty Financial Services',
      seed: 41, cagr: 0.136, vol: 0.18, bCagr: 0.121, bVol: 0.18,
      holdings: [
        h('HDFCBANK.NS', 'HDFC Bank', 13, 'Financials'), h('ICICIBANK.NS', 'ICICI Bank', 12, 'Financials'),
        h('SBIN.NS', 'State Bank of India', 10, 'Financials'), h('KOTAKBANK.NS', 'Kotak Mahindra Bank', 9, 'Financials'),
        h('AXISBANK.NS', 'Axis Bank', 9, 'Financials'), h('BAJFINANCE.NS', 'Bajaj Finance', 9, 'Financials'),
        h('BAJAJFINSV.NS', 'Bajaj Finserv', 8, 'Financials'), h('HDFCLIFE.NS', 'HDFC Life Insurance', 8, 'Financials'),
        h('SBILIFE.NS', 'SBI Life Insurance', 8, 'Financials'), h('CHOLAFIN.NS', 'Cholamandalam Investment', 7, 'Financials'),
        h('AUBANK.NS', 'AU Small Finance Bank', 7, 'Financials')
      ]
    },
    {
      id: 'digital', name: 'Digital India', group: 'Thematic', risk: 'High',
      line: 'Software, telecom and platforms behind the digital economy.',
      about: 'Companies that build and run India’s digital infrastructure, from IT services exporters to the networks and platforms used every day.',
      rebalance: 'Quarterly', minimum: '₹7,50,000', benchmark: 'Nifty IT',
      seed: 53, cagr: 0.157, vol: 0.2, bCagr: 0.131, bVol: 0.2,
      holdings: [
        h('INFY.NS', 'Infosys', 12, 'Technology'), h('TCS.NS', 'Tata Consultancy Services', 12, 'Technology'),
        h('BHARTIARTL.NS', 'Bharti Airtel', 12, 'Telecom'), h('HCLTECH.NS', 'HCL Technologies', 10, 'Technology'),
        h('PERSISTENT.NS', 'Persistent Systems', 9, 'Technology'), h('NAUKRI.NS', 'Info Edge', 9, 'Technology'),
        h('COFORGE.NS', 'Coforge', 8, 'Technology'), h('LTIM.NS', 'LTIMindtree', 8, 'Technology'),
        h('TECHM.NS', 'Tech Mahindra', 7, 'Technology'), h('TATAELXSI.NS', 'Tata Elxsi', 7, 'Technology'),
        h('DIXON.NS', 'Dixon Technologies', 6, 'Industrials')
      ]
    },
    {
      id: 'consumption', name: 'Rising Consumption', group: 'Thematic', risk: 'Moderately high',
      line: 'Brands and retailers that grow as household incomes rise.',
      about: 'Household names in food, fashion, homes and cars. The portfolio follows what Indian families buy more of as they earn more.',
      rebalance: 'Quarterly', minimum: '₹5,00,000', benchmark: 'Nifty India Consumption',
      seed: 67, cagr: 0.147, vol: 0.16, bCagr: 0.127, bVol: 0.16,
      holdings: [
        h('HINDUNILVR.NS', 'Hindustan Unilever', 11, 'Consumer'), h('ITC.NS', 'ITC', 10, 'Consumer'),
        h('TITAN.NS', 'Titan Company', 10, 'Consumer'), h('TRENT.NS', 'Trent', 9, 'Consumer'),
        h('MARUTI.NS', 'Maruti Suzuki', 9, 'Auto'), h('M&M.NS', 'Mahindra & Mahindra', 9, 'Auto'),
        h('DMART.NS', 'Avenue Supermarts', 9, 'Consumer'), h('ASIANPAINT.NS', 'Asian Paints', 8, 'Materials'),
        h('NESTLEIND.NS', 'Nestlé India', 8, 'Consumer'), h('BRITANNIA.NS', 'Britannia Industries', 8, 'Consumer'),
        h('TATACONSUM.NS', 'Tata Consumer Products', 9, 'Consumer')
      ]
    }
  ];

  // Normalise weights to 100 and work out the sector mix from the holdings.
  list.forEach(function (p) {
    var tot = p.holdings.reduce(function (a, x) { return a + x.w; }, 0);
    p.holdings.forEach(function (x) { x.w = x.w / tot * 100; });
    p.holdings.sort(function (a, b) { return b.w - a.w; });
    var by = {};
    p.holdings.forEach(function (x) { by[x.sector] = (by[x.sector] || 0) + x.w; });
    p.sectors = Object.keys(by).map(function (k) { return { name: k, w: by[k], color: SECTORS[k] || '#8C97AB' }; })
      .sort(function (a, b) { return b.w - a.w; });
  });

  return { list: list, featured: 'compounders', groups: ['All', 'Large cap', 'Mid & small cap', 'Income', 'Thematic'], sectors: SECTORS };
})();
