use crate::budget;
use std::{fs, io::Write, path::Path, sync::Mutex};
use tauri::{AppHandle, Manager};

// Keep the exact last observed bytes in the native process. The WebView only
// needs the revision. Check the file again under the same lock before replacing it.
#[derive(Default)]
struct Snapshot {
    revision: u64,
    data: Option<String>,
}

#[derive(Default)]
pub struct Storage(Mutex<Snapshot>);

#[derive(serde::Serialize)]
pub struct OpenBook {
    revision: String,
    data: Option<String>,
}

fn read(dir: &Path) -> Result<Option<String>, String> {
    match fs::read_to_string(dir.join("budget.json")) {
        Ok(data) => Ok(Some(data)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

impl Snapshot {
    fn open(&mut self, dir: &Path) -> Result<OpenBook, String> {
        self.data = read(dir)?;
        self.revision += 1;
        Ok(OpenBook {
            revision: self.revision.to_string(),
            data: self.data.clone(),
        })
    }

    fn commit(&mut self, dir: &Path, revision: &str, data: String) -> Result<String, String> {
        if self.revision == 0 || self.revision.to_string() != revision || read(dir)? != self.data {
            return Err("Data berubah. Buka ulang Saku.".into());
        }
        if self.data.as_ref() == Some(&data) {
            return Ok(revision.into());
        }
        budget::validate(&data)?;
        let write = || -> std::io::Result<()> {
            fs::create_dir_all(dir)?;
            let tmp = dir.join("budget.tmp");
            let mut file = fs::File::create(&tmp)?;
            file.write_all(data.as_bytes())?;
            file.sync_all()?;
            drop(file);
            fs::rename(tmp, dir.join("budget.json"))
        };
        write().map_err(|_| "Gagal menyimpan. Periksa ruang penyimpanan.".to_string())?;
        self.revision += 1;
        self.data = Some(data);
        Ok(self.revision.to_string())
    }
}

fn with_snapshot<T>(
    app: AppHandle,
    run: impl FnOnce(&mut Snapshot, &Path) -> Result<T, String>,
) -> Result<T, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let state = app.state::<Storage>();
    let mut snapshot = state.0.lock().map_err(|_| "Penyimpanan sedang sibuk")?;
    run(&mut snapshot, &dir)
}

#[tauri::command]
pub async fn read_budget(app: AppHandle) -> Result<OpenBook, String> {
    tauri::async_runtime::spawn_blocking(move || with_snapshot(app, Snapshot::open))
        .await
        .map_err(|_| "Gagal membaca buku.".to_string())?
}

#[tauri::command]
pub async fn save_budget(app: AppHandle, data: String, revision: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        with_snapshot(app, |s, dir| s.commit(dir, &revision, data))
    })
    .await
    .map_err(|_| "Gagal menyimpan buku.".to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stale_invalid_and_external_writes_cannot_replace_the_book() {
        let dir = std::env::temp_dir().join(format!("saku-storage-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let mut snapshot = Snapshot::default();
        let first = snapshot.open(&dir).unwrap();
        assert!(first.data.is_none());
        let book = r#"{"v":1,"pots":[{"id":1,"name":"Jajan","start":100}],"entries":[]}"#;
        let revision = snapshot.commit(&dir, &first.revision, book.into()).unwrap();
        assert!(snapshot.commit(&dir, &first.revision, book.into()).is_err());
        assert!(snapshot.commit(&dir, &revision, "{}".into()).is_err());
        assert_eq!(read(&dir).unwrap().as_deref(), Some(book));
        assert_eq!(
            snapshot.commit(&dir, &revision, book.into()).unwrap(),
            revision
        );
        let external = book.replace("100", "200");
        fs::write(dir.join("budget.json"), &external).unwrap();
        assert!(snapshot.commit(&dir, &revision, book.into()).is_err());
        assert_eq!(snapshot.open(&dir).unwrap().data.unwrap(), external);
        fs::remove_file(dir.join("budget.json")).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}
