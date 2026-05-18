use std::sync::{Arc, Mutex};

use tauri::Manager;
use serde_json::Value;

#[derive(Default)]
struct LanHostState {
    server: Option<tokio::task::JoinHandle<()>>,
    port: Option<u16>,
}

#[tauri::command]
async fn start_lan_host(
    app: tauri::AppHandle,
    options: Option<Value>,
) -> Result<(), String> {
    let state = app.state::<Arc<Mutex<LanHostState>>>();
    let mut state_guard = state.lock().unwrap();

    if state_guard.server.is_some() {
        return Err("LAN host server is already running".to_string());
    }

    // Parse port from options or use default 4010
    let port = if let Some(opts) = options {
        opts.get("port")
            .and_then(|p| p.as_u64())
            .map(|p| p as u16)
            .unwrap_or(4010)
    } else {
        4010
    };

    // TODO: Implement actual LAN host server logic here
    // For now, we'll just store the port and simulate server start
    state_guard.port = Some(port);
    
    // In a real implementation, we would spawn a Fastify server here
    // But since we're in Rust, we need to either:
    // 1. Use a Rust HTTP server (like axum) that can access the SQLite database
    // 2. Or create a separate Node.js process
    
    // For simplicity in this prototype, we'll simulate the server running
    println!("Starting LAN host server on port {}", port);
    
    Ok(())
}

#[tauri::command]
async fn stop_lan_host(app: tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<Arc<Mutex<LanHostState>>>();
    let mut state_guard = state.lock().unwrap();
    
    if state_guard.server.is_none() {
        return Err("LAN host server is not running".to_string());
    }
    
    // TODO: Stop the actual server
    state_guard.server = None;
    state_guard.port = None;
    
    println!("Stopping LAN host server");
    
    Ok(())
}

#[tauri::command]
async fn get_lan_host_status(app: tauri::AppHandle) -> Result<Value, String> {
    let state = app.state::<Arc<Mutex<LanHostState>>>();
    let state_guard = state.lock().unwrap();
    
    let status = serde_json::json!({
        "running": state_guard.server.is_some(),
        "port": state_guard.port
    });
    
    Ok(status)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let lan_host_state = Arc::new(Mutex::new(LanHostState::default()));
    
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .manage(lan_host_state)
        .invoke_handler(tauri::generate_handler![
            start_lan_host,
            stop_lan_host,
            get_lan_host_status
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}