#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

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

const FEED: &str = include_str!("../../Feed.js");
const DISCOVER: &str = "https://www.xiaohongshu.com/explore?m_source=itab";
const SHORTCUTS: [&str; 2] = ["Ctrl+Alt+X", "Ctrl+Alt+Shift+X"];
const TOOLBAR: f64 = 44.0;
const GRIP: f64 = 12.0;
const SIDE_GRIP: f64 = 14.0;
const TAB_LENGTH: f64 = 42.0;
const MIN_WIDTH: f64 = 320.0;
const MIN_HEIGHT: f64 = 455.0;
type UiResult<T = ()> = Result<T, String>;

#[derive(Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Preferences {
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
    fn normalize(&mut self) {
        let defaults = Self::default();
        if !matches!(self.theme.as_str(), "light" | "dark") {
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

struct Panel {
    path: PathBuf,
    prefs: Preferences,
    active_shortcut: Option<String>,
    mode: String,
    folded: bool,
    pinned: bool,
    settings: bool,
    hold_outside: bool,
    wait_for_exit: bool,
    outside_since: Option<Instant>,
    drag: Option<Drag>,
}

type Shared = Mutex<Panel>;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ViewState<'a> {
    prefs: &'a Preferences,
    active_shortcut: &'a Option<String>,
    mode: &'a str,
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
    matches!(mode, "all" | "image" | "video")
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

fn configure_reader(app: &AppHandle, panel: &Panel) -> UiResult {
    let Some(reader) = app.get_webview("reader") else {
        return Ok(());
    };
    let mode = serde_json::to_string(&panel.mode).map_err(display)?;
    let theme = serde_json::to_string(&panel.prefs.theme).map_err(display)?;
    reader
        .eval(format!("window.xhsPanel?.setAppearance({mode}, {theme})"))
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
            let left = if panel.prefs.side == "right" {
                SIDE_GRIP
            } else {
                0.0
            };
            reader
                .set_position(LogicalPosition::new(left, TOOLBAR))
                .map_err(display)?;
            reader
                .set_size(LogicalSize::new(
                    (width - SIDE_GRIP).max(1.0),
                    (height - TOOLBAR - GRIP).max(1.0),
                ))
                .map_err(display)?;
            reader.show().map_err(display)?;
        }
    }
    Ok(())
}

