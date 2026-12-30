// Run before the site selects its player. WKWebView can block in
// AudioVideoRendererRemote::addTrack during MSE track teardown.
// Let the site's normal HTML video fallback choose a direct stream.
window.xhsNativeGlass = true;
if (window === window.top && /(^|\.)(xiaohongshu|rednote)\.com$/.test(location.hostname)) {
  for (const name of ['MediaSource', 'ManagedMediaSource', 'WebKitMediaSource']) {
    Reflect.deleteProperty(window, name);
  }
}

// The site's hidden discovery stream runs a continuous animation loop. Coalesce
// callbacks on a settled text list only. Preserve the native frame clock during
// input, navigation, loading, photo gestures and video playback.
if (window === window.top && /(^|\.)(xiaohongshu|rednote)\.com$/.test(location.hostname)) {
  const frame = requestAnimationFrame.bind(window);
  const cancel = cancelAnimationFrame.bind(window);
  const deferred = new Map();
  let timer, serial = 0, activeUntil = 0;
  function flush() {
    clearTimeout(timer);
    timer = undefined;
    for (const [id, entry] of deferred) {
      if (entry.frame != null) continue;
      entry.frame = frame(time => {
        deferred.delete(id);
        entry.callback(time);
      });
    }
  }
  function interact() {
    activeUntil = performance.now() + 450;
    if (timer != null) flush();
  }
  for (const name of ['pointerdown','keydown','wheel','popstate','pageshow']) {
    window.addEventListener(name,interact,{capture:true,passive:true});
  }
  window.requestAnimationFrame = callback => {
    const root = document.documentElement;
    if (typeof callback !== 'function' || !root?.hasAttribute('data-xhs-list') ||
        root.hasAttribute('data-xhs-collecting') || performance.now() < activeUntil) return frame(callback);
    const id = --serial;
    deferred.set(id,{callback});
    timer ??= setTimeout(flush, 250);
    return id;
  };
  window.cancelAnimationFrame = id => {
    const entry = deferred.get(id);
    if (!entry) return cancel(id);
    if (entry.frame != null) cancel(entry.frame);
    deferred.delete(id);
    if (!deferred.size) {clearTimeout(timer);timer = undefined;}
  };
}
