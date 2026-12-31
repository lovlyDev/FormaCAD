//! Versioned component names with the same bounded host operations as 0.x.
use super::super::permissions::{Permission, PermissionSet};
use super::host::{formacad::plugin::*, HostState};
use wasmtime::component::Linker;

pub mod tool;
pub const VERSION: &str = "1.0.0";
pub fn name(interface: &str) -> String {
    format!("formacad:plugin/{interface}@{VERSION}")
}
pub fn interface(name: &str) -> Option<&str> {
    name.strip_prefix("formacad:plugin/")?
        .strip_suffix("@1.0.0")
        .filter(|s| !s.is_empty() && !s.contains(['@', '/']))
}

pub fn link(linker: &mut Linker<HostState>, granted: &PermissionSet) -> wasmtime::Result<()> {
    linker.instance(&name("types"))?;
    linker.instance(&name("log"))?.func_wrap(
        "write",
        |mut s, (level, msg): (types::Level, String)| {
            log::Host::write(s.data_mut(), level, msg);
            Ok(())
        },
    )?;
    linker
        .instance(&name("assets"))?
        .func_wrap("read", |mut s, (path,): (String,)| {
            Ok((assets::Host::read(s.data_mut(), path),))
        })?;
    if granted.contains(&Permission::ModelRead) {
        linker
            .instance(&name("model"))?
            .func_wrap("document", |mut s, ()| {
                Ok((model::Host::document(s.data_mut()),))
            })?;
    }
    if granted.contains(&Permission::SelectionRead) {
        linker
            .instance(&name("selection"))?
            .func_wrap("current", |mut s, ()| {
                Ok((selection::Host::current(s.data_mut()),))
            })?;
    }
    if granted.contains(&Permission::Storage) {
        let mut instance = linker.instance(&name("storage"))?;
        instance.func_wrap("get", |mut s, (key,): (String,)| {
            Ok((storage::Host::get(s.data_mut(), key),))
        })?;
        instance.func_wrap("set", |mut s, (key, value): (String, Vec<u8>)| {
            Ok((storage::Host::set(s.data_mut(), key, value),))
        })?;
        instance.func_wrap("remove", |mut s, (key,): (String,)| {
            storage::Host::remove(s.data_mut(), key);
            Ok(())
        })?;
        instance.func_wrap("keys", |mut s, ()| Ok((storage::Host::keys(s.data_mut()),)))?;
    }
    if granted.contains(&Permission::Notifications) {
        linker.instance(&name("notifications"))?.func_wrap(
            "notify",
            |mut s, (level, msg): (types::Level, String)| {
                notifications::Host::notify(s.data_mut(), level, msg);
                Ok(())
            },
        )?;
    }
    if granted.contains(&Permission::ViewportCapture) {
        linker.instance(&name("viewport"))?.func_wrap(
            "record-orbit",
            |mut s, (spec,): (viewport::Orbit,)| {
                Ok((viewport::Host::record_orbit(s.data_mut(), spec),))
            },
        )?;
    }
    if granted.iter().any(|p| matches!(p, Permission::Network(_))) {
        linker.instance(&name("network"))?.func_wrap(
            "fetch",
            |mut s, (request,): (network::Request,)| {
                Ok((network::Host::fetch(s.data_mut(), request),))
            },
        )?;
    }
    Ok(())
}

pub fn migrate(
    store: &mut wasmtime::Store<HostState>,
    instance: &wasmtime::component::Instance,
    args: (&str, &str, &str, &str),
) -> wasmtime::Result<Result<String, super::WitError>> {
    let index = super::lookup(store, instance, "migration", "migrate")?;
    let typed = instance
        .get_typed_func::<(&str, &str, &str, &str), (Result<String, super::WitError>,)>(
            &mut *store,
            &index,
        )?;
    Ok(typed.call(store, args)?.0)
}
