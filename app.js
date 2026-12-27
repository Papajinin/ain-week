// AIN Week 공통 v1: 날짜·주 계산, 하루 칸, 저장소, 상태, 테마 색, 아래에서 올라오는 창
// 기본 틀은 AIN Done과 같음

const STORE_KEY = 'ainWeek';
const START = '2026-12-28'; // 첫 주 월요일
const COUNT = 8;            // 방학 8주
const appEl = document.getElementById('app');
const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
const NTH = ['', '첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟'];

// 하루의 순서(보이는 차례): 시간이 아니라 칸. *는 칸 사이의 구분선
const FLOW = ['아침 1', '*아침 식사', '오전 1', '오전 2', '오전 3', '*점심 식사', '오후 1', '오후 2', '오후 3', '오후 4', '오후 5', '오후 6', '*저녁 식사', '저녁 1'];
// 저장할 때 쓰는 칸 번호. 칸을 더할 때는 이미 짠 계획이 밀리지 않게 반드시 맨 뒤에 더하고, 차례는 FLOW에서 정함
const SLOTS = ['오전 1', '오전 2', '오전 3', '오후 1', '오후 2', '오후 3', '오후 4', '오후 5', '오후 6', '저녁 1', '아침 1'];
const CELLS = DAYS.length * SLOTS.length;
const KIND_COLOR = { 공부: 'var(--c-blue)', 운동: 'var(--c-green)', 취미: 'var(--c-orange)' };
const KINDS = Object.keys(KIND_COLOR);
const REST = { id: 'rest', n: '쉬기', k: '쉬기' }; // 늘 목록 끝에 있는 할 일. 체크하지 않고 개수에서도 빠짐
const colorOf = k => KIND_COLOR[k] || 'var(--sub)';
const isRest = x => !!x && x.k === '쉬기';

// ---------- 날짜 ('YYYY-MM-DD' 문자열) ----------
function ymd(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function todayStr() {
  return ymd(new Date());
}
function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
// 지금 몇 번째 주인지: 시작 전이면 0 이하, 끝났으면 COUNT보다 큼
function dayNo(s) {
  return Math.round((parseYmd(s) - parseYmd(START)) / 86400000);
}
function currentWeek() {
  return Math.floor(dayNo(ui.today) / 7) + 1;
}
function dateOf(w, d) {
  return ymd(addDays(parseYmd(START), (w - 1) * 7 + d));
}
function mdLabel(s) {
  const d = parseYmd(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// ---------- 저장소 ----------
// weeks['1'] = { goals: [{ id, k, t, d }], grid: { '요일-칸': { n, k } }, done: { '요일-칸': true }, fit, next, started }
//  - 칸에는 이름을 그대로 넣음: 할 일 목록에서 이름을 고치거나 지워도 지난 기록은 그대로
// acts = [{ id, n, k }] 할 일 목록 (다음 주에도 남음)
let state = {
  weeks: {},
  acts: [],
  // theme: light | dark | auto (기기마다), accent: blue | green | red | yellow (계정마다)
  settings: { theme: 'auto', accent: 'red' }
};

// 저장하지 않는 화면 상태
const ui = {
  today: todayStr(),
  view: 'home',   // home | plan | look | week
  w: 1,           // 보고 있는 주
  day: 0,         // 오늘 화면에서 보는 요일 (0 = 월)
  step: 1,        // 계획 짜기 단계
  pick: '',       // 칸에 담을 할 일
  anim: ''        // 다음 그리기 한 번만 쓰는 움직임
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (!saved) return;
    state = { weeks: saved.weeks || {}, acts: saved.acts || [], settings: { ...state.settings, ...(saved.settings || {}) } };
  } catch (e) {}
}
// 이 기기에만 저장 (클라우드에서 받은 내용을 저장할 때)
function saveLocal() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
}
// 내가 바꾼 내용 저장: 기기 + 클라우드 (sync.js)
function saveState() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  saveLocal();
  cloudSave();
}
// 글자를 치는 동안에는 잠깐 쉴 때 한 번만 저장
let saveTimer = 0;
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveState, 600);
}
function flushSave() {
  if (saveTimer) saveState();
}

// ---------- 주 ----------
const weekOf = w => state.weeks[w];
const started = w => !!(weekOf(w) && weekOf(w).started);
function ensureWeek(w) {
  return state.weeks[w] || (state.weeks[w] = { goals: [], grid: {}, done: {}, fit: '', next: '', started: false });
}
// 계획을 짠 적이 있는 바로 앞 주 (한 주를 건너뛰었으면 그 앞)
function prevWeek(w) {
  for (let i = w - 1; i >= 1; i--) if (started(i)) return i;
  return 0;
}
const goalsOf = w => ((weekOf(w) || {}).goals || []).filter(g => g.t.trim());
const actsAll = () => [...state.acts, REST];

