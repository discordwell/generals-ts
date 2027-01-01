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

//! Of Science.cpp and Science.h the template and its store.

use crate::*;
use enums::ScienceType;
use fields::fields;
use text::shown;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ScienceInfo {
        m_science: ScienceType = ScienceType::SCIENCE_INVALID;
        m_name: UnicodeString, "DisplayName": parseAndTranslateLabel;
        m_description: UnicodeString, "Description": parseAndTranslateLabel;
        /// this is calced at runtime, NOT read from INI
        m_rootSciences: Vec<ScienceType>;
        m_prereqSciences: Vec<ScienceType>, "PrerequisiteSciences": parseScienceVector;
        /// 0 means "cannot be purchased"
        m_sciencePurchasePointCost: i32, "SciencePurchasePointCost": INI::parseInt;
        m_grantable: bool = true, "IsGrantable": INI::parseBool;
    }
}

pub type ScienceStore = Overridables<ScienceInfo>;

impl ScienceStore {
    pub fn findScienceInfo(&self, st: ScienceType) -> Option<&ScienceInfo> {
        let at = self.find(NameKeyType(st.0));
        at.is_some().then(|| &self[self.getFinalOverride(at)])
    }

    pub fn getSciencePurchaseCost(&self, st: ScienceType) -> i32 {
        self.findScienceInfo(st).map_or(0, |si| si.m_sciencePurchasePointCost)
    }

    fn rootsOf(&self, science: &ScienceInfo, roots: &mut Vec<ScienceType>) {
        if science.m_prereqSciences.is_empty() {
            // we're a root. add ourselves.
            if !roots.contains(&science.m_science) {
                roots.push(science.m_science)
            }
        } else {
            // we're not a root. add the roots of all our prereqs.
            science.m_prereqSciences.iter().filter_map(|&it| self.findScienceInfo(it)).for_each(|si| self.rootsOf(si, roots))
        }
    }

    pub fn friend_parseScienceDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let key = rules.TheNameKeyGenerator.nameToKey(name);
        let st = ScienceType(key.0);
        let isOverride = ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES;

        let mut info = match rules.TheScienceStore.findScienceInfo(st) {
            Some(_) if !isOverride => return error("INI_INVALID_DATA", format!("duplicate science {}", shown(name))),
            Some(info) => info.clone(),
            None => ScienceInfo::default(),
        };
        ini.initFromINI(&mut info, rules)?;
        info.m_science = st;

        let mut roots = std::mem::take(&mut info.m_rootSciences);
        let store = &mut rules.TheScienceStore;
        let at = store.put(key, info, isOverride);
        store.rootsOf(&store[at], &mut roots);
        store[at].m_rootSciences = roots;
        Ok(())
    }
}

impl Rules {
    pub fn scanScience(&mut self, scienceName: &[u8]) -> Result<ScienceType> {
        let st = ScienceType(self.TheNameKeyGenerator.nameToKey(scienceName).0);
        match self.TheScienceStore.findScienceInfo(st) {
            Some(_) => Ok(st),
            None => error("INI_INVALID_DATA", format!("Science name {} not known! (Did you define it in Science.ini?)", shown(scienceName))),
        }
    }
}
