use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    io::{Cursor, Read, Write},
    path::Path,
};
pub const MAX: u64 = 60 * 1024 * 1024;
type Files = Vec<(String, Vec<u8>)>;

pub fn path(name: &str) -> Result<(), String> {
    if name.len() > 200
        || name.split('/').count() > 6
        || name.split('/').any(|p| {
            p.is_empty()
                || matches!(p, "." | "..")
                || !p
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
        })
    {
        return Err(format!("Invalid archive path {name}"));
    }
    Ok(())
}
pub fn read(file: &Path, limit: u64) -> Result<Vec<u8>, String> {
    let meta = file
        .symlink_metadata()
        .map_err(|e| format!("{}: {e}", file.display()))?;
    if !meta.is_file() || meta.len() > limit {
        return Err(format!("Invalid file or size {}", file.display()));
    }
    std::fs::read(file).map_err(|e| e.to_string())
}
pub fn identity(m: &Value) -> Result<(&str, &str, &str), String> {
    let field = |k: &str| m[k].as_str().ok_or_else(|| format!("Missing {k}"));
    let (id, version, entry) = (field("id")?, field("version")?, field("entry")?);
    if !matches!(field("api")?, "0.1" | "0.2" | "1.0")
        || !(3..=64).contains(&id.len())
        || !id.split('-').all(|s| {
            !s.is_empty()
                && s.bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
        })
        || version.split('.').count() != 3
        || !version.split('.').all(|s| {
            !s.is_empty()
                && (s == "0" || !s.starts_with('0'))
                && s.bytes().all(|b| b.is_ascii_digit())
        })
        || !entry.strip_suffix(".wasm").is_some_and(|s| {
            (1..=60).contains(&s.len())
                && s.bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b"_-".contains(&b))
        })
    {
        return Err("Invalid API, id, version or entry".into());
    }
    for k in [
        "name",
        "description",
        "minAppVersion",
        "repository",
        "license",
    ] {
        field(k)?;
    }
    if !m["author"].is_object() || !m["categories"].is_array() {
        return Err("Missing author or categories".into());
    }
    Ok((id, version, entry))
}
pub fn encode(mut files: Files) -> Result<Vec<u8>, String> {
    let mut writer = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let options = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .last_modified_time(zip::DateTime::default());
    files.sort_by(|a, b| a.0.cmp(&b.0));
    for (name, data) in files {
        writer
            .start_file(name, options)
            .map_err(|e| e.to_string())?;
        writer.write_all(&data).map_err(|e| e.to_string())?;
    }
    Ok(writer.finish().map_err(|e| e.to_string())?.into_inner())
}
pub fn inspect(bytes: &[u8]) -> Result<String, String> {
    if bytes.len() > 20 * 1024 * 1024 {
        return Err("Package exceeds 20 MiB".into());
    }
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).map_err(|e| e.to_string())?;
    if zip.len() > 200 {
        return Err("Too many files".into());
    }
    let mut total = 0;
    let mut names = std::collections::HashSet::new();
    let mut paths = Vec::new();
    for i in 0..zip.len() {
        let f = zip.by_index(i).map_err(|e| e.to_string())?;
        let name = f.name().map_err(|e| e.to_string())?;
        path(&name)?;
        if !names.insert(name.to_ascii_lowercase()) || f.is_symlink() || f.size() > MAX - total {
            return Err("Duplicate, linked or oversized entry".into());
        }
        paths.push(name.into_owned());
        total += f.size();
    }
    let mut load = |name: &str, limit: u64| -> Result<Vec<u8>, String> {
        let mut data = Vec::new();
        zip.by_name(name)
            .map_err(|e| e.to_string())?
            .take(limit + 1)
            .read_to_end(&mut data)
            .map_err(|e| e.to_string())?;
        if data.len() as u64 > limit {
            return Err("Oversized file".into());
        }
        Ok(data)
    };
    let m: Value =
        serde_json::from_slice(&load("manifest.json", 256 * 1024)?).map_err(|e| e.to_string())?;
    let (id, version, entry) = identity(&m)?;
    let icon = m["icon"].as_str().filter(|s| !s.starts_with("lucide:"));
    if icon.is_some_and(|s| !paths.iter().any(|name| name == s)) {
        return Err("Missing icon".into());
    }
    for path in &paths {
        if path != "manifest.json"
            && path != entry
            && Some(path.as_str()) != icon
            && path != "icon.png"
            && !path.starts_with("assets/")
            && !(path.starts_with("locales/")
                && path.ends_with(".json")
                && path.matches('/').count() == 1)
        {
            return Err(format!("Unexpected file {path}"));
        }
    }
    crate::component::validate(&m, &load(entry, MAX)?)?;
    Ok(format!(
        "{id} {version} API {} ({} bytes, sha256 {:x})",
        m["api"],
        bytes.len(),
        Sha256::digest(bytes)
    ))
}
pub fn collect(
    path: &Path,
    prefix: &str,
    files: &mut Vec<(String, Vec<u8>)>,
) -> Result<(), String> {
    if !path.try_exists().map_err(|e| e.to_string())? {
        return Ok(());
    }
    if path.is_symlink() {
        return Err("Linked directory".into());
    }
    let entries = std::fs::read_dir(path).map_err(|e| e.to_string())?;
    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = format!("{prefix}/{}", entry.file_name().to_string_lossy());
        self::path(&name)?;
        if files.len() >= 200 {
            return Err("Too many files".into());
        }
        let kind = entry.file_type().map_err(|e| e.to_string())?;
        if kind.is_symlink() {
            return Err(format!("{name}: symbolic links are not allowed"));
        } else if kind.is_dir() {
            collect(&entry.path(), &name, files)?;
        } else {
            files.push((
                name,
                read(
                    &entry.path(),
                    MAX.saturating_sub(files.iter().map(|(_, b)| b.len() as u64).sum()),
                )?,
            ));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_paths_and_versions_are_refused() {
        for bad in ["../bad", "/abs", "a/b/c/d/e/f/g", "C:/other", "x//file"] {
            assert!(path(bad).is_err());
        }
        let mut m: Value =
            serde_json::from_str(include_str!("../../../examples/solids-v1/manifest.json"))
                .unwrap();
        assert!(identity(&m).is_ok());
        m["version"] = serde_json::json!("../out");
        assert!(identity(&m).is_err());
    }
    #[test]
    fn archives_are_reproducible() {
        let files = vec![("z".to_owned(), vec![1]), ("a".to_owned(), vec![2])];
        let mut reversed = files.clone();
        reversed.reverse();
        assert_eq!(encode(files).unwrap(), encode(reversed).unwrap());
    }
    #[test]
    fn legacy_gear_passes_inspection() {
        let bytes =
            include_bytes!("../../../examples/simple-gear/prebuilt/simple-gear-0.1.0.cadplugin");
        assert!(inspect(bytes).unwrap().starts_with("simple-gear 0.1.0"));
    }
}
