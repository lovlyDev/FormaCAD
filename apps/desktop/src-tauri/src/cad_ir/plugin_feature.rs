//! Persistent ownership of an expansion into standard, worker-readable CAD operations.
use super::{Document, ErrorCode, Feature, Result, ValidationError};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, HashMap, HashSet};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PluginFeature {
    pub id: String,
    pub plugin_id: String,
    pub version: String,
    pub package_sha256: String,
    pub contribution_id: String,
    pub schema_version: u16,
    pub params: serde_json::Map<String, serde_json::Value>,
    pub feature_ids: Vec<String>,
    pub parameter_ids: Vec<String>,
    pub dependencies: Vec<String>,
}

pub fn dependencies(features: &[&Feature]) -> Vec<String> {
    let owned: HashSet<_> = features.iter().map(|f| f.id.as_str()).collect();
    features
        .iter()
        .flat_map(|f| f.operation.dependencies())
        .filter(|id| !owned.contains(id))
        .collect::<BTreeSet<_>>()
        .into_iter()
        .map(str::to_owned)
        .collect()
}

pub(super) fn validate(document: &Document) -> Result<()> {
    if document.plugin_features.is_empty() {
        return Ok(());
    }
    let features: HashMap<_, _> = document.features.iter().map(|f| (&f.id, f)).collect();
    let parameters: HashSet<_> = document.parameters.iter().map(|p| &p.id).collect();
    let mut claimed = HashSet::new();
    for pin in &document.plugin_features {
        let invalid = || ValidationError::new(ErrorCode::InvalidDocument, Some(pin.id.clone()));
        if !(3..=64).contains(&pin.plugin_id.len())
            || !pin.plugin_id.split('-').all(|part| {
                !part.is_empty()
                    && part
                        .bytes()
                        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
            })
            || pin.version.len() > 256
            || semver::Version::parse(&pin.version).is_err()
            || pin.package_sha256.len() != 64
            || !pin.package_sha256.bytes().all(|b| b.is_ascii_hexdigit())
            || pin.contribution_id.len() > 41
            || !pin
                .contribution_id
                .as_bytes()
                .first()
                .is_some_and(u8::is_ascii_lowercase)
            || !pin
                .contribution_id
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'_')
            || pin.schema_version == 0
            || pin.feature_ids.is_empty()
            || pin.params.len() > 256
            || serde_json::to_vec(&pin.params).map_or(true, |v| v.len() > 256 * 1024)
        {
            return Err(invalid());
        }
        let mut owned = Vec::new();
        for id in &pin.feature_ids {
            if !claimed.insert(id) {
                return Err(invalid());
            }
            owned.push(*features.get(id).ok_or_else(invalid)?);
        }
        if pin
            .parameter_ids
            .iter()
            .any(|id| !parameters.contains(id) || !claimed.insert(id))
            || dependencies(&owned) != pin.dependencies
        {
            return Err(invalid());
        }
    }
    Ok(())
}
