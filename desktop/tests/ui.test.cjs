const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const source = (name) => fs.readFileSync(path.resolve(__dirname, name), 'utf8');
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
function page(t, html, url = 'https://localhost/') {
  const { window: w } = new JSDOM(html, { url, runScripts: 'dangerously', pretendToBeVisual: true });
  t.after(() => {
    w.dispatchEvent(new w.Event('pagehide'));
    w.close();
  });
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.structuredClone = structuredClone;
  w.HTMLElement.prototype.scrollIntoView = () => {};
  Object.defineProperty(w.document, 'scrollingElement', { value: w.document.documentElement });
  const run = (file) => {
    const script = w.document.createElement('script');
    script.textContent = source(file);
    w.document.body.append(script);
  };
  return { w, run, $: (q) => w.document.querySelector(q) };
}
async function controls(t, nickname = () => null) {
  const { w, run, $ } = page(t, source('../ui/index.html'));
  const calls = [];
  const state = {
    mode: 'image',
    query: '',
    settings: false,
    folded: false,
    activeShortcut: 'Ctrl+Alt+X',
    prefs: {
      profile: 0,
      profiles: [0],
      theme: 'dark',
      side: 'right',
      hotkey: 'Ctrl+Alt+X',
      collapseDelay: 110,
      options: {
        glass: 65,
        radius: 15,
        tabSize: 34,
        tabOpacity: 100,
        motion: true,
        reading: { font: 14, density: 5, speed: 1, volume: 60, history: false, muted: true },
      },
    },
  };
  w.nativeGlass = true;
  w.__TAURI__ = {
    core: {
      invoke: async (name, args) => {
        calls.push({ name, args });
        if (name === 'get_panel') return state;
        if (name === 'account_name') return nickname(args.profile);
        if (name === 'search' || args?.action === 'home') {
          w.renderPanel({...state,query:name === 'search'?args.query:''});
        }
      },
    },
    app: { getVersion: async () => '0.1.1' },
  };
  run('../ui/panel.js');

  await wait();
  const show = (settings, profile = 0) =>
    w.renderPanel({ ...state, settings, prefs: { ...state.prefs, profile, profiles: [...new Set([0,profile])] } });
  return { w, $, calls, show, state };
}
test('精简设置保留既有主题和字号，工具栏独立切换明暗', async (t) => {
  const { w, $, calls, show } = await controls(t);
  show(true);
  assert.equal($('[name=theme]'), null);
  assert.equal($('[name=font]'), null);
  $('[data-action=theme]').click();
  assert.equal(calls.at(-1).args.action, 'theme');
  assert.equal(w.document.documentElement.dataset.theme, 'dark');
  assert.equal($('[name=autostart]'),null);
  $('#settings [type=submit]').click();
  const input = calls.at(-1).args.input;
  assert.ok(!('autostart' in input.options));
  assert.equal(input.options.reading.font, 14);
  assert.equal(input.theme, 'dark');
  assert.equal(input.options.reading.muted, true);
});
test('搜索自动聚焦，输入法选词和空白不提交，回车只搜一次', async (t) => {
  const { w, $, calls } = await controls(t);
  $('#tools').click();
  const q = $('#query');
  assert.equal(w.document.activeElement, q);
  const enter = (isComposing = false) =>
    q.dispatchEvent(
      new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing }),
    );
  q.value = ' ';
  enter();
  q.value = ' 小猫 & C++ ';
  enter(true);
  assert.equal(calls.filter((c) => c.name === 'search').length, 0);
  enter();
  enter();
  await wait();
  assert.deepEqual(
    calls.filter((c) => c.name === 'search').map((c) => c.args.query),
    ['小猫 & C++'],
  );
  assert.equal($('#search').hidden, false);
  assert.equal($('#cancel-search').textContent,'清空');
  assert.equal(q.value,'小猫 & C++');
  $('#tools').click();
  q.value = '猫咪';
  $('#search button[type=submit]').click();
  await wait();
  assert.equal(calls.at(-1).args.query, '猫咪');
  $('#tools').click();
  q.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.ok(!$('#search').hidden);
  q.value='';
  q.dispatchEvent(new w.Event('input',{bubbles:true}));
  await wait();
  assert.equal(calls.at(-1).args.action,'home');
  assert.ok($('#search').hidden);
  $('#tools').click();
  q.value='旅行';enter();await wait();
  $('#cancel-search').click();await wait();
  assert.equal(calls.at(-1).args.action,'home');
  assert.equal(q.value,'');
});
test('发现页按类型筛选、翻页、连续双列和详情识别', async (t) => {
  const rows = Array.from(
    { length: 9 },
    (_, i) =>
      '<section class="note-item"><a class="cover" href="/explore/abc' +
      i +
      '"><img></a><a class="title">标题' +
      i +
      '</a>' +
      (i >= 6 ? '<span class="play-icon"></span>' : '') +
      '</section>',
  ).join('');
  const { w, $, run } = page(
    t,
    '<div id="exploreFeeds">' + rows + '</div>',
    'https://www.xiaohongshu.com/explore',
  );
  run('../../Feed.js');
  await wait(600);
  const visible = () => w.document.querySelectorAll('#xhs-batch .note-item:not([data-xhs-hidden])').length;
  assert.equal(visible(), 5);
  w.document.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(visible(), 1);
  w.xhsPanel.setAppearance('video', 'dark', {});
  assert.equal(visible(), 3);
  w.xhsPanel.setAppearance('all', 'dark', { grid: true });
  assert.equal(visible(), 4);
  w.xhsPanel.setAppearance('all', 'dark', { grid: true, continuous: true });
  assert.equal(visible(), 9);
  const root = w.document.documentElement;
  assert.ok(root.hasAttribute('data-xhs-list'));
  const note = w.document.createElement('article');
  note.id = 'noteContainer';
  w.document.body.append(note);
  await wait();
  assert.ok(!root.hasAttribute('data-xhs-list'));
  assert.equal(w.getComputedStyle(note).getPropertyValue('--paper'), '#42454e');
  note.remove();
  await wait();
  assert.ok(root.hasAttribute('data-xhs-list'));
  assert.equal(root.dataset.xhsTheme, 'dark');
});

