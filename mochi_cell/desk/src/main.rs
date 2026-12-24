//! 모찌셀 — 엑셀 파일 편집기 (Windows 데스크톱)
//!
//! - 창 안의 화면은 빌드할 때 넣은 웹 화면(mochi_cell/app)이다.
//! - 탐색기에서 연 파일은 cell_read 로 화면에 넘기고, 저장하면 cell_write 로 그 파일에만 다시 쓴다.
//! - 동원LABS 로그인 · 자동 업데이트는 mozzi.rs 가 하고, 화면 표시는 overlay.js 가 한다.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod mozzi;

use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use std::time::Duration;

use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

/// 명령줄로 받은 파일. 화면이 고칠 수 있는 파일은 이것 하나뿐이다
static OPENED: OnceLock<Option<PathBuf>> = OnceLock::new();
/// 저장하지 않은 내용이 있나
static DIRTY: AtomicBool = AtomicBool::new(false);

fn opened() -> Option<&'static PathBuf> {
    OPENED.get().and_then(Option::as_ref)
}

#[tauri::command]
fn mozzi_state() -> serde_json::Value {
    mozzi::snapshot()
}

#[tauri::command]
fn mozzi_action(name: String, arg: serde_json::Value) {
    mozzi::action(&name, &arg);
}

#[tauri::command]
fn cell_opened() -> Option<String> {
    opened().and_then(|p| p.file_name()).map(|n| n.to_string_lossy().into_owned())
}

#[tauri::command(async)]
fn cell_read() -> Result<Response, String> {
    let path = opened().ok_or("열 파일이 없습니다.")?;
    std::fs::read(path).map(Response::new).map_err(|e| format!("파일을 읽지 못했습니다: {e}"))
}

/// 옆에 임시 파일로 다 쓴 다음 바꿔치기한다 (저장하다 꺼져도 원래 파일이 깨지지 않게)
#[tauri::command(async)]
fn cell_write(request: Request<'_>) -> Result<(), String> {
    let path = opened().ok_or("저장할 파일이 없습니다.")?;
    let bytes: Vec<u8> = match request.body() {
        InvokeBody::Raw(b) => b.clone(),
        InvokeBody::Json(v) => serde_json::from_value(v.clone()).map_err(|_| "저장할 내용을 받지 못했습니다.")?,
    };
    if !bytes.starts_with(b"PK") {
        return Err("저장할 내용이 올바르지 않습니다. 원래 파일은 그대로 있습니다.".into());
    }
    let busy = |e: std::io::Error| format!("저장하지 못했습니다. 다른 프로그램에서 열려 있으면 닫고 다시 저장해 주세요. ({e})");
    if std::fs::metadata(path).is_ok_and(|m| m.permissions().readonly()) {
        return Err("읽기 전용 파일입니다. [파일 → 다른 이름으로 저장]을 써 주세요.".into());
    }
    let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let temp = path.with_file_name(format!("~{}_{name}.tmp", std::process::id()));
    let done = std::fs::File::create(&temp)
        .and_then(|mut f| f.write_all(&bytes).and_then(|()| f.sync_all()))
        .and_then(|()| std::fs::rename(&temp, path));
    done.map_err(|e| {
        let _ = std::fs::remove_file(&temp);
        busy(e)
    })
}

#[tauri::command]
fn cell_dirty(dirty: bool) {
    DIRTY.store(dirty, Ordering::Relaxed);
}

#[tauri::command]
fn cell_close(app: AppHandle) {
    app.exit(0);
}

/// 빌드할 때의 점검 결과: 문제가 있으면 0이 아닌 값으로 끝낸다
#[tauri::command]
fn cell_selftest(app: AppHandle, error: Option<String>) {
    if !selftest() {
        return;
    }
    if let Some(e) = &error {
        let _ = std::fs::write("selftest.log", e);
    }
    app.exit(i32::from(error.is_some()));
}

fn selftest() -> bool {
    std::env::args().any(|a| a == "--selftest")
}

const OVERLAY: &str = include_str!("../overlay.js");

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.iter().any(|a| a == "--version") {
        println!("{} {}", mozzi::APP_NAME, mozzi::VERSION);
        return;
    }
    let file = args.iter().find(|a| !a.starts_with("--")).map(PathBuf::from).filter(|p| p.is_file());
    let _ = OPENED.set(file);

    let result = tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            mozzi_state, mozzi_action, cell_opened, cell_read, cell_write, cell_dirty, cell_close, cell_selftest
        ])
        .setup(|app| {
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title(mozzi::APP_NAME)
                .inner_size(1440.0, 900.0)
                .min_inner_size(800.0, 560.0)
                .center()
                // 파일을 끌어다 놓는 것은 화면(웹)이 직접 받는다
                .disable_drag_drop_handler();
            if selftest() {
                window.initialization_script("window.__selftest = true;").build()?;
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_secs(90));
                    let _ = std::fs::write("selftest.log", "90초 안에 끝나지 않음");
                    handle.exit(2);
                });
                return Ok(());
            }
            window.initialization_script(OVERLAY).build()?;
            // 0.5초마다 서버 응답 처리 · 로그인 확인 · 자동 업데이트
            let handle = app.handle().clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_millis(500));
                if mozzi::tick() {
                    handle.exit(0);
                    break;
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            // 저장하지 않은 내용이 있으면 바로 닫지 않고 화면에서 물어본다
            if let WindowEvent::CloseRequested { api, .. } = event {
                if DIRTY.load(Ordering::Relaxed) {
                    if let Some(w) = window.app_handle().get_webview_window(window.label()) {
                        if w.eval("window.__closeAsk && window.__closeAsk()").is_ok() {
                            api.prevent_close();
                        }
                    }
                }
            }
        })
        .run(tauri::generate_context!());
    if let Err(e) = result {
        eprintln!("모찌셀을 시작하지 못했어요: {e}");
        std::process::exit(1);
    }
}
