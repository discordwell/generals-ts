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

//! Translated to Rust and changed: of ObjectCreationList.cpp what the files say of things that are made: wrecks, debris, pilots, crates. What comes of it is in the crate `damage`.

use crate::*;
use enums::*;
use fields::fields;
use ini::{Fields, Rated, perFrame};
use math::basetype::Coord3D;

/// What one entry of a list does
#[derive(Clone, Debug)]
pub enum ObjectCreationNugget {
    /// CreateObject, and CreateDebris, whose names are models
    Generic(Box<GenericObjectCreationNugget>),
    ApplyRandomForce(ApplyRandomForceNugget),
    FireWeapon(FireWeaponNugget),
    Attack(AttackNugget),
    /// Aircraft that bring something
    DeliverPayload(Box<DeliverPayloadNugget>),
}

impl Rated for ObjectCreationNugget {
    fn rate(&mut self, steps: u32, parse: &str) {
        match self {
            ObjectCreationNugget::Generic(it) => it.rate(steps, parse),
            ObjectCreationNugget::ApplyRandomForce(it) => it.rate(steps, parse),
            ObjectCreationNugget::FireWeapon(it) => it.rate(steps, parse),
            ObjectCreationNugget::Attack(it) => it.rate(steps, parse),
            ObjectCreationNugget::DeliverPayload(it) => it.rate(steps, parse),
        }
    }
}

