// AIN Week 시작 v1: 화면 고르기·그리기, 누르기 처리, 할 일 창, 날짜 바뀜, 시작 화면, 클라우드 시작

function render() {
  // 로그아웃·다른 기기에서 바뀐 뒤 볼 주가 없어졌으면 처음 화면으로
  if (ui.view === 'look' && !weekOf(ui.w)) ui.view = 'home';
  appEl.innerHTML = { home: homeHtml, plan: planHtml, look: lookHtml, week: weekHtml }[ui.view]();
  appEl.className = 'app' + (ui.anim ? ' ' + ui.anim : '');
  ui.anim = '';
}
function go(view, w) {
  flushSave();
  ui.view = view;
  if (w) ui.w = w;
  ui.anim = 'enter';
  render();
  window.scrollTo(0, 0);
}
function goHome() {
  ui.view = 'home';
  ui.day = Math.min(6, Math.max(0, ((dayNo(ui.today) % 7) + 7) % 7));
}
function openPlan(w) {
  ensureWeek(w);
  cleanGoals(w);
  // 종류마다 적을 칸 하나씩은 보이게
  KINDS.forEach(k => { if (!weekOf(w).goals.some(g => g.k === k)) weekOf(w).goals.push({ id: newId(), k, t: '', d: false }); });
  ui.step = 1;
  ui.pick = (state.acts[0] || {}).id || '';
  go('plan', w);
}
function cleanGoals(w) {
  weekOf(w).goals = weekOf(w).goals.filter(g => g.t.trim());
}
// 앞 주를 아직 돌아보지 않았으면 돌아보기 먼저
function openNext(w) {
  const p = prevWeek(w);
  if (p && !weekOf(p).fit) { ui.next = w; return go('look', p); }
  openPlan(w);
}
const findGoal = id => weekOf(ui.w).goals.find(g => g.id === id);
const pickedAct = () => actsAll().find(a => a.id === ui.pick);
function putCell(W, key, a) {
  W.grid[key] = { n: a.n, k: a.k };
  delete W.done[key];
}
// 같은 화면을 다시 그릴 때 보던 자리를 그대로
function redraw() {
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}
function popCheck(sel) {
  const el = appEl.querySelector(sel);
  if (el && el.getAttribute('aria-pressed') === 'true') el.querySelector('.check').classList.add('pop');
}