// 화면 모드('자동'이면 아이폰 설정을 따름)와 테마 색
function applyTheme() {
  const { theme: mode, accent } = state.settings;
  const root = document.documentElement;
  if (mode === 'light' || mode === 'dark') root.setAttribute('data-theme', mode);
  else root.removeAttribute('data-theme');
  root.setAttribute('data-accent', accent);
}

// 아래에서 올라오는 창 열기·닫기
function showOverlay(el) {
  el.hidden = false;
  document.body.classList.add('locked');
  el.showFrame = requestAnimationFrame(() => el.classList.add('show'));
}
function hideOverlay(el) {
  cancelAnimationFrame(el.showFrame); // 열리기 직전에 닫으면 다시 열리지 않게
  el.classList.remove('show');
  if (!document.querySelector('.overlay.show')) document.body.classList.remove('locked');
  setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 380); // 닫히는 움직임(0.35초)이 끝난 뒤
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// ---------- 아이콘 ----------
const ICONS = {
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',
  check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.4 3.4L13 5"/></svg>',
  x: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>'
};

// 선택 버튼 묶음(.seg): 고른 칸 표시가 옆으로 미끄러짐 (네 앱 공통 방식)
// 어느 칸을 골랐는지는 화면마다 .on으로 정하고, 여기서는 그 칸을 따라가기만 함
const segPos = new Map(); // 묶음을 다시 그려도 지난 자리에서 미끄러지게
function segKey(seg) { return seg.id || seg.dataset.seg || seg.getAttribute('aria-label') || ''; }
function moveSegThumb(thumb, pos, animate) {
  if (!animate) thumb.style.transition = 'none';
  thumb.style.width = pos.w + 'px';
  thumb.style.transform = `translateX(${pos.x}px)`;
  if (!animate) { void thumb.offsetWidth; thumb.style.transition = ''; }
}
function placeSegThumb(seg, animate) {
  let thumb = seg.querySelector(':scope > .seg-thumb');
  if (!thumb) {
    thumb = document.createElement('span');
    thumb.className = 'seg-thumb';
    seg.prepend(thumb);
    seg.classList.add('has-thumb');
    segResize.observe(seg);
    const last = segPos.get(segKey(seg));
    if (last) { moveSegThumb(thumb, last, false); thumb.dataset.ready = '1'; } else animate = false;
  }
  const on = seg.querySelector(':scope > button.on');
  thumb.hidden = !on;
  if (!on || !on.offsetWidth) return; // 닫힌 창 안: 보일 때 segResize가 다시 부름
  const pos = { x: on.offsetLeft, w: on.offsetWidth };
  moveSegThumb(thumb, pos, animate && thumb.dataset.ready === '1');
  thumb.dataset.ready = '1';
  if (segKey(seg)) segPos.set(segKey(seg), pos);
}
const segResize = new ResizeObserver(list => list.forEach(e => placeSegThumb(e.target, true)));
new MutationObserver(list => {
  const segs = new Set();
  for (const m of list) {
    if (m.type === 'attributes') {
      const p = m.target.parentElement;
      if (p && p.classList.contains('seg')) segs.add(p);
      continue;
    }
    if (m.target.classList && m.target.classList.contains('seg')) segs.add(m.target);
    m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.classList.contains('seg')) segs.add(n);
      n.querySelectorAll('.seg').forEach(s => segs.add(s));
    });
  }
  segs.forEach(s => placeSegThumb(s, true));
}).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
document.querySelectorAll('.seg').forEach(s => placeSegThumb(s, false));
// 아이폰 사파리는 이게 있어야 누르는 동안(:active) 모양이 바뀜
document.addEventListener('touchstart', () => {}, { passive: true });

// 창 바깥(어두운 판)을 눌렀다 뗐을 때만 창을 닫음.
// 입력칸 안에서 드래그를 시작해 바깥에서 손을 떼면, 브라우저가 이를 '바깥 클릭'으로 알아 창이 닫히던 문제를 막음
let pressStartTarget = null;
document.addEventListener('pointerdown', e => { pressStartTarget = e.target; }, true);
document.addEventListener('click', e => {
  if (e.target.classList && e.target.classList.contains('overlay') && pressStartTarget !== e.target) {
    e.stopPropagation();
  }
}, true);
