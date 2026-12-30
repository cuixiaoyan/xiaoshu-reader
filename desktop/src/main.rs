#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod desktop;
use desktop::Options;
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant},
};
use tauri::{
    webview::{NewWindowResponse, WebviewBuilder},
    window::{Monitor, WindowBuilder},
    AppHandle, LogicalPosition, LogicalSize, Manager, PhysicalPosition, PhysicalSize, State, Url,
    Webview, WebviewUrl, Window,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[cfg(target_os = "macos")]
const FEED: &str = concat!(
    include_str!("macos-reader.js"),
    "\n",
    include_str!("../../Feed.js")
);
#[cfg(not(target_os = "macos"))]
const FEED: &str = include_str!("../../Feed.js");
const DISCOVER: &str = "https://www.xiaohongshu.com/explore?m_source=itab";
const SHORTCUTS: [&str; 2] = ["Ctrl+Alt+X", "Ctrl+Alt+Shift+X"];
const TOOLBAR: f64 = 44.0;
const GRIP: f64 = 12.0;
const SIDE_GRIP: f64 = 14.0;

const MIN_WIDTH: f64 = 320.0;
const MIN_HEIGHT: f64 = 455.0;
type UiResult<T = ()> = Result<T, String>;

#[derive(Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Preferences {
    options: Options,
    profile: u32,
    profiles: Vec<u32>,
    theme: String,
    side: String,
    collapse_delay: u64,
    hotkey: String,
    width: f64,
    height: f64,
    offset: f64,
    monitor: Option<String>,
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            options: Options::default(),
            profile: 0,
            profiles: vec![],
            theme: "light".into(),
            side: "right".into(),
            collapse_delay: 110,
            hotkey: SHORTCUTS[0].into(),
            width: MIN_WIDTH,
            height: MIN_HEIGHT,
            offset: 48.0,
            monitor: None,
        }
    }
}

impl Preferences {
    fn next_profile(&self) -> UiResult<u32> {
        (0..=u32::MAX)
            .find(|id| !self.profiles.contains(id))
            .ok_or_else(|| "无法添加账号".into())
    }

    fn without_profile(&self, id: u32) -> UiResult<Self> {
        if self.profiles.len() <= 1 || !self.profiles.contains(&id) {
            return Err("至少保留一个账号".into());
        }
        let mut next = self.clone();
        next.profiles.retain(|other| *other != id);
        if id == self.profile {
            next.profile = next.profiles[0];
        }
        Ok(next)
    }

    fn normalize(&mut self) {
        let defaults = Self::default();
        self.options.normalize();
        self.profiles.sort_unstable();
        self.profiles.dedup();
        if !self.profiles.contains(&self.profile) {
            self.profiles.push(self.profile);
        }
        if !matches!(self.theme.as_str(), "light" | "dark" | "system") {
            self.theme = defaults.theme;
        }
        if !matches!(self.side.as_str(), "left" | "right" | "top") {
            self.side = defaults.side;
        }
        if ![110, 250, 500].contains(&self.collapse_delay) {
            self.collapse_delay = 110;
        }
        if !SHORTCUTS.contains(&self.hotkey.as_str()) {
            self.hotkey = defaults.hotkey;
        }
        self.width = self.width.clamp(MIN_WIDTH, 1600.0);
        self.height = self.height.clamp(MIN_HEIGHT, 1600.0);
        self.offset = self.offset.max(0.0);
    }
}

struct Drag {
    kind: String,
    cursor: PhysicalPosition<f64>,
    position: PhysicalPosition<i32>,
    size: PhysicalSize<u32>,
}

struct Slide {
    start: Instant,
    from: [f64; 4],
    to: [f64; 4],
}

struct Panel {
    slide: Option<Slide>,
    account_busy: bool,
    path: PathBuf,
    prefs: Preferences,
    active_shortcut: Option<String>,
    last_toggle: Option<Instant>,
    concealed: bool,
    mode: String,
    query: String,
    folded: bool,
    pinned: bool,
    settings: bool,
    hold_outside: bool,
    wait_for_exit: bool,
    outside_since: Option<Instant>,
    checking_leave: Option<Instant>,
    idle_since: Option<Instant>,
    drag: Option<Drag>,
}

type Shared = Mutex<Panel>;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ViewState<'a> {
    prefs: &'a Preferences,
    active_shortcut: &'a Option<String>,
    mode: &'a str,
    query: &'a str,
    folded: bool,
    pinned: bool,
    settings: bool,
}

impl Panel {
    fn state(&self) -> ViewState<'_> {
        ViewState {
            prefs: &self.prefs,
            active_shortcut: &self.active_shortcut,
            mode: &self.mode,
            query: &self.query,
            folded: self.folded,
            pinned: self.pinned,
            settings: self.settings,
        }
    }

    fn save(&self, prefs: &Preferences) -> UiResult {
        let temp = self.path.with_extension("tmp");
        let data = serde_json::to_vec_pretty(prefs).map_err(display)?;
        fs::write(&temp, data).map_err(display)?;
        fs::rename(temp, &self.path).map_err(display)
    }
}

fn display(error: impl std::fmt::Display) -> String {
    error.to_string()
}
fn valid_mode(mode: &str) -> bool {
    matches!(mode, "image" | "video")
}

fn is_reader_url(url: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str().is_some_and(|host| {
            host == "xiaohongshu.com"
                || host.ends_with(".xiaohongshu.com")
                || host == "rednote.com"
                || host.ends_with(".rednote.com")
        })
}

fn usable_monitor(window: &Window, prefs: &Preferences) -> UiResult<Monitor> {
    let monitors = window.available_monitors().map_err(display)?;
    if let Some(found) = monitors
        .into_iter()
        .find(|m| prefs.monitor.is_some() && m.name() == prefs.monitor.as_ref())
    {
        return Ok(found);
    }
    window
        .current_monitor()
        .map_err(display)?
        .or(window.primary_monitor().map_err(display)?)
        .ok_or_else(|| "未找到显示器".into())
}

#[cfg(target_os = "macos")]
fn reader_store(profile: u32) -> [u8; 16] {
    let mut id = *b"XiaoShuReaderV01";
    if profile < 3 {
        id[15] += profile as u8;
    } else {
        id[12..].copy_from_slice(&profile.to_be_bytes());
        id[11] = b'X';
    }
    id
}

