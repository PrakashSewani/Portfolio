/*
 * Zeon Capital concept: Indian market session logic.
 *
 * Sources (checked 6 Dec 2026):
 *  - Session times: BSE equity session timings page. Pre-open 09:00-09:15 IST,
 *    continuous trading 09:15-15:30 IST, Monday to Friday. NSE runs the same hours.
 *  - Holidays: NSE circular 212/2025 (NSE/FAOP/71777, 12 Dec 2025) for calendar
 *    year 2026, plus NSE circular 04/2026 (NSE/FAOP/72262, 12 Jan 2026), which
 *    added 15 Jan 2026 for the Maharashtra municipal elections.
 *  - NSE usually publishes the next year's list in mid-December. Add 2027 to
 *    HOLIDAYS (and to COVERED_YEARS) once the circular is out.
 *
 * IST has no daylight saving, so it is always UTC+05:30.
 */
(function (root) {
  'use strict';

  var IST_OFFSET_MIN = 330;
  var PRE_OPEN = 9 * 60;          // 09:00
  var OPEN = 9 * 60 + 15;         // 09:15
  var CLOSE = 15 * 60 + 30;       // 15:30

  // Weekday trading holidays (weekend holidays need no entry).
  var HOLIDAYS = {
    '2026-01-15': 'Municipal Corporation elections (Maharashtra)',
    '2026-01-26': 'Republic Day',
    '2026-03-03': 'Holi',
    '2026-03-26': 'Shri Ram Navami',
    '2026-03-31': 'Shri Mahavir Jayanti',
    '2026-04-03': 'Good Friday',
    '2026-04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
    '2026-05-01': 'Maharashtra Day',
    '2026-05-28': 'Bakri Id',
    '2026-06-26': 'Muharram',
    '2026-09-14': 'Ganesh Chaturthi',
    '2026-10-02': 'Mahatma Gandhi Jayanti',
    '2026-10-20': 'Dussehra',
    '2026-11-10': 'Diwali Balipratipada',
    '2026-11-24': 'Prakash Gurpurb Sri Guru Nanak Dev',
    '2026-12-25': 'Christmas'
  };
  var COVERED_YEARS = [2026];

  // Special sessions on otherwise closed days, e.g. Muhurat trading.
  // { date: 'YYYY-MM-DD', start: 'HH:MM', end: 'HH:MM', label: '...' }
  var SPECIAL_SESSIONS = [];

  // For years whose NSE list isn't loaded yet, at least respect the holidays
  // that fall on the same date every year.
  var FIXED_DATE_HOLIDAYS = {
    '01-26': 'Republic Day', '05-01': 'Maharashtra Day', '08-15': 'Independence Day',
    '10-02': 'Mahatma Gandhi Jayanti', '12-25': 'Christmas'
  };
  function fixedFallback(p) {
    if (COVERED_YEARS.indexOf(p.y) !== -1) return null;
    return FIXED_DATE_HOLIDAYS[p.iso.slice(5)] || null;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // IST calendar parts for a Date (or now).
  function istParts(date) {
    var d = new Date((date ? date.getTime() : Date.now()) + IST_OFFSET_MIN * 60000);
    return {
      y: d.getUTCFullYear(),
      m: d.getUTCMonth() + 1,
      d: d.getUTCDate(),
      dow: d.getUTCDay(),            // 0 = Sunday
      min: d.getUTCHours() * 60 + d.getUTCMinutes(),
      sec: d.getUTCSeconds(),
      iso: d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate())
    };
  }

  // Absolute time of an IST wall-clock moment.
  function istToDate(y, m, d, minutes) {
    return new Date(Date.UTC(y, m - 1, d, 0, minutes) - IST_OFFSET_MIN * 60000);
  }

  function toMin(hhmm) { var p = hhmm.split(':'); return +p[0] * 60 + +p[1]; }

  function specialFor(iso) {
    for (var i = 0; i < SPECIAL_SESSIONS.length; i++) {
      if (SPECIAL_SESSIONS[i].date === iso) return SPECIAL_SESSIONS[i];
    }
    return null;
  }

  // Regular session window for an IST date, or null if closed all day.
  function sessionFor(p) {
    var special = specialFor(p.iso);
    if (special) return { open: toMin(special.start), close: toMin(special.end), preOpen: null, label: special.label };
    if (p.dow === 0 || p.dow === 6) return null;
    if (HOLIDAYS[p.iso]) return null;
    if (fixedFallback(p)) return null;
    return { open: OPEN, close: CLOSE, preOpen: PRE_OPEN, label: 'Normal market' };
  }

  function closedReason(p) {
    if (p.dow === 0 || p.dow === 6) return 'Weekend';
    if (HOLIDAYS[p.iso]) return HOLIDAYS[p.iso];
    return fixedFallback(p);
  }

  // Find the next session that opens strictly after `date`.
  function nextOpen(date) {
    var base = date || new Date();
    for (var i = 0; i < 20; i++) {
      var day = new Date(base.getTime() + i * 86400000);
      var p = istParts(day);
      var s = sessionFor(p);
      if (!s) continue;
      var at = istToDate(p.y, p.m, p.d, s.open);
      if (at.getTime() > base.getTime()) return { at: at, label: s.label };
    }
    return null;
  }

  /*
   * status(date) -> {
   *   state: 'live' | 'preopen' | 'closed',
   *   reason, // why closed (weekend, holiday name, 'Before open', 'After close')
   *   closesAt, nextOpenAt, progress (0..1 through the session), calendarCovered
   * }
   */
  function status(date) {
    var now = date || new Date();
    var p = istParts(now);
    var s = sessionFor(p);
    var covered = COVERED_YEARS.indexOf(p.y) !== -1;
    var out = { state: 'closed', reason: null, closesAt: null, nextOpenAt: null, progress: 0, calendarCovered: covered, session: s ? s.label : null };

    if (s && p.min >= s.open && p.min < s.close) {
      out.state = 'live';
      out.closesAt = istToDate(p.y, p.m, p.d, s.close);
      out.progress = (p.min + p.sec / 60 - s.open) / (s.close - s.open);
      return out;
    }
    if (s && s.preOpen !== null && p.min >= s.preOpen && p.min < s.open) {
      out.state = 'preopen';
      out.reason = 'Pre-open session';
    } else if (s && p.min < s.open) {
      out.reason = 'Before open';
    } else if (s && p.min >= s.close) {
      out.reason = 'After close';
      out.progress = 1;
    } else {
      out.reason = closedReason(p) || 'Closed';
    }
    var n = nextOpen(now);
    out.nextOpenAt = n ? n.at : null;
    return out;
  }

  function upcomingHolidays(date, count) {
    var today = istParts(date || new Date()).iso;
    return Object.keys(HOLIDAYS).filter(function (k) { return k >= today; }).sort()
      .slice(0, count || 3).map(function (k) { return { date: k, name: HOLIDAYS[k] }; });
  }

  var api = {
    status: status, nextOpen: nextOpen, istParts: istParts, upcomingHolidays: upcomingHolidays,
    HOLIDAYS: HOLIDAYS, COVERED_YEARS: COVERED_YEARS, SPECIAL_SESSIONS: SPECIAL_SESSIONS
  };
  root.ZeonMarket = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