/// All that a list makes. It returns the first object that is created.
#[derive(Clone, Default, Debug)]
pub struct ObjectCreationList {
    pub m_name: AsciiString,
    pub m_nuggets: Vec<ObjectCreationNugget>,
}
pub type ObjectCreationListRef = Ref<ObjectCreationList>;
pub type ObjectCreationListStore = Overridables<ObjectCreationList>;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct FireWeaponNugget {
        m_weapon: WeaponTemplateRef, "Weapon": parseWeaponTemplate;
    }
}
fields! {
    in Rules;
    #[derive(Clone)]
    pub struct AttackNugget {
        m_numberOfShots: i32 = 1, "NumberOfShots": INI::parseInt;
        m_weaponSlot: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON, "WeaponSlot": INI::parseIndexList(TheWeaponSlotTypeNames);
        m_deliveryDecalTemplate: RadiusDecalTemplate, "DeliveryDecal": parseRadiusDecalTemplate;
        m_deliveryDecalRadius: Real, "DeliveryDecalRadius": INI::parseReal;
    }
}
#[derive(Clone, Default, Debug)]
pub struct Payload {
    pub m_payloadName: AsciiString,
    pub m_payloadCount: i32,
}
fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DeliverPayloadNugget {
        // Specific data needed to create the transport(s), internal payload, and initial physics.
        m_transportName: AsciiString, "Transport": INI::parseAsciiString;
        m_putInContainerName: AsciiString, "PutInContainer": INI::parseAsciiString;
        m_payload: Vec<Payload>, "Payload": parsePayload;
        m_formationSpacing: Real = 25.0, "FormationSpacing": INI::parseReal;
        m_convergenceFactor: Real, "WeaponConvergenceFactor": INI::parseReal;
        m_errorRadius: Real, "WeaponErrorRadius": INI::parseReal;
        m_delayDeliveryFramesMax: u32, "DelayDeliveryMax": INI::parseDurationUnsignedInt;
        m_formationSize: u32 = 1, "FormationSize": INI::parseUnsignedInt;
        m_startAtPreferredHeight: bool = true, "StartAtPreferredHeight": INI::parseBool;
        m_startAtMaxSpeed: bool, "StartAtMaxSpeed": INI::parseBool;
        /// AI specific data passed over to DeliverPayloadAIUpdate::deliver()
        m_data: DeliverPayloadData, fields;
    }
}
fn parsePayload(ini: &mut INI, all: &mut Vec<Payload>) -> Result<()> {
    let (m_payloadName, m_payloadCount) = nameAndCount(ini)?;
    all.push(Payload { m_payloadName, m_payloadCount });
    Ok(())
}
fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ApplyRandomForceNugget {
        m_spinRate: Real, "SpinRate": INI::parseAngularVelocityReal;
        m_minMag: Real, "MinForceMagnitude": perFrame(INI::parseReal);
        m_maxMag: Real, "MaxForceMagnitude": perFrame(INI::parseReal);
        m_minPitch: Real, "MinForcePitch": INI::parseAngleReal;
        m_maxPitch: Real, "MaxForcePitch": INI::parseAngleReal;
    }
}
fields! {
    in Rules;
    #[derive(Clone)]
    pub struct GenericObjectCreationNugget {
        /// A fault of the C++: only every second name is taken.
        m_names: Vec<AsciiString>, "ObjectNames": parseDebrisObjectNames, "ModelNames": parseDebrisObjectNames;
        /// The things of these names, once all are known; of debris the one thing that all debris is
        m_templates: Vec<ThingTemplateRef>;
        m_nameAreObjects: bool = true;
        m_putInContainer: AsciiString, "PutInContainer": INI::parseAsciiString;
        m_containerTemplate: ThingTemplateRef;
        m_particleSysName: AsciiString, "ParticleSystem": INI::parseAsciiString;
        m_debrisToGenerate: i32 = 1, "Count": INI::parseInt;
        m_ignorePrimaryObstacle: bool, "IgnorePrimaryObstacle": INI::parseBool;
        m_orientInForceDirection: bool, "OrientInForceDirection": INI::parseBool;
        m_extraBounciness: Real, "ExtraBounciness": INI::parseReal;
        m_extraFriction: Real, "ExtraFriction": parseFrictionPerSec;
        m_offset: Coord3D, "Offset": INI::parseCoord3D;
        /// Bits of DebrisDisposition
        m_disposition: u32 = DebrisDisposition::ON_GROUND_ALIGNED.0 as u32, "Disposition": INI::parseBitString32(DebrisDispositionNames);
        m_dispositionIntensity: Real, "DispositionIntensity": perFrame(INI::parseReal);
        m_spinRate: Real = -1.0, "SpinRate": INI::parseAngularVelocityReal;
        m_yawRate: Real = -1.0, "YawRate": INI::parseAngularVelocityReal;
        m_rollRate: Real = -1.0, "RollRate": INI::parseAngularVelocityReal;
        m_pitchRate: Real = -1.0, "PitchRate": INI::parseAngularVelocityReal;
        m_minMag: Real, "MinForceMagnitude": perFrame(INI::parseReal);
        m_maxMag: Real, "MaxForceMagnitude": perFrame(INI::parseReal);
        m_minPitch: Real, "MinForcePitch": INI::parseAngleReal;
        m_maxPitch: Real, "MaxForcePitch": INI::parseAngleReal;
        m_minFrames: u32, "MinLifetime": INI::parseDurationUnsignedInt;
        m_maxFrames: u32, "MaxLifetime": INI::parseDurationUnsignedInt;
        m_spreadFormation: bool, "SpreadFormation": INI::parseBool;
        m_minDistanceAFormation: Real, "MinDistanceAFormation": INI::parseReal;
        m_minDistanceBFormation: Real, "MinDistanceBFormation": INI::parseReal;
        m_maxDistanceFormation: Real, "MaxDistanceFormation": INI::parseReal;
        m_fadeIn: bool, "FadeIn": INI::parseBool;
        m_fadeOut: bool, "FadeOut": INI::parseBool;
        m_fadeFrames: u32, "FadeTime": INI::parseDurationUnsignedInt;
        m_fadeSoundName: AsciiString, "FadeSound": INI::parseAsciiString;
        m_preserveLayer: bool = true, "PreserveLayer": INI::parseBool;
        m_diesOnBadLand: bool, "DiesOnBadLand": INI::parseBool;

        // Of objects
        /// The created stuff will be added to the Contain module of the SourceObject
        m_containInsideSourceObject: bool, "ContainInsideSourceObject": INI::parseBool;
        m_objectCount: i32, "ObjectCount": INI::parseInt;
        m_inheritsVeterancy: bool, "InheritsVeterancy": INI::parseBool;
        m_skipIfSignificantlyAirborne: bool, "SkipIfSignificantlyAirborne": INI::parseBool;
        m_invulnerableTime: u32, "InvulnerableTime": INI::parseDurationUnsignedInt;
        m_minHealth: Real = 1.0, "MinHealth": INI::parsePercentToReal;
        m_maxHealth: Real = 1.0, "MaxHealth": INI::parsePercentToReal;
        m_requiresLivePlayer: bool, "RequiresLivePlayer": INI::parseBool;

        // Of debris
        m_mass: Real, "Mass": INI::parsePositiveNonZeroReal;
        /// How often a set of animations stands there: one of them is drawn by the logic's chance.
        m_animSets: Vec<[AsciiString; 3]>;
        m_fxFinal: FXListRef, "FXFinal": parseFXList;
        m_okToChangeModelColor: bool, "OkToChangeModelColor": INI::parseBool;
        m_bounceSound: AsciiString, "BounceSound": parseAudioEventRTS;
        "AnimationSet": |ini: &mut INI, it: &mut GenericObjectCreationNugget| {
            it.m_animSets.push([ini.getNextAsciiString(), ini.getNextAsciiString(), ini.getNextAsciiString()]);
            Ok(())
        };
        // Which machines leave it away and what shadow it has: the picture's
        "MinLODRequired": |ini: &mut INI, _: &mut GenericObjectCreationNugget| ini.getNextToken().map(|_| ());
        "Shadow": |ini: &mut INI, _: &mut GenericObjectCreationNugget| ini.getNextToken().map(|_| ());
    }
}

