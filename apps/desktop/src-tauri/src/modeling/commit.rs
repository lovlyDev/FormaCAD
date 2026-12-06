use super::prepared_change::PreparedModelChange;
use crate::{
    core::{AppState, Result},
    models::Project,
};
#[cfg(feature = "native-worker-client")]
use std::sync::atomic::AtomicBool;

#[cfg(feature = "native-worker-client")]
pub(crate) struct CommitMetadata {
    pub job: String,
    pub program: String,
    pub prompt: String,
    pub amend: Option<crate::project_history::AmendCapture>,
}

/// Staged managed imports use the same normalized candidate and persistence
/// route as the shared orchestrator. This does not authorize folder writes.
#[cfg(feature = "native-worker-client")]
pub(crate) async fn commit(
    state: &AppState,
    project: Project,
    model: super::build::GeneratedModel,
    metadata: CommitMetadata,
    cancel: &AtomicBool,
) -> Result<Project> {
    let CommitMetadata {
        job,
        program,
        prompt,
        amend,
    } = metadata;
    let before = amend.as_ref().map(|_| project.clone());
    let history = if amend.is_some() {
        Some(crate::project_history::load_state(&state.pool, &project).await?)
    } else {
        None
    };
    let prepared = super::prepared_change::prepare(
        project,
        model,
        job,
        program,
        prompt,
        chrono::Utc::now().to_rfc3339(),
        cancel,
    )?;
    let context = amend
        .as_ref()
        .zip(before.as_ref())
        .zip(history.as_ref())
        .map(|((capture, before), history)| AmendContext {
            before,
            history,
            capture,
        });
    persist_prepared(state, prepared, context).await
}

pub(super) fn program_for_revision(
    program: &str,
    typed: bool,
    revision_id: &str,
) -> Result<String> {
    if typed {
        let mut value: serde_json::Value = serde_json::from_str(program)?;
        if value.get("schemaVersion").is_some() {
            value["revisionId"] = revision_id.into();
            return Ok(serde_json::to_string(&value)?);
        }
    }
    Ok(program.trim().to_string())
}

pub(super) struct AmendContext<'a> {
    pub before: &'a Project,
    pub history: &'a crate::project_history::HistoryState,
    pub capture: &'a crate::project_history::AmendCapture,
}

/// Persist only a candidate assembled by the common orchestrator under its host locks.
pub(super) async fn persist_prepared(
    state: &AppState,
    prepared: PreparedModelChange,
    amend: Option<AmendContext<'_>>,
) -> Result<Project> {
    let (project, pending) = prepared.into_parts();
    match amend {
        Some(amend) => {
            let intent = crate::project_history::prepare_amend(
                amend.before,
                &project,
                amend.history,
                amend.capture,
            )?;
            crate::projects::persist_with_history(state, project, pending, None, intent).await
        }
        None => crate::projects::persist(state, project, pending, None).await,
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ir_revision_is_bound_to_saved_project_revision() {
        let saved = program_for_revision(
            r#"{"schemaVersion":2,"revisionId":"draft"}"#,
            true,
            "committed",
        )
        .unwrap();
        assert_eq!(
            serde_json::from_str::<serde_json::Value>(&saved).unwrap()["revisionId"],
            "committed"
        );
        let old = r#" {"version":1,"features":[],"output":"part"} "#;
        assert_eq!(
            program_for_revision(old, true, "committed").unwrap(),
            old.trim()
        );
    }
}
