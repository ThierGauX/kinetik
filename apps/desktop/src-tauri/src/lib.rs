use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HostInfo {
    os: &'static str,
    arch: &'static str,
    engine_url: &'static str,
}

#[tauri::command]
fn kinetik_host_info() -> HostInfo {
    HostInfo {
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        engine_url: "http://127.0.0.1:8765",
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![kinetik_host_info])
        .run(tauri::generate_context!())
        .expect("erreur lors de l'exécution de l'application native Kinetik");
}
