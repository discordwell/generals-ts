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

//! Translated to Rust and changed: of TerrainRoads.h, TerrainRoads.cpp and INITerrainBridge.cpp what the files say of bridges. Roads are the picture's alone.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::RGBColor;

const STATES: usize = BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize;
const TOWERS: usize = BridgeTowerType::BRIDGE_MAX_TOWERS.0 as usize;
type EffectNames = [[AsciiString; MAX_BRIDGE_BODY_FX as usize]; STATES];

fields! {
    in Rules;
    /// Terrain road description, of a bridge
    #[derive(Clone)]
    pub struct TerrainRoadType {
        m_name: AsciiString;
        m_bridgeScale: Real = 1.0, "BridgeScale": INI::parseReal;
        m_scaffoldObjectName: AsciiString, "ScaffoldObjectName": INI::parseAsciiString;
        m_scaffoldSupportObjectName: AsciiString, "ScaffoldSupportObjectName": INI::parseAsciiString;
        /// color for this bridge on the radar
        m_radarColor: RGBColor, "RadarColor": INI::parseRGBColor;
        m_transitionEffectsHeight: Real, "TransitionEffectsHeight": INI::parseReal;
        /// for *each* fx/ocl we will make this many of them on the bridge area
        m_numFXPerType: i32, "NumFXPerType": INI::parseCount;
        m_bridgeModelName: AsciiString, "BridgeModelName": INI::parseAsciiString;
        m_texture: AsciiString, "Texture": INI::parseAsciiString;
        m_bridgeModelNameDamaged: AsciiString, "BridgeModelNameDamaged": INI::parseAsciiString;
        m_textureDamaged: AsciiString, "TextureDamaged": INI::parseAsciiString;
        m_bridgeModelNameReallyDamaged: AsciiString, "BridgeModelNameReallyDamaged": INI::parseAsciiString;
        m_textureReallyDamaged: AsciiString, "TextureReallyDamaged": INI::parseAsciiString;
        m_bridgeModelNameBroken: AsciiString, "BridgeModelNameBroken": INI::parseAsciiString;
        m_textureBroken: AsciiString, "TextureBroken": INI::parseAsciiString;
        /// object names for the targetable towers on the bridge
        m_towerObjectName: [AsciiString; TOWERS], "TowerObjectNameFromLeft": place(0, INI::parseAsciiString), "TowerObjectNameFromRight": place(1, INI::parseAsciiString), "TowerObjectNameToLeft": place(2, INI::parseAsciiString), "TowerObjectNameToRight": place(3, INI::parseAsciiString);
        // the following strings are for repair/damage transition events, what sounds to
        // play and a collection of OCL and FX lists to play over the bridge area
        m_damageToSoundString: [AsciiString; STATES], "DamagedToSound": place(1, INI::parseAsciiString);
        m_repairedToSoundString: [AsciiString; STATES], "RepairedToSound": place(1, INI::parseAsciiString);
        m_damageToOCLString: EffectNames;
        m_damageToFXString: EffectNames;
        m_repairedToOCLString: EffectNames;
        m_repairedToFXString: EffectNames;
        "TransitionToOCL": TerrainRoadType::parseTransitionToOCL;
        "TransitionToFX": TerrainRoadType::parseTransitionToFX;
    }
}
pub type TerrainRoadTypeRef = Ref<TerrainRoadType>;

/// In the form of Transition:<Damage|Repair> ToState:<BODYTYPE> EffectNum:<INT> OCL:<OCL NAME>, or FX: whether it is damage, to which state, which effect, and its name
fn parseTransition(ini: &mut INI, what: &str) -> Result<(bool, usize, usize, AsciiString)> {
    let token = ini.getNextSubToken("Transition")?;
    let damageTransition = equalNoCase(token, b"Damage");
    if !damageTransition && !equalNoCase(token, b"Repair") {
        return error("INI_INVALID_DATA", "neither Damage nor Repair");
    }
    let state = INI::scanIndexList(ini.getNextSubToken("ToState")?, TheBodyDamageTypeNames)?;
    let effectNum = INI::scanInt(ini.getNextSubToken("EffectNum")?)?;
    if !(1..=MAX_BRIDGE_BODY_FX).contains(&effectNum) {
        return error("INI_INVALID_DATA", "there are three effects");
    }
    Ok((damageTransition, state as usize, effectNum as usize - 1, ini.getNextSubToken(what)?.into()))
}
impl TerrainRoadType {
    fn parseTransitionToOCL(ini: &mut INI, this: &mut TerrainRoadType) -> Result<()> {
        let (damageTransition, state, effect, name) = parseTransition(ini, "OCL")?;
        let names = if damageTransition { &mut this.m_damageToOCLString } else { &mut this.m_repairedToOCLString };
        names[state][effect] = name;
        Ok(())
    }
    fn parseTransitionToFX(ini: &mut INI, this: &mut TerrainRoadType) -> Result<()> {
        let (damageTransition, state, effect, name) = parseTransition(ini, "FX")?;
        let names = if damageTransition { &mut this.m_damageToFXString } else { &mut this.m_repairedToFXString };
        names[state][effect] = name;
        Ok(())
    }
}

impl Rules {
    /// A list of effects by a name that stands in another list, and NONE where that is empty
    pub fn fxListOf(&self, name: &[u8]) -> FXListRef {
        self.TheNameKeyGenerator.findKey(name).map_or(Ref::NONE, |key| self.TheFXListStore.find(key))
    }
    pub fn objectCreationListOf(&self, name: &[u8]) -> ObjectCreationListRef {
        self.TheNameKeyGenerator.findKey(name).map_or(Ref::NONE, |key| self.TheObjectCreationListStore.find(key))
    }
    /// TerrainRoadCollection::findBridge
    pub fn findBridge(&self, name: &[u8]) -> Option<&TerrainRoadType> {
        let at = self.TheTerrainRoads.find(self.TheNameKeyGenerator.findKey(name)?);
        at.is_some().then(|| &self.TheTerrainRoads[at])
    }
    pub fn parseTerrainBridgeDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        // a bridge that is there already is an error, too
        if rules.findBridge(name).is_some() {
            return error("INI_INVALID_DATA", "there is a bridge of this name");
        }
        // set defaults from the default bridge. A fault of the original: it takes the towers, sounds and effects from the new bridge itself, so they stay empty.
        let defaultBridge = rules.findBridge(b"DefaultBridge").map(|from| TerrainRoadType {
            m_texture: from.m_texture.clone(),
            m_bridgeScale: from.m_bridgeScale,
            m_bridgeModelName: from.m_bridgeModelName.clone(),
            m_bridgeModelNameDamaged: from.m_bridgeModelNameDamaged.clone(),
            m_bridgeModelNameReallyDamaged: from.m_bridgeModelNameReallyDamaged.clone(),
            m_bridgeModelNameBroken: from.m_bridgeModelNameBroken.clone(),
            m_textureDamaged: from.m_textureDamaged.clone(),
            m_textureReallyDamaged: from.m_textureReallyDamaged.clone(),
            m_textureBroken: from.m_textureBroken.clone(),
            m_transitionEffectsHeight: from.m_transitionEffectsHeight,
            m_numFXPerType: from.m_numFXPerType,
            ..Default::default()
        });
        let mut bridge = TerrainRoadType { m_name: name.into(), ..defaultBridge.unwrap_or_default() };
        ini.initFromINI(&mut bridge, rules)?;
        // One of a map stays, as in the original, until the files are read anew.
        rules.TheTerrainRoads.put(rules.TheNameKeyGenerator.nameToKey(name), bridge, false);
        Ok(())
    }
}
