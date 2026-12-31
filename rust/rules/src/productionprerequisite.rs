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

//! Translated to Rust and changed: ProductionPrerequisite.h and ProductionPrerequisite.cpp: what has to be there before something can be built. Whether a player has it is asked in the crate of the players.

use crate::*;
use enums::*;

#[derive(Clone, Default, PartialEq, Debug)]
pub struct PrereqUnitRec {
    pub unit: ThingTemplateRef,
    pub flags: i32,
    pub name: AsciiString,
}
#[derive(Clone, Default, PartialEq, Debug)]
pub struct ProductionPrerequisite {
    pub m_prereqUnits: Vec<PrereqUnitRec>,
    pub m_prereqSciences: Vec<ScienceType>,
}
impl ProductionPrerequisite {
    pub fn addUnitPrereq(&mut self, unit: &[u8], orUnitWithPrevious: bool) {
        self.m_prereqUnits.push(PrereqUnitRec {
            name: unit.into(),
            flags: if orUnitWithPrevious { ProductionPrerequisite_UNIT_OR_WITH_PREV } else { 0 },
            unit: Ref::NONE,
        })
    }
    /// called after all ThingTemplates have been loaded.
    pub fn resolveNames(&mut self, rules: &mut Rules) {
        for it in self.m_prereqUnits.iter_mut().filter(|it| !it.name.is_empty()) {
            // note that this will find the template at the "top most" level (not override sub-temlates), which is what we want ... we conceptually only have one template for any given thing,
            // it's only the *data* that is overridden
            it.unit = rules.findTemplate(&it.name); // might be null
            it.name.clear() // we're done with it
        }
    }
    /// The first, and those that may stand in its place
    pub fn getAllPossibleBuildFacilityTemplates(&self) -> impl Iterator<Item = ThingTemplateRef> {
        let all = self.m_prereqUnits.iter().enumerate();
        all.take_while(|(i, it)| *i == 0 || it.flags & ProductionPrerequisite_UNIT_OR_WITH_PREV != 0).map(|(_, it)| it.unit).take(32)
    }
}
