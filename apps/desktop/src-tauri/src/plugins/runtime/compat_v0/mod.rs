//! Both released manifest minors link to the original component ABI.
//! Keep the context schema unchanged even for 0.2 viewport components.
pub const CONTEXT_API: &str = "0.1";

pub fn supports(version: (u64, u64)) -> bool {
    matches!(version, (0, 1) | (0, 2))
}

/// WIT package all host imports and plugin exports must belong to. The
/// package version stays 0.1.0 across additive plugin-api minors so that
/// existing components keep linking; see `docs/plugin-api/wit`.
pub const WIT_PACKAGE: &str = "formacad:plugin";
pub const WIT_VERSION: &str = "0.1.0";

/// First plugin-api minor that provides an interface; older ones are 0.1.
pub fn interface_since(interface: &str) -> (u64, u64) {
    match interface {
        "viewport" => (0, 2),
        _ => (0, 1),
    }
}

/// Interface name inside the contract: `formacad:plugin/model@0.1.0` → `model`.
pub fn contract_interface(name: &str) -> Option<&str> {
    name.strip_prefix(WIT_PACKAGE)?
        .strip_prefix('/')?
        .strip_suffix(WIT_VERSION)?
        .strip_suffix('@')
        .filter(|name| !name.is_empty() && !name.contains(['/', '@']))
}

pub fn export_name(interface: &str) -> String {
    format!("{WIT_PACKAGE}/{interface}@{WIT_VERSION}")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn legacy_names_and_minors_are_closed() {
        assert_eq!(interface_since("viewport"), (0, 2));
        assert_eq!(interface_since("model"), (0, 1));
        for v in [(0, 0), (0, 3), (1, 0)] {
            assert!(!supports(v));
        }
        for bad in [
            "formacad:plugin/model@1.0.0",
            "formacad:plugin/model@0.1.0@0.1.0",
            "formacad:plugin/@0.1.0",
            "formacad:plugin/sub/model@0.1.0",
        ] {
            assert!(contract_interface(bad).is_none());
        }
    }
}
