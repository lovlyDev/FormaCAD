use super::super::{background::Topic, snapshot::GuestRequest};
use super::*;
use wasmtime::component::{ComponentType, Lift};

#[derive(ComponentType, Lift, Debug)]
#[component(variant)]
pub enum Progress {
    #[component(name = "pending")]
    Pending(String),
    #[component(name = "complete")]
    Complete(String),
}

impl PluginService {
    fn background_call(
        &self,
        r: &GuestRequest,
        input: &CallInput,
    ) -> Result<(Manifest, CallSetup, String)> {
        let (installed, manifest, granted) = self.loaded(&r.plugin_id)?;
        if manifest.api != "1.0" || installed.active != r.version {
            return Err(PluginError::host(
                "PLUGIN_CONTRIBUTION_MISSING",
                "Version changed",
            ));
        }
        let context = Self::context(&manifest, &installed, input, "");
        let mut setup = self.setup(&installed, &manifest, granted, input);
        setup.limits.timeout = setup.limits.timeout.min(Duration::from_secs(2));
        setup.limits.fuel = setup.limits.fuel.min(100_000_000);
        Ok((manifest, setup, context))
    }

    pub fn receive(&self, r: &GuestRequest, input: &CallInput, topic: Topic) -> Result<CallReport> {
        let (manifest, setup, context) = self.background_call(r, input)?;
        if !manifest
            .contributes
            .events
            .iter()
            .any(|e| e.id == r.contribution_id && e.topic == topic.name())
            || (topic == Topic::Selection
                && !setup
                    .granted
                    .contains(&permissions::Permission::SelectionRead))
        {
            return Err(PluginError::host(
                "PLUGIN_CONTRIBUTION_MISSING",
                "No matching subscription",
            ));
        }
        let result = self
            .runtime()
            .call(setup, |store, instance| {
                let index = runtime::lookup(store, instance, "events", "receive")?;
                type Response = std::result::Result<(), runtime::WitError>;
                let typed = instance
                    .get_typed_func::<(&str, Topic, &str), (Response,)>(&mut *store, &index)?;
                Ok(typed.call(store, (&r.contribution_id, topic, &context))?.0)
            })
            .map(|(_, report)| report);
        self.journal_call(&r.plugin_id, &r.version, &r.contribution_id, &result);
        result
    }

    pub fn step(
        &self,
        r: &GuestRequest,
        input: &CallInput,
        params: &serde_json::Value,
        checkpoint: Option<&str>,
    ) -> Result<Progress> {
        let (manifest, setup, context) = self.background_call(r, input)?;
        let job = manifest
            .contributes
            .jobs
            .iter()
            .find(|job| job.id == r.contribution_id)
            .ok_or_else(|| PluginError::host("PLUGIN_CONTRIBUTION_MISSING", "Unknown job"))?;
        let values = forms::resolve_values(&job.params, params)
            .map_err(|e| PluginError::host("PLUGIN_PARAMS_INVALID", e))?;
        let json = serde_json::Value::Object(values).to_string();
        let (progress, _) = self.runtime().call(setup, |store, instance| {
            let index = runtime::lookup(store, instance, "job", "step")?;
            type Response = std::result::Result<Progress, runtime::WitError>;
            let typed = instance.get_typed_func::<(&str, &str, Option<&str>, &str), (Response,)>(
                &mut *store,
                &index,
            )?;
            Ok(typed
                .call(store, (&r.contribution_id, &json, checkpoint, &context))?
                .0)
        })?;
        let (Progress::Pending(text) | Progress::Complete(text)) = &progress;
        if text.len() > 65536 {
            return Err(output_invalid(
                &r.plugin_id,
                "Checkpoint or result exceeds 64 KiB".into(),
            ));
        }
        Ok(progress)
    }
}
