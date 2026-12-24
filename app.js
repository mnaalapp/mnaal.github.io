/* M Naal: screens, reminders and saving. All date maths is in engine.js. */
{
const K = Kollam, $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WM = ['ഞായർ', 'തിങ്കൾ', 'ചൊവ്വ', 'ബുധൻ', 'വ്യാഴം', 'വെള്ളി', 'ശനി'];
const TYPES = { pirannal: ['Pirannal', 'പിറന്നാൾ', 'Birth date'], kalyanam: ['Kalyanam', 'കല്യാണം', 'Wedding date'], other: ['Other', 'മറ്റുള്ളവ', 'First date'] };
const KINDS = { all: 'All', hindu: 'Hindu', christian: 'Christian', muslim: 'Muslim', public: 'Public' };
const ALERTS = [[7, '1 week before'], [1, '1 day before'], [0, 'On the day, 6 AM']];

const phone = window.MNaalPhone || null;                                    // set only inside the Android app

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } };
const today = () => { const t = new Date(); return K.dayNo(t.getFullYear(), t.getMonth() + 1, t.getDate()); };

const T0 = today();
const S = { mode: read('mnaal.mode', 'en') === 'ml' ? 'ml' : 'en', y: 0, m: 0, sel: T0, kind: 'all', span: 'next', items: read('mnaal.items', []), gone: read('mnaal.gone', []), draft: null, saved: 'here' };
const placeOf = (id) => K.PLACES.find((p) => p.id === id) || K.KERALA;
let place = placeOf(read('mnaal.place', 'thrissur'));

/* ---- wording ---- */
const g = K.fromDayNo;
const short = (n) => { const x = g(n); return x.d + ' ' + EN[x.m - 1].slice(0, 3); };
const long = (n) => { const x = g(n); return WD[x.w] + ', ' + x.d + ' ' + EN[x.m - 1] + ' ' + x.y; };
const mlDate = (n) => { const x = K.malayalamDate(n); return K.MONTHS[x.m].ml + ' ' + x.d; };
const clock = (ms, day) => { const t = K.msToLocal(ms, place.tz), h = Math.floor(t.min / 60); return ((h + 11) % 12 + 1) + ':' + String(t.min % 60).padStart(2, '0') + (h < 12 ? ' AM' : ' PM') + (day != null && t.n !== day ? ' ' + WD[g(t.n).w].slice(0, 3) : ''); };
const away = (n) => { const k = n - today(); return k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : k < 0 ? '' : k + ' days'; };
const star = (i) => K.STARS[i].ml, starEn = (i) => K.STARS[i].en;
const ruleText = (r) => r.rule === 'star' ? star(r.star) + ', ' + K.MONTHS[r.month].ml : r.rule === 'mdate' ? K.MONTHS[r.month].ml + ' ' + r.mday : 'English date';
const iso = (n) => { const x = g(n); return x.y + '-' + String(x.m).padStart(2, '0') + '-' + String(x.d).padStart(2, '0'); };
const parse = (v) => { const p = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''); return p ? K.dayNo(+p[1], +p[2], +p[3]) : null; };

/* ---- reminders on a range of days ---- */
let memo = {};
function mineBetween(a, b) {
  const key = a + ':' + b; if (memo[key]) return memo[key];
  const out = [];
  for (const r of S.items) for (const h of K.nextDates(r, a, 2, place)) if (h.n <= b) out.push({ n: h.n, r });
  return (memo[key] = out);
}
const eventsOn = (n) => K.specialDays(g(n).y).filter((e) => e.n === n);

