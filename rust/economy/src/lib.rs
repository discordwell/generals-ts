//! Money and what it buys: docks, dozers, supply trucks, production, doors.

mod defaultproductionexitupdate;
mod dozeraiupdate;
mod productionupdate;
mod queueproductionexitupdate;
mod railedtransportdockupdate;
mod repairdockupdate;
mod spawnbehavior;
mod spawnpointproductionexitupdate;
mod supplycenterdockupdate;
mod supplycenterproductionexitupdate;
mod supplytruckaiupdate;
mod supplywarehousecripplingbehavior;
mod supplywarehousedockupdate;
mod workeraiupdate;
pub use defaultproductionexitupdate::*;
pub use dozeraiupdate::*;
pub use productionupdate::*;
pub use queueproductionexitupdate::*;
pub use railedtransportdockupdate::*;
pub use repairdockupdate::*;
pub use spawnbehavior::*;
pub use spawnpointproductionexitupdate::*;
pub use supplycenterdockupdate::*;
pub use supplycenterproductionexitupdate::*;
pub use supplytruckaiupdate::*;
pub use supplywarehousecripplingbehavior::*;
pub use supplywarehousedockupdate::*;
pub use workeraiupdate::*;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use object::slots;
    slots::SpawnBehavior_orderSlavesDisabledUntil.fill(SpawnBehavior::orderSlavesDisabledUntil);
    slots::SpawnBehavior_orderSlavesToClearDisabled.fill(SpawnBehavior::orderSlavesToClearDisabled)
}