test('搜索跳回发现页并出现登录框时提示重试', async (t) => {
  const { w, $, run } = page(t, '<div></div>', 'https://www.xiaohongshu.com/search_result?keyword=cat');
  run('../../Feed.js');
  await wait();
  assert.ok(w.document.documentElement.hasAttribute('data-reader-web'));
  w.history.replaceState({}, '', '/explore');
  const login = w.document.createElement('div');
  login.className = 'login-container';
  login.getClientRects = () => [{}];
  w.document.body.append(login);
  await wait();
  w.xhsPanel.checkSearch();
  assert.match($('#xhs-search-hint').textContent, /登录/);
  w.xhsPanel.checkSearch();
  assert.equal(w.document.querySelectorAll('#xhs-search-hint').length, 1);
});

test('回车提交的关键词交给站内搜索框，等待输入更新后再触发搜索', async (t) => {
  const { w, $, run } = page(
    t,
    '<header class="header-container"><input id="search-input"><button class="search-icon"></button></header>',
    'https://www.xiaohongshu.com/explore',
  );
  run('../../Feed.js');
  await wait();
  const sent = [];
  let value;
  $('#search-input').oninput = (event) => {
    value = event.target.value;
  };
  $('.search-icon').onclick = () => sent.push(value);
  assert.ok(w.xhsPanel.searchSite('小猫 & C++'));
  await new Promise((resolve) => w.requestAnimationFrame(resolve));
  assert.deepEqual(sent, ['小猫 & C++']);
});