/* ---- calendar ---- */
function bounds() {
  if (S.mode === 'en') { const a = K.dayNo(S.y, S.m, 1), b = K.dayNo(S.m === 12 ? S.y + 1 : S.y, S.m === 12 ? 1 : S.m + 1, 1) - 1; return [a, b]; }
  const a = K.monthStart(S.y, S.m); return [a, a + K.monthLength(S.y, S.m) - 1];
}
function monthTo(n) { const x = S.mode === 'en' ? g(n) : K.malayalamDate(n); S.y = x.y; S.m = x.m; }
function step(k) { const lo = S.mode === 'en' ? 1 : 0; S.m += k; if (S.m < lo) { S.m = lo + 11; S.y--; } if (S.m > lo + 11) { S.m = lo; S.y++; } const [a, b] = bounds(), t = today(); S.sel = t >= a && t <= b ? t : a; draw(); }
function calendar() {
  const [a, b] = bounds(), en = S.mode === 'en', first = a - g(a).w, last = b + 6 - g(b).w, t = today(), mine = mineBetween(first, last);
  const names = (f, x, y) => f(x) === f(y) ? f(x) : f(x) + ' / ' + f(y);
  const title = en ? EN[S.m - 1] + ' ' + S.y : K.MONTHS[S.m].ml + ' ' + S.y;
  const ma = K.malayalamDate(a), mb = K.malayalamDate(b);
  const sub = en ? names((n) => K.MONTHS[K.malayalamDate(n).m].ml, a, b) + ' ' + (ma.y === mb.y ? ma.y : ma.y + ' / ' + mb.y) : names((n) => EN[g(n).m - 1].slice(0, 3) + ' ' + g(n).y, a, b);
  let cells = '';
  for (let n = first; n <= last; n++) {
    const x = g(n), q = K.malayalamDate(n), ev = eventsOn(n), me = mine.filter((i) => i.n === n), s = K.starAt(K.sunTimes(n, place).rise);
    const cls = ['c', (x.w === 0 || ev.some((e) => e.hol)) && 'red', (n < a || n > b) && 'out', n === t && 'now', n === S.sel && 'on'].filter(Boolean).join(' ');
    const label = long(n) + ', ' + K.MONTHS[q.m].en + ' ' + q.d + ', ' + starEn(s) + ev.map((e) => ', ' + e.en).join('') + me.map((i) => ', ' + i.r.name).join('');
    cells += `<button class="${cls}" data-day="${n}" aria-label="${esc(label)}"${n === S.sel ? ' aria-current="date"' : ''}><span class="num">${en ? x.d : q.d}</span><span class="s">${en ? q.d : x.d}</span><span class="st">${star(s)}</span>${ev.length ? `<span class="ev">${ev[0].en}</span>` : ''}${me.length ? `<span class="ev me">${esc(me[0].r.name)}</span>` : ''}${me.length || ev.length ? `<i class="${me.length ? 'me' : ''}"></i>` : ''}</button>`;
  }
  return `<div class="cal"><section>
<div class="head"><div><h1>${title}</h1><p>${sub}</p></div><div class="row"><button class="sq" id="prev" aria-label="Previous month">&#8249;</button><button class="sq" id="next" aria-label="Next month">&#8250;</button><button class="btn" id="now">Today</button><span class="sq"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/></svg><input type="date" id="goto" aria-label="Go to a date" title="Go to a date" min="1900-01-01" max="2100-12-31" value="${iso(S.sel)}"></span></div></div>
<div class="seg"><button id="mEn" aria-pressed="${en}">English month</button><button id="mMl" aria-pressed="${!en}">മലയാള മാസം</button></div>
<div class="grid">${(en ? WS : WM).map((w, i) => `<div class="wd${i ? '' : ' sun'}">${w}</div>`).join('')}${cells}</div></section>
<section class="day" id="day">${dayPanel()}<div class="key"><span>Special day</span><span>My reminder</span></div></section></div>`;
}
function dayPanel() {
  const n = S.sel, i = K.dayInfo(n, place), ev = eventsOn(n), me = mineBetween(n, n), sp = (r) => clock(r[0]) + ' to ' + clock(r[1]);
  const nextStar = (i.star + 1) % 27;
  const e1 = long(n), m1 = `${K.MONTHS[i.ml.m].ml} ${i.ml.d}, ${i.ml.y}`, ml = S.mode === 'ml';
  return `<h2>${ml ? m1 + ', ' + WM[g(n).w] : e1}</h2><p>${ml ? e1 : m1}</p>
<ul class="evs">${ev.map((e) => `<li>${e.ml}<span>${e.en}${e.est ? '. Expected, depends on the moon' : ''}</span></li>`).join('')}${me.map((x) => `<li class="me">${esc(x.r.name)}<span>${TYPES[x.r.type][1]}</span></li>`).join('')}</ul>
<dl><dt>Star (നാൾ)</dt><dd><b>${star(i.star)}</b> until ${clock(i.starEnd, n)}, then ${star(nextStar)}</dd>
<dt>Tithi (തിഥി)</dt><dd><b>${K.tithiName(i.tithi)}</b>, ${i.tithi <= 15 ? 'waxing moon' : 'waning moon'}</dd>
<dt>Sunrise</dt><dd>${clock(i.rise)}</dd><dt>Sunset</dt><dd>${clock(i.set)}</dd><dt>Rahu kalam</dt><dd>${sp(i.rahu)}</dd><dt>Gulika</dt><dd>${sp(i.gulika)}</dd><dt>Yamakandam</dt><dd>${sp(i.yama)}</dd></dl>
<button class="btn main" id="addDay" style="width:100%">Add a reminder on this day</button>`;
}

