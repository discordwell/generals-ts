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
    use object::Turn;
    use object::{AICommandParms, AIInterface, Object, ParkingPlaceBehaviorInterface, slots};
    slots::FloatUpdate_setEnabled.fill(FloatUpdate::setEnabled);
    slots::AIGroup_groupCombatDrop.fill(|w, group, target, pos, source| {
        for who in group {
            let order = AICommandParms { m_obj: target, m_pos: *pos, ..AICommandParms::new(enums::AICommandType::AICMD_COMBATDROP, source) };
            let mut him = w.be(*who);
            if let Some(ai) = him[*who].m_ai.map(|ai| him.mine(ai)) {
                AIInterface::aiDoCommand(&mut him, ai, &order)
            }
        }
    });
    slots::JetAIUpdate_isOutOfSpecialReloadAmmo.fill(|w, it| {
        let isJet = w[it].m_ai.is_some_and(|ai| w.down::<_, JetAIUpdate>(ai).is_some());
        isJet && JetAIUpdate::isOutOfSpecialReloadAmmo(w, it)
    });
    slots::DeliverPayloadNugget_create.fill(DeliverPayloadNugget_create);
    slots::Object_getCarrierDeckHeight.fill(|w, jet| {
        let parking = w.findObjectByID(w[jet].m_producerID).and_then(|producer| Object::getParkingPlaceBehaviorInterface(w, producer));
        parking.map_or(0.0, |it| ParkingPlaceBehaviorInterface::getLandingDeckHeightOffset(w, it))
    });
    slots::DeliverPayloadAIUpdate_deliverPayloadViaModuleData.fill(|w, pos| {
        let plane = Object::findModule::<DeliverPayloadAIUpdate>(w, w.me().idx()).map(|it| w.mine(it));
        if let Some(plane) = plane {
            DeliverPayloadAIUpdate::deliverPayloadViaModuleData(w, plane, pos)
        }
        plane.is_some()
    });
    // Object::getCarrierDeckHeight: of the one whose producer it is
    slots::Object_getCarrierDeckHeight.fill(|w, jet| {
        let deck = w.findObjectByID(w[jet].m_producerID).and_then(|it| Object::getParkingPlaceBehaviorInterface(w, it));
        deck.map_or(0.0, |it| ParkingPlaceBehaviorInterface::getLandingDeckHeightOffset(w, it))
    });
    slots::ParkingPlaceBehavior_hasReservedSpace.fill(|w, airfield, who| {
        Object::getParkingPlaceBehaviorInterface(w, airfield).is_some_and(|it| ParkingPlaceBehaviorInterface::hasReservedSpace(w, it, who))
    })
}

/// A template by a name that stands in a module's data, or none
pub(crate) fn findThing(w: &object::W, name: &[u8]) -> object::ThingTemplateRef {
    let rules = object::rules(w);
    rules.TheNameKeyGenerator.findKey(name).map_or(object::ThingTemplateRef::NONE, |key| rules.TheThingFactory.find(key))
}
