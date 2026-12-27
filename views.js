// AIN Week 화면 v1: 오늘, 계획 짜기(1~3단계), 돌아보기, 한 주 보기

const btnIcon = (attr, icon, label) => `<button type="button" class="icon-btn" ${attr} aria-label="${label}"><span class="icon-circle">${ICONS[icon]}</span></button>`;
const dotHtml = k => `<span class="dot" style="--c:${colorOf(k)}"></span>`;
const checkHtml = `<span class="check">${ICONS.check}</span>`;
const subTop = title => `<header class="top sub">${btnIcon('data-home', 'back', '오늘로')}<h1><span>${title}</span></h1><span></span></header>`;

// ---------- 공통 조각 ----------
// 한 주 표. edit: 눌러서 담기, mark: 한 칸에 ✓
function tableHtml(w, edit, mark) {
  const { grid = {}, done = {} } = weekOf(w) || {};
  const rows = FLOW.map(f => {
    if (f[0] === '*') return `<span class="gm">${f.slice(1)}</span>`;
    const s = SLOTS.indexOf(f);
    const lab = f.replace(' ', '<br>');
    const head = edit ? `<button type="button" class="gl" data-row="${s}" aria-label="${f} 일주일 모두 담기">${lab}</button>` : `<span class="gl">${lab}</span>`;
    return head + DAYS.map((day, d) => {
      const key = `${d}-${s}`, x = grid[key];
      const cls = `class="cell${x ? ' f' : ''}"${x ? ` style="--c:${colorOf(x.k)}"` : ''}`;
      const name = x ? escapeHtml(x.n) : '', text = x ? `<span class="ct">${name}</span>` : '';
      return edit
        ? `<button type="button" ${cls} data-cell="${key}" aria-label="${day}요일 ${f} ${name || '빈 칸'}">${text}</button>`
        : `<div ${cls}>${text}${mark && done[key] ? ICONS.check : ''}</div>`;
    }).join('');
  }).join('');
  return `<div class="card grid"><span></span>${DAYS.map((d, i) => `<span class="gh${i === 6 ? ' sun' : ''}">${d}</span>`).join('')}${rows}</div>`;
}

// 해내고 싶은 것 목록. edit: 체크할 수 있음
function goalListHtml(w, edit) {
  const list = goalsOf(w);
  if (!list.length) return '<p class="note">적은 것이 없어요.</p>';
  return `<div class="card">${list.map(g => `<div class="line${g.d ? ' done' : ''}"><span class="nm">${dotHtml(g.k)}${escapeHtml(g.t)}</span>${edit
    ? `<button type="button" class="check-btn" data-goal="${g.id}" aria-pressed="${!!g.d}" aria-label="${escapeHtml(g.t)} 해냈어요">${checkHtml}</button>`
    : `<span class="check-btn">${checkHtml}</span>`}</div>`).join('')}</div>`;
}
function goalCount(w) {
  const l = goalsOf(w);
  return l.length ? `${l.length}개 중 ${l.filter(g => g.d).length}개` : '';
}

// ---------- 오늘 ----------
function circlesHtml(c) {
  const cap = c < 1 ? `${mdLabel(START)} 월요일부터 시작해요`
    : c > COUNT ? '8주를 모두 마쳤어요 · 숫자를 누르면 그 주가 보여요'
      : started(c) ? `${NTH[c]} 번째 계획으로 지내는 중 · 숫자를 누르면 그 주가 보여요`
        : `${NTH[c]} 번째 주`;
  return `<div class="card"><div class="weeks">${[...Array(COUNT)].map((_, i) => {
    const w = i + 1;
    return `<button type="button" data-week="${w}"${started(w) || w <= c ? '' : ' disabled'} class="${w === c ? 'now' : started(w) ? 'made' : ''}" aria-label="${w}번째 주 보기"><i>${w}</i></button>`;
  }).join('')}</div><p class="cap">${cap}</p></div>`;
}

