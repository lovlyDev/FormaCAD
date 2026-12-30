//! Host-only, one-use decisions retaining the original source and typed command.
//! No renderer boolean, source selector, audit row or persisted setting is a grant.
use super::{operation::FolderOperation, WindowSources};
use crate::{
    core::{AppError, Result},
    project_history::Direction,
    project_repository::sqlite_folder::api::{
        ModelChange, ModelIntent, ModelRuntime, WriteApproval,
    },
};
use std::{
    collections::HashMap,
    sync::Arc,
    time::{Duration, Instant},
};
use tokio::sync::Mutex;

mod reply;
pub use reply::FolderWriteReply;

const LIFETIME: Duration = Duration::from_secs(300);
const LIMIT: usize = 128;

/// Selectors are checked against the window registry before an operation is kept.
#[derive(Clone, Copy)]
pub struct ApprovalSource<'a> {
    pub window: &'a str,
    pub source_id: &'a str,
    pub project_id: &'a str,
    pub commit_id: &'a str,
}

/// The exact command is retained before the decision, never supplied at consume.
pub enum WriteIntent {
    Plugin(
        Box<crate::plugins::ipc::RunRequest>,
        Arc<crate::plugins::service::PluginService>,
    ),
    Model(ModelIntent),
    PreparedModel(Box<crate::modeling::apply::ApplyRequest>),
    PreparedCommands(Box<crate::modeling::apply::ApplyRequest>),
    History(Direction),
}

/// Identifies the existing write command that is allowed to consume a ticket.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WriteCommand {
    Program,
    Commands,
    History(Direction),
}

impl WriteIntent {
    fn command(&self) -> WriteCommand {
        match self {
            Self::Model(_) | Self::PreparedModel(_) => WriteCommand::Program,
            Self::PreparedCommands(_) | Self::Plugin(..) => WriteCommand::Commands,
            Self::History(direction) => WriteCommand::History(*direction),
        }
    }
}

struct Command {
    operation: FolderOperation,
    intent: WriteIntent,
}
enum Decision {
    Pending(Command),
    Allowed(Command),
}
struct Request {
    window: String,
    source_id: String,
    project_id: String,
    commit_id: String,
    expires: Instant,
    decision: Mutex<Option<Decision>>,
}

/// Owned by WindowSources; map locks never span source IO or an await.
#[derive(Default)]
pub(super) struct ApprovalRequests(std::sync::Mutex<HashMap<String, Arc<Request>>>);

fn denied() -> AppError {
    AppError::Permission("Request expired or was already used".into())
}
impl Request {
    fn matches(&self, source: ApprovalSource<'_>) -> bool {
        self.window == source.window
            && self.source_id == source.source_id
            && self.project_id == source.project_id
            && self.commit_id == source.commit_id
    }
    fn live(&self) -> Result<()> {
        if Instant::now() >= self.expires {
            Err(denied())
        } else {
            Ok(())
        }
    }
}
impl ApprovalRequests {
    fn get(&self, id: &str) -> Result<Arc<Request>> {
        let mut requests = self.0.lock().map_err(|_| denied())?;
        requests.retain(|_, request| request.expires > Instant::now());
        requests.get(id).cloned().ok_or_else(denied)
    }
    fn remove(&self, id: &str) {
        if let Ok(mut requests) = self.0.lock() {
            requests.remove(id);
        }
    }
    pub(super) fn close(&self, window: &str, source: Option<&str>) {
        if let Ok(mut requests) = self.0.lock() {
            requests.retain(|_, request| {
                request.window != window || source.is_some_and(|source| request.source_id != source)
            });
        }
    }
}

/// Private fields prevent substituting a different command after approval.
/// The publisher still checks lifecycle, saved state and the actual OS lease.
pub struct ApprovedCommand {
    operation: FolderOperation,
    intent: WriteIntent,
    approval: WriteApproval,
}
impl ApprovedCommand {
    pub async fn execute(self, runtime: ModelRuntime<'_>) -> Result<ModelChange> {
        match self.intent {
            WriteIntent::Plugin(request, service) => {
                self.operation.recheck().await?;
                let prepared =
                    crate::plugins::folder::prepare(self.operation.project(), *request, service)
                        .await?;
                self.operation
                    .apply_request(self.approval, prepared, runtime)
                    .await
            }
            WriteIntent::PreparedModel(request) | WriteIntent::PreparedCommands(request) => {
                self.operation
                    .apply_request(self.approval, *request, runtime)
                    .await
            }
            WriteIntent::Model(intent) => {
                self.operation
                    .apply_model(Some(self.approval), intent, runtime)
                    .await
            }
            WriteIntent::History(direction) => self
                .operation
                .apply_history(self.approval, direction)
                .await
                .map(ModelChange::Published),
        }
    }
}

