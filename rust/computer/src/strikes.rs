//! Not in the original: what a computer player of the level Brutal does with the powers of its general, its superweapons and its aircraft. It fires as a player does, by the order of a button, where it knows the most of an enemy: so nobody is
//! hit in a place that none of its own has ever seen, and one who has moved on since he was seen is missed.

use crate::known::isKnownAs;
use crate::worth::{fighter, isSoldierKind};
use crate::*;
use SpecialPowerType as T;
use members::members;

/// What a small strike and a superweapon have to be worth, in money
const WORTH_A_STRIKE: Real = 1500.0;
const WORTH_A_SUPERWEAPON: Real = 4000.0;
/// Soldiers are there where they were so many seconds ago.
const JUST_SEEN: i32 = 4;

/// What for
pub enum Use {
    /// It harms whoever stands there: soldiers, buildings or both
    Harm { radius: Real, buildings: bool, isLarge: bool },
    /// It brings soldiers of its own.
    Land,
    /// It lets it see.
    Look,
    /// It helps its own there.
    Help,
    /// It takes money out of a building.
    Steal,
}
fn useOf(kind: T, radius: Real) -> Option<Use> {
    let radius = if radius > 60.0 { radius } else { 60.0 };
    Some(match kind {
        T::SPECIAL_DAISY_CUTTER
        | T::AIRF_SPECIAL_DAISY_CUTTER
        | T::SPECIAL_CARPET_BOMB
        | T::AIRF_SPECIAL_CARPET_BOMB
        | T::SPECIAL_CHINA_CARPET_BOMB
        | T::EARLY_SPECIAL_CHINA_CARPET_BOMB
        | T::SPECIAL_NAPALM_STRIKE
        | T::SPECIAL_ANTHRAX_BOMB
        | T::SPECIAL_BLACK_MARKET_NUKE
        | T::SUPR_SPECIAL_CRUISE_MISSILE
        | T::SPECIAL_ARTILLERY_BARRAGE
        | T::SPECIAL_BATTLESHIP_BOMBARDMENT => Use::Harm { radius, buildings: true, isLarge: false },
        T::SPECIAL_A10_THUNDERBOLT_STRIKE | T::AIRF_SPECIAL_A10_THUNDERBOLT_STRIKE | T::SPECIAL_SPECTRE_GUNSHIP | T::AIRF_SPECIAL_SPECTRE_GUNSHIP => {
            Use::Harm { radius, buildings: true, isLarge: false }
        }
        T::SPECIAL_EMP_PULSE | T::SPECIAL_LEAFLET_DROP | T::EARLY_SPECIAL_LEAFLET_DROP => Use::Harm { radius, buildings: false, isLarge: false },
        T::SPECIAL_NEUTRON_MISSILE
        | T::NUKE_SPECIAL_NEUTRON_MISSILE
        | T::SUPW_SPECIAL_NEUTRON_MISSILE
        | T::SPECIAL_SCUD_STORM
        | T::SPECIAL_PARTICLE_UPLINK_CANNON
        | T::SUPW_SPECIAL_PARTICLE_UPLINK_CANNON
        | T::LAZR_SPECIAL_PARTICLE_UPLINK_CANNON => Use::Harm { radius, buildings: true, isLarge: true },
        T::SPECIAL_PARADROP_AMERICA | T::INFA_SPECIAL_PARADROP_AMERICA | T::SPECIAL_TANK_PARADROP | T::SPECIAL_AMBUSH | T::SPECIAL_TERROR_CELL => Use::Land,
        T::SPECIAL_SPY_SATELLITE | T::SPECIAL_RADAR_VAN_SCAN | T::SPECIAL_SPY_DRONE => Use::Look,
        T::SPECIAL_FRENZY
        | T::EARLY_SPECIAL_FRENZY
        | T::SPECIAL_REPAIR_VEHICLES
        | T::EARLY_SPECIAL_REPAIR_VEHICLES
        | T::SPECIAL_GPS_SCRAMBLER
        | T::SLTH_SPECIAL_GPS_SCRAMBLER => Use::Help,
        T::SPECIAL_CASH_HACK => Use::Steal,
        _ => return None,
    })
}