test('搜索结果按图文和视频分页，打开详情返回原页，换词清空上一批', async (t) => {
  const cards = (prefix, video = false) =>
    Array.from(
      { length: 8 },
      (_, i) =>
        '<section class="note-item"><a class="cover" href="/search_result/' +
        prefix +
        i +
        '"><img></a>' +
        '<a class="title">' +
        prefix +
        i +
        '</a>' +
        (video ? '<span class="play-icon"></span>' : '') +
        '</section>',
    ).join('');
  const { w, $, run } = page(
    t,
    '<div id="app"><button id="filter">筛选</button><div id="results">' + cards('mixed') + '</div></div>',
    'https://www.xiaohongshu.com/search_result_ai?keyword=cat',
  );
  const requests = [];
  $('#filter').onclick = () => {
    const menu = w.document.createElement('section');
    menu.className = 'filter-panel';
    menu.innerHTML = '<h3>笔记类型</h3><button>图文</button><button>视频</button><button>收起</button>';
    menu.onclick = (e) => {
      if (e.target.textContent === '收起') return menu.remove();
      const keyword = new URL(w.location.href).searchParams.get('keyword');
      const video = e.target.textContent === '视频';
      requests.push([keyword, e.target.textContent]);
      w.setTimeout(() => {
        $('#results').innerHTML = cards(video ? keyword + 'Video' : keyword, video);
      }, 50);
    };
    $('#app').append(menu);
  };
  run('../../Feed.js');
  async function loaded() {
    for (let i = 0; i < 50; i++) {
      await wait(50);
      if (!$('#xhs-batch')?.hidden && $('#xhs-batch .title')) return;
    }
    assert.fail('分类搜索未返回');
  }
  await loaded();
  const visible = () =>
    [...w.document.querySelectorAll('#xhs-batch .note-item:not([data-xhs-hidden]) .title')].map(
      (el) => el.textContent,
    );
  assert.equal(visible().length, 5);
  assert.equal(w.getComputedStyle($('#app')).opacity, '0');
  w.xhsPanel.setAppearance('video', 'dark', {});
  assert.ok($('#xhs-batch').hidden);
  await loaded();
  assert.equal(visible()[0], 'catVideo0');
  w.xhsPanel.setAppearance('image', 'dark', {});
  await loaded();
  $('#xhs-page-bar [data-next]').click();
  assert.deepEqual(visible(), ['cat5', 'cat6', 'cat7']);
  $('#results').addEventListener('click', (e) => {
    e.preventDefault();
    const note = w.document.createElement('article');
    note.id = 'noteContainer';
    $('#app').append(note);
  });
  $('#xhs-batch .note-item:not([data-xhs-hidden]) .title').click();
  await wait();
  assert.ok($('#xhs-batch').hidden);
  $('#noteContainer').remove();
  await wait();
  assert.deepEqual(visible(), ['cat5', 'cat6', 'cat7']);
  w.history.pushState({}, '', '/search_result_ai?keyword=truck');
  $('#results').innerHTML = cards('mixed');
  await loaded();
  assert.deepEqual(requests, [
    ['cat', '图文'],
    ['cat', '视频'],
    ['cat', '图文'],
    ['truck', '图文'],
  ]);
  assert.equal(visible()[0], 'truck0');
  assert.equal($('#xhs-page-bar').dataset.batch, '8');
});

test('默认只列出一个账号，可添加，同名可区分，退出只清除当前昵称', async (t) => {
  const { w, $, show, calls } = await controls(t, () => '猫猫');
  const names = () => Array.from(w.document.querySelectorAll('.identity strong'), el => el.textContent);
  show(true, 0);
  await wait();
  assert.deepEqual(names(), ['猫猫']);
  assert.equal($('.remove-account'),null);
  $('#add-account').click();
  await wait();
  assert.equal(calls.at(-1).args.action,'profile:add');
  show(false, 1);
  show(true, 1);
  await wait();
  assert.deepEqual(names(), ['猫猫 · 2', '猫猫 · 1']);
  const dialog = $('dialog');
  dialog.showModal = () => {dialog.open = true;};
  dialog.close = () => {dialog.open = false;};
  $('.account-row:not(.current) .remove-account').click();
  assert.match($('#question').textContent,/移除.*猫猫 · 1/);
  $('#cancel-account').click();
  assert.ok(!calls.some(c=>c.name==='leave_account'));
  $('[data-account=logout]').click();
  assert.match($('#question').textContent, /退出.*猫猫 · 2/);
  $('#confirm-account').click();
  await wait();
  assert.equal(calls.at(-1).args.remove,false);
  assert.deepEqual(names(), ['账号 2', '猫猫']);
  assert.equal(w.localStorage.getItem('reader.1.nickname'), null);
});

