use super::super::snapshot::GuestRequest;
use super::*;

#[test]
fn overlay_draw_uses_theme_and_exact_active_version() {
    let wasm = component_exporting(
        &COMMAND_WORLD
            .replace("command", "overlay")
            .replace("0.1.0", "1.0.0"),
        "",
        "",
        "overlay@1.0.0#draw",
        "(f64.store (i32.const 2072) (f64.convert_i32_u (local.get 2)))
         (f64.store (i32.const 2080) (f64.const 10))
         (i32.store (i32.const 4100) (i32.const 2048))
         (i32.store (i32.const 4104) (i32.const 1)) i32.const 4096",
    );
    let bytes = repack(
        &wat_package(&wasm),
        |m| {
            m["api"] = json!("1.0");
            m["permissions"] = json!([]);
            m["contributes"] = json!({"overlays":[{"id":"guide","title":"Guide"}]});
        },
        None,
    );
    let (_tmp, service) = service();
    install(&service, &bytes);
    let mut r = GuestRequest {
        project_id: "demo".into(),
        revision: None,
        source: None,
        locale: "ru".into(),
        plugin_id: "wat-plugin".into(),
        version: "0.1.0".into(),
        contribution_id: "guide".into(),
        selection: None,
    };
    for (light, x) in [(true, 0.), (false, 1.)] {
        let drawing = service.overlay(&r, &input("ru"), light).unwrap();
        assert_eq!(drawing.vertices, [0., 0., 0., x, 10., 0.]);
    }
    r.version = "0.2.0".into();
    assert!(service.overlay(&r, &input("ru"), true).is_err());
}
