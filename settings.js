// AIN Week 설정 v1: 화면 모드, 테마 색, 계정

const settingsOverlay = document.getElementById('settingsOverlay');
const sTheme = document.getElementById('sTheme');
const sAccent = document.getElementById('sAccent');

function markSeg(seg, v) {
  seg.querySelectorAll('button').forEach(b => {
    const on = b.dataset.v === String(v);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  });
}
function renderSettings() {
  markSeg(sTheme, state.settings.theme);
  markSeg(sAccent, state.settings.accent);
  const signedIn = !!cloud.user;
  document.getElementById('sAccount').hidden = !signedIn;
  document.getElementById('localNote').hidden = signedIn || cloudConfigured();
  if (signedIn) document.getElementById('accountEmail').textContent = cloud.user.email || '';
}
function openSettings() {
  renderSettings();
  showOverlay(settingsOverlay);
}
function onSeg(seg, key) {
  seg.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    state.settings[key] = b.dataset.v;
    applyTheme();
    saveState();
    renderSettings();
  });
}
onSeg(sTheme, 'theme');
onSeg(sAccent, 'accent');

document.getElementById('settingsClose').addEventListener('click', () => hideOverlay(settingsOverlay));
settingsOverlay.addEventListener('click', e => { if (e.target === settingsOverlay) hideOverlay(settingsOverlay); });
document.getElementById('logoutBtn').addEventListener('click', () => confirmSignOut());
