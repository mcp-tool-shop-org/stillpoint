#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{
    Emitter, Manager,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

const TRAY_ID: &str = "stillpoint-tray";
const TRAY_TOOLTIP_DEFAULT: &str = "Stillpoint — Ambient Soundscape Mixer";
const TRAY_TOOLTIP_HIDDEN: &str = "Stillpoint — Running in system tray (click to restore)";
const HIDDEN_TO_TRAY_EVENT: &str = "stillpoint:hidden-to-tray";
const HIDDEN_TO_TRAY_NOTICE: &str =
    "Stillpoint minimized to the system tray. Open the Stillpoint tray icon to restore or quit.";

fn set_tray_tooltip(app: &tauri::AppHandle, tooltip: &str) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

fn hide_window_to_tray(window: &tauri::Window) {
    let app = window.app_handle();
    set_tray_tooltip(app, TRAY_TOOLTIP_HIDDEN);
    let _ = window.emit(HIDDEN_TO_TRAY_EVENT, HIDDEN_TO_TRAY_NOTICE);
    let _ = window.hide();
}

fn show_main_window(app: &tauri::AppHandle) {
    set_tray_tooltip(app, TRAY_TOOLTIP_DEFAULT);
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let show = MenuItem::with_id(app, "show", "Show Stillpoint", true, None::<&str>)?;
            let hide = MenuItem::with_id(app, "hide", "Hide to Tray", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Stillpoint", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &hide, &quit])?;

            TrayIconBuilder::with_id(TRAY_ID)
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip(TRAY_TOOLTIP_DEFAULT)
                .menu(&menu)
                .on_menu_event(|app, event| {
                    match event.id.as_ref() {
                        "show" => show_main_window(app),
                        "hide" => {
                            if let Some(w) = app.get_webview_window("main") {
                                set_tray_tooltip(app, TRAY_TOOLTIP_HIDDEN);
                                let _ = w.emit(HIDDEN_TO_TRAY_EVENT, HIDDEN_TO_TRAY_NOTICE);
                                let _ = w.hide();
                            }
                        }
                        "quit" => app.exit(0),
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                hide_window_to_tray(window);
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Stillpoint");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tray_icon_has_non_empty_id_and_accessible_tooltips() {
        assert!(!TRAY_ID.is_empty());
        assert!(TRAY_TOOLTIP_DEFAULT.contains("Stillpoint"));
        assert!(TRAY_TOOLTIP_HIDDEN.contains("system tray"));
        assert!(HIDDEN_TO_TRAY_NOTICE.contains("system tray"));
        assert!(!HIDDEN_TO_TRAY_EVENT.is_empty());
    }
}