function dayHtml(w) {
  const { grid, done } = weekOf(w), d = ui.day, date = dateOf(w, d);
  let n = 0, c = 0;
  const rows = FLOW.map(f => {
    if (f[0] === '*') return `<div class="meal">${f.slice(1)}</div>`;
    const s = SLOTS.indexOf(f);
    const key = `${d}-${s}`, x = grid[key];
    if (x && !isRest(x)) { n++; if (done[key]) c++; }
    const name = x ? dotHtml(x.k) + escapeHtml(x.n) : '비어 있음';
    return `<div class="line${done[key] ? ' done' : ''}"><span class="slot">${f}</span><button type="button" class="nm${!x || isRest(x) ? ' rest' : ''}" data-change="${key}">${name}</button>${x && !isRest(x)
      ? `<button type="button" class="check-btn" data-check="${key}"${date > ui.today ? ' disabled' : ''} aria-pressed="${!!done[key]}" aria-label="${escapeHtml(x.n)} 체크">${checkHtml}</button>` : ''}</div>`;
  }).join('');
  return `<div class="head day"><h2>${mdLabel(date)} ${DAYS[d]}요일${date === ui.today ? '<em>오늘</em>' : ''}</h2><span>${c}/${n}</span>
    <button type="button" class="nav-btn" data-day="-1"${d === 0 ? ' disabled' : ''} aria-label="전날">${ICONS.back}</button><button type="button" class="nav-btn" data-day="1"${d === 6 ? ' disabled' : ''} aria-label="다음 날">${ICONS.next}</button></div>
    <div class="card">${rows}</div><p class="note">할 일을 바꾸고 싶으면 이름을 눌러요.</p>`;
}

function homeHtml() {
  const c = currentWeek();
  let body = '';
  if (c < 1) {
    body = started(1)
      ? `<p class="q">첫 번째 계획을 짰어요</p><p class="note">월요일에 여기서 하루씩 볼 수 있어요.</p>${tableHtml(1)}<button type="button" class="big" data-plan="1">계획 고치기</button>`
      : '<p class="q">첫 번째 계획을 짤 차례예요</p><button type="button" class="big mid" data-plan="1">첫 번째 계획 짜기</button>';
  } else if (c <= COUNT) {
    const sunday = dayNo(ui.today) % 7 === 6;
    if (!started(c)) body = `<p class="q">${NTH[c]} 번째 계획을 짤 차례예요</p><button type="button" class="big mid" data-next="${c}">${NTH[c]} 번째 계획 짜기</button>`;
    else {
      // 일요일: 돌아보고 다음 계획 짜기
      if (sunday && c === COUNT) body = weekOf(c).fit ? '' : `<button type="button" class="big mid" data-next="${c + 1}">마지막 주 돌아보기</button>`;
      else if (sunday && !started(c + 1)) body = `<button type="button" class="big mid" data-next="${c + 1}">돌아보고 ${NTH[c + 1]} 번째 계획 짜기</button>`;
      else if (sunday) body = `<p class="note" style="text-align:center">${NTH[c + 1]} 번째 계획을 짰어요. 숫자 ${c + 1}을 누르면 보여요.</p>`;
      body += dayHtml(c);
    }
  } else if (started(COUNT) && !weekOf(COUNT).fit) {
    body = `<button type="button" class="big mid" data-next="${COUNT + 1}">마지막 주 돌아보기</button>`;
  }
  return `<header class="top"><h1 class="wordmark"><b>AIN</b> Week</h1><div class="top-right">${btnIcon('data-settings', 'settings', '설정')}</div></header>${circlesHtml(c)}${body}`;
}

// ---------- 계획 짜기 ----------
function planHtml() {
  const w = ui.w, W = ensureWeek(w);
  const top = `${subTop(`${NTH[w]} 번째 계획`)}<div class="steps">${[1, 2, 3].map(i => `<i class="${i <= ui.step ? 'on' : ''}"></i>`).join('')}</div>`;
  const filled = Object.keys(W.grid).length;

  if (ui.step === 1) {
    const p = prevWeek(w), last = p ? weekOf(p) : null;
    const miss = last ? goalsOf(p).filter(g => !g.d && !W.goals.some(x => x.k === g.k && x.t.trim() === g.t.trim())) : [];
    const before = last && (last.next.trim() || miss.length) ? `<div class="card">${last.next.trim() ? `<div class="last"><small>지난주에 정한 바꿀 것</small><p>${escapeHtml(last.next)}</p></div>` : ''}${miss.length
      ? `<div class="last t"><small>지난주에 못 한 것</small></div>${miss.map(g => `<div class="carry">${dotHtml(g.k)}<span>${escapeHtml(g.t)}</span><button type="button" data-carry="${g.id}">이번 주에도</button></div>`).join('')}` : ''}</div>` : '';
    return `${top}<p class="q">이번 주에 해내고 싶은 것은?</p><p class="note">여러 개 적어도 되고, 비워 둬도 돼요.</p>${before}${KINDS.map(k => `<div class="kind">${dotHtml(k)}${k}</div><div class="card">${W.goals.filter(g => g.k === k).map(g =>
      `<div class="goal"><input type="text" data-text="${g.id}" maxlength="40" value="${escapeHtml(g.t)}" placeholder="해내고 싶은 것" aria-label="${k}에서 해내고 싶은 것" autocomplete="off" enterkeyhint="next"><button type="button" class="x" data-del="${g.id}" aria-label="지우기">${ICONS.x}</button></div>`).join('')}<button type="button" class="more" data-add="${k}">+ 더하기</button></div>`).join('')}<button type="button" class="big" data-step="2">다음</button>`;
  }
  if (ui.step === 2) {
    return `${top}<p class="q">할 일을 골라 칸에 담아요</p><p class="note">왼쪽 <b>오전 1</b>을 누르면 일주일이 한 번에 담겨요.${state.acts.length ? ' 고른 할 일을 한 번 더 누르면 고칠 수 있어요.' : ''}</p>
      <div class="chips">${actsAll().map(a => `<button type="button" class="chip${a.id === ui.pick ? ' on' : ''}" data-act="${a.id}" style="--c:${colorOf(a.k)}">${dotHtml(a.k)}${escapeHtml(a.n)}</button>`).join('')}<button type="button" class="chip add" data-newact>+ 할 일</button></div>
      ${tableHtml(w, true)}<p class="left">${CELLS - filled ? `아직 ${CELLS - filled}칸 남았어요` : '다 채웠어요'}</p><button type="button" class="big" data-step="3">다음</button><button type="button" class="sublink" data-step="1">이전</button>`;
  }
  const cnt = {};
  Object.values(W.grid).forEach(x => { cnt[x.k] = (cnt[x.k] || 0) + 1; });
  const sum = [...KINDS, '쉬기'].map(k => `${k} ${cnt[k] || 0}`).join(' · ') + (CELLS - filled ? ` · 빈 칸 ${CELLS - filled}` : '');
  return `${top}<p class="q">한 주를 보니 어때요?</p><p class="note">${sum}</p>${tableHtml(w)}<button type="button" class="big" data-start>${W.started ? '완료' : '이대로 시작하기'}</button><button type="button" class="sublink" data-step="2">조금 고칠래요</button>`;
}

