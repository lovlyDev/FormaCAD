use super::super::runtime::v1::tool::Phase;
use super::*;

#[test]
fn tool_only_returns_commands_on_confirmation() {
    let output =
        json!({"commands":[{"command":"rename_feature","featureId":"ball","name":"Changed"}]})
            .to_string();
    let wasm = component_exporting(
        &COMMAND_WORLD
            .replace("command", "tool")
            .replace("0.1.0", "1.0.0"),
        "",
        &format!("(data (i32.const 2048) {:?})", output),
        "tool@1.0.0#handle",
        &format!(
            "(i32.store (i32.const 4100) (i32.const 2048))
        (i32.store (i32.const 4104) (i32.const {})) i32.const 4096",
            output.len()
        ),
    );
    let bytes = repack(
        &wat_package(&wasm),
        |m| {
            m["api"] = json!("1.0");
            m["contributes"] = json!({"tools":[{"id":"rename","title":"Rename","params":[]} ]});
        },
        None,
    );
    let (_tmp, service) = service();
    install(&service, &bytes);
    let plan = |phase| {
        service.plan(
            "wat-plugin",
            PlanKind::Tool(phase),
            "rename",
            &json!({}),
            &input("en"),
        )
    };
    for phase in [Phase::Begin, Phase::Update, Phase::Cancel] {
        assert_eq!(plan(phase).unwrap_err().code, "PLUGIN_OUTPUT_INVALID");
    }
    assert_eq!(plan(Phase::Confirm).unwrap().commands.len(), 1);
}
