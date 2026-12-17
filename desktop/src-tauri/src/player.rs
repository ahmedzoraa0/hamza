use super::*;
#[path = "compat.rs"]
mod compat;
use std::os::windows::process::CommandExt;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

// No tray icon at launch. Keep a single icon for explicitly tucked-away windows.
const TRAY_ID: &str = "hamza-player";
#[derive(Default)]
struct TrayWindows(Mutex<Vec<String>>);

fn last_hidden(app: &AppHandle) -> Option<String> {
    let hidden = app.state::<TrayWindows>();
    let labels = hidden.0.lock().ok()?.clone();
    labels
        .into_iter()
        .rev()
        .find(|label| app.get_webview_window(label).is_some())
}

pub fn restored(app: &AppHandle, label: &str) {
    let hidden = app.state::<TrayWindows>();
    if let Ok(mut labels) = hidden.0.lock() {
        labels.retain(|s| s != label);
    }
    if last_hidden(app).is_none() {
        if let Some(tray) = app.tray_by_id(TRAY_ID) {
            let _ = tray.set_visible(false);
        }
    }
}

fn reveal(app: &AppHandle) {
    if let Some(label) = last_hidden(app) {
        if let Some(w) = app.get_webview_window(&label) {
            if w.show().is_ok() {
                let _ = w.unminimize();
                let _ = w.set_focus();
                restored(app, &label);
            }
        }
    }
}

pub fn setup(app: &tauri::App) -> tauri::Result<()> {
    if let Ok(root) = app.path().app_cache_dir() {
        if let Ok(entries) = fs::read_dir(root.join("media-cache")) {
            for entry in entries.flatten() {
                let name = entry.file_name();
                let name = name.to_string_lossy();
                if name
                    .strip_prefix("transcode-")
                    .and_then(|s| s.strip_suffix(".mp4"))
                    .is_some_and(|key| {
                        key.len() == 32 && key.bytes().all(|b| b.is_ascii_hexdigit())
                    })
                    && entry.file_type().is_ok_and(|t| t.is_file())
                {
                    let _ = fs::remove_file(entry.path());
                }
            }
        }
    }
    app.manage(TrayWindows::default());
    Ok(())
}

fn ensure_tray(app: &AppHandle) -> tauri::Result<()> {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        return tray.set_visible(true);
    }
    let mut items = Vec::new();
    for (id, label) in [
        ("show", "فتح همزة بلاير · Open"),
        ("previous", "السابق · Previous"),
        ("toggle", "تشغيل / إيقاف · Play / Pause"),
        ("next", "التالي · Next"),
        ("quit", "خروج · Quit"),
    ] {
        items.push(MenuItem::with_id(app, id, label, true, None::<&str>)?);
    }
    let menu = Menu::new(app)?;
    for item in &items {
        menu.append(item)?;
    }
    let mut tray = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip("همزة بلاير")
        .menu(&menu)
        .show_menu_on_left_click(false);
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.on_menu_event(|app, event| match event.id.as_ref() {
        "show" => reveal(app),
        "quit" => app.exit(0),
        action => {
            if let Some(label) = last_hidden(app) {
                let _ = app.emit_to(label.as_str(), "player-transport", action.to_string());
            }
        }
    })
    .on_tray_icon_event(|tray, event| {
        if matches!(
            event,
            TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            }
        ) {
            reveal(tray.app_handle());
        }
    })
    .build(app)?;
    Ok(())
}

#[tauri::command]
pub fn player_hide(window: WebviewWindow) -> Result<(), String> {
    let app = window.app_handle();
    ensure_tray(app).map_err(|e| e.to_string())?;
    {
        let hidden = app.state::<TrayWindows>();
        let mut labels = hidden.0.lock().map_err(|e| e.to_string())?;
        labels.retain(|s| s != window.label());
        labels.push(window.label().to_string());
    }
    if let Err(e) = window.hide() {
        restored(app, window.label());
        return Err(e.to_string());
    }
    Ok(())
}

