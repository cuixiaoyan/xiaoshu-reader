const { invoke } = window.__TAURI__.core;
const root = document.documentElement;
if (window.nativeGlass) root.dataset.glass = 'true';
const settings = document.querySelector('#settings');
const form = settings.querySelector('form');
const resize = document.querySelectorAll('.resize');
const status = document.querySelector('#status');
const theme = document.querySelector('[data-action="theme"]');

const account = document.querySelector('#account');
const confirmation = settings.querySelector('dialog');
const confirmAccount = document.querySelector('#confirm-account');
const cancelAccount = document.querySelector('#cancel-account');
const message = confirmation.querySelector('output');

let currentState;
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const $ = (selector) => document.querySelector(selector);
const search = $('#search');
const query = $('#query');
const submitSearch = search.querySelector('[type=submit]');
const noteActions = $('#note-actions');
let dismissTimer;
function hideActions() {
  clearTimeout(dismissTimer);
  noteActions.hidden = true;
  delete noteActions.dataset.note;
}
window.showNoteActions = id => {
  if (!/^[a-f0-9]{24}$/i.test(id) || currentState?.folded || currentState?.settings) return;
  hideActions();
  noteActions.dataset.note = id;
  noteActions.hidden = false;
  noteActions.querySelector('button').focus();
  dismissTimer = setTimeout(hideActions, 9000);
};
noteActions.onclick = async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.value === 'cancel') return hideActions();
  const label = button.textContent;
  button.disabled = true;
  try {
    await invoke('panel_action',{action:'note-' + button.value + ':' + noteActions.dataset.note});
    button.textContent = button.value === 'copy' ? '已复制' : '已打开';
  } catch { button.textContent = '操作失败'; }
  clearTimeout(dismissTimer);
  setTimeout(() => {
    button.disabled = false;
    button.textContent = label;
  },850);
  dismissTimer = setTimeout(hideActions,800);
};
window.addEventListener('blur',hideActions);
let clearing = false;
function closeSearch() {
  const keyword = currentState?.query || '';
  const active = Boolean(keyword && !currentState.settings && !currentState.folded);
  search.classList.toggle('active', active);
  search.hidden = !active;
  query.value = keyword;
  $('#cancel-search').textContent = active ? '清空' : '取消';
  query.blur();
  query.setCustomValidity('');
}
$('#tools').onclick = async () => {
  hideActions();
  if (currentState?.settings) await action('settings');
  search.hidden = false;
  query.focus();
  query.select();
};
async function clearSearch() {
  if (!currentState?.query) return closeSearch();
  if (clearing) return;
  clearing = true;
  try {
    await invoke('panel_action', {action: 'home'});
  } catch (error) {
    query.value = currentState.query;
    query.setCustomValidity(String(error));
    query.reportValidity();
  } finally {
    clearing = false;
  }
}
$('#cancel-search').onclick = clearSearch;
query.oninput = (event) => {
  query.setCustomValidity('');
  if (!event.isComposing && !query.value && currentState?.query) clearSearch();
};
query.onkeydown = (event) => {
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    if (!event.repeat) search.requestSubmit();
  }
};
search.onsubmit = async (event) => {
  event.preventDefault();
  const keyword = query.value.trim();
  if (submitSearch.disabled || clearing) return;
  if (!keyword) return currentState?.query ? clearSearch() : query.focus();
  submitSearch.disabled = true;
  try {
    await invoke('search', { query: keyword });
    query.blur();
  } catch (error) {
    query.setCustomValidity(String(error));
    query.reportValidity();
  } finally {
    submitSearch.disabled = false;
  }
};

function preview(themeName, opts) {
  const dark = themeName === 'system' ? systemDark.matches : themeName === 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.motion = opts.motion;
  root.style.setProperty('--tint', String(0.08 + opts.glass * 0.003));
  root.style.setProperty('--radius', opts.radius + 'px');
  root.style.setProperty('--cat', String(opts.tabOpacity / 100));
  theme.title = dark ? '切换浅色模式' : '切换深色模式';
  theme.setAttribute('aria-label', theme.title);
}
systemDark.addEventListener('change', () => {
  if (currentState) preview(currentState.prefs.theme, currentState.prefs.options);
});

