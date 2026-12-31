use std::sync::OnceLock;
pub(super) fn validator() -> &'static jsonschema::Validator {
    static VALIDATOR: OnceLock<jsonschema::Validator> = OnceLock::new();
    VALIDATOR.get_or_init(|| {
        let schema = serde_json::from_str(include_str!(
            "../../../../../../docs/schemas/plugin-manifest-v1.schema.json"
        ))
        .expect("v1 schema JSON");
        jsonschema::validator_for(&schema).expect("v1 schema compiles")
    })
}
#[cfg(test)]
mod tests {
    use super::super::parse;
    use serde_json::{json, Value};
    const EXAMPLE: &str =
        include_str!("../../../../../../docs/schemas/plugin-manifest-v1.example.json");
    #[test]
    fn v1_contributions_are_versioned_and_bounded() {
        let m = parse(EXAMPLE.as_bytes(), "2.0.0").unwrap();
        assert_eq!(m.contributes.features[0].schema_version, Some(1));
        assert_eq!(m.contributes.tools[0].id, "place");
        let value: Value = serde_json::from_str(EXAMPLE).unwrap();
        let reject = |v: Value| parse(v.to_string().as_bytes(), "2.0.0").unwrap_err().code;
        for (ptr, bad) in [
            ("/api", json!("0.2")),
            ("/contributes/features/0/schemaVersion", json!(0)),
            ("/contributes/events/0/topic", json!("unknown")),
            (
                "/contributes/jobs",
                Value::Array(vec![json!({"id":"x","title":"Job"}); 17]),
            ),
        ] {
            let mut v = value.clone();
            *v.pointer_mut(ptr).unwrap() = bad;
            assert_eq!(reject(v), "PLUGIN_MANIFEST_INVALID");
        }
        let mut v = value.clone();
        v["contributes"]["tools"] = json!([{"id":"a","title":"A"},{"id":"a","title":"B"}]);
        assert_eq!(reject(v), "PLUGIN_MANIFEST_INVALID");
        let mut v = value;
        v["permissions"] = json!(["model.write"]);
        assert_eq!(reject(v), "PLUGIN_PERMISSION_MISSING");
    }
}
