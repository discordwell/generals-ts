//! What flies: jets and their airfields, helicopters with ropes, deliveries, the gunship, and the wave.

mod chinookaiupdate;
mod deliverpayloadaiupdate;
mod flightdeckbehavior;
mod floatupdate;
mod jetaiupdate;
mod parkingplacebehavior;
mod spectregunshipdeploymentupdate;
mod spectregunshipupdate;
mod waveguideupdate;
pub use chinookaiupdate::*;
pub use deliverpayloadaiupdate::*;
pub use flightdeckbehavior::*;
pub use floatupdate::*;
pub use jetaiupdate::*;
pub use parkingplacebehavior::*;
pub use spectregunshipdeploymentupdate::*;
pub use spectregunshipupdate::*;
pub use waveguideupdate::*;

/// What others call of this crate who lie below it
pub fn fill() {
    use object::{Object, ParkingPlaceBehaviorInterface, slots};
    slots::ParkingPlaceBehavior_hasReservedSpace.fill(|w, airfield, who| {
        Object::getParkingPlaceBehaviorInterface(w, airfield).is_some_and(|it| ParkingPlaceBehaviorInterface::hasReservedSpace(w, it, who))
    })
}

/// A template by a name that stands in a module's data, or none
pub(crate) fn findThing(w: &object::W, name: &[u8]) -> object::ThingTemplateRef {
    let rules = object::rules(w);
    rules.TheNameKeyGenerator.findKey(name).map_or(object::ThingTemplateRef::NONE, |key| rules.TheThingFactory.find(key))
}