/* ---- special days ---- */
function special() {
  const t = today(), y = g(t).y; let list, last;
  if (S.span === 'next') list = [...K.specialDays(y), ...K.specialDays(y + 1)].filter((e) => e.n >= t && e.n < t + 365);
  else list = K.specialDays(+S.span);
  if (S.kind !== 'all') list = list.filter((e) => e.kind === S.kind);
  return `<div class="narrow"><div class="top"><div><h1>Special days</h1><p class="ml">വിശേഷദിവസങ്ങൾ</p></div><label>Show<select id="span"><option value="next">Next 12 months</option>${[-1, 0, 1, 2, 3, 4, 5].map((k) => `<option${String(y + k) === S.span ? ' selected' : ''}>${y + k}</option>`).join('')}</select></label></div>
<div class="row chips" style="margin-bottom:14px">${Object.entries(KINDS).map(([k, v]) => `<button data-kind="${k}" aria-pressed="${k === S.kind}">${v}</button>`).join('')}</div>
<ul class="list">${list.map((e) => { const x = g(e.n), yr = x.y !== last; last = x.y; return `${yr ? `<li style="display:block"><h2 style="font-size:24px">${x.y}</h2></li>` : ''}<li><div class="d${e.hol ? ' red' : ''}"><b class="num">${x.d}</b><span>${EN[x.m - 1].slice(0, 3)}, ${WD[x.w].slice(0, 3)}</span></div><div><h3>${e.en}</h3><p class="ml">${e.ml}, ${mlDate(e.n)}</p>${e.est ? '<p class="small mute">Expected date, depends on the moon</p>' : ''}</div><button class="go" data-see="${e.n}" aria-label="See ${esc(e.en)} on the calendar">View</button></li>`; }).join('')}</ul>
<p class="small mute" style="padding:14px 0">Red dates are Kerala public holidays. Dates are calculated, so check a printed calendar before you book or plan a ritual.</p>
<button class="btn" id="icsSpecial">${phone ? 'Save these as a calendar file' : 'Download these for my phone calendar'}</button></div>`;
}

/* ---- my days ---- */
function mydays() {
  const t = today();
  const rows = S.items.map((r) => ({ r, h: K.nextDates(r, t, 1, place)[0] })).sort((a, b) => a.h.n - b.h.n);
  if (!rows.length) return `<div class="empty"><h2>No days saved yet</h2><p>Add a pirannal or kalyanam once. M Naal finds the right English date every year from the Malayalam month and star.</p><p style="padding-top:16px"><button class="btn main" id="add">Add a day</button> <button class="btn" id="paste">Add a shared day</button> <button class="btn" id="restore">Restore a backup</button></p></div>`;
  return `<div class="narrow"><div class="top"><h1>My days</h1><div class="row"><button class="btn" id="icsAll">${phone ? 'Save calendar file' : 'Download for phone calendar'}</button><button class="btn main" id="add">Add a day</button></div></div>
<ul class="list">${rows.map(({ r, h }) => { const x = g(h.n), age = r.type !== 'other' && r.date != null && !r.noyear ? (r.rule === 'edate' ? x.y - g(r.date).y : K.malayalamDate(h.n).y - (r.my ?? K.malayalamDate(r.date).y)) : 0;
    const note = h.why === 'second' ? `The star comes twice this month (also ${short(h.other)}). The second is kept.` : h.why === 'first' ? `The star comes twice this month (also ${short(h.other)}). The first is kept because the month changes during the second.` : '';
    return `<li><div class="d"><b class="num">${x.d}</b><span>${EN[x.m - 1].slice(0, 3)} ${x.y}</span></div><div><h3>${esc(r.name)}</h3><p class="ml">${TYPES[r.type][1]}: ${ruleText(r)}</p><p class="small mute">${WD[x.w]}, ${mlDate(h.n)}${age > 0 ? (r.type === 'pirannal' ? '. Turns ' + age : '. ' + age + (age === 1 ? ' year' : ' years')) : ''}</p>${note ? `<p class="small mute">${note}</p>` : ''}</div><div class="acts"><div class="small mute">${away(h.n)}</div><div style="white-space:nowrap"><button class="go" data-share="${r.id}" aria-label="Share ${esc(r.name)}">Share</button> <button class="go" data-edit="${r.id}" aria-label="Edit ${esc(r.name)}">Edit</button></div></div></li>`; }).join('')}</ul>
${phone ? phoneNote() : `<p class="small mute" style="padding-top:14px">${S.saved === 'account' ? 'Saved to your account, private to you.' : 'Saved in this browser only.'} This web version can't ring your phone by itself, so download the calendar file and open it on your phone to get the alerts.</p>`}<div class="bk"><h2>Shared with you</h2><p class="small mute">Tap the link in the message, or paste the whole message here.</p><div><button class="btn" id="paste">Add a shared day</button></div></div><div class="bk"><h2>Backup</h2><p class="small mute">Save a copy of your days before you change phones or remove the app. The file holds names and birth dates, so keep it private.</p><div class="row"><button class="btn" id="backup">Back up</button><button class="btn" id="restore">Restore</button></div></div></div>`;
}

const phoneNote = () => phone.allowed()
  ? '<p class="small mute" style="padding:14px 0 10px">Phone alerts are on. They ring at 6 AM. Your days are saved on this phone only.</p><button class="btn" id="test">Send a test alert</button>'
  : '<div class="box" style="margin-top:14px"><p><b>Phone alerts are off.</b> Turn them on so M Naal can remind you.</p><button class="btn main" id="ask">Turn on alerts</button></div>';

