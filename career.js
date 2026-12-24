// career.js — Career Path tab. Uses the planner's state (P.career) so everything saves and syncs with the rest of the planner.
(() => {
const PL = window.PL, D = window.CDATA;
if (!PL || !D) { console.warn('[career] planner or data missing'); return; }
const { esc, todayS, pd, addDays } = PL;
const P = () => PL.P();
const FLOOR = 54080, PREF_LO = 58240, PREF_HI = 66560; // $26/hr, $28/hr, $32/hr
const STATUS = ['Saved', 'Applied', 'Screening', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
const AREAS = ['Security+', 'Lab', 'Portfolio', 'Applications', 'Interviews', 'WGU', 'Offer'];
const SUBS = [['today', 'Today'], ['road', 'Roadmap'], ['sec', 'Security+'], ['apps', 'Applications'], ['labs', 'Labs'], ['qual', 'Qualifications'], ['wins', 'My Wins']];
const applied = a => !!(a.status && a.status !== 'Saved' && (a.co || '').trim());
const dayDiff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const fmt = (s, o) => s ? pd(s).toLocaleDateString('en-US', o || { month: 'short', day: 'numeric' }) : '';
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

// ---------- seed ----------
let tid = 0;
const T = (t, area, due, extra) => ({ id: 't' + (++tid), t, area, due, x: false, ...extra });
function seed() {
  const apps = [[5, '2026-12-15'], [10, '2026-12-20'], [15, '2026-12-23'], [25, '2026-12-31'], [40, '2027-01-07'], [55, '2027-01-14'], [70, '2027-01-21'], [90, '2027-01-31'], [120, '2027-02-28']];
  return {
    v: 1, target: '2027-01-31', sub: 'today', lv: 1,
    sec: { ver: '701', booked: false, exam: '', plan: '2027-01-02', voucher: false, site: '', passed: false, objs: {}, quiz: {}, qd: {}, scores: [], fc: {}, notes: '' },
    tasks: [
      T('Choose a Security+ exam date and book it (voucher and testing slot)', 'Security+', '2026-12-14'),
      T('Resume version 1: ready to apply with', 'Portfolio', '2026-12-13'),
      T('Lab 1: Windows Enterprise Support', 'Lab', '2026-12-15', { lab: 'lab1' }),
      T('Lab 2: Identity and Access Management', 'Lab', '2026-12-20', { lab: 'lab2' }),
      T('Lab 3: Corporate Help Desk (10 incidents)', 'Lab', '2026-12-23', { lab: 'lab3' }),
      T('Security+ practice exam #1: take it and log the score', 'Security+', '2026-12-26'),
      T('Review weak areas from practice exam #1', 'Security+', '2026-12-28'),
      T('Lab 4: AI-Assisted Troubleshooting', 'Lab', '2026-12-29', { lab: 'lab4' }),
      T('Security+ practice exam #2: take it and log the score', 'Security+', '2026-12-30'),
      T('Final review: weak areas, acronyms, performance-based questions', 'Security+', '2027-01-01'),
      T('Take the Security+ exam (SY0-701)', 'Security+', '2027-01-02', { sync: 'exam' }),
      T('Publish GitHub portfolio with a README for each lab', 'Portfolio', '2026-12-31'),
      T('Final resume with lab evidence and Security+', 'Portfolio', '2026-12-31'),
      T('Confirm WGU received the Google certificate and the enrollment steps', 'WGU', '2026-12-19'),
      T('Confirm financial aid award and earliest WGU start date', 'WGU', '2026-12-19'),
      ...apps.map(([n, d]) => T('Reach ' + n + ' qualified applications', 'Applications', d, { auto: 'apps', n })),
      T('Interview preparation: practice answers to the 12 core questions', 'Interviews', '2027-01-07'),
      T('Recruiter outreach: contact 10 recruiters', 'Interviews', '2027-01-14'),
      T('Technical interview practice: 2 mock sessions', 'Interviews', '2027-01-21'),
      T('Target: written job offer', 'Offer', '2027-01-31', { sync: 'target' })
    ],
    daily: {}, hist: {}, apps: [], chk: { L1c0: true },
    have: Object.fromEntries(D.skills.map(s => [s.k, !!s.have])),
    qual: [
      { n: 'Google IT Support Professional Certificate', s: 'have' }, { n: 'Google Data Analytics Certificate', s: 'have' },
      { n: 'Customer service and professional sales experience', s: 'have' }, { n: 'Patient care experience (two clinical settings)', s: 'have' },
      { n: 'CompTIA Security+', s: 'prog' }, { n: 'WGU Cybersecurity degree', s: 'plan' }, { n: 'Professional IT experience', s: 'need' }
    ],
    pay: Object.fromEntries(D.levels.map(l => [l.n, { lo: l.lo, hi: l.hi }])), ivq: {}, labs: {}
  };
}
// ---------- job storage ----------
// Every job is its own record: on this device in IndexedDB, and online in households/my-household/jobs/{id}.
// c.apps is still one normal list for the rest of this file. It is only left out of the main planner record
// once each job is safely stored by itself. Until then the job stays in the planner record as before.
let openApp = -1, callApp = -1;
const JL = [], JR = new Map(); // the list, and what is known about each stored job: { s: text, u: changed at, cu: online copy, loc: on device, del }
let jdb = null, jReady = false, jCloud = false, jPulling = false, jPushing = false, jErr = '', jT = 0, jPT = 0, jPAt = 0;
const online = () => { try { return !!(useFirebaseSync && db); } catch (e) { return false; } };
const jCol = () => db.collection('households').doc('my-household').collection('jobs');
const jSettled = () => jReady && (!online() || jCloud);
const jSafe = id => { const r = JR.get(id); return !!(r && r.loc && (!online() || r.cu)); };
const jBusy = () => { const e = document.activeElement; return !!(e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && e.type !== 'checkbox' && e.closest('#plannerRoot')); };
function jDraw() { const b = document.createElement('button'); b.dataset.act = 'c-noop'; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }
const jWait = new Map(); // changes still being written to the device
// closing the tab: keep the last edits in a place that saves instantly, and pick them up next time
function jLeave() {
  jFlush(); if (!jWait.size) return;
  try { localStorage.setItem('careerPend', JSON.stringify([...jWait.keys()].map(id => { const { s, u, cu, del } = JR.get(id); return { id, s, u, cu, del }; }))); } catch (e) {}
}
function jPut(ids) {
  if (!jdb || !ids.length) return;
  try {
    const sent = {}; ids.forEach(id => { sent[id] = JR.get(id).u; });
    const t = jdb.transaction('jobs', 'readwrite'), o = t.objectStore('jobs');
    ids.forEach(id => { const r = JR.get(id); o.put({ id, s: r.s, u: r.u, cu: r.cu || 0, del: r.del ? 1 : 0 }); });
    ids.forEach(id => jWait.set(id, JR.get(id).u));
    t.oncomplete = () => { let fresh = 0; ids.forEach(id => { if (sent[id] === jWait.get(id)) jWait.delete(id); }); ids.forEach(id => { const r = JR.get(id); if (r && !r.loc) { r.loc = 1; fresh = 1; } }); if (fresh) PL.save(); };
    t.onerror = t.onabort = () => console.error('[career] device save failed', t.error);
  } catch (e) { console.error('[career] device save failed', e); }
}
// put one stored job into the list, in place, so open jobs keep their position
function jApply(id, rec) {
  const at = JL.findIndex(a => a.id === id), old = JR.get(id) || {};
  JR.set(id, { ...old, ...rec });
  if (rec.del) { if (at >= 0) { JL.splice(at, 1); if (openApp === at) openApp = -1; else if (openApp > at) openApp--; if (callApp === at) callApp = -1; else if (callApp > at) callApp--; } }
  else if (at >= 0) JL[at] = JSON.parse(rec.s); else JL.push(JSON.parse(rec.s));
}
// jobs still sitting inside the planner record (older version, or not stored by themselves yet)
function jTake(list) {
  list.forEach((a, n) => {
    const u = a._u || 1, x = { ...a }; delete x._u; if (!x.id) x.id = 'a' + (Date.parse(x.date) || 1) + '-' + n;
    const r = JR.get(x.id); if (!r || u > r.u) jApply(x.id, { s: JSON.stringify(x), u, del: 0 });
  });
}
function jAttach(c) {
  if (c.apps === JL) return;
  jTake(arr(c.apps)); delete c.apps;
  Object.defineProperty(c, 'apps', { value: JL, enumerable: false });
  Object.defineProperty(c, 'toJSON', { enumerable: false, value() { jSoon(); return { ...this, apps: JL.filter(a => !jSafe(a.id)).map(a => ({ ...a, _u: (JR.get(a.id) || {}).u || Date.now() })) }; } });
  jCloud = false; jSoon();
}
// go online after ms, keeping an earlier turn if one is already set
function jLater(ms) { const at = Date.now() + ms; if (jPT && jPAt <= at) return; clearTimeout(jPT); jPAt = at; jPT = setTimeout(() => { jPT = 0; if (jCloud) jPush(); else jPull(); }, ms); }
const jSoon = () => { if (!jT) jT = setTimeout(() => { jT = 0; jFlush(); }, 150); };
function jFlush() {
  if (!jReady) return;
  const have = new Set(), ch = [];
  JL.forEach(a => { if (!a.id) a.id = 'a' + Date.now(); have.add(a.id); const s = JSON.stringify(a), r = JR.get(a.id); if (!r || r.s !== s || r.del) { JR.set(a.id, { ...r, s, u: Date.now(), del: 0 }); ch.push(a.id); } else if (!r.loc) ch.push(a.id); });
  JR.forEach((r, id) => { if (!have.has(id) && !r.del) { JR.set(id, { ...r, s: '', u: Date.now(), del: 1 }); ch.push(id); } });
  jPut(ch);
  if (online()) jLater(jCloud ? 1000 : 0);
}
function jFail(e) { console.error('[career] job sync failed', e.code, e.message); const m = 'Your jobs are saved on this device but not online yet (' + (e.code || e.message) + '). It will try again by itself.'; if (m !== jErr) { jErr = m; if (!jBusy()) jDraw(); } jLater(30000); }
async function jPull() {
  if (jPulling || !online()) return; jPulling = true;
  try {
    const q = await jCol().get();
    while (jBusy()) await new Promise(r => setTimeout(r, 500)); // never move the list while you are typing
    const seen = new Set(), put = []; let ch = 0;
    q.forEach(d => { const x = d.data(), r = JR.get(d.id); seen.add(d.id);
      if (!r || x.u > r.u) { jApply(d.id, { s: x.del ? '' : JSON.stringify(x.a), u: x.u, cu: x.u, del: x.del ? 1 : 0 }); put.push(d.id); ch = 1; }
      else if (r.cu !== x.u) { r.cu = x.u; put.push(d.id); } });
    JR.forEach((r, id) => { if (r.cu && !seen.has(id)) r.cu = 0; });
    jCloud = true; jErr = ''; jPut(put); PL.save(); if (ch) jDraw(); jPush();
  } catch (e) { jFail(e); } finally { jPulling = false; }
}
async function jPush() {
  if (jPushing || !jCloud || !online()) return; jPushing = true;
  try {
    const todo = [...JR].filter(([, r]) => r.u !== r.cu).map(([id]) => id); let fresh = 0;
    for (let i = 0; i < todo.length; i += 20) await Promise.all(todo.slice(i, i + 20).map(async id => {
      const { s, u, del } = JR.get(id); await jCol().doc(id).set(del ? { u, del: 1 } : { u, a: JSON.parse(s) });
      const r = JR.get(id); if (!r.cu) fresh = 1; r.cu = u; jPut([id]);
    }));
    if (jErr) { jErr = ''; if (!jBusy()) jDraw(); }
    if (fresh) PL.save();
    if ([...JR.values()].some(r => r.u !== r.cu)) jLater(1000);
  } catch (e) { jFail(e); } finally { jPushing = false; }
}
(() => {
  const go = rows => { if (jReady) return; rows.forEach(r => { const o = JR.get(r.id); if (!o || r.u >= o.u) jApply(r.id, { s: r.s, u: r.u, cu: r.cu, del: r.del, loc: 1 }); });
    try { JSON.parse(localStorage.getItem('careerPend') || '[]').forEach(r => { const o = JR.get(r.id); if (!o || r.u > o.u) jApply(r.id, { ...r, cu: r.cu || 0, loc: 0 }); }); localStorage.removeItem('careerPend'); } catch (e) {}
    jReady = true; jSoon(); jDraw(); };
  const no = e => { if (!jReady) { console.warn('[career] device job storage unavailable', e); go([]); } };
  try {
    const q = indexedDB.open('careerJobs', 1); setTimeout(() => no('timeout'), 5000);
    q.onupgradeneeded = () => q.result.createObjectStore('jobs', { keyPath: 'id' });
    q.onerror = () => no(q.error);
    q.onsuccess = () => { if (jReady) return; const d = q.result, g = d.transaction('jobs').objectStore('jobs').getAll(); g.onsuccess = () => { if (jReady) return; jdb = d; go(g.result); }; g.onerror = () => no(g.error); };
  } catch (e) { setTimeout(() => no(e), 0); }
})();
document.addEventListener('visibilitychange', () => { if (document.hidden) jLeave(); });
window.addEventListener('pagehide', jLeave);
function ens() {
  const p = P();
  if (!p.career || !p.career.v) { p.career = seed(); PL.save(); }
  const c = p.career; jAttach(c);
  // keep tasks with auto rules in step with the rest of the data
  const sc = secDate(c), apCount = c.apps.filter(applied).length;
  c.tasks.forEach(t => {
    if (t.auto === 'apps' && jSettled()) t.x = apCount >= t.n;
    if (t.lab) t.x = !!(c.labs[t.lab] && c.labs[t.lab].done);
    if (t.sync === 'exam' && c.sec.booked && c.sec.exam) t.due = c.sec.exam;
    if (t.sync === 'target' && c.target) t.due = c.target;
  });
  if (c.sec.passed) c.chk.L1c1 = true;
  return c;
}
const secDate = c => c.sec.booked && c.sec.exam ? c.sec.exam : c.sec.plan;

// ---------- Security+ plan ----------
const OBJ = D.objectives;
function secAssign(c, date) {
  const exam = secDate(c), left = dayDiff(date, exam), objs = c.sec.objs, isDone = o => !!(objs[o.id] && objs[o.id].done);
  const open = OBJ.filter(o => !isDone(o)), doneToday = OBJ.filter(o => isDone(o) && objs[o.id].on === date);
  const remain = open.length + doneToday.length;
  if (!remain) return { phase: 'practice', ids: [] };
  const reserve = 4, per = Math.max(1, Math.ceil(remain / Math.max(1, left - reserve)));
  const ids = [...doneToday, ...open.slice(0, Math.max(0, per - doneToday.length))].map(o => o.id).sort((x, y) => OBJ.findIndex(o => o.id === x) - OBJ.findIndex(o => o.id === y));
  return { phase: left <= reserve ? 'crunch' : 'study', ids };
}
const qToday = (c, d) => (c.sec.qd[d] && c.sec.qd[d].n) || 0;

// ---------- daily items ----------
function dailyItems(c, d) {
  const items = [], dl = c.daily[d] || {}, as = secAssign(c, d);
  if (!c.sec.passed) items.push({ k: 'secpx', label: 'Security+ study session, 60 min', done: !!dl.secpx, sub: 'sec' });
  const lab = c.tasks.find(t => t.lab && !t.x);
  items.push({ k: 'tech', label: 'Technical practice, 60 min' + (lab ? ': ' + lab.t : ''), done: !!dl.tech, sub: lab ? 'labs' : null });
  const n = c.apps.filter(a => a.date === d && applied(a)).length;
  items.push({ k: 'apps', label: 'Submit 2 to 3 qualified applications (' + n + ' today)', auto: true, done: n >= 2, sub: 'apps' });
  items.push({ k: 'doc', label: 'Write down the technical work you did today', done: !!dl.doc });
  if (pd(d).getDay() === 0) items.push({ k: 'review', label: 'Sunday weekly progress review', done: !!dl.review });
  const fu = c.apps.map((a, i) => ({ a, i })).filter(x => fuDue(x.a, d)).sort((x, y) => fuDate(x.a).localeCompare(fuDate(y.a)));
  fu.slice(0, 5).forEach(({ a, i }) => items.push({ k: 'fu' + i, label: 'Follow up: ' + (a.co || 'application'), done: false, fu: i }));
  if (fu.length > 5) items.push({ k: 'fumore', label: (fu.length - 5) + ' more follow ups. See Applications, Follow up due', auto: true, done: false, sub: 'apps' });
  return items;
}
function dueTasks(c, d) {
  const open = c.tasks.map((t, i) => ({ ...t, i })).filter(t => !t.x && t.due);
  const over = open.filter(t => t.due < d).sort((a, b) => a.due.localeCompare(b.due));
  const today = open.filter(t => t.due === d);
  const soon = open.filter(t => t.due > d && t.due <= addDays(d, 2)).sort((a, b) => a.due.localeCompare(b.due));
  return { over, today, soon };
}
const fuDate = a => a.fu || (a.date && a.status === 'Applied' ? addDays(a.date, 7) : '');
const fuDue = (a, d) => !!(a.status === 'Applied' && fuDate(a) && fuDate(a) <= d && !a.fuDone);
function logToday(c) {
  if (!jSettled()) return;
  const d = todayS(), it = dailyItems(c, d), v = [it.filter(x => x.done).length, it.length];
  if (!c.hist[d] || c.hist[d][0] !== v[0] || c.hist[d][1] !== v[1]) { c.hist[d] = v; PL.save(); }
}
const dayDone = (c, d) => { const h = c.hist[d]; return !!(h && h[1] && h[0] === h[1]); };
function streak(c) { let n = 0, d = todayS(); if (!dayDone(c, d)) d = addDays(d, -1); while (dayDone(c, d)) { n++; d = addDays(d, -1); } return n; }
function weekPct(c) { const t = pd(todayS()), mon = addDays(todayS(), -((t.getDay() + 6) % 7)); let a = 0, b = 0; for (let i = 0; i < 7; i++) { const h = c.hist[addDays(mon, i)]; if (h) { a += h[0]; b += h[1]; } } return pct(a, b); }

// ---------- stats ----------
const lvItems = (l) => [['s', l.s], ['c', l.c], ['p', l.p], ['m', l.m]].flatMap(([k, a]) => a.map((t, i) => ({ key: 'L' + l.n + k + i, t, k })));
const lvPct = (c, l) => { const it = lvItems(l); return pct(it.filter(x => c.chk[x.key]).length, it.length); };
function curLevel(c) { return D.levels.find(l => lvPct(c, l) < 100) || D.levels[4]; }
function xp(c) {
  const objs = Object.values(c.sec.objs).filter(o => o.done).length, q = Object.values(c.sec.quiz).filter(x => x.ok).length;
  const apps = c.apps.filter(applied).length, iv = c.apps.filter(a => a.ivDate || ['Interview', 'Offer'].includes(a.status)).length;
  const days = Object.keys(c.hist).filter(d => dayDone(c, d)).length, done = c.tasks.filter(t => t.x && !t.auto).length;
  return apps * 15 + iv * 25 + days * 20 + done * 10;
}
function secStats(c) {
  const dom = D.domains.map(dm => {
    const os = OBJ.filter(o => o.d === dm.n), st = os.filter(o => c.sec.objs[o.id] && c.sec.objs[o.id].done).length;
    const qs = D.questions.filter(q => q.d === dm.n && c.sec.quiz[q.id]), ok = qs.filter(q => c.sec.quiz[q.id].ok).length;
    const cf = os.map(o => +(c.sec.objs[o.id] && c.sec.objs[o.id].conf) || 0).filter(Boolean);
    return { ...dm, total: os.length, studied: st, answered: qs.length, correct: ok, acc: qs.length ? pct(ok, qs.length) : null, conf: cf.length ? cf.reduce((a, b) => a + b, 0) / cf.length : null };
  });
  const studied = dom.reduce((n, x) => n + x.studied, 0), ans = dom.reduce((n, x) => n + x.answered, 0), cor = dom.reduce((n, x) => n + x.correct, 0);
  return { dom, studied, ans, cor, acc: ans ? pct(cor, ans) : null };
}
const scorePct = s => s.scale === '100' ? +s.score : +s.score / 900 * 100;
function readiness(c) {
  const st = secStats(c), last = c.sec.scores.filter(s => s.score !== '' && s.score != null).slice(-2), checks = [];
  checks.push({ ok: st.studied === OBJ.length, t: 'All ' + OBJ.length + ' objectives studied (' + st.studied + ' done)' });
  checks.push({ ok: st.ans >= 40 && st.acc >= 80, t: 'Quiz accuracy 80% or higher over at least 40 questions' + (st.ans ? ' (now ' + st.acc + '% over ' + st.ans + ')' : ' (none answered yet)') });
  const weak = st.dom.filter(x => x.answered >= 5 && x.acc < 70);
  checks.push({ ok: !weak.length && st.ans >= 40, t: 'No domain below 70% on quiz questions' + (weak.length ? ' (' + weak.map(x => 'D' + x.n).join(', ') + ' below)' : '') });
  const avg = last.length ? last.reduce((n, s) => n + scorePct(s), 0) / last.length : null;
  checks.push({ ok: last.length >= 2 && avg >= 83.3 + 5, t: 'Last two practice exams average at least 88% (passing is 750 of 900, about 83%)' + (avg != null ? ' (now ' + Math.round(avg) + '%)' : ' (no practice exams logged)') });
  const n = checks.filter(x => x.ok).length;
  let label = 'Not ready yet', cls = 'bad';
  if (n === 4) { label = 'Ready to test'; cls = 'ok'; } else if (n >= 3 || (st.studied >= 24 && last.length)) { label = 'Close: fix the open items'; cls = 'mid'; } else if (st.studied >= 14) { label = 'On track, keep going'; cls = 'mid'; }
  return { checks, label, cls, n };
}
function weakList(c) {
  const out = [], st = secStats(c);
  st.dom.forEach(x => { if (x.answered >= 5 && x.acc < 70) out.push({ d: x.n, t: 'Domain ' + x.n + ' quiz accuracy is ' + x.acc + '%', why: 'quiz' }); });
  OBJ.forEach(o => { const s = c.sec.objs[o.id] || {}; if (s.done && s.conf && s.conf <= 2) out.push({ d: o.d, t: o.id + ' ' + o.t, why: 'You rated confidence ' + s.conf + '/5' }); });
  const missed = D.questions.filter(q => c.sec.quiz[q.id] && !c.sec.quiz[q.id].ok);
  if (missed.length) out.push({ d: 0, t: missed.length + ' question' + (missed.length > 1 ? 's' : '') + ' answered wrong most recently', why: 'review' });
  return out;
}

// ---------- JD matcher ----------
function jdAnalyze(c, text) {
  if (!text || text.length < 20) return null;
  const hit = D.skills.filter(s => new RegExp(s.re, 'i').test(text)), have = hit.filter(s => c.have[s.k]), gap = hit.filter(s => !c.have[s.k]);
  const yrs = [...text.matchAll(/(\d+)\s*\+?\s*(?:-\s*\d+\s*)?years?/gi)].map(m => +m[1]).filter(n => n < 15);
  const pay = [...text.matchAll(/\$\s?(\d{2,3}(?:,\d{3})?(?:\.\d+)?)\s*(k|\/\s*h(?:ou)?r|per hour|an hour|\/\s*yr|per year|annually)?/gi)].slice(0, 4).map(m => m[0].trim());
  return { hit, have, gap, pct: hit.length ? pct(have.length, hit.length) : null, yrs: yrs.length ? Math.max(...yrs) : null, pay,
    remote: /\bremote\b|work from home|wfh|telecommut/i.test(text), hybrid: /hybrid/i.test(text), onsite: /on-?site|in[- ]office|in person/i.test(text),
    oncall: /on-?call|after[- ]hours|rotating/i.test(text), weekend: /weekend|saturday|sunday|holiday/i.test(text), shift: /shift|nights?|overnight/i.test(text) };
}
const annual = a => { const lo = +a.payLo || 0, hi = +a.payHi || 0, m = a.payType === 'hr' ? 2080 : 1; return { lo: lo * m, hi: hi * m }; };

// ---------- helpers for HTML ----------
const P_ = (path, ph, cls, type, extra) => `<input ${type ? `type="${type}"` : ''} class="${cls || ''}" data-p="${path}" placeholder="${ph || ''}" value="${esc(PL.getp(path))}" ${extra || ''}>`;
const TA = (path, ph, rows) => `<textarea data-p="${path}" rows="${rows || 3}" placeholder="${ph || ''}">${esc(PL.getp(path))}</textarea>`;
const SEL = (path, opts, r) => `<select data-p="${path}" ${r ? 'data-r="1"' : ''}>${opts.map(o => { const [v, n] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${PL.getp(path) === v ? 'selected' : ''}>${esc(n)}</option>`; }).join('')}</select>`;
const bar = p => `<i class="cp-bar"><u style="width:${Math.max(0, Math.min(100, p))}%"></u></i>`;
const B = (act, label, attrs, cls) => `<button class="pl-btn ${cls || ''}" data-act="${act}" ${attrs || ''}>${label}</button>`;

// ---------- dashboard ----------
function dashboard(c) {
  const t = todayS(), it = dailyItems(c, t), dn = it.filter(x => x.done).length, lv = curLevel(c), lp = lvPct(c, lv);
  const exam = secDate(c), left = dayDiff(t, exam), st = secStats(c);
  const labs = c.tasks.filter(x => x.lab), labsDone = labs.filter(x => x.x).length;
  const apps = c.apps.filter(applied).length, nextAp = c.tasks.filter(x => x.auto === 'apps' && !x.x).sort((a, b) => a.due.localeCompare(b.due))[0];
  const ivs = c.apps.filter(a => a.ivDate && a.ivDate >= t && !a.ivDone).length;
  const q = c.qual, qh = q.filter(x => x.s === 'have').length;
  const next = c.tasks.filter(x => !x.x && x.due).sort((a, b) => a.due.localeCompare(b.due))[0];
  const over = c.tasks.filter(x => !x.x && x.due && x.due < t).length;
  const tl = dayDiff(t, c.target);
  const tile = (h, big, sub, extra) => `<div class="cp-tile"><small>${h}</small><b>${big}</b><span>${sub || ''}</span>${extra || ''}</div>`;
  return `<section class="cp-dash"><div class="cp-dhead"><div><small>CAREER PATH</small><h2>Level ${lv.n}: ${esc(lv.t)}</h2><span class="cp-sal">${money(c.pay[lv.n].lo * 1000)} to ${money(c.pay[lv.n].hi * 1000)} target range</span></div>
    <div class="cp-xp"><b>${xp(c)} XP</b>${bar(lp)}<small>${lp}% of Level ${lv.n} complete</small></div></div>
    <div class="cp-chips"><span class="cp-chip ${streak(c) ? 'ok' : ''}">🔥 ${streak(c)} day streak</span><span class="cp-chip">Week ${weekPct(c)}%</span><span class="cp-chip ${over ? 'bad' : 'ok'}">${over ? over + ' overdue' : 'Nothing overdue'}</span></div>
    <div class="cp-tiles">
    ${tile("Today's assignments", dn + '/' + it.length, 'done today', bar(pct(dn, it.length)))}
    ${tile('Security+ countdown', c.sec.passed ? 'Passed' : left + ' days', c.sec.passed ? 'Great work' : (c.sec.booked && c.sec.exam ? 'Booked: ' + fmt(exam) : 'Not booked. Plan: ' + fmt(exam)))}
    ${tile('Technical labs', labsDone + '/' + labs.length, 'labs complete', bar(pct(labsDone, labs.length)))}
    ${tile('Applications submitted', apps, nextAp ? 'Next goal: ' + nextAp.n + ' by ' + fmt(nextAp.due) : 'All checkpoints met')}
    ${tile('Interviews scheduled', ivs, ivs ? 'upcoming' : 'none yet')}
    ${tile('Qualifications', qh + '/' + q.length, 'in hand')}
    ${tile('Next milestone', next ? esc(next.t.length > 46 ? next.t.slice(0, 44) + '…' : next.t) : 'None', next ? 'Due ' + fmt(next.due) : '')}
    ${tile('Target employment date', tl >= 0 ? tl + ' days' : 'Past', fmt(c.target, { month: 'short', day: 'numeric', year: 'numeric' }), `<input type="date" class="cp-mini" data-p="career.target" data-r="1" value="${c.target}">`)}
    ${tile('Security+ checklist', secDone(c) + '/' + SEC_LIST.length, 'steps done', bar(pct(secDone(c), SEC_LIST.length)))}
    </div></section>`;
}

// ---------- views ----------
function vToday(c) {
  const t = todayS(), it = dailyItems(c, t), { over, today, soon } = dueTasks(c, t);
  const row = x => `<label class="pl-row"><input type="checkbox" ${x.done ? 'checked' : ''} ${x.auto ? 'disabled' : ''} ${x.fu !== undefined ? `data-act="c-fudone" data-i="${x.fu}"` : (x.auto ? '' : `data-p="career.daily.${t}.${x.k}" data-r="1"`)}><span class="${x.done ? 'done' : ''}">${esc(x.label)}</span>${x.sub ? `<button class="pl-x" data-act="c-sub" data-v="${x.sub}" title="Open">›</button>` : ''}</label>`;
  const trow = (x, od) => `<div class="pl-row"><input type="checkbox" data-p="career.tasks.${x.i}.x" data-r="1" ${x.auto || x.lab ? 'disabled' : ''}><span>${esc(x.t)} <small class="${od ? 'cp-late' : ''}">${od ? 'overdue ' + dayDiff(x.due, t) + ' d (was ' + fmt(x.due) + ')' : 'due ' + (x.due === t ? 'today' : fmt(x.due))} · ${x.area}</small></span>${od ? `<button class="pl-x" data-act="c-snooze" data-i="${x.i}" data-n="0" title="Move to today">today</button><button class="pl-x" data-act="c-snooze" data-i="${x.i}" data-n="1" title="Move to tomorrow">+1</button>` : ''}</div>`;
  const up = c.tasks.map((x, i) => ({ ...x, i })).filter(x => !x.x && x.due > addDays(t, 2) && x.due <= addDays(t, 14)).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)).map(d => { const h = c.hist[d]; return `<div class="cp-day ${dayDone(c, d) ? 'ok' : h ? 'part' : ''}"><small>${pd(d).toLocaleDateString('en-US', { weekday: 'short' })}</small><b>${h ? h[0] + '/' + h[1] : '-'}</b></div>`; }).join('');
  const st = secStats(c), apps = c.apps.filter(applied).length, daysDone = Object.keys(c.hist).filter(d => dayDone(c, d)).length;
  return `<div class="pl-grid">
    <div class="pl-card" style="grid-column:span 2"><h3>Today: ${fmt(t, { weekday: 'long', month: 'long', day: 'numeric' })}</h3>
      ${over.length ? `<div class="cp-over"><h4>Overdue, do these first</h4>${over.map(x => trow(x, true)).join('')}</div>` : ''}
      <h4>Daily routine</h4>${it.map(row).join('')}
      <h4>Due today and next two days</h4>${[...today, ...soon].map(x => trow(x, false)).join('') || '<p class="pl-empty">Nothing else due. Use the extra time on Security+ practice.</p>'}</div>
    <div class="pl-card"><h3>Last 7 days</h3><div class="cp-days">${days}</div><p class="pl-empty">Streak: ${streak(c)} days. This week: ${weekPct(c)}%.</p>
      <h4>Coming up (14 days)</h4>${up.map(x => `<div class="pl-row"><span>${esc(x.t)}</span><small>${fmt(x.due)}</small></div>`).join('') || '<p class="pl-empty">Nothing else this fortnight.</p>'}
      <h4>Accomplishments</h4><div class="cp-stats"><div><b>${apps}</b><small>applications</small></div><div><b>${c.tasks.filter(x => x.lab && x.x).length}</b><small>labs</small></div><div><b>${daysDone}</b><small>full days</small></div></div></div></div>
    ${badges(c)}`;
}
function badges(c) {
  const st = secStats(c), apps = c.apps.filter(applied).length, iv = c.apps.some(a => a.ivDate || a.status === 'Interview');
  const list = [['First application', apps >= 1], ['10 applications', apps >= 10], ['25 applications', apps >= 25], ['First lab done', c.tasks.some(x => x.lab && x.x)], ['All 4 labs', c.tasks.filter(x => x.lab).every(x => x.x)], ['7-day streak', streak(c) >= 7],
    ['Exam booked', c.sec.booked], ['Security+ passed', c.sec.passed], ['First interview', iv], ['Job offer', c.apps.some(a => a.status === 'Offer')]];
  return `<div class="pl-card"><h3>Badges</h3><div class="cp-badges">${list.map(([n, ok]) => `<span class="cp-badge ${ok ? 'on' : ''}">${ok ? '★' : '☆'} ${n}</span>`).join('')}</div></div>`;
}
function vRoad(c) {
  const sel = D.levels.find(l => l.n === c.lv) || D.levels[0], cur = curLevel(c);
  const nodes = D.levels.map((l, i) => { const p = lvPct(c, l); return `<button class="cp-node ${l.n === c.lv ? 'sel' : ''} ${l.n === cur.n ? 'cur' : ''} ${l.n > cur.n ? 'lock' : ''}" data-act="c-lv" data-v="${l.n}"><span class="cp-ring" style="--p:${p}"><b>${l.n}</b></span><em>${esc(l.t)}</em><small>${money(c.pay[l.n].lo * 1000)} to ${money(c.pay[l.n].hi * 1000)}</small><small>${p}%</small></button>${i < 4 ? '<span class="cp-link"></span>' : ''}`; }).join('');
  const cols = [['s', 'Required skills'], ['c', 'Recommended certifications'], ['p', 'Practical projects'], ['m', 'Experience milestones']];
  const it = lvItems(sel);
  return `<div class="pl-card"><h3>Five-year roadmap</h3><p class="pl-empty">Salary ranges are adjustable targets, not guaranteed outcomes. Tap a level to see what it takes. You are on Level ${cur.n}.</p><div class="cp-path">${nodes}</div></div>
    <div class="pl-card"><div class="pl-row"><h3 style="margin:0">Level ${sel.n}: ${esc(sel.t)}</h3><b>${lvPct(c, sel)}%</b></div>${bar(lvPct(c, sel))}
    <div class="pl-two"><label>Target low ($K)<input type="number" data-p="career.pay.${sel.n}.lo" data-r="1" value="${c.pay[sel.n].lo}"></label><label>Target high ($K)<input type="number" data-p="career.pay.${sel.n}.hi" data-r="1" value="${c.pay[sel.n].hi}"></label></div></div>
    <div class="pl-grid cp-four">${cols.map(([k, n]) => { const xs = it.filter(x => x.k === k); return `<div class="pl-card"><h3>${n}</h3><small>${xs.filter(x => c.chk[x.key]).length} of ${xs.length}</small>${xs.map(x => `<label class="pl-row"><input type="checkbox" data-p="career.chk.${x.key}" data-r="1" ${c.chk[x.key] ? 'checked' : ''}><span class="${c.chk[x.key] ? 'done' : ''}">${esc(x.t)}</span></label>`).join('')}</div>`; }).join('')}</div>`;
}

// quiz / flashcards session state (not saved)
let QZ = null, FC = null, secOpen = 0;
const shuf = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
function startQuiz(c, d) {
  let pool = D.questions.filter(q => d === 'all' || d === 'miss' ? true : q.d === +d);
  if (d === 'miss') pool = pool.filter(q => c.sec.quiz[q.id] && !c.sec.quiz[q.id].ok);
  const fresh = pool.filter(q => !c.sec.quiz[q.id]), rest = pool.filter(q => c.sec.quiz[q.id]);
  const ids = [...shuf(fresh), ...shuf(rest)].slice(0, 10).map(q => q.id);
  QZ = ids.length ? { ids, i: 0, pick: null, ok: 0, order: null, d } : { empty: true };
  if (QZ.ids) QZ.order = shuf([0, 1, 2, 3]);
}
function vQuiz(c) {
  if (!QZ) return '';
  if (QZ.empty) return `<div class="pl-card"><h3>Practice questions</h3><p class="pl-empty">No questions match. Try another domain.</p>${B('c-qend', 'Close')}</div>`;
  if (QZ.i >= QZ.ids.length) return `<div class="pl-card"><h3>Round complete</h3><b class="pl-big">${QZ.ok} / ${QZ.ids.length}</b><p class="pl-empty">Saved to your progress. Missed questions come back in "Review missed".</p>${B('c-qend', 'Done')}</div>`;
  const q = D.questions.find(x => x.id === QZ.ids[QZ.i]), ans = QZ.pick != null;
  return `<div class="pl-card cp-quiz"><div class="pl-row"><h3 style="margin:0">Question ${QZ.i + 1} of ${QZ.ids.length}</h3><small>Domain ${q.d}</small></div><p class="cp-q">${esc(q.q)}</p>
    ${QZ.order.map(oi => `<button class="cp-opt ${ans ? (oi === q.c ? 'ok' : oi === QZ.pick ? 'bad' : '') : ''}" ${ans ? 'disabled' : ''} data-act="c-qpick" data-i="${oi}">${esc(q.a[oi])}</button>`).join('')}
    ${ans ? `<p class="cp-exp"><b>${QZ.pick === q.c ? 'Correct.' : 'Not quite.'}</b> ${esc(q.e)}</p>${B('c-qnext', QZ.i + 1 >= QZ.ids.length ? 'Finish' : 'Next', '', 'on')}` : ''}</div>`;
}
function vFlash(c) {
  if (!FC) return '';
  const f = D.flashcards.find(x => x.id === FC.ids[FC.i]);
  if (!f) return `<div class="pl-card"><h3>Flashcards</h3><p class="pl-empty">Deck finished.</p>${B('c-fend', 'Close')}</div>`;
  return `<div class="pl-card cp-flash"><div class="pl-row"><h3 style="margin:0">Card ${FC.i + 1} of ${FC.ids.length}</h3><small>Domain ${f.d}</small></div>
    <button class="cp-card" data-act="c-fflip">${FC.flip ? esc(f.b) : '<b>' + esc(f.f) + '</b><small>Tap to see the answer</small>'}</button>
    ${FC.flip ? `<div class="pl-add">${B('c-fgot', 'I knew it', '', 'on')}${B('c-fagain', 'Review again')}</div>` : ''}${B('c-fend', 'Close')}</div>`;
}
const SEC_LIST = ['Decide the exam date (about 2 to 3 weeks out) and write it in the box above', 'Buy the exam voucher (paid by you, outside this app)', 'Book the testing slot (test center or online) and mark "Exam booked"', 'Pick one study course and one practice exam source (see free resources below)', 'Finish the course', 'Take a full practice exam and log the score', 'Review the topics you missed', 'Take a second practice exam and log the score', 'Prepare for exam day: ID, test site or online setup, early night', 'Take the exam', 'Mark "I passed Security+" and add it to your resume'];
const secDone = c => SEC_LIST.filter((_, i) => c.sec.list && c.sec.list[i]).length;
function vSec(c) {
  const s = c.sec, t = todayS(), left = dayDiff(t, secDate(c));
  const booking = `<div class="pl-card"><h3>Exam date</h3><b class="pl-big">${s.passed ? 'Passed' : left + ' days'}</b><small>${s.booked && s.exam ? 'Exam date ' + fmt(s.exam, { weekday: 'long', month: 'long', day: 'numeric' }) : 'Not booked. Planning date: ' + fmt(s.plan, { weekday: 'long', month: 'long', day: 'numeric' })}</small>
    <label class="pl-row"><input type="checkbox" data-p="career.sec.voucher" data-r="1" ${s.voucher ? 'checked' : ''}><span>Voucher purchased</span></label>
    <label class="pl-row"><input type="checkbox" data-p="career.sec.booked" data-r="1" ${s.booked ? 'checked' : ''}><span>Exam booked</span></label>
    ${s.booked ? `<div class="pl-two"><label>Exam date<input type="date" data-p="career.sec.exam" data-r="1" value="${s.exam}"></label><label>Where<input data-p="career.sec.site" placeholder="Test center or online" value="${esc(s.site)}"></label></div>` : `<label>Planning date<input type="date" data-p="career.sec.plan" data-r="1" value="${s.plan}"></label>`}
    <label class="pl-row"><input type="checkbox" data-act="c-passed" ${s.passed ? 'checked' : ''}><span>I passed Security+</span></label>
    <p class="pl-empty">Exam (SY0-701): up to 90 questions, 90 minutes, passing score 750 on a scale of 100 to 900.</p></div>`;
  const list = `<div class="pl-card"><h3>Security+ task list <small>${secDone(c)} of ${SEC_LIST.length} done</small></h3>${SEC_LIST.map((x, i) => `<label class="pl-row"><input type="checkbox" data-p="career.sec.list.${i}" data-r="1" ${s.list && s.list[i] ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>`;
  const scores = `<div class="pl-card"><h3>Practice exam scores</h3><p class="pl-empty">Enter real scores from practice exams you take.</p>
    ${s.scores.map((x, i) => `<div class="pl-row cp-sc"><input type="date" data-p="career.sec.scores.${i}.d" value="${x.d || ''}"><input data-p="career.sec.scores.${i}.src" placeholder="Source" value="${esc(x.src || '')}"><input type="number" data-p="career.sec.scores.${i}.score" data-r="1" placeholder="Score" value="${x.score ?? ''}" style="width:80px"><select data-p="career.sec.scores.${i}.scale" data-r="1"><option value="900" ${x.scale !== '100' ? 'selected' : ''}>of 900</option><option value="100" ${x.scale === '100' ? 'selected' : ''}>%</option></select><button class="pl-x" data-act="c-delscore" data-i="${i}">×</button></div>`).join('')}
    ${B('c-addscore', 'Add score')}</div>`;
  const res = `<div class="pl-card"><h3>Free study resources</h3>${D.resources.map(r => `<p class="pl-link"><a href="${r[1]}" target="_blank" rel="noopener">${esc(r[0])}</a></p>`).join('')}<small>Official exam: SY0-701 (English version retires June 11, 2027).</small></div>`;
  return `<div class="pl-grid">${booking}${list}</div><div class="pl-grid">${scores}${res}</div><div class="pl-card"><h3>Notes</h3>${TA('career.sec.notes', 'Notes, things to review', 5)}</div>`;
}

let fAll = 'All', jq = '', jMax = 25;
// Job file: everything about one application (overview, match, first call, posting, call notes)
let appTab = 'ov', editOn = false, impOpen = false, impTxt = '', impMsg = '', impDup = null;
const ATABS = [['ov', 'Overview'], ['match', 'Why I match'], ['call', 'First call'], ['post', 'Job posting'], ['det', 'Details and notes']];
const LVL = [['strong', 'Strong match'], ['partial', 'Partly'], ['gap', 'Gap']];
const NEWROW = { must: '', duties: '', watch: '', ask: '', match: { need: '', proof: '', lvl: 'strong', say: '' }, qa: { q: '', a: '' } };
const arr = x => Array.isArray(x) ? x : [];
const nl = t => esc(t).replace(/\n/g, '<br>');
const safeUrl = u => /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
const closed = a => ['Rejected', 'Withdrawn'].includes(a.status);
(() => { const st = document.createElement('style'); st.textContent = `
.cj-tabs{margin:10px 0 4px}.cj-list{margin:0;padding-left:18px;font-size:14px;line-height:1.5}.cj-list li{margin:3px 0}
.cj-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.cj-facts div{background:var(--bg-tertiary);border-radius:12px;padding:9px 12px;font-size:14px;overflow-wrap:anywhere}.cj-facts small{display:block}.cj-facts a{color:var(--text-primary)}
.cj-m{border:1px solid var(--border-color);border-radius:12px;padding:10px 12px;margin:8px 0;font-size:14px;line-height:1.45}.cj-m p{margin:4px 0 0}.cj-m .cj-h{display:flex;gap:8px;align-items:flex-start}.cj-m .cj-h b{flex:1}
.cj-qa{background:var(--bg-tertiary);border-radius:12px;padding:12px 14px;margin:8px 0;line-height:1.55}.cj-qa b{display:block;margin-bottom:4px}
.cj-ed{border:1px solid var(--border-color);border-radius:12px;padding:8px 10px;margin:8px 0}.cj-ed .pl-x{float:right}
.cj-call{display:grid;grid-template-columns:3fr 2fr;gap:12px;align-items:start}.cj-call .cj-qa{font-size:16px}.cj-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.cj-top h2{flex:1;min-width:200px;font-size:20px}
@media(max-width:600px){.cp-app>.pl-row{flex-wrap:wrap}.cp-app .cp-appbtn{flex:1 1 100%}}
.cj-warn{background:#f3d9d4;color:#8a2a1c;border-radius:12px;padding:9px 12px;font-size:13px}
.cj-stage{display:flex;flex-direction:column;gap:6px;padding:4px 0 8px;border-bottom:1px solid var(--border-color)}.cj-win{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-bottom:1px solid var(--border-color);font-size:14px;line-height:1.5}.cj-win:last-child{border-bottom:0}.cj-win div{flex:1}.cj-win small{display:block}
.cj-wins{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}.cj-page .pl-card{margin-bottom:12px}
@media (max-width:820px){.cj-wins{grid-template-columns:1fr}.cj-call{grid-template-columns:1fr}}`; document.head.appendChild(st); })();

// ---------- import a job block ----------
function readBlock(txt) {
  const i = txt.indexOf('{'), j = txt.lastIndexOf('}');
  if (i < 0 || j <= i) throw new Error('That does not look like a job block. Copy the whole block, from the first { to the last }.');
  let o; const raw = txt.slice(i, j + 1);
  try { o = JSON.parse(raw); } catch (e) { throw new Error('Part of the block is missing or changed. Copy the whole block again and paste it with nothing added.'); }
  const str = v => v == null ? '' : String(v).trim(), out = {};
  ['co', 'title', 'status', 'date', 'fu', 'src', 'link', 'loc', 'req', 'resume', 'work', 'payLo', 'payHi', 'payType', 'base', 'sched', 'commute', 'oncall', 'wkend', 'adv', 'exp', 'beg', 'jd', 'about', 'payAsk', 'start'].forEach(k => { if (str(o[k])) out[k] = str(o[k]); });
  if (!out.co || !out.title) throw new Error('The block needs a company and a job title.');
  if (out.status && !STATUS.includes(out.status)) delete out.status;
  ['date', 'fu'].forEach(k => { if (out[k] && !/^\d{4}-\d{2}-\d{2}$/.test(out[k])) delete out[k]; });
  if (out.payType !== 'yr') out.payType = 'hr';
  ['must', 'duties', 'watch', 'ask'].forEach(k => { const l = arr(o[k]).map(str).filter(Boolean); if (l.length) out[k] = l; });
  const m = arr(o.match).filter(x => x && str(x.need)).map(x => ({ need: str(x.need), proof: str(x.proof), lvl: LVL.some(l => l[0] === x.lvl) ? x.lvl : 'partial', say: str(x.say) })); if (m.length) out.match = m;
  const q = arr(o.qa).filter(x => x && str(x.q)).map(x => ({ q: str(x.q), a: str(x.a) })); if (q.length) out.qa = q;
  return out;
}
const same = (x, y) => (x || '').trim().toLowerCase() === (y || '').trim().toLowerCase();
function doImport(c, replace) {
  impMsg = '';
  let n; try { n = readBlock(impTxt); } catch (e) { impMsg = e.message; impDup = null; return; }
  const at = c.apps.findIndex(a => same(a.co, n.co) && same(a.title, n.title));
  if (at >= 0 && !replace) { impDup = n.co + ', ' + n.title; return; }
  if (at >= 0) {
    const old = c.apps[at], keep = {};
    ['id', 'status', 'date', 'fu', 'fuDone', 'ivDate', 'ivType', 'ivDone', 'prep', 'notes', 'calls'].forEach(k => { if (old[k] !== undefined) keep[k] = old[k]; });
    c.apps[at] = { ...old, ...n, ...keep }; openApp = at;
  } else {
    const st = n.status || 'Applied';
    c.apps.unshift({ id: 'a' + Date.now(), ...n, status: st, date: n.date || (st === 'Saved' ? '' : todayS()) }); openApp = 0;
  }
  impOpen = false; impTxt = ''; impDup = null; appTab = 'ov'; editOn = false; fAll = 'All'; jq = '';
}
const importBox = () => `<div class="pl-card cp-form"><h3>Import a job</h3><p class="pl-empty">Paste the block Claude gives you. The whole job fills itself in.</p>
  <textarea id="cjimp" rows="7" placeholder="Paste the block here">${esc(impTxt)}</textarea>
  ${impMsg ? `<p class="cj-warn">${esc(impMsg)}</p>` : ''}
  ${impDup ? `<p class="cj-warn">You already have ${esc(impDup)}. Replacing updates the job info, match list and call answers. Your status, dates, notes and call notes stay.</p><div class="pl-add">${B('c-impyes', 'Replace the job info', '', 'on')}${B('c-impno', 'Cancel')}</div>` : `<div class="pl-add">${B('c-impgo', 'Add this job', '', 'on')}${B('c-impopen', 'Cancel')}</div>`}</div>`;

// ---------- applications list ----------
function matchChip(c, a) {
  const m = arr(a.match).filter(x => x.need);
  if (m.length) { const s = m.filter(x => x.lvl === 'strong').length, g = m.filter(x => x.lvl === 'gap').length; return `<span class="cp-chip">${s} strong${g ? ', ' + g + ' gap' + (g > 1 ? 's' : '') : ''}</span>`; }
  const jd = jdAnalyze(c, a.jd); return jd && jd.pct != null ? `<span class="cp-chip">${jd.pct}% match</span>` : '';
}
const jNum = a => +((a.id || '').match(/\d+/) || [0])[0];
const jFind = a => { const w = jq.trim().toLowerCase(); return !w || [a.co, a.title, a.loc, a.work, a.req, a.notes].join(' ').toLowerCase().includes(w); };
function vApps(c) {
  const counts = STATUS.map(s => [s, c.apps.filter(a => a.status === s).length]), due = c.apps.filter(a => fuDue(a, todayS())).length;
  const head = `<div class="pl-card"><div class="pl-row"><h3 style="margin:0;flex:1">Applications</h3>${B('c-impopen', 'Import job', '', 'on')}${B('c-addapp', 'Add by hand')}</div>
    <div class="pl-pills">${['All', ...STATUS].map(s => `<button class="${fAll === s ? 'on' : ''}" data-act="c-fapp" data-v="${s}">${s}${s !== 'All' ? ' ' + (counts.find(x => x[0] === s)[1]) : ' ' + c.apps.length}</button>`).join('')}${due || fAll === 'due' ? `<button class="${fAll === 'due' ? 'on' : ''}" data-act="c-fapp" data-v="due">Follow up due ${due}</button>` : ''}</div>
    ${c.apps.length > 10 || jq ? `<div class="cp-form"><input id="cjq" type="search" aria-label="Search jobs" placeholder="Search by company, job title or place" value="${esc(jq)}"></div>` : ''}
    <p class="pl-empty">Your minimum is ${money(FLOOR)} a year ($26/hr). Preferred is ${money(PREF_LO)} to ${money(PREF_HI)} ($28 to $32/hr). Remote, hybrid, and on-site roles are all tracked.</p>
    ${jErr ? `<p class="cj-warn">${esc(jErr)}</p>` : ''}</div>${impOpen ? importBox() : ''}`;
  return head + `<div id="cjrows">${vRows(c)}</div>`;
}
function vRows(c) {
  const all = c.apps.map((a, i) => ({ a, i })).filter(x => x.i === openApp || ((fAll === 'All' || (fAll === 'due' ? fuDue(x.a, todayS()) : x.a.status === fAll)) && jFind(x.a))).sort((x, y) => (y.a.date || '').localeCompare(x.a.date || '') || jNum(y.a) - jNum(x.a));
  const list = all.filter((x, n) => n < jMax || x.i === openApp);
  const rows = list.map(({ a, i }) => {
    const an = annual(a), top = an.hi || an.lo, flag = !top ? '' : top < FLOOR ? '<span class="cp-chip bad">below minimum</span>' : top >= PREF_LO ? '<span class="cp-chip ok">meets preferred</span>' : '<span class="cp-chip">above minimum</span>';
    const open = openApp === i;
    return `<div class="pl-card cp-app"><div class="pl-row"><button class="cp-appbtn" data-act="c-openapp" data-i="${i}"><b>${esc(a.co || 'New application')}</b><span>${esc(a.title || '')}</span></button><span class="cp-chip">${a.status}</span>${flag}${matchChip(c, a)}<button class="pl-x" data-act="c-delapp" data-i="${i}" title="Delete">×</button></div>
    ${open ? jobFile(c, a, i, an) : `<small>${a.date ? 'Applied ' + fmt(a.date) : 'Not applied yet'}${a.work ? ' · ' + esc(a.work) : ''}${fuDate(a) && a.status === 'Applied' && !a.fuDone ? ' · follow up ' + fmt(fuDate(a)) : ''}${a.ivDate ? ' · interview ' + fmt(a.ivDate) : ''}</small>`}</div>`;
  }).join('') || `<div class="pl-card"><p class="pl-empty">${!jSettled() ? 'Loading your jobs…' : c.apps.length ? 'No jobs match.' : 'No applications here yet. Use Import job, or add one by hand.'}</p></div>`;
  return rows + (all.length > list.length ? `<div class="pl-card"><div class="pl-row"><span>Showing ${list.length} of ${all.length}</span>${B('c-more', 'Show 25 more')}</div></div>` : '');
}
document.addEventListener('input', e => { if (e.target.id !== 'cjq') return; jq = e.target.value; jMax = 25; openApp = -1; const r = document.getElementById('cjrows'); if (r) r.innerHTML = vRows(ens()); });

const STAGE_HELP = { Saved: 'You want to apply but have not yet.', Applied: 'You sent it and are waiting to hear back.', Screening: 'They contacted you: a first call, email or test.', Interview: 'You have an interview set up or have done one.', Offer: 'They offered you the job.', Rejected: 'They said no.', Withdrawn: 'You decided not to go forward.' };
const stageRow = (a, i) => `<div class="cj-stage"><small>Where this job stands. Tap to move it.</small><div class="pl-pills">${STATUS.map(x => `<button class="${a.status === x ? 'on' : ''}" data-act="c-stage" data-i="${i}" data-v="${x}">${x}</button>`).join('')}</div><small>${STAGE_HELP[a.status] || ''}</small>${a.status === 'Interview' ? `<div class="cp-form pl-two"><label>Interview date<input type="date" data-p="career.apps.${i}.ivDate" data-r="1" value="${esc(a.ivDate || '')}"></label><label>Interview type${P_('career.apps.' + i + '.ivType', 'Phone, video, on-site')}</label></div>` : ''}</div>`;

// ---------- one job ----------
function jobFile(c, a, i, an) {
  const body = { ov: tOver, match: tMatch, call: tCall, post: tPost, det: tDet }[appTab] || tOver;
  const canEdit = ['ov', 'match', 'call'].includes(appTab);
  return `${stageRow(a, i)}<div class="cj-top cj-tabs"><div class="pl-pills" style="flex:1">${ATABS.map(([k, n]) => `<button class="${appTab === k ? 'on' : ''}" data-act="c-atab" data-v="${k}">${n}</button>`).join('')}</div>${canEdit ? B('c-aedit', editOn ? 'Done editing' : 'Edit') : ''}${B('c-call', 'Open call view', `data-i="${i}"`, 'on')}</div>${body(c, a, i, an)}`;
}
const pathOf = (i, k) => 'career.apps.' + i + '.' + k;
const bullets = l => `<ul class="cj-list">${arr(l).filter(Boolean).map(x => `<li>${nl(x)}</li>`).join('')}</ul>`;
const edList = (a, i, k, ph) => arr(a[k]).map((x, n) => `<div class="pl-row"><input data-p="${pathOf(i, k)}.${n}" placeholder="${ph}" value="${esc(x)}"><button class="pl-x" data-act="c-ldel" data-i="${i}" data-k="${k}" data-n="${n}" title="Remove">×</button></div>`).join('') + B('c-ladd', 'Add', `data-i="${i}" data-k="${k}"`);
const section = (a, i, k, title, ph) => editOn ? `<div class="cp-form"><h4>${title}</h4>${edList(a, i, k, ph)}</div>` : arr(a[k]).filter(Boolean).length ? `<h4>${title}</h4>${bullets(a[k])}` : '';
const payText = a => { const f = n => '$' + (+n).toLocaleString('en-US', { minimumFractionDigits: a.payType === 'yr' ? 0 : 2 }); return a.payLo || a.payHi ? [a.payLo, a.payHi].filter(Boolean).map(f).join(' to ') + (a.payType === 'yr' ? ' a year' : ' an hour') : ''; };
function facts(a) {
  const u = safeUrl(a.link), f = [['Pay', payText(a)], ['Location', a.loc], ['Work type', a.work], ['Schedule', a.sched], ['On-call', a.oncall], ['Resume I sent', a.resume], ['Job number', a.req], ['Applied', a.date ? fmt(a.date) : ''], ['Follow up', a.status === 'Applied' && !a.fuDone ? fmt(fuDate(a)) : '']].filter(x => x[1]);
  return `<div class="cj-facts">${f.map(([n, v]) => `<div><small>${n}</small>${esc(v)}</div>`).join('')}${u ? `<div><small>Posting</small><a href="${esc(u)}" target="_blank" rel="noopener">Open the job page</a></div>` : ''}</div>`;
}
function tOver(c, a, i) {
  const none = !a.about && !arr(a.duties).length && !arr(a.must).length && !arr(a.watch).length;
  const ed = editOn ? `<div class="cp-form"><label>About this job${TA(pathOf(i, 'about'), 'One or two sentences', 3)}</label><div class="pl-two"><label>Location${P_(pathOf(i, 'loc'), 'City or Remote')}</label><label>Job page link${P_(pathOf(i, 'link'), 'https://')}</label></div><div class="pl-two"><label>Resume I sent${P_(pathOf(i, 'resume'), 'Which version')}</label><label>Job number${P_(pathOf(i, 'req'), '')}</label></div></div>` : a.about ? `<p style="font-size:14px;line-height:1.5">${nl(a.about)}</p>` : '';
  return `${facts(a)}${ed}${section(a, i, 'duties', "What you'd do", 'A duty')}${section(a, i, 'must', 'What they ask for', 'A requirement')}${section(a, i, 'watch', 'Know before you say yes', 'Something to check')}${none && !editOn ? '<p class="pl-empty">Nothing filled in yet. Tap Edit, or use Import job.</p>' : ''}`;
}
function tMatch(c, a, i) {
  const m = arr(a.match);
  if (editOn) return `<div class="cp-form">${m.map((x, n) => { const b = pathOf(i, 'match') + '.' + n + '.'; return `<div class="cj-ed"><button class="pl-x" data-act="c-ldel" data-i="${i}" data-k="match" data-n="${n}" title="Remove">×</button><label>What they want${P_(b + 'need', '')}</label><label>My proof${TA(b + 'proof', 'The job, certificate or result that proves it', 2)}</label><label>How strong${SEL(b + 'lvl', LVL)}</label><label>What to say about it${TA(b + 'say', 'Optional', 2)}</label></div>`; }).join('')}${B('c-ladd', 'Add a match', `data-i="${i}" data-k="match"`)}</div>`;
  if (!m.length) return '<p class="pl-empty">No match list yet. Tap Edit, or use Import job.</p>';
  return LVL.map(([k, n]) => { const xs = m.filter(x => x.lvl === k); return xs.length ? `<h4>${n} (${xs.length})</h4>` + xs.map(x => matchRow(x, n)).join('') : ''; }).join('');
}
const matchRow = (x) => `<div class="cj-m"><div class="cj-h"><b>${esc(x.need)}</b><span class="cp-chip ${x.lvl === 'strong' ? 'ok' : x.lvl === 'gap' ? 'bad' : ''}">${(LVL.find(l => l[0] === x.lvl) || LVL[1])[1]}</span></div>${x.proof ? `<p>${nl(x.proof)}</p>` : ''}${x.say ? `<p><b>Say:</b> ${nl(x.say)}</p>` : ''}</div>`;
const qaHtml = a => arr(a.qa).filter(x => x.q).map(x => `<div class="cj-qa"><b>${esc(x.q)}</b>${x.a ? nl(x.a) : '<small>No answer written yet.</small>'}</div>`).join('');
const askNow = a => (a.payAsk || a.start) ? `<div class="cj-facts">${a.payAsk ? `<div><small>My pay number</small><b>${esc(a.payAsk)}</b></div>` : ''}${a.start ? `<div><small>When I can start</small><b>${esc(a.start)}</b></div>` : ''}</div>` : '';
function tCall(c, a, i) {
  if (editOn) return `<div class="cp-form"><div class="pl-two"><label>My pay number${P_(pathOf(i, 'payAsk'), '$29.50 an hour')}</label><label>When I can start${P_(pathOf(i, 'start'), 'Two weeks after an offer')}</label></div><h4>Their questions, my answers</h4>${arr(a.qa).map((x, n) => { const b = pathOf(i, 'qa') + '.' + n + '.'; return `<div class="cj-ed"><button class="pl-x" data-act="c-ldel" data-i="${i}" data-k="qa" data-n="${n}" title="Remove">×</button><label>They ask${P_(b + 'q', '')}</label><label>I say${TA(b + 'a', '', 4)}</label></div>`; }).join('')}${B('c-ladd', 'Add a question', `data-i="${i}" data-k="qa"`)}<h4>Questions I ask them</h4>${edList(a, i, 'ask', 'A question')}</div>` + callLog(a, i);
  const q = qaHtml(a);
  return `${askNow(a)}${q ? '<h4>Their questions, my answers</h4>' + q : '<p class="pl-empty">No answers yet. Tap Edit, or use Import job.</p>'}${section(a, i, 'ask', 'Questions I ask them', '')}${callLog(a, i)}`;
}
function callLog(a, i) {
  return `<div class="cp-form"><h4>Call notes</h4>${arr(a.calls).map((x, n) => { const b = pathOf(i, 'calls') + '.' + n + '.'; return `<div class="cj-ed"><button class="pl-x" data-act="c-ldel" data-i="${i}" data-k="calls" data-n="${n}" title="Remove">×</button><div class="pl-two"><label>Date<input type="date" data-p="${b}d" value="${esc(x.d)}"></label><label>Who I talked to${P_(b + 'who', 'Name and title')}</label></div><label>What they said${TA(b + 'said', '', 4)}</label><label>Next step${P_(b + 'next', '')}</label></div>`; }).join('') || '<p class="pl-empty">No calls yet.</p>'}${B('c-calladd', 'Start notes for a call', `data-i="${i}"`)}</div>`;
}
function tPost(c, a, i) {
  const jd = jdAnalyze(c, a.jd);
  return `<div class="cp-form"><p class="pl-empty">Paste the full posting here so you still have it if they take it down.</p>${TA(pathOf(i, 'jd'), 'Paste the full job description here', 10)}${B('c-jdcheck', 'Compare with my skills')}</div>${jd ? jdHtml(jd) : ''}`;
}
function vCall(c) {
  const i = callApp, a = c.apps[i], m = arr(a.match).filter(x => x.need), strong = m.filter(x => x.lvl === 'strong'), rest = m.filter(x => x.lvl !== 'strong');
  const fact = [payText(a), a.work, a.loc].filter(Boolean).join(' · ');
  return `<div class="pl-card"><div class="cj-top"><h2>${esc(a.co || 'Application')}<br><small>${esc(a.title || '')}${fact ? ' · ' + esc(fact) : ''}</small></h2><div class="cp-form">${SEL(pathOf(i, 'status'), STATUS, 1)}</div>${B('c-callend', 'Close call view')}</div>${askNow(a)}</div>
    <div class="cj-call"><div><div class="pl-card"><h3>What I say</h3>${qaHtml(a) || '<p class="pl-empty">No answers yet.</p>'}</div></div>
    <div><div class="pl-card" style="margin-bottom:12px">${callLog(a, i)}</div>
    ${arr(a.ask).length ? `<div class="pl-card" style="margin-bottom:12px"><h3>Questions I ask them</h3>${bullets(a.ask)}</div>` : ''}
    <div class="pl-card" style="margin-bottom:12px"><details><summary>My Wins</summary>${WGROUPS.filter(g => ['num', 'cust', 'story'].includes(g[0])).map(([g, n]) => { const xs = wins(c).filter(x => x.g === g && x.t); return xs.length ? `<h4>${n}</h4>${xs.map(winRow).join('')}` : ''; }).join('')}</details></div>
    ${strong.length ? `<div class="pl-card" style="margin-bottom:12px"><h3>Why I match</h3>${strong.map(x => `<p style="font-size:14px;line-height:1.45"><b>${esc(x.need)}:</b> ${nl(x.proof)}</p>`).join('')}</div>` : ''}
    ${rest.length ? `<div class="pl-card" style="margin-bottom:12px"><h3>If they bring up a gap</h3>${rest.map(x => `<p style="font-size:14px;line-height:1.45"><b>${esc(x.need)}:</b> ${nl(x.say || x.proof)}</p>`).join('')}</div>` : ''}
    ${arr(a.watch).length ? `<div class="pl-card"><h3>Know before you say yes</h3>${bullets(a.watch)}</div>` : ''}</div></div>`;
}
function tDet(c, a, i, an) {
  const b = 'career.apps.' + i + '.', pr = ['research', 'stories', 'questions', 'setup', 'thanks'], prn = { research: 'Researched the company', stories: 'Prepared 3 STAR stories', questions: 'Prepared questions to ask them', setup: 'Tested camera, mic, and internet', thanks: 'Sent thank-you note' };
  return `<div class="cp-form">
    <div class="pl-two"><label>Company${P_(b + 'co', 'Company')}</label><label>Job title${P_(b + 'title', 'Title')}</label></div>
    <div class="pl-two three"><label>Status${SEL(b + 'status', STATUS, 1)}</label><label>Date applied<input type="date" data-p="${b}date" data-r="1" value="${a.date || ''}"></label><label>Follow-up date<input type="date" data-p="${b}fu" data-r="1" value="${a.fu || fuDate(a) || ''}"></label></div>
    <div class="pl-two"><label>Where I found it / link${P_(b + 'src', 'Indeed, LinkedIn, company site, URL')}</label><label>Work type${SEL(b + 'work', [['', 'Choose'], 'Remote', 'Hybrid', 'On-site'], 1)}</label></div>
    <div class="pl-two three"><label>Pay low${P_(b + 'payLo', '', '', 'number')}</label><label>Pay high${P_(b + 'payHi', '', '', 'number')}</label><label>Pay is${SEL(b + 'payType', [['hr', 'per hour'], ['yr', 'per year']], 1)}</label></div>
    ${(an.lo || an.hi) ? `<p class="pl-empty">About ${money(an.lo)}${an.hi ? ' to ' + money(an.hi) : ''} a year. Minimum ${money(FLOOR)}.</p>` : ''}
    <div class="pl-two three"><label>Commute (minutes)${P_(b + 'commute', 'Stoughton', '', 'number')}</label><label>Schedule${P_(b + 'sched', 'M to F 8 to 5')}</label><label>Guaranteed base pay${SEL(b + 'base', [['', '?'], 'Yes', 'No'])}</label></div>
    <div class="pl-two three"><label>On-call${SEL(b + 'oncall', [['', '?'], 'No', 'Yes'])}</label><label>Weekends${SEL(b + 'wkend', [['', '?'], 'No', 'Yes'])}</label><label>Advancement 1 to 5${P_(b + 'adv', '', '', 'number', 'min="1" max="5"')}</label></div>
    <div class="pl-two"><label>Required experience${P_(b + 'exp', 'e.g. 1 year help desk')}</label><label>Beginner eligible${SEL(b + 'beg', [['', '?'], 'Yes', 'Maybe', 'No'])}</label></div>
    <div class="pl-two"><label>Interview date<input type="date" data-p="${b}ivDate" data-r="1" value="${a.ivDate || ''}"></label><label>Interview type${P_(b + 'ivType', 'Phone, video, on-site')}</label></div>
    ${a.ivDate ? `<h4>Interview preparation</h4>${pr.map(k => `<label class="pl-row"><input type="checkbox" data-p="${b}prep.${k}" data-r="1" ${a.prep && a.prep[k] ? 'checked' : ''}><span>${prn[k]}</span></label>`).join('')}` : ''}
    <label>Notes${TA(b + 'notes', 'Recruiter name, next step, anything to remember', 3)}</label></div>`;
}
function jdHtml(j) {
  const chips = (a, cls) => a.map(s => `<span class="cp-chip ${cls}">${esc(s.n)}</span>`).join('') || '<small>None</small>';
  return `<div class="cp-jd"><div class="pl-row"><b>Qualification match: ${j.pct == null ? 'no listed skills found' : j.pct + '%'}</b></div>
    <small>Skills you have</small><div class="cp-chips">${chips(j.have, 'ok')}</div><small>Skills to build or review</small><div class="cp-chips">${chips(j.gap, 'bad')}</div>
    <div class="cp-chips">${j.remote ? '<span class="cp-chip ok">Remote mentioned</span>' : ''}${j.hybrid ? '<span class="cp-chip">Hybrid mentioned</span>' : ''}${j.onsite ? '<span class="cp-chip">On-site mentioned</span>' : ''}${j.oncall ? '<span class="cp-chip bad">On-call or after hours</span>' : ''}${j.weekend ? '<span class="cp-chip bad">Weekends or holidays</span>' : ''}${j.shift ? '<span class="cp-chip">Shifts</span>' : ''}${j.yrs != null ? `<span class="cp-chip ${j.yrs >= 3 ? 'bad' : ''}">${j.yrs}+ years mentioned</span>` : ''}</div>
    ${j.pay.length ? `<small>Pay text found: ${esc(j.pay.join(', '))}</small>` : ''}<small>This is a keyword comparison, not a guarantee. Read the posting yourself.</small></div>`;
}
// ---------- My Wins: proof to use in calls and interviews ----------
const WGROUPS = [['num', 'Numbers and recognition'], ['cust', 'What customers say'], ['story', 'Stories to tell'], ['tech', 'Tech and training'], ['jobs', 'Proof from every job']];
const W = (g, t, u) => ({ g, t, u: u || '' });
const WINS = () => [
  W('num', '100% on a mystery shop in December 2026. Full marks on all 13 measures.', 'How do you know you give good service?'),
  W('num', '16 Google reviews mention me by name, September 2025 to November 2026.', 'What would your customers say about you?'),
  W('num', 'Top 15 in the country for one day in October 2026, with more than $20,000 in sales. My district manager recognized me for it.', 'What are you most proud of?'),
  W('num', 'Went from #14 to #6 in my district in one sales period, with my sales up 129.6%.', 'Tell me about a time you improved.'),
  W('cust', '"His customer service was outstanding" (July 2026)', 'Customer or member service jobs'),
  W('cust', '"Asked very specific questions as to what we were looking" (September 2026)', 'How do you figure out what someone needs?'),
  W('cust', '"He answered my questions fully" (March 2026)', 'Can you explain things clearly?'),
  W('cust', '"Torrance immediately contacted the warehouse" (March 2026)', 'Do you follow through?'),
  W('cust', '"Very kind and respectful" (mystery shopper, December 2026)', 'Healthcare and member service jobs'),
  W('story', 'Upset customer: The warehouse delivered the wrong mattress and the customer was ready to cancel. I listened, told them I had their back and explained what would happen next. They calmed down and kept the order.', 'Tell me about an upset customer.'),
  W('story', 'Tight deadline: A customer needed a mattress within two days, but it was out of stock and the wrong replacement was about to ship. I contacted the warehouse right away while they were in the store. They left a Google review calling me "fantastic."', 'Tell me about a problem you solved fast.'),
  W('story', 'Extra mile: Customers came in near closing to buy bedding for a new home in another area. My coworker and I stayed until they were done and arranged delivery from a North Carolina warehouse. They left a positive review.', 'Tell me about going above and beyond.'),
  W('story', 'Fixed it without being asked: My trading app had no login protecting private data. I added secure login and rules so each person can reach only their own data.', 'Tell me about a problem you found yourself.'),
  W('story', 'Learned fast: I had no background in login systems. I learned from the documentation, tested it and got it working on my live app.', 'Tell me about learning something new.'),
  W('tech', 'Google IT Support Professional Certificate, September 2026. 6 courses.', 'What IT training do you have?'),
  W('tech', 'Built and published my own web app with JavaScript and Firebase, including user login.', 'Do you have hands-on tech experience?'),
  W('tech', 'Built a performance tracker from Power BI data that compares nine measures with district benchmarks.', 'Have you worked with data or reports?'),
  W('tech', 'Google Data Analytics Certificate (January 2024) and IBM cybersecurity course (August 2023). Studying for Security+.', 'How do you keep learning?'),
  W('jobs', 'Mattress Firm: resolve complaints and failed deliveries by phone, text and Podium, and handle orders, payments and inventory.', 'Problem solving, systems, accuracy'),
  W('jobs', 'Tempus Unlimited: hands-on daily support for clients, with regular documentation.', 'Patience, reliability'),
  W('jobs', 'Autism Services Association: followed support plans and strict protocols, and logged incidents and progress.', 'Procedures, privacy, documentation'),
  W('jobs', 'Hunter Protective Services: helped customers every day with questions, problems and discrepancies, and wrote incident reports for each shift.', 'Staying calm, clear reports')
];
let winEdit = false;
const wins = c => { if (!Array.isArray(c.wins)) c.wins = WINS(); return c.wins; };
const winRow = x => `<div class="cj-win"><div>${nl(x.t)}${x.u ? `<small>Use for: ${esc(x.u)}</small>` : ''}</div></div>`;
function vWins(c) {
  const l = wins(c).map((x, n) => ({ x, n }));
  const card = ([g, name]) => { const xs = l.filter(y => y.x.g === g); if (!xs.length && !winEdit) return '';
    return `<div class="pl-card"><h3>${name}</h3>${winEdit ? `<div class="cp-form">${xs.map(({ x, n }) => `<div class="cj-ed"><button class="pl-x" data-act="c-windel" data-n="${n}" title="Remove">×</button><label>The win${TA('career.wins.' + n + '.t', '', 3)}</label><label>Use for${P_('career.wins.' + n + '.u', 'The question it answers')}</label></div>`).join('')}${B('c-winadd', 'Add one', `data-v="${g}"`)}</div>` : xs.map(y => winRow(y.x)).join('')}</div>`; };
  const col = ks => `<div>${WGROUPS.filter(g => ks.includes(g[0])).map(card).join('')}</div>`;
  const done = D.interview.filter((_, i) => c.ivq[i]).length;
  return `<div class="cj-page"><div class="pl-card"><div class="pl-row"><h3 style="margin:0;flex:1">My Wins</h3>${B('c-winedit', winEdit ? 'Done editing' : 'Edit')}</div><p class="pl-empty">Real proof to use on calls and in interviews. Pick two or three that fit the job. Leave out customer names, coworker names and private store numbers.</p></div>
    <div class="cj-wins">${col(['num', 'cust', 'jobs'])}${col(['story', 'tech'])}</div>
    <div class="pl-card"><details><summary>Practice questions (${done} of ${D.interview.length} answered)</summary><p class="pl-empty">Optional. Write your answers in your own words.</p>${D.interview.map(([q, h], i) => `<details><summary>${esc(q)}${c.ivq[i] ? ' ✓' : ''}</summary><small>${esc(h)}</small>${TA('career.ivq.' + i, 'Your answer', 4)}</details>`).join('')}</details></div></div>`;
}
function code(t) { return esc(t).replace(/`([^`]+)`/g, '<code>$1</code>'); }
function vLabs(c) {
  return `<div class="pl-card"><h3>Technical lab center</h3><p class="pl-empty">Built for your 2022 MacBook Air (M2, 8GB RAM): one virtual machine at a time, about 4GB of RAM for it, and free software only. Each lab produces something you can show on GitHub and your resume. Do the labs in order.</p></div>` +
    D.labs.map(l => { const s = c.labs[l.id] || {}, b = 'career.labs.' + l.id + '.';
      let n = 0; const total = l.sections.reduce((a, x) => a + x.s.length, 0);
      const done = Object.values(s.steps || {}).filter(Boolean).length;
      const secs = l.sections.map(sec => `<h4>${esc(sec.h)}</h4>` + sec.s.map(st => { const i = n++;
        return `<label class="pl-row cp-step"><input type="checkbox" data-p="${b}steps.${i}" data-r="1" ${s.steps && s.steps[i] ? 'checked' : ''}><span>${code(st)}</span></label>`; }).join('')).join('');
      return `<div class="pl-card"><div class="pl-row"><h3 style="margin:0">${esc(l.t)}</h3><span class="cp-chip ${s.done ? 'ok' : ''}">${s.done ? 'Complete' : 'Due ' + fmt(c.tasks.find(t => t.lab === l.id).due)}</span></div>
      <p><b>About ${esc(l.time)}.</b> ${esc(l.goal)}</p><p class="pl-empty">${esc(l.why)}</p>
      <h4>Free software you need</h4><ul>${l.soft.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <h4>Read before you start</h4><ul>${l.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <h4>Links</h4><ul>${l.links.map(x => `<li><a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a></li>`).join('')}</ul>
      <h4>What you will produce</h4><ul>${l.out.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="pl-row"><h4 style="margin:12px 0 0">Steps</h4><span class="cp-chip">${done} of ${total} done</span></div>${secs}
      <h4>If something goes wrong</h4><ul>${l.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <h4>Resume bullet (edit so it is true for you)</h4><p class="cp-jd">${esc(l.resume)}</p>
      <h4>Document your results</h4>${TA(b + 'notes', 'What you did, what broke, how you fixed it', 4)}<div class="pl-two"><label>GitHub link${P_(b + 'gh', 'https://github.com/...')}</label><label>Evidence (screenshot file names)${P_(b + 'ev', '')}</label></div>
      <label class="pl-row"><input type="checkbox" data-p="${b}done" data-r="1" ${s.done ? 'checked' : ''}><span>Mark this lab complete</span></label></div>`; }).join('');
}
function vQual(c) {
  const lab = { have: 'In hand', prog: 'In progress', plan: 'Planned', need: 'Still needed' };
  const need = [...D.levels[0].s.filter((_, i) => !c.chk['L1s' + i]), ...D.levels[1].s.slice(0, 4).filter((_, i) => !c.chk['L2s' + i])].slice(0, 12);
  return `<div class="pl-grid"><div class="pl-card" style="grid-column:span 2"><h3>Qualification inventory</h3>${c.qual.map((q, i) => `<div class="pl-row"><input data-p="career.qual.${i}.n" value="${esc(q.n)}"><select data-p="career.qual.${i}.s" data-r="1">${Object.entries(lab).map(([k, v]) => `<option value="${k}" ${q.s === k ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="pl-x" data-act="c-delqual" data-i="${i}">×</button></div>`).join('')}${B('c-addqual', 'Add qualification')}</div>
    <div class="pl-card"><h3>Still to develop</h3>${need.map(n => `<div class="pl-row"><span>${esc(n)}</span></div>`).join('') || '<p class="pl-empty">Level 1 and 2 skills are checked off.</p>'}<p class="pl-link"><a href="#" data-act="c-sub" data-v="road">Open roadmap</a></p></div></div>
    <div class="pl-card"><h3>Skills I can honestly claim</h3><p class="pl-empty">These feed the job description matcher. Only check what you can do and talk about in an interview.</p><div class="cp-skills">${D.skills.map(s => `<label class="pl-row"><input type="checkbox" data-p="career.have.${s.k}" data-r="1" ${c.have[s.k] ? 'checked' : ''}><span>${esc(s.n)}</span></label>`).join('')}</div></div>`;
}

// ---------- public API ----------
const API = {
  view() {
    const c = ens(); logToday(c);
    if (c.sub === 'apps' && callApp >= 0 && c.apps[callApp]) return vCall(c);
    const body = { today: vToday, road: vRoad, sec: vSec, apps: vApps, labs: vLabs, qual: vQual, wins: vWins }[c.sub] || vToday;
    return dashboard(c) + `<div class="cp-subs">${SUBS.map(([k, n]) => `<button class="${c.sub === k ? 'on' : ''}" data-act="c-sub" data-v="${k}">${n}</button>`).join('')}</div>` + body(c);
  },
  act(a, b) {
    if (a === 'c-noop') return; // only redraws the page
    const c = ens(), v = b.dataset.v, i = +b.dataset.i;
    if (a === 'c-sub') { c.sub = v; callApp = -1; PL.goCareer(); }
    else if (a === 'c-lv') c.lv = +v;
    else if (a === 'c-obj') { const o = c.sec.objs[b.dataset.id] || (c.sec.objs[b.dataset.id] = {}); o.done = b.checked; o.on = b.checked ? todayS() : ''; }
    else if (a === 'c-conf') { const o = c.sec.objs[b.dataset.id] || (c.sec.objs[b.dataset.id] = {}); o.conf = +b.value || 0; }
    else if (a === 'c-secopen') secOpen = secOpen === +v ? 0 : +v;
    else if (a === 'c-passed') { c.sec.passed = b.checked; if (c.sec.passed) { const q = c.qual.find(x => /security\+/i.test(x.n)); if (q) q.s = 'have'; } }
    else if (a === 'c-quiz') { startQuiz(c, v); FC = null; }
    else if (a === 'c-qpick') { if (QZ && QZ.pick == null) { QZ.pick = i; const q = D.questions.find(x => x.id === QZ.ids[QZ.i]), ok = i === q.c; if (ok) QZ.ok++; c.sec.quiz[q.id] = { ok: ok ? 1 : 0, t: Date.now() }; const d = c.sec.qd[todayS()] || (c.sec.qd[todayS()] = { n: 0, ok: 0 }); d.n++; if (ok) d.ok++; } }
    else if (a === 'c-qnext') { QZ.i++; QZ.pick = null; QZ.order = shuf([0, 1, 2, 3]); }
    else if (a === 'c-qend') QZ = null;
    else if (a === 'c-flash') { const known = c.sec.fc; FC = { ids: [...shuf(D.flashcards.filter(f => !known[f.id])), ...shuf(D.flashcards.filter(f => known[f.id]))].slice(0, 15).map(f => f.id), i: 0, flip: false }; QZ = null; }
    else if (a === 'c-fflip') FC.flip = !FC.flip;
    else if (a === 'c-fgot') { c.sec.fc[FC.ids[FC.i]] = 1; FC.i++; FC.flip = false; }
    else if (a === 'c-fagain') { c.sec.fc[FC.ids[FC.i]] = 0; FC.i++; FC.flip = false; }
    else if (a === 'c-fend') FC = null;
    else if (a === 'c-addscore') c.sec.scores.push({ d: todayS(), src: '', score: '', scale: '900' });
    else if (a === 'c-delscore') c.sec.scores.splice(i, 1);
    else if (a === 'c-snooze') { c.tasks[i].due = addDays(todayS(), +b.dataset.n); }
    else if (a === 'c-fudone') { c.apps[i].fuDone = b.checked; }
    else if (a === 'c-addapp') { c.apps.unshift({ id: 'a' + Date.now(), status: 'Applied', date: todayS(), co: '', title: '', payType: 'hr' }); openApp = 0; fAll = 'All'; jq = ''; appTab = 'det'; editOn = false; }
    else if (a === 'c-delapp') { const x = c.apps[i]; if (!x || !confirm('Delete ' + (x.co || 'this application') + ' and all its notes? This cannot be undone.')) return; c.apps.splice(i, 1); openApp = -1; callApp = -1; }
    else if (a === 'c-openapp') { openApp = openApp === i ? -1 : i; appTab = 'ov'; editOn = false; }
    else if (a === 'c-stage') { const x = c.apps[i]; if (!x || !STATUS.includes(v)) return; if (x.status === 'Saved' && v === 'Applied' && !x.date) x.date = todayS(); x.status = v; if (STATUS.includes(fAll)) fAll = v; }
    else if (a === 'c-winedit') { winEdit = !winEdit; if (!winEdit) c.wins = wins(c).filter(x => (x.t || '').trim()); }
    else if (a === 'c-winadd') wins(c).push({ g: v, t: '', u: '' });
    else if (a === 'c-windel') wins(c).splice(+b.dataset.n, 1);
    else if (a === 'c-atab') { appTab = v; editOn = false; }
    else if (a === 'c-aedit') editOn = !editOn;
    else if (a === 'c-call') { callApp = i; openApp = i; editOn = false; window.scrollTo(0, 0); }
    else if (a === 'c-callend') { callApp = -1; appTab = 'call'; }
    else if (a === 'c-jdcheck') { /* the redraw after this shows the comparison */ }
    else if (a === 'c-ladd') { const k = b.dataset.k, x = c.apps[i]; if (!(k in NEWROW)) return; x[k] = arr(x[k]); x[k].push(typeof NEWROW[k] === 'string' ? '' : { ...NEWROW[k] }); }
    else if (a === 'c-ldel') { const k = b.dataset.k, l = arr(c.apps[i][k]), n = +b.dataset.n, x = l[n]; if (k === 'calls' && x && (x.who || x.said || x.next) && !confirm('Delete these call notes?')) return; l.splice(n, 1); }
    else if (a === 'c-calladd') { const x = c.apps[i]; x.calls = arr(x.calls); x.calls.unshift({ d: todayS(), who: '', said: '', next: '' }); }
    else if (a === 'c-impopen') { impOpen = !impOpen; impMsg = ''; impDup = null; if (!impOpen) impTxt = ''; }
    else if (a === 'c-impgo' || a === 'c-impyes') { const el = document.getElementById('cjimp'); impTxt = el ? el.value : impTxt; doImport(c, a === 'c-impyes'); }
    else if (a === 'c-impno') impDup = null;
    else if (a === 'c-fapp') { fAll = v; jMax = 25; openApp = -1; }
    else if (a === 'c-more') jMax += 25;
    else if (a === 'c-addqual') c.qual.push({ n: '', s: 'need' });
    else if (a === 'c-delqual') c.qual.splice(i, 1);
    PL.save();
  },
  todayCard() {
    const c = ens(), t = todayS(), it = dailyItems(c, t), { over } = dueTasks(c, t);
    return `<div class="pl-card"><h3>Career path today</h3>${over.length ? `<p class="cp-late">${over.length} overdue</p>` : ''}${it.map(x => `<label class="pl-row"><input type="checkbox" ${x.done ? 'checked' : ''} ${x.auto ? 'disabled' : (x.fu !== undefined ? `data-act="c-fudone" data-i="${x.fu}"` : `data-p="career.daily.${t}.${x.k}" data-r="1"`)}><span class="${x.done ? 'done' : ''}">${esc(x.label)}</span></label>`).join('')}<p class="pl-link"><a href="#" data-act="go" data-v="career">Open Career Path</a></p></div>`;
  },
  dues() {
    const c = ens(), out = [];
    c.tasks.forEach((t, i) => { if (!t.x && t.due) out.push({ t: '🎯 ' + t.t, due: t.due, p: 'career.tasks.' + i + '.x' }); });
    c.apps.forEach((a, i) => { if (a.ivDate && !a.ivDone) out.push({ t: '🎯 Interview: ' + (a.co || 'application'), due: a.ivDate, p: 'career.apps.' + i + '.ivDone' }); const f = fuDate(a); if (a.status === 'Applied' && f && !a.fuDone) out.push({ t: '🎯 Follow up: ' + (a.co || 'application'), due: f, p: 'career.apps.' + i + '.fuDone' }); });
    return out;
  },
  has(d) { return this.dues().some(x => x.due === d); },
  dayCard(d) {
    const x = this.dues().filter(y => y.due === d); if (!x.length) return '';
    return `<div class="pl-card"><h3>Career deadlines</h3>${x.map(y => `<label class="pl-row"><input type="checkbox" data-p="${y.p}" data-r="1"><span>${esc(y.t)}</span></label>`).join('')}</div>`;
  },
  goalCard() {
    const c = ens(), lv = curLevel(c), t = todayS(), left = dayDiff(t, secDate(c));
    return `<div class="pl-card"><h3>Career Path</h3><b class="pl-big">Level ${lv.n}</b><small>${esc(lv.t)} · ${lvPct(c, lv)}% complete</small>${bar(lvPct(c, lv))}<div class="pl-row"><span>Security+ exam</span><b>${c.sec.passed ? 'Passed' : left + ' days'}</b></div><div class="pl-row"><span>Applications</span><b>${c.apps.filter(applied).length}</b></div><div class="pl-row"><span>Days to target date</span><b>${dayDiff(t, c.target)}</b></div><p class="pl-link"><a href="#" data-act="go" data-v="career">Open Career Path</a></p></div>`;
  },
  snap(tasks) {
    const c = ens(), t = todayS(), add = (d, s) => { (tasks[d] = tasks[d] || []).push({ t: '🎯 ' + s, x: false }); };
    dailyItems(c, t).filter(x => !x.done).forEach(x => add(t, x.label.replace(/\s*\(.*$/, '')));
    c.tasks.forEach(x => { if (!x.x && x.due) { const d = x.due < t ? t : x.due; if (d <= addDays(t, 14)) add(d, x.t); } });
  },
  done(title, d) {
    const c = ens(), s = title.replace(/^🎯\s*/, '').trim(), x = c.tasks.find(y => !y.x && !y.auto && !y.lab && y.t === s);
    if (x) { x.x = true; return true; }
    const dd = c.daily[todayS()] || (c.daily[todayS()] = {}), m = { tech: /^Technical practice/, doc: /^Write down/, review: /^Sunday/ };
    for (const k in m) if (m[k].test(s)) { dd[k] = true; return true; }
    return false;
  }
};
window.CAREER = API;
})();