fn add_reader(window: &Window, prefs: &Preferences, url: &str) -> tauri::Result<()> {
    let handle = window.app_handle().clone();
    let reader = WebviewBuilder::new(
        "reader",
        WebviewUrl::External(Url::parse(url).expect("valid reader URL")),
    )
    .initialization_script(format!(
        "window.xhsInitialTheme = {};",
        serde_json::json!(prefs.theme)
    ))
    .initialization_script(FEED)
    .on_navigation(is_reader_url)
    .on_download(|view, event| {
        use tauri::webview::DownloadEvent;
        match event {
            DownloadEvent::Requested { url, destination } => {
                // Restrict downloads to the viewer's timestamp and raster image extensions.
                let Some((stamp, ext)) = destination
                    .file_name()
                    .and_then(|v| v.to_str())
                    .and_then(|v| v.strip_prefix("小红薯-"))
                    .and_then(|v| v.rsplit_once('.'))
                else {
                    return false;
                };
                if url.scheme() != "blob"
                    || !url.path().starts_with("https://www.xiaohongshu.com/")
                    || !matches!(ext, "png" | "jpg" | "webp" | "gif" | "avif")
                    || stamp.len() != 13
                    || !stamp.bytes().all(|b| b.is_ascii_digit())
                {
                    return false;
                }
                let Ok(dir) = view.app_handle().path().download_dir() else {
                    return false;
                };
                let target = dir.join(format!("小红薯-{stamp}.{ext}"));
                if target.exists() {
                    return false;
                }
                *destination = target;
                true
            }
            DownloadEvent::Finished { success, .. } => {
                let _ = view.eval(format!("window.xhsPanel?.downloadDone?.({success})"));
                true
            }
            _ => false,
        }
    })
    .on_new_window(move |url, _| {
        #[cfg(target_os = "macos")]
        if url.scheme() == "https"
            && url.host_str() == Some("www.xiaohongshu.com")
            && url.path().starts_with("/__xiaoshu__/")
        {
            // The remote webview can only request a toolbar menu or focus search.
            // Opening a URL and writing the clipboard require a local toolbar selection.
            let request = url.path()["/__xiaoshu__/".len()..].to_owned();
            let main = handle.clone();
            // WKWebView waits for this callback before it can finish handling a
            // right-click. Queue the popup outside the synchronous policy decision.
            tauri::async_runtime::spawn_blocking(move || desktop::reader_menu(&main, &request));
            return NewWindowResponse::Deny;
        }
        if is_reader_url(&url) {
            let main = handle.clone();
            let _ = handle.run_on_main_thread(move || {
                if let Some(view) = main.get_webview("reader") {
                    let _ = view.navigate(url);
                }
            });
        }
        NewWindowResponse::Deny
    })
    .on_page_load(|webview, _| {
        let app = webview.app_handle();
        if let Some(state) = app.try_state::<Shared>() {
            if let Ok(panel) = state.try_lock() {
                let _ = configure_reader(app, &panel);
                if panel.folded || panel.settings {
                    let _ = webview.eval("window.xhsPanel?.pause()");
                }
            }
        }
    });
    #[cfg(target_os = "windows")]
    let reader = if let Some(profile) = legacy_dir().map(|path| path.join("Profile")) {
        fs::create_dir_all(&profile)?;
        reader.data_directory(profile)
    } else {
        reader
    };
    #[cfg(target_os = "macos")]
    let reader = reader
        .transparent(true)
        .data_store_identifier(reader_store(prefs.profile));
    let _reader_view = window.add_child(
        reader,
        LogicalPosition::new(0.0, TOOLBAR),
        LogicalSize::new(prefs.width, (prefs.height - TOOLBAR - GRIP).max(1.0)),
    )?;
    // Only the chrome and our injected list use dark mode. Let the site's
    // own styles resolve light colors for details, comments and native inputs.
    #[cfg(target_os = "macos")]
    _reader_view.with_webview(|view| {
        use objc2_app_kit::{
            NSAppearance, NSAppearanceCustomization, NSAppearanceNameAqua, NSView,
        };
        // SAFETY: Tauri supplies a live WKWebView (an NSView subclass) on the
        // main thread. The borrow stays within this callback.
        unsafe {
            let reader = &*view.inner().cast::<NSView>();
            let light = NSAppearance::appearanceNamed(NSAppearanceNameAqua);
            reader.setAppearance(light.as_deref());
        }
    })?;
    Ok(())
}

#[cfg(target_os = "macos")]
async fn clear_reader_data(app: &AppHandle, profile: u32) -> UiResult {
    use objc2::MainThreadMarker;
    use objc2_foundation::{NSDate, NSUUID};
    use objc2_web_kit::WKWebsiteDataStore;

    let (tx, rx) = tokio::sync::oneshot::channel();
    app.run_on_main_thread(move || {
        let mtm = MainThreadMarker::new().expect("main thread");
        let id = NSUUID::from_bytes(reader_store(profile));
        let date = NSDate::dateWithTimeIntervalSince1970(0.0);
        let sender = Mutex::new(Some(tx));
        let done = block2::RcBlock::new(move || {
            if let Some(sender) = sender.lock().unwrap().take() {
                let _ = sender.send(());
            }
        });
        // SAFETY: macOS 14+ only. Use the reader's explicit store ID on the
        // main thread. WebKit copies the completion block until it finishes.
        unsafe {
            let store = WKWebsiteDataStore::dataStoreForIdentifier(&id, mtm);
            let types = WKWebsiteDataStore::allWebsiteDataTypes(mtm);
            store.removeDataOfTypes_modifiedSince_completionHandler(&types, &date, &done);
        }
    })
    .map_err(display)?;
    tokio::time::timeout(Duration::from_secs(15), rx)
        .await
        .map_err(display)?
        .map_err(display)
}

