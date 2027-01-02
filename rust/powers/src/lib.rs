//! Special powers and abilities, superweapons, mines, battle plans, hackers.

mod actionmanager;
mod baikonurlaunchpower;
mod battleplanupdate;
mod cashbountypower;
mod cashhackspecialpower;
mod cleanupareapower;
mod cleanuphazardupdate;
mod commandbuttonhuntupdate;
mod defectorspecialpower;
mod dynamicshroudclearingrangeupdate;
mod fireweaponpower;
mod generateminefieldbehavior;
mod hackinternetaiupdate;
mod minefieldbehavior;
mod objectpowers;
mod oclspecialpower;
mod oclupdate;
mod overchargebehavior;
mod particleuplinkcannonupdate;
mod powerplantupdate;
mod radarupdate;
mod radiusdecalupdate;
mod specialability;
mod specialabilityupdate;
mod specialpowermodule;
mod spyvisionspecialpower;
mod spyvisionupdate;
mod stickybombupdate;
pub use actionmanager::*;
pub use baikonurlaunchpower::*;
pub use battleplanupdate::*;
pub use cashbountypower::*;
pub use cashhackspecialpower::*;
pub use cleanupareapower::*;
pub use cleanuphazardupdate::*;
pub use commandbuttonhuntupdate::*;
pub use defectorspecialpower::*;
pub use dynamicshroudclearingrangeupdate::*;
pub use fireweaponpower::*;
pub use generateminefieldbehavior::*;
pub use hackinternetaiupdate::*;
pub use minefieldbehavior::*;
pub use objectpowers::*;
pub use oclspecialpower::*;
pub use oclupdate::*;
pub use overchargebehavior::*;
pub use particleuplinkcannonupdate::*;
pub use powerplantupdate::*;
pub use radarupdate::*;
pub use radiusdecalupdate::*;
pub use specialability::*;
pub use specialabilityupdate::*;
pub use specialpowermodule::*;
pub use spyvisionspecialpower::*;
pub use spyvisionupdate::*;
pub use stickybombupdate::*;

