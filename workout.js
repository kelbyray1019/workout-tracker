'use strict';

// ─── Exercise Database ────────────────────────────────────────────────────────

const DB = {
  chest: {
    gym:  ['Machine Chest Press','Smith Machine Bench Press','Pec Fly Machine','Incline Chest Press Machine','Cable Chest Fly','Supine Press Machine'],
    home: ['Push-Ups','Dumbbell Chest Press','Dumbbell Chest Fly','Incline Push-Ups']
  },
  biceps: {
    gym:  ['Machine Biceps Curl','Dependent Curl Machine','Cable Biceps Curl','Dumbbell Hammer Curl','Chin-Up Assist Machine'],
    home: ['Dumbbell Biceps Curl','Dumbbell Hammer Curl','Concentration Curl']
  },
  triceps: {
    gym:  ['Triceps Press Machine','Cable Triceps Pressdown','Triceps Extension Machine','Overhead Cable Triceps Extension','Dip Assist Machine'],
    home: ['Diamond Push-Ups','Dumbbell Overhead Triceps Extension','Dumbbell Kickback']
  },
  lats: {
    gym:  ['Lat Pulldown Machine','Cable Lat Pulldown','Chin-Up Assist Machine','Cable Straight-Arm Pulldown'],
    home: ['Pull-Ups','Dumbbell Single-Arm Row','Dumbbell Pullover']
  },
  upperBack: {
    gym:  ['Seated Row Machine','Cable Low Row','Rear Delt Machine','Cable Face Pull'],
    home: ['Dumbbell Single-Arm Row','Dumbbell Bent-Over Row','Dumbbell Rear Delt Fly']
  },
  lowerBack: {
    gym:  ['Back Extension Machine','Romanian Deadlift Dumbbell','Cable Pull-Through'],
    home: ['Superman Hold','Romanian Deadlift Dumbbell','Good Morning Bodyweight']
  },
  quads: {
    gym:  ['Leg Press Machine','Leg Extension Machine','Hack Squat Machine','Smith Machine Squat'],
    home: ['Bodyweight Squat','Dumbbell Goblet Squat','Lunges','Bulgarian Split Squat']
  },
  hamstrings: {
    gym:  ['Seated Leg Curl Machine','Prone Leg Curl Machine','Romanian Deadlift Dumbbell'],
    home: ['Romanian Deadlift Dumbbell','Single-Leg Hip Hinge','Glute Bridge']
  },
  shoulders: {
    gym:  ['Machine Shoulder Press','Dumbbell Lateral Raise','Cable Lateral Raise','Dumbbell Front Raise'],
    home: ['Dumbbell Shoulder Press','Dumbbell Lateral Raise','Dumbbell Front Raise']
  },
  hips: {
    gym:  ['Hip Abductor Machine','Hip Adductor Machine','Cable Hip Abduction'],
    home: ['Side-Lying Hip Abduction','Clamshells','Lateral Band Walk Bodyweight']
  },
  abs: {
    gym:  ['Abdominal Machine','Abdominal Crunch Machine','Cable Crunch','Rotary Torso Machine','Plank'],
    home: ['Plank','Crunches','Leg Raises','Dead Bug']
  },
  calves: {
    gym:  ['Calf Extension Machine','Seated Calf Machine','Leg Press Calf Raise'],
    home: ['Standing Calf Raise','Single-Leg Calf Raise']
  }
};

const CARDIO = {
  gym:  ['Treadmill','Rowing Machine','Elliptical','Exercise Bike','Stair Stepper'],
  home: ['Jumping Jacks','High Knees','Bodyweight Squat Warm-Up','Marching in Place']
};

const ROUTINE_SHORT = ['quads','chest','upperBack','shoulders','biceps'];
const ROUTINE_LONG  = ['quads','hamstrings','chest','lats','upperBack','shoulders','biceps','triceps','hips','abs','lowerBack','calves'];

// Compound-first ordering applied after group selection
const COMPOUND_ORDER = ['quads','hamstrings','lats','upperBack','chest','shoulders','triceps','biceps','hips','abs','lowerBack','calves'];

