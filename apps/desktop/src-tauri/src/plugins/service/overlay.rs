use super::super::{
    overlay::{color, Drawing},
    snapshot::GuestRequest,
};
use super::*;
use wasmtime::component::{ComponentType, Lift, Lower};

#[derive(Clone, Copy, ComponentType, Lower)]
#[component(enum)]
#[repr(u8)]
enum Theme {
    #[component(name = "light")]
    Light,
    #[component(name = "dark")]
    Dark,
}
#[derive(Clone, Copy, ComponentType, Lift)]
#[component(record)]
struct Point {
    x: f64,
    y: f64,
    z: f64,
}
#[derive(Clone, Copy, ComponentType, Lift)]
#[component(record)]
struct Segment {
    start: Point,
    end: Point,
}

fn vertices(lines: Vec<Segment>) -> Option<Vec<f32>> {
    if lines.len() > 4096 {
        return None;
    }
    let mut data = Vec::with_capacity(lines.len() * 6);
    for line in lines {
        for p in [line.start, line.end] {
            for n in [p.x, p.y, p.z] {
                if !n.is_finite() || n.abs() > 1_000_000.0 {
                    return None;
                }
                data.push(n as f32);
            }
        }
    }
    Some(data)
}
impl PluginService {
    pub fn overlay(&self, r: &GuestRequest, input: &CallInput, light: bool) -> Result<Drawing> {
        let id = &r.plugin_id;
        let (installed, manifest, granted) = self.loaded(id)?;
        if manifest.api != "1.0"
            || installed.active != r.version
            || !manifest
                .contributes
                .overlays
                .iter()
                .any(|c| c.id == r.contribution_id)
        {
            return Err(PluginError::host(
                "PLUGIN_CONTRIBUTION_MISSING",
                "Unknown overlay",
            ));
        }
        let context = Self::context(&manifest, &installed, input, "");
        let setup = self.setup(&installed, &manifest, granted, input);
        let suffix = if light { "light" } else { "dark" };
        let path = setup.package_dir.join(format!(
            "assets/overlays/{}.{suffix}.wgsl",
            r.contribution_id
        ));
        let color = if path.is_file() {
            if path.metadata()?.len() > 256 {
                return Err(output_invalid(id, "Invalid overlay color".into()));
            }
            Some(
                color(&std::fs::read(path)?)
                    .ok_or_else(|| output_invalid(id, "Invalid overlay color".into()))?,
            )
        } else {
            None
        };
        type DrawResult = std::result::Result<Vec<Segment>, runtime::WitError>;
        let theme = if light { Theme::Light } else { Theme::Dark };
        let (lines, _) = self.runtime().call(setup, |store, instance| {
            let index = runtime::lookup(store, instance, "overlay", "draw")?;
            let typed = instance
                .get_typed_func::<(&str, Theme, &str), (DrawResult,)>(&mut *store, &index)?;
            Ok(typed.call(store, (&r.contribution_id, theme, &context))?.0)
        })?;
        let vertices =
            vertices(lines).ok_or_else(|| output_invalid(id, "Invalid overlay geometry".into()))?;
        Ok(Drawing { vertices, color })
    }
}
#[test]
fn overlay_geometry_is_bounded() {
    let p = Point {
        x: 1.,
        y: 2.,
        z: 3.,
    };
    let line = Segment { start: p, end: p };
    assert_eq!(vertices(vec![line]).unwrap(), [1., 2., 3., 1., 2., 3.]);
    assert!(vertices(vec![line; 4097]).is_none());
    assert!(vertices(vec![Segment {
        start: Point { x: f64::NAN, ..p },
        end: p
    }])
    .is_none());
}
