function initXhsPanel() {
  if (window !== window.top) return;
  if (!['www.xiaohongshu.com', 'www.rednote.com', 'rednote.com'].includes(location.hostname)) return;

  const root = document.documentElement;
  if (window.xhsNativeGlass) root.setAttribute('data-xhs-glass', '');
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
    html[data-xhs-panel][data-xhs-theme='dark'][data-xhs-list] {
      color-scheme: dark;
      --panel-base: #42454c;
      --panel-tint: #4b505c;
      --panel-glow: #514b54;
      --panel-surface: rgba(84, 88, 99, .74);
      --panel-hover: rgba(99, 105, 118, .74);
      --panel-border: rgba(225, 231, 255, .10);
      --panel-ink: #edf1fb;
      --panel-muted: #d1d4dc;
      --panel-footer: #41434b;
      --viewer-glow: #484b53;
      --viewer-base: #35383e;
      --viewer-surface: #464a52;
      --viewer-hover: #555962;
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
    html[data-xhs-panel][data-xhs-glass]:has(#exploreFeeds) {
      background: transparent !important;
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
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) {
      --xhs-row-height: clamp(30px, calc((100dvh - 41px) / var(--rows,5)), 108px);
      --xhs-thumb-size: clamp(22px, calc(var(--xhs-row-height) - 14px), 80px);
      --xhs-thumb-width: min(31vw, calc(var(--xhs-thumb-size) * 1.42));
      display: block !important;
      width: auto !important;
      height: auto !important;
      margin: 0 8px !important;
      padding: 2px 0 36px;
    }
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) :is(.note-item, .note-item > div) {
      width: 100% !important;
      min-width: 0 !important;
      position: relative !important;
      inset: auto !important;
      transform: none !important;
    }
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .note-item {
      display: block !important;
      height: auto !important;
      margin: 0 !important;
      border: none;
      background: transparent;
      box-shadow: none;
      transition: background-color 130ms ease;
      cursor: pointer;
    }
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) :where(.note-item:not([data-xhs-hidden])) ~ .note-item {
      box-shadow: inset 0 1px var(--panel-border);
    }
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .note-item > div {
      display: flex !important;
      align-items: center;
      height: var(--xhs-row-height);
      gap: 11px;
      padding: 0 2px;
      box-sizing: border-box;
    }
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .note-item:hover,
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .note-item:focus-within { background: var(--panel-hover); }
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .note-item[data-xhs-returned] {
      background: var(--panel-hover);
      border-color: #ec6795;
      box-shadow: inset 3px 0 #ec6795;
    }
    @media (prefers-reduced-motion: reduce) {
      html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .note-item { transition: none; }
    }
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .cover {
      flex: 0 0 var(--xhs-thumb-width);
      width: var(--xhs-thumb-width) !important;
      height: var(--xhs-thumb-size) !important;
      border-radius: 8px;
      overflow: hidden;
      background: var(--panel-base);
      position: relative;
    }
    :is(#xhs-batch,#xhs-outgoing) .cover img { display: block; width: 100%; height: 100%; object-fit: cover; }
    :is(#xhs-batch,#xhs-outgoing) .play-icon {
      position: absolute; left: 3px; right: auto; bottom: 3px;
      display: grid; place-items: center; width: 15px; height: 13px;
      border-radius: 4px; background: #171723d9; color: #fff; pointer-events: none;
    }
    :is(#xhs-batch,#xhs-outgoing) .play-icon svg { width: 10px; height: 10px; fill: currentColor; }
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .footer {
      flex: 1;
      min-width: 0;
      padding: 0 !important;
    }
    html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .title {
      color: var(--panel-ink) !important;
      font-family: -apple-system, "Microsoft YaHei UI", "Segoe UI", sans-serif;
      font-size: var(--reader-font,14px) !important;
      font-weight: 600 !important;
      text-decoration: none;
      margin: 0 !important;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    :is(#xhs-batch,#xhs-outgoing) .xhs-meta {
      display: flex; align-items: center; gap: 10px; margin-top: 3px;
      font: 11.5px/16px -apple-system, system-ui, sans-serif;
      color: var(--panel-muted); white-space: nowrap;
    }
    :is(#xhs-batch,#xhs-outgoing) .xhs-meta span { overflow: hidden; text-overflow: ellipsis; }
    :is(#xhs-batch,#xhs-outgoing) .xhs-meta small { flex: none; font: inherit; }
    @media (max-height: 330px) {
      html[data-xhs-panel] :is(#xhs-batch,#xhs-outgoing) .title { -webkit-line-clamp: 1; }
    }
    html[data-xhs-panel] #xhs-batch .note-item[data-read]:not(:hover) .title { opacity:.74; }
    html[data-xhs-panel] #xhs-batch .note-item:is(:hover,:focus-within,[data-xhs-returned]) {border-radius:9px;}
    html[data-xhs-panel] #xhs-batch .note-item:hover .cover {box-shadow:0 2px 8px #10121a30;}
    @media (prefers-reduced-motion:no-preference) {
      html[data-xhs-panel] #noteContainer {animation:xhs-detail-in .17s ease-out;}
      @keyframes xhs-detail-in {from {opacity:.35;translate:5px 0;}}
    }
    html[data-xhs-panel] #xhs-batch[hidden],
    html[data-xhs-panel] #xhs-batch .note-item[data-xhs-hidden] { display: none !important; }
    html[data-xhs-sleep] *, html[data-xhs-list] #exploreFeeds * {
      animation-play-state: paused !important;
    }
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
    #xhs-page-bar button[data-refresh] { padding: 0 8px; background: transparent; }
    #xhs-page-bar button[data-refresh] span { position: absolute; clip-path: inset(50%); }
    #xhs-page-bar button[data-refresh] svg { width: 16px; height: 16px; }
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
    /* Keep the action row on one line without shrinking the comment editor. */
    html[data-xhs-panel] #noteContainer .engage-bar-container :is(.count, .like-wrapper, .collect-wrapper, .chat-wrapper) {
      white-space: nowrap !important;
      flex-shrink: 0 !important;
    }
    @media (max-width: 380px) {
      html[data-xhs-panel] #noteContainer .interactions:not(:focus-within) {
        padding-inline: 10px !important;
      }
      html[data-xhs-panel] #noteContainer .engage-bar-container {
        gap: 8px !important;
        white-space: nowrap;
      }
      html[data-xhs-panel] #noteContainer .engage-bar-container :is(.left, .right, .buttons) {
        gap: 9px !important;
      }
      html[data-xhs-panel] #noteContainer .engage-bar-container :is(.count, .like-wrapper, .collect-wrapper, .chat-wrapper, .share-wrapper) {
        margin-inline: 0 !important;
        font-size: 12px !important;
      }
      html[data-xhs-panel] #noteContainer .engage-bar-container svg {
        width: 19px !important;
        height: 19px !important;
        flex-shrink: 0;
      }
    }
    @media (max-width: 330px) {
      html[data-xhs-panel] #noteContainer .engage-bar-container {
        zoom: .92;
      }
    }
    /* Keep the native webview on a predictable light baseline. Switch the whole
       reading surface and its text together, leaving photos and video untouched. */
    html[data-xhs-panel] :is(.note-detail-mask, #noteContainer) {
      color-scheme:light;
      --paper:#f7f8fb;
      --frosted-paper:rgba(252,253,255,.70);
      --panel-ink:#242730;
      --panel-muted:#525968;
      --detail-link:#174d89;
      --panel-border:#27385724;
      --panel-footer:rgba(252,253,255,.97);
      --detail-field:#29385b10;
      --rim:#ffffffb3;
    }
    html[data-xhs-panel][data-xhs-theme=dark] :is(.note-detail-mask, #noteContainer) {
      color-scheme:dark;
      --paper:#42454e;
      --frosted-paper:rgba(57,60,70,.72);
      --panel-ink:#fafaff;
      --panel-muted:#d7dbe6;
      --detail-link:#b4d7ff;
      --panel-border:#ffffff29;
      --panel-footer:rgba(65,68,78,.97);
      --detail-field:#ffffff16;
      --rim:#ffffff36;
    }
    html[data-xhs-panel] :is(.note-detail-mask, #noteContainer) {
      --color-background:var(--paper);
      --color-primary-label:var(--panel-ink);
      --color-secondary-label:var(--panel-muted);
      --color-tertiary-label:var(--panel-muted);
      --color-link:var(--detail-link);
      --color-text-title:var(--panel-ink);
      --color-text-content:var(--panel-ink);
      --color-text-description:var(--panel-muted);
      --color-text-secondary:var(--panel-muted);
      --color-border:var(--panel-border);
    }
    html[data-xhs-panel] #noteContainer {
      background:var(--paper) !important;
      color:var(--panel-ink) !important;
      box-shadow:none !important;
    }
    html[data-xhs-glass]:has(#noteContainer),
    html[data-xhs-glass]:has(#noteContainer) :is(body,#app,#global,.main-container,.main-content,#mfContainer,.note-detail-mask) {
      background:transparent !important;
    }
    html[data-xhs-glass]:has(#noteContainer) :is(#exploreFeeds,.feeds-page):not(:has(#noteContainer)) {
      display:none !important;
    }
    html[data-xhs-glass][data-xhs-panel] #noteContainer {
      background:linear-gradient(145deg,#ffffff0d,transparent 60%),var(--frosted-paper) !important;
      border-radius:13px !important;
      box-shadow:inset 0 0 0 1px var(--rim) !important;
      -webkit-backdrop-filter:blur(24px);
      backdrop-filter:blur(24px);
    }
    html[data-xhs-panel] #noteContainer :is(.interaction-container,.note-scroller,.note-content,.comments-container,.comments-list,.comment-item,.engage-bar-container,.pagination) {
      background:transparent !important;
      color:var(--panel-ink) !important;
      border-color:var(--panel-border) !important;
    }
    html[data-xhs-panel] #noteContainer .interactions {
      background:var(--panel-footer) !important;
      color:var(--panel-ink) !important;
      border-color:var(--panel-border) !important;
      -webkit-backdrop-filter:blur(18px);
      backdrop-filter:blur(18px);
    }
    /* The site reuses .interactions for the like/reply row of every comment. */
    html[data-xhs-panel] #noteContainer .comment-item .interactions {
      background:transparent !important;
      -webkit-backdrop-filter:none;
      backdrop-filter:none;
    }
    html[data-xhs-panel] #noteContainer .interactions :is(.input-box,.input-wrapper,.inner) {
      background:transparent !important;
    }
    html[data-xhs-panel] #noteContainer .interactions .input-container {
      border-radius:20px;
      background:var(--detail-field) !important;
    }
    html[data-xhs-panel] #noteContainer :is(.note-content,.comments-container,.comment-item,.interactions)
      :is(.title,.desc,.note-text,.content,.comment-content,.content-text,.count,.buttons,.like-wrapper,.collect-wrapper,.chat-wrapper,.share-wrapper,[contenteditable],textarea) {
      color:var(--panel-ink) !important;
      caret-color:var(--panel-ink);
    }
    html[data-xhs-panel] #noteContainer :is(.comment-item,.note-content,.comments-container,.interactions)
      :is(.name,.author,.date,.time,.location,.info,.total,.reply,.more,.placeholder,.show-more,.end-container) {
      color:var(--panel-muted) !important;
    }
    html[data-xhs-panel] #noteContainer :is(.desc,.comment-item .content) a {
      color:var(--detail-link) !important;
    }
    html[data-xhs-panel] #noteContainer :is(.interactions,.comment-item) svg:not(.liked,.collected) {
      color:inherit;
    }
    @media (prefers-reduced-transparency:reduce) {
      html[data-xhs-glass][data-xhs-panel] #noteContainer,
      html[data-xhs-panel] #noteContainer .interactions {background:var(--paper) !important;}
    }
    html[data-xhs-panel] #noteContainer .pagination-item {background: transparent !important;}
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
      max-width: none !important;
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
    html[data-xhs-panel] #noteContainer :is(.desc,.note-text,.comment-item .content) {
      font-size:var(--reader-font,14px) !important; line-height:1.65 !important;
    }
    html[data-xhs-panel][data-compact] #xhs-batch .title { -webkit-line-clamp:1; }
    html[data-xhs-panel][data-grid] #xhs-batch { columns:2;column-gap:10px;padding-top:8px; }
    html[data-xhs-panel][data-grid] #xhs-batch .note-item {
      break-inside:avoid;box-shadow:none;border-radius:10px;margin-bottom:10px !important;
    }
    html[data-xhs-panel][data-grid] #xhs-batch .note-item > div {display:block !important;height:auto;padding:0;}
    html[data-xhs-panel][data-grid] #xhs-batch .cover {
      display:block;width:100% !important;height:auto !important;aspect-ratio:1.16;
    }
    html[data-xhs-panel][data-grid] #xhs-batch .note-item:nth-child(3n+1) .cover {aspect-ratio:.85;}
    html[data-xhs-panel][data-grid] #xhs-batch .footer {padding:6px 3px !important;}
    html[data-xhs-panel][data-grid] #xhs-batch .title {-webkit-line-clamp:2;}
    html[data-xhs-panel][data-stream][data-xhs-list] #xhs-batch {
      position:fixed;inset:0 0 36px;height:auto !important;overflow-y:auto;scrollbar-width:none;
      padding-bottom:0;overscroll-behavior:contain;z-index:10;
    }
    html[data-grid][data-stream] #xhs-batch {columns:auto !important;}
    html[data-grid][data-stream] #xhs-batch > .xhs-columns {columns:2;column-gap:10px;}
    html[data-stream] #xhs-page-bar :is([data-previous],[data-next],[data-count]) {display:none;}
    html[data-xhs-panel] #xhs-batch[data-empty]::before {content:"没有匹配的笔记，试试切换分类或刷新";display:block;padding:24px 4px;color:var(--panel-muted);font-size:13px;}
    html[data-xhs-panel] #xhs-batch[data-empty][data-category-error]::before {content:attr(data-category-error);}
    html[data-xhs-panel] #xhs-outgoing {
      position:fixed;inset:0 0 36px;overflow:hidden;z-index:11;pointer-events:none;
      padding-bottom:0;opacity:.68;
    }
    html[data-xhs-panel] #xhs-batch[inert] { opacity:.68; }
    @media (prefers-reduced-motion: reduce) {
      #xhs-page-bar [aria-busy='true'] svg { animation:none; }
    }
    html[data-xhs-panel][data-xhs-filling] #xhs-batch {
      position:fixed !important;inset:0 0 36px;z-index:10;overflow:hidden;padding-bottom:0;
    }
    html[data-xhs-collecting][data-xhs-list]:not([data-xhs-filling]) body:not(:has(#xhs-outgoing))::after {
      content:"";position:fixed;inset:10px 15px 48px;pointer-events:none;border-radius:10px;
      background:repeating-linear-gradient(#9992 0 50px,transparent 50px 65px);
    }
    #xhs-hover {position:fixed;z-index:99;left:5%;width:90%;max-height:50vh;object-fit:contain;
      border-radius:12px;pointer-events:none;background:var(--viewer-base);box-shadow:0 4px 18px #0004;}
    html[data-xhs-panel] .xhs-media-tools {position:absolute;z-index:9999;right:8px;top:8px;display:flex;gap:5px;transition:opacity .18s;}
    html[data-xhs-panel] .preview-modal .xhs-media-tools { right:75px; }
    html[data-xhs-panel] .xhs-media-tools button[hidden] {display:none !important;}
    html[data-xhs-panel] .xhs-media-tools button {background:#24252cce;border:0;color:white;font-size:12px;line-height:26px;border-radius:9px;padding:0 8px;cursor:pointer;}
    html[data-xhs-panel] .xhs-media-tools.quiet:not(.needs-retry):not(:hover):not(:focus-within) {opacity:0;}
    html[data-xhs-panel] .preview-modal .xhs-read-image img {max-width:none !important;}
    #xhs-image-menu {
      position:fixed;z-index:2147483647;display:grid;padding:4px;
      border-radius:12px;background:#fafafaf7;box-shadow:0 4px 18px #13162230;
    }
    #xhs-image-menu button {padding:7px 15px;background:none;border:none;color:#262832;font:13px system-ui;text-align:left;border-radius:8px;}
    html[data-xhs-theme=dark] #xhs-image-menu {background:#464854fa;}
    html[data-xhs-theme=dark] #xhs-image-menu button {color:#fafaff;}
    #xhs-image-menu button:is(:hover,:focus-visible) {background:#e95a7826;}
    html[data-xhs-glass] #xhs-image-menu {
      backdrop-filter:blur(16px) saturate(125%);-webkit-backdrop-filter:blur(16px) saturate(125%);
      border:1px solid #ffffff38;background:#ffffffe0;
    }
    html[data-xhs-glass][data-xhs-theme=dark] #xhs-image-menu {background:#3b3d46e6;}
    @media (prefers-reduced-motion:no-preference) {
      html[data-xhs-glass] #xhs-batch .note-item .cover {transition:box-shadow .16s ease;}
      html[data-xhs-glass] #xhs-batch .note-item .title {transition:color .16s,opacity .16s;}
      html[data-xhs-glass] #xhs-page-bar {transition:background-color .16s,color .16s;}
    }
    #xhs-search-hint {
      position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:2147483647;
      padding:8px 12px;border-radius:12px;white-space:nowrap;background:#303138;
      color:white;font:13px system-ui;pointer-events:none;
    }
    /* Keep the site mounted for its search and detail handlers. */
    html[data-reader-web], html[data-reader-web] body {
      overflow:hidden !important;background:var(--panel-base) !important;
    }
    html[data-reader-web][data-xhs-glass], html[data-reader-web][data-xhs-glass] body {
      background:transparent !important;
    }
    html[data-reader-web] body > :not(#xhs-batch,#xhs-outgoing,#xhs-image-menu,#xhs-page-bar,#xhs-hover,#xhs-search-hint,script,style) {
      opacity:0 !important;pointer-events:none !important;
    }
    html[data-xhs-panel][data-reader-web] #xhs-batch {
      position:fixed !important;inset:0 0 36px;overflow-y:auto;scrollbar-width:none;
      padding-bottom:0;overscroll-behavior:contain;z-index:10;
    }
    /* The native glass extends under both the home feed and search results. */
    html[data-xhs-glass][data-xhs-panel][data-xhs-list] {
      --panel-ink:#202127;
      --panel-muted:#454b5b;
      --panel-border:#41465c21;
      --panel-hover:#ffffff59;
      --panel-footer:#ffffff47;
      --panel-rim:#ffffffa8;
    }
    html[data-xhs-glass][data-xhs-panel][data-xhs-list][data-xhs-theme=dark] {
      --panel-ink:#fafaff;
      --panel-muted:#dfe1ed;
      --panel-border:#ffffff23;
      --panel-hover:#ffffff17;
      --panel-footer:#20243230;
      --panel-rim:#ffffff36;
    }
    html[data-xhs-glass] :is(#xhs-batch,#xhs-outgoing) .cover {
      box-shadow:0 1px 4px #11162617;
      border-radius:10px;
    }
    html[data-xhs-glass] :is(#xhs-batch,#xhs-outgoing) .cover::after {
      content:"";position:absolute;inset:0;pointer-events:none;
      border-radius:inherit;box-shadow:inset 0 0 0 1px var(--panel-rim);
    }
    html[data-xhs-glass][data-xhs-panel] #xhs-page-bar {
      inset:auto 5px 0;
      padding:0 8px;
      box-sizing:border-box;
      border:1px solid var(--panel-border);
      border-radius:13px;
      box-shadow:inset 0 1px var(--panel-rim),0 2px 6px #11162608;
      -webkit-backdrop-filter:blur(16px);
      backdrop-filter:blur(16px);
    }
    html[data-xhs-glass] #xhs-page-bar button { background:transparent; }
    html[data-xhs-glass] #xhs-page-bar output {
      background:var(--panel-base);
    }
  `;

  let pageSize = 5;
  let prefs = {};
  let selectedTheme;
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  systemDark.addEventListener('change',()=>{
    if(selectedTheme==='system') setAppearance(root.dataset.xhsPanel, 'system',prefs);
  });
  const refreshKey = 'xhsPanelRefreshRequested';
  const returnKey = 'xhsPanelReturnTarget';
  const batchKey = 'xhsPanelBatch';
  const recommendKey = 'xhsPanelRecommendMode';
  const requestedMode = sessionStorage.getItem(recommendKey);
  sessionStorage.removeItem(recommendKey);
  let suspended = false;
  let filling = false;
  let excluded = null;
  let softMode = null;
  let softDeadline = 0;
  let streamBatches = 0;
  let homeLoads = 0;
  const readKey = 'xhsPanelRead';
  const recentKey = 'xhsPanelRecent';
  function readMap(key) {
    try { return new Map(JSON.parse(sessionStorage.getItem(key) || '[]')); }
    catch { return new Map(); }
  }
  const read = readMap(readKey);
  const recent = readMap(recentKey);
  function remember(map, key, id, value, limit) {
    map.delete(id);
    map.set(id, value);
    if (map.size > limit) map.delete(map.keys().next().value);
    try { sessionStorage.setItem(key, JSON.stringify([...map])); } catch {}
  }
  let pageStamp;
  function rememberPage() {
    if (listKey !== 'home' || !visibleRows.length || deck.hidden || pageStamp === visibleRows[0]) return;
    pageStamp = visibleRows[0];
    for (const row of visibleRows.slice(0, pageSize)) {
      const id = noteKey(row);
      recent.delete(id);
      recent.set(id, 1);
      if (recent.size > 60) recent.delete(recent.keys().next().value);
    }
    try { sessionStorage.setItem(recentKey, JSON.stringify([...recent])); } catch {}
  }
  let lastHeight = -1;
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
    <button type="button" data-refresh title="刷新"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 6.7M20 5v6h-6"/></svg><span>刷新</span></button>
  `;
  const previous = bar.querySelector('[data-previous]');
  const next = bar.querySelector('[data-next]');
  const indicator = bar.querySelector('[data-page]');
  const count = bar.querySelector('[data-count]');
  const refresh = bar.querySelector('[data-refresh]');
  const feedback = bar.querySelector('output');
  let page = 0;
  let feed;
  let listKey;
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
  let ordered = [];
  const deck = document.createElement('div');
  deck.id = 'xhs-batch';
  deck.hidden = true;
  const cards=document.createElement('div');
  cards.className='xhs-columns';
  cards.style.display='contents';
  deck.append(cards);

  let previewTimer;
  const hoverImage = document.createElement('img');
  hoverImage.id='xhs-hover';
  function endPreview(){clearTimeout(previewTimer);hoverImage.remove();}
  deck.addEventListener('pointerover',event=>{
    const img=event.target.closest('.cover img');
    if(!prefs.preview || !img?.src)return;
    clearTimeout(previewTimer);
    previewTimer=setTimeout(()=>{
      if(!img.matches(':hover'))return;
      hoverImage.src=img.src;
      hoverImage.style.top=event.clientY>innerHeight/2?'3vh':'45vh';
      document.body.append(hoverImage);
    },450);
  });
  deck.addEventListener('pointerout',endPreview);
  deck.addEventListener('scroll',endPreview);
  let returnTarget;
  try { returnTarget = JSON.parse(sessionStorage.getItem(returnKey) || 'null'); }
  catch { sessionStorage.removeItem(returnKey); }
  let highlightedRow;
  let clearHighlight;
  let openingNote = false;

  function noteKey(row) {
    return row.dataset.noteId || row.querySelector('a.cover')?.pathname.split('/').filter(Boolean).at(-1);
  }

  function collectRows(source) {
    for (const row of source.querySelectorAll('.note-item')) {
      if (row.closest("#xhs-outgoing") || deck.contains(row) || (source === document.body && row.closest('#exploreFeeds'))) continue;
      const id = noteKey(row);
      const cover = row.querySelector('a.cover');
      const title = row.querySelector('a.title, .title');
      if (!id || !cover || excluded?.has(id)) continue;
      const image = cover.querySelector('img');
      const caption = [title?.textContent, image?.alt, cover.title, cover.getAttribute('aria-label'),
        row.querySelector('.desc,.note-desc')?.textContent]
        .map(t => t?.trim()).find(t => t && !/^(查看笔记|笔记封面|封面|图片|image)$/i.test(t));
      const src = image?.currentSrc || image?.src || image?.dataset.src || '';
      const existing = records.get(id);
      if (existing) {
        if (existing.untitled && caption) {
          existing.title = caption;
          existing.untitled = false;
        }
        if (!existing.image && src) existing.image = src;
        continue;
      }
      const href = new URL(cover.href, location.href);
      if (href.origin !== location.origin || !/^\/(explore|discovery\/item|search_result(?:_ai)?)\/[^/]+/.test(href.pathname)) continue;
      const index = Number(row.getAttribute('data-index') ?? records.size);
      const author = row.querySelector('.author .name, .author-wrapper .name, .author .nickname')?.textContent.trim();
      const video = Boolean(row.querySelector('.play-icon'));
      records.set(id, {
        author, video, untitled: !caption,
        likes: row.querySelector('.like-wrapper .count, .like-lottie .count')?.textContent.trim(),
        id, index, href: href.href, title: caption || (author ? author + '的' : '') + (video ? '视频' : '图文笔记'),
        image: src,
      });
    }
  }

  function buildCards() {
    const items = [...records.values()];
    if (!restoredBatch) items.sort((a, b) => a.index - b.index);
    if (listKey === 'home' && !restoredBatch && (refreshing || softMode || requestedMode)) {
      items.sort((a,b) => Number(recent.has(a.id)) - Number(recent.has(b.id)));
    }
    ordered = items;
  }

  // Keep order and return information in plain data. Mount only the current page.
  function mountPage(notes) {
    const existing = new Map(visibleRows.map(row => [noteKey(row), row]));
    const rows = notes.map(note => {
      const row = existing.get(note.id);
      if (!row || row.querySelector('.cover').href !== note.href) return makeCard(note);
      const title = row.querySelector('.title');
      if (title.textContent !== note.title) {
        title.textContent = note.title;
        row.querySelector('.cover').setAttribute('aria-label',note.title);
      }
      const img = row.querySelector('img');
      if (!img.src && note.image.startsWith('https://')) img.src = note.image;
      return row;
    });
    if (rows.length !== visibleRows.length || rows.some((row,i) => row !== visibleRows[i])) {
      endPreview();
      cards.replaceChildren(...rows);
      visibleRows = rows;
    }
  }

  function clearBatch() {
    ordered = [];
    records.clear();
    visibleRows = [];
    cards.replaceChildren();
  }

  function makeCard(note, preview = false) {
    const row = document.createElement('section');
    row.className = 'note-item';
    if (!preview) {
      row.dataset.noteId = note.id;
      row.toggleAttribute('data-read', read.has(note.id));
    }
    row.innerHTML = '<div><a class="cover"><img loading="lazy" alt=""></a><div class="footer"><a class="title"></a></div></div>';
    const cover = row.querySelector('.cover');
    if (!preview) cover.href = note.href;
    cover.setAttribute('aria-label', note.title);
    if (note.image.startsWith('https://')) cover.firstElementChild.src = note.image;
    const title = row.querySelector('.title');
    if (!preview) title.href = note.href;
    title.textContent = note.title;
    const likes = note.likes && /[0-9]/.test(note.likes) ? note.likes : '';
    if (note.author || likes) {
      const meta = document.createElement('div');
      meta.className = 'xhs-meta';
      if (note.author) {
        const name = document.createElement('span');
        name.textContent = note.author;
        meta.append(name);
      }
      if (likes) {
        const count = document.createElement('small');
        count.textContent = '♡ ' + likes;
        meta.append(count);
      }
      title.after(meta);
    }
    if (note.video) {
      const icon = document.createElement('span');
      icon.className = 'play-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = '<svg viewBox="0 0 12 12"><path d="M4 2.5v7L9 6z"/></svg>';
      cover.append(icon);
    }
    return row;
  }

  // A reload destroys the document. Carry only the visible presentation fields
  // across one navigation, never note links, signed queries or page markup.
  const frameKey = 'xhsPanelTransition';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let outgoing, expiry, entrance;

  function frameRows() {
    if (deck.hidden || prefs.grid || prefs.continuous) return [];
    return visibleRows.slice(0, 8).map(row => records.get(noteKey(row))).filter(Boolean)
      .map(({ title, author, likes, image, video }) => ({
        title, author, likes, video, image: image.split(/[?#]/)[0],
      }));
  }

  function beforeReload() {
    endPreview();
    const rows = frameRows();
    try {
      sessionStorage.removeItem(frameKey);
      if (rows.length) sessionStorage.setItem(frameKey, JSON.stringify({ time: Date.now(), rows }));
    } catch { /* Storage is optional for the visual transition. */ }
    deck.inert = true;
    setTimeout(() => {
      if (!deck.inert) return;
      deck.inert = false;
      sessionStorage.removeItem(frameKey);
      sessionStorage.removeItem(refreshKey);
      sessionStorage.removeItem(recommendKey);
      setRefreshing(false);
      renderPage();
    }, 10000);
    previous.disabled = next.disabled = true;
  }

  function clearFrame() {
    clearTimeout(expiry);
    outgoing?.remove();
    outgoing = null;
  }

  function showFrame(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 8) return;
    clearFrame();
    outgoing = document.createElement('div');
    outgoing.id = 'xhs-outgoing';
    outgoing.inert = true;
    outgoing.setAttribute('aria-hidden', 'true');
    for (const note of rows) {
      const image = /^https:\/\/[a-z0-9.-]+\.xhscdn\.com\/[^?#]*$/i.test(note.image) ? note.image : '';
      outgoing.append(makeCard({ ...note, image }, true));
    }
    document.body.append(outgoing);
    expiry = setTimeout(clearFrame, 10000);
  }

  function restoreFrame() {
    try {
      const frame = JSON.parse(sessionStorage.getItem(frameKey));
      sessionStorage.removeItem(frameKey);
      if ((pendingRefresh || requestedMode) && frame && Math.abs(Date.now() - frame.time) < 10000) {
        showFrame(frame.rows);
      }
    } catch { clearFrame(); }
  }

  function reveal(offset = 0) {
    entrance?.cancel();
    if (!visibleRows.length || reducedMotion.matches || !deck.animate) {
      clearFrame();
      return;
    }
    const old = outgoing;
    const duration = offset ? 155 : 220;
    const easing = 'cubic-bezier(.2,.7,.3,1)';
    const frames = [
      { opacity: offset ? .35 : 0, transform: 'translateY(' + (offset < 0 ? -5 : 5) + 'px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ];
    // Give uncached thumbnails a brief head start while the old frame is visible.
    const pending = visibleRows.slice(0, pageSize).map(row => row.querySelector('img'))
      .filter(img => img?.src && !img.complete && img.decode);
    const animation = entrance = deck.animate(frames, { duration, easing });
    function play() {
      if (animation !== entrance || deck.hidden) return;
      animation.play();
      if (old && outgoing === old) {
        const fade = old.animate([{ opacity: .68 }, { opacity: 0 }], { duration: 145, easing, fill: 'forwards' });
        fade.onfinish = () => { if (old === outgoing) clearFrame(); };
      }
    }
    if (old && pending.length) {
      animation.pause();
      Promise.race([Promise.allSettled(pending.map(img => img.decode())),
        new Promise(resolve => setTimeout(resolve, 100))]).then(play);
    } else play();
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
    if (root.hasAttribute('data-reader-web')) return deck;
    const container = document.querySelector('#mfContainer');
    return container && container.scrollHeight > container.clientHeight + 8
      ? container : document.scrollingElement;
  }

  function hardReload(mode) {
    sessionStorage.setItem(recommendKey, mode);
    beforeReload();
    if (/^\/explore\/?$/.test(location.pathname)) location.reload();
    else location.replace('/explore?m_source=itab');
  }

  function recommend(mode) {
    saveReturn(null);
    sessionStorage.removeItem(batchKey);
    sessionStorage.removeItem(pendingKey);
    // Ask the live discovery stream for a new batch. Keep the old deck visible
    // until new IDs arrive. Fall back to the normal navigation on an exhausted feed.
    if (suspended || streamBatches >= 4 || listKey !== 'home' || !feed?.isConnected || deck.hidden ||
        !/^\/explore\/?$/.test(location.pathname) || prefs.continuous) return hardReload(mode);
    streamBatches++;
    showFrame(frameRows());
    endPreview();
    root.dataset.xhsPanel = mode;
    sessionStorage.setItem('xhsPanelMode', mode);
    excluded = new Set([...records.keys(), ...Array.from(feed.querySelectorAll('.note-item'), noteKey)]);
    clearBatch();
    deck.hidden = true;
    page = homeLoads = 0;
    lastHeight = -1;
    waiting = true;
    restoredBatch = filling = false;
    softMode = mode;
    lastProgress = performance.now();
    softDeadline = lastProgress + 1600;
    collectionDeadline = lastProgress + 4200;
    clearTimeout(loadTimer);
    loadTimer = null;
    renderPage();
  }

  function scheduleCollection(delay = 130) {
    if (!loadTimer && !suspended && !document.hidden) {
      loadTimer = setTimeout(() => { loadTimer = null; renderPage(); }, delay);
    }
  }

  function matchingCount() {
    let n = 0;
    for (const note of records.values()) {
      if (note.video === (root.dataset.xhsPanel === 'video')) n++;
    }
    return n;
  }

  // Discover supplies mixed recommendations. Use its normal lazy loading to
  // fill the selected category, bounded even when the site stops responding.
  function needMoreRecommendations(now) {
    if (restoredBatch || homeLoads >= 3 || now >= collectionDeadline) return false;
    const count = matchingCount();
    if (count >= pageSize * 2) return false;
    const scroller = getScroller();
    if (!scroller || scroller.scrollHeight <= scroller.clientHeight) return false;
    if (lastHeight === scroller.scrollHeight) return now - lastProgress < 1200;
    lastHeight = scroller.scrollHeight;
    homeLoads++;
    lastProgress = now;
    scroller.scrollTop = lastHeight;
    return true;
  }

  // Use the page's own search handler so its router builds the request.
  const onSearchRoute = () => /^\/search_result(?:_ai)?\/?$/.test(location.pathname);
  const searchField = () => document.querySelector('input#search-input, input.search-input, .search-input input, input[placeholder*="搜索"]');
  const pendingKey = 'xhsPanelNextQuery';
  function searchSite(keyword) {
    if (onSearchRoute()) {
      sessionStorage.setItem(pendingKey, JSON.stringify({keyword, time: Date.now()}));
      location.replace('/explore?m_source=itab');
      return true;
    }
    const field = searchField();
    if (!field) return false;
    document.getElementById('xhs-search-hint')?.remove();
    field.value = keyword;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    requestAnimationFrame(() => {
      const button = document.querySelector('.header-container .search-icon, .standard-search-icon, .min-width-search-icon');
      if (button && !onSearchRoute()) button.click();
      else {
        for (const type of ['keydown','keyup']) field.dispatchEvent(new KeyboardEvent(type, {
          key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true,
        }));
      }
    });
    return true;
  }

  // Some versions of the results page omit the site's search control.
  // Retry once via the discovery page, then discard the transient query.
  let pendingQuery;
  try { pendingQuery = JSON.parse(sessionStorage.getItem(pendingKey)); } catch {}
  sessionStorage.removeItem(pendingKey);
  function resumeSearch() {
    if (!pendingQuery || Date.now() - pendingQuery.time > 12000 || !searchField()) return;
    const {keyword} = pendingQuery;
    pendingQuery = null;
    if (typeof keyword !== 'string' || keyword.length > 100) return;
    // Wait for the server-rendered header to be bound to its client handlers.
    setTimeout(() => {
      if (/^\/explore\/?$/.test(location.pathname)) searchSite(keyword);
    }, 900);
  }

  // A guest search may redirect back to /explore before the login dialog appears.
  function checkSearch(finalAttempt = false) {
    if (document.getElementById('xhs-search-hint')) return;
    const login = document.querySelector('.login-container, .login-modal');
    if (!login && !(finalAttempt && root.hasAttribute('data-xhs-list') && !root.hasAttribute('data-reader-web'))) return;
    const hint = document.createElement('div');
    hint.id = 'xhs-search-hint';
    hint.setAttribute('role','status');
    hint.textContent = login ? '请先登录，再点放大镜重试搜索' : '搜索未打开，请稍后重试';
    document.body.append(hint);
    setTimeout(() => hint.remove(), 5000);
  }

  // Apply the site's Note type control. It keeps the current query and reloads results.
  function siteLabel(scope, labels) {
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (!labels.includes(text.data.trim())) continue;
      const el = text.parentElement;
      if (el && !el.closest('#xhs-batch,#xhs-page-bar,.note-item,script,style')) return el;
    }
  }

  function typeOption(mode) {
    const heading = siteLabel(document.body, ['笔记类型']);
    let group = heading?.parentElement;
    for (let level = 0; group && level < 5; level++, group = group.parentElement) {
      const image = siteLabel(group, ['图文']);
      const video = siteLabel(group, ['视频']);
      if (image && video) return mode === 'video' ? video : image;
    }
  }

  let category;
  function searchCategoryReady(now) {
    const state = category;
    if (!state || state.ready) return true;
    if (now < state.next) return false;
    state.next = now + 120;
    const rows = [...document.querySelectorAll('.note-item:has(a.cover)')]
      .filter(row => !row.closest('#exploreFeeds,#xhs-batch,#xhs-outgoing'));
    const signature = rows.map(noteKey).join(',');
    if (state.sent) {
      if (!rows.length) state.cleared = true;
      if (rows.length && (state.cleared || signature !== state.before || !state.first?.isConnected)) {
        state.ready = true;
        return true;
      }
      return false;
    }
    if (!rows.length && now < state.start + 1600) return false;
    const option = typeOption(state.mode);
    if (!option) {
      const toggle = siteLabel(document.body, ['筛选','已筛选']);
      if (!toggle || state.opened) return false;
      state.opened = true;
      toggle.click();
      return false;
    }
    state.before = signature;
    state.first = rows[0];
    state.sent = true;
    collectionDeadline = now + 9000;
    option.click();
    const close = siteLabel(document.body, ['收起']);
    if (close && close.closest('[class*="filter"]')) close.click();
    return false;
  }

  let renderedLocation;
  function renderPage() {
    if (suspended) return;
    renderedLocation = location.href;
    syncDetail();
    const searchRoute = onSearchRoute();
    if (pendingQuery && document.readyState === 'complete' && document.querySelector('#exploreFeeds .note-item')) resumeSearch();
    const currentFeed = searchRoute ? document.body : document.querySelector('#exploreFeeds');
    const onListRoute = searchRoute || /^\/explore\/?$/.test(location.pathname);
    const detailOpen = document.querySelector('#noteContainer, .note-detail-mask, .login-container, .login-modal, .captcha-container');
    const onList = onListRoute && currentFeed && !detailOpen;
    root.toggleAttribute('data-reader-web', searchRoute && onList);
    if (onList) {
      const mode = root.dataset.xhsPanel;
      const key = searchRoute ? 'search:' + mode + ':' + new URLSearchParams(location.search).get('keyword') : 'home';
      if (key !== listKey) {
        if (listKey && !deck.hidden) showFrame(frameRows());
        listKey = key;
        filling = false;
        softMode = excluded = null;
        const start = performance.now();
        category = searchRoute ? { mode, start, next: start + 260 } : null;
        delete deck.dataset.categoryError;
        if (returnTarget && (returnTarget.listKey || 'home') !== key) saveReturn(null);
        clearTimeout(loadTimer);
        loadTimer = null;
        feed = null;
        page = 0;
        waiting = restoredBatch = false;
        clearBatch();
        deck.hidden = true;
        deck.scrollTop = 0;
      }
    } else {
      root.removeAttribute('data-xhs-collecting');
      root.removeAttribute('data-xhs-filling');
      filling = false;
    }
    if(!onList && !deck.hidden) deck.hidden=true;
    if(onList && !waiting && ordered.length && deck.hidden) deck.hidden=false;
    root.toggleAttribute('data-xhs-list', onList);
    if (!onList) {
      if (detailOpen || !onListRoute) {
        entrance?.cancel();
        clearFrame();
      }
      if (returnTarget && !returnTarget.away && (!onListRoute || detailOpen)) {
        saveReturn({ ...returnTarget, away: true });
      }
      return;
    }
    if (currentFeed !== feed) {
      feed = currentFeed;
      if (searchRoute) document.body.append(deck);
      else feed.after(deck);
      // The site may remount its virtual list on return. Keep the current batch until refresh.
      if (!ordered.length && !waiting) {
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
    root.toggleAttribute('data-xhs-collecting', waiting || filling);
    let fresh = false;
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
      const categoryReady = restoredBatch || searchCategoryReady(now);
      if (categoryReady && !restoredBatch) collectRows(feed);
      if (!categoryReady && now >= collectionDeadline) {
        deck.dataset.categoryError = category.sent ? '未收到新的分类结果，请刷新重试' : '未找到笔记类型筛选，请刷新重试';
      }
      if (records.size > before) lastProgress = now;
      const available = matchingCount();
      const ready = available >= pageSize && categoryReady;
      if (!restoredBatch && !ready && now < collectionDeadline) {
        if (softMode && now >= softDeadline && !available) {
          const mode = softMode;
          softMode = null;
          waiting = false;
          clearTimeout(loadTimer);
          return hardReload(mode);
        }
        const more = !searchRoute && needMoreRecommendations(now);
        if (!categoryReady || !records.size || more || (softMode && !available) || now - lastProgress < 220) {
          previous.disabled = next.disabled = true;
          if (indicator.textContent !== '…') indicator.textContent = '…';
          if (count.textContent) count.textContent = '';
          scheduleCollection();
          return;
        }
      }
      clearTimeout(loadTimer);
      loadTimer = null;
      waiting = false;
      fresh = !restoredBatch;
      buildCards();
      deck.hidden = false;
      filling = fresh && ready && !prefs.continuous && !prefs.grid;
      softMode = null;
      if (filling) {
        collectionDeadline = now + 2200;
        scheduleCollection(180);
      }
      if (refreshing) {
        sessionStorage.removeItem(refreshKey);
        setRefreshing(false);
        bar.dataset.refreshResult = records.size ? '刷新成功' : '刷新失败，请重试';
        if (!records.size) showFeedback(bar.dataset.refreshResult);
      }
    }
    if (filling && !fresh && !document.hidden) {
      const now = performance.now();
      const size = records.size;
      collectRows(feed);
      if (records.size !== size) lastProgress = now;
      if (records.size > size) ordered.push(...Array.from(records.values()).slice(size));
      const more = !searchRoute && matchingCount() < pageSize * 2 && needMoreRecommendations(now);
      filling = now < collectionDeadline && (more || now - lastProgress < 360);
      if (filling) scheduleCollection(180);
    }
    root.toggleAttribute('data-xhs-filling', filling && !searchRoute);
    root.toggleAttribute('data-xhs-collecting', filling && !searchRoute);
    if (!filling && !searchRoute && homeLoads) {
      getScroller().scrollTop = 0;
      homeLoads = 0;
      excluded = null;
    }
    if (searchRoute && !records.size && searchCategoryReady(performance.now())) {
      delete deck.dataset.categoryError;
      collectRows(feed);
      if (records.size) buildCards();
    }
    if (pendingQuery && !searchRoute) resumeSearch();
    const mode = root.dataset.xhsPanel;
    const matching = ordered.filter(note => mode === 'all' || note.video === (mode === 'video'));
    deck.toggleAttribute('data-empty',matching.length===0);
    const pages = Math.ceil(matching.length / pageSize);
    let targetIndex = -1;
    if (returnTarget?.away && returnTarget.mode === mode && !openingNote && !document.hidden) {
      targetIndex = matching.findIndex(note => note.id === returnTarget.id);
      page = targetIndex >= 0 ? Math.floor(targetIndex / pageSize) : returnTarget.page;
      saveReturn(null);
    }
    page = Math.max(0, Math.min(page, pages - 1));
    mountPage(prefs.continuous ? matching : matching.slice(page * pageSize, (page + 1) * pageSize));
    rememberPage();
    if (fresh) reveal();
    if (targetIndex >= 0) {
      if (!fresh) reveal(-1);
      highlightedRow?.removeAttribute('data-xhs-returned');
      clearTimeout(clearHighlight);
      const row = visibleRows[prefs.continuous ? targetIndex : targetIndex % pageSize];
      highlightedRow = row;
      row.setAttribute('data-xhs-returned', '');
      row.scrollIntoView({ block: 'nearest' });
      clearHighlight = setTimeout(() => row.removeAttribute('data-xhs-returned'), 2400);
    }
    const pageLabel = prefs.continuous ? '共 '+matching.length+' 条' : pages ? `${page + 1} / ${pages}` : '0 / 0';
    if (indicator.textContent !== pageLabel) indicator.textContent = pageLabel;
    const batchLabel = matching.length + ' 条';
    if (count.textContent !== batchLabel) count.textContent = batchLabel;
    count.title = `当前筛选 ${matching.length} 条，每页 ${pageSize} 条`;
    previous.disabled = page === 0;
    next.disabled = page >= pages - 1;
    bar.dataset.batch = String(records.size);
  }

  function turnPage(offset, fromBottom = false) {
    page += offset;
    renderPage();
    reveal(offset);
    const scroller = getScroller();
    scroller.scrollTop = fromBottom ? scroller.scrollHeight : 0;
  }

  let swipeUntil = 0, swipeDistance = 0, swipeHandled = false;
  let photoUntil = 0, photoDistance = 0, photoTurned = false;
  function slidePhoto(event) {
    const area = event.target.closest?.('#noteContainer .media-container,.preview-modal');
    if (!area || area.querySelector('video') || event.target.closest('.xhs-read-image')) return false;
    const slider = area.querySelector('.swiper,.swiper-container')?.swiper;
    const forward = event.deltaX > 0;
    const button = area.querySelector(forward
      ? '.arrow-right,.swiper-button-next,[aria-label="下一张"]'
      : '.arrow-left,.swiper-button-prev,[aria-label="上一张"]');
    const method = forward ? 'slideNext' : 'slidePrev';
    if (!button && typeof slider?.[method] !== 'function') return false;
    event.preventDefault();
    event.stopImmediatePropagation();
    const now = performance.now();
    if (now > photoUntil) { photoDistance = 0; photoTurned = false; }
    photoUntil = now + 230;
    photoDistance += event.deltaX;
    if (!photoTurned && Math.abs(photoDistance) >= 55) {
      photoTurned = true;
      if (button) button.click();
      else slider[method]();
    }
    return true;
  }
  let wheelUntil = 0;
  let wheelUsed = false;
  let wheelDirection = 0;
  function turnAtBoundary() {
    if(suspended || prefs.continuous || !root.hasAttribute('data-xhs-list'))return false;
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
    if (event.defaultPrevented || event.ctrlKey || event.shiftKey || event.metaKey || suspended || popup || event.target.closest?.(editable)) return;
    if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
      if (!event.deltaX || Math.abs(event.deltaX) < 1.55 * Math.abs(event.deltaY)) return;
      if (slidePhoto(event) || event.target.closest?.('.preview-modal,.media-container,.swiper,video')) return;
      const list = root.hasAttribute('data-xhs-list') && !prefs.continuous;
      if (!list && !readingDetail) return;
      const now = performance.now();
      if (now > swipeUntil) { swipeDistance = 0; swipeHandled = false; }
      swipeUntil = now + 230;
      swipeDistance += event.deltaX;
      if (list || event.deltaX < 0) event.preventDefault();
      if (!swipeHandled && Math.abs(swipeDistance) >= 65) {
        swipeHandled = true;
        if (list) (swipeDistance > 0 ? next : previous).click();
        else if (swipeDistance < 0) goBack();
      }
      return;
    }
    if (!root.hasAttribute('data-xhs-list') || (performance.now() < swipeUntil && swipeHandled)) return;
    const now = performance.now();
    const direction = Math.sign(event.deltaY);
    if (now > wheelUntil) wheelUsed = false;
    wheelDirection = direction;
    wheelUntil = now + 180;
    if (turnAtBoundary()) event.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener('scroll', turnAtBoundary, true);

  previous.addEventListener('click', () => turnPage(-1));
  next.addEventListener('click', () => turnPage(1));
  refresh.addEventListener('click', () => {
    saveReturn(null);
    sessionStorage.removeItem(batchKey);
    delete bar.dataset.refreshResult;
    sessionStorage.setItem(refreshKey, '1');
    setRefreshing(true);
    if (listKey === 'home') return recommend(root.dataset.xhsPanel);
    beforeReload();
    location.reload();
  });
  setRefreshing(pendingRefresh);

  function setAppearance(mode, theme, options = prefs) {
    if (selectedTheme !== theme || root.dataset.xhsPanel !== mode) {
      try {
        sessionStorage.setItem('xhsPanelTheme', theme);
        sessionStorage.setItem('xhsPanelMode', mode);
      } catch { /* Native settings will still be applied after page load. */ }
    }
    selectedTheme=theme;
    if(root.dataset.xhsPanel!==mode || prefs.grid!==options.grid || prefs.continuous!==options.continuous){
      page=0;deck.scrollTop=0;
    }
    prefs=options;
    pageSize=prefs.grid?4:(prefs.density || 5);
    root.style.setProperty('--rows',String(pageSize));
    root.style.setProperty('--reader-font',(prefs.font || 14)+'px');
    root.toggleAttribute('data-grid',!!prefs.grid);
    root.toggleAttribute('data-stream',!!prefs.continuous);
    cards.style.display=prefs.grid && prefs.continuous?'block':'contents';
    root.toggleAttribute('data-compact',pageSize>5 || prefs.font>16);
    root.setAttribute('data-xhs-panel', mode);
    root.setAttribute('data-xhs-theme', theme==='system'?(systemDark.matches?'dark':'light'):theme);
    renderPage();
  }

  const editable = 'input,textarea,select,[contenteditable]:not([contenteditable=false])';
  function busy() {
    return !!document.activeElement?.closest(editable) ||
      [...document.querySelectorAll('#noteContainer video,.note-detail-mask video')]
        .some(v => !v.paused && !v.ended && !v.error);
  }

  let readingDetail, readingId, savedTop, restoreTimer;
  function savePosition() {
    if (readingId && savedTop != null) remember(read, readKey, readingId, savedTop, 80);
    savedTop = null;
  }
  function syncDetail() {
    const detail = document.querySelector('#noteContainer');
    if (detail === readingDetail) return;
    savePosition();
    clearTimeout(restoreTimer);
    readingDetail = detail;
    readingId = detail && (returnTarget?.id || location.pathname.split('/').pop());
    if (!detail) return;
    const top = read.get(readingId);
    if (!top) return;
    // Comments may arrive after the body. Stop restoring as soon as the user scrolls.
    let attempts = 0;
    function restore() {
      if (!detail.isConnected || suspended || savedTop != null) return;
      const scroller = [detail.querySelector('.note-scroller'),detail.querySelector('.interaction-container'),detail]
        .find(el => el && el.scrollHeight > el.clientHeight + 1 && !['visible','hidden'].includes(getComputedStyle(el).overflowY));
      if ((!scroller || scroller.scrollHeight - scroller.clientHeight < top) && ++attempts < 6) {
        restoreTimer = setTimeout(restore, 180);
      } else if (scroller) scroller.scrollTop = top;
    }
    restoreTimer = setTimeout(restore, 110);
  }
  document.addEventListener('scroll', e => {
    if (readingDetail && readingDetail.contains(e.target) && e.target.matches('#noteContainer,.note-scroller,.interaction-container')) {
      clearTimeout(restoreTimer);
      savedTop = Math.round(e.target.scrollTop);
    }
  }, true);
  window.addEventListener('pagehide',savePosition);

  let interrupted;
  function canUnload() {
    return suspended && (listKey === 'home' || (!listKey && document.querySelector('#exploreFeeds'))) &&
      page === 0 && !openingNote &&
      !refreshing && !pendingQuery && !downloadButton && !readingDetail && !imageViewer &&
      !returnTarget && !busy() && /^\/explore\/?$/.test(location.pathname) &&
      !document.querySelector('#noteContainer,.note-detail-mask,.login-container,.login-modal,.captcha-container,.preview-modal') &&
      ![...document.querySelectorAll('textarea,[contenteditable=true]')].some(el => (el.value || el.textContent).trim());
  }
  function pause(){
    dismissMenu();
    if (window.xhsNativeGlass && !suspended) {
      suspended = true;
      root.setAttribute('data-xhs-sleep','');
      observer.disconnect();
      clearTimeout(loadTimer);
      loadTimer = null;
      pausedAt = performance.now();
      savePosition();
    }
    endPreview();
    for(const v of document.querySelectorAll('video')){
      if(!v.paused && !v.ended && !v.closest('#exploreFeeds,#xhs-batch'))interrupted=v;
      v.pause();
    }
  }
  function resume(){
    if (suspended) {
      suspended = false;
      root.removeAttribute('data-xhs-sleep');
      watch();
      if (pausedAt != null) {
        const hiddenFor = performance.now() - pausedAt;
        if (softMode) softDeadline += hiddenFor;
        if (filling) {
          lastProgress += hiddenFor;
          collectionDeadline += hiddenFor;
        }
        if (!waiting) pausedAt = null;
      }
      renderPage();
      syncImageReader();
    }
    const v=interrupted;interrupted=null;
    if ((prefs.resume || window.xhsNativeGlass) && v?.isConnected && !v.ended && !document.hidden) v.play().catch(()=>{});
  }

  function mediaTools(parent){
    const tools=document.createElement('div');
    tools.className='xhs-media-tools';
    parent.append(tools);
    let timer;
    function reveal(){
      clearTimeout(timer);tools.classList.remove('quiet');
      timer=setTimeout(()=>tools.classList.add('quiet'),2300);
    }
    parent.addEventListener('pointermove',reveal);
    reveal();
    return (title,handler)=>{
      const button=document.createElement('button');button.type='button';button.textContent=title;
      button.onclick=async e=>{
        e.stopPropagation();
        try{await handler(button);}catch{button.textContent='暂不可用';setTimeout(()=>button.textContent=title,1700);}
      };
      tools.append(button);
      return button;
    };
  }
  // Each macOS account has an isolated WebKit data store. Only remember
  // changes made during interaction with the player, never autoplay muting.
  const audioKey = 'xhsPanelAudio';
  let audioSettings, playerInputUntil = 0;
  if (window.xhsNativeGlass) {
    try {
      const saved = JSON.parse(localStorage.getItem(audioKey));
      if (typeof saved?.muted === 'boolean' && Number.isFinite(saved.volume) &&
          saved.volume >= 0 && saved.volume <= 1) audioSettings = saved;
    } catch {}
  }
  function rememberAudio(v) {
    if (!window.xhsNativeGlass) return;
    audioSettings = { muted:v.muted, volume:v.volume };
    try { localStorage.setItem(audioKey, JSON.stringify(audioSettings)); } catch {}
  }
  function playerInput(e) {
    if (e.target.closest?.('.media-container')?.querySelector('video')) playerInputUntil = performance.now() + 900;
  }
  document.addEventListener('pointerdown', playerInput, true);
  document.addEventListener('pointerup', playerInput, true);

  function playerKey(e, key) {
    if (!readingDetail || imageViewer || popup || e.target.closest?.('button,a,[role=button],[role=slider]')) return;
    if (![' ', 'arrowleft','arrowright','arrowup','arrowdown','m'].includes(key)) return;
    const videos = [...readingDetail.querySelectorAll('.media-container video')];
    const v = videos.find(v => !v.paused && !v.ended) || videos.find(v => v.getClientRects().length);
    if (!v) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (key === ' ') {
      if (!e.repeat) v.paused ? v.play().catch(() => {}) : v.pause();
    } else if (key === 'arrowleft' || key === 'arrowright') {
      if (Number.isFinite(v.duration)) v.currentTime = Math.max(0,Math.min(v.duration,v.currentTime + (key === 'arrowright' ? 5 : -5)));
    } else {
      if (key === 'm') {
        if (e.repeat) return;
        v.muted = !v.muted;
      } else {
        v.volume = Math.max(0,Math.min(1, Math.round(v.volume * 100 + (key === 'arrowup' ? 5 : -5)) / 100));
        v.muted = !v.volume;
      }
      rememberAudio(v);
    }
  }
  document.addEventListener('dblclick', event => {
    const v = event.target.closest?.('video');
    if (!v || !readingDetail?.contains(v) || suspended || imageViewer) return;
    const doc = v.ownerDocument;
    if (!doc.fullscreenElement && !v.requestFullscreen && !v.webkitEnterFullscreen) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (doc.fullscreenElement) doc.exitFullscreen().catch(() => {});
    else if (v.webkitDisplayingFullscreen) v.webkitExitFullscreen();
    else if (v.requestFullscreen) v.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
    else v.webkitEnterFullscreen();
  }, true);

  const initialized=new WeakSet();
  function prepareVideo(v){
    const parent=v.closest('#noteContainer .media-container,.note-detail-mask .media-container');
    if(!parent || initialized.has(v))return;
    initialized.add(v);
    if (v.preload === 'none') v.preload = 'metadata';
    v.playsInline = true;
    const muted = audioSettings?.muted ?? prefs.muted;
    if (typeof muted === 'boolean') v.muted = muted;
    if (audioSettings || prefs.volume != null) v.volume = audioSettings?.volume ?? prefs.volume / 100;
    v.addEventListener('volumechange', () => {
      if (v.isConnected && !suspended && performance.now() < playerInputUntil) rememberAudio(v);
    });
    if(prefs.speed)v.playbackRate=prefs.speed;
    parent.querySelector('.xhs-media-tools')?.remove();
    const add=mediaTools(parent);
    let pip = !!v.requestPictureInPicture;
    try { pip ||= v.webkitSupportsPresentationMode?.('picture-in-picture'); } catch {}
    if(pip){
      add('画中画',()=>v.requestPictureInPicture?v.requestPictureInPicture():v.webkitSetPresentationMode('picture-in-picture'));
    }
    let timer;
    const retry = add('重试', async () => {
      const position = v.currentTime;
      if (position > 0) v.addEventListener('loadedmetadata', () => {
        if (position < v.duration) v.currentTime = position;
      }, { once:true });
      v.load();
      await v.play();
    });
    function failed() {
      clearTimeout(timer);
      if (!v.isConnected || suspended) return;
      retry.hidden = false;
      retry.parentElement?.classList.add('needs-retry');
    }
    function ready() {
      clearTimeout(timer);
      retry.hidden = true;
      retry.parentElement?.classList.remove('needs-retry');
    }
    function stalled() {
      clearTimeout(timer);
      if (!suspended && !v.paused) timer = setTimeout(failed, 6500);
    }
    ready();
    v.addEventListener('error',failed);
    v.addEventListener('waiting',stalled);
    v.addEventListener('play',()=>{if(v.readyState < 2)stalled();});
    v.addEventListener('playing',ready);
    v.addEventListener('canplay',ready);
    v.addEventListener('pause',()=>clearTimeout(timer));
    if (v.error) failed();
    else if (v.readyState < 2) stalled();
  }
  document.addEventListener('loadstart',e=>{if(e.target.tagName==='VIDEO')prepareVideo(e.target);},true);
  document.addEventListener('loadedmetadata',e=>{if(e.target.tagName==='VIDEO')prepareVideo(e.target);},true);

  let downloadButton,downloadTimer;
  function downloadDone(success){
    if(!downloadButton)return;
    clearTimeout(downloadTimer);
    const button=downloadButton;
    downloadButton=null;
    button.disabled=false;
    button.textContent=success?'已保存至下载':'保存失败';
    button.parentElement?.classList.remove('quiet');
    setTimeout(()=>button.textContent='保存图片',2000);
  }
  let imageViewer;
  let imageReader;
  let readImage;
  let fitButton;
  let loadedPreview = '';

  async function imageBlob(src) {
    if (!src) throw Error();
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    try {
      canvas.getContext('2d').drawImage(img,0,0);
      return await new Promise((resolve,reject) =>
        canvas.toBlob(b => b ? resolve(b) : reject(Error()),'image/png'));
    } finally { canvas.width = canvas.height = 0; }
  }

  async function copyImage(src,b) {
    await navigator.clipboard.write([new ClipboardItem({'image/png':imageBlob(src)})]);
    b.textContent = '已复制';
    setTimeout(() => b.textContent = '复制图片',1400);
  }
  async function saveImage(src,b) {
    if (downloadButton) return;
    // Preserve the served file and avoid decoding a large canvas when possible.
    const formats = new Map([['image/jpeg','jpg'],['image/png','png'],['image/webp','webp'],
      ['image/gif','gif'],['image/avif','avif']]);
    let blob;
    try {
      const response = await fetch(src,{credentials:'omit',cache:'force-cache'});
      if (response.ok && formats.has(response.headers.get('content-type')?.split(';')[0])) blob = await response.blob();
    } catch {}
    if (!blob?.size || !formats.has(blob.type)) blob = await imageBlob(src);
    if (downloadButton) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '小红薯-' + Date.now() + '.' + formats.get(blob.type);
    if (window.xhsNativeGlass) {
      downloadButton = b;
      b.disabled = true;
      b.textContent = '保存中…';
      downloadTimer = setTimeout(() => downloadDone(false),15000);
    }
    a.click();
    setTimeout(() => URL.revokeObjectURL(url),30000);
  }

  let popup;
  function dismissMenu() {
    popup?.remove();
    popup = null;
  }
  document.addEventListener('pointerdown', e => {
    if (popup && !popup.contains(e.target)) dismissMenu();
  },true);
  window.addEventListener('blur',dismissMenu);
  function imageMenu(event,src,id) {
    dismissMenu();
    const menu = popup = document.createElement('div');
    menu.id = 'xhs-image-menu';
    menu.onkeydown = e => {
      if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const items = [...menu.querySelectorAll('button:not(:disabled)')];
      const index = items.indexOf(document.activeElement);
      items[(index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    };
    menu.setAttribute('role','menu');
    function add(label,handler) {
      const button = document.createElement('button');
      button.textContent = label;
      button.type = 'button';
      button.setAttribute('role','menuitem');
      button.onclick = async e => {
        e.stopPropagation();
        button.disabled = true;
        try { await handler(button); }
        catch { button.textContent = '操作失败'; }
        setTimeout(() => { if (popup === menu) dismissMenu(); },650);
      };
      menu.append(button);
    }
    add('复制图片', b => copyImage(src,b));
    add('保存图片', b => saveImage(src,b));
    if (/^[a-f0-9]{24}$/i.test(id)) {
      add('复制笔记链接', async button => {
        try {
          await navigator.clipboard.writeText('https://www.xiaohongshu.com/explore/' + id);
          button.textContent = '已复制';
        } catch { dismissMenu(); nativeMenu(id); }
      });
      // Only the local toolbar can launch an external browser.
      add('在浏览器打开…', () => { dismissMenu(); nativeMenu(id); });
    }
    document.body.append(menu);
    menu.firstElementChild.focus({preventScroll:true});
    menu.style.left = Math.max(4, Math.min(innerWidth - menu.offsetWidth - 4,event.clientX)) + 'px';
    menu.style.top = Math.max(4, Math.min(innerHeight - menu.offsetHeight - 4,event.clientY)) + 'px';
  }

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
      const add=mediaTools(modal);
      add('复制图片', b => copyImage(loadedPreview,b));
      add('保存图片', b => saveImage(loadedPreview,b));
      let zoom=1;
      function scale(value){
        if(imageReader.hidden)toggleImageReader();
        zoom=Math.max(1,Math.min(4,value));readImage.style.width=zoom*100+'%';
      }
      imageReader.addEventListener('wheel',e=>{
        if(!e.ctrlKey)return;
        e.preventDefault();scale(zoom*Math.exp(-e.deltaY*.01));
      },{passive:false});
      let base=1;
      modal.addEventListener('gesturestart',e=>{e.preventDefault();base=zoom;});
      modal.addEventListener('gesturechange',e=>{e.preventDefault();scale(base*e.scale);});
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
    if (target.tagName !== 'VIDEO') return;
    prepareVideo(target);
    if (!suspended && target.closest('#noteContainer,.note-detail-mask')) {
      for (const other of document.querySelectorAll('#noteContainer video,.note-detail-mask video')) {
        if (other !== target && !other.paused) other.pause();
      }
    }
    if (suspended || document.hidden || target.closest('#exploreFeeds, #xhs-batch')) {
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


    endPreview();
    const original = [...feed.querySelectorAll('.note-item')].find(note => !deck.contains(note) && noteKey(note) === id);
    const originalLink = original?.querySelector('a.cover');
    openingNote = !originalLink;
    saveReturn({ id, page, listKey, mode: root.dataset.xhsPanel, viaLink: openingNote, away: openingNote });
    row.setAttribute('data-read', '');
    remember(read, readKey, id, read.get(id) || 0, 80);
    try { sessionStorage.setItem(batchKey, JSON.stringify(ordered)); } catch {}
    if (originalLink) originalLink.click();
    else location.assign(records.get(id).href);
  }, true);
  window.addEventListener('pagehide', () => {
    if (returnTarget && !returnTarget.away) saveReturn({ ...returnTarget, away: true });
  });

  (document.head || root).append(style);
  document.body.append(bar);
  restoreFrame();
  let renderQueued = false;
  const observer = new MutationObserver(changes => {
    if (suspended || document.hidden) return;
    if (renderedLocation !== location.href || (readingDetail && !readingDetail.isConnected) ||
        (!readingDetail && !deck.hidden && document.querySelector('#noteContainer'))) {
      renderPage();
      return;
    }
    if (renderQueued) return;
    // Ignore player progress and comment counters; only structural changes to
    // media/preview need work while a detail view remains mounted.
    if (readingDetail?.isConnected && !imageViewer && changes.every(change =>
      readingDetail.contains(change.target) && !change.target.closest?.('.preview-modal') &&
      !Array.from(change.addedNodes).some(node => node.matches?.('.preview-modal')))) return;
    if (!changes.some(c => !deck.contains(c.target) && !bar.contains(c.target) &&
      (c.type === 'childList' || imageViewer || filling || waiting))) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      if (suspended || document.hidden) return;
      if (!readingDetail?.isConnected &&
          (waiting || filling || deck.hidden || !feed?.isConnected || onSearchRoute() !== (feed === document.body) ||
           document.querySelector('.login-container,.login-modal,.captcha-container,.note-detail-mask'))) renderPage();
      if (imageViewer || document.querySelector('.preview-modal')) syncImageReader();
    });
  });
  function watch(){
    observer.observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['src','srcset']});
  }
  window.addEventListener('pagehide',e=>{if(!e.persisted)observer.disconnect();});
  watch();
  window.addEventListener('popstate', renderPage);
  window.addEventListener('pageshow', () => {
    openingNote = false;
    deck.inert = false;
    renderPage();
  });
  document.addEventListener('visibilitychange', renderPage);
  // Only use the signed-in viewer, never a note author or a visited profile.
  let profileLookup;
  function accountName() {
    const viewer = window.__INITIAL_STATE__?.user;
    const info = viewer?.userInfo;
    const selfLink = [...document.querySelectorAll('a[href*="/user/profile/"]')].find(link =>
      !link.closest('.note-item, #noteContainer, .comment-item') &&
      (link.closest('.side-bar, .bottom-menu, .bottom-menu-component, .bottom-navigation, .bottom-nav, .header-container') ||
       /^(我|我的|个人主页)$/.test(link.textContent.trim())));
    const direct = info?.nickname || info?.nickName || info?.basicInfo?.nickname ||
      selfLink?.querySelector('.name,.nickname')?.textContent;
    if (typeof direct === 'string' && direct.trim() && !/^(我|头像|我的|登录|用户头像)$/.test(direct.trim())) return direct.trim();
    const id = selfLink?.pathname.match(/^\/user\/profile\/([a-f0-9]{24})/i)?.[1] || info?.userId;
    if (!id || !/^[a-f0-9]{24}$/i.test(id)) return null;
    if (profileLookup?.id === id) return profileLookup.name;
    const request = profileLookup = {id, name:null};
    fetch('/user/profile/' + id, {credentials:'same-origin', redirect:'error'})
      .then(response => response.ok ? response.text() : '')
      .then(html => {
        if (!html) return;
        const page = new DOMParser().parseFromString(html,'text/html');
        request.name = page.querySelector('.user-info .user-name, .user .user-name')?.textContent?.trim() ||
          page.title.match(/^(.+?)\s*-\s*小红书$/)?.[1]?.trim() || null;
      }).catch(()=>{});
    return null;
  }

  function goBack() {
    const close = document.querySelector('.preview-modal .close-icon-wrapper') ||
      document.querySelector('.note-detail-mask .close-box,#noteContainer .close-box');
    if (close) close.click();
    else if (readingDetail || returnTarget?.away) history.back();
  }
  function refreshPage() {
    if (suspended || refreshing || waiting) return;
    if (root.hasAttribute('data-xhs-list')) refresh.click();
    else if (readingDetail) location.reload();
  }
  function nativeMenu(request) {
    window.open('https://www.xiaohongshu.com/__xiaoshu__/' + request, '_blank');
  }
  document.addEventListener('contextmenu', event => {
    if (!window.xhsNativeGlass || event.target.closest(editable)) return;
    const row = event.target.closest('#xhs-batch .note-item');
    const image = event.target.closest('.preview-modal img,#noteContainer .media-container img,#xhs-batch .cover img');
    if (!image && !row && window.getSelection()?.toString()) return;
    if (row) window.getSelection()?.removeAllRanges();
    const id = row ? row.querySelector('a.cover')?.pathname.split('/').filter(Boolean).at(-1) : readingId;
    if (image && image.src) {
      event.preventDefault();
      event.stopImmediatePropagation();
      imageMenu(event,image.currentSrc || image.src,id);
    } else if (/^[a-f0-9]{24}$/i.test(id)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      nativeMenu(id);
    }
  },true);
  window.xhsPanel = { accountName, setAppearance, pause, resume, busy, canUnload, refreshPage, downloadDone, recommend, searchSite, checkSearch };
  document.addEventListener('keydown',e=>{
    if (e.isComposing || e.altKey || e.shiftKey || suspended) return;
    const key = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && window.xhsNativeGlass && ['f','r'].includes(key)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) key === 'f' ? nativeMenu('search') : refreshPage();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.target.closest?.(editable)) return;
    playerKey(e, key);
    if (e.defaultPrevented) return;
    if (e.key === 'Escape' && (readingDetail || imageViewer || popup)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (popup) dismissMenu(); else goBack();
      return;
    }
    if(root.hasAttribute('data-xhs-list')&&!prefs.continuous&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();(e.key==='ArrowLeft'?previous:next).click();
    }
  }, true);
  const initialMode = requestedMode || sessionStorage.getItem('xhsPanelMode');
  const initialTheme = sessionStorage.getItem('xhsPanelTheme') || window.xhsInitialTheme;
  setAppearance(initialMode === 'video' ? 'video' : 'image',
    ['dark', 'light', 'system'].includes(initialTheme) ? initialTheme : 'system');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initXhsPanel, { once: true });
} else {
  initXhsPanel();
}
