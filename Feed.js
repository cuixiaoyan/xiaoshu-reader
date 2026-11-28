function initXhsPanel() {
  if (!['www.xiaohongshu.com', 'www.rednote.com', 'rednote.com'].includes(location.hostname)) return;

  const root = document.documentElement;
  const style = document.createElement('style');
  style.textContent = `
    html[data-xhs-panel] :is(.bottom-menu, .bottom-menu-component, .bottom-menu-ai, .bottom-navigation, .bottom-nav, .mobile-bottom-nav, .floating-btn-sets),
    html[data-xhs-panel]:has(#exploreFeeds) :is(.side-bar, .header-container, .channel-container, .xhs-red-channel-container, .channel-scroll-container, .channel-scroll-container-ai) {
      display: none !important;
    }
    html[data-xhs-panel] {
      color-scheme: light;
      --panel-base: #f5f7fb;
      --panel-tint: #e3ebf8;
      --panel-glow: #f1e7f2;
      --panel-surface: rgba(255, 255, 255, .67);
      --panel-hover: rgba(255, 255, 255, .94);
      --panel-border: rgba(255, 255, 255, .88);
      --panel-ink: #222b40;
      --panel-muted: #52617a;
      --panel-footer: #f3f6fc;
      --viewer-glow: #f6f8fb;
      --viewer-base: #e6ebf2;
      --viewer-surface: #f8fafd;
      --viewer-hover: #e1e8f2;
      --viewer-border: #cbd4e0;
      --viewer-ink: #29364a;
    }
    html[data-xhs-panel][data-xhs-theme='dark'] {
      color-scheme: dark;
      --panel-base: #1a1f2c;
      --panel-tint: #25334b;
      --panel-glow: #362943;
      --panel-surface: rgba(43, 51, 70, .74);
      --panel-hover: rgba(58, 67, 90, .94);
      --panel-border: rgba(225, 231, 255, .10);
      --panel-ink: #edf1fb;
      --panel-muted: #b3bfd7;
      --panel-footer: #1b2231;
      --viewer-glow: #232936;
      --viewer-base: #11151e;
      --viewer-surface: #222a38;
      --viewer-hover: #354258;
      --viewer-border: #ffffff24;
      --viewer-ink: #eef1f7;
    }
    html[data-xhs-panel]:has(#exploreFeeds) {
      background:
        radial-gradient(ellipse at 3% 36%, var(--panel-tint), transparent 63%),
        radial-gradient(ellipse at 100% 83%, var(--panel-glow), transparent 65%),
        var(--panel-base);
      background-attachment: fixed;
    }
    html[data-xhs-panel]:has(#exploreFeeds) :is(body, #app, #global, .main-container, .main-content, #mfContainer) {
      background: transparent !important;
    }
    html[data-xhs-panel]:has(#exploreFeeds) :is(#global, .main-container, .main-content, #mfContainer) {
      width: 100% !important;
      min-width: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    html[data-xhs-panel]:has(#exploreFeeds),
    html[data-xhs-panel] #mfContainer {
      scrollbar-width: none;
    }
    html[data-xhs-panel] #xhs-batch {
      --xhs-row-height: clamp(30px, calc((100dvh - 78px) / 5), 108px);
      --xhs-thumb-size: clamp(22px, calc(var(--xhs-row-height) - 10px), 48px);
      display: block !important;
      width: auto !important;
      height: auto !important;
      margin: 0 10px !important;
      padding: 6px 0 37px;
    }
    html[data-xhs-panel] #xhs-batch :is(.note-item, .note-item > div) {
      width: 100% !important;
      min-width: 0 !important;
      position: relative !important;
      inset: auto !important;
      transform: none !important;
    }
    html[data-xhs-panel] #xhs-batch .note-item {
      display: block !important;
      height: auto !important;
      margin: 0 0 5px !important;
      border: 1px solid var(--panel-border);
      border-radius: 12px;
      background: var(--panel-surface);
      box-shadow: 0 1px 2px rgba(15, 23, 45, .07);
      transition: background-color 130ms ease;
      cursor: pointer;
    }
    html[data-xhs-panel] #xhs-batch .note-item > div {
      display: flex !important;
      align-items: center;
      min-height: var(--xhs-row-height);
      gap: 11px;
      padding: clamp(3px, calc((var(--xhs-row-height) - var(--xhs-thumb-size)) / 2), 7px) 9px;
      box-sizing: border-box;
    }
    html[data-xhs-panel] #xhs-batch .note-item:hover,
    html[data-xhs-panel] #xhs-batch .note-item:focus-within { background: var(--panel-hover); }
    html[data-xhs-panel] #xhs-batch .note-item[data-xhs-returned] {
      background: var(--panel-hover);
      border-color: #ec6795;
      box-shadow: inset 3px 0 #ec6795;
    }
    @media (prefers-reduced-motion: reduce) {
      html[data-xhs-panel] #xhs-batch .note-item { transition: none; }
    }
    html[data-xhs-panel] #xhs-batch .cover {
      flex: 0 0 var(--xhs-thumb-size);
      width: var(--xhs-thumb-size) !important;
      height: var(--xhs-thumb-size) !important;
      border-radius: 8px;
      overflow: hidden;
      background: var(--panel-base);
      position: relative;
    }
    #xhs-batch .cover img { display: block; width: 100%; height: 100%; object-fit: cover; }
    #xhs-batch .play-icon {
      position: absolute; left: 3px; right: auto; bottom: 3px;
      display: grid; place-items: center; width: 15px; height: 13px;
      border-radius: 4px; background: #171723d9; color: #fff; pointer-events: none;
    }
    #xhs-batch .play-icon svg { width: 10px; height: 10px; fill: currentColor; }
    html[data-xhs-panel] #xhs-batch .footer {
      flex: 1;
      min-width: 0;
      padding: 0 !important;
    }
    html[data-xhs-panel] #xhs-batch .title {
      color: var(--panel-ink) !important;
      font-family: "Microsoft YaHei UI", "Segoe UI", sans-serif;
      font-size: 14px !important;
      font-weight: 400 !important;
      text-decoration: none;
      margin: 0 !important;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    @media (max-height: 330px) {
      html[data-xhs-panel] #xhs-batch .title { -webkit-line-clamp: 1; }
    }
    html[data-xhs-panel] #xhs-batch[hidden],
    html[data-xhs-panel] #xhs-batch .note-item[data-xhs-hidden] { display: none !important; }
    html[data-xhs-collecting] #exploreFeeds { opacity: 0; pointer-events: none; }
    html[data-xhs-list]:not([data-xhs-collecting]) #exploreFeeds { display: none !important; }
    html[data-xhs-list]:not([data-xhs-collecting]) #mfContainer .feeds-loading { display: none !important; }
    html[data-xhs-panel] #xhs-page-bar {
      position: fixed;
      inset: auto 0 0;
      z-index: 12;
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 34px;
      padding: 0 12px;
      background: var(--panel-footer);
      border-top: 1px solid var(--panel-border);
      color: var(--panel-ink);
      font: 12px "Microsoft YaHei UI", "Segoe UI", sans-serif;
    }
    html:not(:has(#exploreFeeds)) #xhs-page-bar,
    html:has(#noteContainer, .note-detail-mask, .login-container) #xhs-page-bar,
    html:not([data-xhs-list]) #xhs-page-bar { display: none !important; }
    #xhs-page-bar nav { display: flex; align-items: center; gap: 2px; }
    #xhs-page-bar [data-page] { min-width: 32px; text-align: center; color: var(--panel-muted); font-variant-numeric: tabular-nums; }
    #xhs-page-bar [data-count] { margin-left: 4px; color: var(--panel-muted); font-size: 11px; white-space: nowrap; }
    #xhs-page-bar button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      min-height: 24px;
      min-width: 24px;
      padding: 0 6px;
      border: 1px solid transparent;
      border-radius: 7px;
      color: inherit;
      cursor: pointer;
    }
    #xhs-page-bar button[data-refresh] { padding: 0 9px; background: var(--panel-surface); border-color: var(--panel-border); }
    #xhs-page-bar button:hover:not(:disabled) { background: var(--panel-hover); }
    #xhs-page-bar button:active:not(:disabled) { transform: translateY(1px); }
    #xhs-page-bar button:disabled { opacity: .46; cursor: default; }
    #xhs-page-bar svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.65; stroke-linecap: round; stroke-linejoin: round; }
    #xhs-page-bar [aria-busy='true'] svg { animation: xhs-refresh 850ms linear infinite; }
    @keyframes xhs-refresh { to { transform: rotate(360deg); } }
    #xhs-page-bar output {
      position: absolute;
      right: 12px;
      bottom: 40px;
      padding: 7px 10px;
      border-radius: 8px;
      border: 1px solid var(--panel-border);
      background: var(--panel-footer);
      color: var(--panel-ink);
      box-shadow: 0 3px 14px rgba(15, 23, 45, .13);
      pointer-events: none;
    }
    #xhs-page-bar output:empty { display: none; }
    @media (prefers-reduced-motion: reduce) {
      #xhs-page-bar [aria-busy='true'] svg { animation: none; }
    }
    html[data-xhs-panel] #noteContainer {
      width: 100% !important;
      height: 100% !important;
      transform: none !important;
      flex-direction: column;
      overflow: auto;
    }
    html[data-xhs-panel] #noteContainer :is(.media-container, .interaction-container) {
      width: 100% !important;
      min-width: 0 !important;
      max-width: 100% !important;
      height: auto !important;
      border-radius: 0;
    }
    html[data-xhs-panel] :is(#noteContainer, .note-detail-mask) :is(.author, .author-container):has(> .author-wrapper > .info > .avatar-click) {
      display: none !important;
    }
    html[data-xhs-panel] :is(#noteContainer, .note-detail-mask) .close-box {
      top: 0;
      width: 28px;
      height: 28px;
      margin: 8px;
      border: 1px solid var(--panel-border);
      border-radius: 9px;
      background: var(--panel-footer);
      color: var(--panel-ink);
    }
    html[data-xhs-panel] :is(#noteContainer, .note-detail-mask) .close-box svg {
      width: 14px;
      height: 14px;
    }
    html[data-xhs-panel] .preview-modal:has(.preview-content) {
      overflow: hidden;
      background: radial-gradient(ellipse at 50% 36%, var(--viewer-glow), var(--viewer-base) 76%);
      color: var(--viewer-ink);
      backdrop-filter: none;
    }
    html[data-xhs-panel] .preview-modal .preview-content:not(.preview-content-centered) {
      top: calc(50% - 32px);
    }
    html[data-xhs-panel] .preview-modal .close-icon-wrapper {
      left: 10px;
      top: 10px;
      width: 30px;
      height: 30px;
      border-radius: 10px;
      background: var(--viewer-surface);
      border: 1px solid var(--viewer-border);
      color: var(--viewer-ink);
    }
    html[data-xhs-panel] .preview-modal .close-icon-wrapper svg {
      width: 15px;
      height: 15px;
    }
    html[data-xhs-panel] .preview-modal .preview-toolbar {
      box-sizing: border-box;
      bottom: 10px;
      width: max-content;
      max-width: calc(100% - 16px);
      height: auto;
      min-height: 35px;
      padding: 3px 5px;
      gap: 2px;
      flex-wrap: wrap;
      justify-content: center;
      border: 1px solid var(--viewer-border);
      border-radius: 12px;
      background: var(--viewer-surface);
      color: var(--viewer-ink);
      backdrop-filter: none;
      animation: none;
    }
    html[data-xhs-panel] .preview-modal .preview-toolbar-divider { display: none; }
    html[data-xhs-panel] .preview-modal .preview-toolbar .preview-toolbar-btn {
      width: 27px;
      height: 27px;
      margin: 0;
      border-radius: 6px;
    }
    html[data-xhs-panel] .preview-modal .preview-toolbar-btn :is(svg, .preview-toolbar-icon) {
      width: 16px;
      height: 16px;
      font-size: 16px;
      color: var(--viewer-ink);
    }
    html[data-xhs-panel] .preview-modal .preview-toolbar :is(.preview-toolbar-pager-num, .preview-toolbar-size-num) {
      width: auto;
      min-width: 31px;
      padding: 0 3px;
      font-size: 11px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      color: var(--viewer-ink);
    }
    .preview-modal .xhs-read-image {
      position: absolute;
      inset: 47px 7px 56px;
      z-index: 2;
      overflow: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: var(--panel-muted) transparent;
      cursor: default;
    }
    .preview-modal .xhs-read-image img {
      display: block;
      width: 100%;
      height: auto;
      cursor: zoom-out;
    }
    .preview-modal[data-xhs-width-mode] .preview-content { visibility: hidden; }
    .preview-modal .xhs-image-fit {
      position: absolute;
      right: 10px;
      top: 10px;
      z-index: 11;
      height: 30px;
      padding: 0 10px;
      border: 1px solid var(--viewer-border);
      border-radius: 9px;
      background: var(--viewer-surface);
      color: var(--viewer-ink);
      font: 12px "Microsoft YaHei UI", sans-serif;
      cursor: pointer;
    }
    html[data-xhs-panel] .preview-modal :is(.xhs-image-fit, .close-icon-wrapper, .preview-toolbar-btn):is(:hover, :focus-visible) {
      background: var(--viewer-hover);
    }
  `;

  const pageSize = 5;
  const refreshKey = 'xhsPanelRefreshRequested';
  const returnKey = 'xhsPanelReturnTarget';
  const batchKey = 'xhsPanelBatch';
  const pendingRefresh = sessionStorage.getItem(refreshKey) === '1';
  const bar = document.createElement('div');
  bar.id = 'xhs-page-bar';
  bar.innerHTML = `
    <nav aria-label="笔记分页">
      <button type="button" data-previous aria-label="上一页"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button>
      <span data-page></span>
      <button type="button" data-next aria-label="下一页"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>
      <span data-count></span>
    </nav>
    <output aria-live="polite"></output>
    <button type="button" data-refresh><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 6.7M20 5v6h-6"/></svg><span>刷新</span></button>
  `;
  const previous = bar.querySelector('[data-previous]');
  const next = bar.querySelector('[data-next]');
  const indicator = bar.querySelector('[data-page]');
  const count = bar.querySelector('[data-count]');
  const refresh = bar.querySelector('[data-refresh]');
  const feedback = bar.querySelector('output');
  let page = 0;
  let feed;
  let collectionDeadline;
  let lastProgress;
  let pausedAt;
  let restoredBatch = false;
  let waiting = false;
  let loadTimer;
  let hideFeedback;
  let refreshing = pendingRefresh;
  let visibleRows = [];
  const records = new Map();
  const deck = document.createElement('div');
  deck.id = 'xhs-batch';
  deck.hidden = true;
  let returnTarget;
  try { returnTarget = JSON.parse(sessionStorage.getItem(returnKey) || 'null'); }
  catch { sessionStorage.removeItem(returnKey); }
  let highlightedRow;
  let clearHighlight;
  let openingNote = false;

  function noteKey(row) {
    return row.dataset.noteId || row.querySelector('a.cover')?.pathname;
  }

  function collectRows(source) {
    for (const row of source.querySelectorAll('.note-item')) {
      const id = noteKey(row);
      const cover = row.querySelector('a.cover');
      const title = row.querySelector('a.title, .title');
      if (!id || !cover || records.has(id)) continue;
      const href = new URL(cover.href, location.href);
      if (href.origin !== location.origin || !/^\/(explore|discovery\/item)\/[^/]+/.test(href.pathname)) continue;
      const image = cover.querySelector('img');
      const index = Number(row.getAttribute('data-index') ?? records.size);
      records.set(id, {
        id, index, href: href.href, title: title?.textContent.trim() || '查看笔记',
        image: image?.currentSrc || image?.src || '', video: Boolean(row.querySelector('.play-icon')),
      });
    }
  }

  function buildCards() {
    const items = [...records.values()].sort((a, b) => a.index - b.index);
    deck.replaceChildren(...items.map(note => {
      const row = document.createElement('section');
      row.className = 'note-item';
      row.dataset.noteId = note.id;
      row.innerHTML = '<div><a class="cover"><img loading="lazy" alt=""></a><div class="footer"><a class="title"></a></div></div>';
      const cover = row.querySelector('.cover');
      cover.href = note.href;
      cover.setAttribute('aria-label', note.title);
      if (note.image.startsWith('https://')) cover.firstElementChild.src = note.image;
      const title = row.querySelector('.title');
      title.href = note.href;
      title.textContent = note.title;
      if (note.video) {
        const icon = document.createElement('span');
        icon.className = 'play-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = '<svg viewBox="0 0 12 12"><path d="M4 2.5v7L9 6z"/></svg>';
        cover.append(icon);
      }
      return row;
    }));
  }

  function saveReturn(target) {
    returnTarget = target;
    if (target) sessionStorage.setItem(returnKey, JSON.stringify(target));
    else sessionStorage.removeItem(returnKey);
  }

  function showFeedback(message) {
    feedback.textContent = message;
    clearTimeout(hideFeedback);
    hideFeedback = setTimeout(() => { feedback.textContent = ''; }, 2200);
  }

  function setRefreshing(value) {
    refreshing = value;
    refresh.disabled = value;
    refresh.setAttribute('aria-busy', String(value));
    refresh.querySelector('span').textContent = value ? '刷新中' : '刷新';
  }

  function getScroller() {
    const container = document.querySelector('#mfContainer');
    return container && container.scrollHeight > container.clientHeight + 8
      ? container : document.scrollingElement;
  }

  function renderPage() {
    const currentFeed = document.querySelector('#exploreFeeds');
    const onListRoute = /^\/explore\/?$/.test(location.pathname);
    const detailOpen = document.querySelector('#noteContainer, .note-detail-mask');
    const onList = onListRoute && currentFeed && !detailOpen;
    root.toggleAttribute('data-xhs-list', onList);
    if (!onList) {
      if (returnTarget && !returnTarget.away && (!onListRoute || detailOpen)) {
        saveReturn({ ...returnTarget, away: true });
      }
      return;
    }
    if (currentFeed !== feed) {
      feed = currentFeed;
      feed.after(deck);
      // The site may remount its virtual list on return. Keep the current batch until refresh.
      if (!deck.children.length && !waiting) {
        waiting = true;
        collectionDeadline = performance.now() + 5000;
        lastProgress = performance.now();
        pausedAt = null;
        if (returnTarget?.away) {
          try {
            const saved = JSON.parse(sessionStorage.getItem(batchKey) || '[]');
            for (const item of saved) records.set(item.id, item);
            restoredBatch = records.size > 0;
          } catch { sessionStorage.removeItem(batchKey); }
        }
      }
    }
    root.toggleAttribute('data-xhs-collecting', waiting);
    if (waiting) {
      const now = performance.now();
      if (document.hidden) {
        pausedAt ??= now;
        clearTimeout(loadTimer);
        loadTimer = null;
        return;
      }
      if (pausedAt !== null) {
        collectionDeadline += now - pausedAt;
        lastProgress += now - pausedAt;
        pausedAt = null;
      }
      const before = records.size;
      if (!restoredBatch) collectRows(feed);
      if (records.size > before) lastProgress = now;
      // Let the original page finish its initial load without advancing its scroll position.
      const initialReady = records.size && getComputedStyle(feed).visibility !== 'hidden'
        && now - lastProgress >= 200;
      if (!restoredBatch && !initialReady && now < collectionDeadline) {
        previous.disabled = next.disabled = true;
        if (indicator.textContent !== '…') indicator.textContent = '…';
        if (count.textContent) count.textContent = '';
        if (!loadTimer) {
          loadTimer = setTimeout(() => { loadTimer = null; renderPage(); }, 160);
        }
        return;
      }
      clearTimeout(loadTimer);
      loadTimer = null;
      waiting = false;
      buildCards();
      deck.hidden = false;
      root.removeAttribute('data-xhs-collecting');
      if (refreshing) {
        sessionStorage.removeItem(refreshKey);
        setRefreshing(false);
        bar.dataset.refreshResult = records.size ? '刷新成功' : '刷新失败，请重试';
        showFeedback(bar.dataset.refreshResult);
      }
    }
    const rows = [...deck.children];
    const mode = root.dataset.xhsPanel;
    const matching = rows.filter(row => mode === 'all'
      || Boolean(row.querySelector('.play-icon')) === (mode === 'video'));
    const pages = Math.ceil(matching.length / pageSize);
    let targetIndex = -1;
    if (returnTarget?.away && returnTarget.mode === mode && !openingNote && !document.hidden) {
      targetIndex = matching.findIndex(row => noteKey(row) === returnTarget.id);
      page = targetIndex >= 0 ? Math.floor(targetIndex / pageSize) : returnTarget.page;
      saveReturn(null);
    }
    page = Math.max(0, Math.min(page, pages - 1));
    visibleRows = matching.slice(page * pageSize, (page + 1) * pageSize);
    const visible = new Set(visibleRows);
    rows.forEach(row => row.toggleAttribute('data-xhs-hidden', !visible.has(row)));
    matching.slice((page + 1) * pageSize, (page + 2) * pageSize).forEach(row => {
      const image = row.querySelector('.cover img');
      if (image && image.loading !== 'eager') {
        image.fetchPriority = 'low';
        image.loading = 'eager';
      }
    });
    if (targetIndex >= 0) {
      highlightedRow?.removeAttribute('data-xhs-returned');
      clearTimeout(clearHighlight);
      const row = matching[targetIndex];
      highlightedRow = row;
      row.setAttribute('data-xhs-returned', '');
      row.scrollIntoView({ block: 'nearest' });
      clearHighlight = setTimeout(() => row.removeAttribute('data-xhs-returned'), 2400);
    }
    const pageLabel = pages ? `${page + 1} / ${pages}` : '0 / 0';
    if (indicator.textContent !== pageLabel) indicator.textContent = pageLabel;
    const batchLabel = `本批 ${records.size} 条`;
    if (count.textContent !== batchLabel) count.textContent = batchLabel;
    count.title = `当前筛选 ${matching.length} 条，每页 ${pageSize} 条`;
    previous.disabled = page === 0;
    next.disabled = page >= pages - 1;
    bar.dataset.batch = String(records.size);
  }

  function turnPage(offset, fromBottom = false) {
    page += offset;
    renderPage();
    const scroller = getScroller();
    scroller.scrollTop = fromBottom ? scroller.scrollHeight : 0;
  }

  let wheelUntil = 0;
  let wheelUsed = false;
  let wheelDirection = 0;
  function turnAtBoundary() {
    const forward = wheelDirection > 0;
    const button = forward ? next : previous;
    if (wheelUsed || !wheelDirection || performance.now() > wheelUntil || !bar.getClientRects().length) return false;
    const edge = (forward ? visibleRows.at(-1) : visibleRows[0])?.getBoundingClientRect();
    if (!edge) return false;
    const scroller = getScroller();
    const atBoundary = forward
      ? edge.bottom <= bar.getBoundingClientRect().top + 2 || scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
      : edge.top >= -2 || scroller.scrollTop <= 2;
    if (!atBoundary) return false;
    wheelUsed = true;
    if (button.disabled) {
      if (forward) showFeedback('已到本批末页，刷新可换一批');
      return false;
    }
    turnPage(wheelDirection, !forward);
    return true;
  }
  window.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    const now = performance.now();
    const direction = Math.sign(event.deltaY);
    if (now > wheelUntil || direction !== wheelDirection) wheelUsed = false;
    wheelDirection = direction;
    wheelUntil = now + 180;
    if (turnAtBoundary()) event.preventDefault();
  }, { passive: false });
  document.addEventListener('scroll', turnAtBoundary, true);

  previous.addEventListener('click', () => turnPage(-1));
  next.addEventListener('click', () => turnPage(1));
  refresh.addEventListener('click', () => {
    saveReturn(null);
    sessionStorage.removeItem(batchKey);
    delete bar.dataset.refreshResult;
    sessionStorage.setItem(refreshKey, '1');
    setRefreshing(true);
    setTimeout(() => location.reload(), 240);
  });
  setRefreshing(pendingRefresh);

  function setAppearance(mode, theme) {
    if (root.dataset.xhsPanel !== mode) page = 0;
    root.setAttribute('data-xhs-panel', mode);
    root.setAttribute('data-xhs-theme', theme);
    renderPage();
  }

  function pause() {
    document.querySelectorAll('video').forEach(video => video.pause());
  }

  let imageViewer;
  let imageReader;
  let readImage;
  let fitButton;
  let loadedPreview = '';

  function syncImageReader() {
    const modal = document.querySelector('.preview-modal:has(.preview-content)');
    if (modal !== imageViewer) {
      imageViewer = modal;
      if (!modal) return;
      loadedPreview = '';
      imageReader = document.createElement('div');
      imageReader.className = 'xhs-read-image';
      imageReader.hidden = true;
      imageReader.tabIndex = 0;
      imageReader.setAttribute('aria-label', '长图阅读区');
      readImage = document.createElement('img');
      imageReader.append(readImage);
      imageReader.addEventListener('click', event => event.stopPropagation());
      fitButton = document.createElement('button');
      fitButton.type = 'button';
      fitButton.className = 'xhs-image-fit';
      fitButton.textContent = '长图';
      fitButton.title = '双击图片也可切换';
      fitButton.setAttribute('aria-pressed', 'false');
      fitButton.addEventListener('click', event => {
        event.stopPropagation();
        toggleImageReader();
      });
      modal.append(imageReader, fitButton);
    }
    if (!modal) return;
    const photo = [...modal.querySelectorAll('.preview-content img')].reverse()
      .find(image => !image.closest('.slide-next-leave-active, .slide-prev-leave-active'));
    const url = photo?.currentSrc || photo?.src;
    fitButton.disabled = !url;
    if (url && url !== loadedPreview) {
      loadedPreview = url;
      readImage.alt = photo.alt;
      if (!imageReader.hidden) {
        readImage.src = url;
        imageReader.scrollTop = 0;
      }
    }
  }

  function toggleImageReader() {
    if (!loadedPreview || !imageViewer) return;
    const enabled = imageReader.hidden;
    imageViewer.toggleAttribute('data-xhs-width-mode', enabled);
    imageReader.hidden = !enabled;
    fitButton.textContent = enabled ? '适应' : '长图';
    fitButton.setAttribute('aria-pressed', String(enabled));
    if (enabled) {
      readImage.src = loadedPreview;
      imageReader.scrollTop = 0;
      imageReader.focus({ preventScroll: true });
    }
  }

  document.addEventListener('dblclick', event => {
    if (!event.target.closest?.('.preview-modal :is(.preview-content, .xhs-read-image) img')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    syncImageReader();
    toggleImageReader();
  }, true);
  window.addEventListener('wheel', event => {
    if (event.target.closest?.('.xhs-read-image')) event.stopImmediatePropagation();
  }, { capture: true, passive: true });

  document.addEventListener('play', ({ target }) => {
    if (target.tagName === 'VIDEO' && (document.hidden || target.closest('#exploreFeeds, #xhs-batch'))) {
      target.pause();
    }
  }, true);

  document.addEventListener('click', event => {
    if (event.defaultPrevented || !root.hasAttribute('data-xhs-panel')) return;
    const close = event.target.closest?.('.note-detail-mask .close-box, #noteContainer .close-box');
    if (close && returnTarget?.viaLink) {
      event.preventDefault();
      event.stopImmediatePropagation();
      history.back();
      return;
    }
    const row = event.target.closest?.('#xhs-batch .note-item');
    if (!row || !root.hasAttribute('data-xhs-list') || row.hasAttribute('data-xhs-hidden')) return;
    const control = event.target.closest('a, button');
    if (control && !control.matches('a.title, a.cover')) return;
    const id = noteKey(row);
    if (!id) return;
    event.preventDefault();
    const original = [...feed.querySelectorAll('.note-item')].find(note => noteKey(note) === id);
    const originalLink = original?.querySelector('a.cover');
    openingNote = !originalLink;
    saveReturn({ id, page, mode: root.dataset.xhsPanel, viaLink: openingNote, away: openingNote });
    try { sessionStorage.setItem(batchKey, JSON.stringify([...records.values()])); } catch {}
    if (originalLink) originalLink.click();
    else location.assign(records.get(id).href);
  }, true);
  window.addEventListener('pagehide', () => {
    if (returnTarget && !returnTarget.away) saveReturn({ ...returnTarget, away: true });
  });

  (document.head || root).append(style);
  document.body.append(bar);
  new MutationObserver(records => {
    if (records.some(record => record.type === 'childList' && !bar.contains(record.target) && !deck.contains(record.target))) renderPage();
    if (imageViewer || document.querySelector('.preview-modal')) syncImageReader();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset'] });
  window.addEventListener('popstate', renderPage);
  window.addEventListener('pageshow', () => {
    openingNote = false;
    renderPage();
  });
  document.addEventListener('visibilitychange', renderPage);
  window.xhsPanel = { setAppearance, pause };
  setAppearance('image', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initXhsPanel, { once: true });
} else {
  initXhsPanel();
}
