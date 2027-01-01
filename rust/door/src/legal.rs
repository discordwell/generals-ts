//! What a person's machine asks before it sends an order, and what the logic of the original then takes for granted. Behind the door nobody can be trusted to have asked, so it is asked here.

use economy::BuildAssistant;
use enums::{BuildAssistant_LocalLegalToBuildOptions as Options, GameMessage_Type, LegalBuildCode};
use object::{Obj, Object, PlayerList, Rules, goesByWhatItSees};
use orders::Message;
use world::World;

/// May one build there? As the building's picture at the pointer is red or green (PlaceEventTranslator). To whoever goes by what he sees somebody who hides there is no reason to refuse: the builder finds him (BuildAssistant::isSomebodyHidden). All other orders the logic checks by itself (rust/orders/src/harmless.rs).
pub fn isLegal(w: &mut World, message: &Message) -> bool {
    if !matches!(message.kind, GameMessage_Type::MSG_DOZER_CONSTRUCT | GameMessage_Type::MSG_DOZER_CONSTRUCT_LINE) {
        return true;
    }
    let [what, at, angle, ..] = message.arguments[..] else { return false };
    let all = &w.rules::<Rules>().TheThingFactory;
    let Some(what) = all.iter().find(|(_, it)| it.m_templateID as i32 == what.integer() & 0xffff).map(|(at, _)| at) else { return false };
    let player = w.the::<PlayerList>().m_players.get(message.player as usize).copied();
    let builder: Option<Obj> = player.and_then(|player| w.find::<Object>(w[player].m_currentSelection.first()?.0 as u32));
    let options = Options::SHROUD_REVEALED.0
        | Options::USE_QUICK_PATHFIND.0
        | Options::CLEAR_PATH.0
        | Options::TERRAIN_RESTRICTIONS.0
        | Options::NO_OBJECT_OVERLAP.0
        | Options::IGNORE_STEALTHED.0
        | if w.ask(|w| player.is_some_and(|player| goesByWhatItSees(w, player))) { 0 } else { Options::FAIL_STEALTHED_WITHOUT_FEEDBACK.0 };
    w.ask(|w| BuildAssistant::isLocationLegalToBuild(w, &at.location(), what, angle.real(), options, builder, None)) == LegalBuildCode::LBC_OK
}
