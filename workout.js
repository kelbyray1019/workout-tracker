'use strict';

// ─── Routine Definition ───────────────────────────────────────────────────────

const ROUTINE = {
  A: [
    { name: 'Leg Press',                   setsMin: 3, setsMax: 3, repsMin: 8,  repsMax: 12 },
    { name: 'Smith / Machine Chest Press', setsMin: 3, setsMax: 3, repsMin: 8,  repsMax: 10 },
    { name: 'Lat Pulldown',                setsMin: 3, setsMax: 3, repsMin: 8,  repsMax: 10 },
    { name: 'Seated Leg Curl',             setsMin: 2, setsMax: 3, repsMin: 10, repsMax: 12 },
    { name: 'Cable Triceps Pushdown',      setsMin: 2, setsMax: 2, repsMin: 10, repsMax: 12 },
    { name: 'Dumbbell Lateral Raise',      setsMin: 2, setsMax: 2, repsMin: 10, repsMax: 12 },
    { name: 'Back Extension',              setsMin: 2, setsMax: 2, repsMin: 10, repsMax: 12 },
  ],
  B: [
    { name: 'Leg Press',                   setsMin: 3, setsMax: 3, repsMin: 10, repsMax: 12 },
    { name: 'Machine Shoulder Press',      setsMin: 3, setsMax: 3, repsMin: 8,  repsMax: 10 },
    { name: 'Cable Row',                   setsMin: 3, setsMax: 3, repsMin: 10, repsMax: 12 },
    { name: 'Pec Fly / Cable Chest Press', setsMin: 2, setsMax: 3, repsMin: 10, repsMax: 12 },
    { name: 'Machine Biceps Curl',         setsMin: 2, setsMax: 2, repsMin: 10, repsMax: 12 },
    { name: 'Calf Raise',                  setsMin: 3, setsMax: 3, repsMin: 12, repsMax: 15 },
    { name: 'Core (Plank / Cable)',        setsMin: 2, setsMax: 3, repsMin: null, repsMax: null },
  ]
};

// ─── Alternative Exercises ────────────────────────────────────────────────────
// Planet Fitness friendly: dumbbells, cables, machines. 4-5 per exercise
// so rotation exposes a new set each week.

