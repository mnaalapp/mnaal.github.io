/* Kollavarsham engine: Malayalam date, star, tithi, special days, yearly reminders.
   Needs astronomy.min.js (Astronomy Engine, MIT licence). No other dependency.
   A calendar day is a "day number": whole days since 1970-01-01. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./astronomy.min.js'));
  else root.Kollam = factory(root.Astronomy);
})(typeof self !== 'undefined' ? self : this, function (A) {
  'use strict';

  const MONTHS = [
    ['Chingam', 'ചിങ്ങം'], ['Kanni', 'കന്നി'], ['Thulam', 'തുലാം'], ['Vrischikam', 'വൃശ്ചികം'],
    ['Dhanu', 'ധനു'], ['Makaram', 'മകരം'], ['Kumbham', 'കുംഭം'], ['Meenam', 'മീനം'],
    ['Medam', 'മേടം'], ['Edavam', 'ഇടവം'], ['Midhunam', 'മിഥുനം'], ['Karkidakam', 'കർക്കടകം']
  ].map(([en, ml]) => ({ en, ml }));

  const STARS = [
    ['Ashwathi', 'അശ്വതി'], ['Bharani', 'ഭരണി'], ['Karthika', 'കാർത്തിക'], ['Rohini', 'രോഹിണി'],
    ['Makayiram', 'മകയിരം'], ['Thiruvathira', 'തിരുവാതിര'], ['Punartham', 'പുണർതം'], ['Pooyam', 'പൂയം'],
    ['Ayilyam', 'ആയില്യം'], ['Makam', 'മകം'], ['Pooram', 'പൂരം'], ['Uthram', 'ഉത്രം'], ['Atham', 'അത്തം'],
    ['Chithira', 'ചിത്തിര'], ['Chothi', 'ചോതി'], ['Vishakham', 'വിശാഖം'], ['Anizham', 'അനിഴം'],
    ['Thrikketta', 'തൃക്കേട്ട'], ['Moolam', 'മൂലം'], ['Pooradam', 'പൂരാടം'], ['Uthradam', 'ഉത്രാടം'],
    ['Thiruvonam', 'തിരുവോണം'], ['Avittam', 'അവിട്ടം'], ['Chathayam', 'ചതയം'],
    ['Pooruruttathi', 'പൂരുരുട്ടാതി'], ['Uthrattathi', 'ഉത്രട്ടാതി'], ['Revathi', 'രേവതി']
  ].map(([en, ml]) => ({ en, ml }));

  const TITHIS = ['Prathama', 'Dwitiya', 'Tritiya', 'Chathurthi', 'Panchami', 'Shashti', 'Saptami',
    'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chathurdashi'];

  const PLACES = [
    ['thrissur', 'Thrissur, Kerala', 10.52, 76.21, 'Asia/Kolkata'],
    ['tvm', 'Thiruvananthapuram, Kerala', 8.52, 76.94, 'Asia/Kolkata'],
    ['kochi', 'Kochi, Kerala', 9.93, 76.27, 'Asia/Kolkata'],
    ['kozhikode', 'Kozhikode, Kerala', 11.26, 75.78, 'Asia/Kolkata'],
    ['bengaluru', 'Bengaluru', 12.97, 77.59, 'Asia/Kolkata'],
    ['mumbai', 'Mumbai', 19.08, 72.88, 'Asia/Kolkata'],
    ['dubai', 'Dubai', 25.2, 55.27, 'Asia/Dubai'],
    ['doha', 'Doha', 25.29, 51.53, 'Asia/Qatar'],
    ['riyadh', 'Riyadh', 24.71, 46.68, 'Asia/Riyadh'],
    ['singapore', 'Singapore', 1.35, 103.82, 'Asia/Singapore'],
    ['melbourne', 'Melbourne', -37.81, 144.96, 'Australia/Melbourne'],
    ['london', 'London', 51.51, -0.13, 'Europe/London'],
    ['newyork', 'New York', 40.71, -74.01, 'America/New_York'],
    ['toronto', 'Toronto', 43.65, -79.38, 'America/Toronto'],
    ['chicago', 'Chicago', 41.88, -87.63, 'America/Chicago'],
    ['houston', 'Houston', 29.76, -95.37, 'America/Chicago'],
    ['la', 'Los Angeles', 34.05, -118.24, 'America/Los_Angeles']
  ].map(([id, name, lat, lon, tz]) => ({ id, name, lat, lon, tz }));
  const KERALA = PLACES[0];

  const DAY = 86400000, MIN = 60000, NAZHIKA = 24 * MIN;
  const rad = Math.PI / 180, mod = (a, n) => ((a % n) + n) % n;

  /* ---- days and time zones ---- */
  const dayNo = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);      // m is 1..12
  const fromDayNo = (n) => { const t = new Date(n * DAY); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), w: t.getUTCDay() }; };
  const fmtCache = {};
  function zoneOffset(ms, tz) {                                              // local minus UTC, in ms
    const f = fmtCache[tz] || (fmtCache[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
    const p = {}; for (const x of f.formatToParts(new Date(ms))) p[x.type] = +x.value;
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
  }
  function localToMs(n, minutes, tz) {
    const guess = n * DAY + minutes * MIN;
    const once = guess - zoneOffset(guess, tz);
    return guess - zoneOffset(once, tz);
  }
  const msToLocal = (ms, tz) => { const l = ms + zoneOffset(ms, tz); return { n: Math.floor(l / DAY), min: Math.floor(mod(l, DAY) / MIN) }; };
  const today = (tz) => msToLocal(Date.now(), tz).n;

  /* ---- sky: sidereal (Lahiri) longitudes ---- */
  const ayanamsa = (ms) => { const T = (ms / DAY - 10957.5) / 36525; return 23.85709 + 1.3969713 * T + 0.000308 * T * T - 0.004778 * Math.sin((125.04 - 1934.136 * T) * rad); };
  const sun = (ms) => mod(A.SunPosition(new Date(ms)).elon - ayanamsa(ms), 360);
  const moon = (ms) => mod(A.EclipticGeoMoon(new Date(ms)).lon - ayanamsa(ms), 360);
  const STAR = 360 / 27;
  const starAt = (ms) => Math.floor(moon(ms) / STAR) % 27;
  const tithiAt = (ms) => Math.floor(mod(moon(ms) - sun(ms), 360) / 12) + 1;  // 1..15 waxing, 16..30 waning
  function crossing(f, target, guess, speed) {                               // when angle f reaches target
    let t = guess;
    for (let i = 0; i < 8; i++) { const off = mod(target - f(t) + 180, 360) - 180; t += off / speed * DAY; if (Math.abs(off) < 1e-5) break; }
    return t;
  }

  /* ---- sunrise and sunset ---- */
  const cache = new Map();
  function sunTimes(n, p) {
    const key = p.id + n; let r = cache.get(key); if (r) return r;
    const noonGuess = n * DAY + DAY / 2 - p.lon * 4 * MIN;
    const solve = (dir) => {
      let t = noonGuess + dir * 6 * 60 * MIN;
      for (let i = 0; i < 4; i++) {
        const T = (t / DAY - 10957.5) / 36525, L = A.SunPosition(new Date(t)).elon * rad, e = (23.4393 - 0.013 * T) * rad;
        const dec = Math.asin(Math.sin(e) * Math.sin(L));
        const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / rad;
        const L0 = 280.4665 + 36000.7698 * T;
        const eot = (mod(L0 - ra + 180, 360) - 180) * 4;                     // minutes
        const c = (Math.sin(-0.833 * rad) - Math.sin(p.lat * rad) * Math.sin(dec)) / (Math.cos(p.lat * rad) * Math.cos(dec));
        const H = Math.acos(Math.max(-1, Math.min(1, c))) / rad;
        t = noonGuess - eot * MIN + dir * H * 4 * MIN;
      }
      return t;
    };
    r = { rise: solve(-1), set: solve(1) };
    if (cache.size > 40000) cache.clear();
    cache.set(key, r); return r;
  }

  /* ---- Malayalam date ----
     The month and date are the ones printed in Kerala, so they use Kerala's day:
     a month starts today if the sun enters the sign within 18 nazhika of sunrise, else tomorrow. */
  const signOfDay = (n) => { const s = sunTimes(n, KERALA); return Math.floor(sun(s.rise + 18 * NAZHIKA) / 30); };
  const mdCache = new Map();
  function malayalamDate(n) {
    let r = mdCache.get(n); if (r) return r;
    const sign = signOfDay(n), s = sunTimes(n, KERALA), at = s.rise + 18 * NAZHIKA;
    let first = n - Math.floor(mod(sun(at), 30) / 0.9856);
    while (signOfDay(first) !== sign) first++;
    while (signOfDay(first - 1) === sign) first--;
    const m = mod(sign - 4, 12), g = fromDayNo(first);                       // 0 = Chingam
    r = { y: g.y - (g.m >= 8 && m <= 4 ? 824 : 825), m, d: n - first + 1, first };
    mdCache.set(n, r); return r;
  }
  function monthStart(y, m) {                                                // day number of the 1st
    const gy = y + 824 + (m >= 5 ? 1 : 0), gm = mod(m + 7, 12) + 1;
    let r = malayalamDate(dayNo(gy, gm, 25));
    return r.first;
  }
  const monthLength = (y, m) => (m === 11 ? monthStart(y + 1, 0) : monthStart(y, m + 1)) - monthStart(y, m);
  /* Exact moment the sun enters the sign that opens Malayalam month (y, m) */
  const sankranti = (y, m) => crossing(sun, mod(m + 4, 12) * 30, monthStart(y, m) * DAY, 0.9856);

  /* ---- one day, for one place ---- */
  function dayInfo(n, place = KERALA) {
    const s = sunTimes(n, place), star = starAt(s.rise), tithi = tithiAt(s.rise);
    const starEnd = crossing(moon, (star + 1) * STAR, s.rise + DAY / 2, 13.18);
    const part = (s.set - s.rise) / 8, w = fromDayNo(n).w;
    const slot = (k) => [s.rise + (k - 1) * part, s.rise + k * part];
    return { n, ml: malayalamDate(n), star, starEnd, tithi, rise: s.rise, set: s.set,
      rahu: slot([8, 2, 7, 5, 6, 4, 3][w]), gulika: slot([7, 6, 5, 4, 3, 2, 1][w]), yama: slot([5, 4, 3, 2, 1, 7, 6][w]) };
  }
  const tithiName = (t) => t === 15 ? 'Pournami' : t === 30 ? 'Amavasi' : TITHIS[(t - 1) % 15];

  /* ---- the day a star is kept in a Malayalam month ----
     A passage of the star belongs to the last day on which it is still running
     6 nazhika (2 h 24 min) after sunrise. If two passages land in the month the
     second is kept, unless the next month's sankranti falls inside it. */
  function starDays(y, m, star, place = KERALA) {
    const first = monthStart(y, m), last = first + monthLength(y, m) - 1, out = [];
    let end = crossing(moon, (star + 1) * STAR, (first - 1) * DAY + mod((star + 1) * STAR - moon((first - 1) * DAY), 360) / 13.18 * DAY, 13.18);
    for (let i = 0; i < 4; i++) {
      let n = msToLocal(end, place.tz).n;
      while (sunTimes(n, place).rise + 6 * NAZHIKA > end) n--;
      if (n >= first && n <= last && !out.some((o) => o.n === n)) out.push({ n, start: crossing(moon, star * STAR, end - DAY, 13.18), end });
      if (n > last) break;
      end = crossing(moon, (star + 1) * STAR, end + 27.32 * DAY, 13.18);
    }
    return out;
  }
  function starDay(y, m, star, place = KERALA) {
    const all = starDays(y, m, star, place);
    if (!all.length) return null;
    let pick = all[all.length - 1], why = 'only';
    if (all.length > 1) {
      const sk = m === 11 ? sankranti(y + 1, 0) : sankranti(y, m + 1);
      why = 'second';
      if (sk > pick.start && sk < pick.end) { pick = all[0]; why = 'first'; }
    }
    return { ...pick, why, other: all.length > 1 ? all.find((a) => a.n !== pick.n).n : null };
  }

  /* ---- star and Malayalam month at birth ---- */
  function birth(n, minutes, place = KERALA) {                               // minutes after midnight, or null
    const rise = sunTimes(n, place).rise, known = minutes != null;
    const t = known ? localToMs(n, minutes, place.tz) : rise;
    const day = known && t < rise ? n - 1 : n;                               // the day runs sunrise to sunrise
    const a = starAt(localToMs(n, 0, place.tz)), b = starAt(localToMs(n, 1439, place.tz));
    return { ml: malayalamDate(day), star: starAt(t), unsure: known || a === b ? null : [a, b] };
  }

  /* ---- yearly reminders ----
     r = { rule: 'star' | 'mdate' | 'edate', month, star, mday, date: day number } */
  function nextDates(r, from, count, place = KERALA) {
    const out = [];
    if (r.rule === 'edate') {
      const g = fromDayNo(r.date);
      for (let y = fromDayNo(from).y; out.length < count; y++) {
        const leap = g.m === 2 && g.d === 29 && new Date(Date.UTC(y, 1, 29)).getUTCMonth() !== 1;
        const n = dayNo(y, g.m, leap ? 28 : g.d); if (n >= from) out.push({ n });
      }
      return out;
    }
    for (let y = malayalamDate(from).y; out.length < count; y++) {
      let hit;
      if (r.rule === 'mdate') hit = { n: monthStart(y, r.month) + Math.min(r.mday, monthLength(y, r.month)) - 1 };
      else hit = starDay(y, r.month, r.star, place);
      if (hit && hit.n >= from) out.push(hit);
    }
    return out;
  }

  /* ---- special days of an English year ---- */
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30;
    const i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), q = h + l - 7 * m + 114;
    return dayNo(y, Math.floor(q / 31), q % 31 + 1);
  }
  /* Vishu is the first sunrise after the sun enters Medam, which can be Medam 2 */
  const vishu = (y) => { const t = sankranti(y, 8); let n = msToLocal(t, KERALA.tz).n; if (sunTimes(n, KERALA).rise < t) n++; return n; };
  /* Thrissur Pooram: first Medam day with the star Pooram running at midnight */
  const pooram = (a) => { for (let n = a; n < a + 32; n++) if (starAt(localToMs(n + 1, 0, KERALA.tz)) === 10) return n; return null; };
  let hijri;
  const hijriOf = (n) => {
    try {
      hijri = hijri || new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric' });
      const p = {}; for (const x of hijri.formatToParts(new Date(n * DAY))) p[x.type] = +x.value; return p;
    } catch (e) { return {}; }
  };
  const spCache = {};
  function specialDays(gy) {
    if (spCache[gy]) return spCache[gy];
    const list = [], add = (n, en, ml, kind, o = {}) => { if (n != null && fromDayNo(n).y === gy) list.push({ n, en, ml, kind, ...o }); };
    const fix = (m, d, en, ml, kind, o) => add(dayNo(gy, m, d), en, ml, kind, o);
    const H = { hol: true };
    fix(1, 1, "New Year's Day", 'പുതുവർഷം', 'public');
    fix(1, 2, 'Mannam Jayanti', 'മന്നം ജയന്തി', 'public', H);
    fix(1, 26, 'Republic Day', 'റിപ്പബ്ലിക് ദിനം', 'public', H);
    fix(4, 14, 'Ambedkar Jayanti', 'അംബേദ്കർ ജയന്തി', 'public', H);
    fix(5, 1, 'May Day', 'മേയ് ദിനം', 'public', H);
    fix(8, 15, 'Independence Day', 'സ്വാതന്ത്ര്യദിനം', 'public', H);
    fix(8, 28, 'Ayyankali Jayanti', 'അയ്യങ്കാളി ജയന്തി', 'public', H);
    fix(10, 2, 'Gandhi Jayanti', 'ഗാന്ധി ജയന്തി', 'public', H);
    fix(11, 1, 'Kerala Piravi', 'കേരളപ്പിറവി', 'public');
    fix(12, 25, 'Christmas', 'ക്രിസ്മസ്', 'christian', H);
    const E = easter(gy);
    add(E - 7, 'Palm Sunday', 'ഓശാന ഞായർ', 'christian');
    add(E - 3, 'Maundy Thursday', 'പെസഹ വ്യാഴം', 'christian', H);
    add(E - 2, 'Good Friday', 'ദുഃഖവെള്ളി', 'christian', H);
    add(E, 'Easter', 'ഈസ്റ്റർ', 'christian', H);
    for (let n = dayNo(gy, 1, 1); n <= dayNo(gy, 12, 31); n++) {
      const h = hijriOf(n), o = { hol: true, est: true };
      /* Kerala usually sights the moon a day after the Umm al-Qura calendar */
      if (h.day === 1 && h.month === 10) add(n + 1, 'Eid al-Fitr', 'ചെറിയ പെരുന്നാൾ', 'muslim', o);
      if (h.day === 10 && h.month === 12) add(n + 1, 'Eid al-Adha', 'ബക്രീദ്', 'muslim', o);
      if (h.day === 10 && h.month === 1) add(n, 'Muharram', 'മുഹറം', 'muslim', o);
      if (h.day === 12 && h.month === 3) add(n, 'Milad-i-Sherif', 'നബിദിനം', 'muslim', o);
      if (h.day === 1 && h.month === 9) add(n + 1, 'Ramadan begins', 'റമദാൻ ആരംഭം', 'muslim', { est: true });
    }
    for (const y of [gy - 825, gy - 824]) {
      const S = (m) => monthStart(y, m), hindu = 'hindu';
      const star = (m, k) => { const r = starDay(y, m, k); return r && r.n; };
      /* first day in [a, b] whose tithi is t at the given moment of the day */
      const tithi = (a, b, t, when) => { for (let n = a; n <= b; n++) { const s = sunTimes(n, KERALA); if (tithiAt(when === 'rise' ? s.rise : when === 'noon' ? (s.rise + s.set) / 2 : when === 'late' ? s.rise + (s.set - s.rise) * 0.8 : s.set + (sunTimes(n + 1, KERALA).rise - s.set) / 2) === t) return n; } return null; };
      /* a tithi can start and end between two checks, so fall back to the others */
      const inMonth = (m, t, when) => { const a = S(m), b = a + monthLength(y, m) - 1; for (const w of [when, 'rise', 'noon', 'night']) { const n = tithi(a, b, t, w); if (n) return n; } return null; };
      add(S(0), 'Chingam 1, Malayalam new year', 'ചിങ്ങം 1', hindu);
      const on = star(0, 21);
      if (on) {
        for (let n = on - 12; n <= on - 7; n++) if (starDays(y, 0, 12).some((x) => x.n === n) || (n < S(0) && starDays(y - 1, 11, 12).some((x) => x.n === n))) add(n, 'Atham, Onam begins', 'അത്തം', hindu);
        add(on - 1, 'First Onam (Uthradam)', 'ഒന്നാം ഓണം', hindu, H);
        add(on, 'Thiruvonam', 'തിരുവോണം', hindu, H);
        add(on + 1, 'Third Onam', 'മൂന്നാം ഓണം', hindu, H);
        add(on + 2, 'Fourth Onam', 'നാലാം ഓണം', hindu, H);
      }
      add(star(0, 23), 'Sree Narayana Guru Jayanti', 'ശ്രീനാരായണഗുരു ജയന്തി', hindu, H);
      add(inMonth(0, 4, 'noon'), 'Vinayaka Chathurthi', 'വിനായക ചതുർത്ഥി', hindu);
      add(inMonth(0, 23, 'night'), 'Sreekrishna Jayanti', 'ശ്രീകൃഷ്ണ ജയന്തി', hindu, H);
      add(S(1) + 4, 'Sree Narayana Guru Samadhi', 'ശ്രീനാരായണഗുരു സമാധി', hindu, H);
      /* the new moon that falls while the sun is in Kanni opens Navaratri */
      let nm = null;
      for (let n = S(1) - 1; n <= S(1) + 30 && nm == null; n++) {
        const a = tithiAt(sunTimes(n, KERALA).rise), b = tithiAt(sunTimes(n + 1, KERALA).rise);
        if (a >= 29 && b === 1) nm = n + 1; else if (a >= 29 && b === 2) nm = n;
      }
      if (nm != null) {
        const dashami = tithi(nm + 6, nm + 12, 10, 'rise');
        add(nm, 'Navaratri begins', 'നവരാത്രി ആരംഭം', hindu);
        if (dashami) { add(dashami - 1, 'Mahanavami', 'മഹാനവമി', hindu, H); add(dashami, 'Vijayadashami, Vidyarambham', 'വിജയദശമി, വിദ്യാരംഭം', hindu, H); }
      }
      add(inMonth(2, 29, 'rise'), 'Deepavali', 'ദീപാവലി', hindu, H);
      add(S(3), 'Mandala season begins', 'മണ്ഡലകാലം ആരംഭം', hindu);
      add(S(3) + 40, 'Mandala Pooja', 'മണ്ഡലപൂജ', hindu);
      add(inMonth(3, 11, 'rise'), 'Guruvayur Ekadashi', 'ഗുരുവായൂർ ഏകാദശി', hindu);
      add(star(3, 2), 'Thrikkarthika', 'തൃക്കാർത്തിക', hindu);
      add(inMonth(4, 11, 'rise'), 'Swargavathil Ekadashi', 'സ്വർഗ്ഗവാതിൽ ഏകാദശി', hindu);
      add(star(4, 5), 'Dhanu Thiruvathira', 'ധനു തിരുവാതിര', hindu);
      add(msToLocal(sankranti(y, 5), KERALA.tz).n, 'Makaravilakku', 'മകരവിളക്ക്', hindu);
      add(star(5, 7), 'Thaipooyam', 'തൈപ്പൂയം', hindu);
      add(inMonth(6, 29, 'night'), 'Sivaratri', 'ശിവരാത്രി', hindu, H);
      add(star(6, 10), 'Attukal Pongala', 'ആറ്റുകാൽ പൊങ്കാല', hindu);
      add(vishu(y), 'Vishu', 'വിഷു', hindu, H);
      add(pooram(S(8)), 'Thrissur Pooram', 'തൃശ്ശൂർ പൂരം', hindu);
      add(S(11), 'Ramayana month begins', 'രാമായണമാസം ആരംഭം', hindu);
      add(inMonth(11, 30, 'late'), 'Karkidaka Vavu', 'കർക്കടക വാവ്', hindu, H);
    }
    list.sort((a, b) => a.n - b.n);
    return (spCache[gy] = list);
  }

  return { MONTHS, STARS, PLACES, KERALA, dayNo, fromDayNo, localToMs, msToLocal, today, sunTimes, starAt, malayalamDate, monthStart, monthLength, sankranti, dayInfo, tithiName, starDays, starDay, birth, nextDates, specialDays };
});
