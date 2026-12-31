use super::*;
use crate::cad_ir::Document;

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Upgrade {
    pub operation_id: String,
    pub target_version: String,
}

impl PluginService {
    pub fn upgrade(
        &self,
        id: &str,
        contribution: &str,
        request: &Upgrade,
        input: &CallInput,
    ) -> Result<Plan> {
        let reject = || {
            PluginError::host(
                "PLUGIN_UPGRADE_INVALID",
                "Upgrade target or expansion is incompatible",
            )
            .for_plugin(id)
        };
        let doc: Document = serde_json::from_str(input.document.as_deref().ok_or_else(reject)?)
            .map_err(|_| reject())?;
        doc.validate().map_err(|_| reject())?;
        if input.revision_id.as_deref() != Some(&doc.revision_id) {
            return Err(reject());
        }
        let old = doc
            .plugin_features
            .iter()
            .find(|p| {
                p.id == request.operation_id
                    && p.plugin_id == id
                    && p.contribution_id == contribution
            })
            .ok_or_else(reject)?;
        let prefix = old
            .id
            .strip_suffix("operation")
            .filter(|p| p.len() == 12 && p.starts_with('p') && p.ends_with('_'))
            .ok_or_else(reject)?;
        let (installed, manifest, granted) = self.loaded(id)?;
        if manifest.api != "1.0"
            || request.target_version != installed.active
            || manifest.version != installed.active
            || semver::Version::parse(&installed.active).map_err(|_| reject())?
                <= semver::Version::parse(&old.version).map_err(|_| reject())?
            || !granted.contains(&permissions::Permission::ModelWrite)
        {
            return Err(reject());
        }
        let feature = manifest
            .contributes
            .features
            .iter()
            .find(|f| f.id == contribution)
            .ok_or_else(reject)?;
        let setup = self.setup(&installed, &manifest, granted, input);
        let digest = setup.sha256.clone();
        let mut params = serde_json::Value::Object(old.params.clone());
        if feature.migration == Some(true) {
            let context = Self::context(&manifest, &installed, input, prefix);
            let (output, _) = self.runtime().call(setup, |store, instance| {
                runtime::v1::migrate(
                    store,
                    instance,
                    (contribution, &old.version, &params.to_string(), &context),
                )
            })?;
            if output.len() > 60_000 {
                return Err(reject());
            }
            params = serde_json::from_str(&output).map_err(|_| reject())?;
            if !params.is_object() {
                return Err(reject());
            }
        } else if feature.schema_version != Some(old.schema_version) {
            return Err(reject());
        }
        let mut plan = self.plan_with_prefix(
            id,
            PlanKind::Feature,
            contribution,
            &params,
            input,
            prefix.to_owned(),
        )?;
        let pin = plan.plugin_feature.take().ok_or_else(reject)?;
        if pin.version != request.target_version || pin.package_sha256 != digest {
            return Err(reject());
        }
        plan.commands = vec![Command::UpgradePluginFeature {
            pin: Box::new(pin),
            expansion: plan.commands,
        }];
        Ok(plan)
    }
}