const ALTERNATIVES = {
  'Leg Press': [
    'Goblet Squat — dumbbell, feet shoulder-width',
    'Smith Machine Squat — controlled descent',
    'Hack Squat Machine',
    'Bulgarian Split Squat — dumbbells, rear foot elevated',
    'Single-Leg Leg Press — one leg at a time',
  ],
  'Smith / Machine Chest Press': [
    'Dumbbell Flat Bench Press',
    'Cable Chest Press — low pulley, standing or seated',
    'Dumbbell Incline Press',
    'Push-up to Failure — slow tempo, chest to floor',
  ],
  'Lat Pulldown': [
    'Assisted Pull-up Machine — full range of motion',
    'Cable Straight-Arm Pulldown — keep arms straight',
    'Single-Arm Cable Row — high pulley, elbow to hip',
    'Dumbbell Pullover — lying on bench, arc overhead',
  ],
  'Seated Leg Curl': [
    'Lying Leg Curl Machine',
    'Romanian Deadlift — dumbbells, hip hinge focus',
    'Cable Pull-Through — low cable between legs',
    'Single-Leg Curl Machine — isolate each side',
  ],
  'Cable Triceps Pushdown': [
    'Overhead Cable Triceps Extension — face away from stack',
    'Dumbbell Skull Crusher — lying on bench',
    'Triceps Dip Machine',
    'Close-Grip Cable Press — low cable, press overhead',
  ],
  'Dumbbell Lateral Raise': [
    'Cable Lateral Raise — single arm, cross-body',
    'Machine Lateral Raise',
    'Single-Arm Cable Lateral Raise — cable at hip height',
    'Dumbbell Upright Row — elbows flared wide',
  ],
  'Back Extension': [
    'Good Morning — dumbbell on shoulder, hip hinge',
    'Cable Pull-Through — low cable, squeeze glutes at top',
    'Romanian Deadlift — dumbbells, slow eccentric',
    'Reverse Hyperextension Machine',
  ],
  'Machine Shoulder Press': [
    'Dumbbell Shoulder Press — seated or standing',
    'Arnold Press — dumbbells, rotate palms inward to out',
    'Cable Shoulder Press — split stance, one arm at a time',
    'Dumbbell Front Raise — alternating, controlled',
  ],
  'Cable Row': [
    'Single-Arm Dumbbell Row — brace knee on bench',
    'Chest-Supported Row Machine — removes lower back from equation',
    'Cable Row — wide grip, elbows flared (hits upper back)',
    'TRX Row — body weight, adjust angle for difficulty',
  ],
  'Pec Fly / Cable Chest Press': [
    'Dumbbell Fly — slight bend in elbows throughout',
    'Cable Crossover — high to low, squeeze at center',
    'Dumbbell Pullover — lying across bench, stretch at top',
    'Machine Fly — Pec Deck, full range squeeze',
  ],
  'Machine Biceps Curl': [
    'Dumbbell Hammer Curl — neutral grip, both arms',
    'Cable Biceps Curl — straight bar or rope attachment',
    'Incline Dumbbell Curl — seated on incline, longer stretch',
    'Preacher Curl Machine — eliminates shoulder swing',
  ],
  'Calf Raise': [
    'Seated Calf Raise Machine — knees bent, isolates soleus',
    'Single-Leg Bodyweight Calf Raise — slow 3-second descent',
    'Leg Press Calf Raise — press with balls of feet at bottom',
    'Dumbbell Calf Raise — standing, hold dumbbell each hand',
  ],
  'Core (Plank / Cable)': [
    'Cable Woodchop — high to low, rotate through core',
    'Pallof Press — cable at chest height, resist rotation',
    'Ab Wheel Rollout — from knees, keep hips tucked',
    'Dead Bug — opposite arm/leg, lower back pressed to floor',
    'Cable Crunch — kneeling, pull elbows to knees',
  ],
};

const STORAGE_KEY = 'workoutTracker_v2';

// ─── State ────────────────────────────────────────────────────────────────────

let state;
let activeDay;
let activeCard = null;
let cardSets   = {};  // { [exerciseName]: [{weight, reps, done}] }
let menuTarget      = null;
let notesTimer      = null;
let serverSaveTimer = null;

// ─── Persistence ─────────────────────────────────────────────────────────────

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (!s.notes) s.notes = {};   // migrate older saves
      return s;
    }
  } catch (_) {}
  return { history: {}, dayLog: [], warmupDismissed: null, notes: {} };
}

function persist() {
  // Always write to localStorage immediately — zero latency, works offline
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  // Debounce server write: coalesces rapid changes (set checkoffs, etc.)
  clearTimeout(serverSaveTimer);
  serverSaveTimer = setTimeout(saveToServer, 1200);
}

async function saveToServer() {
  try {
    await fetch('/api/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: state }),
      keepalive: true  // completes even if the page is closed immediately after
    });
  } catch (_) {
    // Silent — localStorage already has the data, will sync next time
  }
}

// ─── Day Logic ────────────────────────────────────────────────────────────────

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Auto-selects the correct day:
 * - If today already has a dayLog entry, use that (in-progress session).
 * - Else flip from the most recent logged day (A→B, B→A).
 * - Default to A on first use.
 */
function computeActiveDay() {
  const today = todayStr();
  const todayEntry = state.dayLog.find(e => e.date === today);
  if (todayEntry) return todayEntry.day;
  if (!state.dayLog.length) return 'A';
  return state.dayLog[state.dayLog.length - 1].day === 'A' ? 'B' : 'A';
}

function recordDayIfNeeded() {
  const today = todayStr();
  if (state.dayLog.some(e => e.date === today)) return;
  state.dayLog.push({ date: today, day: activeDay });
  persist();
}

