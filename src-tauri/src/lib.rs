use serde::{Deserialize, Serialize};
use std::process::Command;
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Runtime,
};

struct AppState {
    server_pid: Mutex<Option<u32>>,
    server_port: Mutex<u16>,
}

#[derive(Clone, Serialize, Deserialize)]
struct HealthStatus {
    running: bool,
    port: u16,
    pid: Option<u32>,
}

#[derive(Clone, Serialize)]
struct ForgepilotConfig {
    version: String,
    data_dir: String,
    config_dir: String,
}

#[tauri::command]
fn get_health(state: tauri::State<AppState>) -> HealthStatus {
    let port = *state.server_port.lock().unwrap();
    let pid = *state.server_pid.lock().unwrap();
    HealthStatus { running: pid.is_some(), port, pid }
}

#[tauri::command]
fn start_server(state: tauri::State<AppState>) -> Result<String, String> {
    let port = *state.server_port.lock().unwrap();
    let mut pid_guard = state.server_pid.lock().unwrap();
    if pid_guard.is_some() {
        return Ok(format!("Server already running on port {}", port));
    }
    let binary = std::env::current_exe().map_err(|e| e.to_string())?;
    let child = Command::new(&binary)
        .args(["web", "--port", &port.to_string()])
        .spawn()
        .map_err(|e| e.to_string())?;
    *pid_guard = Some(child.id());
    Ok(format!("Server started on port {}", port))
}

#[tauri::command]
fn stop_server(state: tauri::State<AppState>) -> Result<String, String> {
    let mut pid_guard = state.server_pid.lock().unwrap();
    if let Some(pid) = pid_guard.take() {
        #[cfg(windows)]
        {
            let _ = Command::new("taskkill").args(["/PID", &pid.to_string(), "/F"]).spawn();
        }
        #[cfg(not(windows))]
        {
            let _ = Command::new("kill").args(["-9", &pid.to_string()]).spawn();
        }
    }
    Ok("Server stopped".to_string())
}

#[tauri::command]
fn get_config() -> ForgepilotConfig {
    let data_dir = dirs::data_local_dir()
        .map(|p| p.join("ForgePilot"))
        .unwrap_or_default()
        .to_string_lossy()
        .to_string();
    let config_dir = dirs::config_dir()
        .map(|p| p.join("ForgePilot"))
        .unwrap_or_default()
        .to_string_lossy()
        .to_string();
    ForgepilotConfig {
        version: "1.2.0".to_string(),
        data_dir,
        config_dir,
    }
}

#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    open::that(&url).map_err(|e| e.to_string())
}

fn setup_tray<R: Runtime>(app: &AppHandle<R>) -> Result<(), Box<dyn std::error::Error>> {
    let open_i = MenuItem::with_id(app, "open", "Open", true, None::<&str>)?;
    let hide_i = MenuItem::with_id(app, "hide", "Hide", true, None::<&str>)?;
    let sync_i = MenuItem::with_id(app, "sync", "Sync Sources", true, None::<&str>)?;
    let quit_i = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open_i, &hide_i, &sync_i, &quit_i])?;

    let _tray = TrayIconBuilder::with_id("main-tray")
        .tooltip("ForgePilot — Click to open")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
            "hide" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.hide();
                }
            }
            "sync" => {
                let _ = app.emit("tray-sync", ());
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        })
        .build(app)?;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .manage(AppState {
            server_pid: Mutex::new(None),
            server_port: Mutex::new(3000),
        })
        .setup(|app| {
            #[cfg(desktop)]
            {
                setup_tray(app.handle())?;

                // Start background server
                let state = app.state::<AppState>();
                let port = *state.server_port.lock().unwrap();
                let binary = std::env::current_exe().ok();
                if let Some(binary) = binary {
                    if let Ok(child) = Command::new(&binary)
                        .args(["web", "--port", &port.to_string()])
                        .spawn()
                    {
                        *state.server_pid.lock().unwrap() = Some(child.id());
                    }
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // Hide instead of close — keep running in tray
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_health,
            start_server,
            stop_server,
            get_config,
            open_url,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}