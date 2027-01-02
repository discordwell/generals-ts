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

//! Translated to Rust and changed: ThingTemplate.h and ThingTemplate.cpp, and ThingFactory.cpp as far as it keeps the templates.

use crate::*;
use bitflags::*;
use enums::*;
use fields::fields;
use ini::{Fields, Rated};
use math::basetype::RTS;
use std::any::Any;
use std::sync::OnceLock;
use text::shown;

/// What an INI file says of one module of a template. `base` is what the class above has of it: `fields!` keeps it in the field of that name.
pub trait ModuleData: Any + Send + Sync + std::fmt::Debug + Fields<Rules> + Rated {
    fn as_any(&self) -> &dyn Any;
    fn as_any_mut(&mut self) -> &mut dyn Any;
    fn base(&self) -> Option<&dyn ModuleData> {
        None
    }
    fn base_mut(&mut self) -> Option<&mut dyn ModuleData> {
        None
    }
    fn setModuleTagNameKey(&mut self, key: NameKeyType);
    fn copy(&self) -> Box<dyn ModuleData>;
    /// A new one, before its block is read. Some take a value from the other rules.
    fn begin(rules: &mut Rules) -> Self
    where
        Self: Sized;
}
/// `module_data!(DozerAIUpdateModuleData: AIUpdateModuleData)`, with `, set` behind it where the constructor of the class says more than `fields!` can: `fn set(&mut self, rules: &mut Rules)`.
#[macro_export]
macro_rules! module_data {
    ($Data:ident $(: $Base:ident $(, $set:ident)?)?) => {
        impl $crate::ModuleData for $Data {
            fn as_any(&self) -> &dyn std::any::Any {
                self
            }
            fn as_any_mut(&mut self) -> &mut dyn std::any::Any {
                self
            }
            $(fn base(&self) -> Option<&dyn $crate::ModuleData> {
                let base: &$Base = &self.base;
                Some(base)
            }
            fn base_mut(&mut self) -> Option<&mut dyn $crate::ModuleData> {
                let base: &mut $Base = &mut self.base;
                Some(base)
            })?
            fn setModuleTagNameKey(&mut self, key: $crate::NameKeyType) {
                self.m_moduleTagNameKey = key
            }
            fn copy(&self) -> Box<dyn $crate::ModuleData> {
                Box::new(self.clone())
            }
            #[allow(unused_variables, unused_mut)]
            fn begin(rules: &mut $crate::Rules) -> Self {
                let mut data = Self::default();
                $(
                    data.base = <$Base as $crate::ModuleData>::begin(rules);
                    $(data.$set(rules);)?
                )?
                data
            }
        }
    };
}

/// For each template, when somebody has asked for the first time, a bit for each of those that are like it. Each script that counts and each factory asks for many, and the answer depends on the files alone.
#[derive(Default)]
pub struct Equivalents(Vec<OnceLock<Box<[u64]>>>);
impl Equivalents {
    pub fn new(templates: usize) -> Equivalents {
        Equivalents((0..templates).map(|_| OnceLock::new()).collect())
    }
}
/// All templates of a kind, in the order of the files, for who looks for a dozer among thousands again and again. Worked out when somebody asks first, once all files are read
pub struct ByKind(Vec<OnceLock<Box<[ThingTemplateRef]>>>);
impl Default for ByKind {
    fn default() -> ByKind {
        ByKind((0..KindOfType::KINDOF_COUNT.0).map(|_| OnceLock::new()).collect())
    }
}

/// All data of modules, by number: a module keeps the number of its own.
#[derive(Default)]
pub struct ModuleDatas(Vec<Box<dyn ModuleData>>);
impl ModuleDatas {
    pub fn add(&mut self, data: impl ModuleData) -> u32 {
        self.push(Box::new(data))
    }
    pub fn push(&mut self, data: Box<dyn ModuleData>) -> u32 {
        self.0.push(data);
        self.0.len() as u32 - 1
    }
    pub fn replace(&mut self, number: u32, data: Box<dyn ModuleData>) {
        self.0[number as usize] = data
    }
    pub fn iter_mut(&mut self) -> impl Iterator<Item = &mut Box<dyn ModuleData>> {
        self.0.iter_mut()
    }
    pub fn len(&self) -> usize {
        self.0.len()
    }
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
    pub fn whole(&self, number: u32) -> &dyn ModuleData {
        &*self.0[number as usize]
    }
    /// As the data of the class itself, or of one above it: `None` where it is of another.
    pub fn find<D: ModuleData>(&self, number: u32) -> Option<&D> {
        let mut data = Some(self.whole(number));
        while let Some(it) = data {
            if let Some(it) = it.as_any().downcast_ref() {
                return Some(it);
            }
            data = it.base()
        }
        None
    }
    pub fn get<D: ModuleData>(&self, number: u32) -> &D {
        self.find(number).unwrap_or_else(|| panic!("the module has no {}", std::any::type_name::<D>()))
    }
    pub fn get_mut<D: ModuleData>(&mut self, number: u32) -> &mut D {
        let mut data: &mut dyn ModuleData = &mut *self.0[number as usize];
        while !data.as_any().is::<D>() {
            data = data.base_mut().unwrap_or_else(|| panic!("the module has no {}", std::any::type_name::<D>()))
        }
        data.as_any_mut().downcast_mut().unwrap_or_else(|| unreachable!())
    }
}

/// ModuleInfo::Nugget: a module of a thing, its class and its data. The C++'s ModuleInfo is the list of them.
#[derive(Clone, Default, PartialEq, Debug)]
pub struct ModuleInfo {
    /// The name of the class
    pub first: &'static str,
    pub m_moduleTag: AsciiString,
    /// The number of its class, for the rows of the world: `classes`
    pub class: u16,
    /// `second`: the number of its data
    pub data: u32,
    pub interfaceMask: i32,
    pub copiedFromDefault: bool,
    pub inheritable: bool,
    pub overrideableByLikeKind: bool,
}

