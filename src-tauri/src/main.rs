#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod updates;
mod groq;

use chrono::{DateTime, NaiveDate};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::{collections::{BTreeMap, HashSet}, fs, io::Write, path::Path};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_notification::NotificationExt;
use url::Url;

#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Workspace {
    tasks: Vec<Task>,
    projects: Vec<Project>,
    blocks: Vec<Block>,
    habits: Vec<Habit>,
    #[serde(default)]
    focus_timer: Option<FocusTimer>,
    #[serde(default)]
    focus_sessions: Vec<FocusSession>,
    #[serde(default)]
    reflections: BTreeMap<String, String>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Task {
    id: String,
    title: String,
    notes: String,
    project_id: Option<String>,
    tags: Vec<String>,
    priority: Priority,
    due: String,
    planned: String,
    completed_at: Option<String>,
    archived: bool,
    checklist: Vec<Check>,
    resources: Vec<Resource>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    repeat: Option<RepeatRule>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    previous_occurrence_id: Option<String>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
enum RepeatRule {
    Daily,
    Weekdays,
    Weekly,
    #[serde(rename = "after-3-days")]
    AfterThreeDays,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Priority { None, Low, Medium, High }

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Project { id: String, name: String }
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Block {
    id: String,
    task_id: Option<String>,
    title: String,
    start: String,
    end: String,
    zone: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    reminder_minutes: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    source_key: Option<String>,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Habit {
    id: String,
    name: String,
    days: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    target: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    unit: Option<String>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    amounts: BTreeMap<String, f64>,
}
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct FocusTimer {
    task_id: String,
    title: String,
    day: String,
    elapsed_seconds: u32,
    running_since: Option<i64>,
}
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct FocusSession {
    id: String,
    task_id: String,
    title: String,
    day: String,
    seconds: u32,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Check { id: String, title: String, done: bool }
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Resource {
    id: String,
    url: String,
    notes: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    watched: Option<bool>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    timestamps: Vec<VideoBookmark>,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct VideoBookmark { id: String, seconds: u32, label: String }
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Backup { format: String, version: u32, workspace: Workspace }

const MAX_WORKSPACE: usize = 32 * 1024 * 1024;
const MAX_FOCUS_SECONDS: u32 = 86_400;
const MAX_HABIT_AMOUNT: f64 = 1_000_000.0;

fn message(error: impl std::fmt::Display) -> String { error.to_string() }

fn proper_date(value: &str) -> bool {
    value.len() == 10 && NaiveDate::parse_from_str(value, "%Y-%m-%d").is_ok()
}

fn youtube_url(value: &str) -> bool {
    let Ok(url) = Url::parse(value) else { return false; };
    if url.scheme() != "https" || url.host_str() != Some("www.youtube.com")
        || !url.username().is_empty() || url.password().is_some() || url.port().is_some()
        || url.fragment().is_some() {
        return false;
    }
    let pairs: Vec<_> = url.query_pairs().collect();
    let [(key, id)] = pairs.as_slice() else { return false; };
    let valid_id = id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-');
    valid_id && match (url.path(), key.as_ref()) {
        ("/watch", "v") => id.len() == 11,
        ("/playlist", "list") => (2..=128).contains(&id.len()),
        _ => false,
    }
}

fn unique_ids<'a>(items: impl Iterator<Item = &'a str>) -> Result<HashSet<&'a str>, String> {
    let mut ids = HashSet::new();
    for id in items {
        if id.trim().is_empty() || id.len() > 128 || !ids.insert(id) {
            return Err("Workspace contains an invalid or duplicate identifier.".into());
        }
    }
    Ok(ids)
}

impl Workspace {
    fn validate(&self) -> Result<(), String> {
        let projects = unique_ids(self.projects.iter().map(|item| item.id.as_str()))?;
        let tasks = unique_ids(self.tasks.iter().map(|item| item.id.as_str()))?;
        unique_ids(self.tasks.iter().filter_map(|item| item.previous_occurrence_id.as_deref()))?;
        unique_ids(self.habits.iter().map(|item| item.id.as_str()))?;
        unique_ids(self.blocks.iter().map(|item| item.id.as_str()))?;
        let mut source_keys = HashSet::new();
        for item in &self.projects {
            if item.name.trim().is_empty() { return Err("A project is missing its name.".into()); }
        }
        for item in &self.tasks {
            if item.title.trim().is_empty()
                || item.previous_occurrence_id.as_deref() == Some(item.id.as_str())
                || item.project_id.as_deref().is_some_and(|id| !projects.contains(id))
                || [&item.due, &item.planned].iter().any(|date| !date.is_empty() && !proper_date(date))
                || item.completed_at.as_deref().is_some_and(|date| DateTime::parse_from_rfc3339(date).is_err()) {
                return Err("A task contains an invalid title, date, or project.".into());
            }
            unique_ids(item.checklist.iter().map(|row| row.id.as_str()))?;
            unique_ids(item.resources.iter().map(|row| row.id.as_str()))?;
            if item.checklist.iter().any(|row| row.title.trim().is_empty())
                || item.resources.iter().any(|row| !youtube_url(&row.url)) {
                return Err("A task contains an invalid checklist item or YouTube link.".into());
            }
            for resource in &item.resources {
                unique_ids(resource.timestamps.iter().map(|bookmark| bookmark.id.as_str()))?;
                if (!resource.url.contains("/watch?") && !resource.timestamps.is_empty())
                    || resource.timestamps.iter().any(|bookmark| bookmark.seconds >= 86_400
                        || bookmark.label.trim().is_empty() || bookmark.label.chars().count() > 160)
                {
                    return Err("A YouTube bookmark is invalid.".into());
                }
            }
        }
        for item in &self.blocks {
            let start = DateTime::parse_from_rfc3339(&item.start).map_err(message)?;
            let end = DateTime::parse_from_rfc3339(&item.end).map_err(message)?;
            if end <= start || item.zone.trim().is_empty()
                || item.reminder_minutes.is_some_and(|minutes| !matches!(minutes, 0 | 5 | 15 | 30))
                || item.source_key.as_ref().is_some_and(|key| key.trim().is_empty() || key.chars().count() > 512 || !source_keys.insert(key))
                || item.task_id.as_deref().is_some_and(|id| !tasks.contains(id))
                || (item.task_id.is_none() && item.title.trim().is_empty()) {
                return Err("A calendar block contains an invalid time or task.".into());
            }
        }
        for item in &self.habits {
            let mut days = HashSet::new();
            if item.name.trim().is_empty() || item.days.iter().any(|date| !proper_date(date) || !days.insert(date)) {
                return Err("A habit has an invalid name or check-in date.".into());
            }
            if item.target.is_some_and(|target| !(0.0 < target && target <= MAX_HABIT_AMOUNT))
                || (item.target.is_none() && (item.unit.is_some() || !item.amounts.is_empty()))
                || item.unit.as_deref().is_some_and(|unit| unit.trim().is_empty() || unit.chars().count() > 32)
                || item.amounts.iter().any(|(day, value)| !proper_date(day) || !(0.0..=MAX_HABIT_AMOUNT).contains(value))
            {
                return Err("A numeric habit contains an invalid goal or entry.".into());
            }
        }
        unique_ids(self.focus_sessions.iter().map(|item| item.id.as_str()))?;
        if self.focus_sessions.iter().any(|item| item.task_id.is_empty() || item.title.trim().is_empty()
            || !proper_date(&item.day) || item.seconds == 0 || item.seconds > MAX_FOCUS_SECONDS)
        {
            return Err("A focus session contains an invalid task, date, or duration.".into());
        }
        if self.focus_timer.as_ref().is_some_and(|timer| !tasks.contains(timer.task_id.as_str())
            || timer.title.trim().is_empty() || !proper_date(&timer.day) || timer.elapsed_seconds > MAX_FOCUS_SECONDS
            || timer.running_since.is_some_and(|timestamp| timestamp <= 0 || timestamp > 8_640_000_000_000_000))
        {
            return Err("The focus timer is invalid.".into());
        }
        if self.reflections.iter().any(|(day, note)| !proper_date(day) || note.chars().count() > 4000) {
            return Err("A reflection is too long or has an invalid date.".into());
        }
        Ok(())
    }
}

fn open_database(path: &Path) -> Result<Connection, String> {
    let mut connection = Connection::open(path).map_err(message)?;
    connection.busy_timeout(std::time::Duration::from_secs(5)).map_err(message)?;
    let tx = connection.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate).map_err(message)?;
    let version: u32 = tx.query_row("PRAGMA user_version", [], |row| row.get(0)).map_err(message)?;
    match version {
        0 => {
            tx.execute_batch(include_str!("migrations/001_workspace.sql")).map_err(message)?;
            tx.execute_batch(include_str!("migrations/002_tracking.sql")).map_err(message)?;
            tx.execute_batch(include_str!("migrations/003_recurrence.sql")).map_err(message)?;
        }
        1 => {
            tx.execute_batch(include_str!("migrations/002_tracking.sql")).map_err(message)?;
            tx.execute_batch(include_str!("migrations/003_recurrence.sql")).map_err(message)?;
        }
        2 => tx.execute_batch(include_str!("migrations/003_recurrence.sql")).map_err(message)?,
        3 => (),
        _ => return Err("This workspace was created by a newer version of Dayloom.".into()),
    }
    tx.commit().map_err(message)?;
    Ok(connection)
}

fn data_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let directory = app.path().app_local_data_dir().map_err(message)?;
    fs::create_dir_all(&directory).map_err(message)?;
    Ok(directory)
}

fn database(app: &AppHandle) -> Result<Connection, String> {
    open_database(&data_dir(app)?.join("workspace.sqlite3"))
}

fn read_workspace(connection: &Connection) -> Result<Workspace, String> {
    let json: String = connection.query_row("SELECT data FROM workspace WHERE id = 1", [], |row| row.get(0)).map_err(message)?;
    let value: Workspace = serde_json::from_str(&json).map_err(message)?;
    value.validate()?;
    Ok(value)
}

fn write_workspace(connection: &Connection, workspace: &Workspace) -> Result<(), String> {
    workspace.validate()?;
    let json = serde_json::to_string(workspace).map_err(message)?;
    if json.len() > MAX_WORKSPACE { return Err("The workspace is larger than the alpha supports.".into()); }
    let count = connection.execute("UPDATE workspace SET data = ?1 WHERE id = 1", params![json]).map_err(message)?;
    if count != 1 { return Err("The workspace database has no data row.".into()); }
    Ok(())
}

fn backup_bytes(workspace: Workspace) -> Result<Vec<u8>, String> {
    serde_json::to_vec(&Backup { format: "dayloom".into(), version: 3, workspace }).map_err(message)
}

fn decode_backup(bytes: &[u8]) -> Result<Workspace, String> {
    if bytes.len() > MAX_WORKSPACE + 1024 { return Err("This backup is too large.".into()); }
    let backup: Backup = serde_json::from_slice(bytes).map_err(|_| "This file is not a valid Dayloom backup.".to_string())?;
    if backup.format != "dayloom" || !matches!(backup.version, 1..=3) { return Err("This backup format is unsupported.".into()); }
    backup.workspace.validate()?;
    Ok(backup.workspace)
}

#[tauri::command]
async fn load_workspace(app: AppHandle) -> Result<Workspace, String> {
    read_workspace(&database(&app)?)
}

#[tauri::command]
async fn save_workspace(app: AppHandle, workspace: Workspace) -> Result<(), String> {
    write_workspace(&database(&app)?, &workspace)
}

#[tauri::command]
async fn open_video(mut url: String, seconds: Option<u32>) -> Result<(), String> {
    if !youtube_url(&url) { return Err("Invalid YouTube link.".into()); }
    if let Some(seconds) = seconds {
        if seconds >= 86_400 || !url.contains("/watch?") { return Err("Invalid YouTube timestamp.".into()); }
        url.push_str(&format!("&t={seconds}"));
    }
    open::that(url).map_err(message)
}

#[tauri::command]
async fn export_backup(app: AppHandle) -> Result<bool, String> {
    let Some(file) = app.dialog().file().add_filter("Dayloom backup", &["json"])
        .set_file_name("dayloom-backup.json").blocking_save_file() else { return Ok(false); };
    let path = file.into_path().map_err(message)?;
    if !path.extension().and_then(|part| part.to_str()).is_some_and(|part| part.eq_ignore_ascii_case("json")) {
        return Err("Choose a .json file for the Dayloom backup.".into());
    }
    let bytes = backup_bytes(read_workspace(&database(&app)?)?)?;
    fs::write(path, bytes).map_err(message)?;
    Ok(true)
}

#[tauri::command]
async fn restore_backup(app: AppHandle) -> Result<Option<Workspace>, String> {
    let Some(file) = app.dialog().file().add_filter("Dayloom backup", &["json"]).blocking_pick_file() else { return Ok(None); };
    let path = file.into_path().map_err(message)?;
    if fs::metadata(&path).map_err(message)?.len() > (MAX_WORKSPACE + 1024) as u64 {
        return Err("This backup is too large.".into());
    }
    let restored = decode_backup(&fs::read(path).map_err(message)?)?;
    let mut connection = database(&app)?;
    let tx = connection.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate).map_err(message)?;
    let directory = data_dir(&app)?.join("recovery");
    fs::create_dir_all(&directory).map_err(message)?;
    let path = directory.join(format!("before-restore-{}.json", chrono::Utc::now().timestamp_micros()));
    let mut safety_copy = fs::OpenOptions::new().create_new(true).write(true).open(path).map_err(message)?;
    safety_copy.write_all(&backup_bytes(read_workspace(&tx)?)?).map_err(message)?;
    safety_copy.sync_all().map_err(message)?;
    write_workspace(&tx, &restored)?;
    tx.commit().map_err(message)?;
    Ok(Some(restored))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .manage(updates::PendingUpdate::default())
        .manage(groq::Requests::default())
        .invoke_handler(tauri::generate_handler![load_workspace, save_workspace, open_video, export_backup, restore_backup,
            updates::download_update, updates::install_update, groq::groq_configured, groq::save_groq_key,
            groq::clear_groq_key, groq::test_groq_key, groq::groq_breakdown, groq::groq_day_plan, show_reminder])
        .run(tauri::generate_context!())
        .expect("Unable to start Dayloom");
}