appEl.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || t.disabled) return;
  const d = t.dataset;
  if (d.settings !== undefined) return openSettings();
  if (d.home !== undefined) { goHome(); return go('home'); }
  if (d.week) return go('week', Number(d.week));
  if (d.next) return openNext(Number(d.next));
  if (d.plan) return openPlan(Number(d.plan));
  if (d.day) { ui.day = Math.min(6, Math.max(0, ui.day + Number(d.day))); return redraw(); }

  // 오늘
  if (d.check) {
    const W = weekOf(currentWeek());
    if (W.done[d.check]) delete W.done[d.check];
    else W.done[d.check] = true;
    saveState();
    redraw();
    return popCheck(`[data-check="${d.check}"]`);
  }
  if (d.change) return openTask('cell', d.change);

  // 해내고 싶은 것
  if (d.goal) {
    const g = findGoal(d.goal);
    if (!g) return;
    g.d = !g.d;
    saveState();
    redraw();
    return popCheck(`[data-goal="${d.goal}"]`);
  }
  if (d.add) {
    // 빈 줄이 이미 있으면 그 줄로, 없으면 새 줄
    let g = weekOf(ui.w).goals.find(x => x.k === d.add && !x.t.trim());
    if (!g) { g = { id: newId(), k: d.add, t: '', d: false }; weekOf(ui.w).goals.push(g); redraw(); }
    return appEl.querySelector(`[data-text="${g.id}"]`).focus();
  }
  if (d.del) {
    weekOf(ui.w).goals = weekOf(ui.w).goals.filter(g => g.id !== d.del);
    saveState();
    return redraw();
  }
  if (d.carry) {
    const g = weekOf(prevWeek(ui.w)).goals.find(x => x.id === d.carry), W = weekOf(ui.w);
    const empty = W.goals.find(x => x.k === g.k && !x.t.trim());
    if (empty) empty.t = g.t;
    else W.goals.push({ id: newId(), k: g.k, t: g.t, d: false });
    saveState();
    return redraw();
  }

  // 계획 짜기
  if (d.step) {
    ui.step = Number(d.step);
    if (ui.step === 1) return openPlan(ui.w);
    cleanGoals(ui.w);
    saveState();
    return go('plan');
  }
  if (d.act) {
    if (d.act === ui.pick && d.act !== REST.id) return openTask('edit', d.act);
    ui.pick = d.act;
    return redraw();
  }
  if (d.newact !== undefined) return openTask('new');
  if (d.cell) {
    const W = weekOf(ui.w), a = pickedAct(), x = W.grid[d.cell];
    if (!a) return openTask('new');
    if (x && x.n === a.n && x.k === a.k) { delete W.grid[d.cell]; delete W.done[d.cell]; } else putCell(W, d.cell, a);
    saveState();
    return redraw();
  }
  if (d.row) {
    // 빈 칸만 채움. 빈 칸이 없으면 고른 할 일만 뺌
    const W = weekOf(ui.w), a = pickedAct();
    if (!a) return openTask('new');
    const keys = DAYS.map((_, i) => `${i}-${d.row}`), empty = keys.filter(k => !W.grid[k]);
    if (empty.length) empty.forEach(k => putCell(W, k, a));
    else keys.forEach(k => { if (W.grid[k].n === a.n && W.grid[k].k === a.k) { delete W.grid[k]; delete W.done[k]; } });
    saveState();
    return redraw();
  }
  if (d.start !== undefined) {
    cleanGoals(ui.w);
    weekOf(ui.w).started = true;
    saveState();
    goHome();
    return go('home');
  }
  if (d.fit) {
    weekOf(ui.w).fit = d.fit;
    saveState();
    return redraw();
  }
});

appEl.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.text) { const g = findGoal(el.dataset.text); if (g) g.t = el.value; }
  else if (el.id === 'nextText') weekOf(ui.w).next = el.value;
  else return;
  saveSoon();
});
appEl.addEventListener('change', flushSave);
// 완료(엔터): 해내고 싶은 것은 다음 줄 만들기 (한글을 쓰는 중이면 기다림)
appEl.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
  if (e.target.id === 'nextText') return e.target.blur();
  const g = e.target.dataset.text && findGoal(e.target.dataset.text);
  if (!g) return;
  e.preventDefault();
  if (g.t.trim()) appEl.querySelector(`[data-add="${g.k}"]`).click();
  else e.target.blur();
});

// ---------- 할 일 창 ----------
// new: 할 일 더하기, edit: 할 일 고치기, cell: 오늘 한 칸만 바꾸기
const taskOverlay = document.getElementById('taskOverlay');
const taskName = document.getElementById('taskName');
const taskKind = document.getElementById('taskKind');
const task = { mode: '', key: '', kind: '공부', week: 0 };