use enums::*;
use math::basetype::Coord3D;
use object::*;
use world::{Class, Is};

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    // `power` is asked of the one thing that has it.
    fn of(w: &W, object: Obj, power: SpecialPowerTemplateRef) -> Option<Idx<SpecialPowerModule>> {
        Object::getSpecialPowerModule(w, object, power)
    }
    slots::Object_isUsingAbility
        .fill(|w, object, ability| Object::findSpecialAbilityUpdate(w, object, ability).is_some_and(|it| SpecialPowerUpdateInterface::isActive(w, it.up())));
    slots::SpecialPowerModule_isReady.fill(|w, object, power| of(w, object, power).is_some_and(|it| SpecialPowerModule::isReady(w, it)));
    slots::SpecialPowerModule_getReadyFrame.fill(|w, object, power| of(w, object, power).map_or(u32::MAX, |it| SpecialPowerModule::getReadyFrame(w, it)));
    slots::SpecialPowerModule_setReadyFrame.fill(|w, object, power, frame| {
        if let Some(it) = of(w, object, power) {
            SpecialPowerModule::setReadyFrame(w, it, frame)
        }
    });
    slots::SpecialPowerModule_pauseCountdown.fill(|w, object, power, pause| {
        if let Some(it) = of(w, object, power) {
            SpecialPowerModule::pauseCountdown(w, it, pause)
        }
    });
    slots::SpecialPowerModule_doSpecialPowerAtLocation.fill(|w, object, power, loc, angle, commandOptions| {
        if let Some(it) = of(w, object, power) {
            Use::Place(*loc, angle).with(&mut w.be(object), it, commandOptions)
        }
    });
    slots::SpecialPowerModule_doSpecialPowerAtObject.fill(|w, object, power, target, commandOptions| {
        if let Some(it) = of(w, object, power) {
            Use::At(target).with(&mut w.be(object), it, commandOptions)
        }
    });
    slots::SpecialPowerModule_onScience.fill(|w, object, science| {
        for it in specialPowers(w, object) {
            if SpecialPowerModule::getSpecialPowerTemplate(w, it).is_some_and(|power| power.m_requiredScience == science) {
                SpecialPowerModuleInterface::onSpecialPowerCreation(&mut w.be(object), it);
                // Whoever buys a power need not wait for it.
                let now = w.getFrame();
                SpecialPowerModule::setReadyFrame(w, it, now)
            }
        }
    });
    slots::Object_doSpecialPower.fill(|w, object, power, options, forced| Object::usePower(w, object, power, Use::Here, options, forced));
    slots::Object_doSpecialPowerAtObject.fill(|w, object, power, target, options, forced| Object::usePower(w, object, power, Use::At(target), options, forced));
    slots::Object_doSpecialPowerAtLocation
        .fill(|w, object, power, loc, angle, options, forced| Object::usePower(w, object, power, Use::Place(*loc, angle), options, forced));
    slots::Object_doSpecialPowerUsingWaypoints
        .fill(|w, object, power, way, options, forced| Object::usePower(w, object, power, Use::Way(way), options, forced));
    slots::Object_setVisionSpied.fill(setVisionSpied);
    slots::ActionManager_canHijackVehicle.fill(ActionManager::canHijackVehicle);
    slots::ActionManager_canDoSpecialPower.fill(|w, object, power, target, loc, source, options| match (target, loc) {
        (Some(target), _) => ActionManager::canDoSpecialPowerAtObject(w, object, target, source, power, options, false),
        (None, Some(loc)) => ActionManager::canDoSpecialPowerAtLocation(w, object, loc, source, power, None, options, false),
        (None, None) => ActionManager::canDoSpecialPower(w, object, power, source, options, false),
    });
    slots::AIGroup_groupDoSpecialPower.fill(|w, group, power, options| groupDoSpecialPower(w, group, power, Use::Here, None, options));
    slots::AIGroup_groupDoSpecialPowerAtLocation
        .fill(|w, group, power, loc, angle, inWay, options| groupDoSpecialPower(w, group, power, Use::Place(*loc, angle), inWay, options));
    slots::AIGroup_groupDoSpecialPowerAtObject.fill(|w, group, power, target, options| groupDoSpecialPower(w, group, power, Use::At(target), None, options));
    slots::AIGroup_groupOverrideSpecialPowerDestination.fill(|w, group, _, loc, _| groupOverrideSpecialPowerDestination(w, group, loc));
    slots::Object_defect.fill(Object::defect);
    slots::Object_checkAndDetonateBoobyTrap.fill(Object::checkAndDetonateBoobyTrap);
    slots::Player_getSpecialPowerReadyFrame
        .fill(|w, whose, power| Object::getControllingPlayer(w, whose).and_then(|player| w[player].getSpecialPowerReadyFrame(power)));
    slots::Player_resetOrStartSpecialPowerReadyFrame.fill(|w, whose, power| {
        let Some(player) = Object::getControllingPlayer(w, whose) else { return };
        // The first time it only begins to be kept.
        let isKnown = w[player].getSpecialPowerReadyFrame(power).is_some();
        let frame = w.getFrame().wrapping_add(if isKnown { power.m_reloadTime } else { 0 });
        w[player].expressSpecialPowerReadyFrame(power, frame)
    });
    slots::OverchargeBehavior_isOverchargeActive
        .fill(|w, object| Object::findModule::<OverchargeBehavior>(w, object).is_some_and(|it| w[it].m_overchargeActive));
    slots::RadiusDecalUpdate_createRadiusDecal.fill(RadiusDecalUpdate::createRadiusDecal);
    slots::StickyBombUpdate_transferBombs.fill(StickyBombUpdate::transferBombs);
    slots::Player_joinBattlePlans.fill(joinBattlePlans);
    slots::AIGroup_groupHackInternet.fill(|w, group, source| {
        for object in group {
            if let Some(ai) = w[*object].m_ai {
                let mut w = w.be(*object);
                let ai = w.mine(ai);
                AIInterface::aiDoCommand(&mut w, ai, &AICommandParms::new(AICommandType::AICMD_HACK_INTERNET, source))
            }
        }
    });
    slots::LandMineInterface_disarm.fill(|w, mine| {
        let found = Object::findModule::<MinefieldBehavior>(w, mine);
        found.into_iter().for_each(|it| MinefieldBehavior::disarm(w, it));
        found.is_some()
    });
    slots::AIGroup_groupToggleOvercharge.fill(|w, group, _| {
        for it in group.iter().filter_map(|object| Object::findModule::<OverchargeBehavior>(w, *object)).collect::<Vec<_>>() {
            OverchargeBehavior::toggle(w, it)
        }
    });
}