test('上一个空间延迟到达的昵称不会写入新账号', async (t) => {
  let complete;
  const { $, show } = await controls(t, profile => profile ? '新昵称' : new Promise(resolve=>{ complete=resolve; }));
  show(true, 0);
  show(false, 1);
  show(true, 1);
  complete('旧昵称');
  await wait();
  assert.equal($('.current strong').textContent,'新昵称');
  assert.equal($('.account-row:not(.current) strong').textContent,'账号 1');
});

test('读取本人昵称时忽略笔记作者，个人主页仅加载一次', async t => {
  const { w, run } = page(t,
    '<section class="note-item"><a href="/user/profile/aaaaaaaaaaaaaaaaaaaaaaaa">我</a></section>'+
    '<aside class="side-bar"><a href="/user/profile/bbbbbbbbbbbbbbbbbbbbbbbb">我</a></aside>',
    'https://www.xiaohongshu.com/explore');
  const urls=[];
  w.fetch = async url => {
    urls.push(url);
    return {ok:true,text:async()=>'<title>本人昵称 - 小红书</title>'};
  };
  run('../../Feed.js');
  await wait();
  assert.equal(w.xhsPanel.accountName(),null);
  await wait();
  assert.equal(w.xhsPanel.accountName(),'本人昵称');
  assert.deepEqual(urls,['/user/profile/bbbbbbbbbbbbbbbbbbbbbbbb']);
});

test('刷新保留不可点击的上一屏，翻页中断旧动画，减弱动态效果时直接显示', async t => {
  const rows = Array.from({ length: 7 }, (_, i) =>
    '<section class="note-item"><a class="cover" href="/explore/new' + i +
    '"></a><a class="title">新内容</a></section>').join('');
  const { w, $, run } = page(t, '<div id="exploreFeeds">' + rows + '</div>',
    'https://www.xiaohongshu.com/explore');
  const animations = [];
  const motion = { matches: false };
  w.matchMedia = query => query.includes('reduced-motion') ? motion : { matches: false, addEventListener() {} };
  w.HTMLElement.prototype.animate = function () {
    const animation = { id: this.id, play() {}, cancel() { this.cancelled = true; } };
    animations.push(animation);
    return animation;
  };
  w.xhsInitialTheme = 'dark';
  w.sessionStorage.setItem('xhsPanelRefreshRequested', '1');
  w.sessionStorage.setItem('xhsPanelTransition', JSON.stringify({
    time: Date.now(), rows: [{ title: '旧内容', image: 'https://example.org/test', href: '/explore/old' }],
  }));
  run('../../Feed.js');
  await wait(50);
  assert.equal(w.document.documentElement.dataset.xhsTheme, 'dark');
  assert.equal($('#xhs-outgoing .title').textContent, '旧内容');
  assert.equal($('#xhs-outgoing a[href], #xhs-outgoing img[src]'), null);
  assert.equal(w.sessionStorage.getItem('xhsPanelTransition'), null);
  await wait(500);
  assert.deepEqual(animations.map(a => a.id), ['xhs-batch', 'xhs-outgoing']);
  animations[1].onfinish();
  w.document.body.append(w.document.createElement('div'));
  await wait();
  assert.equal($('#xhs-outgoing'), null);
  assert.equal(animations.length, 2);
  $('#xhs-page-bar [data-next]').click();
  $('#xhs-page-bar [data-previous]').click();
  assert.equal(animations[2].cancelled, true);
  motion.matches = true;
  $('#xhs-page-bar [data-next]').click();
  assert.equal(animations.length, 4);
  assert.equal($('#xhs-batch .note-item:not([data-xhs-hidden])').dataset.noteId, 'new5');
});

