/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: TransportAIUpdate.cpp and TransportAIUpdate.h: an order to attack goes to those inside too, when they can shoot out.

use ai::AIUpdateInterfaceMembers;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct TransportAIUpdate : AIUpdateInterface, version 1 {

    }
}
class!(TransportAIUpdate = classes::TRANSPORT_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl TransportAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass { ai: Some(&Self::AI), ..ModuleClass::of::<Self>() };
    const AI: AIInterface = AIInterface {
        aiDoCommand: Self::aiDoCommand,
        // Transports have a speed at which you can exit.
        getAiFreeToExit: |_, _, _| AIFreeToExitType::FREE_TO_EXIT,
        ..AIUpdateInterface::AI
    };

    /// privateAttackObject, privateForceAttackObject and privateAttackPosition
    fn aiDoCommand(w: &mut W, this: Mine<AIUpdateInterface>, parms: &AICommandParms) {
        const ATTACKS: [AICommandType; 3] =
            [AICommandType::AICMD_ATTACK_OBJECT, AICommandType::AICMD_FORCE_ATTACK_OBJECT, AICommandType::AICMD_ATTACK_POSITION];
        // As an extension of the normal attack, I may want to tell my passengers to attack too, but only if this is a direct command.  (As opposed to a passive aquire)
        let isDirect = [CommandSourceType::CMD_FROM_PLAYER, CommandSourceType::CMD_FROM_SCRIPT].contains(&parms.m_cmdSource);
        if isDirect && ATTACKS.contains(&parms.m_cmd) && AIInterface::isAllowedToRespondToAiCommands(w, this.idx(), parms) {
            let contain = w[w.me()].m_contain.filter(|contain| ContainModuleInterface::isPassengerAllowedToFire(w, *contain, None));
            for passenger in contain.map_or(Vec::new(), |contain| ContainModuleInterface::getContainedItemsList(w, contain)) {
                if isDisabledPortable(w, passenger) || w[passenger].m_ai.is_none() {
                    continue;
                }
                let parms = parms.clone();
                w.then(rank::ORDER, passenger, move |w| {
                    let mut w = w.be(passenger);
                    if let Some(ai) = w[passenger].m_ai.map(|ai| w.mine(ai)) {
                        AIInterface::aiDoCommand(&mut w, ai, &parms)
                    }
                })
            }
        }
        AIUpdateInterface::aiDoCommand(w, this, parms)
    }
}
/// A turret on top of something that is stunned with it
fn isDisabledPortable(w: &W, passenger: Obj) -> bool {
    const STUNNED: [DisabledType; 4] =
        [DisabledType::DISABLED_HACKED, DisabledType::DISABLED_EMP, DisabledType::DISABLED_SUBDUED, DisabledType::DISABLED_PARALYZED];
    Object::isKindOf(w, passenger, KindOfType::KINDOF_PORTABLE_STRUCTURE) && STUNNED.iter().any(|kind| w[passenger].isDisabledByType(*kind))
}