#[tauri::command]
async fn leave_account(webview: Webview, profile: u32, remove: bool) -> UiResult {
    accept_controls(&webview)?;
    #[cfg(not(target_os = "macos"))]
    return Err("此功能仅在 macOS 可用".into());

    #[cfg(target_os = "macos")]
    {
        let window = webview.window();
        let app = window.app_handle();
        let state = app.state::<Shared>();
        let (before, next) = {
            let mut panel = state.lock().map_err(display)?;
            if !panel.settings || panel.account_busy {
                return Err("请从设置页操作".into());
            }
            let next = if remove {
                panel.prefs.without_profile(profile)?
            } else {
                if profile != panel.prefs.profile {
                    return Err("当前账号已改变".into());
                }
                panel.prefs.clone()
            };
            if profile == panel.prefs.profile {
                app.get_webview("reader")
                    .ok_or("阅读窗口不可用")?
                    .close()
                    .map_err(display)?;
            }
            panel.account_busy = true;
            (panel.prefs.clone(), next)
        };
        let result = clear_reader_data(app, profile).await;
        let mut panel = state.lock().map_err(display)?;
        panel.account_busy = false;
        let result = result.and_then(|_| panel.save(&next));
        if profile == before.profile {
            let prefs = if result.is_ok() { &next } else { &before };
            if let Err(err) = add_reader(&window, prefs, DISCOVER) {
                let _ = panel.save(&before);
                let _ = add_reader(&window, &before, DISCOVER);
                return Err(display(err));
            }
            panel.query.clear();
        }
        result?;
        panel.prefs = next;
        panel.settings = remove;
        panel.hold_outside = true;
        layout(&window, &panel)
    }
}

fn recommendations(app: &AppHandle, mode: &str) -> UiResult {
    let reader = app.get_webview("reader").ok_or("阅读页尚未就绪")?;
    let mode = serde_json::to_string(mode).map_err(display)?;
    reader.eval(format!("if (window.xhsPanel?.recommend) window.xhsPanel.recommend({mode}); else location.replace('{DISCOVER}')")).map_err(display)
}

// Match the native material to the reader even when macOS uses the opposite theme.
#[cfg(target_os = "macos")]
fn sync_material(app: &AppHandle, theme: &str) {
    app.set_theme(match theme {
        "dark" => Some(tauri::Theme::Dark),
        "light" => Some(tauri::Theme::Light),
        _ => None,
    });
}

fn configure_reader(app: &AppHandle, panel: &Panel) -> UiResult {
    let Some(reader) = app.get_webview("reader") else {
        return Ok(());
    };
    let mode = serde_json::to_string(&panel.mode).map_err(display)?;
    let theme = serde_json::to_string(&panel.prefs.theme).map_err(display)?;
    let reading = serde_json::to_string(&panel.prefs.options.reading).map_err(display)?;
    reader
        .eval(format!(
            "window.xhsPanel?.setAppearance({mode}, {theme}, {reading})"
        ))
        .map_err(display)
}

fn update_chrome(app: &AppHandle, panel: &Panel) -> UiResult {
    let json = serde_json::to_string(&panel.state()).map_err(display)?;
    if let Some(controls) = app.get_webview("controls") {
        controls
            .eval(format!("window.renderPanel?.({json})"))
            .map_err(display)?;
    }
    Ok(())
}

fn fit_views(window: &Window, panel: &Panel, width: f64, height: f64) -> UiResult {
    if let Some(controls) = window.app_handle().get_webview("controls") {
        controls
            .set_size(LogicalSize::new(width, height))
            .map_err(display)?;
    }
    if let Some(reader) = window.app_handle().get_webview("reader") {
        if panel.folded || panel.settings {
            reader.hide().map_err(display)?;
        } else {
            // Center the reading surface between the resize margins.
            let left = SIDE_GRIP / 2.0;
            let top = TOOLBAR + if panel.query.is_empty() { 0.0 } else { 40.0 };
            reader
                .set_position(LogicalPosition::new(left, top))
                .map_err(display)?;
            reader
                .set_size(LogicalSize::new(
                    (width - SIDE_GRIP).max(1.0),
                    (height - top - GRIP).max(1.0),
                ))
                .map_err(display)?;
            reader.show().map_err(display)?;
            let _ = reader.eval("window.xhsPanel?.resume?.()");
        }
    }
    Ok(())
}

fn target_frame(window: &Window, panel: &Panel) -> UiResult<([f64; 4], f64, f64)> {
    let monitor = usable_monitor(window, &panel.prefs)?;
    let work = monitor.work_area();
    let scale = monitor.scale_factor();
    let max_width = f64::from(work.size.width) / scale;
    let max_height = f64::from(work.size.height) / scale;
    let expanded_width = panel.prefs.width.min(max_width);
    let expanded_height = panel.prefs.height.min(max_height);
    let top = panel.prefs.side == "top";
    let tab = f64::from(panel.prefs.options.tab_size);
    let (width, height) = if !panel.folded {
        (expanded_width, expanded_height)
    } else {
        (tab, tab)
    };
    let (x, y) = if top {
        let offset = panel.prefs.offset.min(max_width - expanded_width);
        (
            offset
                + if panel.folded {
                    (expanded_width - width) / 2.0
                } else {
                    0.0
                },
            0.0,
        )
    } else {
        let x = if panel.prefs.side == "left" {
            0.0
        } else {
            max_width - width
        };
        (x, panel.prefs.offset.min(max_height - expanded_height))
    };
    Ok((
        [
            f64::from(work.position.x) + (x * scale).round(),
            f64::from(work.position.y) + (y * scale).round(),
            (width * scale).round(),
            (height * scale).round(),
        ],
        width,
        height,
    ))
}

fn layout(window: &Window, panel: &Panel) -> UiResult {
    let (to, width, height) = target_frame(window, panel)?;
    move_frame(window, to)?;
    fit_views(window, panel, width, height)?;
    update_chrome(window.app_handle(), panel)
}

fn frame(w: &Window) -> UiResult<[f64; 4]> {
    let pos = w.outer_position().map_err(display)?;
    let size = w.outer_size().map_err(display)?;
    Ok([
        pos.x as f64,
        pos.y as f64,
        size.width as f64,
        size.height as f64,
    ])
}

fn move_frame(w: &Window, v: [f64; 4]) -> UiResult {
    w.set_size(PhysicalSize::new(v[2].round() as u32, v[3].round() as u32))
        .map_err(display)?;
    w.set_position(PhysicalPosition::new(
        v[0].round() as i32,
        v[1].round() as i32,
    ))
    .map_err(display)
}

