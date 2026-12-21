//! Compile and resolve both wire contracts together. No runtime registration.
use wit_parser::{Resolve, WorldItem};

#[test]
fn versioned_worlds_are_disjoint_and_complete() {
    let mut resolve = Resolve::default();
    let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../docs/plugin-api/wit");
    for (path, version, count) in [
        (dir.join("formacad-plugin.wit"), "0.1.0", 5),
        (dir.join("v1"), "1.0.0", 10),
    ] {
        let (package, _) = resolve.push_path(path).unwrap();
        assert_eq!(
            resolve.packages[package].name.to_string(),
            format!("formacad:plugin@{version}")
        );
        let world = resolve.select_world(&[package], Some("plugin")).unwrap();
        let plugin = &resolve.worlds[world];
        assert_eq!(plugin.exports.len(), count);
        let mut names = Vec::new();
        for item in plugin.exports.values().chain(plugin.imports.values()) {
            let WorldItem::Interface { id, .. } = item else {
                panic!("expected an interface")
            };
            let interface = &resolve.interfaces[*id];
            assert_eq!(interface.package, Some(package));
            names.push(interface.name.as_deref().unwrap());
        }
        for name in [
            "feature",
            "command",
            "panel",
            "importer",
            "exporter",
            "model",
            "selection",
            "network",
            "viewport",
            "notifications",
            "assets",
            "storage",
            "log",
        ] {
            assert!(names.contains(&name), "{version}: {name}");
        }
        for name in ["migration", "tool", "overlay", "events", "job"] {
            assert_eq!(names.contains(&name), version == "1.0.0", "{name}");
        }
        for canonical_names in [false, true] {
            let bytes = wit_component::encode(&resolve, package, canonical_names).unwrap();
            assert!(matches!(
                wit_component::decode(&bytes).unwrap(),
                wit_component::DecodedWasm::WitPackage(..)
            ));
        }
    }
}