// Store only native picker grants, never accept a list of grants from web storage.
fn registry() -> Option<PathBuf> {
    Some(
        PathBuf::from(std::env::var_os("LOCALAPPDATA")?)
            .join("com.hamza.player")
            .join("access.jsonl"),
    )
}
static LOCK: Mutex<()> = Mutex::new(());
fn choices(path: &Path) -> HashSet<(bool, PathBuf)> {
    use std::io::{BufRead, BufReader};
    let Ok(file) = File::open(path) else {
        return HashSet::new();
    };
    BufReader::new(file)
        .lines()
        .map_while(Result::ok)
        .filter_map(|line| serde_json::from_str::<(bool, PathBuf)>(&line).ok())
        .filter(|(_, path)| path.is_absolute())
        .collect()
}
fn consent(path: &Path) -> PathBuf {
    path.with_file_name("remember-access.enabled")
}
pub fn remember(paths: Vec<&str>) {
    let Ok(_guard) = LOCK.lock() else { return };
    let Some(path) = registry() else { return };
    if !consent(&path).is_file() {
        return;
    }
    let mut seen = choices(&path);
    if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(path) {
        for raw in paths {
            if let Ok(p) = fs::canonicalize(raw) {
                let record = (p.is_dir(), p);
                if seen.insert(record.clone()) {
                    if let Ok(json) = serde_json::to_string(&record) {
                        let _ = writeln!(file, "{json}");
                    }
                }
            }
        }
    }
}
// Saving a playlist retains only the individual media files it needs.
// Broad picker grants remain opt-in and use the separate choices registry.
fn playlist_file(path: &Path) -> PathBuf {
    path.with_file_name("playlist-access.jsonl")
}
fn playlist_off(path: &Path) -> PathBuf {
    path.with_file_name("playlist-access.disabled")
}

fn save_playlist_access(state: &AppState, path: &Path, paths: Vec<String>) -> Result<bool, String> {
    if paths.len() > 1000 || paths.iter().any(|p| p.len() > 8192) {
        return Err("Invalid media batch".into());
    }
    let files = state
        .authorized_files
        .lock()
        .map_err(|e| e.to_string())?
        .clone();
    let dirs = state
        .authorized_dirs
        .lock()
        .map_err(|e| e.to_string())?
        .clone();
    let checked: Vec<_> = paths
        .iter()
        .filter_map(|raw| validate_authorized_media_path(raw, &files, &dirs, true).ok())
        .collect();
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    if playlist_off(path).exists() {
        return Ok(false);
    }
    if checked.is_empty() {
        return Ok(paths.is_empty());
    }
    fs::create_dir_all(path.parent().ok_or("Invalid app directory")?).map_err(|e| e.to_string())?;
    let target = playlist_file(path);
    let mut seen = choices(&target);
    let mut file = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(target)
        .map_err(|e| e.to_string())?;
    let complete = checked.len() == paths.len();
    for media in checked {
        let record = (false, media);
        if seen.insert(record.clone()) {
            let json = serde_json::to_string(&record).map_err(|e| e.to_string())?;
            writeln!(file, "{json}").map_err(|e| e.to_string())?;
        }
    }
    Ok(complete)
}

#[tauri::command]
pub async fn player_save_access(app: AppHandle, paths: Vec<String>) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = registry().ok_or("Missing app data")?;
        save_playlist_access(&app.state::<AppState>(), &path, paths)
    })
    .await
    .map_err(|e| e.to_string())?
}

fn restore_playlist_access(state: &AppState, path: &Path) {
    if playlist_off(path).exists() {
        return;
    }
    let entries = choices(&playlist_file(path));
    if let Ok(mut files) = state.authorized_files.lock() {
        files.extend(
            entries
                .into_iter()
                .filter(|(dir, p)| !dir && is_supported_media_ext(&path_ext_lower(p)))
                .map(|v| v.1),
        );
    }
}