const USE_EXP_VALUE_FOR_SKILL_VALUE: i32 = -999;
const LEVELS: usize = VeterancyLevel::LEVEL_COUNT.0 as usize;
const CAMEOS: usize = MAX_UPGRADE_CAMEO_UPGRADES as usize;
/// The places behind TTAUDIO_COUNT for the sounds that only Generals has: there an object dies with a sound of its own, in Zero Hour with an effect.
pub const TTAUDIO_soundDie: i32 = ThingTemplateAudioType::TTAUDIO_COUNT.0;
pub const TTAUDIO_soundCrush: i32 = TTAUDIO_soundDie + 1;
pub const TTAUDIO_soundDieFire: i32 = TTAUDIO_soundDie + 2;
pub const TTAUDIO_soundDieToxin: i32 = TTAUDIO_soundDie + 3;
const AUDIO_PLACES: usize = TTAUDIO_soundDieToxin as usize + 1;

fields! {
    in Rules;
    /// Definition of a thing template to read from our game data framework
    #[derive(Clone)]
    pub struct ThingTemplate {
        /// Itself: what `this` is in the C++. An override has another one than what it changes.
        m_this: ThingTemplateRef;
        m_displayName: UnicodeString, "DisplayName": parseAndTranslateLabel;
        m_nameString: AsciiString;
        m_defaultOwningSide: AsciiString, "Side": INI::parseAsciiString;
        m_commandSetString: AsciiString, "CommandSet": INI::parseAsciiString;
        m_selectedPortraitImageName: AsciiString, "SelectPortrait": INI::parseAsciiString;
        m_buttonImageName: AsciiString, "ButtonImage": INI::parseAsciiString;
        m_upgradeCameoUpgradeNames: [AsciiString; CAMEOS], "UpgradeCameo1": place(0, INI::parseAsciiString), "UpgradeCameo2": place(1, INI::parseAsciiString), "UpgradeCameo3": place(2, INI::parseAsciiString), "UpgradeCameo4": place(3, INI::parseAsciiString), "UpgradeCameo5": place(4, INI::parseAsciiString);
        m_shadowTextureName: AsciiString, "ShadowTexture": INI::parseAsciiString;
        /// used only during map.ini loading... name (not tag) of Module being replaced, or empty if not inside ReplaceModule block
        m_moduleBeingReplacedName: AsciiString;
        /// used only during map.ini loading... tag (not name) of Module being replaced, or empty if not inside ReplaceModule block
        m_moduleBeingReplacedTag: AsciiString;
        m_LTAName: AsciiString;
        m_geometryInfo: GeometryInfo = GeometryInfo::new(GeometryType::GEOMETRY_SPHERE, false, 1.0, 1.0, 1.0), "Geometry": GeometryInfo::parseGeometryType, "GeometryMajorRadius": GeometryInfo::parseGeometryMajorRadius, "GeometryMinorRadius": GeometryInfo::parseGeometryMinorRadius, "GeometryHeight": GeometryInfo::parseGeometryHeight, "GeometryIsSmall": GeometryInfo::parseGeometryIsSmall;
        m_kindof: KindOfMaskType, "KindOf": KindOfMaskType::parseFromINI;
        /// Names of sounds by ThingTemplateAudioType, empty where there is none
        m_audioarray: [AsciiString; AUDIO_PLACES] = std::array::from_fn(|_| AsciiString::default()), "VoiceSelect": place(ThingTemplateAudioType::TTAUDIO_voiceSelect.0, parseDynamicAudioEventRTS), "VoiceGroupSelect": place(ThingTemplateAudioType::TTAUDIO_voiceGroupSelect.0, parseDynamicAudioEventRTS), "VoiceMove": place(ThingTemplateAudioType::TTAUDIO_voiceMove.0, parseDynamicAudioEventRTS), "VoiceAttack": place(ThingTemplateAudioType::TTAUDIO_voiceAttack.0, parseDynamicAudioEventRTS), "VoiceEnter": place(ThingTemplateAudioType::TTAUDIO_voiceEnter.0, parseDynamicAudioEventRTS), "VoiceFear": place(ThingTemplateAudioType::TTAUDIO_voiceFear.0, parseDynamicAudioEventRTS), "VoiceSelectElite": place(ThingTemplateAudioType::TTAUDIO_voiceSelectElite.0, parseDynamicAudioEventRTS), "VoiceCreated": place(ThingTemplateAudioType::TTAUDIO_voiceCreated.0, parseDynamicAudioEventRTS), "VoiceTaskUnable": place(ThingTemplateAudioType::TTAUDIO_voiceTaskUnable.0, parseDynamicAudioEventRTS), "VoiceTaskComplete": place(ThingTemplateAudioType::TTAUDIO_voiceTaskComplete.0, parseDynamicAudioEventRTS), "VoiceMeetEnemy": place(ThingTemplateAudioType::TTAUDIO_voiceMeetEnemy.0, parseDynamicAudioEventRTS), "VoiceGarrison": place(ThingTemplateAudioType::TTAUDIO_voiceGarrison.0, parseDynamicAudioEventRTS), "VoiceDefect": place(ThingTemplateAudioType::TTAUDIO_voiceDefect.0, parseDynamicAudioEventRTS), "VoiceAttackSpecial": place(ThingTemplateAudioType::TTAUDIO_voiceAttackSpecial.0, parseDynamicAudioEventRTS), "VoiceAttackAir": place(ThingTemplateAudioType::TTAUDIO_voiceAttackAir.0, parseDynamicAudioEventRTS), "VoiceGuard": place(ThingTemplateAudioType::TTAUDIO_voiceGuard.0, parseDynamicAudioEventRTS), "SoundMoveStart": place(ThingTemplateAudioType::TTAUDIO_soundMoveStart.0, parseDynamicAudioEventRTS), "SoundMoveStartDamaged": place(ThingTemplateAudioType::TTAUDIO_soundMoveStartDamaged.0, parseDynamicAudioEventRTS), "SoundMoveLoop": place(ThingTemplateAudioType::TTAUDIO_soundMoveLoop.0, parseDynamicAudioEventRTS), "SoundMoveLoopDamaged": place(ThingTemplateAudioType::TTAUDIO_soundMoveLoopDamaged.0, parseDynamicAudioEventRTS), "SoundDie": place(TTAUDIO_soundDie, parseDynamicAudioEventRTS), "SoundCrush": place(TTAUDIO_soundCrush, parseDynamicAudioEventRTS), "SoundDieFire": place(TTAUDIO_soundDieFire, parseDynamicAudioEventRTS), "SoundDieToxin": place(TTAUDIO_soundDieToxin, parseDynamicAudioEventRTS), "SoundAmbient": place(ThingTemplateAudioType::TTAUDIO_soundAmbient.0, parseDynamicAudioEventRTS), "SoundAmbientDamaged": place(ThingTemplateAudioType::TTAUDIO_soundAmbientDamaged.0, parseDynamicAudioEventRTS), "SoundAmbientReallyDamaged": place(ThingTemplateAudioType::TTAUDIO_soundAmbientReallyDamaged.0, parseDynamicAudioEventRTS), "SoundAmbientRubble": place(ThingTemplateAudioType::TTAUDIO_soundAmbientRubble.0, parseDynamicAudioEventRTS), "SoundStealthOn": place(ThingTemplateAudioType::TTAUDIO_soundStealthOn.0, parseDynamicAudioEventRTS), "SoundStealthOff": place(ThingTemplateAudioType::TTAUDIO_soundStealthOff.0, parseDynamicAudioEventRTS), "SoundCreated": place(ThingTemplateAudioType::TTAUDIO_soundCreated.0, parseDynamicAudioEventRTS), "SoundOnDamaged": place(ThingTemplateAudioType::TTAUDIO_soundOnDamaged.0, parseDynamicAudioEventRTS), "SoundOnReallyDamaged": place(ThingTemplateAudioType::TTAUDIO_soundOnReallyDamaged.0, parseDynamicAudioEventRTS), "SoundEnter": place(ThingTemplateAudioType::TTAUDIO_soundEnter.0, parseDynamicAudioEventRTS), "SoundExit": place(ThingTemplateAudioType::TTAUDIO_soundExit.0, parseDynamicAudioEventRTS), "SoundPromotedVeteran": place(ThingTemplateAudioType::TTAUDIO_soundPromotedVeteran.0, parseDynamicAudioEventRTS), "SoundPromotedElite": place(ThingTemplateAudioType::TTAUDIO_soundPromotedElite.0, parseDynamicAudioEventRTS), "SoundPromotedHero": place(ThingTemplateAudioType::TTAUDIO_soundPromotedHero.0, parseDynamicAudioEventRTS), "SoundFallingFromPlane": place(ThingTemplateAudioType::TTAUDIO_soundFalling.0, parseDynamicAudioEventRTS);
        m_behaviorModuleInfo: Vec<ModuleInfo>;
        m_drawModuleInfo: Vec<ModuleInfo>;
        m_clientUpdateModuleInfo: Vec<ModuleInfo>;
        /// USE_EXP_VALUE_FOR_SKILL_VALUE means "same value as experienceValues for that level"
        m_skillPointValues: [i32; LEVELS] = [USE_EXP_VALUE_FOR_SKILL_VALUE; LEVELS], "SkillPointValue": parseIntList;
        m_experienceValues: [i32; LEVELS], "ExperienceValue": parseIntList;
        m_experienceRequired: [i32; LEVELS], "ExperienceRequired": parseIntList;
        m_prereqInfo: Vec<ProductionPrerequisite>;
        m_buildVariations: Vec<AsciiString>, "BuildVariations": INI::parseAsciiStringVector;
        m_weaponTemplateSets: Vec<WeaponTemplateSet>;
        m_armorTemplateSets: Vec<ArmorTemplateSet>;
        m_perUnitSounds: Vec<(AsciiString, AsciiString)>, "UnitSpecificSounds": parsePerUnitSounds;
        m_perUnitFX: Vec<(AsciiString, FXListRef)>, "UnitSpecificFX": parsePerUnitFX;
        m_reskinnedFrom: ThingTemplateRef;
        m_fenceWidth: Real, "FenceWidth": INI::parseReal;
        m_fenceXOffset: Real, "FenceXOffset": INI::parseReal;
        m_visionRange: Real, "VisionRange": INI::parseReal;
        m_shroudClearingRange: Real = -1.0, "ShroudClearingRange": INI::parseReal;
        m_shroudRevealToAllRange: Real = -1.0, "ShroudRevealToAllRange": INI::parseReal;
        m_placementViewAngle: Real, "PlacementViewAngle": INI::parseAngleReal;
        m_factoryExitWidth: Real, "FactoryExitWidth": INI::parseReal;
        m_factoryExtraBibWidth: Real, "FactoryExtraBibWidth": INI::parseReal;
        m_buildTime: Real = 1.0, "BuildTime": INI::parseReal;
        m_assetScale: Real, "Scale": INI::parseReal;
        m_instanceScaleFuzziness: Real, "InstanceScaleFuzziness": INI::parseReal;
        m_shadowSizeX: Real, "ShadowSizeX": INI::parseReal;
        m_shadowSizeY: Real, "ShadowSizeY": INI::parseReal;
        m_shadowOffsetX: Real, "ShadowOffsetX": INI::parseReal;
        m_shadowOffsetY: Real, "ShadowOffsetY": INI::parseReal;
        m_energyProduction: i32, "EnergyProduction": INI::parseInt;
        m_energyBonus: i32, "EnergyBonus": INI::parseInt;
        m_displayColor: i32, "DisplayColor": INI::parseColorInt;
        m_occlusionDelay: u32, "OcclusionDelay": INI::parseDurationUnsignedInt;
        /// Not linked
        m_maxSimultaneousLinkKey: NameKeyType, "MaxSimultaneousLinkKey": parseStringAsNameKeyType;
        m_templateID: u16;
        m_buildCost: u16, "BuildCost": INI::parseUnsignedShort;
        m_refundValue: u16, "RefundValue": INI::parseUnsignedShort;
        m_threatValue: u16, "ThreatValue": INI::parseUnsignedShort;
        /// unlimited
        m_maxSimultaneousOfType: u16;
        m_maxSimultaneousDeterminedBySuperweaponRestriction: bool;
        m_isPrerequisite: bool, "IsPrerequisite": INI::parseBool;
        m_isBridge: bool, "IsBridge": INI::parseBool;
        m_isBuildFacility: bool;
        m_isTrainable: bool, "IsTrainable": INI::parseBool;
        m_enterGuard: bool, "EnterGuard": INI::parseBool;
        m_hijackGuard: bool, "HijackGuard": INI::parseBool;
        m_isForbidden: bool, "IsForbidden": INI::parseBool;
        m_armorCopiedFromDefault: bool;
        m_weaponsCopiedFromDefault: bool;
        m_radarPriority: RadarPriorityType = RadarPriorityType::RADAR_PRIORITY_INVALID, "RadarPriority": INI::parseIndexList(RadarPriorityNames);
        m_transportSlotCount: i8, "TransportSlotCount": parseByte;
        m_buildable: BuildableStatus = BuildableStatus::BSTATUS_YES, "Buildable": INI::parseIndexList(BuildableStatusNames);
        m_buildCompletion: BuildCompletionType = BuildCompletionType::BC_APPEARS_AT_RALLY_POINT, "BuildCompletion": INI::parseIndexList(BuildCompletionNames);
        m_editorSorting: i32, "EditorSorting": INI::parseIndexList(EditorSortingNames);
        m_structureRubbleHeight: i8, "StructureRubbleHeight": parseByte;
        m_shadowType: u8, "Shadow": INI::parseBitString8(TheShadowNames);
        m_moduleParsingMode: ModuleParseMode = ModuleParseMode::MODULEPARSE_NORMAL;
        /// Unspecified, this object is unable to crush anything!
        m_crusherLevel: u8, "CrusherLevel": INI::parseUnsignedByte;
        /// Unspecified, this object is unable to be crushed by anything!
        m_crushableLevel: u8 = 255, "CrushableLevel": INI::parseUnsignedByte;
        "Behavior": ThingTemplate::parseModuleName::<0>;
        "Body": ThingTemplate::parseModuleName::<999>;
        "Draw": ThingTemplate::parseModuleName::<1>;
        "ClientUpdate": ThingTemplate::parseModuleName::<2>;
        "MaxSimultaneousOfType": ThingTemplate::parseMaxSimultaneous;
        "ArmorSet": ThingTemplate::parseArmorTemplateSet;
        "WeaponSet": ThingTemplate::parseWeaponTemplateSet;
        "Prerequisites": ThingTemplate::parsePrerequisites;
        "AddModule": ThingTemplate::parseAddModule;
        "RemoveModule": ThingTemplate::parseRemoveModule;
        "ReplaceModule": ThingTemplate::parseReplaceModule;
        "InheritableModule": ThingTemplate::parseInheritableModule;
        "OverrideableByLikeKind": ThingTemplate::OverrideableByLikeKind;
        "Locomotor": AIUpdateModuleData::parseLocomotorSet;
    }
}
pub type ThingTemplateRef = Ref<ThingTemplate>;
/// Whoever asks a template asks its last override: `rules.thing(at)`.
pub type ThingFactory = Overridables<ThingTemplate>;