test('笔记打开时来回切换主题，同步更新正文、评论、链接与互动栏', async t => {
  const { w, $, run } = page(t, `
    <style>.desc,.content,.date,.count {color:white} .desc a {color:#eee}</style>
    <article id="noteContainer">
      <div class="note-content"><div class="desc">正文<a>话题</a></div></div>
      <div class="comment-item"><span class="content">评论</span><span class="date">昨天</span></div>
      <div class="interactions"><span class="count">15</span></div>
    </article>`, 'https://www.xiaohongshu.com/explore/abc');
  w.xhsNativeGlass = true;
  w.xhsInitialTheme = 'dark';
  run('../../Feed.js');
  await wait();
  assert.equal(w.document.documentElement.dataset.xhsTheme, 'dark');
  const note = $('#noteContainer');
  for (const mode of ['dark', 'light', 'dark']) {
    w.xhsPanel.setAppearance('image', mode, {});
    const dark = mode === 'dark';
    const palette = w.getComputedStyle(note);
    assert.equal(palette.getPropertyValue('--panel-ink'), dark ? '#fafaff' : '#242730');
    assert.equal(palette.getPropertyValue('--panel-muted'), dark ? '#d7dbe6' : '#525968');
    assert.equal(palette.getPropertyValue('--detail-link'), dark ? '#b4d7ff' : '#174d89');
    assert.equal(palette.getPropertyValue('--frosted-paper'), dark ? 'rgba(57,60,70,.72)' : 'rgba(252,253,255,.70)');
    for (const selector of ['.desc', '.comment-item .content', '.interactions .count']) {
      assert.equal(w.getComputedStyle($(selector)).color, 'var(--panel-ink)');
    }
    assert.equal(w.getComputedStyle($('.date')).color, 'var(--panel-muted)');
    assert.equal(w.getComputedStyle($('.desc a')).color, 'var(--detail-link)');
    assert.equal($('#noteContainer'), note);
  }
});

function notes(prefix, n, video = false) {
  return Array.from({length:n}, (_,i) =>
    '<section class="note-item"><a class="cover" href="/explore/' + prefix + i +
    '"><img alt="封面说明' + i + '"></a><a class="title"></a>' +
    (video ? '<span class="play-icon"></span>' : '') + '</section>').join('');
}

test('新推荐首屏直接显示，补载保留原节点，横滑一次只翻一页，收起暂停更新', async t => {
  const {w,$,run} = page(t, '<div id="exploreFeeds">'+notes('old',6)+'</div>', 'https://www.xiaohongshu.com/explore');
  w.xhsNativeGlass = true;
  run('../../Feed.js');
  await wait(60);
  assert.equal($('#xhs-batch .title').textContent, '封面说明0');
  w.xhsPanel.recommend('video');
  $('#exploreFeeds').insertAdjacentHTML('beforeend',notes('new',5,true));
  await wait(80);
  const first = $('#xhs-batch .note-item');
  assert.equal(first.dataset.noteId,'new0');
  w.xhsPanel.pause();
  $('#exploreFeeds').insertAdjacentHTML('beforeend',notes('more',10,true));
  await wait(70);
  assert.equal($('#xhs-page-bar').dataset.batch,'5');
  w.xhsPanel.resume();
  assert.equal($('#xhs-page-bar').dataset.batch,'15');
  assert.equal($('#xhs-batch .note-item'), first);
  for(let i=0;i<6;i++) first.dispatchEvent(new w.WheelEvent('wheel',{bubbles:true,deltaX:42}));
  assert.equal($('[data-page]').textContent,'2 / 3');
});

