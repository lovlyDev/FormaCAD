//! Plugin platform (plugin-api 0.2): `.cadplugin` packages, WASM components
//! in a Wasmtime sandbox, permissions, catalog links. Contract:
//! `docs/ru/plugin-platform.md`, WIT: `docs/plugin-api/wit/formacad-plugin.wit`.
pub mod apply;
pub mod background;
pub mod capture;
pub mod catalog;
#[cfg(test)]
mod contract_tests;
pub mod error;
mod feature;
#[cfg(any(
    windows,
    all(
        target_os = "linux",
        any(target_arch = "x86_64", target_arch = "aarch64")
    )
))]
pub(crate) mod folder;
pub mod forms;
pub mod ipc;
pub mod journal;
pub mod manifest;
pub mod overlay;
pub mod package;
pub mod panel_view;
pub mod permissions;
pub(crate) mod persistence;
pub mod registry;
pub mod runtime;
pub mod service;
pub mod snapshot;
#[cfg(test)]
mod tests;
pub mod wasm_check;

use std::sync::{Arc, Mutex};

/// Tauri-managed plugin state.
pub struct PluginState {
    pub service: Arc<service::PluginService>,
    pub jobs: background::Jobs,
    /// `formacad://` link received at start-up, waiting for the UI.
    pub pending_link: Mutex<Option<String>>,
    /// Videos requested through `viewport.record-orbit`, waiting for the UI.
    pub capture: capture::CaptureDesk,
}

impl PluginState {
    pub fn new(profile: &std::path::Path) -> Self {
        Self {
            service: Arc::new(service::PluginService::new(profile.join("plugins"))),
            jobs: Default::default(),
            pending_link: Mutex::new(None),
            capture: capture::CaptureDesk::default(),
        }
    }

    /// Keep only well-formed install links; anything else is ignored.
    pub fn offer_link(&self, url: &str) -> bool {
        if catalog::parse_link(url).is_ok() {
            *self.pending_link.lock().unwrap_or_else(|p| p.into_inner()) = Some(url.to_owned());
            true
        } else {
            false
        }
    }
}