const IMMUNE_TO_GPS_SCRAMBLER: [KindOfType; 16] = [
    KindOfType::KINDOF_AIRCRAFT,  // NO PLANES or helicopters
    KindOfType::KINDOF_SHRUBBERY, // NO trees or bushes
    KindOfType::KINDOF_OPTIMIZED_TREE,
    KindOfType::KINDOF_STRUCTURE, // NO buildings
    KindOfType::KINDOF_DRAWABLE_ONLY,
    KindOfType::KINDOF_MOB_NEXUS,
    KindOfType::KINDOF_IGNORED_IN_GUI,
    KindOfType::KINDOF_CLEARED_BY_BUILD,
    KindOfType::KINDOF_DEFENSIVE_WALL,
    KindOfType::KINDOF_BALLISTIC_MISSILE,
    KindOfType::KINDOF_SUPPLY_SOURCE,
    KindOfType::KINDOF_BOAT,
    KindOfType::KINDOF_INERT,
    KindOfType::KINDOF_BRIDGE,
    KindOfType::KINDOF_LANDMARK_BRIDGE,
    KindOfType::KINDOF_BRIDGE_TOWER,
];
const CANDIDATE_FOR_GPS_SCRAMBLER: [KindOfType; 4] =
    [KindOfType::KINDOF_SCORE, KindOfType::KINDOF_VEHICLE, KindOfType::KINDOF_INFANTRY, KindOfType::KINDOF_PORTABLE_STRUCTURE];