/* ---- add or edit ---- */
const blank = (n) => ({ id: null, type: 'pirannal', name: '', date: n ?? null, time: '', bplace: place.id, rule: 'star', month: 0, star: 0, mday: null, my: null, alerts: [7, 1, 0], manual: false, fixed: false, noyear: false });
function work(d) {                                                           // fill month and star from the date
  if (d.fixed || d.noyear) return null;                                      // shared without the year: keep what was sent
  if (d.date == null) { d.mday = null; d.my = null; if (d.rule !== 'star') d.rule = 'star'; return null; }
  const min = d.type === 'pirannal' && d.time ? +d.time.slice(0, 2) * 60 + +d.time.slice(3) : null;
  const b = K.birth(d.date, min, placeOf(d.bplace));
  d.mday = b.ml.d; d.my = b.ml.y; if (!d.manual) { d.month = b.ml.m; d.star = b.star; }
  return b;
}
function openForm(d) { S.draft = d; form(); const g = $('dlg'); if (!g.open) g.showModal(); }
function form() {
  const d = S.draft, b = work(d), has = d.date != null && !d.noyear;
  const opt = (a, v) => a.map((x, i) => `<option value="${i}"${i === v ? ' selected' : ''}>${x.ml} (${x.en})</option>`).join('');
  const next = K.nextDates(d, today(), 3, place);
  $('dlg').innerHTML = `<form method="dialog" id="f"><h2 id="fh">${d.id ? 'Edit this day' : 'Add a day'}</h2>
<div class="chips types" role="group" aria-label="Type">${Object.entries(TYPES).map(([k, v]) => `<button type="button" data-type="${k}" aria-pressed="${k === d.type}">${v[0]} <span lang="ml">${v[1]}</span></button>`).join('')}</div>
<label>Name<input id="name" maxlength="60" autocomplete="off" value="${esc(d.name)}"></label>
<div class="two"><label>${TYPES[d.type][2]}<input id="date" type="date" min="1900-01-01" max="2100-12-31" value="${has ? iso(d.date) : ''}"></label>${d.type === 'pirannal' ? `<label>Birth time, if you know it<input id="time" type="time" value="${esc(d.time)}"></label>` : ''}
<label>${d.type === 'pirannal' ? 'Birth place' : 'Place'}<select id="bplace">${K.PLACES.map((p) => `<option value="${p.id}"${p.id === d.bplace ? ' selected' : ''}>${p.name}</option>`).join('')}</select></label></div>
<div class="box"><p>${has ? `In the Malayalam calendar: <b>${K.MONTHS[b.ml.m].ml} ${b.ml.d}, ${b.ml.y}</b>` : d.fixed || d.noyear ? 'Shared without the year. Add a full date if you know it.' : 'No English date? Choose the Malayalam month and star.'}</p>
<div class="two wide"><label>Month<select id="month">${opt(K.MONTHS, d.month)}</select></label><label>Star (നാൾ)<select id="star">${opt(K.STARS, d.star)}</select></label></div>
${b && b.unsure && !d.manual ? `<p class="small">The star changed on this day, from ${star(b.unsure[0])} to ${star(b.unsure[1])}. ${d.type === 'pirannal' ? 'Add the birth time or choose the star.' : 'Choose the one your family keeps.'}</p>` : ''}</div>
<fieldset><legend>Repeat every year on</legend>${[['star', 'Star in the month', star(d.star) + ' in ' + K.MONTHS[d.month].ml, true], ['mdate', 'Malayalam date', has ? K.MONTHS[d.month].ml + ' ' + d.mday : d.fixed ? K.MONTHS[d.month].ml + ' ' + d.mday : 'Needs a date', has || d.fixed], ['edate', 'English date', has || d.noyear ? short(d.date) : 'Needs a date', has || d.noyear]].map(([k, a, c, ok]) => `<label class="rule"><input type="radio" name="rule" id="r-${k}" value="${k}"${k === d.rule ? ' checked' : ''}${ok ? '' : ' disabled'}><span>${a}<small>${c}</small></span></label>`).join('')}</fieldset>
<div><b>Next three dates</b><div class="nx" style="padding-top:8px">${next.map((h) => `<div><b>${WD[g(h.n).w].slice(0, 3)} ${short(h.n)}</b><span class="mute small">${g(h.n).y}</span></div>`).join('')}</div></div>
<fieldset><legend>${phone ? 'Phone alerts' : 'Alerts in the calendar file'}</legend><div class="al">${ALERTS.map(([k, v]) => `<label><input type="checkbox" id="al-${k}" data-al="${k}"${d.alerts.includes(k) ? ' checked' : ''}>${v}</label>`).join('')}</div></fieldset>
<p id="err" role="alert" style="color:var(--red);font-weight:600" hidden>Enter a name first.</p>
<div class="row"><button type="button" class="btn main" id="save" style="flex:1">Save</button><button type="button" class="btn" id="cancel">Cancel</button>${d.id ? '<button type="button" class="btn" id="del">Delete</button>' : ''}</div></form>`;
}
function redrawForm(focus) { const y = $('dlg').scrollTop; form(); $('dlg').scrollTop = y; if (focus && $(focus)) $(focus).focus(); }
$('dlg').addEventListener('input', (e) => { if (e.target.id === 'name') { S.draft.name = e.target.value; $('err').hidden = true; } });
$('dlg').addEventListener('change', (e) => {
  const t = e.target, d = S.draft;
  if (t.id === 'name') return;
  if (t.id === 'date') { const n = parse(t.value); if (n != null && (g(n).y < 1900 || g(n).y > 2100)) return; d.date = n; d.manual = false; d.fixed = d.noyear = false; }
  else if (t.id === 'time') { d.time = t.value; d.manual = false; }
  else if (t.id === 'bplace') { d.bplace = t.value; d.manual = false; }
  else if (t.id === 'month') { d.month = +t.value; d.manual = true; }
  else if (t.id === 'star') { d.star = +t.value; d.manual = true; }
  else if (t.name === 'rule') d.rule = t.value;
  else if (t.dataset.al) { const k = +t.dataset.al; d.alerts = t.checked ? [...d.alerts, k] : d.alerts.filter((x) => x !== k); return; }
  redrawForm(t.id);
});
$('dlg').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = S.draft;
  if (b.dataset.type) { d.type = b.dataset.type; if (!d.id) d.rule = d.type === 'kalyanam' && d.date != null ? 'mdate' : 'star'; redrawForm(); }
  if (b.id === 'cancel') $('dlg').close();
  if (b.id === 'save') save();
  if (b.id === 'del') remove(d.id);
});
$('dlg').addEventListener('submit', (e) => { e.preventDefault(); save(); });
$('dlg').addEventListener('close', () => { S.draft = null; });
function save() {
  const d = S.draft; d.name = d.name.trim();
  if (!d.name) { $('err').hidden = false; $('name').focus(); return; }
  const item = { ...d, id: d.id || 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), unsaved: true };
  S.items = [...S.items.filter((x) => x.id !== item.id), item];
  keep(); push(item); $('dlg').close(); location.hash = 'mydays'; draw(); toast('Saved');
  if (phone && item.alerts.length && !phone.allowed()) phone.ask();
}
function remove(id) {
  const old = S.items.find((x) => x.id === id);
  S.items = S.items.filter((x) => x.id !== id); S.gone = [...S.gone, id]; keep(); drop(id); $('dlg').close(); draw();
  toast('Deleted ' + old.name, 'Undo', () => { S.gone = S.gone.filter((x) => x !== id); const back = { ...old, unsaved: true }; S.items = [...S.items, back]; keep(); push(back); draw(); });
}
let tt;
function toast(text, act, fn) {
  const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), act ? 8000 : 3500);
  if (act) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); }
}