// Rep ranges by muscle group — used as default when no history exists
const REP_RANGES = {
  quads:      { min: 12, max: 20 },
  hamstrings: { min: 12, max: 20 },
  chest:      { min: 8,  max: 12 },
  lats:       { min: 8,  max: 12 },
  upperBack:  { min: 8,  max: 12 },
  lowerBack:  { min: 8,  max: 12 },
  shoulders:  { min: 10, max: 15 },
  biceps:     { min: 12, max: 15 },
  triceps:    { min: 12, max: 15 },
  hips:       { min: 15, max: 20 },
  abs:        { min: 15, max: 20 },
  calves:     { min: 15, max: 20 },
};

const LABELS = {
  chest:'Chest', biceps:'Biceps', triceps:'Triceps', lats:'Lats',
  upperBack:'Upper Back', lowerBack:'Lower Back', quads:'Quads',
  hamstrings:'Hamstrings', shoulders:'Shoulders', hips:'Hips',
  abs:'Abs', calves:'Calves'
};

// ─── State ────────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'workoutTracker_v3';
const API_DELAY   = 1200;

let state = {
  history: {},       // { [exerciseName]: { sessions: [{date, sets, rating, note}] } }
  workoutLog: [],    // [{date, loc, dur, cardio, exercises, rating, note}]
  cardioIndex: { gym: 0, home: 0 },
  exerciseIndex: {}, // { [group_loc]: nextIndex }
  groupOffset: 0     // rotates by 7 each long workout so all 12 groups cycle over time
};

let screen   = 'home';
let session  = null;   // active workout being built
let hTab     = 'workouts';
let hMuscle  = null;
let syncTimer = null;

// ─── Persistence ─────────────────────────────────────────────────────────────

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      state = Object.assign(state, saved);
      // Ensure sub-objects exist
      if (!state.cardioIndex) state.cardioIndex = { gym: 0, home: 0 };
      if (!state.exerciseIndex) state.exerciseIndex = {};
      if (!state.history) state.history = {};
      if (!state.workoutLog) state.workoutLog = [];
    }
  } catch (_) {}
}

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  clearTimeout(syncTimer);
  syncTimer = setTimeout(pushAPI, API_DELAY);
}

async function pushAPI() {
  try {
    await fetch('/api/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
      keepalive: true
    });
  } catch (_) {}
}

async function pullAPI() {
  try {
    const res = await fetch('/api/data', { cache: 'no-store' });
    if (!res.ok) return;
    const remote = await res.json();
    if (!remote || typeof remote !== 'object') return;
    const merged = mergeState(state, remote);
    if (JSON.stringify(merged) !== JSON.stringify(state)) {
      state = merged;
      persist();
      if (screen === 'home' || screen === 'history') render();
    }
  } catch (_) {}
}

function mergeState(a, b) {
  const out = {
    history: Object.assign({}, a.history),
    workoutLog: [...(a.workoutLog || [])],
    cardioIndex: Object.assign({}, a.cardioIndex, b.cardioIndex || {}),
    exerciseIndex: Object.assign({}, a.exerciseIndex, b.exerciseIndex || {})
  };
  // Merge exercise history by date dedup
  for (const [name, d] of Object.entries(b.history || {})) {
    if (!out.history[name]) out.history[name] = { sessions: [] };
    const seen = new Set((out.history[name].sessions || []).map(s => s.date));
    for (const s of (d.sessions || [])) {
      if (!seen.has(s.date)) out.history[name].sessions.push(s);
    }
  }
  // Merge workout log by date dedup
  const seenLog = new Set(out.workoutLog.map(w => w.date));
  for (const e of (b.workoutLog || [])) {
    if (!seenLog.has(e.date)) out.workoutLog.push(e);
  }
  return out;
}

// ─── Routine Generation ───────────────────────────────────────────────────────

function lastSess(name) {
  const h = state.history[name];
  return (h && h.sessions && h.sessions.length) ? h.sessions[h.sessions.length - 1] : null;
}

function defaultSets(name, group) {
  const prev  = lastSess(name);
  const range = REP_RANGES[group] || { min: 10, max: 12 };
  if (!prev || !prev.sets || !prev.sets.length) return [{ weight: '', reps: String(range.min) }];
  const bump = prev.rating === 3 ? 5 : 0;
  return prev.sets.map(s => ({
    weight: (s.weight !== '' && s.weight != null) ? String(+s.weight + bump) : '',
    reps:   String(s.reps || range.min)
  }));
}

function nextExercise(group, loc) {
  const pool = DB[group][loc];
  const key  = `${group}_${loc}`;
  const idx  = (state.exerciseIndex[key] || 0) % pool.length;
  state.exerciseIndex[key] = (idx + 1) % pool.length;
  return { name: pool[idx], poolIdx: idx };
}

