//! FormaCAD plugin development CLI. Never installs or executes the package.
mod archive;
mod component;
mod scaffold;
use std::{io::Write, path::PathBuf};
const HELP:&str="cadplugin init --dir <new directory> | inspect <archive> | check|pack --manifest <file> --wasm <file> [--dir <project>] [--out <dir>]";
fn main() {
    if let Err(error) = run(std::env::args().skip(1).collect()) {
        eprintln!("cadplugin: {error}");
        std::process::exit(1);
    }
}

fn run(args: Vec<String>) -> Result<(), String> {
    let mut args = args.into_iter();
    let command = args.next().ok_or(HELP)?;
    match command.as_str() {
        "--help" | "help" | "-h" => {
            println!("{HELP}");
            return Ok(());
        }
        "inspect" if args.len() == 1 => {
            let file = PathBuf::from(args.next().unwrap());
            println!(
                "{}",
                archive::inspect(&archive::read(&file, 20 * 1024 * 1024)?)?
            );
            return Ok(());
        }
        "init" if args.len() == 2 && args.next().as_deref() == Some("--dir") => {
            return scaffold::init(&PathBuf::from(args.next().unwrap()))
        }
        "pack" | "check" => {}
        _ => return Err(HELP.into()),
    }
    let (mut manifest, mut wasm, mut dir, mut out) =
        (None, None, PathBuf::from("."), PathBuf::from("dist"));
    while let Some(flag) = args.next() {
        let value = args.next().ok_or(format!("{flag} needs a value"))?;
        match flag.as_str() {
            "--manifest" => manifest = Some(PathBuf::from(value)),
            "--wasm" => wasm = Some(PathBuf::from(value)),
            "--dir" => dir = PathBuf::from(value),
            "--out" => out = PathBuf::from(value),
            _ => return Err(format!("unknown option {flag}")),
        }
    }
    let manifest_path = manifest.ok_or("--manifest is required")?;

    let bytes = archive::read(&manifest_path, 256 * 1024)?;
    let m: serde_json::Value = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
    let (id, version, entry) = archive::identity(&m)?;
    let wasm = component::componentize(&archive::read(
        &wasm.ok_or("--wasm is required")?,
        archive::MAX,
    )?)?;
    let mut files = vec![("manifest.json".into(), bytes), (entry.into(), wasm)];
    if let Some(icon) = m["icon"].as_str().filter(|s| !s.starts_with("lucide:")) {
        archive::path(icon)?;
        if !icon.ends_with(".png") {
            return Err("Expected PNG icon".into());
        }
        let file = dir.join(icon);
        if !file
            .canonicalize()
            .map_err(|e| e.to_string())?
            .starts_with(dir.canonicalize().map_err(|e| e.to_string())?)
        {
            return Err("Icon outside project".into());
        }
        if !icon.starts_with("assets/") {
            files.push((icon.into(), archive::read(&file, archive::MAX)?));
        }
    }
    for folder in ["locales", "assets"] {
        archive::collect(&dir.join(folder), folder, &mut files)?;
    }
    if files.len() > 200
        || files.iter().map(|(_, data)| data.len() as u64).sum::<u64>() > archive::MAX
    {
        return Err("Package exceeds the uncompressed size or file count limit".into());
    }
    let archive = archive::encode(files)?;
    println!("{}", archive::inspect(&archive)?);
    if command == "check" {
        return Ok(());
    }
    std::fs::create_dir_all(&out).map_err(|e| e.to_string())?;
    let target = out.join(format!("{id}-{version}.cadplugin"));
    let mut file =
        std::fs::File::create_new(&target).map_err(|e| format!("{}: {e}", target.display()))?;
    file.write_all(&archive).map_err(|e| e.to_string())?;
    println!("{}", target.display());
    Ok(())
}