/* ---- saving: this browser first, then the signed-in person's private store ---- */
let store = null, chain = Promise.resolve();
const keep = () => { memo = {}; write('mnaal.items', S.items); write('mnaal.gone', S.gone); arm(); };
/* Android app: hand the phone every alert for the next ten years */
function arm() {
  if (!phone) return;
  const t = today(), list = [];
  for (const r of S.items) for (const h of K.nextDates(r, t, 10, place)) for (const a of r.alerts) if (h.n - a >= t) {
    const x = g(h.n), when = a === 7 ? 'In one week' : a === 1 ? 'Tomorrow' : 'Today';
    list.push({ id: r.id, day: iso(h.n - a), hour: 6, title: r.name + ', ' + TYPES[r.type][1], text: when + ', ' + WD[x.w] + ' ' + short(h.n) + '. ' + mlDate(h.n) + (r.rule === 'star' ? ', ' + star(r.star) : '') });
  }
  phone.schedule(JSON.stringify(list));
}
const queue = (fn) => (chain = chain.then(fn).catch(() => {}));
const push = (r) => store && queue(async () => { const { unsaved, ...doc } = r; await store.doc(r.id).set(doc); const now = S.items.find((x) => x.id === r.id); if (now === r) { delete now.unsaved; keep(); } });
const drop = (id) => store && queue(async () => { await store.doc(id).delete(); S.gone = S.gone.filter((x) => x !== id); keep(); });
async function connect() {
  if (!window.claude || !window.claude.use) return;
  try {
    const [user, db] = await Promise.all([window.claude.use('user'), window.claude.use('db')]);
    if (!user || !db) return;
    const id = await user.id(); if (!id) return;
    const path = 'data/users/' + id;
    store = { doc: (k) => db.doc(path + '/' + k) };
    let first = true;
    db.collection(path).onSnapshot((snap) => {
      if (snap.metadata && snap.metadata.fromCache) return;
      const there = snap.docs.map((x) => ({ ...x.data() })).filter((x) => x && x.id && TYPES[x.type] && !S.gone.includes(x.id));
      const mine = S.items.filter((x) => x.unsaved);
      S.items = [...there.filter((x) => !mine.some((m) => m.id === x.id)), ...mine]; S.saved = 'account'; keep();
      if (first) { first = false; mine.forEach(push); S.gone.forEach(drop); }
      draw();
    }, () => { store = null; S.saved = 'here'; draw(); });
  } catch (e) { store = null; }
}