// ---- what several of them need

/// ThingFactory::findTemplate, by a name that the files give a module
pub(crate) fn findTemplate(w: &W, name: &[u8]) -> ThingTemplateRef {
    let rules = rules(w);
    rules.TheNameKeyGenerator.findKey(name).map_or(ThingTemplateRef::NONE, |key| rules.TheThingFactory.find(key))
}
/// A model condition of whose turn it is
pub(crate) fn condition(w: &mut W, which: ModelConditionFlagType, isOn: bool) {
    let me = w.me();
    if w[me].m_modelCondition.test(which) != isOn {
        w[me].m_modelCondition.set(which, isOn)
    }
}
/// TerrainLogic::getGroundHeight
pub(crate) fn groundHeight(w: &W, x: Real, y: Real) -> Real {
    TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND)
}
/// Whose turn it is goes when the frame is over.
pub(crate) fn destroyMe(w: &mut W) {
    let me = w.me().idx();
    w.then(rank::DAMAGE, me, move |w| TheGameLogic_destroyObject(w, me))
}
/// setWakeFrame for a module of somebody else, in a deed
pub(crate) fn wake<T: Class + Is<UpdateModule>>(w: &mut Now, whose: Obj, module: Idx<T>, delay: SleepTime) {
    let mut w = w.be(whose);
    let module = w.mine(module);
    setWakeFrame(&mut w, module, delay)
}
/// The ground at the edge of the map: where it is nearest, or in the corner that is farthest.
pub(crate) fn edgePoint(w: &W, from: &Coord3D, farthest: bool) -> Coord3D {
    let extent = TerrainLogic_getExtent(w);
    let (lo, hi, mut to) = (extent.lo, extent.hi, *from);
    if farthest {
        to.x = if from.x < (hi.x - lo.x) / 2.0 { hi.x } else { lo.x };
        to.y = if from.y < (hi.y - lo.y) / 2.0 { hi.y } else { lo.y }
    } else {
        let distances = [(from.y - lo.y).abs(), (from.x - hi.x).abs(), (from.y - hi.y).abs(), (from.x - lo.x).abs()];
        let mut best = 0;
        for at in 1..4 {
            if distances[at] < distances[best] {
                best = at
            }
        }
        match best {
            0 => to.y = lo.y,
            1 => to.x = hi.x,
            2 => to.y = hi.y,
            _ => to.x = lo.x,
        }
    }
    to.z = groundHeight(w, to.x, to.y);
    to
}
/// GeometryInfo::makeRandomOffsetWithinFootprint
pub(crate) fn randomOffsetWithin(w: &mut W, shape: &GeometryInfo) -> Coord3D {
    let (kind, major, minor) = (shape.m_type, shape.m_majorRadius, shape.m_minorRadius);
    if kind == GeometryType::GEOMETRY_BOX {
        let x = w.real(-major, major);
        return Coord3D { x, y: w.real(-minor, minor), z: 0.0 };
    }
    // this is a better technique than the more obvious radius-and-angle one, because the latter tends to clump more towards the center.
    loop {
        let x = w.real(-major, major);
        let y = w.real(-major, major);
        if x * x + y * y <= major * major {
            return Coord3D { x, y, z: 0.0 };
        }
    }
}
/// Object::setShroudClearingRange: and what it sees is worked out anew.
pub fn setShroudClearingRange(w: &mut Now, this: Obj, range: Real) {
    if w[this].m_shroudClearingRange != range {
        w[this].m_shroudClearingRange = range;
        looksAnew(w, this)
    }
}
/// Whoever is being made stands at 0,0,0 until somebody puts him somewhere. He does not look there: with a battle plan for more sight each new unit would show that corner of the map.
pub(crate) fn looksAnew(w: &mut Now, this: Obj) {
    if *w[this].getPosition() != Coord3D::default() {
        Object_handlePartitionCellMaintenance(w, this)
    }
}
