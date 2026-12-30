//! FormaCAD feature SDK. Include this module alongside serde_json and wit-bindgen.
use serde_json::{json, Value};

pub enum Length<'a> {
    Mm(f64),
    Input(&'a str),
}
impl Length<'_> {
    fn value(self) -> Value {
        match self {
            Self::Mm(mm) => json!(mm),
            Self::Input(key) => json!({"input":key}),
        }
    }
}

pub fn sphere(name: &str, radius: Length) -> Value {
    json!({"shape":"sphere","name":name,"radius":radius.value()})
}
pub fn cylinder(name: &str, radius: Length, height: Length) -> Value {
    json!({"shape":"cylinder","name":name,"radius":radius.value(),"height":height.value()})
}
pub fn block(name: &str, width: Length, depth: Length, height: Length) -> Value {
    json!({"shape":"block","name":name,"width":width.value(),"depth":depth.value(),"height":height.value()})
}

pub fn catalog(entries: &[(&str, Value)]) -> Result<Value, String> {
    let mut features = serde_json::Map::new();
    for (id, shape) in entries {
        if !key(id) || features.insert(id.to_string(), shape.clone()).is_some() {
            return Err("Invalid feature ID".into());
        }
    }
    let spec = json!({"api":"1.0","features":features});
    validate(&spec)?;
    Ok(spec)
}
fn key(id: &str) -> bool {
    id.as_bytes().first().is_some_and(u8::is_ascii_lowercase)
        && id.len() <= 41
        && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_')
}
fn positive(v: &Value) -> bool {
    v.as_f64().is_some_and(|n| n > 0.0 && n <= 10000.0)
}
fn fields(shape: &Value) -> Result<&'static [&'static str], String> {
    match shape["shape"].as_str() {
        Some("sphere") => Ok(&["radius"]),
        Some("cylinder") => Ok(&["radius", "height"]),
        Some("block") => Ok(&["width", "depth", "height"]),
        _ => Err("Unknown solid".into()),
    }
}
pub fn validate(spec: &Value) -> Result<(), String> {
    let features = spec["features"].as_object().ok_or("Missing features")?;
    if spec["api"] != "1.0"
        || spec.as_object().map(|m| m.len()) != Some(2)
        || features.is_empty()
        || features.len() > 32
    {
        return Err("Invalid feature catalog".into());
    }
    for (id, shape) in features {
        let dims = fields(shape)?;
        let name = shape["name"].as_str().ok_or("Missing name")?;
        if !key(id)
            || name.trim().is_empty()
            || name.chars().count() > 80
            || name.chars().any(char::is_control)
            || shape.as_object().map(|m| m.len()) != Some(dims.len() + 2)
        {
            return Err("Invalid feature definition".into());
        }
        for field in dims {
            let d = &shape[*field];
            if !(positive(d)
                || (d.as_object().is_some_and(|m| m.len() == 1)
                    && d["input"].as_str().is_some_and(key)))
            {
                return Err(format!("Invalid length {field}"));
            }
        }
    }
    Ok(())
}

pub fn build(spec: &Value, id: &str, params: &Value, context: &Value) -> Result<Value, String> {
    validate(spec)?;
    let prefix = context["idPrefix"].as_str().ok_or("Missing ID prefix")?;
    if context["api"] != "1.0"
        || !params.is_object()
        || prefix.is_empty()
        || prefix.len() > 64
        || !prefix
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-')
    {
        return Err("Invalid call context".into());
    }
    let shape = &spec["features"][id];
    let length = |field: &str| -> Result<Value, String> {
        let value = &shape[field];
        let value = value["input"].as_str().map_or(value, |k| &params[k]);
        if !positive(value) {
            return Err(format!("Invalid length {field}"));
        }
        Ok(json!({"kind":"literal","mm":value}))
    };
    let name = &shape["name"];
    let profile = format!("{prefix}profile");
    let solid = format!("{prefix}solid");
    let add = |id: &str, operation: Value| json!({"command":"add_feature","feature":{"id":id,"name":name,"operation":operation}});
    let mut commands = Vec::new();
    let op = match shape["shape"].as_str() {
        Some("sphere") => json!({"type":"sphere","radius":length("radius")?}),
        Some(kind @ ("block" | "cylinder")) => {
            let sketch = if kind == "block" {
                json!({"type":"rectangle","width":length("width")?,"depth":length("depth")?})
            } else {
                json!({"type":"circle","radius":length("radius")?})
            };
            commands.push(add(&profile, sketch));
            json!({"type":"extrude","sketchId":profile,"distance":length("height")?})
        }
        _ => return Err("Unknown feature".into()),
    };
    commands.push(add(&solid, op));
    commands.push(json!({"command":"add_body","body":{"id":format!("{prefix}body"),"name":name,"sourceFeatureId":solid}}));
    Ok(Value::Array(commands))
}
