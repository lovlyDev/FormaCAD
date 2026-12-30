use std::path::Path;
pub fn init(dir: &Path) -> Result<(), String> {
    std::fs::create_dir(dir).map_err(|e| format!("{}: {e}", dir.display()))?;
    std::fs::create_dir(dir.join("locales")).map_err(|e| e.to_string())?;
    for (name, data) in [
        (
            "manifest.json",
            include_str!("../../../examples/solids-v1/manifest.json"),
        ),
        (
            "catalog.json",
            include_str!("../../../examples/solids-v1/catalog.json"),
        ),
        (
            "locales/en.json",
            include_str!("../../../examples/solids-v1/locales/en.json"),
        ),
        (
            "locales/ru.json",
            include_str!("../../../examples/solids-v1/locales/ru.json"),
        ),
    ] {
        std::fs::write(dir.join(name), data).map_err(|e| e.to_string())?;
    }
    println!(
        "Created {}. Set your id, repository and author in manifest.json.",
        dir.display()
    );
    Ok(())
}
