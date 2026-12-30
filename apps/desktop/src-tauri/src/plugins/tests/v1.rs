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
    let wasm = component_exporting(
        &FEATURE_WORLD.replace("0.1.0", "1.0.0"),
        "",
        "",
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