// ---- the block of an object

/// The field is a Byte, which has a sign: 128 and more is negative.
fn parseByte(ini: &mut INI) -> Result<i8> {
    INI::parseUnsignedByte(ini).map(|n| n as i8)
}
fn parseIntList(ini: &mut INI, intList: &mut [i32; LEVELS]) -> Result<()> {
    for value in intList {
        *value = INI::scanInt(ini.getNextToken()?)?
    }
    Ok(())
}
/// NameKeyGenerator::parseStringAsNameKeyType
pub fn parseStringAsNameKeyType(ini: &mut INI, rules: &mut Rules) -> Result<NameKeyType> {
    Ok(rules.TheNameKeyGenerator.nameToKey(ini.getNextToken()?))
}
/// A block in which every token is a name of its own. Of two lines with one name the first counts, as insert() of std::map leaves what is there.
struct Named<'a, T>(&'a mut Vec<(AsciiString, T)>, fn(&mut INI, &mut Rules) -> Result<T>);
impl<T> Fields<Rules> for Named<'_, T> {
    fn field(&mut self, _: &str, ini: &mut INI, rules: &mut Rules) -> Result<bool> {
        let name: AsciiString = ini.getFieldName().into();
        let value = (self.1)(ini, rules)?;
        if !self.0.iter().any(|(it, _)| *it == name) {
            self.0.push((name, value))
        }
        Ok(true)
    }
}
/// Parse Additional per unit sounds such as TankTurretMove and TankTurretMoveLoop.
fn parsePerUnitSounds(ini: &mut INI, sounds: &mut Vec<(AsciiString, AsciiString)>, rules: &mut Rules) -> Result<()> {
    sounds.clear();
    ini.initFromINI(&mut Named(sounds, |ini, _| Ok(ini.getNextToken()?.into())), rules)
}
fn parsePerUnitFX(ini: &mut INI, fx: &mut Vec<(AsciiString, FXListRef)>, rules: &mut Rules) -> Result<()> {
    fx.clear();
    ini.initFromINI(&mut Named(fx, parseFXList), rules)
}
/// s_objectReskinFieldParseTable: only what affects the appearance of a template.
struct Reskin<'a>(&'a mut ThingTemplate);
impl Fields<Rules> for Reskin<'_> {
    fn field(&mut self, name: &str, ini: &mut INI, rules: &mut Rules) -> Result<bool> {
        match name {
            "Draw"
            | "Geometry"
            | "GeometryMajorRadius"
            | "GeometryMinorRadius"
            | "GeometryHeight"
            | "GeometryIsSmall"
            | "FenceWidth"
            | "FenceXOffset"
            | "MaxSimultaneousOfType"
            | "MaxSimultaneousLinkKey" => self.0.field(name, ini, rules),
            _ => Ok(false),
        }
    }
}