test('返回保留已读和阅读位置，输入评论时阻止自动收起，Esc 退出详情',async t=>{
  const {w,$,run}=page(t,'<div id="exploreFeeds">'+notes('abc',5)+'</div>', 'https://www.xiaohongshu.com/explore');
  $('#exploreFeeds').onclick=e=>{
    e.preventDefault();
    w.document.body.insertAdjacentHTML('beforeend','<article id="noteContainer" style="overflow:auto"><button class="close-box"></button><textarea></textarea></article>');
    const note=$('#noteContainer');
    Object.defineProperty(note,'scrollHeight',{value:780});
    $('.close-box').onclick=()=>note.remove();
  };
  run('../../Feed.js');
  await wait(50);
  $('#xhs-batch .title').click();
  await wait(30);
  $('textarea').focus();
  assert.equal(w.xhsPanel.busy(),true);
  $('textarea').blur();
  assert.equal(w.xhsPanel.busy(),false);
  $('#noteContainer').scrollTop=210;
  $('#noteContainer').dispatchEvent(new w.Event('scroll'));
  w.document.body.dispatchEvent(new w.KeyboardEvent('keydown',{bubbles:true,key:'Escape'}));
  await wait(35);
  assert.equal($('#noteContainer'),null);
  assert.ok($('#xhs-batch [data-read]'));
  $('#xhs-batch .title').click();
  await wait(200);
  assert.equal($('#noteContainer').scrollTop,210);
});

test('本地工具栏按需显示笔记操作，不接受网址和带参数的内容',async t=>{
  const {w,$,calls,show}=await controls(t);
  show(false);
  const id='0123456789abcdef01234567';
  w.showNoteActions(id+'?token=x');
  assert.ok($('#note-actions').hidden);
  w.showNoteActions(id);
  assert.ok(!$('#note-actions').hidden);
  $('#note-actions [value=copy]').click();
  assert.equal(calls.at(-1).args.action,'note-copy:'+id);
  w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));
  assert.ok($('#note-actions').hidden);
  w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'f',metaKey:true}));
  assert.equal(w.document.activeElement,$('#query'));
});

test('只释放已收起的推荐首页，保护翻页、详情和未发送的文字',async t=>{
  const {w,$,run}=page(t,'<div id="exploreFeeds">'+notes('a',12)+'</div>','https://www.xiaohongshu.com/explore');
  w.xhsNativeGlass=true;
  run('../../Feed.js');
  await wait(80);
  const panel=w.xhsPanel;
  assert.equal(panel.canUnload(),false);
  $('[data-next]').click();
  panel.pause();
  assert.equal(panel.canUnload(),false);
  panel.resume();
  $('[data-previous]').click();
  panel.pause();
  assert.equal(panel.canUnload(),true);
  w.document.body.insertAdjacentHTML('beforeend','<textarea>草稿</textarea>');
  assert.equal(panel.canUnload(),false);
  $('textarea').remove();
  w.document.body.insertAdjacentHTML('beforeend','<article id="noteContainer"></article>');
  assert.equal(panel.canUnload(),false);
  panel.resume();
  assert.ok($('#xhs-batch').hidden);
});

test('列表静置时合并动画，输入时立即恢复，并尊重取消请求',async t=>{
  const {w,run}=page(t,'','https://www.xiaohongshu.com/explore');
  w.document.documentElement.setAttribute('data-xhs-list','');
  run('../src/macos-reader.js');
  await wait(20);
  const events=[];
  const frame=w.requestAnimationFrame(()=>events.push(1));
  w.cancelAnimationFrame(frame);
  w.requestAnimationFrame(()=>events.push(2));
  w.dispatchEvent(new w.Event('pointerdown'));
  await wait(70);
  assert.deepEqual(events,[2]);
});

test('大批推荐仅挂载本页，滚轮惯性不连翻，上一页可重建',async t=>{
  const {w,$,run}=page(t,'<div id="exploreFeeds">'+notes('large',120)+'</div>','https://www.xiaohongshu.com/explore');
  run('../../Feed.js');
  await wait(50);
  assert.equal(w.document.querySelectorAll('#xhs-batch .note-item').length,5);
  assert.equal($('[data-page]').textContent,'1 / 24');
  $('#xhs-page-bar').getClientRects=()=>[{}];
  for (const deltaY of [80,50,10,-1]) {
    $('#xhs-batch').dispatchEvent(new w.WheelEvent('wheel',{deltaY,bubbles:true,cancelable:true}));
  }
  assert.equal($('#xhs-batch .note-item').dataset.noteId,'large5');
  $('[data-previous]').click();
  assert.equal($('#xhs-batch .note-item').dataset.noteId,'large0');
  assert.equal(w.document.querySelectorAll('#xhs-batch img').length,5);
});