impl WindowSources {
    /// Check request identity before host audit IO. This does not approve or consume it.
    pub fn check_write_request(&self, id: &str, source: ApprovalSource<'_>) -> Result<()> {
        let request = self.approvals.get(id)?;
        if !request.matches(source) {
            return Err(denied());
        }
        request.live()
    }
    pub async fn request_write(
        &self,
        source: ApprovalSource<'_>,
        intent: WriteIntent,
    ) -> Result<String> {
        self.request_prepared_write(source, |_| Ok(intent)).await
    }

    /// Prepare and validate the typed host command against this exact original
    /// project. The callback must be pure; no second source lookup/capture is needed.
    pub async fn request_prepared_write(
        &self,
        source: ApprovalSource<'_>,
        prepare: impl FnOnce(&crate::models::Project) -> Result<WriteIntent> + Send,
    ) -> Result<String> {
        let operation = self
            .capture_operation(
                source.window,
                source.source_id,
                source.project_id,
                source.commit_id,
            )
            .await?;
        operation.recheck().await?;
        let intent = prepare(operation.project())?;
        let request = Arc::new(Request {
            window: source.window.into(),
            source_id: source.source_id.into(),
            project_id: source.project_id.into(),
            commit_id: source.commit_id.into(),
            expires: Instant::now() + LIFETIME,
            decision: Mutex::new(Some(Decision::Pending(Command { operation, intent }))),
        });
        let id = uuid::Uuid::new_v4().to_string();
        let mut requests = self.approvals.0.lock().map_err(|_| denied())?;
        requests.retain(|_, request| request.expires > Instant::now());
        if requests.len() >= LIMIT {
            return Err(denied());
        }
        requests.insert(id.clone(), request);
        Ok(id)
    }

    /// Only the trusted existing permission host may call this after its decision.
    /// A per-request lock serializes resolve/consume without blocking other grants.
    pub async fn resolve_write(&self, id: &str, window: &str, allow: bool) -> Result<()> {
        let request = self.approvals.get(id)?;
        if request.window != window {
            return Err(denied());
        }
        let mut decision = request.decision.lock().await;
        request.live()?;
        if !matches!(*decision, Some(Decision::Pending(_))) {
            return Err(denied());
        }
        let Some(Decision::Pending(command)) = decision.take() else {
            unreachable!()
        };
        if !allow {
            self.approvals.remove(id);
            return Ok(());
        }
        // On stale/error the taken request stays terminal, never pending again.
        command.operation.recheck().await?;
        request.live()?;
        *decision = Some(Decision::Allowed(command));
        Ok(())
    }

    pub async fn consume_write(
        &self,
        id: &str,
        source: ApprovalSource<'_>,
    ) -> Result<ApprovedCommand> {
        self.consume_matching_write(id, source, None).await
    }

    /// Check the invoking command before spending the ticket, then execute the
    /// retained intent. The caller supplies no replacement edit payload.
    pub async fn execute_write(
        &self,
        id: &str,
        source: ApprovalSource<'_>,
        command: WriteCommand,
        runtime: ModelRuntime<'_>,
    ) -> Result<FolderWriteReply> {
        let outcome = self
            .consume_matching_write(id, source, Some(command))
            .await?
            .execute(runtime)
            .await?;
        Ok(FolderWriteReply::new(source, outcome))
    }

    async fn consume_matching_write(
        &self,
        id: &str,
        source: ApprovalSource<'_>,
        expected: Option<WriteCommand>,
    ) -> Result<ApprovedCommand> {
        let request = self.approvals.get(id)?;
        if !request.matches(source) {
            return Err(denied());
        }
        let mut decision = request.decision.lock().await;
        request.live()?;
        let Some(Decision::Allowed(command)) = decision.as_ref() else {
            return Err(denied());
        };
        if expected.is_some_and(|expected| command.intent.command() != expected) {
            return Err(denied());
        }
        let Some(Decision::Allowed(command)) = decision.take() else {
            unreachable!()
        };
        self.approvals.remove(id);
        let approval = command.operation.approve_write().await?;
        request.live()?;
        Ok(ApprovedCommand {
            operation: command.operation,
            intent: command.intent,
            approval,
        })
    }
}

#[cfg(test)]
mod tests;
