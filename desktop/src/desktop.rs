use super::*;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;

#[derive(Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Options {
    pub hide_dock: bool,
    pub hide_tab: bool,
    pub blur_hide: bool,
    pub motion: bool,
    pub tab_size: u8,
    pub tab_opacity: u8,
    pub glass: u8,
    pub radius: u8,
    pub reading: Reading,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Reading {
    pub grid: bool,
    pub continuous: bool,
    pub font: u8,
    pub density: u8,
    pub history: bool,
    pub preview: bool,
    pub muted: bool,
    pub resume: bool,
    pub speed: f32,
    pub volume: u8,
}

impl Default for Reading {
    fn default() -> Self {
        Self {
            grid: false,
            continuous: false,
            font: 14,
            density: 5,
            history: false,
            preview: false,
            muted: true,
            resume: false,
            speed: 1.,
            volume: 60,
        }
    }
}
impl Default for Options {
    fn default() -> Self {
        Self {
            hide_dock: false,
            hide_tab: false,
            blur_hide: false,
            motion: true,
            tab_size: 34,
            tab_opacity: 100,
            glass: 65,
            radius: 15,
            reading: Reading::default(),
        }
    }
}
impl Options {
    pub fn normalize(&mut self) {
        self.tab_size = self.tab_size.clamp(26, 48);
        self.tab_opacity = self.tab_opacity.clamp(35, 100);
        self.glass = self.glass.min(100);
        self.radius = self.radius.clamp(6, 20);
        let r = &mut self.reading;
        r.font = r.font.clamp(12, 18);
        r.density = r.density.clamp(4, 6);
        r.volume = r.volume.min(100);
        r.speed = r.speed.clamp(0.5, 2.);
    }
}

pub fn tray(app: &AppHandle) -> tauri::Result<()> {
    let menu = Menu::new(app)?;
    for (id, label) in [
        ("show", "展开小红薯"),
        ("hide", "立即隐藏"),
        ("settings", "设置…"),
        ("reload", "重新加载阅读页"),
        ("quit", "退出小红薯"),
    ] {
        menu.append(&MenuItem::with_id(app, id, label, true, None::<&str>)?)?;
    }
    TrayIconBuilder::with_id("kitten")
        .icon(tauri::image::Image::from_bytes(include_bytes!(
            "../ui/kitten.png"
        ))?)
        .tooltip("小红薯")
        .menu(&menu)
        .on_menu_event(|app, event| {
            let id = event.id().as_ref();
            if id == "quit" {
                app.exit(0);
                return;
            }
            if id == "reload" {
                if let Some(reader) = app.get_webview("reader") {
                    let _ = reader.reload();
                }
                return;
            }
            let Some(w) = app.get_window("panel") else {
                return;
            };
            let state = app.state::<Shared>();
            let Ok(mut panel) = state.try_lock() else {
                return;
            };
            match id {
                "hide" => {
                    let _ = conceal(&w, &mut panel);
                }
                "show" | "settings" => {
                    panel.settings = id == "settings";
                    panel.hold_outside = true;
                    panel.wait_for_exit = false;
                    let _ = set_folded(&w, &mut panel, false);
                    let _ = w.set_focus();
                }
                _ => {}
            }
        })
        .build(app)?;
    Ok(())
}

pub fn conceal(w: &Window, p: &mut Panel) -> UiResult {
    p.settings = false;
    p.folded = true;
    schedule_idle(w, p);
    p.slide = None;
    p.outside_since = None;
    if let Some(r) = w.app_handle().get_webview("reader") {
        let _ = r.eval("window.xhsPanel?.pause()");
    }
    w.hide().map_err(display)?;
    p.concealed = true;
    layout(w, p)
}

pub fn startup(app: &AppHandle, opts: &mut Options) {
    #[cfg(target_os = "macos")]
    if opts.hide_dock {
        let _ = app.set_dock_visibility(false);
    }
}

pub fn apply_system(app: &AppHandle, old: &Options, new: &Options) -> UiResult {
    #[cfg(target_os = "macos")]
    if old.hide_dock != new.hide_dock {
        app.set_dock_visibility(!new.hide_dock).map_err(display)?;
    }
    Ok(())
}

fn search_url(query: &str) -> UiResult<Url> {
    let keyword = query.trim();
    if keyword.is_empty() || keyword.chars().count() > 100 {
        return Err("请输入 1 至 100 个字".into());
    }
    let mut url = Url::parse("https://www.xiaohongshu.com/search_result").map_err(display)?;
    url.query_pairs_mut()
        .append_pair("keyword", keyword)
        .append_pair("source", "web_explore_feed")
        .append_pair("type", "51");
    Ok(url)
}