fn layout(window: &Window, panel: &Panel) -> UiResult {
    let monitor = usable_monitor(window, &panel.prefs)?;
    let work = monitor.work_area();
    let scale = monitor.scale_factor();
    let max_width = f64::from(work.size.width) / scale;
    let max_height = f64::from(work.size.height) / scale;
    let expanded_width = panel.prefs.width.min(max_width);
    let expanded_height = panel.prefs.height.min(max_height);
    let top = panel.prefs.side == "top";
    let (width, height) = if !panel.folded {
        (expanded_width, expanded_height)
    } else if top {
        (TAB_LENGTH, GRIP)
    } else {
        (GRIP, TAB_LENGTH)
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
    window
        .set_position(PhysicalPosition::new(
            work.position.x + (x * scale).round() as i32,
            work.position.y + (y * scale).round() as i32,
        ))
        .map_err(display)?;
    window
        .set_size(PhysicalSize::new(
            (width * scale).round() as u32,
            (height * scale).round() as u32,
        ))
        .map_err(display)?;
    fit_views(window, panel, width, height)?;
    update_chrome(window.app_handle(), panel)
}

fn set_folded(window: &Window, panel: &mut Panel, folded: bool) -> UiResult {
    if folded {
        if let Some(reader) = window.app_handle().get_webview("reader") {
            let _ = reader.eval("window.xhsPanel?.pause()");
        }
    }
    panel.folded = folded;
    panel.outside_since = None;
    layout(window, panel)
}

fn inside_window(window: &Window) -> UiResult<bool> {
    let point = window.cursor_position().map_err(display)?;
    let origin = window.outer_position().map_err(display)?;
    let size = window.outer_size().map_err(display)?;
    let x = point.x - f64::from(origin.x);
    let y = point.y - f64::from(origin.y);
    Ok(x >= 0.0 && y >= 0.0 && x < f64::from(size.width) && y < f64::from(size.height))
}

fn tick(window: &Window, panel: &mut Panel) -> UiResult {
    let inside = inside_window(window)?;
    if panel.wait_for_exit {
        if inside {
            return Ok(());
        }
        panel.wait_for_exit = false;
    }
    if inside {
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
        if since.elapsed() >= Duration::from_millis(panel.prefs.collapse_delay) {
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
    prefs.hotkey = input.hotkey;
    prefs.collapse_delay = input.collapse_delay;
    if let Err(error) = panel.save(&prefs) {
        if let Some(old) = previous_shortcut {
            let _ = change_shortcut(window.app_handle(), &mut panel, &old);
        }
        return Err(error);
    }
    panel.prefs = prefs;
    panel.settings = false;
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
    match action.as_str() {
        "back" => {
            if let Some(reader) = app.get_webview("reader") {
                reader.eval("(() => { const photo = document.querySelector('.preview-modal .close-icon-wrapper'); const note = [...document.querySelectorAll('.note-detail-mask .close-box, #noteContainer .close-box')].find(button => button.getClientRects().length); if (photo || note) (photo || note).click(); else if (!/^\\/explore\\/?$/.test(location.pathname)) history.back(); })()").map_err(display)?;
            }
        }
        "pin" => {
            panel.pinned = !panel.pinned;
            panel.outside_since = None;
        }
        "theme" => {
            let mut prefs = panel.prefs.clone();
            prefs.theme = if prefs.theme == "dark" {
                "light"
            } else {
                "dark"
            }
            .into();
            panel.save(&prefs)?;
            panel.prefs = prefs;
            configure_reader(app, &panel)?;
        }
        "settings" => {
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
            panel.wait_for_exit = false;
            return set_folded(&window, &mut panel, false);
        }
        mode if valid_mode(mode) => {
            panel.mode = mode.to_owned();
            configure_reader(app, &panel)?;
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
                    let app = app.clone();
                    let main = app.clone();
                    let _ = app.run_on_main_thread(move || {
                        let Some(window) = main.get_window("panel") else {
                            return;
                        };
                        let state = main.state::<Shared>();
                        let Ok(mut panel) = state.lock() else {
                            return;
                        };
                        let open = panel.folded;
                        panel.hold_outside = open;
                        panel.wait_for_exit = !open;
                        if !open {
                            panel.settings = false;
                        }
                        let _ = set_folded(&window, &mut panel, !open);
                        if open {
                            let _ = window.set_focus();
                        }
                    });
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            get_panel,
            set_preferences,
            panel_action,
            panel_drag
        ])
        .setup(|app| {
            let folder = app.path().app_config_dir()?;
            fs::create_dir_all(&folder)?;
            let path = folder.join("preferences.json");
            let prefs = load_preferences(&path);
            let window = WindowBuilder::new(app, "panel")
                .title("小红书小窗")
                .decorations(false)
                .always_on_top(true)
                .resizable(false)
                .visible(false)
                .inner_size(prefs.width, prefs.height)
                .build()?;
            app.manage(Mutex::new(Panel {
                path,
                active_shortcut: None,
                mode: "image".into(),
                prefs: prefs.clone(),
                folded: false,
                pinned: false,
                settings: false,
                hold_outside: false,
                wait_for_exit: false,
                outside_since: Some(Instant::now() + Duration::from_secs(1)),
                drag: None,
            }));
            window.add_child(
                WebviewBuilder::new("controls", WebviewUrl::App("index.html".into()))
                    .on_navigation(|url| {
                        url.scheme() == "tauri"
                            || (url.scheme() == "http" && url.host_str() == Some("tauri.localhost"))
                    }),
                LogicalPosition::new(0.0, 0.0),
                LogicalSize::new(prefs.width, prefs.height),
            )?;
            let handle = app.handle().clone();
            let reader = WebviewBuilder::new("reader", WebviewUrl::External(Url::parse(DISCOVER)?))
                .initialization_script(FEED)
                .on_navigation(is_reader_url)
                .on_new_window(move |url, _| {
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
            let reader = reader.data_store_identifier(*b"XiaoShuReaderV01");
            window.add_child(
                reader,
                LogicalPosition::new(0.0, TOOLBAR),
                LogicalSize::new(prefs.width, (prefs.height - TOOLBAR - GRIP).max(1.0)),
            )?;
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
            window.show()?;
            let handle = app.handle().clone();
            thread::spawn(move || {
                let pending = Arc::new(AtomicBool::new(false));
                while handle.get_window("panel").is_some() {
                    thread::sleep(Duration::from_millis(32));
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
