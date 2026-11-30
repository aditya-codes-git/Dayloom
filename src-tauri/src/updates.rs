use std::{fs, io::Write, sync::Mutex, time::Duration};
use tauri::{AppHandle, State};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
pub struct PendingUpdate(Mutex<Option<(Update, Vec<u8>)>>);

#[tauri::command]
pub async fn download_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
) -> Result<Option<String>, String> {
    let updater = app.updater_builder().timeout(Duration::from_secs(60)).build()
        .map_err(|_| "This build has no configured update channel.".to_string())?;
    let Some(update) = updater.check().await.map_err(|_| "Could not check for updates. Try again later.".to_string())? else {
        return Ok(None);
    };
    let version = update.version.clone();
    let bytes = update.download(|_, _| {}, || {}).await
        .map_err(|_| "The update could not be downloaded or verified.".to_string())?;
    let mut slot = pending.0.lock().map_err(|_| "Update state is unavailable.".to_string())?;
    *slot = Some((update, bytes));
    Ok(Some(version))
}

#[tauri::command]
pub async fn install_update(app: AppHandle, pending: State<'_, PendingUpdate>) -> Result<(), String> {
    let backup = super::backup_bytes(super::read_workspace(&super::database(&app)?)?)?;
    let recovery = super::data_dir(&app)?.join("recovery");
    fs::create_dir_all(&recovery).map_err(|_| "Could not create a backup before updating.".to_string())?;
    let path = recovery.join(format!("before-update-{}.json", chrono::Utc::now().timestamp_micros()));
    let mut file = fs::OpenOptions::new().write(true).create_new(true).open(path)
        .map_err(|_| "Could not create a backup before updating.".to_string())?;
    file.write_all(&backup).and_then(|_| file.sync_all())
        .map_err(|_| "Could not save a backup before updating.".to_string())?;
    drop(file);
    let candidate = pending.0.lock().map_err(|_| "Update state is unavailable.".to_string())?.take();
    let (update, bytes) = candidate.ok_or("Check for updates before installing.")?;
    update.install(&bytes).map_err(|_| "The installer could not start. Check for updates and try again.".to_string())?;
    app.restart();
}