// Keep short peeks instant. Only evict a disposable discovery page, never an
// open note, draft, login flow or search. Each new fold invalidates old replies.
fn schedule_idle(window: &Window, panel: &mut Panel) {
    let since = Instant::now();
    panel.idle_since = Some(since);
    if !cfg!(target_os = "macos") || panel.settings || !panel.query.is_empty() {
        return;
    }
    let w = window.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(60)).await;
        let eligible = move |p: &Panel| {
            p.folded
                && !p.settings
                && !p.account_busy
                && p.query.is_empty()
                && p.idle_since == Some(since)
        };
        let state = w.state::<Shared>();
        if !state.lock().is_ok_and(|p| eligible(&p)) {
            return;
        }
        let Some(reader) = w.app_handle().get_webview("reader") else {
            return;
        };
        let (tx, rx) = tokio::sync::oneshot::channel();
        let sender = Mutex::new(Some(tx));
        if reader
            .eval_with_callback("!!window.xhsPanel?.canUnload?.()", move |reply| {
                if let Ok(mut sender) = sender.lock() {
                    if let Some(tx) = sender.take() {
                        let _ = tx.send(reply == "true");
                    }
                }
            })
            .is_err()
        {
            return;
        }
        if matches!(
            tokio::time::timeout(Duration::from_secs(2), rx).await,
            Ok(Ok(true))
        ) {
            let main = w.clone();
            let _ = w.run_on_main_thread(move || {
                let state = main.state::<Shared>();
                let Ok(p) = state.try_lock() else { return };
                if eligible(&p) {
                    let _ = reader.close();
                }
            });
        }
    });
}

fn set_folded(window: &Window, panel: &mut Panel, folded: bool) -> UiResult {
    if !folded {
        panel.idle_since = None;
        if !panel.account_busy && window.app_handle().get_webview("reader").is_none() {
            add_reader(window, &panel.prefs, DISCOVER).map_err(display)?;
        }
    }
    let was_folded = panel.folded;
    panel.slide = None;
    if folded && panel.prefs.options.hide_tab {
        return desktop::conceal(window, panel);
    }
    let animate =
        panel.prefs.options.motion && was_folded != folded && window.is_visible().unwrap_or(false);
    let from = frame(window)?;
    if let Some(reader) = window.app_handle().get_webview("reader") {
        if folded || panel.settings {
            let _ = reader.eval("window.xhsPanel?.pause()");
        }
    }
    panel.checking_leave = None;
    panel.folded = folded;
    if folded {
        schedule_idle(window, panel);
    }
    panel.outside_since = None;
    if !animate {
        layout(window, panel)?;
        if !folded {
            window.show().map_err(display)?;
            panel.concealed = false;
        }
    } else {
        let (to, width, height) = target_frame(window, panel)?;
        // Hold the expanded layout until the last frame when collapsing.
        if !folded {
            fit_views(window, panel, width, height)?;
            update_chrome(window.app_handle(), panel)?;
        }
        panel.slide = Some(Slide {
            start: Instant::now(),
            from,
            to,
        });
    }
    Ok(())
}

#[cfg(target_os = "macos")]
fn inside_window(window: &Window) -> UiResult<bool> {
    use objc2_app_kit::NSWindow;
    let _main = objc2::MainThreadMarker::new().ok_or("需要主线程")?;
    let ptr = window.ns_window().map_err(display)?;
    // SAFETY: the live Tauri window owns this NSWindow. Only borrow it on
    // the main thread. Borderless window and pointer use the same local points.
    let native = unsafe { &*ptr.cast::<NSWindow>() };
    let point = native.mouseLocationOutsideOfEventStream();
    let size = native.frame().size;
    Ok(point.x >= 0. && point.y >= 0. && point.x < size.width && point.y < size.height)
}

#[cfg(not(target_os = "macos"))]
fn inside_window(window: &Window) -> UiResult<bool> {
    let point = window.cursor_position().map_err(display)?;
    let origin = window.outer_position().map_err(display)?;
    let size = window.outer_size().map_err(display)?;
    let x = point.x - f64::from(origin.x);
    let y = point.y - f64::from(origin.y);
    Ok(x >= 0.0 && y >= 0.0 && x < f64::from(size.width) && y < f64::from(size.height))
}

fn tick(window: &Window, panel: &mut Panel) -> UiResult {
    if let Some(slide) = &panel.slide {
        let t = (slide.start.elapsed().as_secs_f64() / 0.16).min(1.);
        let progress = 1. - (1. - t).powi(3);
        move_frame(
            window,
            std::array::from_fn(|i| slide.from[i] + (slide.to[i] - slide.from[i]) * progress),
        )?;
        if t >= 1. {
            panel.slide = None;
            layout(window, panel)?;
        }
        return Ok(());
    }
    if !window.is_visible().unwrap_or(true)
        || panel.settings
        || panel.pinned && !panel.folded
        || panel.drag.is_some()
    {
        return Ok(());
    }
    let inside = inside_window(window)?;
    if panel.wait_for_exit {
        if inside {
            return Ok(());
        }
        panel.wait_for_exit = false;
    }
    if inside {
        panel.checking_leave = None;
        panel.hold_outside = false;
        panel.outside_since = None;
        if panel.folded {
            set_folded(window, panel, false)?;
        }
    } else if !panel.folded
        && !panel.settings
        && !panel.pinned
        && !panel.hold_outside
        && panel.drag.is_none()
    {
        let since = panel.outside_since.get_or_insert_with(Instant::now);
        if Instant::now().saturating_duration_since(*since)
            >= Duration::from_millis(panel.prefs.collapse_delay)
        {
            // Only query WebKit after the pointer has actually left. Never block the UI thread.
            if let Some(start) = panel.checking_leave {
                if start.elapsed() > Duration::from_secs(2) {
                    set_folded(window, panel, true)?;
                }
                return Ok(());
            }
            if let Some(reader) = window.app_handle().get_webview("reader") {
                let start = Instant::now();
                panel.checking_leave = Some(start);
                let w = window.clone();
                if reader
                    .eval_with_callback("!!window.xhsPanel?.busy?.()", move |answer| {
                        let main = w.clone();
                        let _ = w.run_on_main_thread(move || {
                            let state = main.state::<Shared>();
                            let Ok(mut p) = state.try_lock() else { return };
                            if p.checking_leave != Some(start) {
                                return;
                            }
                            p.checking_leave = None;
                            if p.pinned
                                || p.settings
                                || p.folded
                                || p.drag.is_some()
                                || p.hold_outside
                                || inside_window(&main).unwrap_or(true)
                            {
                                return;
                            }
                            if answer.trim_matches('"') == "true" {
                                p.outside_since = Some(Instant::now() + Duration::from_millis(900));
                            } else {
                                let _ = set_folded(&main, &mut p, true);
                            }
                        });
                    })
                    .is_ok()
                {
                    return Ok(());
                }
            }
            set_folded(window, panel, true)?;
        }
    }
    Ok(())
}