function buildRoutine(loc, dur) {
  let groups;
  if (dur === '20-30') {
    groups = ROUTINE_SHORT;
  } else {
    // Pick 7 of the 12 groups starting from the stored offset, wrapping around.
    // This ensures full coverage: every ~2 sessions all 12 groups appear.
    const offset = (state.groupOffset || 0) % ROUTINE_LONG.length;
    groups = Array.from({ length: 7 }, (_, i) => ROUTINE_LONG[(offset + i) % ROUTINE_LONG.length]);
  }

  const cp  = CARDIO[loc];
  const ci  = (state.cardioIndex[loc] || 0) % cp.length;
  state.cardioIndex[loc] = (ci + 1) % cp.length;

  const exercises = groups.map(g => {
    const { name, poolIdx } = nextExercise(g, loc);
    return { group: g, name, poolIdx, sets: defaultSets(name, g), rating: 0, note: '' };
  });

  // Sort: compounds first, isolations last, per COMPOUND_ORDER
  exercises.sort((a, b) => {
    const ai = COMPOUND_ORDER.indexOf(a.group);
    const bi = COMPOUND_ORDER.indexOf(b.group);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  return { loc, dur, cardio: cp[ci], exercises };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isoNow() { return new Date().toISOString(); }

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
  });
}

function todayLong() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric'
  });
}

function starStr(n) {
  n = n || 0;
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}

// Read current input values from workout DOM back into session
function readDOM() {
  if (!session) return;
  session.exercises.forEach((ex, ei) => {
    const rows = document.querySelectorAll(`.set-row[data-ei="${ei}"]`);
    if (!rows.length) return;
    ex.sets = Array.from(rows).map(r => ({
      weight: r.querySelector('.inp-w').value,
      reps:   r.querySelector('.inp-r').value || '10'
    }));
    const notesEl = document.querySelector(`.card-notes-ta[data-ei="${ei}"]`);
    if (notesEl) ex.note = notesEl.value;
  });
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2800);
}

// ─── Rendering ────────────────────────────────────────────────────────────────

function render() {
  const app = document.getElementById('app');
  const prevScroll = app.scrollTop;
  const keepScroll = screen === 'workout' || screen === 'history';

  const map = {
    home:     homeHTML,
    duration: durationHTML,
    workout:  workoutHTML,
    review:   reviewHTML,
    history:  historyHTML
  };
  app.innerHTML = (map[screen] || (() => ''))();

  if (keepScroll) app.scrollTop = prevScroll;
  else app.scrollTop = 0;
}

// ── Home ──────────────────────────────────────────────────────────────────────
function homeHTML() {
  const n = state.workoutLog.length;
  return `
<div class="screen home">
  <div class="home-hd">
    <div class="home-date">${todayLong()}</div>
    <div class="home-ttl">WORKOUT<br>TRACKER</div>
  </div>
  <div class="home-btns">
    <button class="loc-btn" data-a="location" data-v="home">
      <span class="loc-ico">🏠</span>Home
    </button>
    <button class="loc-btn" data-a="location" data-v="gym">
      <span class="loc-ico">🏋</span>Gym
    </button>
  </div>
  <div class="home-ft">
    <button class="link-btn" data-a="history">
      View History${n ? ` (${n})` : ''}
    </button>
  </div>
</div>`;
}

// ── Duration ──────────────────────────────────────────────────────────────────
function durationHTML() {
  const icon = session.loc === 'gym' ? '🏋 Gym' : '🏠 Home';
  return `
<div class="screen dur">
  <div class="scr-hd">
    <button class="back-btn" data-a="back">←</button>
    <div class="scr-ttl">${icon}</div>
  </div>
  <div class="dur-body">
    <div class="dur-label">How long do you have?</div>
    <div class="dur-opts">
      <button class="dur-btn" data-a="duration" data-v="20-30">
        <div class="dur-time">20–30</div>
        <div class="dur-unit">minutes</div>
      </button>
      <button class="dur-btn" data-a="duration" data-v="45-60">
        <div class="dur-time">45–60</div>
        <div class="dur-unit">minutes</div>
      </button>
    </div>
  </div>
</div>`;
}

