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

    if let Some(path) = std::env::var_os("FORMA_SDK_WASM") {
        let module = std::fs::read(path).unwrap();
        let component = wit_component::ComponentEncoder::default()
            .module(&module)
            .unwrap()
            .validate(true)
            .encode()
            .unwrap();
        let package = repack(
            &wat_package(&component),
            |m| {
                m["api"] = json!("1.0");
                m["contributes"] = json!({"features":[
                    {"id":"ball","title":"Ball","schemaVersion":1,"params":[{"key":"radius","label":"Radius","type":"length","default":4}]},
                    {"id":"pin","title":"Pin","schemaVersion":1,"params":[{"key":"height","label":"Height","type":"length","default":8}]},
                    {"id":"plate","title":"Plate","schemaVersion":1,"params":[]}
                ]});
            },
            None,
        );
        let (_tmp, service) = service();
        install(&service, &package);
        for id in ["ball", "pin", "plate"] {
            let plan = service
                .plan(
                    "wat-plugin",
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