function openTask(mode, key) {
  flushSave();
  Object.assign(task, { mode, key, week: mode === 'cell' ? currentWeek() : ui.w });
  const x = mode === 'edit' ? state.acts.find(a => a.id === key) : mode === 'cell' ? weekOf(task.week).grid[key] : null;
  const [d, s] = (key || '').split('-');
  document.getElementById('taskTitle').textContent = mode === 'new' ? '할 일 더하기' : mode === 'edit' ? '할 일 고치기' : `${DAYS[d]}요일 ${SLOTS[s]}`;
  taskName.value = x ? x.n : '';
  task.kind = x && KIND_COLOR[x.k] ? x.k : '공부';
  markSeg(taskKind, task.kind);
  document.getElementById('taskPick').hidden = mode !== 'cell';
  document.getElementById('taskChips').innerHTML = mode === 'cell' ? actsAll().map(a => `<button type="button" class="chip" data-id="${a.id}" style="--c:${colorOf(a.k)};background:var(--card)">${dotHtml(a.k)}${escapeHtml(a.n)}</button>`).join('') : '';
  const hint = document.getElementById('taskHint');
  hint.textContent = mode === 'cell' ? '이 칸만 바뀌고 다른 날은 그대로예요.' : mode === 'edit' ? '이번에 짜는 계획에 담은 칸도 같이 바뀌어요. 지우면 목록에서만 없어져요.' : '';
  hint.hidden = !hint.textContent;
  document.getElementById('taskDelBox').hidden = mode !== 'edit';
  showOverlay(taskOverlay);
  if (mode === 'new') taskName.focus();
}
// 한 칸 바꾸기. 해 둔 체크는 남기고, 쉬기로 바꾸면 없앰
function changeCell(a) {
  const W = weekOf(task.week);
  W.grid[task.key] = { n: a.n, k: a.k };
  if (isRest(a)) delete W.done[task.key];
}
function closeTask() {
  taskName.blur();
  saveState();
  hideOverlay(taskOverlay);
  redraw();
}
function saveTask() {
  const n = taskName.value.trim(), k = task.kind;
  if (!n) return taskName.focus();
  if (task.mode === 'cell') changeCell(n === REST.n ? REST : { n, k });
  else {
    const same = actsAll().find(a => a.n === n && a.id !== task.key);
    if (same) ui.pick = same.id; // 이미 있는 이름이면 그것을 고름
    else if (task.mode === 'new') {
      const a = { id: newId(), n, k };
      state.acts.push(a);
      ui.pick = a.id;
    } else {
      const a = state.acts.find(x => x.id === task.key);
      if (a) {
        Object.values(weekOf(task.week).grid).forEach(x => { if (x.n === a.n && x.k === a.k) { x.n = n; x.k = k; } });
        a.n = n;
        a.k = k;
      }
    }
  }
  closeTask();
}
taskKind.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) { task.kind = b.dataset.v; markSeg(taskKind, task.kind); }
});
document.getElementById('taskChips').addEventListener('click', e => {
  const b = e.target.closest('button');
  const a = b && actsAll().find(x => x.id === b.dataset.id);
  if (a) { changeCell(a); closeTask(); }
});
document.getElementById('taskSave').addEventListener('click', saveTask);
taskName.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) saveTask(); });
document.getElementById('taskCancel').addEventListener('click', () => hideOverlay(taskOverlay));
taskOverlay.addEventListener('click', e => { if (e.target === taskOverlay) hideOverlay(taskOverlay); });
document.getElementById('taskDelete').addEventListener('click', () => {
  state.acts = state.acts.filter(a => a.id !== task.key);
  ui.pick = (state.acts[0] || {}).id || '';
  closeTask();
});

// ---------- 시작 ----------
// 앱을 켜 둔 채 날짜가 바뀌면 '오늘'을 새로 계산. 내려 둘 때는 쓰던 글자를 저장
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return flushSave();
  if (todayStr() === ui.today) return;
  ui.today = todayStr();
  if (ui.view === 'home') { goHome(); render(); }
});

// 시작 화면: 첫 화면을 다 그린 뒤에 움직이기 시작. 클라우드 연결은 움직임이 거의 끝난 뒤에 (AIN 앱 공통)
let splashStarted = false;
function startSplash() {
  if (splashStarted) return;
  splashStarted = true;
  const splash = document.getElementById('splash');
  splash.classList.add('go');
  setTimeout(initCloud, 1700);
  setTimeout(() => {
    splash.classList.add('hide');
    setTimeout(() => splash.remove(), 400);
  }, 1600);
}

loadState(); // 기기에 저장된 내용으로 먼저 보여 주고, 클라우드에서 최신 내용을 받으면 다시 그림
rememberBase();
applyTheme();
goHome();
render();
requestAnimationFrame(() => requestAnimationFrame(startSplash));
setTimeout(startSplash, 1000); // 화면 그리기 신호가 오지 않는 경우 대비
