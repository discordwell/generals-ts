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

//! Translated to Rust and changed: VeterancyGainCreate.cpp: who has a rank from his birth, perhaps only when his player has a science.

use damage::ExperienceTrackerMembers;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct VeterancyGainCreate : CreateModule, version 1 {

    }
}
class!(VeterancyGainCreate = classes::VETERANCY_GAIN_CREATE, private, is CreateModule BehaviorModule);

impl VeterancyGainCreate {
    pub const MODULE: ModuleClass = ModuleClass { onCreate: Some(Self::onCreate), ..ModuleClass::of::<Self>() };

    fn onCreate(w: &mut Now, this: Idx<BehaviorModule>) {
        let d = data::<VeterancyGainCreateModuleData>(w, this);
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let Some(player) = Object::getControllingPlayer(w, me) else { return };
        let isKnown = d.m_scienceRequired == ScienceType::SCIENCE_INVALID || w[player].hasScience(d.m_scienceRequired);
        if isKnown && Object::getTemplate(w, me).m_isTrainable {
            // srj sez: use "setMin" here so that we never lose levels
            ExperienceTracker::setMinVeterancyLevel(w, me, d.m_startingLevel)
        }
    }
}
