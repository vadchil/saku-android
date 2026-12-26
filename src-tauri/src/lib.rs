mod budget;
use serde_json::{json,Value};
use tauri::{AppHandle,Manager};
use std::{fs,sync::Mutex};

struct Storage(Mutex<()>);
#[tauri::command]
fn read_budget(app: AppHandle) -> Result<Option<String>,String> {
    let dir=app.path().app_data_dir().map_err(|e|e.to_string())?;
    let file=dir.join("budget.json");
    match fs::read_to_string(file) {
        Ok(data)=>Ok(Some(data)),
        Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(None),
        Err(e)=>Err(e.to_string())
    }
}

#[tauri::command]
fn save_budget(app:AppHandle, storage:tauri::State<'_,Storage>, data:String, previous:Option<String>) -> Result<(),String> {
    use std::io::Write;
    let _guard=storage.0.lock().map_err(|_|"Penyimpanan sedang sibuk")?;
    if read_budget(app.clone())? != previous {return Err("Data berubah. Buka ulang Saku.".into());}
    budget::validate(&data)?;
    let dir=app.path().app_data_dir().map_err(|e|e.to_string())?;
    let write=|| -> std::io::Result<()> {
        fs::create_dir_all(&dir)?;
        let tmp=dir.join("budget.tmp");
        let mut file=fs::File::create(&tmp)?;
        file.write_all(data.as_bytes())?;
        file.sync_all()?;
        drop(file);
        fs::rename(tmp,dir.join("budget.json"))
    };
    write().map_err(|_|"Gagal menyimpan. Periksa ruang penyimpanan.".to_string())
}

#[cfg(target_os="android")]
struct Android(tauri::plugin::PluginHandle<tauri::Wry>);

#[tauri::command]
async fn device(app:AppHandle, action:String, payload:Option<String>) -> Result<Value,String> {
    #[cfg(target_os="android")]
    {
        if action=="syncWrite" {
            let args:Value=serde_json::from_str(payload.as_deref().unwrap_or("")).map_err(|_|"Data tidak valid.")?;
            budget::validate(args["data"].as_str().ok_or("Buku tidak tersedia.")?)?;
        }
        let native=app.state::<Android>();
        return native.0.run_mobile_plugin("perform",json!({"action":action,"payload":payload.unwrap_or_default()})).map_err(|e|e.to_string());
    }
    #[cfg(not(target_os="android"))]
    {let _=(app,action,payload); Ok(json!({}))}
}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run(){
    let builder=tauri::Builder::default();
    #[cfg(target_os="android")]
    let builder=builder.plugin(tauri::plugin::Builder::<tauri::Wry>::new("saku")
        .setup(|app,api|{
            let handle=api.register_android_plugin("id.saku.tunai","SakuPlugin")?;
            app.manage(Android(handle));
            Ok(())
        }).build());
    builder.manage(Storage(Mutex::new(())))
        .invoke_handler(tauri::generate_handler![read_budget,save_budget,device])
        .run(tauri::generate_context!()).expect("Saku gagal dimulai");
}