impl ThingTemplate {
    fn parseArmorTemplateSet(ini: &mut INI, this: &mut ThingTemplate, rules: &mut Rules) -> Result<()> {
        if std::mem::take(&mut this.m_armorCopiedFromDefault) {
            this.m_armorTemplateSets.clear()
        }
        let mut ws = ArmorTemplateSet::default();
        ini.initFromINI(&mut ws, rules)?;
        this.m_armorTemplateSets.push(ws);
        Ok(())
    }
    fn parseWeaponTemplateSet(ini: &mut INI, this: &mut ThingTemplate, rules: &mut Rules) -> Result<()> {
        if std::mem::take(&mut this.m_weaponsCopiedFromDefault) {
            this.m_weaponTemplateSets.clear()
        }
        let mut ws = WeaponTemplateSet { m_thingTemplate: this.m_this, ..Default::default() };
        ini.initFromINI(&mut ws, rules)?;
        this.m_weaponTemplateSets.push(ws);
        Ok(())
    }
    fn parsePrerequisites(ini: &mut INI, this: &mut ThingTemplate, rules: &mut Rules) -> Result<()> {
        struct Prerequisites<'a>(&'a mut Vec<ProductionPrerequisite>);
        impl Fields<Rules> for Prerequisites<'_> {
            fn field(&mut self, name: &str, ini: &mut INI, rules: &mut Rules) -> Result<bool> {
                let mut prereq = ProductionPrerequisite::default();
                match name {
                    "Object" => {
                        let mut orUnitWithPrevious = false;
                        eachToken(ini, |unit| {
                            prereq.addUnitPrereq(unit, std::mem::replace(&mut orUnitWithPrevious, true));
                            Ok(())
                        })?
                    }
                    "Science" => prereq.m_prereqSciences.push(parseScience(ini, rules)?),
                    _ => return Ok(false),
                }
                self.0.push(prereq);
                Ok(true)
            }
        }
        if ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES {
            this.m_prereqInfo.clear()
        }
        ini.initFromINI(&mut Prerequisites(&mut this.m_prereqInfo), rules)
    }

    /// `TYPE` is a ModuleType, or 999 for the body.
    fn parseModuleName<const TYPE: i32>(ini: &mut INI, this: &mut ThingTemplate, rules: &mut Rules) -> Result<()> {
        let bad = |what: String| error("INI_INVALID_DATA", what);
        let tokenStr = ini.getNextToken()?;
        // get the tag string (it is now required)
        let moduleTagStr = ini.getNextToken()?;
        // ugh -- special case for "Body".
        let isBody = TYPE == 999;
        let moduleType = if isBody { ModuleType::MODULETYPE_BEHAVIOR } else { ModuleType(TYPE) };
        let Some(module) = findModuleTemplate(tokenStr, moduleType) else { return bad(format!("no module {}", shown(tokenStr))) };
        if (module.interfaces() & ModuleInterfaceType::MODULEINTERFACE_BODY.0 != 0) != isBody {
            return bad(if isBody { "Only Body allowed here" } else { "No Body allowed here" }.into());
        }

        let mode = this.m_moduleParsingMode;
        let isReplacing = mode == ModuleParseMode::MODULEPARSE_ADD_REMOVE_REPLACE;
        // if we're overriding, we can totally skip over this block
        if ini.getLoadType() != INILoadType::INI_LOAD_CREATE_OVERRIDES {
            this.clearCopiedFromDefaultEntries(module)
        } else if !isReplacing {
            return bad("You must use AddModule to add modules in override INI files.".into());
        }
        if isReplacing && !this.m_moduleBeingReplacedName.is_empty() && this.m_moduleBeingReplacedName.as_bytes() != module.name.as_bytes() {
            return bad(format!(
                "ReplaceModule must replace modules with another module of the same type, but you are attempting to replace a {} with a {} for Object {}.",
                shown(&this.m_moduleBeingReplacedName),
                module.name,
                shown(&this.m_nameString)
            ));
        }
        if isReplacing && !this.m_moduleBeingReplacedTag.is_empty() && this.m_moduleBeingReplacedTag.as_bytes() == moduleTagStr {
            return bad(format!(
                "ReplaceModule must specify a new, unique tag for the replaced module, but you are not doing so for {} for Object {}.",
                shown(moduleTagStr),
                shown(&this.m_nameString)
            ));
        }

        let mut data = (module.newModuleData)(ini, rules)?;
        data.setModuleTagNameKey(rules.TheNameKeyGenerator.nameToKey(moduleTagStr));
        let data = rules.moduleDatas.push(data);
        let info = match moduleType {
            ModuleType::MODULETYPE_BEHAVIOR => &mut this.m_behaviorModuleInfo,
            ModuleType::MODULETYPE_DRAW => &mut this.m_drawModuleInfo,
            _ => &mut this.m_clientUpdateModuleInfo,
        };
        let isAi = |it: u32| rules.moduleDatas.find::<AIUpdateModuleData>(it).is_some();
        if isAi(data) {
            info.retain(|it| !isAi(it.data))
        }
        info.push(ModuleInfo {
            first: module.name,
            m_moduleTag: moduleTagStr.into(),
            class: module.class,
            data,
            interfaceMask: module.interfaces(),
            copiedFromDefault: false,
            inheritable: mode == ModuleParseMode::MODULEPARSE_INHERITABLE,
            overrideableByLikeKind: mode == ModuleParseMode::MODULEPARSE_OVERRIDEABLE_BY_LIKE_KIND,
        });
        Ok(())
    }
    /// ModuleInfo::clearCopiedFromDefaultEntries, in all three lists
    fn clearCopiedFromDefaultEntries(&mut self, new: &ModuleTemplate) {
        let disallowed = self.m_kindof.testForAny(KindOfMaskType::of(IMMUNE_TO_GPS_SCRAMBLER));
        let candidate = self.m_kindof.testForAny(KindOfMaskType::of(CANDIDATE_FOR_GPS_SCRAMBLER));
        let isTrainable = self.m_isTrainable;
        let stays = |it: &ModuleInfo| {
            if it.interfaceMask & new.interfaces() == 0 || !it.copiedFromDefault {
                true
            } else if it.inheritable {
                // Don't inherit this module if it is entirely useless to us.
                RTS::GENERALS() || isTrainable || it.m_moduleTag.as_bytes() != b"ModuleTag_DefaultAutoHealBehavior"
            } else {
                // we will dump this instance, since the INI author requested a specific one of the same class, or we just do not Add these special overrideables to these kinds of templates;
                // or since one of the same interface mask has been added by caller
                it.overrideableByLikeKind && it.first != new.name && !disallowed && candidate
            }
        };
        self.m_behaviorModuleInfo.retain(stays);
        self.m_drawModuleInfo.retain(stays);
        self.m_clientUpdateModuleInfo.retain(stays)
    }

    /// Reads a block of the object within the block of the object.
    fn within(ini: &mut INI, this: &mut ThingTemplate, rules: &mut Rules, mode: ModuleParseMode) -> Result<()> {
        if this.m_moduleParsingMode != ModuleParseMode::MODULEPARSE_NORMAL {
            return error("INI_INVALID_DATA", "");
        }
        this.m_moduleParsingMode = mode;
        ini.initFromINI(this, rules)?;
        this.m_moduleParsingMode = ModuleParseMode::MODULEPARSE_NORMAL;
        Ok(())
    }
    /// Parse modules to add to the existing set of modules.
    fn parseAddModule(ini: &mut INI, this: &mut ThingTemplate, rules: &mut Rules) -> Result<()> {
        Self::within(ini, this, rules, ModuleParseMode::MODULEPARSE_ADD_REMOVE_REPLACE)
    }
    /// mark the module(s) as being "Inheritable".
    fn parseInheritableModule(ini: &mut INI, this: &mut ThingTemplate, rules: &mut Rules) -> Result<()> {
        Self::within(ini, this, rules, ModuleParseMode::MODULEPARSE_INHERITABLE)
    }
    /// mark the module(s) as being "OverrideableByLikeKind". default module will be replaced by any of the exact same class
    fn OverrideableByLikeKind(ini: &mut INI, this: &mut ThingTemplate, rules: &mut Rules) -> Result<()> {
        Self::within(ini, this, rules, ModuleParseMode::MODULEPARSE_OVERRIDEABLE_BY_LIKE_KIND)
    }
    /// Parse modules to remove from the existing set of modules.
    fn parseRemoveModule(ini: &mut INI, this: &mut ThingTemplate) -> Result<()> {
        if this.m_moduleParsingMode != ModuleParseMode::MODULEPARSE_NORMAL {
            return error("INI_INVALID_DATA", "");
        }
        let modToRemove = ini.getNextToken()?;
        match this.removeModuleInfo(modToRemove) {
            Some(_) => Ok(()),
            None => error("INI_INVALID_DATA", format!("RemoveModule {} was not found for {}.", shown(modToRemove), shown(&this.m_nameString))),
        }
    }
    /// Replace the existing tagged modules with the new modules.
    fn parseReplaceModule(ini: &mut INI, this: &mut ThingTemplate, rules: &mut Rules) -> Result<()> {
        if this.m_moduleParsingMode != ModuleParseMode::MODULEPARSE_NORMAL {
            return error("INI_INVALID_DATA", "");
        }
        let modToRemove = ini.getNextToken()?;
        let Some(name) = this.removeModuleInfo(modToRemove) else {
            return error(
                "INI_INVALID_DATA",
                format!("ReplaceModule {} was not found for {}; cannot continue.", shown(modToRemove), shown(&this.m_nameString)),
            );
        };
        this.m_moduleBeingReplacedName = name.as_bytes().into();
        this.m_moduleBeingReplacedTag = modToRemove.into();
        Self::parseAddModule(ini, this, rules)?;
        this.m_moduleBeingReplacedName.clear();
        this.m_moduleBeingReplacedTag.clear();
        Ok(())
    }
    /// Remove the module whose tag matches moduleToRemove. Gives the name of its class.
    fn removeModuleInfo(&mut self, moduleToRemove: &[u8]) -> Option<&'static str> {
        let mut removed = None;
        for info in [&mut self.m_behaviorModuleInfo, &mut self.m_drawModuleInfo, &mut self.m_clientUpdateModuleInfo] {
            info.retain(|it| {
                let isIt = it.m_moduleTag.as_bytes() == moduleToRemove;
                if isIt {
                    removed = Some(it.first)
                }
                !isIt
            })
        }
        removed
    }

    /// Parse the "maxSimultaneousOfType" keyword: most of the time, this is an UnsignedShort, but sometimes this is the keyword "DeterminedBySuperweaponRestriction"
    fn parseMaxSimultaneous(ini: &mut INI, this: &mut ThingTemplate) -> Result<()> {
        let token = ini.getNextToken()?;
        this.m_maxSimultaneousDeterminedBySuperweaponRestriction = equalNoCase(token, b"DeterminedBySuperweaponRestriction");
        this.m_maxSimultaneousOfType = if this.m_maxSimultaneousDeterminedBySuperweaponRestriction {
            0
        } else {
            match u16::try_from(INI::scanInt(token)?) {
                Ok(value) => value,
                Err(_) => return error("ERROR_BUG", "Bad value parseMaxSimultaneous"),
            }
        };
        Ok(())
    }

    /// This function is only for use by the AIUpdateModuleData::parseLocomotorSet function.
    pub fn friend_getAIModuleInfo(&self, rules: &Rules) -> Option<u32> {
        self.m_behaviorModuleInfo.iter().map(|it| it.data).find(|&it| rules.moduleDatas.find::<AIUpdateModuleData>(it).is_some())
    }

    fn setCopiedFromDefault(&mut self) {
        self.m_armorCopiedFromDefault = true;
        self.m_weaponsCopiedFromDefault = true;
        for info in [&mut self.m_behaviorModuleInfo, &mut self.m_drawModuleInfo, &mut self.m_clientUpdateModuleInfo] {
            info.iter_mut().for_each(|it| it.copiedFromDefault = true)
        }
    }
    fn validate(&mut self) {
        if self.m_shadowTextureName.is_empty() {
            // no texture given, pick a default
            self.m_shadowTextureName = if self.m_geometryInfo.m_type == GeometryType::GEOMETRY_BOX { "shadows".into() } else { "shadow".into() }
        }
    }
}

