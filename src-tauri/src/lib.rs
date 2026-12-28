mod budget;
use serde_json::{json,Value};
use tauri::AppHandle;
#[cfg(target_os="android")]
use tauri::Manager;
mod storage;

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
    builder.manage(storage::Storage::default())
        .invoke_handler(tauri::generate_handler![storage::read_budget,storage::save_budget,device])
        .run(tauri::generate_context!()).expect("Saku gagal dimulai");
}