fn change_shortcut(app: &AppHandle, panel: &mut Panel, requested: &str) -> UiResult {
    if panel.active_shortcut.as_deref() == Some(requested) {
        return Ok(());
    }
    app.global_shortcut()
        .register(requested)
        .map_err(|_| "快捷键已被占用".to_owned())?;
    if let Some(old) = &panel.active_shortcut {
        if let Err(error) = app.global_shortcut().unregister(old.as_str()) {
            let _ = app.global_shortcut().unregister(requested);
            return Err(display(error));
        }
    }
    panel.active_shortcut = Some(requested.to_owned());
    Ok(())
}

fn accept_controls(webview: &Webview) -> UiResult {
    if webview.label() == "controls" {
        Ok(())
    } else {
        Err("仅本地界面可以修改设置".into())
    }
}

#[tauri::command]
fn get_panel(webview: Webview, state: State<'_, Shared>) -> UiResult<serde_json::Value> {
    accept_controls(&webview)?;
    serde_json::to_value(state.lock().map_err(display)?.state()).map_err(display)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SettingsInput {
    theme: String,
    options: Options,
    hotkey: String,
    collapse_delay: u64,
}

#[tauri::command]
fn set_preferences(webview: Webview, state: State<'_, Shared>, input: SettingsInput) -> UiResult {
    accept_controls(&webview)?;
    let window = webview.window();
    let mut panel = state.lock().map_err(display)?;
    if !SHORTCUTS.contains(&input.hotkey.as_str())
        || ![110, 250, 500].contains(&input.collapse_delay)
    {
        return Err("设置值无效".into());
    }
    let previous_shortcut = panel.active_shortcut.clone();
    change_shortcut(window.app_handle(), &mut panel, &input.hotkey)?;
    let mut prefs = panel.prefs.clone();
    prefs.theme = input.theme;
    prefs.options = input.options;
    prefs.normalize();
    prefs.hotkey = input.hotkey;
    prefs.collapse_delay = input.collapse_delay;
    if let Err(error) =
        desktop::apply_system(window.app_handle(), &panel.prefs.options, &prefs.options)
            .and_then(|_| panel.save(&prefs))
    {
        let _ = desktop::apply_system(window.app_handle(), &prefs.options, &panel.prefs.options);
        if let Some(old) = previous_shortcut {
            let _ = change_shortcut(window.app_handle(), &mut panel, &old);
        }
        return Err(error);
    }
    #[cfg(target_os = "macos")]
    if prefs.theme != panel.prefs.theme {
        sync_material(window.app_handle(), &prefs.theme);
    }
    panel.prefs = prefs;
    panel.settings = false;
    panel.hold_outside = true;
    configure_reader(window.app_handle(), &panel)?;
    #[cfg(target_os = "macos")]
    {
        use tauri::window::{Effect, EffectState, EffectsBuilder};
        let _ = window.set_effects(
            EffectsBuilder::new()
                .effect(Effect::Sidebar)
                .state(EffectState::Active)
                .radius(panel.prefs.options.radius as f64)
                .build(),
        );
    }
    layout(&window, &panel)
}

#[tauri::command]
fn panel_action(webview: Webview, state: State<'_, Shared>, action: String) -> UiResult {
    accept_controls(&webview)?;
    let window = webview.window();
    let app = window.app_handle();
    if action == "close" {
        return window.close().map_err(display);
    }
    let mut panel = state.lock().map_err(display)?;
    if panel.slide.take().is_some() {
        layout(&window, &panel)?;
    }
    match action.as_str() {
        #[cfg(target_os = "macos")]
        cmd if cmd.starts_with("note-") => return desktop::note_action(cmd),
        "refresh" => {
            if !panel.settings {
                if let Some(reader) = app.get_webview("reader") {
                    reader
                        .eval("window.xhsPanel?.refreshPage()")
                        .map_err(display)?;
                }
            }
        }
        "privacy" => return desktop::conceal(&window, &mut panel),
        "reload" => {
            if let Some(reader) = app.get_webview("reader") {
                reader.reload().map_err(display)?;
            }
            panel.settings = false;
            return layout(&window, &panel);
        }
        #[cfg(target_os = "macos")]
        cmd if cmd.starts_with("restore:") && panel.settings && !panel.account_busy => {
            let id = cmd[8..].parse::<u32>().map_err(display)?;
            if id < 3 && !panel.prefs.profiles.contains(&id) {
                let mut prefs = panel.prefs.clone();
                prefs.profiles.push(id);
                panel.save(&prefs)?;
                panel.prefs = prefs;
            }
        }
        #[cfg(target_os = "macos")]
        cmd if cmd.starts_with("profile:") && panel.settings => {
            if panel.account_busy {
                return Err("正在处理账号".into());
            }
            let mut prefs = panel.prefs.clone();
            let target = &cmd[8..];
            if target == "add" {
                prefs.profile = prefs.next_profile()?;
                prefs.profiles.push(prefs.profile);
            } else {
                let id = target.parse::<u32>().map_err(display)?;
                if !prefs.profiles.contains(&id) {
                    return Err("账号不存在".into());
                }
                prefs.profile = id;
            }
            if prefs.profile != panel.prefs.profile {
                if let Some(reader) = app.get_webview("reader") {
                    reader.close().map_err(display)?;
                }
                if let Err(error) = panel.save(&prefs).and_then(|_| {
                    add_reader(
                        &window,
                        &prefs,
                        if target == "add" {
                            "https://www.xiaohongshu.com/login?redirectPath=%2Fexplore"
                        } else {
                            DISCOVER
                        },
                    )
                    .map_err(display)
                }) {
                    let _ = panel.save(&panel.prefs);
                    let _ = add_reader(&window, &panel.prefs, DISCOVER);
                    return Err(error);
                }
                panel.prefs = prefs;
                panel.query.clear();
            }
            panel.settings = false;
            panel.hold_outside = true;
            return layout(&window, &panel);
        }
        "home" => {
            recommendations(app, &panel.mode)?;
            panel.query.clear();
            panel.hold_outside = true;
            return layout(&window, &panel);
        }
        "back" if panel.settings => {
            panel.settings = false;
            return layout(&window, &panel);
        }
        "back" => {
            if let Some(reader) = app.get_webview("reader") {
                if !panel.query.is_empty()
                    && reader.url().is_ok_and(|u| {
                        matches!(
                            u.path().trim_end_matches('/'),
                            "/search_result" | "/search_result_ai"
                        )
                    })
                {
                    recommendations(app, &panel.mode)?;
                    panel.query.clear();
                    return layout(&window, &panel);
                }
                reader.eval("(() => { const photo = document.querySelector('.preview-modal .close-icon-wrapper'); const note = [...document.querySelectorAll('.note-detail-mask .close-box, #noteContainer .close-box')].find(button => button.getClientRects().length); if (photo || note) (photo || note).click(); else if (!/^\\/explore\\/?$/.test(location.pathname)) history.back(); })()").map_err(display)?;
            }
        }
        "pin" => {
            panel.pinned = !panel.pinned;
            panel.outside_since = None;
        }
        "theme" => {
            let mut prefs = panel.prefs.clone();
            prefs.theme = if prefs.theme == "dark"
                || (prefs.theme == "system" && matches!(window.theme(), Ok(tauri::Theme::Dark)))
            {
                "light"
            } else {
                "dark"
            }
            .into();
            panel.save(&prefs)?;
            panel.prefs = prefs;
            #[cfg(target_os = "macos")]
            sync_material(app, &panel.prefs.theme);
            configure_reader(app, &panel)?;
        }
        "settings" => {
            if !panel.settings {
                if let Some(reader) = app.get_webview("reader") {
                    let _ = reader.eval("window.xhsPanel?.pause()");
                }
            }
            panel.settings = !panel.settings;
            panel.outside_since = None;
            return layout(&window, &panel);
        }
        "reset-size" => {
            let defaults = Preferences::default();
            let mut prefs = panel.prefs.clone();
            prefs.width = defaults.width;
            prefs.height = defaults.height;
            panel.save(&prefs)?;
            panel.prefs = prefs;
            return layout(&window, &panel);
        }
        "expand" => {
            panel.hold_outside = true;
            panel.wait_for_exit = false;
            return set_folded(&window, &mut panel, false);
        }
        mode if valid_mode(mode) => {
            if mode != panel.mode {
                if panel.query.is_empty() {
                    recommendations(app, mode)?;
                    panel.mode = mode.to_owned();
                } else {
                    panel.mode = mode.to_owned();
                    configure_reader(app, &panel)?;
                }
            }
        }
        _ => return Err("未知操作".into()),
    }
    update_chrome(app, &panel)
}

#[tauri::command]
fn panel_drag(webview: Webview, state: State<'_, Shared>, phase: String, kind: String) -> UiResult {
    accept_controls(&webview)?;
    let window = webview.window();
    let mut panel = state.lock().map_err(display)?;
    if panel.folded
        || panel.settings
        || !matches!(
            kind.as_str(),
            "move" | "size" | "size-width" | "size-height"
        )
    {
        return Ok(());
    }
    let cursor = window.cursor_position().map_err(display)?;
    if phase == "start" {
        panel.drag = Some(Drag {
            kind,
            cursor,
            position: window.outer_position().map_err(display)?,
            size: window.inner_size().map_err(display)?,
        });
        return Ok(());
    }
    let Some(drag) = panel.drag.as_ref() else {
        return Ok(());
    };
    if phase == "move" {
        let dx = (cursor.x - drag.cursor.x).round() as i32;
        let dy = (cursor.y - drag.cursor.y).round() as i32;
        if drag.kind == "move" {
            return window
                .set_position(PhysicalPosition::new(
                    drag.position.x + dx,
                    drag.position.y + dy,
                ))
                .map_err(display);
        }
        let monitor = usable_monitor(&window, &panel.prefs)?;
        let scale = monitor.scale_factor();
        let right = panel.prefs.side == "right";
        let width = (f64::from(drag.size.width)
            + if right { -f64::from(dx) } else { f64::from(dx) })
            / scale;
        let height = (f64::from(drag.size.height) + f64::from(dy)) / scale;
        let resize_width = drag.kind != "size-height";
        let resize_height = drag.kind != "size-width";
        if resize_width {
            let work_width = f64::from(monitor.work_area().size.width) / scale;
            panel.prefs.width = width.clamp(MIN_WIDTH, work_width.max(MIN_WIDTH));
        }
        if resize_height {
            let work_height = f64::from(monitor.work_area().size.height) / scale;
            panel.prefs.height = height.clamp(MIN_HEIGHT, work_height.max(MIN_HEIGHT));
        }
        return layout(&window, &panel);
    }
    if phase == "end" {
        let moving = drag.kind == "move";
        let moved = (cursor.x - drag.cursor.x).abs() + (cursor.y - drag.cursor.y).abs() >= 3.0;
        panel.drag = None;
        if !moved {
            return Ok(());
        }
        if moving {
            let monitor = window
                .monitor_from_point(cursor.x, cursor.y)
                .map_err(display)?
                .unwrap_or(usable_monitor(&window, &panel.prefs)?);
            let area = monitor.work_area();
            let origin = window.outer_position().map_err(display)?;
            let left = (cursor.x - f64::from(area.position.x)).abs();
            let right = (cursor.x - f64::from(area.position.x) - f64::from(area.size.width)).abs();
            let top = (cursor.y - f64::from(area.position.y)).abs();
            let (side, distance) = if top <= left.min(right) {
                ("top", origin.x - area.position.x)
            } else {
                (
                    if left < right { "left" } else { "right" },
                    origin.y - area.position.y,
                )
            };
            panel.prefs.side = side.into();
            panel.prefs.offset = (f64::from(distance) / monitor.scale_factor()).max(0.0);
            panel.prefs.monitor = monitor.name().cloned();
        }
        panel.save(&panel.prefs)?;
        return layout(&window, &panel);
    }
    Err("拖动状态无效".into())
}

#[cfg(target_os = "windows")]
fn legacy_dir() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|path| PathBuf::from(path).join("XhsCornerPanel"))
}