// ---------- 돌아보기 (다음 계획을 짜기 직전) ----------
function lookHtml() {
  const w = ui.w, W = weekOf(w);
  return `${subTop(`${NTH[w]} 번째 주`)}<div class="head"><h2>해내고 싶었던 것</h2><span>${goalCount(w)}</span></div>${goalListHtml(w, true)}
    <p class="note">해낸 것에 체크해요.${ui.next <= COUNT ? ' 못 한 것은 다음 계획에서 다시 고를 수 있어요.' : ''}</p>
    <p class="q">이번 주 계획은 어땠어요?</p><div class="opt">${['많았다', '딱 맞았다', '적었다'].map(x => `<button type="button" data-fit="${x}" class="${W.fit === x ? 'on' : ''}" aria-pressed="${W.fit === x}">${x}</button>`).join('')}</div>
    ${ui.next <= COUNT ? `<div class="head"><h2>다음 주에 바꿀 것 하나</h2></div><div class="card"><input class="txt" type="text" id="nextText" maxlength="60" value="${escapeHtml(W.next)}" placeholder="예: 오전에는 한 가지만" autocomplete="off" enterkeyhint="done" aria-label="다음 주에 바꿀 것"></div>
    <p class="note">${NTH[ui.next]} 번째 계획을 짤 때 맨 위에 다시 보여 줘요.</p><button type="button" class="big" data-plan="${ui.next}">${NTH[ui.next]} 번째 계획 짜기</button>`
    : '<button type="button" class="big" data-home>마치기</button>'}`;
}

// ---------- 한 주 보기 ----------
function weekHtml() {
  const w = ui.w, W = weekOf(w), past = w < currentWeek();
  const range = `${mdLabel(dateOf(w, 0))} ~ ${mdLabel(dateOf(w, 6))}`;
  if (!started(w)) return `${subTop(`${NTH[w]} 번째 주`)}<p class="q">${range}</p><p class="note">이 주에는 계획을 짜지 않았어요.</p>`;
  return `${subTop(`${NTH[w]} 번째 주`)}<p class="note" style="text-align:center">${range}</p>
    <div class="head"><h2>해내고 싶은 것</h2><span>${goalCount(w)}</span></div>${goalListHtml(w, !past)}
    <div class="head"><h2>한 주 계획표</h2><span>✓ 한 것</span></div>${tableHtml(w, false, true)}
    ${W.fit || W.next.trim() ? `<div class="head"><h2>돌아보기</h2></div><div class="card"><div class="line"><span class="slot wide">계획은</span><span class="nm">${W.fit || '-'}</span></div><div class="line"><span class="slot wide">바꿀 것</span><span class="nm">${escapeHtml(W.next.trim()) || '-'}</span></div></div>` : ''}
    ${past ? '<p class="note">지난 주는 보기만 할 수 있어요.</p>' : `<button type="button" class="big" data-plan="${w}">계획 고치기</button>`}`;
}
