use super::*;
#[test]
fn command_v1_checks_the_wire_version_and_grants_before_execution() {
    let (_temp, service) = service();
    let wasm = orbit_version(640, "1.0.0");
    let package = |version, granted| orbit_package(&wasm, version, granted);
    assert_eq!(
        service
            .prepare(&package("0.2", json!(["viewport.capture"])), Source::File)
            .unwrap_err()
            .code,
        "PLUGIN_IMPORT_FORBIDDEN"
    );
    assert_eq!(
        service
            .prepare(&package("1.0", json!([])), Source::File)
            .unwrap_err()
            .code,
        "PLUGIN_IMPORT_NOT_PERMITTED"
    );
    install(&service, &package("1.0", json!(["viewport.capture"])));
    let plan = service
        .plan(
            "orbit-test",
            PlanKind::Command,
            "record",
            &json!({}),
            &input("en"),
        )
        .unwrap();
    assert!(plan.commands.is_empty());
    assert_eq!(plan.report.capture.unwrap().width, 640);
}

fn feature_package(body: &str) -> Vec<u8> {
    feature_with_data("", body)
}

fn feature_with_data(data: &str, body: &str) -> Vec<u8> {
    let wasm = component_exporting(
        &FEATURE_WORLD.replace("0.1.0", "1.0.0"),
        "",
        data,
        "feature@1.0.0#build",
        body,
    );
    repack(
        &wat_package(&wasm),
        |m| {
            m["api"] = json!("1.0");
            m["contributes"]["features"][0]["schemaVersion"] = json!(1)
        },
        None,
    )
}

#[test]
fn v1_keeps_the_fuel_limit() {
    let dir = tempfile::tempdir().unwrap();
    let service = PluginService::new(dir.path().join("v1")).with_limits(Limits {
        fuel: 50_000_000,
        ..Limits::default()
    });
    install(&service, &feature_package("(loop br 0) i32.const 0"));
    assert_eq!(run(&service).code, "PLUGIN_FUEL_EXHAUSTED");
}

#[test]
fn v1_keeps_the_memory_limit() {
    let (_tmp, service) = service();
    install(
        &service,
        &feature_package("(drop (memory.grow (i32.const 5000))) unreachable"),
    );
    assert_eq!(run(&service).code, "PLUGIN_MEMORY_LIMIT");
}

#[test]
fn v1_expansion_and_pin_survive_serialization_together() {
    // Copy the host-issued prefix from the context into each generated ID.
    let output=json!([
        {"command":"add_feature","feature":{"id":"____________ball","name":"Ball",
            "operation":{"type":"sphere","radius":{"kind":"literal","mm":5.0}}}},
        {"command":"add_body","body":{"id":"____________body","name":"Body","sourceFeatureId":"____________ball"}}
    ]).to_string();
    let data = format!("(data (i32.const 2048) {:?})", output);
    let mut body = String::from(
        r#"
        (block $found (loop $scan
            (br_if $found (i64.eq (i64.load (local.get 4)) (i64.const 0x7869666572506469)))
            (local.set 4 (i32.add (local.get 4) (i32.const 1)))
            (br_if $scan (i32.lt_u (local.get 4) (i32.const 1800))) unreachable))"#,
    );
    for (offset, _) in output.match_indices("____________") {
        body.push_str(&format!(
            "(memory.copy (i32.const {}) (i32.add (local.get 4) (i32.const 11)) (i32.const 12))",
            2048 + offset
        ));
    }
    body.push_str(&format!(
        "(i32.store (i32.const 4100) (i32.const 2048))
        (i32.store (i32.const 4104) (i32.const {})) i32.const 4096",
        output.len()
    ));
    let (_tmp, service) = service();
    install(&service, &feature_with_data(&data, &body));
    let plan = service
        .plan(
            "wat-plugin",
            PlanKind::Feature,
            "simpleGear",
            &json!({}),
            &input("en"),
        )
        .unwrap();
    let staged = apply_commands(&empty(), "base", "next", &plan.commands).unwrap();
    let pin = plan.plugin_feature.unwrap();
    assert_eq!(pin.version, plan.version);
    assert_eq!(pin.schema_version, 1);
    assert_eq!(pin.feature_ids, [staged.features[0].id.clone()]);
    let raw = serde_json::to_string(&staged).unwrap();
    assert!(!raw.contains("pluginFeatures"));
    let saved = super::super::feature::attach(&raw, pin.clone()).unwrap();
    drop(service);
    let reopened: Document = serde_json::from_str(&saved).unwrap();
    reopened.validate().unwrap();
    assert_eq!(reopened.plugin_features, std::slice::from_ref(&pin));
    assert!(!crate::cad_ir::diff_documents(&staged, &reopened)
        .unwrap()
        .is_empty());
    assert!(super::super::feature::attach(&saved, pin.clone()).is_err());
    let mut broken = pin;
    broken.feature_ids[0] = "missing".into();
    assert!(super::super::feature::attach(&raw, broken).is_err());
}