// ── Workout ───────────────────────────────────────────────────────────────────
function workoutHTML() {
  const locLabel  = session.loc === 'gym' ? '🏋 Gym' : '🏠 Home';
  const allGroups = Object.keys(DB);
  const active    = new Set(session.exercises.map(e => e.group));
  const avail     = allGroups.filter(g => !active.has(g));

  const cardioCard = `
<div class="card cardio-card">
  <div class="card-hd">
    <div class="card-lft">
      <span class="gpill cardio-pill">Cardio Warmup</span>
      <div class="ex-name">${session.cardio}</div>
    </div>
  </div>
  <div class="cardio-note">5–10 min to warm up</div>
</div>`;

  const rHints = ['', 'Light / easy', 'Good session', 'Hard / maxed out'];
  const exCards = session.exercises.map((ex, ei) => {
    const r = ex.rating || 0;
    const setsHTML = ex.sets.map((s, si) => `
<div class="set-row" data-ei="${ei}" data-si="${si}">
  <span class="set-n">${si + 1}</span>
  <input class="inp inp-w" type="number" inputmode="decimal"
         placeholder="lbs" value="${esc(s.weight)}">
  <span class="set-x">×</span>
  <input class="inp inp-r" type="number" inputmode="numeric"
         placeholder="reps" value="${esc(s.reps)}">
  <button class="rm-set-btn" data-a="rm-set" data-ei="${ei}" data-si="${si}">×</button>
</div>`).join('');

    const warmup = ei === 0
      ? `<div class="warmup-reminder">Start with 1 warm-up set at ~50% weight before your working sets.</div>`
      : '';

    return `
<div class="card" data-ei="${ei}">
  <div class="card-hd">
    <div class="card-lft">
      <span class="gpill">${LABELS[ex.group]}</span>
      <div class="ex-name">${esc(ex.name)}</div>
    </div>
    <div class="card-acts">
      <button class="swap-btn" data-a="swap" data-ei="${ei}" title="Swap exercise">↻</button>
      <button class="rm-btn"   data-a="remove" data-ei="${ei}" title="Remove">✕</button>
    </div>
  </div>
  ${warmup}
  <div class="sets-wrap">${setsHTML}</div>
  <button class="add-set-btn" data-a="add-set" data-ei="${ei}">+ set</button>
  <div class="card-rating">
    <div class="card-rating-row">
      <button class="card-star${r >= 1 ? ' on' : ''}" data-a="ex-rate" data-ei="${ei}" data-v="1">★</button>
      <button class="card-star${r >= 2 ? ' on' : ''}" data-a="ex-rate" data-ei="${ei}" data-v="2">★</button>
      <button class="card-star${r >= 3 ? ' on' : ''}" data-a="ex-rate" data-ei="${ei}" data-v="3">★</button>
      ${r ? `<span class="card-rating-hint">${rHints[r]}</span>` : '<span class="card-rating-hint">Rate this exercise</span>'}
    </div>
    <textarea class="card-notes-ta" data-ei="${ei}" placeholder="Notes (optional)…">${esc(ex.note || '')}</textarea>
  </div>
</div>`;
  }).join('');

  const addSec = avail.length ? `
<div class="add-grp-sec">
  <div class="add-grp-lbl">Add muscle group</div>
  <div class="add-grp-pills">
    ${avail.map(g => `<button class="add-pill" data-a="add-group" data-g="${g}">${LABELS[g]}</button>`).join('')}
  </div>
</div>` : '';

  return `
<div class="screen wkt">
  <div class="scr-hd">
    <button class="back-btn" data-a="back">←</button>
    <div class="scr-ttl">${locLabel} · ${session.dur} min</div>
  </div>
  <div class="wkt-list">
    ${cardioCard}
    ${exCards}
    ${addSec}
    <div class="finish-wrap">
      <button class="finish-btn" data-a="finish">Finish Workout →</button>
    </div>
  </div>
</div>`;
}

// ── Review ────────────────────────────────────────────────────────────────────
function reviewHTML() {
  const locLabel = session.loc === 'gym' ? 'Gym' : 'Home';
  const n = session.exercises.length;
  return `
<div class="screen review">
  <div class="scr-hd">
    <button class="back-btn" data-a="back">←</button>
    <div class="scr-ttl">Finish Up</div>
  </div>
  <div class="review-body">
    <div class="review-sum">
      <div class="review-loc">${locLabel} · ${session.dur} min</div>
      <div class="review-ct">${n} exercise${n !== 1 ? 's' : ''} logged</div>
    </div>
    <button class="save-btn" data-a="save">Save Workout</button>
  </div>
</div>`;
}

