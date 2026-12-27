pub mod db;
pub mod hindi_transliteration;
pub mod macos_escape;

#[derive(serde::Serialize, serde::Deserialize, Debug, Clone)]
pub struct FileItemNode {
    pub name: String,
    pub path: String,
    pub is_directory: bool,
    pub modified_at: u64,
    pub size_bytes: u64,
    pub title: Option<String>,
    pub tags: Option<Vec<String>>,
    pub iast: Option<String>,
    pub devanagari: Option<String>,
}

use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};

static KNOWN_WORKSPACES: LazyLock<Mutex<HashSet<PathBuf>>> =
    LazyLock::new(|| Mutex::new(HashSet::new()));

fn register_workspace_root(path: &Path) {
    if let Ok(mut set) = KNOWN_WORKSPACES.lock() {
        set.insert(path.to_path_buf());
    }
}

pub fn contains_sensitive_component(path: &Path) -> bool {
    for component in path.components() {
        let lower = component.as_os_str().to_string_lossy().to_lowercase();
        if matches!(
            lower.as_str(),
            ".ssh"
                | ".gnupg"
                | ".aws"
                | ".bashrc"
                | ".zshrc"
                | ".profile"
                | ".bash_profile"
                | ".zprofile"
                | ".netrc"
        ) {
            return true;
        }
    }
    false
}

fn is_system_or_user_root(path: &Path) -> bool {
    let norm = path.to_string_lossy().replace('\\', "/");
    let norm_lower = norm.trim_end_matches('/').to_lowercase();

    if norm_lower.is_empty() || norm_lower == "/" || (norm_lower.len() == 2 && norm_lower.ends_with(':')) {
        return true;
    }

    let top_system = [
        "/applications", "/system", "/library", "/volumes", "/private", "/usr", "/bin", "/etc", "/var", "/dev", "/proc", "/sys",
    ];
    if top_system.contains(&norm_lower.as_str()) {
        return true;
    }

    let parts: Vec<&str> = norm_lower.split('/').filter(|s| !s.is_empty()).collect();
    if parts.first() == Some(&"volumes") && parts.len() <= 2 {
        return true;
    }
    if (parts.first() == Some(&"users") || parts.first() == Some(&"home")) && parts.len() <= 2 {
        return true;
    }
    if (parts.first() == Some(&"users") || parts.first() == Some(&"home")) && parts.len() == 3 {
        let leaf = parts[2];
        if leaf == "desktop" || leaf == "schreibtisch" || leaf == "downloads" {
            return true;
        }
    }

    if contains_sensitive_component(path) {
        return true;
    }

    false
}

fn is_within_known_workspace(target: &Path) -> bool {
    let target_canon = target.canonicalize().unwrap_or_else(|_| target.to_path_buf());
    if is_system_or_user_root(&target_canon) {
        return false;
    }

    if let Ok(set) = KNOWN_WORKSPACES.lock() {
        if set.is_empty() {
            return true;
        }
        for root in set.iter() {
            let root_canon = root.canonicalize().unwrap_or_else(|_| root.clone());
            if target_canon.starts_with(&root_canon) {
                return true;
            }
        }
    }
    false
}

fn is_within_registered_workspace(target: &Path) -> bool {
    let target_canon = target.canonicalize().unwrap_or_else(|_| target.to_path_buf());
    if is_system_or_user_root(&target_canon) {
        return false;
    }

    if let Ok(set) = KNOWN_WORKSPACES.lock() {
        if set.is_empty() {
            return false;
        }
        for root in set.iter() {
            let root_canon = root.canonicalize().unwrap_or_else(|_| root.clone());
            if target_canon.starts_with(&root_canon) {
                return true;
            }
        }
    }
    false
}

pub fn is_save_authorized(in_registered_workspace: bool, in_fs_scope: bool) -> bool {
    in_registered_workspace || in_fs_scope
}

fn find_workspace_root(start_path: &str) -> PathBuf {
    let p = Path::new(start_path);
    if is_system_or_user_root(p) {
        return p.to_path_buf();
    }
    
    // First, check if start_path is under any already-registered workspace root
    if let Ok(set) = KNOWN_WORKSPACES.lock() {
        for root in set.iter() {
            if p.starts_with(root) {
                return root.clone();
            }
        }
    }

    // Next, check ancestors for .zentauri or .git
    let mut current = p.to_path_buf();
    loop {
        if is_system_or_user_root(&current) {
            break;
        }
        if current.join(".zentauri").exists() || current.join(".git").exists() {
            register_workspace_root(&current);
            return current;
        }
        if let Some(parent) = current.parent() {
            if parent == current {
                break;
            }
            current = parent.to_path_buf();
        } else {
            break;
        }
    }

    // Default to start_path and register it as workspace root
    register_workspace_root(p);
    p.to_path_buf()
}

#[tauri::command]
async fn read_workspace_tree(app: tauri::AppHandle, path: String, sort_mode: String) -> Result<Vec<FileItemNode>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = find_workspace_root(&path);
        if is_system_or_user_root(&root) {
            return Err("Cannot access or index system or volume root as a workspace".to_string());
        }
        let _ = app.fs_scope().allow_directory(&root, true);
        let root_str = root.to_string_lossy().to_string();
        let mut conn = db::init_db(&root_str).map_err(|e| e.to_string())?;
        
        // If root or database is empty, index workspace incrementally
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM files", [], |row| row.get(0))
            .unwrap_or(0);

        if count == 0 || root_str == path {
            db::index_workspace(&mut conn, &root_str).map_err(|e| e.to_string())?;
        } else {
            let _ = db::sync_directory(&mut conn, &path);
        }
        
        let mut nodes = db::read_workspace_tree_db(&conn, &path, &sort_mode).map_err(|e| e.to_string())?;

        // Fallback: If empty and querying a subfolder, index root and re-query
        if nodes.is_empty() && root_str != path {
            db::index_workspace(&mut conn, &root_str).map_err(|e| e.to_string())?;
            nodes = db::read_workspace_tree_db(&conn, &path, &sort_mode).map_err(|e| e.to_string())?;
        }
        
        Ok(nodes)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn search_workspace(path: String, query: String) -> Result<Vec<FileItemNode>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = find_workspace_root(&path);
        if is_system_or_user_root(&root) {
            return Err("Cannot access or search system or volume root as a workspace".to_string());
        }
        let conn = db::init_db(&root.to_string_lossy()).map_err(|e| e.to_string())?;
        db::search_files_db(&conn, &query, &path).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn get_knowledge_graph(path: String) -> Result<db::GraphData, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = find_workspace_root(&path);
        if is_system_or_user_root(&root) {
            return Err("Cannot access or index system or volume root as a workspace".to_string());
        }
        let root_str = root.to_string_lossy().to_string();
        let mut conn = db::init_db(&root_str).map_err(|e| e.to_string())?;
        db::index_workspace(&mut conn, &root_str).map_err(|e| e.to_string())?;
        db::get_graph_data_db(&conn).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn move_file_item(source_path: &str, target_dir_path: &str) -> Result<String, String> {
    use std::fs;
    use std::path::Path;

    let source = Path::new(source_path);
    if !source.exists() {
        return Err("Source file does not exist".to_string());
    }
    let target_dir = Path::new(target_dir_path);
    if !target_dir.is_dir() {
        return Err("Target directory does not exist".to_string());
    }
    if is_system_or_user_root(source) || is_system_or_user_root(target_dir) {
        return Err("Cannot move items in or out of system or volume root directories".to_string());
    }
    if !is_within_known_workspace(source) || !is_within_known_workspace(target_dir) {
        return Err("Cannot move items outside of the active workspace".to_string());
    }

    let file_name = source
        .file_name()
        .ok_or_else(|| "Invalid source path".to_string())?;

    let destination = target_dir.join(file_name);

    if source == destination {
        return Ok(destination.to_string_lossy().to_string());
    }

    if destination.exists() {
        return Err(format!(
            "A file or folder named '{}' already exists in the target destination",
            file_name.to_string_lossy()
        ));
    }

    if let Err(e) = fs::rename(&source, &destination) {
        // Cross-device fallback (EXDEV)
        if source.is_file() {
            fs::copy(&source, &destination)
                .map_err(|copy_err| format!("Failed to move file across devices: {}", copy_err))?;
            fs::remove_file(&source)
                .map_err(|rm_err| format!("File copied to destination, but failed to remove source file: {}", rm_err))?;
        } else {
            return Err(format!("Failed to move folder: {}", e));
        }
    }

    Ok(destination.to_string_lossy().to_string())
}