#[tauri::command]
pub fn search(webview: Webview, query: String) -> UiResult {
    accept_controls(&webview)?;
    let app = webview.app_handle();
    let reader = app.get_webview("reader").ok_or("阅读页尚未就绪")?;
    let url = search_url(&query)?;
    let keyword = serde_json::to_string(query.trim()).map_err(display)?;
    let fallback = serde_json::to_string(url.as_str()).map_err(display)?;
    reader
        .eval(format!(
            "if (!window.xhsPanel?.searchSite?.({keyword})) location.assign({fallback})"
        ))
        .map_err(display)?;
    // Login redirects may finish in a new document or inside the site's router.
    tauri::async_runtime::spawn(async move {
        for attempt in 1..=3 {
            tokio::time::sleep(Duration::from_secs(2)).await;
            if reader
                .eval(format!("window.xhsPanel?.checkSearch?.({})", attempt == 3))
                .is_err()
            {
                break;
            }
        }
    });
    let state = app.state::<Shared>();
    let mut panel = state.lock().map_err(display)?;
    panel.query = query.trim().to_owned();
    panel.hold_outside = true;
    panel.settings = false;
    layout(&webview.window(), &panel)
}

#[test]
fn search_encodes_one_keyword() {
    assert!(search_url("  ").is_err());
    let url = search_url("  猫 & C++ #1 ").unwrap();
    assert!(is_reader_url(&url));
    assert_eq!(url.path(), "/search_result");
    assert_eq!(url.query_pairs().next().unwrap().1, "猫 & C++ #1");
}

#[tauri::command]
pub async fn account_name(webview: Webview, profile: u32) -> UiResult<Option<String>> {
    accept_controls(&webview)?;
    let app = webview.app_handle();
    let state = app.state::<Shared>();
    let current = || -> UiResult<bool> {
        let panel = state.lock().map_err(display)?;
        Ok(panel.settings && panel.prefs.profile == profile)
    };
    if !current()? {
        return Ok(None);
    }
    let reader = app.get_webview("reader").ok_or("阅读页尚未就绪")?;
    let (tx, rx) = tokio::sync::oneshot::channel();
    let sender = Mutex::new(Some(tx));
    reader
        .eval_with_callback("window.xhsPanel?.accountName?.() ?? null", move |result| {
            if let Ok(mut sender) = sender.lock() {
                if let Some(tx) = sender.take() {
                    let _ = tx.send(result);
                }
            }
        })
        .map_err(display)?;
    let value = tokio::time::timeout(Duration::from_secs(2), rx)
        .await
        .map_err(display)?
        .map_err(display)?;
    if !current()? {
        return Ok(None);
    }
    let name: Option<String> = serde_json::from_str(&value).map_err(display)?;
    Ok(name.map(|s| s.chars().filter(|c| !c.is_control()).take(60).collect()))
}

#[cfg(target_os = "macos")]
fn valid_note(id: &str) -> bool {
    id.len() == 24 && id.bytes().all(|b| b.is_ascii_hexdigit())
}

#[cfg(target_os = "macos")]
pub fn reader_menu(app: &AppHandle, request: &str) {
    let state = app.state::<Shared>();
    let Ok(panel) = state.try_lock() else { return };
    if panel.folded || panel.settings {
        return;
    }
    drop(panel);
    if request == "search" {
        if let Some(view) = app.get_webview("controls") {
            let _ = view.set_focus();
            let _ = view.eval("document.getElementById('tools').click()");
        }
        return;
    }
    if !valid_note(request) {
        return;
    }
    if let Some(view) = app.get_webview("controls") {
        let _ = view.set_focus();
        let _ = view.eval(format!("window.showNoteActions?.('{request}')"));
    }
}

#[cfg(target_os = "macos")]
pub fn note_action(action: &str) -> UiResult {
    use std::io::Write;
    use std::process::{Command, Stdio};
    let (kind, id) = action.split_once(':').ok_or("无效笔记")?;
    if !valid_note(id) || !matches!(kind, "note-open" | "note-copy") {
        return Err("无效笔记".into());
    }
    let url = format!("https://www.xiaohongshu.com/explore/{id}");
    if kind == "note-open" {
        Command::new("/usr/bin/open")
            .arg(url)
            .status()
            .map_err(display)?
    } else {
        let mut child = Command::new("/usr/bin/pbcopy")
            .stdin(Stdio::piped())
            .spawn()
            .map_err(display)?;
        child
            .stdin
            .take()
            .ok_or("复制失败")?
            .write_all(url.as_bytes())
            .map_err(display)?;
        child.wait().map_err(display)?
    }
    .success()
    .then_some(())
    .ok_or_else(|| "操作失败".to_owned())
}

#[cfg(all(test, target_os = "macos"))]
#[test]
fn only_canonical_note_ids() {
    assert!(valid_note("0123456789abcdef01234567"));
    assert!(!valid_note("../explore/abc"));
    assert!(!valid_note("0123456789abcdef01234567?token=x"));
}
