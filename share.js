/* M Naal: turns one day into a short code for a link, and back.
   The code sits after the # in the link, so the browser never sends it to the website. */
var Share = (function (K) {
  'use strict';
  const SITE = 'https://mnaal.github.io/';                                   // change here if the address changes
  const T = ['pirannal', 'kalyanam', 'other'], R = ['star', 'mdate', 'edate'];
  const EN = 'January February March April May June July August September October November December'.split(' ');
  const WD = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
  const ML = { pirannal: 'പിറന്നാൾ', kalyanam: 'കല്യാണം', other: 'വിശേഷം' };
  const int = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);

  /* [version, type, name, rule, month, star, Malayalam day, English month, English day, full date or 0] */
  function encode(r, withYear) {
    const g = r.date != null ? K.fromDayNo(r.date) : null, ed = r.rule === 'edate' && g;
    const full = withYear && r.date != null && !r.noyear ? r.date : 0;
    const a = [1, T.indexOf(r.type), r.name, R.indexOf(r.rule), r.month, r.star, r.rule === 'mdate' ? r.mday : 0, ed ? g.m : 0, ed ? g.d : 0, full];
    const b = new TextEncoder().encode(JSON.stringify(a));
    return 'MN1' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  /* Accepts a code, a link or a whole message. Gives a day, or null. Everything is checked: anyone can write a code. */
  function decode(text) {
    const m = /MN1([\w-]{8,1200})/.exec(String(text || '')); if (!m) return null;
    try {
      const a = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
      if (!Array.isArray(a) || a[0] !== 1) return null;
      const type = T[int(a[1], 0, 2)], rule = R[int(a[3], 0, 2)], name = typeof a[2] === 'string' ? a[2].trim().slice(0, 60) : '';
      const month = int(a[4], 0, 11), star = int(a[5], 0, 26);
      if (!type || !rule || !name || month == null || star == null) return null;
      const d = { type, name, rule, month, star, mday: null, my: null, date: int(a[9], -25567, 47846) || null, manual: true, fixed: false, noyear: false };
      if (rule === 'mdate') { d.mday = int(a[6], 1, 32); if (d.mday == null) return null; if (d.date == null) d.fixed = true; }
      if (rule === 'edate' && d.date == null) {
        const mm = int(a[7], 1, 12), dd = int(a[8], 1, 31); if (!mm || !dd) return null;
        d.date = K.dayNo(2000, mm, dd); if (K.fromDayNo(d.date).m !== mm) return null; d.noyear = true;
      }
      return d;
    } catch (e) { return null; }
  }
  const link = (code) => SITE + 'add/#' + code;
  const now = () => { const t = new Date(); return K.dayNo(t.getFullYear(), t.getMonth() + 1, t.getDate()); };
  const long = (n) => { const x = K.fromDayNo(n); return WD[x.w] + ', ' + x.d + ' ' + EN[x.m - 1] + ' ' + x.y; };
  const rule = (r) => r.rule === 'star' ? K.MONTHS[r.month].ml + ' മാസം, ' + K.STARS[r.star].ml + ' നാൾ' : r.rule === 'mdate' ? K.MONTHS[r.month].ml + ' ' + r.mday : (() => { const x = K.fromDayNo(r.date); return x.d + ' ' + EN[x.m - 1]; })();
  function message(r, withYear, place) {
    const n = K.nextDates(r, now(), 1, place)[0].n, g = r.date != null && !r.noyear ? K.fromDayNo(r.date) : null;
    return r.name + ', ' + ML[r.type] + '\n' + long(n) + '\n' + rule(r) + (withYear && g ? '\nFirst date: ' + g.d + ' ' + EN[g.m - 1] + ' ' + g.y : '') + '\n\nAdd it to M Naal as a yearly reminder:\n' + link(encode(r, withYear));
  }
  return { SITE, ML, encode, decode, link, message, long, rule, now };
})(Kollam);
if (typeof module === 'object' && module.exports) module.exports = Share;
