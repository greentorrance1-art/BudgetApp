// planner.js — planner pages layered on top of the budget app (app.js is unchanged).
// Data: localStorage 'plannerData' + Firestore households/my-household/data/planner (when signed in).
(() => {
const KEY = 'plannerData', $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ds = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pd = s => new Date(s + 'T00:00:00');
const todayS = () => ds(new Date());
const PAGES = [['today', 'Today'], ['calendar', 'Calendar'], ['day', 'Day & List'], ['notebook', 'Notebook'], ['goals', 'Goals'], ['fitness', 'Fitness'], ['budget', 'Budget']];
const LIFT = [['pushups', 'Push-ups'], ['pullups', 'Pull-ups'], ['squats', 'Squats'], ['situps', 'Sit-ups / L-Sits']];
const DEF = {
  tasks: {}, blocks: {}, notes: [], goals: [], rem: [], hab: {}, mood: {}, fit: {}, custom: [],
  habits: { Morning: ['Morning routine', 'Review priorities'], Afternoon: ['Complete project'], Evening: ['Evening reflection', 'Plan tomorrow'] },
  supps: { 'Wake up': ['Water 16-20oz', 'Creatine 5g', 'Beet Root Powder', 'D3+K2 w/ Black Seed Oil', 'Fish Oil', 'Shilajit Blend', 'Burdock Root'], 'Pre workout': ['Gorilla Mode HydroPrime', 'Ashwagandha'], 'Before bed': ['Magnesium Glycinate', 'Ashwagandha'] },
  programStart: '2026-08-01'
};
let P = JSON.parse(JSON.stringify(DEF)), sel = todayS(), page = localStorage.getItem('plannerPage') || 'today', cal = new Date(), note = 0, timer;
try { Object.assign(P, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}

const syncOn = () => typeof useFirebaseSync !== 'undefined' && useFirebaseSync && typeof db !== 'undefined' && db;
const ref = () => db.collection('households').doc('my-household').collection('data').doc('planner');
function save() {
  localStorage.setItem(KEY, JSON.stringify(P));
  clearTimeout(timer);
  timer = setTimeout(async () => { try { if (syncOn()) await ref().set({ plannerData: P }); } catch (e) { console.warn('[planner] sync', e.message); } }, 600);
}
async function pull() {
  try { if (syncOn()) { const s = await ref().get(); if (s.exists && s.data().plannerData) { Object.assign(P, s.data().plannerData); localStorage.setItem(KEY, JSON.stringify(P)); } } } catch (e) { console.warn('[planner] load', e.message); }
  render();
}

const path = p => p.split('.').map(x => x === '@' ? sel : x);
const getp = p => path(p).reduce((o, k) => o?.[k], P);
function setp(p, v) { const k = path(p); let o = P; for (let i = 0; i < k.length - 1; i++) o = o[k[i]] ?? (o[k[i]] = {}); o[k[k.length - 1]] = v; }
const tasks = () => P.tasks[sel] || (P.tasks[sel] = []);
const fit = d => P.fit[d || sel] || {};
const chk = (p, c) => `<input type="checkbox" data-p="${p}" data-r="1" ${getp(p) ? 'checked' : ''}${c || ''}>`;
const txt = (p, ph, cls) => `<input class="${cls || ''}" data-p="${p}" placeholder="${ph || ''}" value="${esc(getp(p))}">`;
const area = (p, ph, rows) => `<textarea data-p="${p}" rows="${rows || 3}" placeholder="${ph || ''}">${esc(getp(p))}</textarea>`;
const label = d => pd(d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

function progress() {
  const t = tasks(), h = P.hab[sel] || {}, f = fit(), hs = Object.entries(P.habits).flatMap(([g, a]) => a.map(n => g + ':' + n));
  const lifts = [...LIFT, ...P.custom.map(c => [c.k])];
  const total = t.length + hs.length + lifts.length;
  const done = t.filter(x => x.x).length + hs.filter(k => h[k]).length + lifts.filter(([k]) => f.chk?.[k]).length;
  return total ? Math.round(done / total * 100) : 0;
}
const taskList = () => `<div class="pl-add"><input id="nt" placeholder="Add a task"><button class="pl-btn" data-act="addtask">Add</button></div>` +
  (tasks().map((t, i) => `<label class="pl-row">${chk(`tasks.@.${i}.x`)}<span class="${t.x ? 'done' : ''}">${esc(t.t)}</span><button class="pl-x" data-act="deltask" data-i="${i}">×</button></label>`).join('') || '<p class="pl-empty">No tasks yet. Add your first one.</p>');

function weekStrip() {
  const d = pd(sel), mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `<div class="pl-week">` + Array.from({ length: 7 }, (_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); const s = ds(x);
    return `<button class="pl-day ${s === sel ? 'on' : ''} ${s === todayS() ? 'now' : ''}" data-act="sel" data-d="${s}"><small>${x.toLocaleDateString('en-US', { weekday: 'short' })}</small>${x.getDate()}</button>`; }).join('') + `</div>`;
}

const V = {
  today() {
    const h = new Date().getHours(), pct = progress(), hab = P.hab[sel] || {};
    const moods = ['😔', '😐', '🙂', '😊'];
    return `<section class="pl-hero"><div><h2>${h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.'}</h2><p>${label(sel)}. Let's make today count.</p></div>
      <div class="pl-pct"><b>${pct}%</b><small>Daily progress</small><i><u style="width:${pct}%"></u></i></div></section>${weekStrip()}
      <div class="pl-grid">
      <div class="pl-card"><h3>Today's tasks</h3>${taskList()}</div>
      <div class="pl-card"><h3>Workout</h3>${[...LIFT, ...P.custom.map(c => [c.k, c.n])].map(([k, n]) => `<label class="pl-row">${chk(`fit.@.chk.${k}`)}<span class="${fit().chk?.[k] ? 'done' : ''}">${esc(n)}</span></label>`).join('')}<p class="pl-link"><a href="#" data-act="go" data-v="fitness">Open fitness log</a></p></div>
      <div class="pl-card"><h3>Habits</h3>${Object.entries(P.habits).map(([g, a]) => `<h4>${g}</h4>${a.map(n => `<label class="pl-row">${chk(`hab.@.${g}:${n}`)}<span>${esc(n)}</span></label>`).join('')}`).join('')}</div>
      <div class="pl-card"><h3>Mood</h3><div class="pl-mood">${moods.map((m, i) => `<button class="${P.mood[sel] === i ? 'on' : ''}" data-act="mood" data-v="${i}">${m}</button>`).join('')}</div>
        <h3 class="pl-sp">Reminders</h3>${P.rem.map((r, i) => `<div class="pl-row"><span>${esc(r)}</span><button class="pl-x" data-act="delrem" data-i="${i}">×</button></div>`).join('') || '<p class="pl-empty">Your daily reminders</p>'}
        <div class="pl-add"><input id="nr" placeholder="Add a reminder"><button class="pl-btn" data-act="addrem">Add</button></div></div>
      </div>`;
  },
  calendar() {
    const y = cal.getFullYear(), m = cal.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
    let cells = '<i></i>'.repeat(first);
    for (let d = 1; d <= n; d++) { const s = ds(new Date(y, m, d)), t = P.tasks[s] || [], f = P.fit[s];
      cells += `<button class="pl-cell ${s === sel ? 'on' : ''} ${s === todayS() ? 'now' : ''}" data-act="selgo" data-d="${s}"><b>${d}</b><span>${t.length ? `<em class="${t.every(x => x.x) ? 'ok' : ''}"></em>` : ''}${f?.done ? '<em class="ok"></em>' : ''}</span></button>`; }
    return `<div class="pl-bar"><button class="pl-btn" data-act="cal" data-v="-1">‹</button><h2>${cal.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2><button class="pl-btn" data-act="cal" data-v="1">›</button></div>
      <div class="pl-cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<small>${d}</small>`).join('')}${cells}</div>`;
  },
  day() {
    return `${weekStrip()}<h2 class="pl-h">${label(sel)}</h2><div class="pl-grid">
      ${[['m', 'Morning'], ['a', 'Afternoon'], ['e', 'Evening']].map(([k, n]) => `<div class="pl-card"><h3>${n}</h3>${area('blocks.@.' + k, 'Plan this part of the day', 8)}</div>`).join('')}</div>
      <div class="pl-card"><h3>List</h3>${taskList()}</div>`;
  },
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
      <div class="pl-card"><h3>Savings goals (Budget)</h3><b class="pl-big">$${sav.toFixed(2)}</b><p class="pl-link"><a href="#" data-act="go" data-v="budget">Manage in Budget</a></p></div></div>`;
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
  $('#pillNav').innerHTML = PAGES.map(([k, n]) => `<button class="${k === page ? 'on' : ''}" data-act="go" data-v="${k}">${n}</button>`).join('');
  const R = $('#plannerRoot');
  if (page === 'budget') { R.innerHTML = ''; return; }
  const a = document.activeElement, id = a && a.id;
  R.innerHTML = `<div class="pl-page">${V[page]()}</div>`;
  if (id && $('#' + id)) $('#' + id).focus();
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, i = +b.dataset.i; e.preventDefault();
  if (a === 'go') { page = b.dataset.v; localStorage.setItem('plannerPage', page); }
  else if (a === 'sel') sel = b.dataset.d;
  else if (a === 'selgo') { sel = b.dataset.d; page = 'day'; }
  else if (a === 'cal') cal = new Date(cal.getFullYear(), cal.getMonth() + +b.dataset.v, 1);
  else if (a === 'addtask') { const v = $('#nt').value.trim(); if (!v) return; tasks().push({ t: v, x: false }); save(); }
  else if (a === 'deltask') { tasks().splice(i, 1); save(); }
  else if (a === 'addrem') { const v = $('#nr').value.trim(); if (!v) return; P.rem.push(v); save(); }
  else if (a === 'delrem') { P.rem.splice(i, 1); save(); }
  else if (a === 'mood') { P.mood[sel] = +b.dataset.v; save(); }
  else if (a === 'newnote') { P.notes.push({ title: '', body: '' }); note = P.notes.length - 1; save(); }
  else if (a === 'opennote') note = i;
  else if (a === 'delnote') { P.notes.splice(note, 1); note = 0; save(); }
  else if (a === 'addgoal') { P.goals.push({ n: '', cur: 0, tgt: 0 }); save(); }
  else if (a === 'delgoal') { P.goals.splice(i, 1); save(); }
  else if (a === 'addw') { const v = $('#nw').value.trim(); if (!v) return; P.custom.push({ k: 'c' + Date.now(), n: v }); save(); }
  else if (a === 'supp') { const f = P.fit[sel] || (P.fit[sel] = {}); f.sp = f.sp || {}; f.sp[b.dataset.k] = !f.sp[b.dataset.k]; save(); }
  render();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && ['nt', 'nr', 'nw'].includes(e.target.id)) $({ nt: '[data-act=addtask]', nr: '[data-act=addrem]', nw: '[data-act=addw]' }[e.target.id]).click();
});
function onEdit(e) {
  const p = e.target.dataset?.p; if (!p) return;
  setp(p, e.target.type === 'checkbox' ? e.target.checked : e.target.value); save();
  if (e.target.dataset.r && (e.type === 'change')) render();
}
document.addEventListener('input', e => { if (e.target.type !== 'checkbox') onEdit(e); });
document.addEventListener('change', onEdit);

document.addEventListener('DOMContentLoaded', () => {
  render();
  const w = setInterval(() => { if (typeof isAppInitialized !== 'undefined' && isAppInitialized) { clearInterval(w); pull(); } }, 300);
  setTimeout(() => clearInterval(w), 30000);
});
})();