function switchDay() {
  const other = activeDay === 'A' ? 'B' : 'A';
  const { logged } = getTodayProgress();
  if (logged > 0 && !confirm(
    `Switch to Day ${other}? Your Day ${activeDay} progress is already saved.`
  )) return;
  const today = todayStr();
  state.dayLog = state.dayLog.filter(e => e.date !== today);
  state.dayLog.push({ date: today, day: other });
  activeDay  = other;
  activeCard = null;
  cardSets   = {};
  persist();
  render();
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getDef(name) {
  return ROUTINE[activeDay].find(e => e.name === name) ?? null;
}

function getLastSession(name) {
  const sessions = state.history[name]?.sessions ?? [];
  return sessions.length ? sessions[sessions.length - 1] : null;
}

function getTodaySession(name) {
  return (state.history[name]?.sessions ?? []).find(s => s.date === todayStr()) ?? null;
}

function shouldIncreaseWeight(name) {
  const def = getDef(name);
  if (!def?.repsMax) return false;
  const last = getLastSession(name);
  if (!last?.sets?.length) return false;
  return last.sets.every(s => s.reps >= def.repsMax);
}

function formatTarget(def) {
  const sets = def.setsMin === def.setsMax
    ? `${def.setsMin} sets`
    : `${def.setsMin}–${def.setsMax} sets`;
  if (!def.repsMin) return sets;
  const reps = def.repsMin === def.repsMax
    ? `${def.repsMin} reps`
    : `${def.repsMin}–${def.repsMax} reps`;
  return `${sets} · ${reps}`;
}

function formatLastSession(name) {
  const last = getLastSession(name);
  if (!last?.sets?.length) return null;
  const { sets } = last;
  const uniqueW = new Set(sets.map(s => s.weight));
  const uniqueR = new Set(sets.map(s => s.reps));
  if (uniqueW.size === 1 && uniqueR.size === 1) {
    return `${sets.length}×${sets[0].reps} @ ${sets[0].weight} lbs`;
  }
  return sets.map(s => `${s.weight}×${s.reps}`).join('  ');
}

function getInitialSets(name) {
  const def = getDef(name) ?? { setsMin: 3 };
  const todaySesh = getTodaySession(name);
  if (todaySesh?.sets?.length) {
    return todaySesh.sets.map(s => ({ ...s, done: true }));
  }
  const last = getLastSession(name);
  return Array.from({ length: def.setsMin }, (_, i) => ({
    weight: last?.sets?.[i]?.weight ?? '',
    reps:   '',
    done:   false
  }));
}

function getTodayProgress() {
  const today   = todayStr();
  const routine = ROUTINE[activeDay];
  const logged  = routine.filter(ex =>
    (state.history[ex.name]?.sessions ?? []).some(s => s.date === today)
  ).length;
  return { logged, total: routine.length };
}

function getDayPreview(day) {
  return ROUTINE[day].map(e => e.name.split(' ')[0]).slice(0, 4).join(' · ');
}

/**
 * Returns 3 alternatives from the pool, rotated by ISO week + total session
 * count so suggestions change over time without being random each load.
 */
function getAlternatives(name) {
  const pool = ALTERNATIVES[name] ?? [];
  if (!pool.length) return [];
  const show = Math.min(3, pool.length);
  if (pool.length <= show) return pool;

  const now        = new Date();
  const weekOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 1)) / 604800000);
  const totalSessions = Object.values(state.history)
    .reduce((n, h) => n + (h.sessions?.length ?? 0), 0);
  const offset = (weekOfYear + totalSessions) % pool.length;

  return Array.from({ length: show }, (_, i) => pool[(offset + i) % pool.length]);
}

// ─── Render ───────────────────────────────────────────────────────────────────

function render() {
  renderDayDisplay();
  renderProgress();
  renderWarmup();
  renderExercises();
}

