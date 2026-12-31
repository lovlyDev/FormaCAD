//! Guard rebuilds only. Opening a revision or consuming its STEP/GLB never loads WASM.
use super::registry::Store;
use crate::{
    cad_ir::{Document, PluginFeature},
    core::{AppError, Result},
    modeling::apply::ApplyRequest,
    models::Project,
};
use std::{collections::HashSet, path::Path};

fn blocked() -> AppError {
    AppError::Invalid("PLUGIN_PIN_REQUIRED".into())
}

pub(crate) fn guard(
    project: &Project,
    request: &ApplyRequest,
    profile: Option<&Path>,
) -> Result<()> {
    let old = project
        .revisions
        .iter()
        .find(|r| Some(&r.id) == project.current_revision.as_ref())
        .and_then(|r| r.program.as_deref())
        .and_then(|s| serde_json::from_str::<Document>(s).ok());
    let new = serde_json::from_str::<Document>(&request.program).ok();
    let before = old
        .as_ref()
        .map(|d| d.plugin_features.as_slice())
        .unwrap_or_default();
    let after = new
        .as_ref()
        .map(|d| d.plugin_features.as_slice())
        .unwrap_or_default();
    if before.is_empty() && after.is_empty() {
        return Ok(());
    }
    let next = new.as_ref().ok_or_else(blocked)?;
    next.validate().map_err(|_| blocked())?;
    if let Some(doc) = &old {
        doc.validate().map_err(|_| blocked())?;
    }
    let authorized = |pin: &PluginFeature| request.plugin_change.as_ref() == Some(&pin.id);
    for pin in after {
        if !authorized(pin) && !before.contains(pin) {
            return Err(blocked());
        }
    }
    let Some(current) = old.as_ref() else {
        return Ok(());
    };
    let mut registry = None;
    for pin in before {
        if authorized(pin) {
            continue;
        }
        if !after.contains(pin) {
            return Err(blocked());
        }
        if affected(current, next, pin) {
            let path = profile.ok_or_else(blocked)?;
            let store = Store::new(path.join("plugins"));
            if registry.is_none() {
                registry = Some(store.load()?);
            }
            let installed = registry
                .as_ref()
                .and_then(|r| r.plugins.get(&pin.plugin_id))
                .ok_or_else(blocked)?;
            if !installed.enabled
                || installed.active != pin.version
                || !installed
                    .versions
                    .iter()
                    .any(|v| v.version == pin.version && v.sha256 == pin.package_sha256)
                || !store
                    .version_dir(&pin.plugin_id, &pin.version)
                    .join("plugin.wasm")
                    .is_file()
            {
                return Err(blocked());
            }
        }
    }
    Ok(())
}

fn affected(before: &Document, after: &Document, pin: &PluginFeature) -> bool {
    let mut chain: HashSet<_> = pin.feature_ids.iter().map(String::as_str).collect();
    for doc in [before, after] {
        for f in &doc.features {
            if f.operation
                .dependencies()
                .iter()
                .any(|dep| chain.contains(dep))
            {
                chain.insert(&f.id);
            }
        }
    }
    for doc in [before, after] {
        for f in doc.features.iter().rev() {
            if chain.contains(f.id.as_str()) {
                chain.extend(f.operation.dependencies());
            }
        }
    }
    let features = |f: &&crate::cad_ir::Feature| chain.contains(f.id.as_str());
    let bodies = |b: &&crate::cad_ir::Body| chain.contains(b.source_feature_id.as_str());
    let mut referenced: HashSet<String> = pin.parameter_ids.iter().cloned().collect();
    for f in before.features.iter().filter(features) {
        if let Ok(value) = serde_json::to_value(&f.operation) {
            references(&value, &mut referenced);
        }
    }
    let parameter = |p: &&crate::cad_ir::Parameter| referenced.contains(&p.id);
    before
        .features
        .iter()
        .filter(features)
        .ne(after.features.iter().filter(features))
        || before
            .bodies
            .iter()
            .filter(bodies)
            .ne(after.bodies.iter().filter(bodies))
        || before
            .parameters
            .iter()
            .filter(parameter)
            .ne(after.parameters.iter().filter(parameter))
}

fn references(value: &serde_json::Value, ids: &mut HashSet<String>) {
    match value {
        serde_json::Value::Object(fields) => {
            if let Some(id) = fields.get("parameterId").and_then(|v| v.as_str()) {
                ids.insert(id.to_owned());
            }
            for child in fields.values() {
                references(child, ids);
            }
        }
        serde_json::Value::Array(items) => {
            for child in items {
                references(child, ids);
            }
        }
        _ => {}
    }
}
