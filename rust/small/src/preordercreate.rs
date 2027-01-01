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

//! Translated to Rust and changed: PreorderCreate.cpp and PreorderCreate.h: whoever had ordered the game before it came out has another command center.

use enums::ModelConditionFlagType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct PreorderCreate : CreateModule, version 1 {

    }
}
class!(PreorderCreate = classes::PREORDER_CREATE, private, is CreateModule BehaviorModule);

impl PreorderCreate {
    pub const MODULE: ModuleClass = ModuleClass {
        // Does not call the base's, as in the C++, and so runs each time.
        onBuildComplete: Some(|w, this| {
            let Some(me) = w.owner::<_, Object>(this) else { return };
            let has = Object::getControllingPlayer(w, me).is_some_and(|player| w[player].m_isPreorder);
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_PREORDER, has)
        }),
        ..ModuleClass::of::<Self>()
    };
}