/* ---- calendar file (.ics) ---- */
function ics(list) {
  const day = (n) => iso(n).replace(/-/g, ''), t = (s) => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, ' ');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const fold = (l) => { const out = []; let cur = '', size = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (size + b > 73) { out.push(cur); cur = ' '; size = 1; } cur += c; size += b; } return [...out, cur].join('\r\n'); };
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//M Naal//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:M Naal'];
  for (const e of list) {
    L.push('BEGIN:VEVENT', 'UID:' + e.uid + '-' + day(e.n) + '@mnaal', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + day(e.n), 'DTEND;VALUE=DATE:' + day(e.n + 1), 'SUMMARY:' + t(e.title), 'DESCRIPTION:' + t(e.note), 'TRANSP:TRANSPARENT');
    for (const a of e.alerts) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t(e.title), 'TRIGGER:' + (a === 7 ? '-P6DT18H' : a === 1 ? '-PT18H' : 'PT6H'), 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR'); return L.map(fold).join('\r\n') + '\r\n';
}
async function download(filename, data, done = 'Open the file on your phone to add the dates') {
  if (phone) return phone.saveFile(filename, data);
  try {
    if (window.claude && window.claude.use) {
      const d = await window.claude.use('downloads');
      if (!d) return toast('Downloads are not available here. Open the page in a browser.');
      await d.save({ filename, data });
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: filename.endsWith('.json') ? 'application/json' : 'text/calendar' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    toast(done);
  } catch (e) { toast(e && e.code === 'declined' ? 'Download cancelled' : 'The file could not be saved. Try again.'); }
}
/* ---- backup and restore ---- */
const backup = () => download('M-Naal-backup-' + iso(today()) + '.json', JSON.stringify({ app: 'M Naal', version: 1, saved: iso(today()), days: S.items.map(({ unsaved, ...r }) => r) }, null, 1), 'Backup saved');
function clean(r) {                                                          // a file can hold anything, so check every field
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b ? v : null;
  if (!r || typeof r !== 'object' || !Object.hasOwn(TYPES, r.type) || typeof r.name !== 'string' || !r.name.trim()) return null;
  const d = { ...blank(), type: r.type, name: r.name.trim().slice(0, 60), date: int(r.date, K.dayNo(1900, 1, 1), K.dayNo(2100, 12, 31)), month: int(r.month, 0, 11), star: int(r.star, 0, 26), manual: r.manual === true };
  d.id = /^[\w-]{1,40}$/.test(r.id) ? r.id : 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  d.time = /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) ? r.time : '';
  d.bplace = placeOf(r.bplace).id;
  d.rule = ['star', 'mdate', 'edate'].includes(r.rule) ? r.rule : 'star';
  d.alerts = Array.isArray(r.alerts) ? [7, 1, 0].filter((a) => r.alerts.includes(a)) : [7, 1, 0];
  d.mday = int(r.mday, 1, 32); d.fixed = r.fixed === true && d.rule === 'mdate' && d.mday != null && d.month != null && d.date == null; d.noyear = r.noyear === true && d.rule === 'edate' && d.date != null;
  if (d.month == null || d.star == null) { if (d.date == null) return null; d.manual = false; }
  work(d); return d;
}
const same = (a, b) => a.id === b.id || (a.type === b.type && a.name === b.name && a.rule === b.rule && a.month === b.month && a.star === b.star && (a.date === b.date || a.noyear || b.noyear || a.date == null || b.date == null) && (a.rule !== 'mdate' || a.mday === b.mday));
window.mnaalRestore = (text) => {
  let days; try { const f = JSON.parse(text); days = f.app === 'M Naal' && Array.isArray(f.days) ? f.days.slice(0, 5000).map(clean).filter(Boolean) : null; } catch (e) { days = null; }
  if (!days) return toast('That is not an M Naal backup file.');
  if (!days.length) return toast('This backup has no saved days.');
    const add = []; for (const d of days) if (![...S.items, ...add].some((x) => same(x, d))) add.push({ ...d, unsaved: true });
  S.gone = S.gone.filter((id) => !add.some((x) => x.id === id));
  S.items = [...S.items, ...add]; keep(); add.forEach(push); draw();
  const n = (k) => k + (k === 1 ? ' day' : ' days'), old = days.length - add.length;
  toast(add.length ? 'Restored ' + n(add.length) + (old ? '. ' + n(old) + ' already here.' : '') : 'Everything in this backup is already here.');
  if (phone && add.length && !phone.allowed()) phone.ask();
};
const pick = () => { if (phone) return phone.openFile(); const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { if (i.files[0]) window.mnaalRestore(await i.files[0].text()); }; i.click(); };
/* ---- sharing one day ---- */
const box = (html) => { $('sh').innerHTML = '<form method="dialog">' + html + '</form>'; if (!$('sh').open) $('sh').showModal(); };
function shareDay(r) {
  const canYear = r.date != null && !r.noyear;
  let year = false;
  const show = () => {
    const msg = Share.message(r, year, place);
    box(`<h2 id="sht">Share ${esc(r.name)}</h2>${canYear ? `<label class="chk"><input type="checkbox" id="yr"${year ? ' checked' : ''}>Include the full ${r.type === 'pirannal' ? 'birth date' : 'date'} with the year</label>` : ''}
<div class="msg">${esc(msg)}</div><p class="small mute">${year ? 'Anyone who gets this message can see the full date.' : 'The year is not in the message or the link.'} They get their own copy, so later changes here do not reach them.</p>
<div class="row">${phone && phone.share ? '<button type="button" class="btn main" id="shGo" style="flex:1">Share</button>' : `<a class="btn main" id="shWa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">WhatsApp</a><button type="button" class="btn" id="shCopy">Copy message</button>`}<button type="button" class="btn" id="shNo">Close</button></div>`);
    if ($('yr')) $('yr').onchange = (e) => { year = e.target.checked; show(); $('yr').focus(); };
    if ($('shGo')) $('shGo').onclick = () => { phone.share(msg); $('sh').close(); };
    if ($('shCopy')) $('shCopy').onclick = async () => { try { await navigator.clipboard.writeText(msg); $('sh').close(); toast('Message copied'); } catch (e) { const s = getSelection(); s.selectAllChildren(document.querySelector('.msg')); $('shCopy').textContent = 'Now copy the selected text'; } };
    $('shNo').onclick = () => $('sh').close();
  };
  show();
}
function pasteDay() {
  box(`<h2 id="sht">Add a shared day</h2><label>Paste the whole message<textarea id="pst" autocomplete="off"></textarea></label><p id="pstE" role="alert" class="small" style="color:var(--red);font-weight:600" hidden>No M Naal code found. Copy the whole message, with its link, and paste it again.</p><div class="row"><button type="button" class="btn main" id="pstGo" style="flex:1">Next</button><button type="button" class="btn" id="shNo">Cancel</button></div>`);
  $('shNo').onclick = () => $('sh').close();
  $('pstGo').onclick = () => { if (!received($('pst').value)) $('pstE').hidden = false; };
}
/* Shows a day that someone sent. Nothing is saved until the person taps Add. */
function received(text) {
  const d = Share.decode(text); if (!d) return false;
  if ($('dlg').open) $('dlg').close();
  const n = K.nextDates(d, today(), 1, place)[0].n;
  box(`<h2 id="sht">Add this day?</h2><label>Name<input id="rn" maxlength="60" autocomplete="off" value="${esc(d.name)}"></label>
<div class="box"><p><b>${TYPES[d.type][1]}</b> (${TYPES[d.type][0]})</p><p>${esc(Share.rule(d))}, every year</p><p>Next: <b>${long(n)}</b></p></div>
<p class="small mute">You can change the name, for example to Amma. Alerts are set for one week before, one day before and on the day.</p>
<div class="row"><button type="button" class="btn main" id="rGo" style="flex:1">Add</button><button type="button" class="btn" id="shNo">Not now</button></div>`);
  $('shNo').onclick = () => $('sh').close();
  $('rGo').onclick = () => {
    const item = { ...blank(), ...d, name: $('rn').value.trim() || d.name, id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), unsaved: true };
    work(item); $('sh').close(); location.hash = 'mydays';
    if (S.items.some((x) => same(x, item))) { draw(); return toast(item.name + ' is already in your days.'); }
    S.items = [...S.items, item]; keep(); push(item); draw(); toast('Added ' + item.name);
    if (phone && !phone.allowed()) phone.ask();
  };
  return true;
}
window.mnaalShared = (t) => { if (!received(t)) toast('That link has no M Naal day in it.'); };
const icsMine = () => ics(S.items.flatMap((r) => K.nextDates(r, today(), 10, place).map((h) => ({ n: h.n, uid: r.id, title: r.name + ' (' + TYPES[r.type][0] + ')', note: mlDate(h.n) + '. Repeats on ' + ruleText(r), alerts: r.alerts }))));
const icsSpecial = () => { const t = today(), y = g(t).y; const l = S.span === 'next' ? [...K.specialDays(y), ...K.specialDays(y + 1)].filter((e) => e.n >= t && e.n < t + 365) : K.specialDays(+S.span); return ics(l.filter((e) => S.kind === 'all' || e.kind === S.kind).map((e) => ({ n: e.n, uid: e.en.replace(/\W+/g, ''), title: e.en, note: e.ml + ', ' + mlDate(e.n), alerts: [1] }))); };

