//! One cancellable job per window. Checkpoints never leave the host.
use super::{
    ipc::blocking, runtime::host::Notice, service::Progress, snapshot::GuestRequest, PluginState,
};
use crate::{
    core::{AppError, AppState, Result},
    project_repository::window_sources::WindowSources,
};
use std::{collections::HashMap, sync::Mutex};
use tauri::{ipc::Channel, State, WebviewWindow};
use wasmtime::component::{ComponentType, Lower};

#[derive(Clone, Copy, PartialEq, serde::Deserialize, ComponentType, Lower)]
#[component(enum)]
#[repr(u8)]
pub enum Topic {
    #[component(name = "project-opened")]
    #[serde(rename = "project-opened")]
    Open,
    #[component(name = "revision-changed")]
    #[serde(rename = "revision-changed")]
    Revision,
    #[component(name = "selection-changed")]
    #[serde(rename = "selection-changed")]
    Selection,
}
impl Topic {
    pub fn name(self) -> &'static str {
        match self {
            Self::Open => "project-opened",
            Self::Revision => "revision-changed",
            Self::Selection => "selection-changed",
        }
    }
}

#[tauri::command]
pub async fn plugins_event(
    mut request: GuestRequest,
    topic: Topic,
    window: WebviewWindow,
    plugins: State<'_, PluginState>,
    state: State<'_, AppState>,
    sources: State<'_, WindowSources>,
) -> Result<Vec<Notice>> {
    let input = request.capture(&state, &sources, window.label()).await?;
    let report = blocking(&plugins.service, move |s| {
        s.receive(&request, &input, topic)
    })
    .await?;
    Ok(report.notices)
}

#[derive(Default)]
pub struct Jobs(Mutex<HashMap<String, String>>);
struct Ticket<'a> {
    jobs: &'a Jobs,
    window: String,
    id: String,
}
impl Jobs {
    fn start<'a>(&'a self, window: &str) -> Result<Ticket<'a>> {
        let mut jobs = self.0.lock().unwrap_or_else(|e| e.into_inner());
        if jobs.contains_key(window) {
            return Err(AppError::Invalid("PLUGIN_JOB_BUSY".into()));
        }
        let id = uuid::Uuid::new_v4().to_string();
        jobs.insert(window.into(), id.clone());
        Ok(Ticket {
            jobs: self,
            window: window.into(),
            id,
        })
    }
    fn cancel(&self, window: &str, id: &str) {
        let mut jobs = self.0.lock().unwrap_or_else(|e| e.into_inner());
        if jobs.get(window).is_some_and(|active| active == id) {
            jobs.remove(window);
        }
    }
}
impl Ticket<'_> {
    fn active(&self) -> bool {
        self.jobs
            .0
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .get(&self.window)
            == Some(&self.id)
    }
}
impl Drop for Ticket<'_> {
    fn drop(&mut self) {
        self.jobs.cancel(&self.window, &self.id);
    }
}

#[tauri::command]
pub fn plugins_cancel_job(window: WebviewWindow, plugins: State<'_, PluginState>, id: String) {
    plugins.jobs.cancel(window.label(), &id);
}

#[derive(Clone, serde::Serialize)]
pub struct Status {
    id: String,
    step: u32,
}

#[tauri::command]
pub async fn plugins_job(
    request: GuestRequest,
    params: serde_json::Value,
    progress: Channel<Status>,
    window: WebviewWindow,
    plugins: State<'_, PluginState>,
    state: State<'_, AppState>,
    sources: State<'_, WindowSources>,
) -> Result<Option<String>> {
    if params.to_string().len() > 65536 {
        return Err(AppError::Invalid("PLUGIN_PARAMS_INVALID".into()));
    }
    let ticket = plugins.jobs.start(window.label())?;
    let mut checkpoint = None;
    let start = std::time::Instant::now();
    for step in 1..=128 {
        if !ticket.active()
            || progress
                .send(Status {
                    id: ticket.id.clone(),
                    step,
                })
                .is_err()
        {
            return Ok(None);
        }
        if start.elapsed().as_secs() >= 120 {
            break;
        }
        let mut r = request.clone();
        let input = r.capture(&state, &sources, window.label()).await?;
        if !ticket.active() {
            return Ok(None);
        }
        let values = params.clone();
        let result = blocking(&plugins.service, move |s| {
            s.step(&r, &input, &values, checkpoint.as_deref())
        })
        .await?;
        if !ticket.active() {
            return Ok(None);
        }
        match result {
            Progress::Complete(value) => {
                request
                    .clone()
                    .capture(&state, &sources, window.label())
                    .await?;
                return Ok(ticket.active().then_some(value));
            }
            Progress::Pending(value) => checkpoint = Some(value),
        }
        tokio::task::yield_now().await;
    }
    Err(AppError::Invalid("PLUGIN_JOB_LIMIT".into()))
}

#[test]
fn jobs_bind_cancellation_to_window_and_ticket() {
    let jobs = Jobs::default();
    let first = jobs.start("a").unwrap();
    assert!(jobs.start("a").is_err());
    jobs.cancel("b", &first.id);
    assert!(first.active());
    jobs.cancel("a", &first.id);
    let next = jobs.start("a").unwrap();
    drop(first);
    assert!(next.active());
    drop(next);
    assert!(jobs.start("a").is_ok());
}
