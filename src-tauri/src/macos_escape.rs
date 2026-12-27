use std::sync::atomic::{AtomicBool, Ordering};

static DISMISSABLE_SURFACE_ACTIVE: AtomicBool = AtomicBool::new(false);

pub fn set_dismissable_surface_active(active: bool) {
    DISMISSABLE_SURFACE_ACTIVE.store(active, Ordering::SeqCst);
}

pub fn is_dismissable_surface_active() -> bool {
    DISMISSABLE_SURFACE_ACTIVE.load(Ordering::SeqCst)
}

/// Pure decision predicate determining whether AppKit `Escape` key-down should be
/// intercepted and forwarded into the main WebView rather than exiting native fullscreen.
pub fn should_intercept_escape(
    key_code: u16,
    has_blocking_modifiers: bool,
    is_fullscreen: bool,
    is_main_window: bool,
    has_dismissable_surface: bool,
) -> bool {
    key_code == 53
        && !has_blocking_modifiers
        && is_fullscreen
        && is_main_window
        && has_dismissable_surface
}

#[cfg(target_os = "macos")]
pub fn install_fullscreen_escape_monitor(app_handle: tauri::AppHandle) {
    use std::cell::RefCell;
    use std::ffi::c_void;
    use std::ptr::NonNull;

    use block2::RcBlock;
    use objc2::rc::Retained;
    use objc2::runtime::AnyObject;
    use objc2::MainThreadMarker;
    use objc2_app_kit::{NSEvent, NSEventMask, NSEventModifierFlags, NSWindowStyleMask};
    use tauri::Manager;

    thread_local! {
        static ESCAPE_MONITOR: RefCell<Option<Retained<AnyObject>>> = const { RefCell::new(None) };
    }

    ESCAPE_MONITOR.with(|cell| {
        if cell.borrow().is_some() {
            return;
        }

        let block = RcBlock::new(move |event_ptr: NonNull<NSEvent>| -> *mut NSEvent {
            // SAFETY: AppKit invokes local event monitors on the main thread with a valid NSEvent pointer.
            let event = unsafe { event_ptr.as_ref() };

            // Key code 53 is the hardware Escape key on macOS keyboards.
            if event.keyCode() != 53 {
                return event_ptr.as_ptr();
            }

            let has_blocking_mods = event.modifierFlags().intersects(
                NSEventModifierFlags::Command
                    | NSEventModifierFlags::Control
                    | NSEventModifierFlags::Option,
            );
            if has_blocking_mods || !is_dismissable_surface_active() {
                return event_ptr.as_ptr();
            }

            let Some(mtm) = MainThreadMarker::new() else {
                return event_ptr.as_ptr();
            };
            let Some(event_window) = event.window(mtm) else {
                return event_ptr.as_ptr();
            };
            let Some(main_webview) = app_handle.get_webview_window("main") else {
                return event_ptr.as_ptr();
            };
            let Ok(main_ns_window) = main_webview.ns_window() else {
                return event_ptr.as_ptr();
            };

            let event_ns_window = Retained::as_ptr(&event_window).cast::<c_void>() as *mut c_void;
            let is_main_window = event_ns_window == main_ns_window;
            let is_fullscreen = event_window
                .styleMask()
                .contains(NSWindowStyleMask::FullScreen);

            if should_intercept_escape(
                53,
                has_blocking_mods,
                is_fullscreen,
                is_main_window,
                is_dismissable_surface_active(),
            ) {
                let _ = main_webview.eval(
                    r#"(() => {
  const target = document.activeElement instanceof HTMLElement ? document.activeElement : window;
  target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true }));
})();"#,
                );
                return std::ptr::null_mut();
            }

            event_ptr.as_ptr()
        });

        let monitor = unsafe {
            NSEvent::addLocalMonitorForEventsMatchingMask_handler(NSEventMask::KeyDown, &block)
        };
        *cell.borrow_mut() = monitor;
    });
}

#[cfg(not(target_os = "macos"))]
pub fn install_fullscreen_escape_monitor(_app_handle: tauri::AppHandle) {}