#[tauri::command]
fn duplicate_file_item(app: tauri::AppHandle, source_path: &str) -> Result<String, String> {
    let dest_str = duplicate_file_item_impl(source_path)?;
    let _ = app.fs_scope().allow_file(Path::new(&dest_str));
    Ok(dest_str)
}

pub fn duplicate_file_item_impl(source_path: &str) -> Result<String, String> {
    use std::fs;
    use std::path::Path;

    let source = Path::new(source_path);
    if !source.exists() || !source.is_file() {
        return Err("Source file does not exist".to_string());
    }
    if is_system_or_user_root(source) {
        return Err("Cannot duplicate system or root items".to_string());
    }
    let parent = source.parent().ok_or_else(|| "Invalid parent dir".to_string())?;
    if is_system_or_user_root(parent) {
        return Err("Cannot duplicate system or root items".to_string());
    }

    let stem = source.file_stem().unwrap_or_default().to_string_lossy();
    let ext = source.extension().map(|e| e.to_string_lossy().to_string()).unwrap_or_default();

    let mut counter = 1;
    let destination = loop {
        let suffix = if counter == 1 {
            "_copy".to_string()
        } else {
            format!("_copy_{}", counter)
        };
        let new_name = if ext.is_empty() {
            format!("{}{}", stem, suffix)
        } else {
            format!("{}{}.{}", stem, suffix, ext)
        };
        let dest = parent.join(new_name);
        if !dest.exists() {
            break dest;
        }
        counter += 1;
    };

    fs::copy(&source, &destination).map_err(|e| format!("Failed to copy file: {}", e))?;

    let dest_str = destination.to_string_lossy().to_string();
    let root = find_workspace_root(&dest_str);
    if !is_system_or_user_root(&root) {
        if let Ok(mut conn) = db::init_db(&root.to_string_lossy()) {
            let parent_str = parent.to_string_lossy().to_string();
            let _ = db::sync_directory(&mut conn, &parent_str);
        }
    }

    Ok(dest_str)
}

#[tauri::command]
fn delete_file_item(path: &str) -> Result<(), String> {
    use std::fs;
    use std::path::Path;

    let target = Path::new(path);
    if !target.exists() {
        return Ok(());
    }
    if is_system_or_user_root(target) {
        return Err("Cannot delete system or root directories".to_string());
    }
    if !is_within_known_workspace(target) {
        return Err("Cannot delete items outside of the active workspace".to_string());
    }

    let root = find_workspace_root(path);
    let root_str = root.to_string_lossy().to_string();

    // 1. Delete on filesystem
    if target.is_dir() {
        fs::remove_dir_all(target).map_err(|e| format!("Failed to delete directory: {}", e))?;
    } else {
        fs::remove_file(target).map_err(|e| format!("Failed to delete file: {}", e))?;
    }

    // 2. Clean up SQLite database (item itself + any descendants if it was a folder)
    if let Ok(mut conn) = db::init_db(&root_str) {
        if let Ok(tx) = conn.transaction() {
            let escaped_prefix = format!("{}/%", db::escape_like(path));
            let _ = tx.execute(
                "DELETE FROM files WHERE path = ?1 OR path LIKE ?2 ESCAPE '\\'",
                rusqlite::params![path, &escaped_prefix],
            );
            let _ = tx.execute(
                "DELETE FROM markdown_metadata WHERE file_path = ?1 OR file_path LIKE ?2 ESCAPE '\\'",
                rusqlite::params![path, &escaped_prefix],
            );
            let _ = tx.execute(
                "DELETE FROM markdown_links WHERE source_path = ?1 OR source_path LIKE ?2 ESCAPE '\\'",
                rusqlite::params![path, &escaped_prefix],
            );
            let _ = tx.commit();
        }
    }

    Ok(())
}

#[tauri::command]
fn reveal_in_explorer(path: &str) -> Result<(), String> {
    use std::process::Command;

    #[cfg(target_os = "macos")]
    {
        let path = path.to_string();
        std::thread::spawn(move || {
            let _ = Command::new("open").arg("-R").arg(&path).status();
        });
    }

    #[cfg(target_os = "windows")]
    {
        let arg = format!("/select,{}", path);
        std::thread::spawn(move || {
            let _ = Command::new("explorer").arg(&arg).status();
        });
    }

    #[cfg(target_os = "linux")]
    {
        let parent = std::path::Path::new(path).parent().unwrap_or(std::path::Path::new(path)).to_path_buf();
        std::thread::spawn(move || {
            let _ = Command::new("xdg-open").arg("--").arg(&parent).status();
        });
    }

    Ok(())
}

use std::sync::Arc;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};

struct RecentFilesState {
    menu: Mutex<Option<Submenu<tauri::Wry>>>,
    paths: Mutex<Vec<String>>,
}

impl Default for RecentFilesState {
    fn default() -> Self {
        Self {
            menu: Mutex::new(None),
            paths: Mutex::new(Vec::new()),
        }
    }
}

