use super::*;
#[path="compat.rs"] mod compat;
use std::os::windows::process::CommandExt;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{TrayIconBuilder, TrayIconEvent, MouseButton, MouseButtonState};

// No tray icon at launch. Keep a single icon for explicitly tucked-away windows.
const TRAY_ID: &str = "hamza-player";
#[derive(Default)]
struct TrayWindows(Mutex<Vec<String>>);

fn last_hidden(app:&AppHandle) -> Option<String> {
    let hidden = app.state::<TrayWindows>();
    let labels = hidden.0.lock().ok()?.clone();
    labels.into_iter().rev().find(|label| app.get_webview_window(label).is_some())
}

pub fn restored(app:&AppHandle, label:&str) {
    let hidden = app.state::<TrayWindows>();
    if let Ok(mut labels) = hidden.0.lock() { labels.retain(|s|s != label); }
    if last_hidden(app).is_none() {
        if let Some(tray)=app.tray_by_id(TRAY_ID) { let _=tray.set_visible(false); }
    }
}

fn reveal(app: &AppHandle) {
    if let Some(label)=last_hidden(app) {
        if let Some(w)=app.get_webview_window(&label) {
            if w.show().is_ok() {
                let _ = w.unminimize();
                let _ = w.set_focus();
                restored(app,&label);
            }
        }
    }
}

pub fn setup(app: &tauri::App) -> tauri::Result<()> {
    if let Ok(root) = app.path().app_cache_dir() {
        if let Ok(entries) = fs::read_dir(root.join("studio")) {
            for entry in entries.flatten() {
                let name = entry.file_name();
                let name = name.to_string_lossy();
                if name.strip_prefix("transcode-").and_then(|s|s.strip_suffix(".mp4")).is_some_and(|key|key.len()==32 && key.bytes().all(|b|b.is_ascii_hexdigit())) && entry.file_type().is_ok_and(|t|t.is_file()) {
                    let _ = fs::remove_file(entry.path());
                }
            }
        }
    }
    app.manage(TrayWindows::default());
    Ok(())
}

fn ensure_tray(app:&AppHandle) -> tauri::Result<()> {
    if let Some(tray)=app.tray_by_id(TRAY_ID) { return tray.set_visible(true); }
    let mut items = Vec::new();
    for (id,label) in [("show","فتح همزة · Open"),("previous","السابق · Previous"),("toggle","تشغيل / إيقاف · Play / Pause"),("next","التالي · Next"),("quit","خروج · Quit")] {
        items.push(MenuItem::with_id(app,id,label,true,None::<&str>)?);
    }
    let menu = Menu::new(app)?;
    for item in &items { menu.append(item)?; }
    let mut tray = TrayIconBuilder::with_id(TRAY_ID).tooltip("همزة · Hamza").menu(&menu).show_menu_on_left_click(false);
    if let Some(icon) = app.default_window_icon() { tray = tray.icon(icon.clone()); }
    tray.on_menu_event(|app,event| match event.id.as_ref() {
        "show" => reveal(app),
        "quit" => app.exit(0),
        action => if let Some(label)=last_hidden(app) { let _ = app.emit_to(label.as_str(),"studio-transport",action.to_string()); }
    }).on_tray_icon_event(|tray,event| {
        if matches!(event,TrayIconEvent::Click{button: MouseButton::Left,button_state: MouseButtonState::Up,..}) {
            reveal(tray.app_handle());
        }
    }).build(app)?;
    Ok(())
}

#[tauri::command]
pub fn studio_hide(window: WebviewWindow) -> Result<(),String> {
    let app=window.app_handle();
    ensure_tray(app).map_err(|e|e.to_string())?;
    {
        let hidden=app.state::<TrayWindows>();
        let mut labels=hidden.0.lock().map_err(|e|e.to_string())?;
        labels.retain(|s|s!=window.label());
        labels.push(window.label().to_string());
    }
    if let Err(e)=window.hide() {
        restored(app,window.label());
        return Err(e.to_string());
    }
    Ok(())
}

// Store only native picker grants, never accept a list of grants from web storage.
fn registry() -> Option<PathBuf> {
    Some(PathBuf::from(std::env::var_os("LOCALAPPDATA")?).join("com.aaz.player.studio").join("studio-choices.jsonl"))
}
static LOCK: Mutex<()> = Mutex::new(());
pub fn remember(paths: Vec<&str>) {
    use std::io::Write;
    let Ok(_guard) = LOCK.lock() else {return};
    let Some(path) = registry() else {return};
    if let Some(parent) = path.parent() { let _ = fs::create_dir_all(parent); }
    if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(path) {
        for raw in paths {
            if let Ok(p) = fs::canonicalize(raw) {
                if let Ok(json) = serde_json::to_string(&(p.is_dir(),p)) { let _ = writeln!(file,"{json}"); }
            }
        }
    }
}
pub fn restore(state: &AppState) {
    use std::io::{BufRead,BufReader};
    let Some(file) = registry().and_then(|p|File::open(p).ok()) else {return};
    if let (Ok(mut dirs),Ok(mut files)) = (state.authorized_dirs.lock(),state.authorized_files.lock()) {
        for line in BufReader::new(file).lines().map_while(Result::ok) {
            if let Ok((dir,path)) = serde_json::from_str::<(bool,PathBuf)>(&line) {
                if dir { dirs.insert(path); } else { files.insert(path); }
            }
        }
    }
}

#[tauri::command]
pub async fn studio_media(app: AppHandle,state: State<'_,AppState>,path:String,action:String) -> Result<String,String> {
    if !matches!(action.as_str(),"info"|"convert"|"reveal"|"audio"|"encode"|"sound") {return Err("Unsupported action".into())}
    let source = {
        let files = state.authorized_files.lock().map_err(|e|e.to_string())?;
        let dirs = state.authorized_dirs.lock().map_err(|e|e.to_string())?;
        validate_authorized_media_path(&path,&files,&dirs,true).map_err(|_|"Reopen file to authorize".to_string())?
    };
    if action=="reveal" {
        Command::new("explorer.exe").arg("/select,").arg(source).spawn().map_err(|e|e.to_string())?;
        return Ok(String::new());
    }
    let folder = app.path().app_cache_dir().map_err(|e|e.to_string())?.join("studio");
    let tool = if action=="info" {"ffprobe.exe"} else {"ffmpeg.exe"};
    let binary = std::env::current_exe().map_err(|e|e.to_string())?.with_file_name("codecs").join(tool);
    let (result,output) = tauri::async_runtime::spawn_blocking(move || -> Result<(String,Option<PathBuf>),String> {
        let mut cmd=Command::new(&binary);
        cmd.creation_flags(0x08000000).args(["-v","error","-protocol_whitelist","file"]);
        if action=="info" {
            let data=cmd.args(["-show_format","-show_streams","-show_chapters","-of","json"]).arg(source).output().map_err(|e|e.to_string())?;
            return Ok((String::from_utf8_lossy(&data.stdout).into_owned(),None));
        }
        fs::create_dir_all(&folder).map_err(|e|e.to_string())?;
        let mut nonce=[0u8;16];
        getrandom::getrandom(&mut nonce).map_err(|e|e.to_string())?;
        let dest=folder.join(format!("transcode-{:032x}.mp4",u128::from_le_bytes(nonce)));
        compat::prepare(binary.parent().ok_or("Missing executable folder")?,&source,&dest,&action)?;
        Ok((build_media_url(&dest),Some(dest)))
    }).await.map_err(|e|e.to_string())??;
    if let Some(file)=output {authorize_file_path(&state,&file);}
    Ok(result)
}