/* ---- drawing and clicks ---- */
const view = () => ({ special: 'special', mydays: 'mydays' }[location.hash.slice(1)] || 'calendar');
function draw() {
  const v = view(), a = document.activeElement, keepId = a && a.id, keepDay = a && a.dataset && a.dataset.day;
  document.querySelectorAll('nav a').forEach((x) => { if (x.hash === '#' + v) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  document.documentElement.dataset.mode = S.mode;
  $('main').innerHTML = v === 'special' ? special() : v === 'mydays' ? mydays() : calendar();
  const f = keepDay ? document.querySelector(`[data-day="${keepDay}"]`) : keepId && $('main').contains($(keepId)) ? $(keepId) : null; if (f) f.focus({ preventScroll: true });
}
$('main').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
  if (D.day) { S.sel = +D.day; draw(); }
  else if (D.see) { S.sel = +D.see; monthTo(S.sel); location.hash = 'calendar'; draw(); scrollTo(0, 0); }
  else if (D.kind) { S.kind = D.kind; draw(); }
  else if (D.edit) openForm({ ...blank(), ...S.items.find((x) => x.id === D.edit) });
  else if (b.id === 'prev') step(-1);
  else if (b.id === 'next') step(1);
  else if (b.id === 'now') { S.sel = today(); monthTo(S.sel); draw(); }
  else if (b.id === 'mEn' || b.id === 'mMl') { S.mode = b.id === 'mEn' ? 'en' : 'ml'; write('mnaal.mode', S.mode); monthTo(S.sel); draw(); }
  else if (b.id === 'add') openForm(blank());
  else if (b.id === 'addDay') { const d = blank(S.sel); d.type = 'other'; openForm(d); }
  else if (D.share) shareDay(S.items.find((x) => x.id === D.share));
  else if (b.id === 'paste') pasteDay();
  else if (b.id === 'backup') backup();
  else if (b.id === 'restore') pick();
  else if (b.id === 'ask') phone.ask();
  else if (b.id === 'test') { phone.test(); toast('A test alert will come in about 10 seconds. You can lock the phone.'); }
  else if (b.id === 'icsAll') download('m-naal.ics', icsMine());
  else if (b.id === 'icsSpecial') download('kerala-special-days.ics', icsSpecial());
});
$('main').addEventListener('change', (e) => {
  if (e.target.id === 'goto') { const n = parse(e.target.value); if (n != null && g(n).y >= 1900 && g(n).y <= 2100) { S.sel = n; monthTo(n); draw(); } }
  if (e.target.id === 'span') { S.span = e.target.value; draw(); }
});
$('place').innerHTML = K.PLACES.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
$('place').value = place.id;
$('place').addEventListener('change', (e) => { place = placeOf(e.target.value); write('mnaal.place', place.id); memo = {}; arm(); draw(); });
const fromLink = () => { const h = location.hash; if (!h.startsWith('#MN1')) return false; history.replaceState(null, '', location.pathname); draw(); window.mnaalShared(h); return true; };
addEventListener('hashchange', () => { if (!fromLink()) { draw(); scrollTo(0, 0); } });