fn parseDebrisObjectNames(ini: &mut INI, names: &mut Vec<AsciiString>) -> Result<()> {
    names.push(ini.getNextToken()?.into());
    while ini.getNextTokenOrNull().is_some()
        && let Some(name) = ini.getNextTokenOrNull()
    {
        names.push(name.into())
    }
    Ok(())
}

impl Fields<Rules> for ObjectCreationList {
    fn field(&mut self, name: &str, ini: &mut INI, rules: &mut Rules) -> Result<bool> {
        fn read<T: Fields<Rules>>(mut it: T, ini: &mut INI, rules: &mut Rules) -> Result<T> {
            ini.initFromINI(&mut it, rules)?;
            Ok(it)
        }
        self.m_nuggets.push(match name {
            "CreateObject" => ObjectCreationNugget::Generic(Box::new(read(GenericObjectCreationNugget::default(), ini, rules)?)),
            "CreateDebris" => {
                ObjectCreationNugget::Generic(Box::new(read(GenericObjectCreationNugget { m_nameAreObjects: false, ..Default::default() }, ini, rules)?))
            }
            "ApplyRandomForce" => ObjectCreationNugget::ApplyRandomForce(read(Default::default(), ini, rules)?),
            "FireWeapon" => ObjectCreationNugget::FireWeapon(read(Default::default(), ini, rules)?),
            "Attack" => ObjectCreationNugget::Attack(read(Default::default(), ini, rules)?),
            "DeliverPayload" => ObjectCreationNugget::DeliverPayload(Box::new(read(Default::default(), ini, rules)?)),
            _ => return Ok(false),
        });
        Ok(true)
    }
}

/// The thing that all debris is
const GENERIC_DEBRIS: &[u8] = b"GenericDebris";

impl ObjectCreationListStore {
    pub fn parseObjectCreationListDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let key = rules.TheNameKeyGenerator.nameToKey(name);
        // One of the same name takes its place, also in a map.
        let mut ocl = ObjectCreationList { m_name: name.into(), ..Default::default() };
        ini.initFromINI(&mut ocl, rules)?;
        rules.TheObjectCreationListStore.put(key, ocl, false);
        Ok(())
    }
    /// When all files are read: the original looks for the things when it makes them.
    pub fn postProcessLoad(rules: &mut Rules) {
        let mut lists = std::mem::take(&mut rules.TheObjectCreationListStore);
        let all: Vec<ObjectCreationListRef> = lists.iter().map(|(at, _)| at).collect();
        let mut find = |name: &[u8]| if name.is_empty() { Ref::NONE } else { rules.TheThingFactory.find(rules.TheNameKeyGenerator.nameToKey(name)) };
        for nugget in all.iter().flat_map(|at| std::mem::take(&mut lists[*at].m_nuggets).into_iter().map(|nugget| (*at, nugget))).collect::<Vec<_>>() {
            let (at, mut nugget) = nugget;
            if let ObjectCreationNugget::Generic(it) = &mut nugget {
                it.m_templates = it.m_names.iter().map(|name| find(if it.m_nameAreObjects { &name[..] } else { GENERIC_DEBRIS })).collect();
                it.m_containerTemplate = find(&it.m_putInContainer)
            }
            lists[at].m_nuggets.push(nugget)
        }
        rules.TheObjectCreationListStore = lists
    }
}
impl Rules {
    pub fn findObjectCreationList(&mut self, name: &[u8]) -> ObjectCreationListRef {
        if isNone(name) { Ref::NONE } else { self.TheObjectCreationListStore.find(self.TheNameKeyGenerator.nameToKey(name)) }
    }
}
pub fn parseObjectCreationList(ini: &mut INI, rules: &mut Rules) -> Result<ObjectCreationListRef> {
    Ok(rules.findObjectCreationList(ini.getNextToken()?))
}