#[cfg(target_os = "windows")]
fn import_legacy(prefs: &mut Preferences) {
    let Some(folder) = legacy_dir() else {
        return;
    };
    if let Ok(theme) = fs::read_to_string(folder.join("theme.txt")) {
        prefs.theme = theme.trim().to_owned();
    }
    for file in ["settings.json", "position.json"] {
        let Ok(data) = fs::read(folder.join(file)) else {
            continue;
        };
        let Ok(value) = serde_json::from_slice::<serde_json::Value>(&data) else {
            continue;
        };
        if let Some(side) = value.get("side").and_then(|v| v.as_str()) {
            prefs.side = side.into();
        }
        if let Some(key) = value.get("hotkey").and_then(|v| v.as_str()) {
            prefs.hotkey = key.into();
        }
        if let Some(delay) = value.get("collapseDelay").and_then(|v| v.as_u64()) {
            prefs.collapse_delay = delay;
        }
        if let Some(width) = value.get("width").and_then(|v| v.as_f64()) {
            prefs.width = width;
        }
        if let Some(height) = value.get("height").and_then(|v| v.as_f64()) {
            prefs.height = height;
        }
    }
}

fn load_preferences(path: &Path) -> Preferences {
    let mut prefs = fs::read(path)
        .ok()
        .and_then(|data| serde_json::from_slice(&data).ok())
        .unwrap_or_else(|| {
            #[allow(unused_mut)]
            let mut defaults = Preferences::default();
            #[cfg(target_os = "windows")]
            import_legacy(&mut defaults);
            defaults
        });
    prefs.normalize();
    prefs
}

