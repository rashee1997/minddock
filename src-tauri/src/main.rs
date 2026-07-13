// Prevents an additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;

use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};

fn sql_plugin() -> tauri::plugin::TauriPlugin<tauri::Wry, Option<tauri_plugin_sql::PluginConfig>> {
    let migrations = vec![Migration {
        version: 1,
        description: "init_chats_and_messages",
        sql: include_str!("../migrations/0001_init.sql"),
        kind: MigrationKind::Up,
    }];

    SqlBuilder::default()
        .add_migrations("sqlite:minddock.db", migrations)
        .build()
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::keychain::save_api_key,
            commands::keychain::get_api_key,
            commands::keychain::delete_api_key,
        ])
        .plugin(sql_plugin())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