// ---- what a template is asked

impl ThingTemplate {
    /// Nobody sees it, wherever he looks: a scan from above, the place where a strike will fall, a trap in a house. Whoever names no picture gets this module from the default thing.
    pub fn drawsNothing(&self) -> bool {
        self.m_drawModuleInfo.iter().all(|module| module.first == "W3DDefaultDraw")
    }
    pub fn getName(&self) -> &AsciiString {
        &self.m_nameString
    }
    pub fn isKindOf(&self, t: KindOfType) -> bool {
        self.m_kindof.test(t)
    }
    pub fn isKindOfMulti(&self, mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType) -> bool {
        self.m_kindof.testSetAndClear(mustBeSet, mustBeClear)
    }
    pub fn isAnyKindOf(&self, anyKindOf: KindOfMaskType) -> bool {
        self.m_kindof.testForAny(anyKindOf)
    }
    pub fn getSkillPointValue(&self, level: VeterancyLevel) -> i32 {
        let value = self.m_skillPointValues[level.0 as usize];
        if value == USE_EXP_VALUE_FOR_SKILL_VALUE { self.m_experienceValues[level.0 as usize] } else { value }
    }
    pub fn getExperienceValue(&self, level: VeterancyLevel) -> i32 {
        self.m_experienceValues[level.0 as usize]
    }
    pub fn getExperienceRequired(&self, level: VeterancyLevel) -> i32 {
        self.m_experienceRequired[level.0 as usize]
    }
    pub fn isBuildableItem(&self) -> bool {
        self.m_buildCost != 0
    }
    /// The name of the sound, empty where there is none
    pub fn getAudio(&self, t: ThingTemplateAudioType) -> &AsciiString {
        &self.m_audioarray[t.0 as usize]
    }
    pub fn getPerUnitSound(&self, soundName: &[u8]) -> Option<&AsciiString> {
        self.m_perUnitSounds.iter().find(|(name, _)| name.as_bytes() == soundName).map(|(_, sound)| sound)
    }
    pub fn getPerUnitFX(&self, fxName: &[u8]) -> FXListRef {
        self.m_perUnitFX.iter().find(|(name, _)| name.as_bytes() == fxName).map_or(Ref::NONE, |(_, fx)| *fx)
    }
    /// returns true iff we have at least one weaponset that contains a weapon.
    /// returns false if we have no weaponsets, or they are all empty.
    pub fn canPossiblyHaveAnyWeapon(&self) -> bool {
        self.m_weaponTemplateSets.iter().any(WeaponTemplateSet::hasAnyWeapons)
    }
}
// ---- all templates