// Both Windows hosts must use the same lock when opening the existing WebView2 profile.
#[cfg(target_os = "windows")]
struct ProfileLock(*mut std::ffi::c_void);

#[cfg(target_os = "windows")]
#[link(name = "kernel32")]
extern "system" {
    fn CreateMutexW(
        attributes: *mut std::ffi::c_void,
        owner: i32,
        name: *const u16,
    ) -> *mut std::ffi::c_void;
    fn GetLastError() -> u32;
    fn CloseHandle(handle: *mut std::ffi::c_void) -> i32;
}

#[cfg(target_os = "windows")]
impl ProfileLock {
    fn acquire() -> Option<Self> {
        let name: Vec<u16> = "Local\\XhsCornerPanel\0".encode_utf16().collect();
        let handle = unsafe { CreateMutexW(std::ptr::null_mut(), 1, name.as_ptr()) };
        if handle.is_null() {
            return None;
        }
        let lock = Self(handle);
        if unsafe { GetLastError() } == 183 {
            None
        } else {
            Some(lock)
        }
    }
}

#[cfg(target_os = "windows")]
impl Drop for ProfileLock {
    fn drop(&mut self) {
        unsafe {
            CloseHandle(self.0);
        }
    }
}

fn toggle_visibility(app: &AppHandle) {
    let Some(window) = app.get_window("panel") else {
        return;
    };
    let state = app.state::<Shared>();
    let Ok(mut panel) = state.try_lock() else {
        return;
    };
    // Both AppKit and the system shortcut can report the same physical key.
    if panel
        .last_toggle
        .is_some_and(|t| t.elapsed() < Duration::from_millis(160))
    {
        return;
    }
    panel.last_toggle = Some(Instant::now());
    if window.is_visible().unwrap_or(true) {
        let _ = desktop::conceal(&window, &mut panel);
    } else {
        panel.hold_outside = true;
        panel.wait_for_exit = false;
        if set_folded(&window, &mut panel, false).is_ok() {
            let _ = window.set_focus();
        }
    }
}

// App-targeted events may bypass macOS global hotkey dispatch. This monitor
// receives only this app's keyDown events and lives for the single panel's lifetime.
#[cfg(target_os = "macos")]
fn local_shortcut(app: AppHandle) {
    use objc2_app_kit::{NSEvent, NSEventMask, NSEventModifierFlags as Flags};
    use std::ptr::NonNull;
    let handler = block2::RcBlock::new(move |ptr: NonNull<NSEvent>| {
        // SAFETY: AppKit retains the current key event for this callback.
        let event = unsafe { ptr.as_ref() };
        let flags = event.modifierFlags();
        if !flags.contains(Flags::Control | Flags::Option)
            || flags.contains(Flags::Command)
            || event.keyCode() != 7
        {
            // kVK_ANSI_X
            return ptr.as_ptr();
        }
        let shortcut = SHORTCUTS[usize::from(flags.contains(Flags::Shift))];
        let state = app.state::<Shared>();
        if !state
            .try_lock()
            .is_ok_and(|p| p.active_shortcut.as_deref() == Some(shortcut))
        {
            return ptr.as_ptr();
        }
        if !event.isARepeat() {
            toggle_visibility(&app);
        }
        std::ptr::null_mut()
    });
    // SAFETY: the handler passes through the same event or consumes it with null.
    unsafe {
        let _ =
            NSEvent::addLocalMonitorForEventsMatchingMask_handler(NSEventMask::KeyDown, &handler);
    }
}