// ── History ───────────────────────────────────────────────────────────────────
function historyHTML() {
  const tabs = `
<div class="hist-tabs">
  <button class="tab-btn${hTab === 'workouts' ? ' on' : ''}" data-a="tab" data-v="workouts">Workouts</button>
  <button class="tab-btn${hTab === 'muscle'   ? ' on' : ''}" data-a="tab" data-v="muscle">By Muscle</button>
</div>`;

  let body = '';

  if (hTab === 'workouts') {
    const logs = [...state.workoutLog].reverse();
    body = logs.length ? logs.map(w => {
      const locLabel = w.loc === 'gym' ? 'Gym' : 'Home';
      return `
<div class="log-card">
  <div class="log-hd">
    <div class="log-date">${fmtDate(w.date)}</div>
    <div class="log-meta">
      <span class="log-tag">${locLabel}</span>
      <span class="log-tag">${w.dur} min</span>
      <span class="log-stars">${starStr(w.rating)}</span>
    </div>
  </div>
  ${w.cardio ? `<div class="log-cardio">⚡ ${esc(w.cardio)}</div>` : ''}
  <div class="log-exs">
    ${(w.exercises || []).map(ex => `
<div class="log-ex">
  <span class="log-grp">${LABELS[ex.group] || ex.group}</span>
  <span class="log-exn">${esc(ex.name)}</span>
  ${ex.rating ? `<span class="log-stars">${starStr(ex.rating)}</span>` : ''}
  <span class="log-sets-txt">${(ex.sets || []).map(s =>
    `${s.weight ? s.weight + 'lb' : '—'} × ${s.reps}`).join(', ')}</span>
  ${ex.note ? `<div class="log-note">"${esc(ex.note)}"</div>` : ''}
</div>`).join('')}
  </div>
</div>`;
    }).join('') : '<div class="empty">No workouts logged yet.</div>';

  } else {
    // By Muscle
    const pills = Object.keys(DB).map(g =>
      `<button class="mpill${hMuscle === g ? ' on' : ''}" data-a="sel-muscle" data-g="${g}">${LABELS[g]}</button>`
    ).join('');

    let mContent = '<div class="empty">Select a muscle group above.</div>';
    if (hMuscle) {
      const allEx = [...new Set([...DB[hMuscle].gym, ...DB[hMuscle].home])];
      const items = allEx.map(name => {
        const h = state.history[name];
        if (!h || !h.sessions || !h.sessions.length) return null;
        const sessions = [...h.sessions].reverse();
        return `
<div class="mex-card">
  <div class="mex-name">${esc(name)}</div>
  <div class="mex-sessions">
    ${sessions.map(s => `
<div class="mex-sess">
  <span class="mex-date">${fmtDate(s.date)}</span>
  <span class="mex-stars">${starStr(s.rating)}</span>
  <span class="mex-sets">${(s.sets || []).map(st =>
    `${st.weight ? st.weight + 'lb' : '—'} × ${st.reps}`).join(', ')}</span>
</div>`).join('')}
  </div>
</div>`;
      }).filter(Boolean).join('');
      mContent = items || '<div class="empty">No history for this group yet.</div>';
    }

    body = `<div class="mpills">${pills}</div><div class="mhist">${mContent}</div>`;
  }

  return `
<div class="screen hist">
  <div class="scr-hd">
    <button class="back-btn" data-a="back">←</button>
    <div class="scr-ttl">History</div>
  </div>
  ${tabs}
  <div class="hist-body">${body}</div>
</div>`;
}

// ─── HTML Escape ──────────────────────────────────────────────────────────────

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ─── Event Handling ───────────────────────────────────────────────────────────