impl Rules {
    /// The last override of a template, which is what the functions of the original ask.
    pub fn thing(&self, at: ThingTemplateRef) -> &ThingTemplate {
        &self.TheThingFactory[self.TheThingFactory.getFinalOverride(at)]
    }
    /// The thing of this name, as the files have it, for a name that stands in something else: it knows no new name.
    pub fn thingNamed(&self, name: &[u8]) -> ThingTemplateRef {
        self.TheNameKeyGenerator.findKey(name).map_or(Ref::NONE, |key| self.TheThingFactory.find(key))
    }
    /// ThingFactory::findTemplate. It is not the final override.
    pub fn findTemplate(&mut self, name: &[u8]) -> ThingTemplateRef {
        self.TheThingFactory.find(self.TheNameKeyGenerator.nameToKey(name))
    }

    /// The same in a game, where no name is new any more
    pub fn knownTemplate(&self, name: &[u8]) -> ThingTemplateRef {
        self.TheNameKeyGenerator.findKey(name).map_or(Ref::NONE, |key| self.TheThingFactory.find(key))
    }

    pub fn thingsOfKind(&self, kind: KindOfType) -> &[ThingTemplateRef] {
        let Some(things) = self.byKind.0.get(kind.0 as usize) else { return &[] };
        things.get_or_init(|| self.TheThingFactory.iter().filter(|(_, it)| it.isKindOf(kind)).map(|(at, _)| at).collect())
    }
    pub fn isEquivalentTo(&self, this: ThingTemplateRef, tt: ThingTemplateRef) -> bool {
        match self.likeIt(tt).filter(|_| this.is_some()) {
            Some(all) => all[this.index() >> 6] >> (this.index() & 63) & 1 != 0,
            None => tt.is_some() && self.areEquivalent(this, tt),
        }
    }
    /// A bit for each template that is like this one. None while the files are read, since it may still change.
    fn likeIt(&self, tt: ThingTemplateRef) -> Option<&[u64]> {
        let all = self.equivalents.0.get(tt.index())?;
        Some(all.get_or_init(|| {
            let mut all = vec![0; self.equivalents.0.len().div_ceil(64)];
            for it in (0..self.equivalents.0.len()).filter(|it| self.areEquivalent(Ref::new(*it), tt)) {
                all[it >> 6] |= 1 << (it & 63)
            }
            all.into()
        }))
    }
    /// A bit for each template that is like one of these
    pub fn likeAnyOf(&self, all: &[ThingTemplateRef]) -> Box<[u64]> {
        let mut like = vec![0; self.TheThingFactory.room().div_ceil(64)];
        for one in all {
            match self.likeIt(*one) {
                Some(bits) => like.iter_mut().zip(bits).for_each(|(like, bits)| *like |= bits),
                None => (0..self.TheThingFactory.room()).filter(|it| self.isEquivalentTo(Ref::new(*it), *one)).for_each(|it| like[it >> 6] |= 1 << (it & 63)),
            }
        }
        like.into()
    }
    fn areEquivalent(&self, this: ThingTemplateRef, tt: ThingTemplateRef) -> bool {
        let last = |at| self.TheThingFactory.getFinalOverride(at);
        if this == tt || last(this) == last(tt) {
            return true;
        }
        let (mine, his) = (&self.TheThingFactory[this], &self.TheThingFactory[tt]);
        // This reskinned from that? That reskinned from this? This reskinned from that reskinned from?
        if mine.m_reskinnedFrom == tt || this == his.m_reskinnedFrom || (mine.m_reskinnedFrom.is_some() && mine.m_reskinnedFrom == his.m_reskinnedFrom) {
            return true;
        }
        // Is this thing a build variation of that thing or vice versa
        mine.m_buildVariations.iter().any(|it| equalNoCase(it, &his.m_nameString)) || his.m_buildVariations.iter().any(|it| equalNoCase(it, &mine.m_nameString))
    }

