use super::*;
#[path = "../../../../../../plugins/sdk/rust/mod.rs"]
mod feature_sdk;

#[test]
fn three_language_catalog_builds_valid_cad_ir() {
    use feature_sdk::Length::{Input, Mm};
    let spec = feature_sdk::catalog(&[
        ("ball", feature_sdk::sphere("Шар", Input("radius"))),
        (
            "pin",
            feature_sdk::cylinder("Pin", Mm(2.5), Input("height")),
        ),
        (
            "plate",
            feature_sdk::block("Plate", Mm(10.), Mm(8.), Mm(2.)),
        ),
    ])
    .unwrap();
    let fixture: Value = serde_json::from_str(include_str!(
        "../../../../../../plugins/sdk/tests/catalog.json"
    ))
    .unwrap();
    assert_eq!(spec, fixture);
    let ctx = json!({"api":"1.0","idPrefix":"p123_"});
    for id in ["ball", "pin", "plate"] {
        let commands =
            feature_sdk::build(&spec, id, &json!({"radius":3.0,"height":10.0}), &ctx).unwrap();
        let commands: Vec<crate::cad_ir::Command> = serde_json::from_value(commands).unwrap();
        let doc = apply_commands(&empty(), "base", "next", &commands).unwrap();
        assert_eq!(doc.bodies[0].source_feature_id, "p123_solid");
    }
    assert!(feature_sdk::build(&spec, "ball", &json!({"radius":0}), &ctx).is_err());
    assert!(feature_sdk::build(&spec, "ball", &json!({}), &ctx).is_err());
    assert!(feature_sdk::catalog(&[("bad", feature_sdk::sphere("Ball", Mm(f64::NAN)))]).is_err());

    let example: Value = serde_json::from_str(include_str!(
        "../../../../../../plugins/examples/solids-v1/catalog.json"
    ))
    .unwrap();
    assert_eq!(example, spec);
    let manifest = include_bytes!("../../../../../../plugins/examples/solids-v1/manifest.json");
    super::super::manifest::parse(manifest, super::super::service::APP_VERSION).unwrap();
    let package = if let Some(path) = std::env::var_os("FORMA_SDK_PACKAGE") {
        Some(std::fs::read(path).unwrap())
    } else if let Some(path) = std::env::var_os("FORMA_SDK_WASM") {
        let module = std::fs::read(path).unwrap();
        let component = wit_component::ComponentEncoder::default()
            .module(&module)
            .unwrap()
            .validate(true)
            .encode()
            .unwrap();
        Some(zip(&[
            ("manifest.json", manifest),
            ("plugin.wasm", &component),
        ]))
    } else {
        None
    };
    if let Some(package) = package {
        let (_tmp, service) = service();
        install(&service, &package);
        for id in ["ball", "pin", "plate"] {
            let plan = service
                .plan(
                    "basic-solids",
                    PlanKind::Feature,
                    id,
                    &json!({}),
                    &input("en"),
                )
                .unwrap();
            let doc = apply_commands(&empty(), "base", "next", &plan.commands).unwrap();
            assert_eq!(doc.bodies.len(), 1);
            assert_eq!(plan.plugin_feature.unwrap().contribution_id, id);
        }
    }
}
