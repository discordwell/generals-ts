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

//! Translated to Rust and changed: of ThingTemplate.h what the first modules ask for, and where the data of modules lie. The piece that reads objects from the INI files makes it whole.

use crate::*;
use bitflags::KindOfMaskType;
use fields::fields;
use std::any::Any;

/// What an INI file says of one module of a template. `base` is what the class above has of it: `fields!` keeps it in the field of that name.
pub trait ModuleData: Any + Send + Sync {
    fn as_any(&self) -> &dyn Any;
    fn base(&self) -> Option<&dyn ModuleData> {
        None
    }
}
/// `module_data!(DozerAIUpdateModuleData: AIUpdateModuleData)`
#[macro_export]
macro_rules! module_data {
    ($Data:ident $(: $Base:ident)?) => {
        impl $crate::ModuleData for $Data {
            fn as_any(&self) -> &dyn std::any::Any {
                self
            }
            $(fn base(&self) -> Option<&dyn $crate::ModuleData> {
                let base: &$Base = &self.base;
                Some(base)
            })?
        }
    };
}

/// All data of modules, by number: a module keeps the number of its own.
#[derive(Default)]
pub struct ModuleDatas(Vec<Box<dyn ModuleData>>);
impl ModuleDatas {
    pub fn add(&mut self, data: impl ModuleData) -> u32 {
        self.0.push(Box::new(data));
        self.0.len() as u32 - 1
    }
    /// As the data of the class itself, or of one above it.
    pub fn get<D: ModuleData>(&self, number: u32) -> &D {
        let mut data: Option<&dyn ModuleData> = Some(&*self.0[number as usize]);
        while let Some(it) = data {
            if let Some(it) = it.as_any().downcast_ref() {
                return it;
            }
            data = it.base()
        }
        panic!("the module has no {}", std::any::type_name::<D>())
    }
}

/// ModuleInfo::Nugget: the class of a module, by its number among the classes of modules, and its data.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct ModuleInfo {
    pub class: u16,
    pub data: u32,
}

const LEVEL_COUNT: usize = enums::VeterancyLevel::LEVEL_COUNT.0 as usize;
fields! {
    #[derive(Clone)]
    pub struct ThingTemplate {
        m_nameString: AsciiString;
        m_templateID: u16;
        m_kindof: KindOfMaskType;
        m_isTrainable: bool;
        m_experienceValues: [i32; LEVEL_COUNT];
        m_experienceRequired: [i32; LEVEL_COUNT];
        m_occlusionDelay: u32;
        m_fenceWidth: Real;
        /// It takes whoever comes near inside: tunnels
        m_isEnterGuard: bool;
        m_weaponTemplateSets: Vec<WeaponTemplateSet>;
        m_armorTemplateSets: Vec<ArmorTemplateSet>;
        /// Its modules, in the order of the file
        m_behaviorModuleInfo: Vec<ModuleInfo>;
    }
}
pub type ThingTemplateRef = Ref<ThingTemplate>;
pub type ThingFactory = Overridables<ThingTemplate>;
