//! Declarative geometry only. No plugin shader is passed to the graphics driver.
use super::{snapshot::GuestRequest, PluginState};
use crate::{
    core::{AppState, Result},
    project_repository::window_sources::WindowSources,
};
use tauri::State;

#[derive(serde::Serialize)]
pub struct Drawing {
    pub vertices: Vec<f32>,
    pub color: Option<[f32; 3]>,
}

/// WGSL subset: exactly one constant RGB vector of decimal literals.
pub(super) fn color(bytes: &[u8]) -> Option<[f32; 3]> {
    if bytes.len() > 256 {
        return None;
    }
    let inner = std::str::from_utf8(bytes)
        .ok()?
        .trim()
        .strip_prefix("const overlay_color = vec3f(")?
        .strip_suffix(");")?;
    let mut parts = inner.split(',');
    let mut values = [0.0; 3];
    for value in &mut values {
        let token = parts.next()?.trim();
        if !token.contains('.') || !token.bytes().all(|b| b.is_ascii_digit() || b == b'.') {
            return None;
        }
        *value = token.parse::<f32>().ok()?;
        if !(0.0..=1.0).contains(value) {
            return None;
        }
    }
    parts.next().is_none().then_some(values)
}

#[tauri::command]
pub async fn plugins_overlay(
    mut request: GuestRequest,
    light: bool,
    window: tauri::WebviewWindow,
    plugins: State<'_, PluginState>,
    state: State<'_, AppState>,
    sources: State<'_, WindowSources>,
) -> Result<Drawing> {
    let input = request.capture(&state, &sources, window.label()).await?;
    super::ipc::blocking(&plugins.service, move |service| {
        service.overlay(&request, &input, light)
    })
    .await
}

#[test]
fn rejects_executable_wgsl_and_bad_colors() {
    assert_eq!(
        color(b"const overlay_color = vec3f(0.0, 0.5, 1.0);"),
        Some([0.0, 0.5, 1.0])
    );
    for bad in [
        "fn main() {}",
        "const overlay_color = vec3f(0.0,1.0,2.0);",
        "const overlay_color = vec3f(0.0,0.0,0.0); fn run(){}",
    ] {
        assert!(color(bad.as_bytes()).is_none());
    }
}
