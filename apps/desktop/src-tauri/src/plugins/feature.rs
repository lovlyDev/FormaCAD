//! Only the host constructs a pin, after permissions and per-call ID checks.
use super::manifest::{Contribution, Manifest};
use crate::cad_ir::{plugin_feature::dependencies, Command, Document, PluginFeature};

pub(super) fn pin(
    manifest: &Manifest,
    contribution: &Contribution,
    package_sha256: String,
    params: serde_json::Map<String, serde_json::Value>,
    prefix: &str,
    commands: &[Command],
) -> Result<PluginFeature, &'static str> {
    let mut features = Vec::new();
    let mut parameter_ids = Vec::new();
    for command in commands {
        match command {
            Command::AddFeature { feature } => features.push(feature),
            Command::AddParameter { parameter } => parameter_ids.push(parameter.id.clone()),
            Command::AddBody { .. } | Command::SetBodySource { .. } => {}
            _ => return Err("Use a command contribution to edit existing entities"),
        }
    }
    if features.is_empty() {
        return Err("Feature expansion contains no operations");
    }
    Ok(PluginFeature {
        id: format!("{prefix}operation"),
        plugin_id: manifest.id.clone(),
        version: manifest.version.clone(),
        package_sha256,
        contribution_id: contribution.id.clone(),
        schema_version: contribution
            .schema_version
            .ok_or("Missing feature schema")?,
        params,
        feature_ids: features.iter().map(|f| f.id.clone()).collect(),
        parameter_ids,
        dependencies: dependencies(&features),
    })
}

pub(super) fn attach(program: &str, pin: PluginFeature) -> crate::core::Result<String> {
    let mut staged: Document = serde_json::from_str(program)?;
    staged.plugin_features.push(pin);
    staged.validate().map_err(crate::cad_ir::app_error)?;
    Ok(serde_json::to_string(&staged)?)
}