pub fn restore(state: &AppState) {
    let Some(path) = registry() else { return };
    restore_playlist_access(state, &path);
    if !consent(&path).is_file() {
        let _ = fs::remove_file(path);
        return;
    }
    let entries = choices(&path);
    if let Ok(mut dirs) = state.authorized_dirs.lock() {
        dirs.extend(entries.iter().filter(|v| v.0).map(|v| v.1.clone()));
    }
    if let Ok(mut files) = state.authorized_files.lock() {
        files.extend(entries.into_iter().filter(|v| !v.0).map(|v| v.1));
    }
}
#[tauri::command]
pub fn player_privacy(app: AppHandle, action: String) -> Result<serde_json::Value, String> {
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    let path = registry().ok_or("Missing app data")?;
    let marker = consent(&path);
    let remove = |p: &Path| match fs::remove_file(p) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e.to_string()),
    };
    match action.as_str() {
        "enable" => {
            fs::create_dir_all(path.parent().ok_or("Invalid app directory")?)
                .map_err(|e| e.to_string())?;
            if !marker.exists() {
                remove(&path)?;
            }
            fs::write(&marker, b"1").map_err(|e| e.to_string())?;
        }
        "disable" => {
            remove(&marker)?;
            remove(&path)?;
        }
        "playlist-on" => remove(&playlist_off(&path))?,
        "playlist-off" => {
            fs::create_dir_all(path.parent().ok_or("Invalid app directory")?)
                .map_err(|e| e.to_string())?;
            fs::write(playlist_off(&path), b"1").map_err(|e| e.to_string())?;
            remove(&playlist_file(&path))?;
        }
        "forget" => {
            remove(&path)?;
            remove(&playlist_file(&path))?;
        }
        "clean" | "status" => {}
        _ => return Err("Unknown preference".into()),
    }
    let cache = app
        .path()
        .app_cache_dir()
        .map_err(|e| e.to_string())?
        .join("media-cache");
    let mut bytes = 0u64;
    let protected = LEASES
        .lock()
        .map_err(|e| e.to_string())?
        .iter()
        .map(|(_, p)| p.clone())
        .collect::<HashSet<_>>();
    if let Ok(entries) = fs::read_dir(cache) {
        for entry in entries.flatten() {
            let name = entry.file_name();
            let Some(key) = name
                .to_str()
                .and_then(|s| s.strip_prefix("transcode-"))
                .and_then(|s| s.strip_suffix(".mp4"))
            else {
                continue;
            };
            if key.len() != 32
                || !key.bytes().all(|b| b.is_ascii_hexdigit())
                || !entry.file_type().is_ok_and(|t| t.is_file())
            {
                continue;
            }
            let Ok(p) = fs::canonicalize(entry.path()) else {
                continue;
            };
            if action == "clean" && !protected.contains(&p) && !busy(&p) {
                remove(&p)?
            } else if let Ok(m) = entry.metadata() {
                bytes += m.len()
            }
        }
    }
    Ok(
        serde_json::json!({"bytes":bytes,"remember":marker.is_file(),"playlist":!playlist_off(&path).exists(),"count":choices(&path).len()+choices(&playlist_file(&path)).len()}),
    )
}
struct Job {
    id: String,
    dest: PathBuf,
    cancelled: Arc<AtomicBool>,
}
static JOBS: Mutex<Vec<Job>> = Mutex::new(Vec::new());
// Track completed temporary outputs separately from user-selected paths.
static LEASES: Mutex<Vec<(String, PathBuf)>> = Mutex::new(Vec::new());
#[tauri::command]
pub fn player_retire(state: State<'_, AppState>, job: String) {
    let path = LEASES.lock().ok().and_then(|mut items| {
        let idx = items.iter().position(|(id, _)| *id == job)?;
        Some(items.swap_remove(idx).1)
    });
    if let Some(p) = path {
        if let Ok(mut files) = state.authorized_files.lock() {
            files.remove(&p);
        }
    }
}
fn busy(path: &Path) -> bool {
    JOBS.lock()
        .map(|jobs| {
            jobs.iter()
                .any(|j| fs::canonicalize(&j.dest).is_ok_and(|value| value == path))
        })
        .unwrap_or(true)
}
struct Ticket(String);
impl Drop for Ticket {
    fn drop(&mut self) {
        if let Ok(mut jobs) = JOBS.lock() {
            jobs.retain(|j| j.id != self.0);
        }
    }
}
#[tauri::command]
pub fn player_cancel(job: String) {
    if let Ok(jobs) = JOBS.lock() {
        if let Some(item) = jobs.iter().find(|v| v.id == job) {
            item.cancelled.store(true, Ordering::Release);
        }
    }
}
// Only an active conversion ticket can be read. Never accept a path from the frontend.
#[tauri::command]
pub fn player_chunk(job: String, offset: u64) -> Result<tauri::ipc::Response, String> {
    let path = {
        let jobs = JOBS.lock().map_err(|e| e.to_string())?;
        jobs.iter()
            .find(|v| v.id == job)
            .ok_or("Finished")?
            .dest
            .clone()
    };
    let mut data = Vec::<u8>::new();
    if let Ok(mut file) = File::open(path) {
        file.seek(SeekFrom::Start(offset))
            .map_err(|e| e.to_string())?;
        file.take(512 * 1024)
            .read_to_end(&mut data)
            .map_err(|e| e.to_string())?;
    }
    Ok(tauri::ipc::Response::new(data))
}
#[tauri::command]
pub async fn player_media(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
    action: String,
    job: Option<String>,
    audio: Option<u32>,
    video: Option<u32>,
    stream: Option<bool>,
    subtitle: Option<u32>,
) -> Result<String, String> {
    if !matches!(
        action.as_str(),
        "info" | "subtitle" | "convert" | "reveal" | "audio" | "encode" | "sound"
    ) {
        return Err("Unsupported action".into());
    }
    let source = {
        let files = state.authorized_files.lock().map_err(|e| e.to_string())?;
        let dirs = state.authorized_dirs.lock().map_err(|e| e.to_string())?;
        validate_authorized_media_path(&path, &files, &dirs, true)
            .map_err(|_| "Reopen file to authorize".to_string())?
    };
    if action == "reveal" {
        Command::new(system_tool("explorer.exe"))
            .arg("/select,")
            .arg(source)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(String::new());
    }
    let folder = app
        .path()
        .app_cache_dir()
        .map_err(|e| e.to_string())?
        .join("media-cache");
    let tool = if action == "info" {
        "ffprobe.exe"
    } else {
        "ffmpeg.exe"
    };
    let binary = std::env::current_exe()
        .map_err(|e| e.to_string())?
        .with_file_name("codecs")
        .join(tool);
    let (result, output) = tauri::async_runtime::spawn_blocking(
        move || -> Result<(String, Option<PathBuf>), String> {
            let mut cmd = Command::new(&binary);
            cmd.creation_flags(0x08000000)
                .args(["-v", "error", "-protocol_whitelist", "file"]);
            if action == "info" {
                let data = cmd
                    .args([
                        "-show_format",
                        "-show_streams",
                        "-show_chapters",
                        "-of",
                        "json",
                    ])
                    .arg(source)
                    .output()
                    .map_err(|e| e.to_string())?;
                return Ok((String::from_utf8_lossy(&data.stdout).into_owned(), None));
            }
            if action == "subtitle" {
                let idx = subtitle.ok_or("Missing subtitle index")?;
                let mut child = cmd
                    .args(["-nostdin", "-i"])
                    .arg(source)
                    .arg("-map")
                    .arg(format!("0:{idx}"))
                    .args(["-c:s", "webvtt", "-f", "webvtt", "pipe:1"])
                    .stdout(std::process::Stdio::piped())
                    .spawn()
                    .map_err(|e| e.to_string())?;
                let mut data = Vec::new();
                let read = child
                    .stdout
                    .take()
                    .ok_or("Missing pipe")?
                    .take(8 * 1024 * 1024 + 1)
                    .read_to_end(&mut data);
                if read.is_err() || data.len() > 8 * 1024 * 1024 {
                    let _ = child.kill();
                    let _ = child.wait();
                    return Err("Subtitle too large".into());
                }
                if !child.wait().map_err(|e| e.to_string())?.success() {
                    return Err("Unsupported subtitle".into());
                }
                return Ok((String::from_utf8_lossy(&data).into_owned(), None));
            }
            fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
            let mut nonce = [0u8; 16];
            getrandom::getrandom(&mut nonce).map_err(|e| e.to_string())?;
            let dest = folder.join(format!("transcode-{:032x}.mp4", u128::from_le_bytes(nonce)));
            let id = job.ok_or("Missing ticket")?;
            if id.len() != 36 || !id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-') {
                return Err("Invalid ticket".into());
            }
            let stop = Arc::new(AtomicBool::new(false));
            {
                let mut jobs = JOBS.lock().map_err(|e| e.to_string())?;
                if jobs.len() >= 2 || jobs.iter().any(|j| j.id == id) {
                    return Err("BUSY".into());
                }
                jobs.push(Job {
                    id: id.clone(),
                    dest: dest.clone(),
                    cancelled: stop.clone(),
                });
            }
            let _ticket = Ticket(id.clone());
            compat::convert(
                binary.parent().ok_or("Missing executable folder")?,
                &source,
                &dest,
                &action,
                audio,
                video,
                stream.unwrap_or(false),
                || stop.load(Ordering::Acquire),
            )?;
            let canon = fs::canonicalize(&dest).map_err(|e| e.to_string())?;
            LEASES.lock().map_err(|e| e.to_string())?.push((id, canon));
            Ok((build_media_url(&dest), Some(dest)))
        },
    )
    .await
    .map_err(|e| e.to_string())??;
    if let Some(file) = output {
        authorize_file_path(&state, &file);
    }
    Ok(result)
}

