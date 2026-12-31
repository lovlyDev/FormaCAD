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

fn ball_package() -> Vec<u8> {
    ball_version(false)
}
fn ball_version(migrate: bool) -> Vec<u8> {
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
    if !migrate {
        return feature_with_data(&data, &body);
    }
    let world = FEATURE_WORLD
        .replace("0.1.0", "1.0.0")
        .replace(" }", " export formacad:plugin/migration@1.0.0; }");
    let migration = r#"
    (data (i32.const 5000) "{}")
    (func (export "formacad:plugin/migration@1.0.0#migrate")
       (param i32 i32 i32 i32 i32 i32 i32 i32) (result i32)
       (i32.store (i32.const 4100) (i32.const 5000))
       (i32.store (i32.const 4104) (i32.const 2))
       i32.const 4096)
    (func (export "cabi_post_formacad:plugin/migration@1.0.0#migrate") (param i32))"#;
    let wasm = component_exporting(
        &world,
        "",
        &(data + migration),
        "feature@1.0.0#build",
        &body,
    );
    repack(
        &wat_package(&wasm),
        |m| {
            m["version"] = json!("1.2.0");
            m["api"] = json!("1.0");
            m["contributes"]["features"][0]["schemaVersion"] = json!(2);
            m["contributes"]["features"][0]["migration"] = json!(true);
        },
        None,
    )
}
#[test]
fn v1_expansion_and_pin_survive_serialization_together() {
    let (_tmp, service) = service();
    install(&service, &ball_package());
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

#[test]
fn explicit_upgrade_preserves_old_revision_and_requires_stable_ids() {
    use super::super::{feature, persistence, service::Upgrade};
    let (tmp, service) = service();
    let package = ball_package();
    install(&service, &package);
    let first = service
        .plan(
            "wat-plugin",
            PlanKind::Feature,
            "simpleGear",
            &json!({}),
            &input("en"),
        )
        .unwrap();
    let staged = apply_commands(&empty(), "base", "next", &first.commands).unwrap();
    let pin = first.plugin_feature.unwrap();
    let raw = feature::attach(&serde_json::to_string(&staged).unwrap(), pin.clone()).unwrap();
    let current: Document = serde_json::from_str(&raw).unwrap();
    let project:crate::models::Project=serde_json::from_value(json!({
        "schemaVersion":1,"id":"33333333-3333-4333-8333-333333333333",
        "name":"Test","units":"mm","agent":"codex","pinned":false,
        "createdAt":"2026-10-01T00:00:00Z","updatedAt":"2026-10-01T00:00:00Z",
        "currentRevision":"next","messages":[],"exports":[],"files":[],
        "revisions":[{"id":"next","parent":null,"createdAt":"2026-10-01T00:00:00Z",
            "prompt":"old","program":raw,
            "parameters":{"kind":"box","width":40,"depth":20,"height":10,"thickness":2,"holeDiameter":0,"holes":0}}]
    })).unwrap();
    let mut modified = current.clone();
    modified.features[0].name = "Changed".into();
    let request = crate::modeling::apply::ApplyRequest::new(
        project.id.clone(),
        serde_json::to_string(&modified).unwrap(),
        "Edit".into(),
        Some("next".into()),
    );
    assert!(persistence::guard(&project, &request, None).is_err());
    persistence::guard(&project, &request, Some(tmp.path())).unwrap();
    let ctx = CallInput {
        revision_id: Some("next".into()),
        document: Some(raw.clone()),
        ..input("en")
    };
    let upgrade = Upgrade {
        operation_id: pin.id.clone(),
        target_version: "1.2.0".into(),
    };
    assert!(service
        .upgrade("wat-plugin", "simpleGear", &upgrade, &ctx)
        .is_err());
    install(&service, &ball_version(true));
    assert!(persistence::guard(&project, &request, Some(tmp.path())).is_err());
    let plan = service
        .upgrade("wat-plugin", "simpleGear", &upgrade, &ctx)
        .unwrap();
    let updated = apply_commands(&current, "next", "upgraded", &plan.commands).unwrap();
    assert_eq!(updated.plugin_features[0].version, "1.2.0");
    assert_eq!(updated.plugin_features[0].schema_version, 2);
    assert_eq!(updated.features, current.features);
    assert_eq!(current.plugin_features[0], pin);
    assert_eq!(project.revisions[0].program.as_ref(), Some(&raw));
    assert!(apply_commands(&current, "stale", "upgraded", &plan.commands).is_err());
}