fn main() {
    #[cfg(target_os = "windows")]
    let Some(_profile_lock) = ProfileLock::acquire() else {
        return;
    };

    tauri::Builder::default()
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _, event| {
                    if event.state != ShortcutState::Pressed {
                        return;
                    }
                    let main = app.clone();
                    let _ = app.run_on_main_thread(move || toggle_visibility(&main));
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            desktop::account_name,
            desktop::search,
            get_panel,
            leave_account,
            set_preferences,
            panel_action,
            panel_drag
        ])
        .setup(|app| {
            let folder = app.path().app_config_dir()?;
            fs::create_dir_all(&folder)?;
            let path = folder.join("preferences.json");
            let mut prefs = load_preferences(&path);
            #[cfg(target_os = "macos")]
            sync_material(app.handle(), &prefs.theme);
            desktop::tray(app.handle())?;
            desktop::startup(app.handle(), &mut prefs.options);
            let hidden = std::env::args().any(|arg| arg == "--hidden");
            let window = WindowBuilder::new(app, "panel")
                .title("小红书小窗")
                .decorations(false)
                .always_on_top(true)
                .resizable(false)
                .visible(false)
                .inner_size(prefs.width, prefs.height);
            #[cfg(target_os = "macos")]
            let window = {
                use tauri::window::{Effect, EffectState, EffectsBuilder};
                window.transparent(true).effects(
                    EffectsBuilder::new()
                        .effect(Effect::Sidebar)
                        .state(EffectState::Active)
                        .radius(prefs.options.radius as f64)
                        .build(),
                )
            };
            let window = window.build()?;
            app.manage(Mutex::new(Panel {
                slide: None,
                account_busy: false,
                path,
                active_shortcut: None,
                last_toggle: None,
                concealed: hidden && prefs.options.hide_tab,
                mode: "image".into(),
                query: String::new(),
                prefs: prefs.clone(),
                folded: hidden,
                pinned: false,
                settings: false,
                hold_outside: false,
                wait_for_exit: false,
                checking_leave: None,
                idle_since: None,
                outside_since: Some(Instant::now() + Duration::from_secs(1)),
                drag: None,
            }));
            let controls = WebviewBuilder::new("controls", WebviewUrl::App("index.html".into()))
                .on_navigation(|url| {
                    url.scheme() == "tauri"
                        || (url.scheme() == "http" && url.host_str() == Some("tauri.localhost"))
                });
            #[cfg(target_os = "macos")]
            let controls = controls
                .transparent(true)
                .initialization_script("window.nativeGlass = true;");
            window.add_child(
                controls,
                LogicalPosition::new(0.0, 0.0),
                LogicalSize::new(prefs.width, prefs.height),
            )?;
            if !hidden || !cfg!(target_os = "macos") {
                add_reader(&window, &prefs, DISCOVER)?;
            }
            {
                let state = app.state::<Shared>();
                let mut panel = state.lock().map_err(display)?;
                if change_shortcut(app.handle(), &mut panel, &prefs.hotkey).is_err() {
                    for shortcut in SHORTCUTS {
                        if change_shortcut(app.handle(), &mut panel, shortcut).is_ok() {
                            break;
                        }
                    }
                }
                layout(&window, &panel)?;
            }
            if !hidden || !prefs.options.hide_tab {
                window.show()?;
            }
            #[cfg(target_os = "macos")]
            local_shortcut(app.handle().clone());
            let watcher = window.clone();
            window.on_window_event(move |event| {
                if matches!(event, tauri::WindowEvent::Focused(false)) {
                    let state = watcher.state::<Shared>();
                    if let Ok(mut p) = state.try_lock() {
                        if p.prefs.options.blur_hide && !p.folded && !p.settings && !p.pinned {
                            p.wait_for_exit = true;
                            let _ = set_folded(&watcher, &mut p, true);
                        }
                    };
                }
            });
            let handle = app.handle().clone();
            thread::spawn(move || {
                let pending = Arc::new(AtomicBool::new(false));
                while handle.get_window("panel").is_some() {
                    let delay = handle
                        .state::<Shared>()
                        .try_lock()
                        .map(|p| {
                            if p.slide.is_some() {
                                12
                            } else if p.concealed
                                || (p.folded && p.prefs.options.hide_tab)
                                || (!p.folded && (p.pinned || p.settings))
                            {
                                0
                            } else if p.folded {
                                105
                            } else {
                                65
                            }
                        })
                        .unwrap_or(32);
                    if delay == 0 {
                        thread::sleep(Duration::from_millis(100));
                        continue;
                    }
                    thread::sleep(Duration::from_millis(delay));
                    if pending.swap(true, Ordering::AcqRel) {
                        continue;
                    }
                    let main = handle.clone();
                    let flag = pending.clone();
                    if handle
                        .run_on_main_thread(move || {
                            if let Some(window) = main.get_window("panel") {
                                let state = main.state::<Shared>();
                                if let Ok(mut panel) = state.try_lock() {
                                    let _ = tick(&window, &mut panel);
                                };
                            }
                            flag.store(false, Ordering::Release);
                        })
                        .is_err()
                    {
                        break;
                    }
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("小红书小窗启动失败");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn upgrades_old_preferences_without_opt_ins() {
        let mut p: Preferences =
            serde_json::from_str(r#"{"theme":"dark","width":320,"height":455}"#).unwrap();
        p.normalize();
        assert_eq!(p.theme, "dark");
        assert_eq!(p.profile, 0);
        assert_eq!(p.options.reading.density, 5);
        assert!(!p.options.reading.history && !p.options.hide_dock);
    }
    #[test]
    fn limits_unexpected_settings() {
        let mut p: Preferences = serde_json::from_str(
            r#"{"profile":12,"options":{"tabSize":0,"reading":{"volume":130,"font":1}}}"#,
        )
        .unwrap();
        p.normalize();
        assert_eq!(p.profiles, vec![12]);
        assert_eq!(p.options.tab_size, 26);
        assert_eq!(p.options.reading.volume, 100);
        assert_eq!(p.options.reading.font, 12);
    }
    #[cfg(target_os = "macos")]
    #[test]
    fn mac_stores_are_distinct_and_first_keeps_login() {
        assert_eq!(&reader_store(0), b"XiaoShuReaderV01");
        assert_eq!(&reader_store(1), b"XiaoShuReaderV02");
        assert_eq!(&reader_store(2), b"XiaoShuReaderV03");
        assert_ne!(reader_store(3), reader_store(2));
        assert_ne!(reader_store(256), reader_store(0));
    }
    #[test]
    fn add_and_remove_profiles_without_renumbering() {
        let mut p = Preferences::default();
        p.normalize();
        assert_eq!(p.profiles, vec![0]);
        assert!(p.without_profile(0).is_err());
        for _ in 0..4 {
            p.profile = p.next_profile().unwrap();
            p.profiles.push(p.profile);
        }
        assert!(p.without_profile(12).is_err());
        p = p.without_profile(1).unwrap();
        assert_eq!(p.profile, 4);
        assert_eq!(p.profiles, vec![0, 2, 3, 4]);
        assert_eq!(p.next_profile().unwrap(), 1);
        p = p.without_profile(4).unwrap();
        assert_eq!(p.profile, 0);
        assert_eq!(p.profiles, vec![0, 2, 3]);
    }
    #[test]
    fn restricts_reader_navigation() {
        for (url, allowed) in [
            ("https://www.xiaohongshu.com/explore", true),
            ("https://xiaohongshu.com.example.com", false),
            ("http://www.xiaohongshu.com", false),
        ] {
            assert_eq!(is_reader_url(&Url::parse(url).unwrap()), allowed);
        }
    }
}
