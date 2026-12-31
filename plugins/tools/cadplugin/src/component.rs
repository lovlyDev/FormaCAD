/// Already a component (layer 1) → keep; core module with wit-bindgen
/// metadata → encode as a component. Unused world imports are dropped by the
/// encoder, so the component imports only what the plugin really calls.
pub fn componentize(module: &[u8]) -> Result<Vec<u8>, String> {
    if module.starts_with(b"\0asm\x0d\0\x01\0") {
        return Ok(module.to_vec());
    }
    wit_component::ComponentEncoder::default()
        .module(module)
        .and_then(|encoder| encoder.validate(true).encode())
        .map_err(|e| format!("componentize: {e:#}"))
}

use serde_json::Value;
pub fn validate(m: &Value, wasm: &[u8]) -> Result<(), String> {
    let wit_component::DecodedWasm::Component(resolve, world) =
        wit_component::decode(wasm).map_err(|e| format!("Invalid component: {e:#}"))?
    else {
        return Err("Expected a WASM component".into());
    };
    let world = &resolve.worlds[world];
    let version = if m["api"] == "1.0" { "1.0.0" } else { "0.1.0" };
    let name = |interface: &str| format!("formacad:plugin/{interface}@{version}");
    let perms = m["permissions"].as_array().ok_or("Missing permissions")?;
    let require = |p: &str| {
        if perms.iter().any(|v| {
            v == p || (p == "network" && v.as_str().is_some_and(|s| s.starts_with("network:")))
        }) {
            Ok(())
        } else {
            Err(format!("Missing permission {p}"))
        }
    };
    for k in world.imports.keys() {
        let full = resolve.name_world_key(k);
        let suffix = format!("@{version}");
        let interface = full
            .strip_prefix("formacad:plugin/")
            .and_then(|v| v.strip_suffix(&suffix))
            .ok_or_else(|| format!("Unexpected import {full}"))?;
        match interface {
            "types" | "log" | "assets" => {}
            "model" => require("model.read")?,
            "selection" => require("selection.read")?,
            "viewport" if m["api"] != "0.1" => require("viewport.capture")?,
            "notifications" | "storage" | "network" => require(interface)?,
            _ => return Err(format!("Unsupported import {full}")),
        }
    }
    let exported: Vec<_> = world
        .exports
        .keys()
        .map(|k| resolve.name_world_key(k))
        .collect();
    let c = m["contributes"]
        .as_object()
        .ok_or("Missing contributions")?;
    let check = |interface: &str| {
        if exported.contains(&name(interface)) {
            Ok(())
        } else {
            Err(format!("Missing export {}", name(interface)))
        }
    };
    for (key, list) in c {
        if key == "settings" {
            continue;
        }
        let items = list.as_array().ok_or("Expected contribution list")?;
        if items.is_empty() {
            continue;
        }
        let interface = match key.as_str() {
            "features" => {
                require("model.write")?;
                "feature"
            }
            "commands" => "command",
            "panels" => "panel",
            "importers" => {
                require("file.import")?;
                "importer"
            }
            "exporters" => {
                require("file.export")?;
                require("model.read")?;
                "exporter"
            }
            "events" if version == "1.0.0" => "events",
            "overlays" | "tools" | "jobs" if version == "1.0.0" => key.trim_end_matches('s'),
            _ => return Err(format!("Unexpected contribution {key}")),
        };
        check(interface)?;
        let mut ids = std::collections::HashSet::new();
        for item in items {
            let id = item["id"].as_str().ok_or("Missing contribution ID")?;
            if !ids.insert(id) {
                return Err(format!("Duplicate {key} id {id}"));
            }
            if key == "features" && version == "1.0.0" {
                if !matches!(item["schemaVersion"].as_u64(), Some(1..=65535)) {
                    return Err("Expected schemaVersion from 1 to 65535".into());
                }
                if item["migration"] == true {
                    check("migration")?;
                }
            }
            if key == "events" && item["topic"] == "selection-changed" {
                require("selection.read")?;
            }
        }
    }
    Ok(())
}