test('双指横滑只切换一张图片，缩放和编辑不触发',async t=>{
  const {w,$,run}=page(t,'<div id="noteContainer"><div class="media-container"><button class="arrow-right"></button><input><img></div></div>','https://www.xiaohongshu.com/explore/abc');
  run('../../Feed.js');
  await wait(20);
  let count=0;
  $('.arrow-right').onclick=()=>count++;
  const swipe=(q,ctrlKey=false)=>$(q).dispatchEvent(new w.WheelEvent('wheel',{bubbles:true,cancelable:true,deltaX:85,ctrlKey}));
  swipe('input');swipe('img',true);
  assert.equal(count,0);
  swipe('img');swipe('img');
  assert.equal(count,1);
});

test('视频键盘控制、音量记忆、播放互斥与评论输入保护',async t=>{
  const {w,$,run}=page(t,'<div id="noteContainer"><div class="media-container"><video></video></div><textarea></textarea></div>','https://www.xiaohongshu.com/explore/abc');
  w.xhsNativeGlass=true;
  run('../../Feed.js');
  await wait(30);
  const v=$('video');
  const key=(key,target=w.document.body)=>target.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
  let paused=false;
  Object.defineProperties(v,{duration:{value:12},paused:{get:()=>paused}});
  v.getClientRects=()=>[{}];
  v.play=async()=>{paused=false;};
  v.pause=()=>{paused=true;};
  v.dispatchEvent(new w.Event('play'));
  key('ArrowRight',$('textarea'));
  assert.equal(v.currentTime,0);
  key('ArrowRight');key('ArrowRight');key('ArrowRight');
  assert.equal(v.currentTime,12);
  key('ArrowLeft');
  assert.equal(v.currentTime,7);
  key(' ');
  assert.ok(paused);
  key(' ');
  assert.ok(!paused);
  key('ArrowDown');key('m');
  const next=w.document.createElement('video');
  $('.media-container').append(next);
  next.dispatchEvent(new w.Event('play'));
  assert.ok(paused);
  assert.equal(next.volume,0.95);
  assert.equal(next.muted,true);
});

test('图片右键菜单支持键盘选择和复制无参数笔记链接',async t=>{
  const id='a'.repeat(24);
  const {w,$,run}=page(t,'<div id="noteContainer"><div class="media-container"><img src="/cover.png"></div></div>','https://www.xiaohongshu.com/explore/'+id+'?test=1');
  w.xhsNativeGlass=true;
  let copied;
  w.navigator.clipboard={writeText:async text=>{copied=text;}};
  run('../../Feed.js');
  await wait(20);
  $('img').dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  const menu=$('#xhs-image-menu');
  assert.equal(menu.children.length,4);
  menu.firstElementChild.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true,cancelable:true}));
  assert.equal(w.document.activeElement,menu.lastElementChild);
  menu.children[2].click();
  assert.equal(copied,'https://www.xiaohongshu.com/explore/'+id);
});

test('Windows 窗口的分页自测兼容仅挂载当前页的列表', async t => {
  const {w, $, run} = page(t, '<div id="exploreFeeds">' + notes('img', 8) +
    notes('clip', 7, true) + '</div>', 'https://www.xiaohongshu.com/explore');
  run('../../Feed.js');
  await wait(60);
  w.xhsPanel.setAppearance('all', 'light');
  w.HTMLElement.prototype.getClientRects = () => [{}];
  const script = source('../../Panel.ps1');
  const start = script.indexOf('(() => {', script.indexOf('$check = Wait-UiTask (Invoke-Page'));
  const results = w.eval(script.slice(start, script.indexOf("})()", start) + 4));
  assert.deepEqual(Array.from(results, item => item.mode), ['video', 'image']);
  assert.ok(results.every(item => item.matches));
  assert.equal($('#xhs-batch .note-item').dataset.noteId, 'img0');
});