function readForm() {
  const { hotkey, collapseDelay, theme, options } = currentState.prefs;
  const input = { hotkey, collapseDelay, theme, options: structuredClone(options) };
  input.hotkey = form.elements.hotkey.value;
  input.collapseDelay = Number(form.elements.collapseDelay.value);
  return input;
}
document.addEventListener('keydown', (e) => {
  if (e.isComposing || confirmation.open) return;
  if (!noteActions.hidden && e.key === 'Escape') return hideActions();
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && ['f','r'].includes(e.key.toLowerCase())) {
    e.preventDefault();
    if (e.repeat) return;
    if (e.key.toLowerCase() === 'f') $('#tools').click();
    else if (!currentState?.settings) action('refresh');
    return;
  }
  if (e.key !== 'Escape') return;
  if (!search.hidden && (document.activeElement === query || !currentState?.query)) {
    e.preventDefault();
    closeSearch();
  } else if (currentState?.settings) action('settings');
  else if (!currentState?.folded) action('back');
});
window.renderPanel = function renderPanel(state) {
  const wasOpening = settings.hidden && state.settings;
  const previous = currentState?.prefs;
  const listChanged = previous?.profile !== state.prefs.profile ||
    previous?.profiles?.join() !== state.prefs.profiles.join();
  const resetSearch = !currentState || currentState.prefs.profile !== state.prefs.profile ||
    currentState.query !== state.query || currentState.folded !== state.folded ||
    currentState.settings !== state.settings;
  currentState = state;
  if (resetSearch) { hideActions(); closeSearch(); }
  preview(state.prefs.theme, state.prefs.options);
  root.dataset.side = state.prefs.side;
  root.dataset.folded = String(state.folded);
  settings.hidden = !state.settings;
  if (!state.settings && confirmation.open) confirmation.close();
  document
    .querySelector('#toolbar [data-action="settings"]')
    .setAttribute('aria-pressed', String(state.settings));
  resize.forEach((grip) => {
    grip.hidden = state.settings;
  });
  document.querySelector('[data-action="pin"]').setAttribute('aria-pressed', String(state.pinned));
  document.querySelectorAll('[data-mode]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
  });
  if (wasOpening) {
    settings.scrollTop = 0;
    const values = { ...state.prefs, ...state.prefs.options, ...state.prefs.options.reading };
    for (const field of form.querySelectorAll('[name]')) {
      if (field.type === 'checkbox') field.checked = values[field.name];
      else field.value = values[field.name];
    }

    if (state.activeShortcut) form.elements.hotkey.value = state.activeShortcut;
    status.value = state.activeShortcut ? '' : '快捷键尚未注册';
  }
  if (window.nativeGlass && state.settings && (wasOpening || listChanged)) {
    if (wasOpening) {
      for (const id of [0,1,2]) {
        if (localStorage.getItem(nameKey(id)) && !state.prefs.profiles.includes(id)) action('restore:' + id);
      }
    }
    refreshNames(state.prefs.profile);
  }
};

function action(name) {
  return invoke('panel_action', { action: name }).catch((error) => {
    status.value = String(error);
  });
}

document.querySelectorAll('[data-action], [data-mode]').forEach((button) => {
  button.addEventListener('click', () => {
    action(button.dataset.action || button.dataset.mode);
  });
});
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = readForm();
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
  target.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId;
    target.setPointerCapture(pointer);
    pending = invoke('panel_drag', { phase: 'start', kind })
      .catch(() => {})
      .finally(() => {
        pending = null;
      });
  });
  target.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer || pending) return;
    pending = invoke('panel_drag', { phase: 'move', kind })
      .catch(() => {})
      .finally(() => {
        pending = null;
      });
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    target.addEventListener(name, async (event) => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      await pending;
      await invoke('panel_drag', { phase: 'end', kind }).catch(() => {});
      pending = null;
    });
  }
}
bindDrag(document.querySelector('#move'), 'move');
resize.forEach((grip) => {
  const axis = grip.dataset.resize;
  bindDrag(grip, axis === 'both' ? 'size' : `size-${axis}`);
});

const nameKey = profile => 'reader.' + profile + '.nickname';
let nameRequest = 0;
function accountLabel(id) {
  const name = localStorage.getItem(nameKey(id));
  if (!name) return '账号 ' + (id+1);
  const duplicate = currentState.prefs.profiles.some(other => other !== id && localStorage.getItem(nameKey(other)) === name);
  return duplicate ? name+' · '+(id+1) : name;
}