function renderDayDisplay() {
  const other = activeDay === 'A' ? 'B' : 'A';
  document.getElementById('day-label').textContent        = `Day ${activeDay}`;
  document.getElementById('day-preview-text').textContent = getDayPreview(activeDay);
  document.getElementById('day-switch-btn').textContent   = `Switch to Day ${other}`;
}

function renderProgress() {
  const { logged, total } = getTodayProgress();
  const el = document.getElementById('progress-area');
  if (logged === total && total > 0) {
    el.innerHTML = `<div class="progress-complete">🎉 Workout complete — great work!</div>`;
    return;
  }
  const pct = total ? Math.round((logged / total) * 100) : 0;
  el.innerHTML = `
    <div class="progress-text">${logged} of ${total} exercises logged today</div>
    <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
  `;
}

function renderWarmup() {
  const banner = document.getElementById('warmup-banner');
  const { logged } = getTodayProgress();
  const show = state.warmupDismissed !== todayStr() && logged === 0;
  banner.style.display = show ? 'flex' : 'none';
}

function renderExercises() {
  document.getElementById('exercise-list').innerHTML =
    ROUTINE[activeDay].map(ex => buildCard(ex.name, ex)).join('');
}

function buildCard(name, def) {
  const expanded     = activeCard === name;
  const increase     = shouldIncreaseWeight(name);
  const hasTodaySesh = !!getTodaySession(name);
  const lastText     = formatLastSession(name);
  const targetText   = formatTarget(def);
  const sets         = cardSets[name] ?? [];
  const savedNote    = state.notes?.[name] ?? '';

  const repHint = def.repsMin
    ? (def.repsMin === def.repsMax ? `${def.repsMin}` : `${def.repsMin}–${def.repsMax}`)
    : 'reps';

  const statusBadge = increase
    ? `<span class="increase-badge">↑ Go up!</span>`
    : hasTodaySesh
      ? `<span class="done-badge">✓ Done</span>`
      : '';

  const bannerHtml = expanded && increase
    ? `<div class="increase-banner">🏆 You hit ${def.repsMax} reps on every set last session — increase the weight!</div>`
    : '';

  const setsHtml = sets.map((set, i) => `
    <div class="set-row${set.done ? ' done' : ''}" data-idx="${i}">
      <span class="set-num">S${i + 1}</span>
      <input type="number" class="weight-input" inputmode="decimal"
             placeholder="lbs" value="${set.weight}"
             data-field="weight" data-idx="${i}">
      <span class="sep">×</span>
      <input type="number" class="reps-input" inputmode="numeric"
             placeholder="${repHint}" value="${set.reps}"
             data-field="reps" data-idx="${i}">
      <button class="done-btn${set.done ? ' checked' : ''}" data-action="done" data-idx="${i}">✓</button>
      <button class="remove-set-btn" data-action="remove-set" data-idx="${i}">×</button>
    </div>
  `).join('');

  const alts = getAlternatives(name);
  const altsHtml = alts.length ? `
    <div class="card-section">
      <div class="section-label">Alternatives to try</div>
      <div class="alts-list">
        ${alts.map(a => `<div class="alt-item">${escHtml(a)}</div>`).join('')}
      </div>
    </div>` : '';

  const notesHtml = `
    <div class="card-section">
      <div class="section-label">Notes for next session</div>
      <textarea class="notes-input" placeholder="e.g. felt too easy, try +5 lbs · watch elbow flare on press…"
                data-action="notes">${escHtml(savedNote)}</textarea>
    </div>`;

  const bodyHtml = expanded ? `
    <div class="card-body">
      ${bannerHtml}
      <div class="sets-list">${setsHtml}</div>
      <button class="add-set-btn" data-action="add-set">+ Add Set</button>
      <button class="save-btn" data-action="save">Save Session</button>
      ${notesHtml}
      ${altsHtml}
    </div>` : '';

  return `
    <div class="exercise-card${expanded ? ' expanded' : ''}${hasTodaySesh && !expanded ? ' logged' : ''}"
         data-name="${escHtml(name)}">
      <div class="card-header" data-action="toggle">
        <div class="card-info">
          <div class="card-name">${escHtml(name)}</div>
          <div class="card-sub">
            <span class="target-text">${targetText}</span>
            ${lastText ? `<span class="last-text">${escHtml(lastText)}</span>` : ''}
          </div>
        </div>
        <div class="card-right">
          ${statusBadge}
          <button class="menu-btn" data-action="menu">⋮</button>
          <span class="chevron">${expanded ? '▲' : '▼'}</span>
        </div>
      </div>
      ${bodyHtml}
    </div>`;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ─── Event Wiring ─────────────────────────────────────────────────────────────

// Exercise list — clicks
document.getElementById('exercise-list').addEventListener('click', e => {
  const card = e.target.closest('.exercise-card');
  if (!card) return;
  const name   = card.dataset.name;
  const action = e.target.closest('[data-action]')?.dataset.action;

  if (action === 'toggle')     { toggleCard(name); return; }
  if (action === 'menu')       { openMenu(e, name); return; }
  if (action === 'add-set')    { addSet(name); return; }
  if (action === 'save')       { saveSession(name); return; }
  if (action === 'done')       { toggleDone(name, +e.target.dataset.idx); return; }
  if (action === 'remove-set') { removeSet(name, +e.target.dataset.idx); return; }
});

// Exercise list — inputs
document.getElementById('exercise-list').addEventListener('input', e => {
  const input = e.target;
  const card  = input.closest('.exercise-card');
  if (!card) return;
  const name = card.dataset.name;

  // Set weight / reps
  if (input.dataset.field) {
    const idx = parseInt(input.dataset.idx, 10);
    if (!isNaN(idx) && cardSets[name]) {
      cardSets[name][idx][input.dataset.field] =
        input.value === '' ? '' : Number(input.value);
    }
    return;
  }

  // Notes — debounced save (no re-render, focus preserved)
  if (input.dataset.action === 'notes') {
    if (!state.notes) state.notes = {};
    state.notes[name] = input.value;
    clearTimeout(notesTimer);
    notesTimer = setTimeout(persist, 600);
  }
});

// Day switch button (attached once to static element)
document.getElementById('day-switch-btn').addEventListener('click', switchDay);

// Warm-up dismiss
document.getElementById('warmup-dismiss-btn').addEventListener('click', () => {
  state.warmupDismissed = todayStr();
  persist();
  document.getElementById('warmup-banner').style.display = 'none';
});

// Context menu
document.getElementById('menu-history-btn').addEventListener('click', () => {
  const name = menuTarget; closeMenu(); openHistory(name);
});

document.addEventListener('click', e => {
  if (!e.target.closest('#context-menu') && !e.target.closest('.menu-btn')) closeMenu();
});

// Overlay / modal close
document.getElementById('overlay').addEventListener('click', closeModal);
document.getElementById('history-modal-close').addEventListener('click', closeModal);

// ─── Actions ─────────────────────────────────────────────────────────────────

function toggleCard(name) {
  if (activeCard === name) {
    activeCard = null;
  } else {
    activeCard = name;
    if (!cardSets[name]) cardSets[name] = getInitialSets(name);
  }
  render();
}

function addSet(name) {
  if (!cardSets[name]) return;
  const last = cardSets[name].at(-1);
  cardSets[name].push({ weight: last?.weight ?? '', reps: '', done: false });
  renderExercises();
}

function removeSet(name, idx) {
  if (!cardSets[name] || cardSets[name].length <= 1) return;
  cardSets[name].splice(idx, 1);
  renderExercises();
}

function toggleDone(name, idx) {
  if (!cardSets[name]) return;
  cardSets[name][idx].done = !cardSets[name][idx].done;
  renderExercises();
}

function saveSession(name) {
  const sets = (cardSets[name] ?? [])
    .filter(s => s.weight !== '' || s.reps !== '')
    .map(s => ({ weight: Number(s.weight) || 0, reps: Number(s.reps) || 0 }));

  if (!sets.length) { showToast('Add at least one set first'); return; }

  if (!state.history[name]) state.history[name] = { sessions: [] };
  const today = todayStr();
  state.history[name].sessions = state.history[name].sessions.filter(s => s.date !== today);
  state.history[name].sessions.push({ date: today, day: activeDay, sets });
  if (state.history[name].sessions.length > 60) {
    state.history[name].sessions = state.history[name].sessions.slice(-60);
  }

  recordDayIfNeeded();
  persist();
  delete cardSets[name];
  activeCard = null;

  const def      = getDef(name);
  const justHit  = def?.repsMax && sets.every(s => s.reps >= def.repsMax);
  showToast(justHit ? '↑ Increase weight next time!' : 'Saved ✓');
  render();
}

// ─── Context Menu ─────────────────────────────────────────────────────────────

function openMenu(e, name) {
  e.stopPropagation();
  menuTarget = name;
  const menu = document.getElementById('context-menu');
  const rect = e.target.closest('.menu-btn').getBoundingClientRect();
  menu.style.display = 'block';
  menu.style.top   = (rect.bottom + window.scrollY + 6) + 'px';
  menu.style.right = Math.max(8, window.innerWidth - rect.right) + 'px';
}

function closeMenu() {
  document.getElementById('context-menu').style.display = 'none';
}

// ─── History Modal ────────────────────────────────────────────────────────────

function openHistory(name) {
  const def      = getDef(name);
  const sessions = state.history[name]?.sessions ?? [];
  const note     = state.notes?.[name];
  document.getElementById('history-title').textContent = name;

  const body = document.getElementById('history-body');

  const noteHtml = note
    ? `<div class="history-note" style="margin-bottom:18px">📝 ${escHtml(note)}</div>` : '';

  if (!sessions.length) {
    body.innerHTML = noteHtml + '<p class="no-history">No sessions recorded yet.</p>';
  } else {
    const sessionsHtml = sessions.slice().reverse().map(s => {
      const d = new Date(s.date + 'T12:00:00').toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric'
      });
      const allMax = def?.repsMax && s.sets.every(set => set.reps >= def.repsMax);
      const setsHtml = s.sets.map((set, i) =>
        `<div class="history-set">Set ${i + 1}: ${set.weight} lbs × ${set.reps} reps</div>`
      ).join('');
      const increaseHtml = allMax
        ? `<div class="history-increase">↑ All sets hit max — increase weight</div>` : '';
      return `
        <div class="history-session">
          <div class="history-date">Day ${s.day ?? '?'} · ${d}</div>
          ${setsHtml}
          ${increaseHtml}
        </div>`;
    }).join('');
    body.innerHTML = noteHtml + sessionsHtml;
  }

  document.getElementById('history-modal').classList.add('open');
  document.getElementById('overlay').classList.add('open');
}

function closeModal() {
  document.getElementById('history-modal').classList.remove('open');
  document.getElementById('overlay').classList.remove('open');
}

// ─── Toast ────────────────────────────────────────────────────────────────────

let toastTimer = null;

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// ─── Init ─────────────────────────────────────────────────────────────────────

document.getElementById('header-date').textContent = new Date().toLocaleDateString('en-US', {
  weekday: 'long', month: 'short', day: 'numeric'
});

(async () => {
  // 1. Render immediately from localStorage — instant, no flash
  state     = loadState();
  activeDay = computeActiveDay();
  render();

  // 2. Fetch authoritative state from Upstash in the background
  try {
    const res = await fetch('/api/data', { cache: 'no-store' });
    if (res.ok) {
      const { data } = await res.json();
      if (data && JSON.stringify(data) !== JSON.stringify(state)) {
        // Server has newer/different data — update and re-render silently
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        state     = data;
        activeDay = computeActiveDay();
        render();
      }
    }
  } catch (_) {
    // Offline or Vercel cold-start — localStorage state already rendered, nothing to do
  }
})();
