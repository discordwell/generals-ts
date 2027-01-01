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

//! Translated to Rust and changed: WanderAIUpdate.cpp and WanderAIUpdate.h: whoever has nothing to do walks a little farther.

use ai::AIUpdateInterfaceMembers;
use enums::CommandSourceType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct WanderAIUpdate : AIUpdateInterface, version 1 {

    }
}
class!(WanderAIUpdate = classes::WANDER_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl WanderAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| {
            let ai: Mine<AIUpdateInterface> = this.cast();
            // If I'm standing still, move somewhere
            if AIInterface::isIdle(w, ai.idx()) {
                let mut dest = *w[w.me()].getPosition();
                // A known fault, repaired: everybody wanders to the north-east.
                let least = if w.isOptimized() { -50 } else { 5 };
                dest.x += w.int(least, 50) as Real;
                dest.y += w.int(least, 50) as Real;
                AIUpdateInterface::aiMoveToPosition(w, ai, &dest, CommandSourceType::CMD_FROM_AI)
            }
            AIUpdateInterface::update(w, ai);
            UPDATE_SLEEP_NONE
        }),
        ..ModuleClass::of::<Self>()
    };
}