function renderNames() {
  const {profile, profiles} = currentState.prefs;
  const list = $('#profiles');
  list.replaceChildren();
  for (const id of [profile,...profiles.filter(other=>other!==profile)]) {
    const active = id === profile;
    const label = accountLabel(id);
    const row = document.createElement('div');
    row.className = 'account-row';
    row.dataset.id = id;
    row.classList.toggle('current',active);
    const identity = document.createElement(active?'div':'button');
    identity.className='identity';
    identity.innerHTML='<span class="initial" aria-hidden="true"></span><span class="label"><strong></strong><small></small></span>';
    identity.querySelector('strong').textContent=label;
    identity.querySelector('.initial').textContent=localStorage.getItem(nameKey(id)) ? Array.from(label)[0] : id+1;
    identity.querySelector('small').textContent=active?'当前使用':'点击切换';
    identity.title=label;
    if (!active) {
      identity.type='button';
      identity.setAttribute('aria-label','切换至'+label);
      identity.onclick=()=>selectProfile(id);
    }
    row.append(identity);
    if (active) {
      const logout=document.createElement('button');
      logout.type='button';
      logout.dataset.account='logout';
      logout.textContent='退出登录';
      logout.onclick=()=>askAccount(id,false);
      row.append(logout);
    }
    if (profiles.length>1) {
      const minus=document.createElement('button');
      minus.type='button';
      minus.className='remove-account';
      minus.title='移除'+label;
      minus.setAttribute('aria-label',minus.title);
      minus.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg>';
      minus.onclick=()=>askAccount(id,true);
      row.append(minus);
    }
    list.append(row);
  }
}
async function refreshNames(profile) {
  const id = ++nameRequest;
  renderNames();
  for (let attempt=0; attempt<3; attempt++) {
    if (attempt) await new Promise(resolve=>setTimeout(resolve, 900));
    if (nameRequest !== id || !currentState.settings || currentState.prefs.profile !== profile) return;
    const name = await invoke('account_name', { profile }).catch(()=>null);
    if (nameRequest !== id || !currentState.settings || currentState.prefs.profile !== profile) return;
    if (typeof name !== 'string') continue;
    if (name === (localStorage.getItem(nameKey(profile)) || "")) return;
    if (name) localStorage.setItem(nameKey(profile), name);
    else localStorage.removeItem(nameKey(profile));
    renderNames();
    return;
  }
}

account.hidden = !window.nativeGlass;
async function selectProfile(id) {
  if (account.inert) return;
  account.inert=true;
  try { await action('profile:'+id); }
  finally { account.inert=false; }
}
$('#add-account').onclick=()=>selectProfile('add');
let pendingAccount;
function askAccount(profile,remove) {
  pendingAccount = {profile,remove};
  const name=accountLabel(profile);
  confirmation.querySelector('h2').textContent = (remove?'移除':'退出')+'「'+name+'」？';
  confirmation.querySelector('p').textContent = (remove?'从列表移除并清除此账号的':'保留账号位置，清除此账号的')+
    '小窗登录信息、缓存和旧版阅读记录。其他账号不受影响。';
  confirmAccount.textContent = remove?'移除账号':'退出登录';
  message.value='';
  confirmation.showModal();
}
cancelAccount.addEventListener('click', () => confirmation.close());
confirmation.addEventListener('cancel', (event) => {
  if (confirmAccount.disabled) event.preventDefault();
});
confirmAccount.addEventListener('click', async () => {
  confirmAccount.disabled = cancelAccount.disabled = true;
  const {profile,remove} = pendingAccount;
  message.value = remove?'正在移除…':'正在退出…';
  try {
    ++nameRequest;
    await invoke('leave_account', { profile, remove });
    localStorage.removeItem(nameKey(profile));
    renderNames();
    for (const key of ['saved', 'recent']) localStorage.removeItem('reader.' + profile + '.' + key);
    confirmation.close();
  } catch (error) {
    message.value = String(error);
  } finally {
    confirmAccount.disabled = cancelAccount.disabled = false;
  }
});

invoke('get_panel')
  .then(window.renderPanel)
  .catch((error) => {
    status.value = String(error);
  });
