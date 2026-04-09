use std::sync::Mutex;
use tauri::{Manager, WindowEvent};
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri::path::BaseDirectory;

// ─── State: holds the sidecar child process handle ───
struct SidecarState {
    child: Mutex<Option<CommandChild>>,
}

// ─── Tauri command: frontend can call this to check sidecar status ───
#[tauri::command]
fn is_backend_running(state: tauri::State<'_, SidecarState>) -> bool {
    state.child.lock().unwrap().is_some()
}

// ─── App entry point ───
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(SidecarState {
            child: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![is_backend_running])
        .setup(|app| {
            // ── Resolve backend entry point from Resources ──
            // In dev mode, this usually resolution is to backend/dist/index.js
            let backend_dir = app.path().resolve("../backend", tauri::path::BaseDirectory::Resource)
                .expect("failed to resolve backend path");

            println!("[tauri] Spawning node sidecar in directory: {:?}", backend_dir);

            // ── Spawn the sidecar backend (renamed node.exe) ──
            let shell = app.shell();
            let sidecar_command = shell
                .sidecar("backend")
                .expect("failed to create sidecar command")
                .current_dir(backend_dir.clone())
                .args(["dist/index.js"]);

            let (mut rx, child) = sidecar_command
                .spawn()
                .expect("failed to spawn sidecar");

            // Store the child handle in managed state
            let state = app.state::<SidecarState>();
            *state.child.lock().unwrap() = Some(child);

            // ── Log sidecar stdout/stderr in a background async task ──
            tauri::async_runtime::spawn(async move {
                while let Some(event) = rx.recv().await {
                    match event {
                        CommandEvent::Stdout(line) => {
                            let output = String::from_utf8_lossy(&line);
                            println!("[backend stdout] {}", output);
                        }
                        CommandEvent::Stderr(line) => {
                            let output = String::from_utf8_lossy(&line);
                            eprintln!("[backend stderr] {}", output);
                        }
                        CommandEvent::Terminated(payload) => {
                            println!(
                                "[backend] process terminated with code: {:?}, signal: {:?}",
                                payload.code, payload.signal
                            );
                        }
                        _ => {}
                    }
                }
            });

            Ok(())
        })
        // ── CRITICAL: Kill sidecar when the window is closed ──
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { .. } = event {
                println!("[tauri] Window close requested — killing sidecar...");

                let state = window.state::<SidecarState>();
                let mut child_lock = state.child.lock().unwrap();

                // .take() consumes the handle so it can only be killed once
                if let Some(child) = child_lock.take() {
                    match child.kill() {
                        Ok(_) => println!("[tauri] Sidecar killed successfully."),
                        Err(e) => eprintln!("[tauri] Failed to kill sidecar: {}", e),
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