/// For a science that brings no power at all, but another soldier or better ones
const OF_LITTLE_USE: i32 = 20;
/// What a general learns first, when he may choose: what brings money with each enemy that falls, then what strikes, then what helps his own
fn worthLearning(kind: T) -> i32 {
    match kind {
        T::SPECIAL_CASH_BOUNTY => 100,
        T::SPECIAL_CASH_HACK => 80,
        T::SPECIAL_A10_THUNDERBOLT_STRIKE
        | T::AIRF_SPECIAL_A10_THUNDERBOLT_STRIKE
        | T::SPECIAL_ARTILLERY_BARRAGE
        | T::SPECIAL_DAISY_CUTTER
        | T::AIRF_SPECIAL_DAISY_CUTTER => 70,
        T::SPECIAL_SPECTRE_GUNSHIP | T::AIRF_SPECIAL_SPECTRE_GUNSHIP | T::SPECIAL_ANTHRAX_BOMB => 65,
        T::SPECIAL_CARPET_BOMB | T::AIRF_SPECIAL_CARPET_BOMB | T::SPECIAL_CHINA_CARPET_BOMB | T::EARLY_SPECIAL_CHINA_CARPET_BOMB => 60,
        T::SPECIAL_REPAIR_VEHICLES | T::EARLY_SPECIAL_REPAIR_VEHICLES | T::SPECIAL_FRENZY | T::EARLY_SPECIAL_FRENZY | T::SPECIAL_EMP_PULSE => 50,
        T::SPECIAL_PARADROP_AMERICA | T::INFA_SPECIAL_PARADROP_AMERICA | T::SPECIAL_TANK_PARADROP | T::SPECIAL_AMBUSH => 40,
        T::SPECIAL_LEAFLET_DROP | T::EARLY_SPECIAL_LEAFLET_DROP => 30,
        _ => 5,
    }
}