const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ mode: S.mode, y: S.y, m: S.m, sel: S.sel, kind: S.kind, span: S.span, draft: S.draft }));
monthTo(S.sel);
const start = (d) => { if (d && d.mode) { const { draft, ...rest } = d; Object.assign(S, rest); if (draft) openForm(draft); } draw(); };
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
/* startup screen: once each time the app starts, tap to skip */
{
  const sp = $('splash'), end = () => { if (sp.classList.contains('bye')) return; sp.classList.add('bye'); setTimeout(() => sp.remove(), 400); fromLink(); };
  let again = false; try { again = !!sessionStorage.getItem('mnaal.open'); sessionStorage.setItem('mnaal.open', '1'); } catch (e) { /* show it */ }
  if (again || (hot && hot.data)) { sp.remove(); fromLink(); } else { sp.addEventListener('click', end); setTimeout(end, 1600); }
}
connect();
arm();
/* a new day may have started while the app was in the background */
let seen = T0;
const wake = () => { if (S.draft || $('sh').open) return; if (today() !== seen) { if (S.sel === seen) { S.sel = today(); monthTo(S.sel); } seen = today(); memo = {}; arm(); } draw(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && (phone || today() !== seen)) wake(); });
window.mnaalResume = wake;
window.mnaalFile = (ok) => toast(ok ? 'File saved' : 'The file could not be saved. Try again.');
window.mnaalBack = () => { if ($('sh').open) { $('sh').close(); return true; } if ($('dlg').open) { $('dlg').close(); return true; } if (view() !== 'calendar') { location.hash = 'calendar'; return true; } return false; };
if (!phone && !window.claude && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
}