#[tauri::command]
fn show_reminder(app: AppHandle, title: String, missed: bool) -> Result<(), String> {
    let title: String = title.trim().chars().take(240).collect();
    if title.is_empty() { return Err("The reminder has no title.".into()); }
    app.notification().builder().title(if missed { "Missed Dayloom reminder" } else { "Dayloom reminder" })
        .body(title).show().map_err(|_| "Windows notification is unavailable.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migration_and_workspace_write_survive_reopen() {
        let path = std::env::temp_dir().join(format!("dayloom-test-{}-{}.sqlite",
            std::process::id(), chrono::Utc::now().timestamp_micros()));
        let connection = open_database(&path).unwrap();
        let mut workspace = read_workspace(&connection).unwrap();
        workspace.projects.push(Project { id: "p1".into(), name: "Learning".into() });
        write_workspace(&connection, &workspace).unwrap();
        drop(connection);
        let reopened = open_database(&path).unwrap();
        assert_eq!(read_workspace(&reopened).unwrap().projects[0].name, "Learning");
        drop(reopened);
        fs::remove_file(path).unwrap();
    }

    #[test]
    fn backup_rejects_unsupported_versions_and_bad_links() {
        let old = decode_backup(br#"{"format":"dayloom","version":1,"workspace":{"tasks":[],"projects":[],"blocks":[],"habits":[{"id":"h1","name":"Read","days":["2026-11-30"]}]}}"#).unwrap();
        assert_eq!(old.habits[0].days, ["2026-11-30"]);
        assert!(old.focus_sessions.is_empty());
        assert!(decode_backup(br#"{"format":"dayloom","version":4,"workspace":{"tasks":[],"projects":[],"blocks":[],"habits":[]}}"#).is_err());
        assert!(youtube_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ"));
        assert!(!youtube_url("https://www.youtube.com.invalid/watch?v=dQw4w9WgXcQ"));
    }
}