fn rebuild_recent_menu(app: &tauri::AppHandle, paths: &[String]) -> Result<(), String> {
    let state = app.state::<RecentFilesState>();
    {
        let mut stored = state.paths.lock().map_err(|e| e.to_string())?;
        *stored = paths.to_vec();
    }
    let menu_guard = state.menu.lock().map_err(|e| e.to_string())?;
    let Some(submenu) = menu_guard.as_ref() else {
        return Ok(());
    };

    if let Ok(existing) = submenu.items() {
        for item in existing {
            let _ = submenu.remove(&item);
        }
    }

    if paths.is_empty() {
        let empty_item = MenuItem::with_id(app, "recent_empty", "No Recent Files", false, None::<String>)
            .map_err(|e| e.to_string())?;
        submenu.append(&empty_item).map_err(|e| e.to_string())?;
    } else {
        for (idx, path) in paths.iter().take(10).enumerate() {
            let p = Path::new(path);
            let name = p.file_name().and_then(|n| n.to_str()).unwrap_or(path);
            let parent = p
                .parent()
                .and_then(|par| par.file_name())
                .and_then(|n| n.to_str());
            let label = match parent {
                Some(dir) if !dir.is_empty() => format!("{name} — {dir}"),
                _ => name.to_string(),
            };
            let item = MenuItem::with_id(
                app,
                format!("recent_file:{idx}"),
                label,
                true,
                None::<String>,
            )
            .map_err(|e| e.to_string())?;
            submenu.append(&item).map_err(|e| e.to_string())?;
        }
        let sep = PredefinedMenuItem::separator(app).map_err(|e| e.to_string())?;
        submenu.append(&sep).map_err(|e| e.to_string())?;
        let clear_item = MenuItem::with_id(app, "clear_recent_files", "Clear Recent", true, None::<String>)
            .map_err(|e| e.to_string())?;
        submenu.append(&clear_item).map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
fn update_recent_files(app: tauri::AppHandle, paths: Vec<String>) -> Result<(), String> {
    rebuild_recent_menu(&app, &paths)
}
use notify::{Config, Event, RecommendedWatcher, RecursiveMode, Watcher};
use tauri::tray::TrayIconBuilder;
use tauri::Emitter;
use tauri::Manager;
use tauri::State;
use tauri_plugin_fs::FsExt;

#[derive(Default)]
pub struct PendingOpenFiles(pub Arc<Mutex<(Vec<String>, bool)>>);

#[derive(Default)]
pub struct WorkspaceWatcher(pub Arc<Mutex<Option<RecommendedWatcher>>>);

#[tauri::command]
fn watch_workspaces(
    app: tauri::AppHandle,
    state: State<'_, WorkspaceWatcher>,
    paths: Vec<String>,
) -> Result<(), String> {
    let mut watcher_guard = state.0.lock().map_err(|e| e.to_string())?;

    // Drop previous watcher if any
    *watcher_guard = None;

    if paths.is_empty() {
        return Ok(());
    }

    let app_handle = app.clone();
    let mut watcher = RecommendedWatcher::new(
        move |res: Result<Event, notify::Error>| {
            if let Ok(event) = res {
                let filtered_paths: Vec<String> = event
                    .paths
                    .into_iter()
                    .filter_map(|p| {
                        let file_name = p.file_name().and_then(|n| n.to_str()).unwrap_or("");
                        let s = p.to_string_lossy().to_string();
                        let norm = s.replace('\\', "/");
                        if file_name.starts_with(".zentauri-tmp-")
                            || norm.contains("/.git/")
                            || norm.ends_with("/.git")
                            || norm.contains("/.DS_Store")
                            || norm.contains("/node_modules/")
                            || norm.contains("/.zentauri/")
                            || norm.contains("/target/")
                        {
                            None
                        } else {
                            Some(s)
                        }
                    })
                    .collect();

                if !filtered_paths.is_empty() {
                    let _ = app_handle.emit(
                        "workspace-fs-changed",
                        serde_json::json!({
                            "kind": format!("{:?}", event.kind),
                            "paths": filtered_paths
                        }),
                    );
                }
            }
        },
        Config::default(),
    )
    .map_err(|e| e.to_string())?;

    for p_str in paths {
        let path = std::path::Path::new(&p_str);
        if path.exists() && path.is_dir() {
            if !is_system_or_user_root(path) {
                register_workspace_root(path);
                let _ = app.fs_scope().allow_directory(path, true);
            }
            let _ = watcher.watch(path, RecursiveMode::Recursive);
        }
    }

    *watcher_guard = Some(watcher);
    Ok(())
}

#[tauri::command]
fn get_pending_open_files(state: State<'_, PendingOpenFiles>) -> Vec<String> {
    let mut guard = state.0.lock().unwrap();
    guard.1 = true;
    std::mem::take(&mut guard.0)
}

fn get_valid_cwd() -> Option<PathBuf> {
    let mut cwd = std::env::current_dir().ok()?;
    if cwd.file_name().map(|n| n == "src-tauri").unwrap_or(false) {
        if let Some(parent) = cwd.parent() {
            cwd = parent.to_path_buf();
        }
    }
    if is_system_or_user_root(&cwd) {
        return None;
    }
    Some(cwd)
}

#[tauri::command]
fn get_app_cwd(app: tauri::AppHandle) -> Option<String> {
    get_valid_cwd().map(|p| {
        register_workspace_root(&p);
        let _ = app.fs_scope().allow_directory(&p, true);
        p.to_string_lossy().to_string()
    })
}

#[tauri::command]
fn is_directory_path(path: &str) -> bool {
    std::path::Path::new(path).is_dir()
}

#[derive(serde::Serialize)]
pub struct CustomStylesheetResult {
    pub content: String,
    pub path: String,
}

#[tauri::command]
fn load_custom_stylesheet(app: tauri::AppHandle) -> Result<CustomStylesheetResult, String> {
    use std::fs;
    
    let app_config_dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    if !app_config_dir.exists() {
        fs::create_dir_all(&app_config_dir).map_err(|e| e.to_string())?;
    }
    
    let custom_css_path = app_config_dir.join("custom.css");
    
    if !custom_css_path.exists() {
        let template = "/* Zentauri Custom Stylesheet Template */\n/* Hier kannst du Fonts, Farben und Layout-Details anpassen. */\n\n/* Beispiel: Schriftart für den gesamten Editor ändern */\n/*\nbody, input, button, select, textarea {\n  font-family: 'Arial', sans-serif !important;\n}\n*/\n\n/* Beispiel: Eigene Syntax-Elemente wie die Grammar-Box umfärben */\n/*\n.vp-doc .custom-block.grammar-box,\n.grammar-box {\n  background-color: #f0f8ff !important; /* Hellblau */\n  border-left-color: #0369a1 !important; /* Dunkelblauer Rand */\n}\n*/\n\n/* Beispiel: Farben überschreiben */\n/*\n:root {\n  --app-bg: #fafafa !important;\n}\n*/\n";
        fs::write(&custom_css_path, template).map_err(|e| e.to_string())?;
    }
    
    let content = fs::read_to_string(&custom_css_path).map_err(|e| e.to_string())?;
    Ok(CustomStylesheetResult {
        content,
        path: custom_css_path.to_string_lossy().to_string(),
    })
}

pub fn is_protected_system_destination(path: &std::path::Path) -> bool {
    let raw_norm = path.to_string_lossy().replace('\\', "/");
    let stripped = raw_norm
        .strip_prefix("//?/UNC/")
        .or_else(|| raw_norm.strip_prefix("//?/"))
        .unwrap_or(&raw_norm);
    let norm_lower = stripped.trim_end_matches('/').to_lowercase();

    if norm_lower.is_empty() || norm_lower == "/" || (norm_lower.len() == 2 && norm_lower.ends_with(':')) {
        return true;
    }

    let parts: Vec<&str> = norm_lower.split('/').filter(|s| !s.is_empty()).collect();
    if parts.is_empty() {
        return true;
    }

    // Windows drive-letter system directories (C:\Windows, C:\Program Files, etc.)
    if parts[0].ends_with(':') {
        if parts.len() <= 1 {
            return true;
        }
        let second = parts[1];
        if second == "windows"
            || second == "program files"
            || second == "program files (x86)"
            || second == "programdata"
        {
            return true;
        }
        return false;
    }

    // Direct root file, e.g. /evil.pdf, or root directory (except standard /tmp directory)
    if parts.len() == 1 {
        if parts[0] == "tmp" && path.is_dir() {
            return false;
        }
        return true;
    }

    let first = parts[0];

    // Protected top-level system paths where users should not write files
    let system_roots = [
        "system", "bin", "sbin", "usr", "etc", "dev", "proc", "sys", "opt", "library", "applications",
    ];
    if system_roots.contains(&first) {
        return true;
    }

    // For /private: /private/etc and non-temp /private/var subdirs (like /private/var/root, log, db) are protected;
    // /private/tmp, /private/var/tmp, and /private/var/folders are temp areas.
    if first == "private" {
        if parts.len() >= 2 {
            let second = parts[1];
            if second == "tmp" {
                return false;
            }
            if second == "var" {
                if parts.len() >= 3 && (parts[2] == "folders" || parts[2] == "tmp") {
                    return false;
                }
                return true;
            }
            return true;
        } else {
            return true;
        }
    }

    // For /var: /var/folders and /var/tmp are temp areas; all other /var subdirs (like /var/root, /var/log, /var/db, /var/run) are protected
    if first == "var" {
        if parts.len() >= 2 {
            let second = parts[1];
            if second != "folders" && second != "tmp" {
                return true;
            }
        } else {
            return true;
        }
    }

    // User roots: cannot write directly to /Users or /home or /Users/username (without subfolder)
    if first == "users" || first == "home" {
        if parts.len() <= 2 {
            return true;
        }
    }

    // Volume roots: cannot write directly to /Volumes
    if first == "volumes" && parts.len() <= 1 {
        return true;
    }

    false
}

pub fn validate_export_destination(destination_path: &str) -> Result<std::path::PathBuf, String> {
    if destination_path.contains('\0') {
        return Err("Invalid destination path: contains null byte".to_string());
    }
    if !destination_path.to_lowercase().ends_with(".pdf") {
        return Err("Destination path must have a .pdf extension".to_string());
    }
    let dest_path = std::path::Path::new(destination_path);
    if is_protected_system_destination(dest_path) {
        return Err("Cannot write PDF to protected system or root directory".to_string());
    }

    // Guard against sensitive configuration directories
    if contains_sensitive_component(dest_path) {
        return Err("Access to sensitive directory or file denied".to_string());
    }

    if let Some(parent) = dest_path.parent() {
        if !parent.as_os_str().is_empty() {
            if !parent.exists() {
                return Err("Destination directory does not exist".to_string());
            }
            if let Ok(canon_parent) = parent.canonicalize() {
                if is_protected_system_destination(&canon_parent) {
                    return Err("Cannot write to protected system directory".to_string());
                }
            } else if is_protected_system_destination(parent) {
                return Err("Cannot write to protected system directory".to_string());
            }
        }
    }

    if dest_path.exists() {
        if let Ok(canon) = dest_path.canonicalize() {
            if is_protected_system_destination(&canon) {
                return Err("Cannot overwrite protected system path".to_string());
            }
        }
    }

    Ok(dest_path.to_path_buf())
}

pub fn validate_save_destination(destination_path: &str) -> Result<std::path::PathBuf, String> {
    if destination_path.trim().is_empty() {
        return Err("Invalid save destination: path is empty".to_string());
    }
    if destination_path.contains('\0') {
        return Err("Invalid save destination: contains null byte".to_string());
    }

    let dest_path = std::path::Path::new(destination_path);
    if !dest_path.is_absolute() {
        return Err("Invalid save destination: path must be absolute".to_string());
    }

    for component in dest_path.components() {
        if matches!(component, std::path::Component::ParentDir) {
            return Err("Invalid save destination: parent directory traversal ('..') is not allowed".to_string());
        }
    }

    if is_protected_system_destination(dest_path) {
        return Err("Cannot write file to protected system or root directory".to_string());
    }
    if contains_sensitive_component(dest_path) {
        return Err("Access to sensitive directory or file denied".to_string());
    }

    let file_name = dest_path
        .file_name()
        .ok_or_else(|| "Invalid save destination: missing file name".to_string())?;
    let file_name_str = file_name.to_string_lossy();
    if file_name_str == "." || file_name_str == ".." {
        return Err("Invalid save destination: invalid file name".to_string());
    }

    let parent = dest_path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .ok_or_else(|| "Invalid save destination: missing parent directory".to_string())?;
    if !parent.exists() || !parent.is_dir() {
        return Err("Destination directory does not exist".to_string());
    }

    let canon_parent = parent
        .canonicalize()
        .map_err(|e| format!("Failed to resolve destination directory: {}", e))?;
    if is_protected_system_destination(&canon_parent) {
        return Err("Cannot write file to protected system directory".to_string());
    }
    if contains_sensitive_component(&canon_parent) {
        return Err("Access to sensitive parent directory denied".to_string());
    }

    let resolved_target = canon_parent.join(file_name);
    if is_protected_system_destination(&resolved_target) {
        return Err("Cannot write file to protected system or root path".to_string());
    }
    if contains_sensitive_component(&resolved_target) {
        return Err("Access to sensitive directory or file denied".to_string());
    }

    if let Ok(meta) = std::fs::symlink_metadata(&resolved_target) {
        if meta.is_dir() {
            return Err("Cannot overwrite a directory".to_string());
        }
        if meta.file_type().is_symlink() {
            let real_target = resolved_target
                .canonicalize()
                .map_err(|e| format!("Failed to resolve target symlink: {}", e))?;
            if real_target.is_dir() {
                return Err("Cannot overwrite a directory".to_string());
            }
            if is_protected_system_destination(&real_target) {
                return Err("Cannot write through symlink to protected system path".to_string());
            }
            if contains_sensitive_component(&real_target) {
                return Err("Cannot write through symlink to sensitive directory or file".to_string());
            }
            if let Some(real_parent) = real_target.parent() {
                if is_protected_system_destination(real_parent) || contains_sensitive_component(real_parent) {
                    return Err("Cannot write through symlink to protected or sensitive directory".to_string());
                }
            }
            return Ok(real_target);
        }
    }

    Ok(resolved_target)
}

pub fn write_bytes_atomic(dest_path: &std::path::Path, bytes: &[u8]) -> Result<(), String> {
    use std::io::Write;

    let parent = dest_path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .ok_or_else(|| "Invalid destination parent directory".to_string())?;
    let existing_perms = std::fs::metadata(dest_path).ok().map(|m| m.permissions());

    let mut tmp = tempfile::Builder::new()
        .prefix(".zentauri-tmp-")
        .tempfile_in(parent)
        .map_err(|e| format!("Failed to create temporary file: {}", e))?;

    tmp.write_all(bytes)
        .map_err(|e| format!("Failed to write temporary file: {}", e))?;
    tmp.flush()
        .map_err(|e| format!("Failed to flush temporary file: {}", e))?;
    tmp.as_file()
        .sync_all()
        .map_err(|e| format!("Failed to sync temporary file: {}", e))?;

    if let Some(perms) = existing_perms {
        let _ = tmp.as_file().set_permissions(perms);
    } else {
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = tmp
                .as_file()
                .set_permissions(std::fs::Permissions::from_mode(0o644));
        }
    }

    tmp.persist(dest_path)
        .map_err(|e| format!("Failed to atomically replace target file: {}", e.error))?;

    Ok(())
}

pub fn save_file_atomic_impl(path: &str, content: &str) -> Result<(), String> {
    let resolved = validate_save_destination(path)?;
    write_bytes_atomic(&resolved, content.as_bytes())
}

#[tauri::command]
async fn save_file_atomic(app: tauri::AppHandle, path: String, content: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let resolved = validate_save_destination(&path)?;
        let raw_path = Path::new(&path);
        let is_symlink = std::fs::symlink_metadata(raw_path)
            .map(|m| m.file_type().is_symlink())
            .unwrap_or(false);

        let in_workspace = is_within_registered_workspace(&resolved);
        let scope = app.fs_scope();
        let in_scope = if is_symlink {
            scope.is_allowed(&resolved)
        } else {
            scope.is_allowed(&resolved) || scope.is_allowed(raw_path)
        };

        if !is_save_authorized(in_workspace, in_scope) {
            return Err("Save destination is outside authorized workspaces and file scope".to_string());
        }

        write_bytes_atomic(&resolved, content.as_bytes())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn export_pdf(typst_markup: String, destination_path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        use typst_as_lib::TypstEngine;

        let dest_path = validate_export_destination(&destination_path)?;

        // Build the engine with system and embedded fonts and the provided markup
        let engine = TypstEngine::builder()
            .search_fonts_with(typst_as_lib::typst_kit_options::TypstKitFontOptions::default())
            .main_file(typst_markup)
            .build();

        // Compile it
        let doc = engine
            .compile()
            .output
            .map_err(|e| format!("Typst compilation failed: {:?}", e))?;

        let options = typst_pdf::PdfOptions::default();
        let pdf = typst_pdf::pdf(&doc, &options)
            .map_err(|e| format!("PDF generation failed: {:?}", e))?;

        write_bytes_atomic(&dest_path, &pdf).map_err(|e| format!("Failed to write PDF: {}", e))?;

        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(serde::Serialize, serde::Deserialize, Debug, Clone)]
pub struct PdfDocInfo {
    pub page_count: usize,
    pub file_name: String,
    pub file_size: u64,
}

pub async fn get_pdf_info_impl(path: String) -> Result<PdfDocInfo, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let p = std::path::Path::new(&path);
        if !p.exists() || !p.is_file() {
            return Err("File does not exist or is not a regular file".to_string());
        }
        let metadata = std::fs::metadata(p).map_err(|e| format!("Cannot read file metadata: {}", e))?;
        let data = std::fs::read(p).map_err(|e| format!("Failed to read PDF file: {}", e))?;
        let pdf = hayro_syntax::Pdf::new(data).map_err(|e| format!("Failed to parse PDF: {:?}", e))?;
        let page_count = pdf.pages().len();
        let file_name = p
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| "document.pdf".to_string());

        Ok(PdfDocInfo {
            page_count,
            file_name,
            file_size: metadata.len(),
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn get_pdf_info(path: String) -> Result<PdfDocInfo, String> {
    get_pdf_info_impl(path).await
}

pub fn scope_svg_ids(svg: &str, path: &str, page_index: usize) -> String {
    use std::hash::{Hash, Hasher};
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    path.hash(&mut hasher);
    let doc_hash = format!("{:06x}", hasher.finish() & 0xFFFFFF);
    let prefix = format!("p{}_{}_", page_index, doc_hash);

    let mut res = svg.replace("id=\"", &format!("id=\"{}", prefix));
    // Replacing href="# handles both href="#" and xlink:href="#" without double-prefixing
    res = res.replace("href=\"#", &format!("href=\"#{}", prefix));
    res = res.replace("url(#", &format!("url(#{}", prefix));
    res = res.replace("url('#", &format!("url('#{}", prefix));
    res = res.replace("url(\"#", &format!("url(\"#{}", prefix));
    res
}

pub async fn render_pdf_page_svg_impl(path: String, page_index: usize) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let p = std::path::Path::new(&path);
        if !p.exists() || !p.is_file() {
            return Err("File does not exist".to_string());
        }
        let data = std::fs::read(p).map_err(|e| format!("Failed to read PDF file: {}", e))?;
        let pdf = hayro_syntax::Pdf::new(data).map_err(|e| format!("Failed to parse PDF: {:?}", e))?;
        let pages = pdf.pages();
        let page = pages.get(page_index).ok_or_else(|| {
            format!(
                "Page {} not found (total pages: {})",
                page_index + 1,
                pages.len()
            )
        })?;

        let cache = hayro_svg::RenderCache::new();
        let interpreter_settings = hayro_interpret::InterpreterSettings::default();
        let settings = hayro_svg::SvgRenderSettings::default();
        let raw_svg = hayro_svg::convert(&page, &cache, &interpreter_settings, &settings);
        let scoped_svg = scope_svg_ids(&raw_svg, &path, page_index);
        Ok(scoped_svg)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn render_pdf_page_svg(path: String, page_index: usize) -> Result<String, String> {
    render_pdf_page_svg_impl(path, page_index).await
}

fn resolve_file_arg(arg: &str, cwd: Option<&std::path::Path>) -> Option<std::path::PathBuf> {
    if arg.starts_with('-')
        || arg.starts_with("http://")
        || arg.starts_with("https://")
        || arg.starts_with("tauri://")
    {
        return None;
    }

    let path = std::path::Path::new(arg);
    let abs_path = if path.is_absolute() {
        path.to_path_buf()
    } else if let Some(base) = cwd {
        base.join(path)
    } else if let Ok(current) = std::env::current_dir() {
        current.join(path)
    } else {
        path.to_path_buf()
    };

    Some(abs_path)
}

use vidyut_lipi::{Lipika, Scheme};

pub fn contains_devanagari_chars(text: &str) -> bool {
    text.chars().any(|c| ('\u{0900}'..='\u{097F}').contains(&c))
}

fn map_scheme_name(name: &str) -> Option<Scheme> {
    match name.to_lowercase().as_str() {
        "iast" => Some(Scheme::Iast),
        "devanagari" | "deva" => Some(Scheme::Devanagari),
        "hk" | "harvardkyoto" | "harvard-kyoto" => Some(Scheme::HarvardKyoto),
        _ => None,
    }
}

pub fn transliterate_sanskrit_impl(text: &str, from_name: &str, to_name: &str) -> String {
    let from = match map_scheme_name(from_name) {
        Some(s) => s,
        None => return text.to_string(),
    };
    let to = match map_scheme_name(to_name) {
        Some(s) => s,
        None => return text.to_string(),
    };

    if from == to || text.is_empty() {
        return text.to_string();
    }

    let normalized = if from == Scheme::Iast {
        text.to_lowercase().replace('ṁ', "ṃ")
    } else {
        text.to_string()
    };

    let mut lipika = Lipika::new();
    if !normalized.contains(":sig[") && !normalized.contains(":mark[") {
        return lipika.transliterate(&normalized, from, to);
    }

    let Ok(re) = regex::Regex::new(r"(:sig\[[\s\S]*?\]|:mark\[[\s\S]*?\])") else {
        return lipika.transliterate(&normalized, from, to);
    };

    let mut result = String::with_capacity(normalized.len());
    let mut last_end = 0;

    for mat in re.find_iter(&normalized) {
        if mat.start() > last_end {
            let chunk = &normalized[last_end..mat.start()];
            result.push_str(&lipika.transliterate(chunk, from, to));
        }
        let matched = mat.as_str();
        if let Some(inner) = matched.strip_prefix(":sig[").and_then(|s| s.strip_suffix(']')) {
            result.push_str(":sig[");
            result.push_str(&lipika.transliterate(inner, from, to));
            result.push(']');
        } else if let Some(inner) = matched.strip_prefix(":mark[").and_then(|s| s.strip_suffix(']')) {
            result.push_str(":mark[");
            result.push_str(&lipika.transliterate(inner, from, to));
            result.push(']');
        } else {
            result.push_str(matched);
        }
        last_end = mat.end();
    }

    if last_end < normalized.len() {
        let chunk = &normalized[last_end..];
        result.push_str(&lipika.transliterate(chunk, from, to));
    }

    result
}

pub fn transliterate_with_lang_impl(
    text: &str,
    from_name: &str,
    to_name: &str,
    language: Option<&str>,
) -> String {
    let is_hindi = language
        .map(|l| {
            let norm = l.trim().to_ascii_lowercase();
            norm == "hi" || norm == "hindi"
        })
        .unwrap_or(false);

    if is_hindi && !text.is_empty() {
        let from_norm = from_name.trim().to_ascii_lowercase();
        let to_norm = to_name.trim().to_ascii_lowercase();
        let from_deva = from_norm == "devanagari" || from_norm == "deva";
        let to_deva = to_norm == "devanagari" || to_norm == "deva";

        if from_deva && to_norm == "iast" {
            return hindi_transliteration::devanagari_to_hindi_iast(text);
        }
        if from_norm == "iast" && to_deva {
            return hindi_transliteration::hindi_iast_to_devanagari(text);
        }
    }

    transliterate_sanskrit_impl(text, from_name, to_name)
}

pub fn toggle_transliteration_impl(text: &str, scheme: &str) -> String {
    toggle_transliteration_with_lang_impl(text, scheme, None)
}

pub fn toggle_transliteration_with_lang_impl(
    text: &str,
    scheme: &str,
    language: Option<&str>,
) -> String {
    let target = if scheme.eq_ignore_ascii_case("hk") {
        "hk"
    } else {
        "iast"
    };

    if contains_devanagari_chars(text) {
        transliterate_with_lang_impl(text, "devanagari", target, language)
    } else {
        transliterate_with_lang_impl(text, target, "devanagari", language)
    }
}

#[tauri::command]
fn transliterate_sanskrit(
    text: String,
    from: String,
    to: String,
    language: Option<String>,
) -> String {
    transliterate_with_lang_impl(&text, &from, &to, language.as_deref())
}

#[tauri::command]
fn toggle_transliteration_scheme(
    text: String,
    scheme: String,
    language: Option<String>,
) -> String {
    toggle_transliteration_with_lang_impl(&text, &scheme, language.as_deref())
}

#[tauri::command]
async fn ingest_document(path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        ingest_document_impl(&path)
    })
    .await
    .map_err(|e| format!("Join error during document ingest: {e}"))?
}

pub fn ingest_document_impl(path: &str) -> Result<String, String> {
    use docling::{DocumentConverter, SourceDocument};
    use unicode_normalization::UnicodeNormalization;

    let path_obj = std::path::Path::new(path);
    if !path_obj.exists() {
        return Err(format!("Source document does not exist: {path}"));
    }

    let source = SourceDocument::from_file(path_obj)
        .map_err(|e| format!("Failed to read source document '{path}': {e}"))?;
    let converter = DocumentConverter::new();
    let result = converter
        .convert(source)
        .map_err(|e| format!("Docling conversion failed for '{path}': {e}"))?;

    let raw_md = result.document.export_to_markdown();

    // Normalize Unicode to NFC (vital for Sanskrit IAST diacritics and Devanāgarī ligatures)
    let nfc_md: String = raw_md.nfc().collect();

    // Sanitize invisible Word/office artifacts (soft hyphens, zero-width spaces, BOM)
    let sanitized = nfc_md
        .replace('\u{00ad}', "") // Soft hyphen
        .replace('\u{200b}', "") // Zero-width space
        .replace('\u{feff}', ""); // BOM

    Ok(sanitized)
}

static IS_QUITTING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

fn window_state_flags() -> tauri_plugin_window_state::StateFlags {
    tauri_plugin_window_state::StateFlags::all()
        & !tauri_plugin_window_state::StateFlags::VISIBLE
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    use tauri_plugin_window_state::AppHandleExt;
    IS_QUITTING.store(true, std::sync::atomic::Ordering::SeqCst);
    let _ = app.save_window_state(window_state_flags());
    app.exit(0);
}

fn trigger_graceful_quit(app_handle: &tauri::AppHandle) {
    use tauri_plugin_window_state::AppHandleExt;
    IS_QUITTING.store(true, std::sync::atomic::Ordering::SeqCst);
    let _ = app_handle.save_window_state(window_state_flags());
    let handle = app_handle.clone();
    if let Some(window) = app_handle.get_webview_window("main") {
        let _ = window.emit("request-app-quit", ());
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(600));
            handle.exit(0);
        });
    } else {
        handle.exit(0);
    }
}