function handleClick(e) {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const a = el.dataset.a;
  const v = el.dataset.v;

  switch (a) {

    case 'location':
      session = { loc: v, dur: null, cardio: null, exercises: [], rating: 0, note: '' };
      screen = 'duration';
      render();
      break;

    case 'duration': {
      const built = buildRoutine(session.loc, v);
      session = built;
      persist(); // save rotation state
      screen = 'workout';
      render();
      break;
    }

    case 'back':
      handleBack();
      break;

    case 'swap': {
      readDOM();
      const ei   = +el.dataset.ei;
      const ex   = session.exercises[ei];
      const pool = DB[ex.group][session.loc];
      const key  = `${ex.group}_${session.loc}`;

      // Pick least-recently-used exercise (oldest last-session date; never done = oldest)
      let bestName = null, bestIdx = 0, bestDate = Infinity;
      pool.forEach((candidate, idx) => {
        if (candidate === ex.name) return; // skip current
        const h = state.history[candidate];
        const lastDate = (h && h.sessions && h.sessions.length)
          ? new Date(h.sessions[h.sessions.length - 1].date).getTime()
          : 0; // never done → treat as epoch (oldest)
        if (lastDate < bestDate) { bestDate = lastDate; bestName = candidate; bestIdx = idx; }
      });
      if (!bestName) { bestName = pool[0]; bestIdx = 0; } // fallback: single-item pool

      state.exerciseIndex[key] = (bestIdx + 1) % pool.length;
      session.exercises[ei] = { group: ex.group, name: bestName, poolIdx: bestIdx, sets: defaultSets(bestName, ex.group), rating: 0, note: '' };
      render();
      break;
    }

    case 'remove':
      readDOM();
      session.exercises.splice(+el.dataset.ei, 1);
      render();
      break;

    case 'add-set': {
      readDOM();
      const ei  = +el.dataset.ei;
      const ex  = session.exercises[ei];
      const last = ex.sets[ex.sets.length - 1] || { weight: '', reps: '10' };
      ex.sets.push({ weight: last.weight, reps: last.reps });
      render();
      break;
    }

    case 'rm-set': {
      readDOM();
      const ei = +el.dataset.ei, si = +el.dataset.si;
      if (session.exercises[ei].sets.length <= 1) { toast('At least one set required'); return; }
      session.exercises[ei].sets.splice(si, 1);
      render();
      break;
    }

    case 'add-group': {
      readDOM();
      const g = el.dataset.g;
      const { name, poolIdx } = nextExercise(g, session.loc);
      persist();
      session.exercises.push({ group: g, name, poolIdx, sets: defaultSets(name, g), rating: 0, note: '' });
      render();
      // Scroll new card into view
      setTimeout(() => {
        const cards = document.querySelectorAll('.card:not(.cardio-card)');
        if (cards.length) cards[cards.length - 1].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
      break;
    }

    case 'finish':
      readDOM();
      screen = 'review';
      render();
      break;

    case 'ex-rate': {
      readDOM();
      session.exercises[+el.dataset.ei].rating = +v;
      render();
      break;
    }

    case 'save': {
      if (!session) return;
      saveWorkout();
      break;
    }

    case 'history':
      hTab = 'workouts';
      hMuscle = null;
      screen = 'history';
      render();
      break;

    case 'tab':
      hTab = v;
      render();
      break;

    case 'sel-muscle':
      hMuscle = el.dataset.g;
      render();
      break;
  }
}

function handleBack() {
  switch (screen) {
    case 'duration':
      screen = 'home';
      session = null;
      render();
      break;
    case 'workout':
      if (!confirm('Go back? Your current workout will be lost.')) return;
      screen = 'home';
      session = null;
      render();
      break;
    case 'review':
      screen = 'workout';
      render();
      break;
    case 'history':
      screen = 'home';
      render();
      break;
  }
}

// ─── Save Workout ─────────────────────────────────────────────────────────────

function saveWorkout() {
  const ts = isoNow();

  // Update per-exercise history (rating and note stored per exercise)
  session.exercises.forEach(ex => {
    if (!state.history[ex.name]) state.history[ex.name] = { sessions: [] };
    state.history[ex.name].sessions.push({
      date:   ts,
      sets:   ex.sets,
      rating: ex.rating || 0,
      note:   ex.note || ''
    });
  });

  // Append workout log entry
  state.workoutLog.push({
    date:      ts,
    loc:       session.loc,
    dur:       session.dur,
    cardio:    session.cardio,
    exercises: session.exercises.map(ex => ({
      group:  ex.group,
      name:   ex.name,
      sets:   ex.sets,
      rating: ex.rating || 0,
      note:   ex.note || ''
    }))
  });

  // Advance group offset by 7 so next long routine starts on a fresh slice
  if (session.dur !== '20-30') {
    state.groupOffset = ((state.groupOffset || 0) + 7) % ROUTINE_LONG.length;
  }

  persist();
  toast('Workout saved!');
  session = null;
  screen  = 'home';
  render();
}

// ─── Init ─────────────────────────────────────────────────────────────────────

function init() {
  loadLocal();
  document.getElementById('app').addEventListener('click', handleClick);
  render();
  pullAPI();
}

init();
