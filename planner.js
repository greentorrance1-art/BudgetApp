// planner.js — planner pages layered on top of the budget app (app.js is unchanged).
// Data: localStorage 'plannerData' + Firestore households/my-household/data/planner (when signed in).
(() => {
console.log('[planner] build 17: Front page quotes/banner + Theme customizer + Apple Calendar export + Telegram bot');
const KEY = 'plannerData', $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ds = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pd = s => new Date(s + 'T00:00:00');
const todayS = () => ds(new Date());
const PAGES = [['today', 'Today'], ['planner', 'Planner'], ['calendar', 'Calendar'], ['notebook', 'Notebook'], ['fitness', 'Fitness'], ['budget', 'Budget'], ['career', 'Career Path']];
const SUBS = [['day', 'Day & List'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['yearly', 'Yearly'], ['goals', 'Goals'], ['habits', 'Habit Tracker'], ['reading', 'Reading'], ['bucket', 'Life Bucket List']];
let sub = localStorage.getItem('plannerSub') || 'day';
const LIFT = [['pushups', 'Push-ups'], ['pullups', 'Pull-ups'], ['squats', 'Squats'], ['situps', 'Sit-ups / L-Sits']];
const DEF = {
  tasks: {}, blocks: {}, wk: {}, plans: {}, books: [], rlog: {}, habitDefs: [], hlog: {}, bucket: [], notes: [], goals: [], rem: [], hab: {}, mood: {}, fit: {}, custom: [],
  habits: { Morning: ['Morning routine', 'Review priorities'], Afternoon: ['Complete project'], Evening: ['Evening reflection', 'Plan tomorrow'] },
  supps: { 'Wake up': ['Water 16-20oz', 'Creatine 5g', 'Beet Root Powder', 'D3+K2 w/ Black Seed Oil', 'Fish Oil', 'Shilajit Blend', 'Burdock Root'], 'Pre workout': ['Gorilla Mode HydroPrime', 'Ashwagandha'], 'Before bed': ['Magnesium Glycinate', 'Ashwagandha'] },
  programStart: '2026-08-01',
  hero: { name: 'Torrance', cap: '', mode: 'all', pick: null, items: [
    { k: 'q', t: "You can jail a revolutionary, but you can't jail the revolution.", a: 'Fred Hampton', fav: 1 },
    { k: 'q', t: "We're going to fight racism not with racism, but we're going to fight with solidarity.", a: 'Fred Hampton', fav: 1 },
    { k: 'q', t: 'Education is the passport to the future, for tomorrow belongs to those who prepare for it today.', a: 'Malcolm X', fav: 1 },
    { k: 'q', t: "I'm for truth, no matter who tells it. I'm for justice, no matter who it is for or against.", a: 'Malcolm X', fav: 1 },
    { k: 'q', t: 'The revolution has always been in the hands of the young. The young always inherit the revolution.', a: 'Huey P. Newton', fav: 1 },
    { k: 'q', t: 'I am no longer accepting the things I cannot change. I am changing the things I cannot accept.', a: 'Angela Davis' },
    { k: 'q', t: "Strong people don't need strong leaders.", a: 'Ella Baker' },
    { k: 'v', t: 'Even so, let your light shine before men; that they may see your good works, and glorify your Father who is in heaven.', a: 'Matthew 5:16 WEB' },
    { k: 'v', t: "Let us not be weary in doing good, for we will reap in due season, if we don't give up.", a: 'Galatians 6:9 WEB' },
    { k: 'v', t: 'I can do all things through Christ, who strengthens me.', a: 'Philippians 4:13 WEB' },
    { k: 'v', t: "Iron sharpens iron; so a man sharpens his friend's countenance.", a: 'Proverbs 27:17 WEB' }
  ] }
};
let P = JSON.parse(JSON.stringify(DEF)), sel = todayS(), page = localStorage.getItem('plannerPage') || 'today', cal = new Date(), note = 0, timer;
try { Object.assign(P, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
try { P.plans = JSON.parse(localStorage.getItem('plannerPlans') || '{}'); } catch (e) {}

const syncOn = () => typeof useFirebaseSync !== 'undefined' && useFirebaseSync && typeof db !== 'undefined' && db;
const ref = () => db.collection('households').doc('my-household').collection('data').doc('planner');
const dirty = new Set();
let sync = 'Local only';
const setSync = s => { sync = s; const c = $('#syncChip'); if (c) c.textContent = s; };
const planRef = id => db.collection('households').doc('my-household').collection('plans').doc(id);
const plan = id => P.plans[id] || (P.plans[id] = {});
const touch = id => { dirty.add(id); plan(id).updatedAt = Date.now(); };
function save() {
  const { plans, ...rest } = P;
  localStorage.setItem(KEY, JSON.stringify(rest)); localStorage.setItem('plannerPlans', JSON.stringify(plans));
  setSync(syncOn() ? 'Saving…' : 'Local only'); clearTimeout(timer); pushSnap();
  timer = setTimeout(async () => {
    let step = '';
    try { if (syncOn()) { step = 'data/planner'; await ref().set({ plannerData: JSON.parse(JSON.stringify(rest)) }); for (const id of [...dirty]) { step = 'plans/' + id; await planRef(id).set(JSON.parse(JSON.stringify(P.plans[id]))); dirty.delete(id); } setSync('Synced'); } }
    catch (e) { console.error('[planner] sync failed at', step, e.code, e.message); setSync(e.code === 'permission-denied' ? `Blocked by Firestore rules at ${step}` : `Sync error at ${step}: ${e.code || e.message}`); }
  }, 600);
}
async function pull() {
  let step = 'data/planner';
  try { if (syncOn()) {
    const s = await ref().get(); step = 'plans collection';
    if (s.exists && s.data().plannerData) { const { plans, ...r } = s.data().plannerData; Object.assign(P, r); }
    const q = await db.collection('households').doc('my-household').collection('plans').get(), seen = new Set();
    q.forEach(d => { seen.add(d.id); const r = d.data(), l = P.plans[d.id]; if (!l || (r.updatedAt || 0) > (l.updatedAt || 0)) P.plans[d.id] = r; else if ((l.updatedAt || 0) > (r.updatedAt || 0)) dirty.add(d.id); });
    Object.keys(P.plans).forEach(id => { if (P.plans[id].updatedAt && !seen.has(id)) dirty.add(id); });
    if (P.bot && P.bot.url) { bot = P.bot; }
    save();
  } } catch (e) { console.error('[planner] load failed at', step, e.code, e.message); setSync(e.code === 'permission-denied' ? `Blocked by Firestore rules at ${step}` : `Sync error at ${step}: ${e.code || e.message}`); }
  applyTheme();
  render();
}

const path = p => p.split('.').map(x => x === '@' ? sel : x);
const getp = p => path(p).reduce((o, k) => o?.[k], P);
function setp(p, v) { const k = path(p); if (k[0] === 'plans') touch(k[1]); let o = P; for (let i = 0; i < k.length - 1; i++) o = o[k[i]] ?? (o[k[i]] = {}); o[k[k.length - 1]] = v; }

let heroEdit = false;
const BANR = 'x-banner';
function heroPool() { const H = P.hero, out = []; H.items.forEach((x, i) => { if (H.mode === 'quotes' && x.k !== 'q') return; if (H.mode === 'verses' && x.k !== 'v') return; out.push(i); if (x.fav) out.push(i); }); return out; }
function heroItem() { const H = P.hero, pool = heroPool(); if (!pool.length) return null; const t = todayS();
  if (H.pick && H.pick.d === t && H.items[H.pick.i]) return H.items[H.pick.i];
  const n = Math.floor(pd(t) / 864e5); return H.items[pool[n % pool.length]]; }
function heroShuffle() { const H = P.hero, pool = [...new Set(heroPool())]; if (!pool.length) return; const cur = heroItem(); let i; let g = 0;
  do { i = pool[Math.floor(Math.random() * pool.length)]; } while (H.items[i] === cur && pool.length > 1 && ++g < 20); H.pick = { d: todayS(), i }; }
function heroHtml() {
  const H = P.hero, it = heroItem(), img = (P.plans[BANR] || {}).img, h = new Date().getHours();
  const hi = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const banner = `<section class="pl-banner ${img ? 'has' : 'empty'}">${img ? `<img class="pl-banimg" src="${img}" alt="">` : ''}
    <div class="pl-banbtn"><label class="pl-btn" for="bnr">${img ? 'Change banner' : 'Add banner'}</label>${img ? '<button class="pl-btn" data-act="bandel">Remove</button>' : ''}<input id="bnr" type="file" accept="image/*" hidden></div>
    ${H.cap ? `<div class="pl-bancap">${esc(H.cap)}</div>` : ''}</section>`;
  const quote = it ? `<blockquote class="pl-quote">${it.k === 'q' ? '“' + esc(it.t) + '”' : esc(it.t)}<cite>— ${esc(it.a)}${it.k === 'v' ? ' · Scripture' : ''}</cite></blockquote>` : '<p class="pl-empty">Add a quote or verse with the pencil.</p>';
  const edit = heroEdit ? `<div class="pl-card pl-heroedit"><h3>Edit front page</h3>
    <div class="pl-two"><label>Your name<input data-p="hero.name" value="${esc(H.name)}"></label><label>Banner caption<input data-p="hero.cap" placeholder="Optional text on the banner" value="${esc(H.cap)}"></label></div>
    <label>Show<select data-p="hero.mode" data-r="1">${[['all', 'Quotes and verses'], ['quotes', 'Quotes only'], ['verses', 'Verses only']].map(([v, n]) => `<option value="${v}" ${H.mode === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <p class="pl-empty">⭐ favorites show up twice as often. Tap a text to edit it.</p>
    ${H.items.map((x, i) => `<div class="pl-qrow"><button class="pl-x" data-act="hfav" data-i="${i}" title="Favorite">${x.fav ? '⭐' : '☆'}</button><div><textarea rows="2" data-p="hero.items.${i}.t">${esc(x.t)}</textarea><input data-p="hero.items.${i}.a" placeholder="${x.k === 'v' ? 'Book chapter:verse' : 'Who said it'}" value="${esc(x.a)}"></div><span class="pl-qtag">${x.k === 'v' ? 'Verse' : 'Quote'}</span><button class="pl-x" data-act="hdel" data-i="${i}">×</button></div>`).join('')}
    <div class="pl-qadd"><textarea id="hq" rows="2" placeholder="New quote or verse"></textarea><input id="ha" placeholder="Author or Book 1:1 WEB"><select id="hk"><option value="q">Quote</option><option value="v">Verse</option></select><button class="pl-btn on" data-act="hadd">Add</button></div>
    <button class="pl-btn" data-act="hedit">Done</button></div>` : '';
  return `${banner}<section class="pl-hero"><div class="pl-herol"><small>${label(sel).toUpperCase()}</small><h2>${hi}, <em>${esc(H.name || '')}</em>.</h2>${quote}
    <div class="pl-qbtns"><button class="pl-x" data-act="hshuf" title="Another">🔀</button><button class="pl-x" data-act="hedit" title="Edit">✏️</button></div></div>
    <div class="pl-pct"><b>${progress()}%</b><small>Daily progress</small><i><u style="width:${progress()}%"></u></i></div></section>${edit}`;
}
function bannerFile(f) { if (!f) return; const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => {
  const k = Math.min(1, 1600 / im.width, 900 / im.height), W = Math.round(im.width * k), Hh = Math.round(im.height * k), c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d'); x.drawImage(im, 0, 0, W, Hh); let q = .8, out = c.toDataURL('image/jpeg', q); while (out.length > 220000 && q > .3) { q -= .1; out = c.toDataURL('image/jpeg', q); }
  plan(BANR).img = out; touch(BANR); save(); render(); }; im.src = r.result; }; r.readAsDataURL(f); }
const tasks = () => P.tasks[sel] || (P.tasks[sel] = []);
const fit = d => P.fit[d || sel] || {};
const chk = (p, c) => `<input type="checkbox" data-p="${p}" data-r="1" ${getp(p) ? 'checked' : ''}${c || ''}>`;
const txt = (p, ph, cls) => `<input class="${cls || ''}" data-p="${p}" placeholder="${ph || ''}" value="${esc(getp(p))}">`;
const area = (p, ph, rows) => `<textarea data-p="${p}" rows="${rows || 3}" placeholder="${ph || ''}">${esc(getp(p))}</textarea>`;
const hDone = (h, d) => h.link ? (Object.values(P.fit[d]?.chk || {}).some(Boolean) || !!P.fit[d]?.done) : !!P.hlog[d]?.[h.id];
const hStreak = h => { let n = 0, d = new Date(); if (!hDone(h, ds(d))) d.setDate(d.getDate() - 1); while (hDone(h, ds(d))) { n++; d.setDate(d.getDate() - 1); } return n; };
const hPct = h => { let n = 0, d = new Date(); for (let i = 0; i < 30; i++) { if (hDone(h, ds(d))) n++; d.setDate(d.getDate() - 1); } return Math.round(n / 30 * 100); };
const aget = (id, k) => { let o = plan(id); const ks = k.split('.'); ks.forEach((x, j) => { o = o[x] ?? (o[x] = j === ks.length - 1 ? [] : {}); }); return o; };
const ycats = id => { const q = plan(id); return q.cats || (q.cats = [{ id: 'fin', n: 'Financial' }, { id: 'health', n: 'Health and Discipline' }, { id: 'career', n: 'Career and Business' }, { id: 'family', n: 'Family and Personal Development' }]); };
const budget = (y, m) => { try { const d = JSON.parse(localStorage.getItem('homeBudgetData')), md = d.years?.[y]?.[m], s = l => (l || []).reduce((n, i) => n + (+i.hisAmount || 0) + (+i.herAmount || 0), 0); return { inc: s(md?.income), exp: s(md?.expenses), sav: (d.savingsGoals || []).reduce((n, g) => n + (+g.amount || 0), 0) }; } catch (e) { return { inc: 0, exp: 0, sav: 0 }; } };
const dues = () => { const out = [], walk = (o, pid, pth) => { if (Array.isArray(o)) o.forEach((x, i) => walk(x, pid, pth + '.' + i)); else if (o && typeof o === 'object') { if (o.t && o.due && !o.x) out.push({ t: o.t, due: o.due, p: `plans.${pid}.${pth}.x` }); Object.entries(o).forEach(([k, v]) => { if (v && typeof v === 'object') walk(v, pid, pth ? pth + '.' + k : k); }); } }; Object.entries(P.plans).forEach(([id, q]) => walk(q, id, '')); if (window.CAREER) out.push(...CAREER.dues()); return out.sort((a, b) => a.due.localeCompare(b.due)); };
const plist = (id, k, ph, kind) => { const sk = k.replace(/\./g, '_'); return aget(id, k).map((t, i) => `<div class="pl-row">${chk(`plans.${id}.${k}.${i}.x`)}<input data-p="plans.${id}.${k}.${i}.t" value="${esc(t.t)}">${kind === 'date' ? `<input type="date" class="pl-date" data-p="plans.${id}.${k}.${i}.due" value="${t.due || ''}">` : ''}${kind === 'q' ? `<select class="pl-qs" data-p="plans.${id}.${k}.${i}.q">${['Q1', 'Q2', 'Q3', 'Q4'].map(x => `<option ${t.q === x ? 'selected' : ''}>${x}</option>`).join('')}</select>` : ''}<button class="pl-x" data-act="pdel" data-id="${id}" data-k="${k}" data-i="${i}">×</button></div>`).join('') + `<div class="pl-add"><input id="pa-${sk}" placeholder="${ph}">${kind === 'date' ? `<input id="pd-${sk}" type="date" class="pl-date">` : ''}${kind === 'q' ? `<select id="pd-${sk}" class="pl-qs"><option>Q1</option><option>Q2</option><option>Q3</option><option>Q4</option></select>` : ''}<button class="pl-btn" data-act="padd" data-id="${id}" data-k="${k}">Add</button></div>`; };
const goalCard = (id, g, i) => { const items = [...(g.ms || []), ...(g.tasks || [])], auto = items.length ? Math.round(items.filter(x => x.x).length / items.length * 100) : null, pct = auto ?? (+g.pct || 0), b = `plans.${id}.goals.${i}`;
  return `<div class="pl-card"><div class="pl-row">${txt(b + '.t', 'Goal title', 'pl-title')}<button class="pl-x" data-act="pdel" data-id="${id}" data-k="goals" data-i="${i}">×</button></div>${area(b + '.desc', 'Description', 2)}<div class="pl-two"><label>Deadline<input type="date" data-p="${b}.due" value="${g.due || ''}"></label><label>Priority<select data-p="${b}.pri">${['High', 'Medium', 'Low'].map(x => `<option ${g.pri === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div><label class="pl-lbl">Measurable target${txt(b + '.target', 'e.g. $10,000 saved')}</label>${auto === null ? `<label class="pl-lbl">Progress %<input type="number" min="0" max="100" data-p="${b}.pct" data-r="1" value="${+g.pct || 0}"></label>` : ''}<div class="pl-pct"><i><u style="width:${pct}%"></u></i><small>${pct}%${auto !== null ? ' from milestones and tasks' : ''}</small></div><h4>Milestones by quarter</h4>${plist(id, `goals.${i}.ms`, 'Add milestone', 'q')}<h4>Linked tasks</h4>${plist(id, `goals.${i}.tasks`, 'Add task', 'date')}<h4>Notes</h4>${area(b + '.notes', 'Notes', 2)}</div>`; };
let bq = '', bres = [], bmsg = '';
const bstat = s => P.books.filter(b => b.status === s);
const pagesIn = days => days.reduce((n, s) => n + (+P.rlog[s] || 0), 0);
async function bsearch() {
  if (!bq.trim()) return; bmsg = 'Searching…'; bres = []; render();
  try {
    const r = await fetch('https://openlibrary.org/search.json?limit=8&fields=key,title,author_name,number_of_pages_median,cover_i,first_publish_year&q=' + encodeURIComponent(bq));
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    bres = (j.docs || []).map(d => ({ title: d.title, authors: (d.author_name || []).slice(0, 2).join(', '), pages: d.number_of_pages_median || 0, year: d.first_publish_year || '', cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-S.jpg` : '' }));
    bmsg = bres.length ? '' : 'No matches. Try the title and author, or add it manually below.';
  } catch (e) { bmsg = 'Search unavailable right now. Add the book manually below.'; }
  render();
}
const bookRow = (b, i) => { const p = `books.${i}`, pct = b.pages > 0 ? Math.min(100, Math.round((+b.read || 0) / b.pages * 100)) : 0;
  return `<div class="pl-bookcard"><div class="pl-book">${b.cover ? `<img src="${esc(b.cover)}" alt="">` : '<i></i>'}<div><b>${esc(b.title)}</b><small>${esc(b.authors)}</small></div><button class="pl-x" data-act="bdel" data-i="${i}">×</button></div>
  ${b.status === 'reading' ? `<div class="pl-pct"><i><u style="width:${pct}%"></u></i><small>${+b.read || 0} of ${b.pages || '?'} pages · ${pct}%</small></div><div class="pl-add"><input id="bl-${i}" type="number" min="1" placeholder="Pages read today"><button class="pl-btn" data-act="blog" data-i="${i}">Log</button><button class="pl-btn" data-act="bstat" data-i="${i}" data-s="done">Finish</button></div>` : ''}
  ${b.status === 'want' ? `<button class="pl-btn" data-act="bstat" data-i="${i}" data-s="reading">Start reading</button>` : ''}
  <div class="pl-two"><label>Pages<input type="number" min="0" data-p="${p}.pages" data-r="1" value="${+b.pages || 0}"></label><label>Rating<select data-p="${p}.rating"><option value="">—</option>${[1, 2, 3, 4, 5].map(n => `<option ${+b.rating === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label>Started<input type="date" data-p="${p}.start" value="${b.start || ''}"></label><label>Finished<input type="date" data-p="${p}.end" value="${b.end || ''}"></label></div>${area(p + '.notes', 'Notes', 2)}</div>`; };
const label = d => pd(d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

function progress() {
  const t = tasks(), h = P.hab[sel] || {}, f = fit(), hs = Object.entries(P.habits).flatMap(([g, a]) => a.map(n => g + ':' + n));
  const lifts = [...LIFT, ...P.custom.map(c => [c.k])];
  const total = t.length + hs.length + lifts.length;
  const done = t.filter(x => x.x).length + hs.filter(k => h[k]).length + lifts.filter(([k]) => f.chk?.[k]).length;
  return total ? Math.round(done / total * 100) : 0;
}
const taskList = () => `<div class="pl-add"><input id="nt" placeholder="Add a task"><button class="pl-btn" data-act="addtask">Add</button></div>` +
  (tasks().map((t, i) => `<label class="pl-row">${chk(`tasks.@.${i}.x`)}<span class="${t.x ? 'done' : ''}">${esc(t.t)}</span><button class="pl-x" data-act="icstask" data-i="${i}" title="Add to Apple Calendar">📅</button><button class="pl-x" data-act="deltask" data-i="${i}">×</button></label>`).join('') || '<p class="pl-empty">No tasks yet. Add your first one.</p>');

function weekStrip() {
  const d = pd(sel), mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `<div class="pl-week">` + Array.from({ length: 7 }, (_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); const s = ds(x);
    return `<button class="pl-day ${s === sel ? 'on' : ''} ${s === todayS() ? 'now' : ''}" data-act="sel" data-d="${s}"><small>${x.toLocaleDateString('en-US', { weekday: 'short' })}</small>${x.getDate()}</button>`; }).join('') + `</div>`;
}

// ---- Apple Calendar: .ics files (open on iPhone/Mac and tap Add). Free, no sign-in.
const icsEsc = t => String(t).replace(/[\;,]/g, '\\$&').replace(/\n/g, '\\n');
const icsD = d => d.replace(/-/g, ''), icsT = t => t.replace(':', '') + '00';
function makeIcs(evs) {
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Life OS//EN', 'CALSCALE:GREGORIAN'];
  evs.forEach((e, i) => {
    L.push('BEGIN:VEVENT', `UID:${Date.now()}-${i}@lifeos`, `DTSTAMP:${now}`, `SUMMARY:${icsEsc(e.t)}`);
    if (e.s) { L.push(`DTSTART:${icsD(e.d)}T${icsT(e.s)}`, `DTEND:${icsD(e.d)}T${icsT(e.e || e.s)}`); }
    else { const n = new Date(e.d + 'T00:00:00'); n.setDate(n.getDate() + 1); L.push(`DTSTART;VALUE=DATE:${icsD(e.d)}`, `DTEND;VALUE=DATE:${icsD(ds(n))}`); }
    if (e.a >= 0) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(e.t)}`, e.s ? `TRIGGER:-PT${e.a}M` : 'TRIGGER;RELATED=START:PT9H', 'END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
function dlIcs(name, evs) {
  if (!evs.length) { amsg = 'Nothing to export.'; return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([makeIcs(evs)], { type: 'text/calendar' })); a.download = name + '.ics';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); amsg = 'Downloaded. Open the file and tap Add to Calendar.';
}
let amsg = '';
const appleCard = () => `<div class="pl-card"><h3>Add to Apple Calendar</h3><input id="ae-t" placeholder="Event title"><div class="pl-two three"><label>Date<input id="ae-d" type="date" value="${sel}"></label><label>Start<input id="ae-s" type="time"></label><label>End<input id="ae-e" type="time"></label></div>
  <label class="pl-lbl">Reminder<select id="ae-a"><option value="0">At start</option><option value="10" selected>10 minutes before</option><option value="60">1 hour before</option><option value="1440">1 day before</option><option value="-1">None</option></select></label>
  <small>Leave times empty for an all-day event (reminder at 9:00 AM).</small><div class="pl-add"><button class="pl-btn on" data-act="icsadd">Add to Apple Calendar</button><button class="pl-btn" data-act="icsweek">Export this week</button></div>${amsg ? `<p class="pl-empty">${esc(amsg)}</p>` : ''}</div>`;

// ---- Telegram bot (Cloudflare Worker): app pushes a snapshot, bot messages come back as inbox ops.
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ds(d); };
let bot = { url: '', key: '' }; try { bot = Object.assign(bot, JSON.parse(localStorage.getItem('botCfg') || '{}'), P.bot || {}); } catch (e) {}
let bmsg2 = '', blog = [], bcfg = { morning: 7, evening: 20, weekly: 18, checkin: 13 }, bt, bloaded = false;
const bon = () => !!(bot.url && bot.key);
const bfetch = async (path, opt = {}) => { const r = await fetch(bot.url.replace(/\/$/, '') + path, { ...opt, headers: { Authorization: 'Bearer ' + bot.key, 'Content-Type': 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
function snapshot() {
  const t0 = todayS(), tasks = {}, fitS = {}, pages = {};
  for (let i = -7; i <= 14; i++) { const d = addDays(t0, i); if (P.tasks[d]?.length) tasks[d] = P.tasks[d].map(x => ({ t: x.t, x: !!x.x })); }
  for (let i = -7; i <= 0; i++) { const d = addDays(t0, i); fitS[d] = !!(Object.values(P.fit[d]?.chk || {}).some(Boolean) || P.fit[d]?.done); if (P.rlog[d]) pages[d] = +P.rlog[d]; }
  if (window.CAREER) CAREER.snap(tasks);
  return { tasks, dues: dues().map(x => ({ t: x.t, due: x.due })), habits: P.habitDefs.map(h => ({ n: h.n, freq: h.freq, done: hDone(h, t0) })), fit: fitS, pages, reading: P.books.filter(b => b.status === 'reading').map(b => ({ t: b.title, read: +b.read || 0, pages: +b.pages || 0 })) };
}
function pushSnap(now) {
  if (!bon()) return; clearTimeout(bt);
  bt = setTimeout(() => bfetch('/sync', { method: 'POST', body: JSON.stringify(snapshot()) }).then(() => { bmsg2 = 'Synced with bot at ' + new Date().toLocaleTimeString(); }).catch(e => { bmsg2 = 'Bot sync failed: ' + e.message; }), now ? 0 : 3000);
}
function applyOp(o) {
  const t0 = todayS();
  if (o.op === 'addtask') { const a = P.tasks[o.d] = P.tasks[o.d] || []; if (!a.some(x => x.t === o.t)) a.push({ t: o.t, x: false }); }
  else if (o.op === 'done' || o.op === 'deltask') { const a = P.tasks[o.d] || [], i = a.findIndex(x => x.t === o.t); if (i >= 0) { if (o.op === 'done') a[i].x = true; else a.splice(i, 1); } else if (o.op === 'done' && window.CAREER) CAREER.done(o.t, o.d); }
  else if (o.op === 'pages') { P.rlog[t0] = (+P.rlog[t0] || 0) + o.n; const b = P.books.find(x => x.status === 'reading'); if (b) { b.read = (+b.read || 0) + o.n; if (b.pages && b.read >= b.pages) { b.status = 'done'; b.end = t0; } } }
  else if (o.op === 'workout') { (P.fit[t0] = P.fit[t0] || {}).done = true; }
  else if (o.op === 'habit') { const h = P.habitDefs.find(x => x.n === o.n); if (h && !h.link) (P.hlog[t0] = P.hlog[t0] || {})[h.id] = true; }
}
async function inboxPoll() {
  if (!bon()) return;
  try { const j = await bfetch('/inbox'); if (j.ops && j.ops.length) { j.ops.forEach(applyOp); save(); render(); await bfetch('/ack', { method: 'POST', body: JSON.stringify({ ids: j.ops.map(o => o.id) }) }); } } catch (e) {}
}
async function bload() { if (bloaded || !bon()) return; bloaded = true; try { bcfg = await bfetch('/config'); blog = (await bfetch('/log')).log || []; } catch (e) { bmsg2 = 'Could not reach the bot: ' + e.message; } render(); }
const hsel = (id, v, off) => `<select id="${id}">${off ? `<option value="-1" ${v < 0 ? 'selected' : ''}>Off</option>` : ''}${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${v === h ? 'selected' : ''}>${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}</option>`).join('')}</select>`;
const botCard = () => `<div class="pl-card"><h3>Telegram reminders</h3>
  <label class="pl-lbl">Worker URL<input id="bu" placeholder="https://lifeos-bot.yourname.workers.dev" value="${esc(bot.url)}"></label>
  <label class="pl-lbl">Sync key<input id="bk" type="password" value="${esc(bot.key)}"></label>
  <p class="pl-empty">Choose when the bot texts you each day (Eastern time).</p>
  <div class="pl-two"><label>Morning briefing${hsel('bm', bcfg.morning, false)}</label><label>Midday check-in${hsel('bc', bcfg.checkin, true)}</label><label>Evening wrap-up${hsel('be', bcfg.evening, true)}</label><label>Sunday weekly summary${hsel('bw', bcfg.weekly, true)}</label></div>
  <div class="pl-add"><button class="pl-btn on" data-act="botsave">Save and sync</button><button class="pl-btn" data-act="bottest">Send test</button></div>${bmsg2 ? `<p class="pl-empty">${esc(bmsg2)}</p>` : ''}
  <h4>Recent activity</h4>${blog.slice(0, 8).map(l => `<div class="pl-row"><span>${esc(String(l.m).slice(0, 90))}</span><small>${l.d === 'in' ? 'You' : 'Bot'}</small></div>`).join('') || '<p class="pl-empty">No activity yet.</p>'}</div>`;

// ---- Theme customizer: color wheel (native picker), presets, auto-contrast text. Saved per light/dark mode.
const TKEYS = [['bg', 'Background'], ['card', 'Cards'], ['pill', 'Buttons and active tabs'], ['accent', 'Highlights'], ['text', 'Text']];
const hexOk = h => /^#[0-9a-f]{6}$/i.test(h);
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mixc = (a, b, t) => { const x = hx(a), y = hx(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const lumi = h => { const [r, g, b] = hx(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
const onC = h => lumi(h) > .45 ? '#191919' : '#ffffff';
const TVARS = ['--bg-primary', '--bg-secondary', '--bg-tertiary', '--text-primary', '--text-secondary', '--text-muted', '--border-color', '--primary-color', '--pill-bg', '--pill-fg', '--accent-color', '--on-accent'];
const PRESETS = [['Forest', { bg: '#dfe7dc', card: '#f3f7f0', pill: '#2f5d3a', accent: '#9bbf8a' }], ['Ocean', { bg: '#dbe7ef', card: '#f2f8fc', pill: '#16456b', accent: '#7fb2d6' }], ['Sunset', { bg: '#f1ded3', card: '#fbf3ee', pill: '#b4442a', accent: '#e8a06b' }], ['Rose', { bg: '#efdfe3', card: '#faf2f4', pill: '#8c2f4d', accent: '#d99aae' }], ['Midnight', { bg: '#10131a', card: '#1a1f2b', pill: '#7aa2ff', accent: '#33425f' }], ['Mono', { bg: '#ececec', card: '#ffffff', pill: '#111111', accent: '#bdbdbd' }]];
const tmode = () => document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
const tcur = () => P.theme && P.theme[tmode()];
function applyTheme() {
  const st = document.documentElement.style, t = tcur(); TVARS.forEach(v => st.removeProperty(v)); if (!t || !hexOk(t.bg) || !hexOk(t.card) || !hexOk(t.pill) || !hexOk(t.accent)) return;
  const text = hexOk(t.text || '') ? t.text : (lumi(t.card) > .45 ? '#191919' : '#f4f1ec');
  const set = (k, v) => st.setProperty(k, v);
  set('--bg-primary', t.bg); set('--bg-secondary', t.card); set('--bg-tertiary', mixc(t.card, text, .06)); set('--text-primary', text); set('--text-secondary', mixc(text, t.card, .18)); set('--text-muted', mixc(text, t.card, .45)); set('--border-color', mixc(t.card, text, .15));
  set('--primary-color', t.pill); set('--pill-bg', t.pill); set('--pill-fg', onC(t.pill)); set('--accent-color', t.accent); set('--on-accent', onC(t.accent));
}
function tseed() {
  const st = document.documentElement.style, held = TVARS.map(v => [v, st.getPropertyValue(v)]); TVARS.forEach(v => st.removeProperty(v));
  const cs = getComputedStyle(document.documentElement), g = (v, d) => { const x = (cs.getPropertyValue(v) || '').trim(); return hexOk(x) ? x : d; };
  const o = { bg: g('--bg-primary', '#E7E1D8'), card: g('--bg-secondary', '#F8F6F1'), pill: g('--pill-bg', '#191919'), accent: g('--accent-color', '#A7B49C'), text: null };
  held.forEach(([v, x]) => { if (x) st.setProperty(v, x); }); return o;
}
function tset(k, val) { const m = tmode(); P.theme = P.theme || {}; if (!P.theme[m]) P.theme[m] = tseed(); P.theme[m][k] = val; applyTheme(); save(); }
function themePanel(open) {
  let el = document.getElementById('plTheme');
  if (open === false) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'plTheme'; el.className = 'pl-theme'; document.body.appendChild(el); }
  const t = tcur() || tseed(), m = tmode(), auto = !(tcur() && hexOk(tcur().text || '')), cs = getComputedStyle(document.documentElement);
  const val = k => k === 'text' ? (hexOk(cs.getPropertyValue('--text-primary').trim()) ? cs.getPropertyValue('--text-primary').trim() : '#191919') : t[k];
  el.innerHTML = `<h3>Customize colors</h3><small>Editing ${m} mode. Press the ${m === 'dark' ? 'Light' : 'Dark'} Mode button to style the other one separately.</small>
    <h4>Pick any color</h4>${TKEYS.map(([k, n]) => `<div class="pl-trow"><span>${n}</span>${k === 'text' ? `<label><input type="checkbox" data-tauto ${auto ? 'checked' : ''}>Auto</label>` : ''}<input type="color" data-tk="${k}" value="${val(k)}"><input type="text" data-tkh="${k}" value="${val(k)}" maxlength="7" spellcheck="false"></div>`).join('')}
    <h4>Presets</h4><div class="pl-tpre">${PRESETS.map(([n, c], i) => `<button class="pl-btn" data-tp="${i}"><i style="background:${c.pill}"></i>${n}</button>`).join('')}</div>
    <div class="pl-tfoot"><button class="pl-btn" data-tres="1">Reset ${m}</button><button class="pl-btn" data-tres="all">Reset all</button><button class="pl-btn on" data-tclose="1">Done</button></div>`;
}
document.addEventListener('click', e => {
  if (e.target.closest('#themeBtn')) { e.preventDefault(); const el = document.getElementById('plTheme'); themePanel(!el); return; }
  const el = document.getElementById('plTheme'); if (!el) return;
  if (!el.contains(e.target)) { return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tp !== undefined) { const c = PRESETS[+b.dataset.tp][1]; P.theme = P.theme || {}; P.theme[tmode()] = { ...c, text: null }; applyTheme(); save(); themePanel(); }
  else if (b.dataset.tres) { if (b.dataset.tres === 'all') P.theme = {}; else if (P.theme) P.theme[tmode()] = null; applyTheme(); save(); themePanel(); }
  else if (b.dataset.tclose) themePanel(false);
});
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.tk; if (!k) return;
  tset(k, e.target.value); const h = document.querySelector(`[data-tkh="${k}"]`); if (h) h.value = e.target.value;
  if (k === 'text') { const a = document.querySelector('[data-tauto]'); if (a) a.checked = false; }
});
document.addEventListener('change', e => {
  const t = e.target, k = t.dataset && t.dataset.tkh;
  if (k) { let v = t.value.trim(); if (v && v[0] !== '#') v = '#' + v; if (hexOk(v)) { tset(k, v.toLowerCase()); const c = document.querySelector(`[data-tk="${k}"]`); if (c) c.value = v.toLowerCase(); t.value = v.toLowerCase(); if (k === 'text') { const a = document.querySelector('[data-tauto]'); if (a) a.checked = false; } } else { const c = document.querySelector(`[data-tk="${k}"]`); t.value = c ? c.value : ''; } }
  else if (t.dataset && t.dataset.tauto !== undefined) { if (t.checked) { if (tcur()) { tcur().text = null; applyTheme(); save(); themePanel(); } } else { const c = document.querySelector('[data-tk="text"]'); tset('text', c ? c.value : '#191919'); } }
});
try { new MutationObserver(() => { applyTheme(); if (document.getElementById('plTheme')) themePanel(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) {}
applyTheme();

const V = {
  today() {
    const h = new Date().getHours(), pct = progress(), hab = P.hab[sel] || {};
    const moods = ['😔', '😐', '🙂', '😊'];
    return `${heroHtml()}${weekStrip()}
      <div class="pl-grid">
      <div class="pl-card"><h3>Today's tasks</h3>${taskList()}</div>
      <div class="pl-card"><h3>Workout</h3>${[...LIFT, ...P.custom.map(c => [c.k, c.n])].map(([k, n]) => `<label class="pl-row">${chk(`fit.@.chk.${k}`)}<span class="${fit().chk?.[k] ? 'done' : ''}">${esc(n)}</span></label>`).join('')}<p class="pl-link"><a href="#" data-act="go" data-v="fitness">Open fitness log</a></p></div>
      <div class="pl-card"><h3>Habits</h3>${Object.entries(P.habits).map(([g, a]) => `<h4>${g}</h4>${a.map(n => `<label class="pl-row">${chk(`hab.@.${g}:${n}`)}<span>${esc(n)}</span></label>`).join('')}`).join('')}</div>
      ${window.CAREER ? CAREER.todayCard() : ''}
      <div class="pl-card"><h3>Mood</h3><div class="pl-mood">${moods.map((m, i) => `<button class="${P.mood[sel] === i ? 'on' : ''}" data-act="mood" data-v="${i}">${m}</button>`).join('')}</div>
        <h3 class="pl-sp">Reminders</h3>${P.rem.map((r, i) => `<div class="pl-row"><span>${esc(r)}</span><button class="pl-x" data-act="delrem" data-i="${i}">×</button></div>`).join('') || '<p class="pl-empty">Your daily reminders</p>'}
        <div class="pl-add"><input id="nr" placeholder="Add a reminder"><button class="pl-btn" data-act="addrem">Add</button></div></div>
      </div>`;
  },
  calendar() {
    const y = cal.getFullYear(), m = cal.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
    let cells = '<i></i>'.repeat(first);
    for (let d = 1; d <= n; d++) { const s = ds(new Date(y, m, d)), t = P.tasks[s] || [], f = P.fit[s];
      cells += `<button class="pl-cell ${s === sel ? 'on' : ''} ${s === todayS() ? 'now' : ''}" data-act="selgo" data-d="${s}"><b>${d}</b><span>${t.length ? `<em class="${t.every(x => x.x) ? 'ok' : ''}"></em>` : ''}${f?.done ? '<em class="ok"></em>' : ''}${window.CAREER && CAREER.has(s) ? '<em class="car"></em>' : ''}</span></button>`; }
    return `<div class="pl-bar"><button class="pl-btn" data-act="cal" data-v="-1">‹</button><h2>${cal.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2><button class="pl-btn" data-act="cal" data-v="1">›</button></div>
      <div class="pl-cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<small>${d}</small>`).join('')}${cells}</div><div class="pl-grid" style="margin-top:16px">${appleCard()}${botCard()}</div>`;
  },
  day() {
    return `${weekStrip()}<h2 class="pl-h">${label(sel)}</h2><div class="pl-grid">
      ${[['m', 'Morning'], ['a', 'Afternoon'], ['e', 'Evening']].map(([k, n]) => `<div class="pl-card"><h3>${n}</h3>${area('blocks.@.' + k, 'Plan this part of the day', 8)}</div>`).join('')}</div>
      ${window.CAREER ? CAREER.dayCard(sel) : ''}<div class="pl-card"><h3>List</h3>${taskList()}</div>`;
  },
  career() { return window.CAREER ? CAREER.view() : '<p class="pl-empty">Loading…</p>'; },
  notebook() {
    const n = P.notes[note];
    return `<div class="pl-notes"><aside><button class="pl-btn on" data-act="newnote">New page +</button>${P.notes.map((x, i) => `<button class="pl-note ${i === note ? 'on' : ''}" data-act="opennote" data-i="${i}">${esc(x.title || 'Untitled')}</button>`).join('')}</aside>
      <div class="pl-card">${n ? `<input class="pl-title" data-p="notes.${note}.title" placeholder="Untitled" value="${esc(n.title)}">${area(`notes.${note}.body`, 'Start writing...', 18)}<button class="pl-btn" data-act="delnote">Delete page</button>` : '<p class="pl-empty">Create a page to start writing.</p>'}</div></div>`;
  },
  goals() {
    let sav = 0; try { sav = (JSON.parse(localStorage.getItem('homeBudgetData')).savingsGoals || []).reduce((s, g) => s + (+g.amount || 0), 0); } catch (e) {}
    return `<div class="pl-bar"><h2>Goals</h2><button class="pl-btn on" data-act="addgoal">Add goal</button></div><div class="pl-grid">
      ${P.goals.map((g, i) => { const p = g.tgt > 0 ? Math.min(100, Math.round(g.cur / g.tgt * 100)) : 0;
        return `<div class="pl-card">${txt(`goals.${i}.n`, 'Goal name', 'pl-title')}<div class="pl-two"><label>Current<input type="number" data-p="goals.${i}.cur" data-r="1" value="${+g.cur || 0}"></label><label>Target<input type="number" data-p="goals.${i}.tgt" data-r="1" value="${+g.tgt || 0}"></label></div><div class="pl-pct"><i><u style="width:${p}%"></u></i><small>${p}%</small></div><button class="pl-x" data-act="delgoal" data-i="${i}">Remove</button></div>`; }).join('') || '<p class="pl-empty">No goals yet. Add one to track progress.</p>'}
      <div class="pl-card"><h3>Savings goals (Budget)</h3><b class="pl-big">$${sav.toFixed(2)}</b><p class="pl-link"><a href="#" data-act="go" data-v="budget">Manage in Budget</a></p></div>${window.CAREER ? CAREER.goalCard() : ''}</div>`;
  },
  monthly() {
    const d = pd(sel), y = d.getFullYear(), m = d.getMonth(), id = 'm-' + sel.slice(0, 7), n = new Date(y, m + 1, 0).getDate();
    const days = Array.from({ length: n }, (_, i) => ds(new Date(y, m, i + 1))), q = plan(id);
    const fd = days.filter(s => P.fit[s]?.done || Object.values(P.fit[s]?.chk || {}).some(Boolean)).length, wk = days.reduce((c, s) => c + Object.values(P.fit[s]?.chk || {}).filter(Boolean).length, 0);
    const dh = P.habitDefs.filter(h => h.freq === 'daily'), hp = dh.length ? Math.round(dh.reduce((c, h) => c + days.filter(s => hDone(h, s)).length, 0) / (dh.length * n) * 100) + '%' : '—';
    const tk = days.flatMap(s => P.tasks[s] || []), bd = budget(y, m);
    const past = Object.keys(P.plans).filter(k => k.startsWith('m-') && k !== id && ['r1', 'r2', 'r3', 'r4', 'wins'].some(f => P.plans[k][f])).sort().reverse();
    return `<div class="pl-bar"><button class="pl-btn" data-act="mon" data-v="-1">‹</button><h2>${d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2><button class="pl-btn" data-act="mon" data-v="1">›</button></div>
      <div class="pl-stats"><div><b>${fd}</b><small>Days trained</small></div><div><b>${wk}</b><small>Workouts logged</small></div><div><b>${hp}</b><small>Habit consistency</small></div></div>
      <div class="pl-grid"><div class="pl-card"><h3>Financial progress</h3><div class="pl-row"><span>Income</span><b>$${bd.inc.toFixed(2)}</b></div><div class="pl-row"><span>Expenses</span><b>$${bd.exp.toFixed(2)}</b></div><div class="pl-row"><span>Left over</span><b>$${(bd.inc - bd.exp).toFixed(2)}</b></div><div class="pl-row"><span>Savings goals total</span><b>$${bd.sav.toFixed(2)}</b></div></div>
      <div class="pl-card"><h3>Tasks</h3><b class="pl-big">${tk.filter(t => t.x).length}/${tk.length}</b><small>completed this month</small></div>
      <div class="pl-card"><h3>Reading</h3><b class="pl-big">${P.books.filter(b => b.status === 'done' && (b.end || '').startsWith(sel.slice(0, 7))).length}</b><small>books completed · ${pagesIn(days)} pages read</small>${P.books.filter(b => b.status === 'done' && (b.end || '').startsWith(sel.slice(0, 7))).map(b => `<div class="pl-row"><span>${esc(b.title)}</span><small>${b.rating ? '★'.repeat(+b.rating) : ''}</small></div>`).join('')}</div>
      <div class="pl-card"><h3>Monthly accomplishments</h3>${area(`plans.${id}.wins`, 'Wins this month', 6)}</div></div>
      <div class="pl-grid">${[['r1', 'What went right?'], ['r2', 'What went wrong?'], ['r3', 'What did I learn?'], ['r4', 'What will I change next month?']].map(([k, t]) => `<div class="pl-card"><h3>${t}</h3>${area(`plans.${id}.${k}`, '', 5)}</div>`).join('')}</div>
      ${past.length ? `<div class="pl-card"><h3>Past reflections</h3><div class="pl-pills">${past.map(k => `<button data-act="sel" data-d="${k.slice(2)}-01">${pd(k.slice(2) + '-01').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</button>`).join('')}</div></div>` : ''}`;
  },
  quarterly() {
    const y = pd(sel).getFullYear(), q = Math.floor(pd(sel).getMonth() / 3) + 1, id = `q-${y}-Q${q}`, yid = 'y-' + y, yd = P.plans[yid] || {}, p = plan(id);
    const pulled = (yd.goals || []).flatMap((g, gi) => (g.ms || []).map((x, mi) => ({ ...x, g: g.t, p: `plans.${yid}.goals.${gi}.ms.${mi}.x` })).filter(x => x.q === 'Q' + q));
    const items = [...(p.ms || []), ...(p.tasks || []), ...pulled], pct = items.length ? Math.round(items.filter(x => x.x).length / items.length * 100) : 0;
    const sav = budget(y, 0).sav, tgt = +p.saveTarget || 0, sp = tgt > 0 ? Math.min(100, Math.round(sav / tgt * 100)) : 0;
    const dl = [...(p.ms || []), ...(p.tasks || [])].filter(x => x.due && !x.x).sort((a, b) => a.due.localeCompare(b.due));
    return `<div class="pl-bar"><div class="pl-pills">${[1, 2, 3, 4].map(n => `<button class="${n === q ? 'on' : ''}" data-act="qsel" data-v="${n}">Q${n}</button>`).join('')}</div><div class="pl-bar"><button class="pl-btn" data-act="yr" data-v="-1">‹</button><h2>${y}</h2><button class="pl-btn" data-act="yr" data-v="1">›</button></div></div>
      <section class="pl-hero"><div><h2>Q${q} ${y}</h2><p>Progress across milestones, tasks and yearly-goal milestones.</p></div><div class="pl-pct"><b>${pct}%</b><small>Quarter progress</small><i><u style="width:${pct}%"></u></i></div></section>
      <div class="pl-grid"><div class="pl-card"><h3>Primary objectives</h3>${area(`plans.${id}.obj`, 'What matters most this quarter', 5)}</div>
      <div class="pl-card"><h3>Measurable goals</h3>${plist(id, 'goalsList', 'Add a measurable goal', '')}</div>
      <div class="pl-card"><h3>Savings target</h3><label class="pl-lbl">Target total savings<input type="number" data-p="plans.${id}.saveTarget" data-r="1" value="${esc(p.saveTarget)}"></label><div class="pl-pct"><i><u style="width:${sp}%"></u></i><small>$${sav.toFixed(2)} saved across goals · ${sp}%</small></div></div>
      <div class="pl-card"><h3>Milestones</h3>${plist(id, 'ms', 'Add milestone', 'date')}</div>
      <div class="pl-card"><h3>Tasks</h3>${plist(id, 'tasks', 'Add task', 'date')}</div>
      <div class="pl-card"><h3>From yearly goals</h3>${pulled.map(x => `<label class="pl-row">${chk(x.p)}<span class="${x.x ? 'done' : ''}">${esc(x.t)}</span><small>${esc(x.g)}</small></label>`).join('') || '<p class="pl-empty">Assign milestones to Q' + q + ' in Yearly goals.</p>'}</div>
      <div class="pl-card"><h3>Deadlines</h3>${dl.map(x => `<div class="pl-row"><span>${esc(x.t)}</span><small>${x.due}</small></div>`).join('') || '<p class="pl-empty">Dated milestones and tasks appear here.</p>'}</div>
      <div class="pl-card"><h3>Quarterly reflection</h3>${area(`plans.${id}.refl`, 'What worked, what did not, what changes', 6)}</div></div>`;
  },
  yearly() {
    const y = pd(sel).getFullYear(), id = 'y-' + y, cats = ycats(id), goals = aget(id, 'goals'), ids = cats.map(c => c.id), orphan = goals.map((g, i) => [g, i]).filter(([g]) => !ids.includes(g.cat));
    const sec = (c, name) => `<section class="pl-cat"><div class="pl-bar">${c ? txt(`plans.${id}.cats.${cats.indexOf(c)}.n`, 'Category name', 'pl-title') : `<h3>${name}</h3>`}<span>${c ? `<button class="pl-btn" data-act="addygoal" data-id="${id}" data-cat="${c.id}">Add goal</button> <button class="pl-x" data-act="pdel" data-id="${id}" data-k="cats" data-i="${cats.indexOf(c)}" title="Remove category">×</button>` : ''}</span></div><div class="pl-grid">${goals.map((g, i) => (c ? g.cat === c.id : !ids.includes(g.cat)) ? goalCard(id, g, i) : '').join('')}</div></section>`;
    return `<div class="pl-bar"><button class="pl-btn" data-act="yr" data-v="-1">‹</button><h2>${y}</h2><button class="pl-btn" data-act="yr" data-v="1">›</button></div>
      <div class="pl-grid">${[['y1', 'Who do I want to become?'], ['y2', 'What do I want to accomplish?'], ['y3', 'What must I leave behind?'], ['y4', 'What does success look like?']].map(([k, t]) => `<div class="pl-card"><h3>${t}</h3>${area(`plans.${id}.${k}`, '', 4)}</div>`).join('')}</div>
      ${cats.map(c => sec(c)).join('')}${orphan.length ? sec(null, 'Uncategorized') : ''}
      <div class="pl-card"><h3>Add a category</h3><div class="pl-add"><input id="nc" placeholder="Category name"><button class="pl-btn on" data-act="addcat" data-id="${id}">Add</button></div></div>`;
  },
  reading() {
    const col = (st, name) => `<div class="pl-card"><h3>${name} (${bstat(st).length})</h3>${P.books.map((b, i) => b.status !== st ? '' : bookRow(b, i)).join('') || '<p class="pl-empty">Nothing here yet.</p>'}</div>`;
    return `<div class="pl-card"><h3>Find a book</h3><div class="pl-add"><input id="bs" placeholder="Title or author" value="${esc(bq)}"><button class="pl-btn on" data-act="bsearch">Search</button></div>${bmsg ? `<p class="pl-empty">${bmsg}</p>` : ''}
      ${bres.map((r, i) => `<div class="pl-book">${r.cover ? `<img src="${esc(r.cover)}" alt="">` : '<i></i>'}<div><b>${esc(r.title)}</b><small>${esc(r.authors)} ${r.year}${r.pages ? ' · ' + r.pages + ' pages' : ''}</small></div><span class="pl-pills"><button data-act="baddr" data-i="${i}" data-s="want">Want to read</button><button data-act="baddr" data-i="${i}" data-s="reading">Reading</button><button data-act="baddr" data-i="${i}" data-s="done">Completed</button></span></div>`).join('')}
      <h4>Add manually</h4><div class="pl-add"><input id="mt" placeholder="Title"><input id="ma" placeholder="Author"><input id="mp" type="number" min="0" placeholder="Pages" class="pl-s"><button class="pl-btn" data-act="bman">Add</button></div></div>
      <div class="pl-grid">${col('reading', 'Currently reading')}${col('want', 'Want to read')}${col('done', 'Completed')}</div>`;
  },
  weekly() {
    const d = pd(sel), mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return ds(x); }), wk = days[0];
    const all = days.flatMap(s => (P.tasks[s] || []).map((t, i) => ({ ...t, s, i }))), open = all.filter(t => !t.x);
    const gym = days.filter(s => Object.values(P.fit[s]?.chk || {}).some(Boolean) || P.fit[s]?.done).length;
    const lifts = days.reduce((n, s) => n + Object.values(P.fit[s]?.chk || {}).filter(Boolean).length, 0);
    const dh = P.habitDefs.filter(h => h.freq === 'daily'), hd = dh.reduce((n, h) => n + days.filter(s => hDone(h, s)).length, 0);
    const total = all.length + dh.length * 7, pct = total ? Math.round((all.length - open.length + hd) / total * 100) : 0;
    const dn = s => pd(s).toLocaleDateString('en-US', { weekday: 'short' }), dl = dues().filter(x => x.due <= days[6]);
    return `${weekStrip()}<section class="pl-hero"><div><h2>Week of ${pd(wk).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</h2>${txt(`wk.${wk}.focus`, 'Main weekly focus')}</div>
      <div class="pl-pct"><b>${pct}%</b><small>Weekly completion</small><i><u style="width:${pct}%"></u></i></div></section><div class="pl-grid">
      <div class="pl-card"><h3>Top three priorities</h3>${[0, 1, 2].map(i => txt(`wk.${wk}.top.${i}`, 'Priority ' + (i + 1))).join('')}</div>
      <div class="pl-card"><h3>Weekly tasks</h3>${all.map(t => `<label class="pl-row">${chk(`tasks.${t.s}.${t.i}.x`)}<span class="${t.x ? 'done' : ''}">${esc(t.t)}</span><small>${dn(t.s)}</small></label>`).join('') || '<p class="pl-empty">Add tasks in Day & List.</p>'}</div>
      <div class="pl-card"><h3>Fitness</h3><b class="pl-big">${gym}/7</b><small>days trained · ${lifts} workouts logged</small></div>
      <div class="pl-card"><h3>Outstanding</h3>${open.map(t => `<div class="pl-row"><span>${esc(t.t)}</span><small>${dn(t.s)}</small></div>`).join('') || '<p class="pl-empty">Nothing outstanding.</p>'}</div>
      <div class="pl-card"><h3>Deadlines</h3>${dl.map(x => `<label class="pl-row">${chk(x.p)}<span>${esc(x.t)}</span><small>${x.due < days[0] ? 'Overdue · ' : ''}${x.due.slice(5)}</small></label>`).join('') || '<p class="pl-empty">No deadlines this week.</p>'}</div>
      <div class="pl-card"><h3>Reading</h3><b class="pl-big">${pagesIn(days)}</b><small>pages this week</small>${bstat('reading').map(b => `<div class="pl-row"><span>${esc(b.title)}</span><small>${b.pages ? Math.round((+b.read || 0) / b.pages * 100) + '%' : ''}</small></div>`).join('')}</div>
      <div class="pl-card"><h3>Accomplishments and wins</h3>${area(`wk.${wk}.wins`, 'What went well this week', 6)}</div></div>`;
  },
  habits() {
    const y = pd(sel).getFullYear(), m = pd(sel).getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
    const dh = P.habitDefs.filter(h => h.freq === 'daily'), wkDays = Array.from({ length: 7 }, (_, i) => { const x = pd(sel); x.setDate(x.getDate() - ((x.getDay() + 6) % 7) + i); return ds(x); });
    let cells = '<i></i>'.repeat(first);
    for (let d = 1; d <= n; d++) { const s = ds(new Date(y, m, d)), a = dh.length ? dh.filter(h => hDone(h, s)).length / dh.length : 0;
      cells += `<button class="pl-cell pl-heat" style="background:rgba(95,125,85,${(a * 0.85).toFixed(2)})" data-act="sel" data-d="${s}" title="${s}"><b>${d}</b></button>`; }
    return `${weekStrip()}<div class="pl-grid"><div class="pl-card" style="grid-column:span 2"><h3>Habits for ${label(sel)}</h3>
      ${P.habitDefs.map((h, i) => { const wc = wkDays.filter(s => hDone(h, s)).length;
        return `<div class="pl-row">${h.link ? `<input type="checkbox" disabled ${hDone(h, sel) ? 'checked' : ''}>` : chk(`hlog.@.${h.id}`)}<span>${esc(h.n)}${h.link ? ' <small>auto from fitness</small>' : ''}</span><small>${h.freq === 'daily' ? `${hStreak(h)} day streak · ${hPct(h)}% / 30d` : `${wc}/${h.target} this week`}</small><button class="pl-x" data-act="delhab" data-i="${i}">×</button></div>`; }).join('') || '<p class="pl-empty">No habits yet. Add one below.</p>'}
      <div class="pl-add"><input id="hn" placeholder="New habit"><select id="hf"><option value="daily">Daily</option><option value="weekly">Weekly</option></select><input id="ht" type="number" min="1" max="7" value="3" title="Weekly target" style="width:70px"><label class="pl-chk"><input type="checkbox" id="hl"> Auto from workouts</label><button class="pl-btn on" data-act="addhab">Add</button></div></div>
      <div class="pl-card"><h3>${pd(sel).toLocaleDateString('en-US', { month: 'long' })} consistency</h3><div class="pl-cal">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<small>${d}</small>`).join('')}${cells}</div></div></div>`;
  },
  bucket() {
    const cats = [...new Set(['Travel', 'Experiences', 'Career', 'Family', 'Personal', ...P.bucket.map(b => b.cat).filter(Boolean)])];
    return `<datalist id="bc">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist><div class="pl-bar"><h2>Life bucket list</h2><small>${P.bucket.filter(b => b.done).length} of ${P.bucket.length} done</small></div>
      <div class="pl-card"><div class="pl-add"><input id="bn" placeholder="Something to do in your life"><input id="bcat" list="bc" placeholder="Category"><input id="bd" type="date"><select id="bp"><option>High</option><option>Medium</option><option>Low</option></select><button class="pl-btn on" data-act="addb">Add</button></div></div>
      <div class="pl-grid">${cats.filter(c => P.bucket.some(b => b.cat === c)).map(c => `<div class="pl-card"><h3>${esc(c)}</h3>${P.bucket.map((b, i) => b.cat !== c ? '' : `<div class="pl-row" style="flex-wrap:wrap"><input type="checkbox" ${b.done ? 'checked' : ''} data-act="bdone" data-i="${i}"><span class="${b.done ? 'done' : ''}">${esc(b.n)}</span><small>${b.done ? 'Done ' + (b.doneOn || '') : (b.date || '') + ' · ' + b.pri}</small><button class="pl-x" data-act="delb" data-i="${i}">×</button>${txt(`bucket.${i}.notes`, 'Notes')}</div>`).join('')}</div>`).join('') || '<p class="pl-empty">Add your first lifetime goal.</p>'}</div>`;
  },
  fitness() {
    const f = fit(), done = Object.keys(P.fit).filter(d => P.fit[d].done).sort();
    let cur = 0, d = new Date(); if (!P.fit[todayS()]?.done) d.setDate(d.getDate() - 1);
    while (P.fit[ds(d)]?.done) { cur++; d.setDate(d.getDate() - 1); }
    const day = Math.floor((pd(sel) - pd(P.programStart)) / 864e5) + 1;
    const lifts = [...LIFT, ...P.custom.map(c => [c.k, c.n])];
    return `${weekStrip()}<div class="pl-bar"><h2>${label(sel)}</h2><span class="pl-chip">${day >= 1 && day <= 60 ? `Day ${day} / 60` : day > 60 ? `Day ${day} · past 60` : 'Before start'}</span></div>
      <div class="pl-stats"><div><b>${cur}</b><small>Current streak</small></div><div><b>${done.length}</b><small>Days complete</small></div><div><label>Program start<input type="date" data-p="programStart" data-r="1" value="${P.programStart}"></label></div></div>
      <div class="pl-grid"><div class="pl-card"><h3>Workout</h3>${lifts.map(([k, n]) => `<div class="pl-row">${chk(`fit.@.chk.${k}`)}<span class="${f.chk?.[k] ? 'done' : ''}">${esc(n)}</span><input class="pl-s" type="number" min="0" data-p="fit.@.reps.${k}" placeholder="reps" value="${esc(getp(`fit.@.reps.${k}`))}"><input class="pl-s" data-p="fit.@.time.${k}" placeholder="time" value="${esc(getp(`fit.@.time.${k}`))}"></div>`).join('')}
        <div class="pl-add"><input id="nw" placeholder="New workout name"><button class="pl-btn" data-act="addw">Add</button></div></div>
      <div class="pl-card"><h3>Nutrition</h3>${Object.entries(P.supps).map(([g, a], gi) => g === 'Before bed' ? '' : `<h4>${g}</h4><div class="pl-pills">${a.map(n => `<button class="${f.sp?.[g + ':' + n] ? 'on' : ''}" data-act="supp" data-k="${esc(g + ':' + n)}">${esc(n)}</button>`).join('')}</div>${g === 'Wake up' ? `<h4>Meal 1 — mass shake</h4>${area('fit.@.meals.m1', '120g oats, 400ml whole milk, Mutant Mass, banana, PB, honey', 2)}<h4>Meal 2 — main meal</h4>${area('fit.@.meals.m2', 'Protein + rice or potatoes + vegetables', 2)}` : `<h4>Meal 3 — post workout</h4>${area('fit.@.meals.m3', 'Protein + rice or sweet potato + vegetables', 2)}`}`).join('')}
        <h4>Before bed</h4><div class="pl-pills">${P.supps['Before bed'].map(n => `<button class="${f.sp?.['Before bed:' + n] ? 'on' : ''}" data-act="supp" data-k="${esc('Before bed:' + n)}">${esc(n)}</button>`).join('')}</div>${area('fit.@.meals.bed', 'Bedtime shake', 1)}
        <div class="pl-two three"><label>Calories<input type="number" data-p="fit.@.cal" placeholder="kcal" value="${esc(getp('fit.@.cal'))}"></label><label>Protein (g)<input type="number" data-p="fit.@.pro" placeholder="180-250" value="${esc(getp('fit.@.pro'))}"></label><label>Water<input data-p="fit.@.water" placeholder="oz / L" value="${esc(getp('fit.@.water'))}"></label></div>
        <p class="pl-target">Targets: 3,400–3,600 kcal · 180–250g protein · 400g+ carbs · 80–100g fat · 25–40g fiber</p></div>
      <div class="pl-card"><h3>Notes</h3>${area('fit.@.notes', 'Energy, soreness, wins', 8)}<label class="pl-row pl-done">${chk('fit.@.done')}<span>Day complete</span></label></div></div>`;
  }
};

function render() {
  document.body.dataset.page = page;
  if (SUBS.some(s => s[0] === page)) { sub = page; page = 'planner'; }
  document.body.dataset.page = page;
  $('#pillNav').innerHTML = PAGES.map(([k, n]) => `<button class="${k === page ? 'on' : ''}" data-act="go" data-v="${k}">${n}</button>`).join('') +
    (page === 'planner' ? `<div class="pl-sub">${SUBS.map(([k, n]) => `<button class="${k === sub ? 'on' : ''}" data-act="go" data-v="${k}">${n}</button>`).join('')}</div>` : '');
  $('#pillNav').insertAdjacentHTML('beforeend', `<span class="pl-sync" id="syncChip">${sync}</span>`);
  const R = $('#plannerRoot');
  if (page === 'budget') { R.innerHTML = ''; return; }
  const a = document.activeElement, id = a && a.id;
  R.innerHTML = `<div class="pl-page">${V[page === 'planner' ? sub : page]()}</div>`;
  if (id && $('#' + id)) $('#' + id).focus();
  if (page === 'calendar') bload();
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT') return;
  const a = b.dataset.act, i = +b.dataset.i; e.preventDefault();
  if (a.startsWith('c-')) { if (window.CAREER) CAREER.act(a, b); render(); return; }
  if (a === 'go') { page = b.dataset.v; if (SUBS.some(s => s[0] === page)) { sub = page; page = 'planner'; } localStorage.setItem('plannerPage', page); localStorage.setItem('plannerSub', sub); }
  else if (a === 'sel') sel = b.dataset.d;
  else if (a === 'selgo') { sel = b.dataset.d; page = 'planner'; sub = 'day'; }
  else if (a === 'cal') cal = new Date(cal.getFullYear(), cal.getMonth() + +b.dataset.v, 1);
  else if (a === 'addtask') { const v = $('#nt').value.trim(); if (!v) return; tasks().push({ t: v, x: false }); save(); }
  else if (a === 'deltask') { tasks().splice(i, 1); save(); }
  else if (a === 'hedit') heroEdit = !heroEdit;
  else if (a === 'hshuf') { heroShuffle(); save(); }
  else if (a === 'hfav') { P.hero.items[i].fav = P.hero.items[i].fav ? 0 : 1; save(); }
  else if (a === 'hdel') { P.hero.items.splice(i, 1); P.hero.pick = null; save(); }
  else if (a === 'hadd') { const t = $('#hq').value.trim(); if (!t) return; P.hero.items.push({ k: $('#hk').value, t, a: $('#ha').value.trim() }); save(); }
  else if (a === 'bandel') { delete plan(BANR).img; touch(BANR); save(); }
  else if (a === 'addrem') { const v = $('#nr').value.trim(); if (!v) return; P.rem.push(v); save(); }
  else if (a === 'delrem') { P.rem.splice(i, 1); save(); }
  else if (a === 'mood') { P.mood[sel] = +b.dataset.v; save(); }
  else if (a === 'newnote') { P.notes.push({ title: '', body: '' }); note = P.notes.length - 1; save(); }
  else if (a === 'opennote') note = i;
  else if (a === 'delnote') { P.notes.splice(note, 1); note = 0; save(); }
  else if (a === 'addgoal') { P.goals.push({ n: '', cur: 0, tgt: 0 }); save(); }
  else if (a === 'delgoal') { P.goals.splice(i, 1); save(); }
  else if (a === 'addw') { const v = $('#nw').value.trim(); if (!v) return; P.custom.push({ k: 'c' + Date.now(), n: v }); save(); }
  else if (a === 'mon') { const d = pd(sel); d.setMonth(d.getMonth() + +b.dataset.v, 1); sel = ds(d); }
  else if (a === 'yr') { const d = pd(sel); d.setFullYear(d.getFullYear() + +b.dataset.v); sel = ds(d); }
  else if (a === 'qsel') sel = `${pd(sel).getFullYear()}-${String(3 * (+b.dataset.v - 1) + 1).padStart(2, '0')}-01`;
  else if (a === 'padd') { const id = b.dataset.id, k = b.dataset.k, sk = k.replace(/\./g, '_'), v = $('#pa-' + sk).value.trim(); if (!v) return; const e = $('#pd-' + sk); aget(id, k).push({ t: v, x: false, ...(e ? (e.tagName === 'SELECT' ? { q: e.value } : { due: e.value }) : {}) }); touch(id); save(); }
  else if (a === 'pdel') { aget(b.dataset.id, b.dataset.k).splice(i, 1); touch(b.dataset.id); save(); }
  else if (a === 'addcat') { const v = $('#nc').value.trim(); if (!v) return; ycats(b.dataset.id).push({ id: 'c' + Date.now(), n: v }); touch(b.dataset.id); save(); }
  else if (a === 'addygoal') { const id = b.dataset.id; aget(id, 'goals').push({ cat: b.dataset.cat, t: '', desc: '', due: '', pri: 'Medium', target: '', pct: 0, notes: '', ms: [], tasks: [] }); touch(id); save(); }
  else if (a === 'bsearch') { bsearch(); return; }
  else if (a === 'baddr') { const r = bres[i], s = b.dataset.s; if (!r) return; P.books.push({ id: 'b' + Date.now(), title: r.title, authors: r.authors, cover: r.cover, pages: r.pages, status: s, read: s === 'done' ? r.pages : 0, start: s === 'want' ? '' : todayS(), end: s === 'done' ? todayS() : '', rating: '', notes: '' }); bres = []; bmsg = 'Added to your shelf.'; save(); }
  else if (a === 'bman') { const t = $('#mt').value.trim(); if (!t) return; P.books.push({ id: 'b' + Date.now(), title: t, authors: $('#ma').value.trim(), cover: '', pages: +$('#mp').value || 0, status: 'want', read: 0, start: '', end: '', rating: '', notes: '' }); save(); }
  else if (a === 'bstat') { const x = P.books[i], s = b.dataset.s; x.status = s; if (s === 'reading' && !x.start) x.start = todayS(); if (s === 'done') { x.end = x.end || todayS(); x.read = x.pages || x.read; } save(); }
  else if (a === 'blog') { const v = +$('#bl-' + i).value; if (!v) return; const x = P.books[i]; x.read = (+x.read || 0) + v; P.rlog[todayS()] = (+P.rlog[todayS()] || 0) + v; if (x.pages && x.read >= x.pages) { x.status = 'done'; x.end = todayS(); } save(); }
  else if (a === 'bdel') { P.books.splice(i, 1); save(); }
  else if (a === 'addhab') { const n = $('#hn').value.trim(); if (!n) return; P.habitDefs.push({ id: 'h' + Date.now(), n, freq: $('#hf').value, target: Math.min(7, Math.max(1, +$('#ht').value || 3)), link: $('#hl').checked ? 'workout' : '' }); save(); }
  else if (a === 'delhab') { P.habitDefs.splice(i, 1); save(); }
  else if (a === 'addb') { const n = $('#bn').value.trim(); if (!n) return; P.bucket.push({ n, cat: $('#bcat').value.trim() || 'Personal', date: $('#bd').value, pri: $('#bp').value, done: false, notes: '' }); save(); }
  else if (a === 'bdone') { const x = P.bucket[i]; x.done = b.checked; x.doneOn = x.done ? todayS() : ''; save(); }
  else if (a === 'delb') { P.bucket.splice(i, 1); save(); }
  else if (a === 'icstask') { const t = tasks()[i]; if (t) dlIcs('task', [{ t: t.t, d: sel, a: 0 }]); }
  else if (a === 'icsadd') { const t = $('#ae-t').value.trim(), d = $('#ae-d').value; if (!t || !d) { amsg = 'Add a title and date.'; } else dlIcs('event', [{ t, d, s: $('#ae-s').value, e: $('#ae-e').value, a: +$('#ae-a').value }]); }
  else if (a === 'icsweek') { const [a0, a1] = [ds(new Date(pd(sel).setDate(pd(sel).getDate() - ((pd(sel).getDay() + 6) % 7)))), '']; const days = Array.from({ length: 7 }, (_, k) => { const x = pd(a0); x.setDate(x.getDate() + k); return ds(x); }); const evs = days.flatMap(d => (P.tasks[d] || []).filter(t => !t.x).map(t => ({ t: t.t, d, a: 0 }))); dues().filter(x => days.includes(x.due)).forEach(x => evs.push({ t: x.t, d: x.due, a: 0 })); dlIcs('week-' + a0, evs); }
  else if (a === 'botsave') {
    bot = { url: $('#bu').value.trim(), key: $('#bk').value.trim() }; P.bot = bot; save(); try { localStorage.setItem('botCfg', JSON.stringify(bot)); } catch (e) {}
    const num = id => { const v = parseInt($(id).value, 10); return Number.isInteger(v) ? v : undefined; };
    const body = { morning: num('#bm'), checkin: num('#bc'), evening: num('#be'), weekly: num('#bw') };
    bmsg2 = 'Saving…'; bloaded = false;
    (async () => { try { bcfg = await bfetch('/config', { method: 'POST', body: JSON.stringify(body) }); await bfetch('/sync', { method: 'POST', body: JSON.stringify(snapshot()) }); blog = (await bfetch('/log')).log || []; bmsg2 = 'Connected and synced.'; } catch (e) { bmsg2 = 'Failed: ' + e.message + '. Check the URL and sync key.'; } render(); })();
  }
  else if (a === 'bottest') { bmsg2 = 'Sending…'; bfetch('/test', { method: 'POST', body: '{}' }).then(() => { bmsg2 = 'Test sent. Check Telegram.'; render(); }).catch(e => { bmsg2 = 'Failed: ' + e.message; render(); }); }
  else if (a === 'supp') { const f = P.fit[sel] || (P.fit[sel] = {}); f.sp = f.sp || {}; f.sp[b.dataset.k] = !f.sp[b.dataset.k]; save(); }
  render();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && ['nt', 'nr', 'nw', 'hn', 'bn', 'bs'].includes(e.target.id)) $({ nt: '[data-act=addtask]', nr: '[data-act=addrem]', nw: '[data-act=addw]', hn: '[data-act=addhab]', bn: '[data-act=addb]', bs: '[data-act=bsearch]' }[e.target.id]).click();
});
function onEdit(e) {
  const p = e.target.dataset?.p; if (!p) return;
  setp(p, e.target.type === 'checkbox' ? e.target.checked : e.target.value); save();
  if (e.target.dataset.r && (e.type === 'change')) render();
}
document.addEventListener('input', e => { if (e.target.type !== 'checkbox') onEdit(e); });
document.addEventListener('change', onEdit);
document.addEventListener('change', e => { const b = e.target; if (b.tagName === 'SELECT' && b.dataset.act && b.dataset.act.startsWith('c-') && window.CAREER) { CAREER.act(b.dataset.act, b); render(); } });
document.addEventListener('change', e => { if (e.target.id === 'bnr') bannerFile(e.target.files[0]); });
document.addEventListener('input', e => { if (e.target.id === 'bs') bq = e.target.value; });

window.PL = { P: () => P, save, esc, todayS, pd, addDays, getp, goCareer: () => { page = 'career'; localStorage.setItem('plannerPage', 'career'); } };
document.addEventListener('DOMContentLoaded', () => {
  render();
  setTimeout(inboxPoll, 4000); setInterval(inboxPoll, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) inboxPoll(); });
  const w = setInterval(() => { if (typeof isAppInitialized !== 'undefined' && isAppInitialized) { clearInterval(w); pull(); } }, 300);
  setTimeout(() => clearInterval(w), 30000);
});
})();