#[cfg(test)]
#[test]
fn playlist_access_restart() {
    let dir = std::env::temp_dir().join(format!("hamza-grants-{}", std::process::id()));
    fs::create_dir(&dir).unwrap();
    let registry = dir.join("choices.jsonl");
    let folder = dir.join("موسيقى");
    fs::create_dir(&folder).unwrap();
    let saved = folder.join("001.mp4");
    let other = folder.join("002.mp4");
    let outside = dir.join("other.mp4");
    for f in [&saved, &other, &outside] {
        fs::write(f, b"media").unwrap();
    }
    let first = AppState::default();
    authorize_dir_path(&first, &folder);
    let paths = |p: &Path| vec![p.to_string_lossy().into_owned()];
    assert!(save_playlist_access(&first, &registry, paths(&saved)).unwrap());
    assert!(!save_playlist_access(&first, &registry, paths(&outside)).unwrap());
    drop(first);
    let next = AppState::default();
    restore_playlist_access(&next, &registry);
    let files = next.authorized_files.lock().unwrap();
    assert_eq!(files.len(), 1);
    assert!(files.contains(&fs::canonicalize(&saved).unwrap()));
    assert!(next.authorized_dirs.lock().unwrap().is_empty());
    fs::write(playlist_off(&registry), b"1").unwrap();
    let private = AppState::default();
    restore_playlist_access(&private, &registry);
    assert!(private.authorized_files.lock().unwrap().is_empty());
    fs::remove_dir_all(dir).unwrap();
}
