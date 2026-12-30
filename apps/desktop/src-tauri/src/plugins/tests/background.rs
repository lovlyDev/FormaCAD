use super::super::{background::Topic, service::Progress, snapshot::GuestRequest};
use super::*;
fn request() -> GuestRequest {
    GuestRequest {
        project_id: "demo".into(),
        revision: None,
        source: None,
        locale: "ru".into(),
        plugin_id: "wat-plugin".into(),
        version: "0.1.0".into(),
        contribution_id: "probe".into(),
        selection: None,
    }
}
fn package_for(interface: &str, export: &str, body: &str, contributes: Value) -> Vec<u8> {
    let wasm = component_exporting(
        &COMMAND_WORLD
            .replace("command", interface)
            .replace("0.1.0", "1.0.0"),
        "",
        "",
        &format!("{interface}@1.0.0#{export}"),
        body,
    );
    repack(
        &wat_package(&wasm),
        |m| {
            m["api"] = json!("1.0");
            m["permissions"] = json!([]);
            m["contributes"] = contributes;
        },
        None,
    )
}

#[test]
fn rejects_undeclared_event_topics() {
    let (_temp, service) = service();
    install(
        &service,
        &package_for(
            "events",
            "receive",
            "i32.const 4096",
            json!({"events":[{"id":"probe","topic":"project-opened"}]}),
        ),
    );
    service
        .receive(&request(), &input("en"), Topic::Open)
        .unwrap();
    assert!(service
        .receive(&request(), &input("en"), Topic::Revision)
        .is_err());
}

#[test]
fn background_job_continues_from_opaque_checkpoint() {
    let (_temp, service) = service();
    install(
        &service,
        &package_for(
            "job",
            "step",
            "(i32.store (i32.const 4100) (local.get 4))
         (i32.store (i32.const 2048) (i32.const 65))
         (i32.store (i32.const 4104) (i32.const 2048))
         (i32.store (i32.const 4108) (i32.const 1)) i32.const 4096",
            json!({"jobs":[{"id":"probe","title":"Probe"}]}),
        ),
    );
    let step = |checkpoint| {
        service
            .step(&request(), &input("ru"), &json!({}), checkpoint)
            .unwrap()
    };
    let Progress::Pending(value) = step(None) else {
        panic!("expected checkpoint")
    };
    assert_eq!(value, "A");
    assert!(matches!(step(Some(&value)), Progress::Complete(_)));
}