#[tauri::command]
fn set_macos_escape_intercept(active: bool) {
    macos_escape::set_dismissable_surface_active(active);
}

pub fn prevent_default_flags(is_debug: bool) -> tauri_plugin_prevent_default::Flags {
    use tauri_plugin_prevent_default::Flags;

    let mut flags = Flags::CARET_BROWSING | Flags::DOWNLOADS | Flags::SOURCE;
    if !is_debug {
        flags |= Flags::RELOAD | Flags::DEV_TOOLS;
    }
    flags
}

fn build_prevent_default_plugin() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    use tauri_plugin_prevent_default::KeyboardShortcut;

    let mut builder = tauri_plugin_prevent_default::Builder::new()
        .with_flags(prevent_default_flags(cfg!(debug_assertions)))
        .shortcut(KeyboardShortcut::new("F3"));

    if !cfg!(debug_assertions) {
        builder = builder
            .shortcut(KeyboardShortcut::with_meta("r"))
            .shortcut(KeyboardShortcut::with_shift_meta("r"))
            .shortcut(KeyboardShortcut::new("F12"))
            .shortcut(
                KeyboardShortcut::builder("i")
                    .meta_key()
                    .alt_key()
                    .build(),
            );
    }

    builder.build()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(PendingOpenFiles::default())
        .manage(WorkspaceWatcher::default())
        .manage(RecentFilesState::default())
        .plugin(build_prevent_default_plugin())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_persisted_scope::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(window_state_flags())
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            let cwd_path = std::path::Path::new(&cwd);
            let mut batch_paths = Vec::new();
            for arg in argv.iter().skip(1) {
                if let Some(abs_path) = resolve_file_arg(arg, Some(cwd_path)) {
                    let path_str = abs_path.to_string_lossy().to_string();
                    let _ = app.fs_scope().allow_file(&abs_path);
                    batch_paths.push(path_str);
                }
            }
            if !batch_paths.is_empty() {
                let is_ready = app
                    .try_state::<PendingOpenFiles>()
                    .map(|state| {
                        let mut guard = state.0.lock().unwrap();
                        if !guard.1 {
                            guard.0.extend(batch_paths.iter().cloned());
                        }
                        guard.1
                    })
                    .unwrap_or(true);
                if is_ready {
                    let _ = app.emit("open-files-batch", &batch_paths);
                }
            }
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![
            read_workspace_tree,
            move_file_item,
            duplicate_file_item,
            delete_file_item,
            reveal_in_explorer,
            get_pending_open_files,
            load_custom_stylesheet,
            export_pdf,
            search_workspace,
            get_knowledge_graph,
            get_app_cwd,
            is_directory_path,
            watch_workspaces,
            get_pdf_info,
            render_pdf_page_svg,
            exit_app,
            transliterate_sanskrit,
            toggle_transliteration_scheme,
            ingest_document,
            update_recent_files,
            save_file_atomic,
            set_macos_escape_intercept
        ])
        .setup(|app| {
            macos_escape::install_fullscreen_escape_monitor(app.handle().clone());
            // Process initial CLI args on launch
            let pending_state = app.state::<PendingOpenFiles>();
            if let Ok(cwd) = std::env::current_dir() {
                for arg in std::env::args().skip(1) {
                    if let Some(abs_path) = resolve_file_arg(&arg, Some(&cwd)) {
                        let path_str = abs_path.to_string_lossy().to_string();
                        let _ = app.fs_scope().allow_file(&abs_path);
                        pending_state.0.lock().unwrap().0.push(path_str);
                    }
                }
            }

            // -- Build File Menu --
            let recent_menu = Submenu::with_id_and_items(
                app,
                "open_recent",
                "Open Recent",
                true,
                &[&MenuItem::with_id(app, "recent_empty", "No Recent Files", false, None::<String>)?],
            )?;
            if let Ok(mut guard) = app.state::<RecentFilesState>().menu.lock() {
                *guard = Some(recent_menu.clone());
            }

            let file_menu = Submenu::with_items(
                app,
                "File",
                true,
                &[
                    &MenuItem::with_id(app, "new_file", "New File", true, Some("CmdOrCtrl+N"))?,
                    &MenuItem::with_id(app, "new_folder", "New Folder", true, Some("CmdOrCtrl+Shift+N"))?,
                    &PredefinedMenuItem::separator(app)?,
                    &MenuItem::with_id(app, "open_file", "Open File...", true, Some("CmdOrCtrl+O"))?,
                    &recent_menu,
                    &MenuItem::with_id(app, "open_folder", "Open Folder...", true, Some("CmdOrCtrl+Shift+O"))?,
                    &MenuItem::with_id(app, "close_folder", "Close Folder", true, Some("CmdOrCtrl+Shift+W"))?,
                    &PredefinedMenuItem::separator(app)?,
                    &MenuItem::with_id(app, "save", "Save", true, Some("CmdOrCtrl+S"))?,
                    &MenuItem::with_id(app, "save_as", "Save As...", true, Some("CmdOrCtrl+Shift+S"))?,
                    &MenuItem::with_id(app, "duplicate_file", "Duplicate File", true, Some("CmdOrCtrl+Shift+D"))?,
                    &PredefinedMenuItem::separator(app)?,
                    &MenuItem::with_id(app, "export_pdf", "Export PDF via Typst...", true, Some("CmdOrCtrl+P"))?,
                    &MenuItem::with_id(app, "export_html", "Export Standalone HTML...", true, Some("CmdOrCtrl+Shift+H"))?,
                    &MenuItem::with_id(app, "export_again", "Export Again", true, Some("CmdOrCtrl+Alt+E"))?,
                    &MenuItem::with_id(app, "copy_html", "Copy HTML to Clipboard", true, None::<String>)?,
                    &PredefinedMenuItem::separator(app)?,
                    #[cfg(not(target_os = "macos"))]
                    &MenuItem::with_id(app, "open_settings", "Settings...", true, Some("CmdOrCtrl+,"))?,
                    #[cfg(not(target_os = "macos"))]
                    &PredefinedMenuItem::separator(app)?,
                    #[cfg(not(target_os = "macos"))]
                    &MenuItem::with_id(app, "quit_app", "Quit", true, Some("CmdOrCtrl+Q"))?,
                    #[cfg(target_os = "macos")]
                    &PredefinedMenuItem::close_window(app, Some("Close Window"))?,
                ],
            )?;

            // -- Build Edit Menu --
            let edit_menu = Submenu::with_items(
                app,
                "Edit",
                true,
                &[
                    &PredefinedMenuItem::undo(app, None)?,
                    &PredefinedMenuItem::redo(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::cut(app, None)?,
                    &PredefinedMenuItem::copy(app, None)?,
                    &PredefinedMenuItem::paste(app, None)?,
                    &PredefinedMenuItem::select_all(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &MenuItem::with_id(app, "transliterate_devanagari", "Transliterate IAST ⇄ Devanāgarī", true, Some("CmdOrCtrl+Alt+D"))?,
                    &MenuItem::with_id(app, "transliterate_hk", "Transliterate Harvard-Kyoto ⇄ Devanāgarī", true, Some("CmdOrCtrl+Alt+H"))?,
                    &MenuItem::with_id(app, "wrap_script_chevrons", "Wrap in Script Chevrons (《...》)", true, Some("CmdOrCtrl+Alt+S"))?,
                    &MenuItem::with_id(app, "auto_repair", "Auto-Repair Typography & Dandas", true, None::<String>)?,
                ],
            )?;

            // -- Build View Menu --
            let view_menu = Submenu::with_items(
                app,
                "View",
                true,
                &[
                    &MenuItem::with_id(app, "mode_markdown", "Mode 1: Markdown Authoring", true, Some("CmdOrCtrl+1"))?,
                    &MenuItem::with_id(app, "mode_synoptic", "Mode 2: Synoptic Edition & Master-JSON", true, Some("CmdOrCtrl+2"))?,
                    &MenuItem::with_id(app, "mode_pdf_qa", "Mode 3: Dual PDF QA & Proofing", true, Some("CmdOrCtrl+3"))?,
                    &PredefinedMenuItem::separator(app)?,
                    &MenuItem::with_id(app, "view_source", "Source Only", true, None::<String>)?,
                    &MenuItem::with_id(app, "view_split", "Editor + Live Preview", true, None::<String>)?,
                    &PredefinedMenuItem::separator(app)?,
                    &MenuItem::with_id(app, "toggle_sync_scroll", "Toggle Scroll Synchronization", true, None::<String>)?,
                    &PredefinedMenuItem::separator(app)?,
                    &MenuItem::with_id(app, "toggle_theme", "Toggle Dark/Light Mode", true, Some("CmdOrCtrl+Shift+T"))?,
                    &MenuItem::with_id(app, "toggle_vim", "Toggle Vim Mode", true, None::<String>)?,
                    &PredefinedMenuItem::separator(app)?,
                    &MenuItem::with_id(app, "toggle_explorer", "Toggle File Explorer", true, Some("CmdOrCtrl+Shift+E"))?,
                    &MenuItem::with_id(app, "toggle_search", "Toggle Search", true, Some("CmdOrCtrl+Shift+F"))?,
                    &MenuItem::with_id(app, "toggle_cheatsheet", "Toggle Markdown Cheatsheet", true, None::<String>)?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::fullscreen(app, None)?,
                ],
            )?;

            // -- Build Window Menu --
            let always_on_top_item = CheckMenuItem::with_id(
                app,
                "always_on_top",
                "Always on Top",
                true,
                false,
                None::<String>,
            )?;
            let window_menu = Submenu::with_items(
                app,
                "Window",
                true,
                &[
                    &PredefinedMenuItem::minimize(app, None)?,
                    &PredefinedMenuItem::maximize(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &always_on_top_item,
                ],
            )?;

            // -- Combine into App Menu --
            let mut menu_items: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> = vec![];

            #[cfg(target_os = "macos")]
            let about_metadata = tauri::menu::AboutMetadata {
                name: Some("ZenTauri".to_string()),
                version: Some(app.package_info().version.to_string()),
                short_version: Some(format!("Build {}", env!("ZENTAURI_BUILD_COUNT"))),
                ..Default::default()
            };

            #[cfg(target_os = "macos")]
            let app_menu = Submenu::with_items(app, "Zentauri", true, &[
                &PredefinedMenuItem::about(app, None, Some(about_metadata))?,
                &PredefinedMenuItem::separator(app)?,
                &MenuItem::with_id(app, "open_settings", "Settings...", true, Some("CmdOrCtrl+,"))?,
                &MenuItem::with_id(app, "check_updates", "Check for Updates...", true, None::<String>)?,
                &PredefinedMenuItem::separator(app)?,
                &PredefinedMenuItem::services(app, None)?,
                &PredefinedMenuItem::separator(app)?,
                &PredefinedMenuItem::hide(app, None)?,
                &PredefinedMenuItem::hide_others(app, None)?,
                &PredefinedMenuItem::show_all(app, None)?,
                &PredefinedMenuItem::separator(app)?,
                &MenuItem::with_id(app, "quit_app", "Quit Zentauri", true, Some("CmdOrCtrl+Q"))?,
            ])?;

            #[cfg(target_os = "macos")]
            menu_items.push(&app_menu);

            menu_items.push(&file_menu);
            menu_items.push(&edit_menu);
            menu_items.push(&view_menu);
            menu_items.push(&window_menu);

            let menu = Menu::with_items(app, &menu_items)?;
            app.set_menu(menu)?;

            // -- Handle Menu Events --
            app.on_menu_event(move |app_handle, event| {
                let id = event.id().0.as_str();
                match id {
                    "new_file"
                    | "new_folder"
                    | "open_file"
                    | "open_folder"
                    | "close_folder"
                    | "save"
                    | "save_as"
                    | "duplicate_file"
                    | "print"
                    | "export_pdf"
                    | "export_html"
                    | "export_again"
                    | "copy_html"
                    | "transliterate_devanagari"
                    | "transliterate_hk"
                    | "wrap_script_chevrons"
                    | "auto_repair"
                    | "mode_markdown"
                    | "mode_synoptic"
                    | "mode_pdf_qa"
                    | "view_source"
                    | "view_split"
                    | "view_qa"
                    | "view_pdf_qa"
                    | "toggle_sync_scroll"
                    | "swap_documents"
                    | "toggle_theme"
                    | "toggle_vim"
                    | "toggle_explorer"
                    | "toggle_search"
                    | "toggle_cheatsheet"
                    | "open_settings"
                    | "check_updates" => {
                        let _ = app_handle.emit("menu-event", id);
                    }
                    "quit_app" => {
                        trigger_graceful_quit(app_handle);
                    }
                    "always_on_top" => {
                        let checked = always_on_top_item.is_checked().unwrap_or(false);
                        if let Some(window) = app_handle.get_webview_window("main") {
                            let _ = window.set_always_on_top(checked);
                        }
                    }
                    "clear_recent_files" => {
                        let _ = rebuild_recent_menu(app_handle, &[]);
                        let _ = app_handle.emit("menu-event", "clear_recent_files");
                    }
                    other => {
                        if let Some(idx_str) = other.strip_prefix("recent_file:") {
                            if let Ok(idx) = idx_str.parse::<usize>() {
                                let target_path = app_handle
                                    .try_state::<RecentFilesState>()
                                    .and_then(|st| {
                                        st.paths.lock().ok().and_then(|p| p.get(idx).cloned())
                                    });
                                if let Some(path) = target_path {
                                    let p = Path::new(&path);
                                    if p.is_file() {
                                        let _ = app_handle.fs_scope().allow_file(p);
                                        let _ = app_handle.emit("open-files-batch", vec![path]);
                                        if let Some(window) = app_handle.get_webview_window("main") {
                                            let _ = window.show();
                                            let _ = window.unminimize();
                                            let _ = window.set_focus();
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            });

            // -- Build Tray Menu --
            let tray_menu = Menu::with_items(app, &[
                &MenuItem::with_id(app, "show", "Show Zentauri", true, None::<String>)?,
                &MenuItem::with_id(app, "hide", "Hide Window", true, None::<String>)?,
                &PredefinedMenuItem::separator(app)?,
                &MenuItem::with_id(app, "quit_tray", "Quit", true, None::<String>)?,
            ])?;

            // -- Create Tray Icon --
            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&tray_menu)
                .show_menu_on_left_click(true)
                .on_menu_event(|app_handle, event| {
                    let id = event.id().0.as_str();
                    match id {
                        "show" => {
                            if let Some(window) = app_handle.get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                        "hide" => {
                            if let Some(window) = app_handle.get_webview_window("main") {
                                let _ = window.hide();
                            }
                        }
                        "quit_tray" => {
                            trigger_graceful_quit(app_handle);
                        }
                        _ => {}
                    }
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                for path in paths {
                    if contains_sensitive_component(path) || is_protected_system_destination(path) {
                        continue;
                    }
                    if path.is_dir() && !is_system_or_user_root(path) {
                        register_workspace_root(path);
                        let _ = window.app_handle().fs_scope().allow_directory(path, true);
                    } else if path.is_file() {
                        let _ = window.app_handle().fs_scope().allow_file(path);
                    }
                }
            }

            #[cfg(target_os = "macos")]
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if !IS_QUITTING.load(std::sync::atomic::Ordering::SeqCst) {
                    use tauri_plugin_window_state::AppHandleExt;
                    let _ = window.app_handle().save_window_state(window_state_flags());
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|_app_handle, event| match event {
        tauri::RunEvent::ExitRequested { .. } => {
            IS_QUITTING.store(true, std::sync::atomic::Ordering::SeqCst);
        }
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Opened { urls } => {
            let mut batch_paths = Vec::new();
            for url in urls {
                if let Ok(path) = url.to_file_path() {
                    let path_str = path.to_string_lossy().to_string();
                    let _ = _app_handle.fs_scope().allow_file(&path);
                    batch_paths.push(path_str);
                }
            }
            if !batch_paths.is_empty() {
                let is_ready = _app_handle
                    .try_state::<PendingOpenFiles>()
                    .map(|state| {
                        let mut guard = state.0.lock().unwrap();
                        if !guard.1 {
                            guard.0.extend(batch_paths.iter().cloned());
                        }
                        guard.1
                    })
                    .unwrap_or(true);
                if is_ready {
                    let _ = _app_handle.emit("open-files-batch", &batch_paths);
                }
            }
            if let Some(window) = _app_handle.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Reopen { .. } => {
            if let Some(window) = _app_handle.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }
        _ => {}
    });
}
