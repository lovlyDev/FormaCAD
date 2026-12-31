//! WASM adapter for feature catalogs. Build using build_feature.py.
wit_bindgen::generate!({
    path: ["contract","wit"],
    world: "sdk:features/guest",
    generate_all,
});
use exports::formacad::plugin::feature::Guest;
use formacad::plugin::types::PluginError;
use serde_json::Value;
pub mod sdk;

struct Plugin;
fn parse(raw: &str) -> Result<Value, PluginError> {
    serde_json::from_str(raw).map_err(|error| PluginError {
        code: "INVALID_JSON".into(),
        message: error.to_string(),
    })
}
impl Guest for Plugin {
    fn build(id: String, params: String, context: String) -> Result<String, PluginError> {
        let spec = parse(include_str!("catalog.json"))?;
        sdk::build(&spec, &id, &parse(&params)?, &parse(&context)?)
            .map(|commands| commands.to_string())
            .map_err(|message| PluginError {
                code: "INVALID_FEATURE".into(),
                message,
            })
    }
}
export!(Plugin);
