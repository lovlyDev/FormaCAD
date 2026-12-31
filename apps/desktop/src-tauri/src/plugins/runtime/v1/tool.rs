use super::super::{lookup, WitError};
use super::HostState;
use wasmtime::{
    component::{ComponentType, Instance, Lower},
    Store,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Deserialize, ComponentType, Lower)]
#[component(enum)]
#[repr(u8)]
#[serde(rename_all = "lowercase")]
pub enum Phase {
    #[component(name = "begin")]
    Begin,
    #[component(name = "update")]
    Update,
    #[component(name = "confirm")]
    Confirm,
    #[component(name = "cancel")]
    Cancel,
}

pub fn handle(
    store: &mut Store<HostState>,
    instance: &Instance,
    args: (&str, Phase, &str, &str),
) -> wasmtime::Result<Result<String, WitError>> {
    let index = lookup(store, instance, "tool", "handle")?;
    let typed = instance.get_typed_func::<(&str, Phase, &str, &str), (Result<String, WitError>,)>(
        &mut *store,
        &index,
    )?;
    Ok(typed.call(store, args)?.0)
}
