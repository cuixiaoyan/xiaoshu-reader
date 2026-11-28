const { invoke } = window.__TAURI__.core;
const root = document.documentElement;
const settings = document.querySelector('#settings');
const form = settings.querySelector('form');
const resize = document.querySelectorAll('.resize');
const status = document.querySelector('#status');
const theme = document.querySelector('[data-action="theme"]');

window.renderPanel = function renderPanel(state) {
  const wasOpening = settings.hidden && state.settings;
  root.dataset.theme = state.prefs.theme;
  theme.title = state.prefs.theme === 'dark' ? '切换浅色模式' : '切换深色模式';
  theme.setAttribute('aria-label', theme.title);
  root.dataset.side = state.prefs.side;
  root.dataset.folded = String(state.folded);
  settings.hidden = !state.settings;
  resize.forEach(grip => { grip.hidden = state.settings; });
  document.querySelector('[data-action="pin"]').setAttribute('aria-pressed', String(state.pinned));
  document.querySelectorAll('[data-mode]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
  });
  if (wasOpening) {
    for (const field of form.querySelectorAll('select')) field.value = state.prefs[field.name];
    status.value = state.activeShortcut ? '' : '快捷键尚未注册';
  }
};

function action(name) {
  return invoke('panel_action', { action: name }).catch(error => { status.value = String(error); });
}

document.querySelectorAll('[data-action], [data-mode]').forEach(button => {
  button.addEventListener('click', () => action(button.dataset.action || button.dataset.mode));
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const input = Object.fromEntries(new FormData(form));
  input.collapseDelay = Number(input.collapseDelay);
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    await invoke('set_preferences', { input });
    status.value = '';
  } catch (error) {
    status.value = String(error);
  } finally {
    submit.disabled = false;
  }
});

function bindDrag(target, kind) {
  let pointer = null;
  let pending = null;
  target.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId;
    target.setPointerCapture(pointer);
    pending = invoke('panel_drag', { phase: 'start', kind })
      .catch(() => {}).finally(() => { pending = null; });
  });
  target.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer || pending) return;
    pending = invoke('panel_drag', { phase: 'move', kind })
      .catch(() => {}).finally(() => { pending = null; });
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    target.addEventListener(name, async event => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      await pending;
      await invoke('panel_drag', { phase: 'end', kind }).catch(() => {});
      pending = null;
    });
  }
}
bindDrag(document.querySelector('#move'), 'move');
resize.forEach(grip => {
  const axis = grip.dataset.resize;
  bindDrag(grip, axis === 'both' ? 'size' : `size-${axis}`);
});
invoke('get_panel').then(window.renderPanel).catch(error => { status.value = String(error); });