#[members(Strikes)]
impl AISkirmishPlayer {
    /// The points of its general go to the best that can be had for them now. Those that only make a power larger count as the power.
    pub(crate) fn learn(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let player = w[this].m_player;
        if w[player].m_sciencePurchasePoints <= 0 {
            return;
        }
        let all = &rules(w).TheScienceStore;
        let worth = |science: ScienceType| {
            let (mut at, mut best) = (Some(science), OF_LITTLE_USE);
            // Down the chain of what has to be learned before: the power stands at its first link.
            for _ in 0..4 {
                let Some(it) = at else { break };
                let power =
                    rules(w).TheSpecialPowerStore.iter().filter(|(_, power)| power.m_requiredScience == it).map(|(_, power)| worthLearning(power.m_type)).max();
                if let Some(power) = power {
                    best = power;
                    break;
                }
                at = all.findScienceInfo(it).and_then(|info| info.m_prereqSciences.iter().copied().find(|other| getSciencePurchaseCost(w, *other) > 0))
            }
            best
        };
        // What stands in the menu of this general. The rules let him learn what only another one can use, too.
        let own = &rules(w).ThePlayerTemplateStore[w[player].m_playerTemplate];
        let menus = [&own.m_purchaseScienceCommandSetRank1, &own.m_purchaseScienceCommandSetRank3, &own.m_purchaseScienceCommandSetRank8];
        let buttons = menus.into_iter().flat_map(|menu| commandsOf(w, menu)).filter(|button| button.is_some());
        let sciences = buttons.flat_map(|button| rules(w).commandButton(button).m_science.iter().copied());
        // A point that could only buy something of little use waits for a higher rank. At the fifth there is nothing more to wait for.
        let waits = w[player].m_rankLevel < 5;
        let isOne = |science: &ScienceType| Player::isCapableOfPurchasingScience(w, player, *science) && !(waits && worth(*science) <= OF_LITTLE_USE);
        let sciences = sciences.filter(isOne);
        let best = sciences
            .map(|science| (worth(science), science))
            .fold(None::<(i32, ScienceType)>, |best, it| if best.is_none_or(|best| it.0 > best.0) { Some(it) } else { best });
        if let Some((_, science)) = best {
            Player::attemptToPurchaseScience(w, player, science);
        }
    }
    /// Every power that is ready, of all that it has, and then its aircraft
    pub(crate) fn strike(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let player = w[this].m_player;
        let all: Vec<Obj> =
            Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead() && Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)).collect();
        for it in all {
            for power in Self::powersOf(w, it) {
                let template = rules(w).specialPower(power);
                let hasScience = template.m_requiredScience == ScienceType::SCIENCE_INVALID || w[player].hasScience(template.m_requiredScience);
                if !hasScience || !SpecialPowerModule_isReady(w, it, power) {
                    continue;
                }
                if template.m_type == T::SPECIAL_CHANGE_BATTLE_PLANS {
                    Self::choosePlan(w, it, template.m_id);
                    continue;
                }
                let Some(what) = useOf(template.m_type, template.m_radiusCursorRadius) else { continue };
                let (id, target) = (template.m_id, Self::targetFor(w, this, &what));
                match (what, target) {
                    (Use::Steal, Some((_, whom))) => {
                        if let Some(building) = w.findObjectByID(whom) {
                            AIGroup_groupDoSpecialPowerAtObject(w, &[it], id, building, 0)
                        }
                    }
                    (_, Some((at, _))) => {
                        let at = Coord3D { z: TerrainLogic_getLayerHeight(w, at.x, at.y, PathfindLayerEnum::LAYER_GROUND), ..at };
                        AIGroup_groupDoSpecialPowerAtLocation(w, &[it], id, &at, INVALID_ANGLE, None, 0)
                    }
                    _ => {}
                }
            }
        }
        Self::fly(w, this)
    }
    /// The powers of a building, by the modules that it has for them
    fn powersOf(w: &W, it: Obj) -> Vec<SpecialPowerTemplateRef> {
        let modules = w[it].m_behaviors.iter().filter_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module));
        modules.map(|module| data::<SpecialPowerModuleData>(w, module).m_specialPowerTemplate).filter(|power| power.is_some()).collect()
    }
    /// More damage for all, as soon as it has somebody who attacks
    fn choosePlan(w: &mut Now, center: Obj, power: u32) {
        AIGroup_groupDoSpecialPower(w, &[center], power, CommandOption::OPTION_ONE.0 as u32)
    }
    fn targetFor(w: &W, this: Idx<AISkirmishPlayer>, what: &Use) -> Option<(Coord3D, ObjectID)> {
        use KindOfType as K;
        let brutal = &w[this].m_brutal;
        let fresh = seconds(w, JUST_SEEN) as u32;
        let now = w.getFrame();
        // Where its own fight now: the largest troop that is out
        let troops = brutal.m_troops.iter().filter(|it| !it.m_isComingHome);
        let troop = troops.max_by_key(|it| it.m_soldiers.len()).map(|it| it.m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).collect::<Vec<Obj>>());
        let front = troop.filter(|it| it.len() >= 4).map(|it| (middleOf(w, &it), it));
        match *what {
            Use::Harm { radius, buildings, isLarge } => {
                let worth = |it: &Sighting| {
                    let thing = rules(w).thing(it.m_thing);
                    let isBuilding = thing.isKindOf(K::KINDOF_STRUCTURE);
                    if if isBuilding { !buildings } else { it.m_frame + fresh < now || thing.isKindOf(K::KINDOF_AIRCRAFT) } {
                        return 0.0;
                    }
                    // What makes others, or guards, before the rest. A command center stands longer than any of these strikes lasts.
                    let share = if thing.isKindOf(K::KINDOF_COMMANDCENTER) {
                        0.2
                    } else if thing.isKindOf(K::KINDOF_FS_BASE_DEFENSE) {
                        1.5
                    } else {
                        1.0
                    };
                    thing.m_buildCost as Real * share
                };
                let all: Vec<(Coord3D, ObjectID, Real)> = brutal.m_known.iter().map(|it| (it.m_pos, it.m_id, worth(it))).filter(|it| it.2 > 0.0).collect();
                let mut best = None::<(Coord3D, ObjectID, Real)>;
                for (at, id, _) in &all {
                    let sum = all.iter().filter(|it| distSqr(&it.0, at) < radius * radius).map(|it| it.2).sum::<Real>();
                    if best.is_none_or(|best| sum > best.2) {
                        best = Some((*at, *id, sum))
                    }
                }
                best.filter(|best| best.2 >= if isLarge { WORTH_A_SUPERWEAPON } else { WORTH_A_STRIKE }).map(|(at, id, _)| (at, id))
            }
            Use::Land => front.map(|(at, _)| (at, ObjectID::INVALID_ID)),
            Use::Help => {
                let (at, soldiers) = front?;
                let hurt =
                    soldiers.iter().filter(|it| Object::getActiveBody(w, **it).is_some_and(|body| w[body].m_currentHealth < w[body].m_maxHealth * 0.8)).count();
                (hurt * 3 >= soldiers.len()).then_some((at, ObjectID::INVALID_ID))
            }
            // Where nobody has looked yet, or longest
            Use::Look => {
                let oldest = brutal.m_known.iter().filter(|it| isKnownAs(w, it, K::KINDOF_STRUCTURE)).min_by_key(|it| (it.m_frame, it.m_id));
                brutal.m_unseenPlaces.first().copied().or(oldest.map(|it| it.m_pos)).map(|at| (at, ObjectID::INVALID_ID))
            }
            Use::Steal => brutal.m_known.iter().find(|it| isKnownAs(w, it, K::KINDOF_CASH_GENERATOR)).map(|it| (it.m_pos, it.m_id)),
        }
    }

    // ---- aircraft

    /// Aircraft that are ready go together for what is dear and has few guns against them around it. To load again they fly home by themselves.
    fn fly(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let player = w[this].m_player;
        let isOne = |it: &Obj| {
            Object::isKindOf(w, *it, KindOfType::KINDOF_AIRCRAFT)
                && isSoldierKind(Object::getTemplate(w, *it))
                && !w[*it].isEffectivelyDead()
                && !JetAIUpdate_isOutOfSpecialReloadAmmo(w, *it)
                && SlavedUpdate_getSlaverID(w, *it) == ObjectID::INVALID_ID
                && isIdle(w, *it)
        };
        let wing: Vec<Obj> = Player::objects(w, player).filter(isOne).collect();
        if wing.len() < 2 {
            return;
        }
        let (mine, now) = (fighter(w, w[wing[0]].m_template), w.getFrame());
        let known = &w[this].m_brutal.m_known;
        let fighters: Vec<(Coord3D, Real, Real, ObjectID)> = known
            .iter()
            .map(|it| {
                let thing = rules(w).thing(it.m_thing);
                let he = fighter(w, it.m_thing);
                // Whoever moves must be in sight to be flown at, as for a player who points at him.
                let isThere = it.m_frame == now || thing.isKindOf(KindOfType::KINDOF_STRUCTURE);
                // How much of the price of one of mine he takes in a second, and what it is worth to hit him
                let (danger, prey) = (he.biteOf(w, &mine) * he.cost, mine.biteOf(w, &he) * he.cost);
                (it.m_pos, if isThere || danger > 0.0 { danger } else { 0.0 }, if isThere { prey } else { 0.0 }, it.m_id)
            })
            .collect();
        let mut best = None::<(ObjectID, Real)>;
        for (at, _, prey, id) in fighters.iter().filter(|it| it.2 > 0.0) {
            let danger: Real = fighters.iter().filter(|it| distSqr(&it.0, at) < 350.0 * 350.0).map(|it| it.1).sum();
            let score = prey * wing.len() as Real / (20.0 + danger);
            if best.is_none_or(|best| score > best.1) {
                best = Some((*id, score))
            }
        }
        if let Some((id, score)) = best
            && score > 1.0
            && let Some(target) = w.findObjectByID(id)
        {
            AIGroup_groupAttackObject(w, &wing, target, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
        }
    }
}