    /// INI::parseObjectDefinition
    pub fn parseObjectDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        rules.parseObject(ini, name, None)
    }
    /// INI::parseObjectReskinDefinition
    pub fn parseObjectReskinDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let reskinFrom = ini.getNextToken()?;
        rules.parseObject(ini, name, Some(reskinFrom))
    }
    /// ThingFactory::parseObjectDefinition
    fn parseObject(&mut self, ini: &mut INI, name: &[u8], reskinFrom: Option<&[u8]>) -> Result<()> {
        let key = self.TheNameKeyGenerator.nameToKey(name);
        let isMap = ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES;
        let known = self.TheThingFactory.find(key);
        let (at, mut template) = if known.is_none() {
            // ThingFactory::newTemplate: a copy of the default one, if that is there yet
            let standard = self.findTemplate(b"DefaultThingTemplate");
            let mut new = if standard.is_some() {
                let mut copy = self.TheThingFactory[standard].clone();
                copy.setCopiedFromDefault();
                copy
            } else {
                ThingTemplate { m_occlusionDelay: self.TheGlobalData.m_defaultOcclusionDelay, ..Default::default() }
            };
            self.m_nextTemplateID = self.m_nextTemplateID.wrapping_add(1);
            (new.m_templateID, new.m_nameString) = (self.m_nextTemplateID, name.into());
            (self.TheThingFactory.put(key, new.clone(), isMap), new)
        } else if isMap {
            // ThingFactory::newOverride: a copy of the last one
            let mut new = self.thing(known).clone();
            new.setCopiedFromDefault();
            (self.TheThingFactory.put(key, new.clone(), true), new)
        } else {
            // Two objects of one name: only a debug build complains. The second definition is read over the first.
            (known, self.TheThingFactory[known].clone())
        };
        template.m_this = at;

        if let Some(reskinFrom) = reskinFrom {
            let from = self.findTemplate(reskinFrom);
            if from.is_none() {
                return error("INI_INVALID_DATA", format!("ObjectReskin must come after the original Object ({}, {}).", shown(reskinFrom), shown(name)));
            }
            // copy the guts of that into this, but preserve this' name, id, and list-links.
            template =
                ThingTemplate { m_this: at, m_templateID: template.m_templateID, m_nameString: template.m_nameString, ..self.TheThingFactory[from].clone() };
            template.setCopiedFromDefault();
            template.m_reskinnedFrom = from;
            ini.initFromINI(&mut Reskin(&mut template), self)?
        } else {
            ini.initFromINI(&mut template, self)?
        }
        template.validate();
        self.TheThingFactory[at] = template;
        if isMap {
            self.resolveNames(at)
        }
        Ok(())
    }

    /// ThingFactory::postProcessLoad: when all templates are there, the names of what they need become references.
    pub fn resolveAllNames(&mut self) {
        let all: Vec<ThingTemplateRef> = self.TheThingFactory.iter().map(|(at, _)| at).collect();
        all.into_iter().rev().for_each(|at| self.resolveNames(at))
    }
    pub(crate) fn resolveNames(&mut self, at: ThingTemplateRef) {
        let mut prereqInfo = std::mem::take(&mut self.TheThingFactory[at].m_prereqInfo);
        for prereq in &mut prereqInfo {
            prereq.resolveNames(self);
            for unit in prereq.getAllPossibleBuildFacilityTemplates() {
                if unit.is_some() {
                    self.TheThingFactory[unit].m_isBuildFacility = true
                }
            }
        }
        let this = &mut self.TheThingFactory[at];
        this.m_prereqInfo = prereqInfo;
        // Command centers are considered factories. jba.
        this.m_isBuildFacility |= this.isKindOf(KindOfType::KINDOF_COMMANDCENTER)
    }
}

pub fn parseThingTemplate(ini: &mut INI, rules: &mut Rules) -> Result<ThingTemplateRef> {
    let token = ini.getNextToken()?;
    Ok(if isNone(token) { Ref::NONE } else { rules.findTemplate(token) })
}
