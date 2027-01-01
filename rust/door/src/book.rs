//! What the rules and the map say, for whoever plays behind the door (`player::Book`, `player::Ground`): everything in it a person finds in the game's files or sees on the map before anybody begins.

use bitflags::KindOfMaskType;
use enums::*;
use ground::TerrainLogic;
use object::*;
use player::{Book, Ground, Makes, SQUARE, Weapon};
use world::World;

/// What these do takes nobody's health: they heal, clear, mark, or put a machine to sleep.
const HARMLESS: [DamageType; 11] = [
    DamageType::DAMAGE_HEALING,
    DamageType::DAMAGE_HAZARD_CLEANUP,
    DamageType::DAMAGE_DISARM,
    DamageType::DAMAGE_DEPLOY,
    DamageType::DAMAGE_STATUS,
    DamageType::DAMAGE_KILLPILOT,
    DamageType::DAMAGE_SURRENDER,
    DamageType::DAMAGE_SUBDUAL_MISSILE,
    DamageType::DAMAGE_SUBDUAL_VEHICLE,
    DamageType::DAMAGE_SUBDUAL_BUILDING,
    DamageType::DAMAGE_SUBDUAL_UNRESISTABLE,
];

fn words(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| *byte as char).collect()
}

/// A thing for each number that orders have for one. Times are in seconds.
pub fn bookOf(w: &World) -> Book {
    let (rules, steps) = (w.rules::<Rules>(), w.steps() as f32);
    let upgrades: Vec<_> = rules.TheUpgradeCenter.iter().collect();
    let mut things: Vec<player::Thing> = rules
        .TheThingFactory
        .iter()
        .map(|(at, _)| rules.thing(at))
        .map(|it| {
            let set = rules.TheControlBar.m_commandSets.iter().find(|(_, set)| set.m_name == it.m_commandSetString);
            let buttons = set.iter().flat_map(|(_, set)| set.m_command.iter()).filter(|button| button.is_some()).map(|button| rules.commandButton(*button));
            let makes = buttons.filter_map(|button| match button.m_command {
                GUICommandType::GUI_COMMAND_UNIT_BUILD | GUICommandType::GUI_COMMAND_DOZER_CONSTRUCT if button.m_thingTemplate.is_some() => {
                    Some(Makes::Thing(rules.thing(button.m_thingTemplate).m_templateID as i32))
                }
                GUICommandType::GUI_COMMAND_PLAYER_UPGRADE | GUICommandType::GUI_COMMAND_OBJECT_UPGRADE => {
                    upgrades.iter().position(|(at, _)| *at == button.m_upgradeTemplate).map(Makes::Upgrade)
                }
                _ => None,
            });
            let modules = || it.m_behaviorModuleInfo.iter();
            let body = modules().find_map(|info| rules.moduleDatas.find::<ActiveBodyModuleData>(info.data));
            let sets = modules().find_map(|info| rules.moduleDatas.find::<AIUpdateModuleData>(info.data));
            let loco = sets.and_then(|ai| ai.getLocomotorSet(LocomotorSetType::LOCOMOTORSET_NORMAL)?.first().copied()).filter(|loco| loco.is_some());
            let armor = it
                .m_armorTemplateSets
                .first()
                .map(|set| set.m_template)
                .filter(|armor| armor.is_some())
                .map(|armor| rules.TheArmorStore[armor].m_damageCoefficient.to_vec());
            // What somebody has in hand from the beginning
            let weapons =
                it.m_weaponTemplateSets.first().into_iter().flat_map(|set| set.m_template.iter().enumerate()).filter(|(_, weapon)| weapon.is_some()).map(
                    |(slot, weapon)| {
                        let weapon = &rules.TheWeaponStore[*weapon];
                        let hits = |mask: WeaponAntiMaskType| weapon.m_antiMask & mask.0 as u32 != 0;
                        Weapon {
                            slot: slot as i32,
                            range: weapon.m_attackRange,
                            damage: weapon.m_primaryDamage,
                            kind: weapon.m_damageType.0 as usize,
                            near: weapon.m_primaryDamageRadius,
                            isBlind: weapon.m_affectsMask & WeaponAffectsMaskType::WEAPON_AFFECTS_ALLIES.0 as u32 != 0,
                            scatter: [weapon.m_scatterRadius, weapon.m_infantryInaccuracyDist],
                            around: [weapon.m_secondaryDamage, weapon.m_secondaryDamageRadius],
                            nearest: weapon.m_minimumAttackRange,
                            clip: weapon.m_clipSize,
                            load: weapon.m_clipReloadTime as f32 / steps,
                            flies: weapon.m_weaponSpeed * steps,
                            pause: (weapon.m_minDelayBetweenShots + weapon.m_maxDelayBetweenShots) as f32 / 2.0 / steps,
                            hitsAir: hits(WeaponAntiMaskType::WEAPON_ANTI_AIRBORNE_VEHICLE) || hits(WeaponAntiMaskType::WEAPON_ANTI_AIRBORNE_INFANTRY),
                            hitsGround: hits(WeaponAntiMaskType::WEAPON_ANTI_GROUND),
                            hurts: !HARMLESS.contains(&weapon.m_damageType),
                        }
                    },
                );
            // Each list of the files is one line with words of which one is enough.
            let needs = it.m_prereqInfo.iter().flat_map(|info| {
                let mut lines: Vec<Vec<i32>> = Vec::new();
                for unit in info.m_prereqUnits.iter().filter(|unit| unit.unit.is_some()) {
                    let look = rules.thing(unit.unit).m_templateID as i32;
                    match lines.last_mut().filter(|_| unit.flags != 0) {
                        Some(line) => line.push(look),
                        None => lines.push(vec![look]),
                    }
                }
                lines
            });
            let names = KindOfMaskType::getBitNames();
            player::Thing {
                look: it.m_templateID as i32,
                name: words(&it.m_nameString),
                side: words(&it.m_defaultOwningSide),
                kinds: it.m_kindof.iter().filter_map(|bit| names.get(bit as usize).map(|name| name.to_string())).collect(),
                cost: it.m_buildCost as i32,
                time: it.m_buildTime,
                power: it.m_energyProduction,
                sight: it.m_visionRange,
                radius: it.m_geometryInfo.m_boundingCircleRadius,
                health: body.map_or(0.0, |body| body.m_maxHealth),
                speed: loco.map_or(0.0, |loco| rules.TheLocomotorStore[loco].m_maxSpeed * steps),
                armor: armor.unwrap_or_default(),
                weapons: weapons.collect(),
                makes: makes.collect(),
                needs: needs.collect(),
            }
        })
        .collect();
    things.sort_by_key(|it| it.look);
    things.dedup_by_key(|it| it.look);
    let upgrades = upgrades.iter().map(|(_, it)| player::Upgrade { name: words(&it.m_name), cost: it.m_cost, time: it.m_buildTime }).collect();
    Book { things, upgrades, steps: w.steps() }
}

pub fn groundOf(w: &World) -> Ground {
    let ground = w.the::<TerrainLogic>();
    let partition = &w.the::<partition::PartitionManager>().cells;
    let across = |cells: i32| (cells as f32 * partition.m_cellSize / SQUARE).ceil() as usize;
    let (wide, high) = (across(partition.m_cellCountX), across(partition.m_cellCountY));
    let middles = (0..high).flat_map(|y| (0..wide).map(move |x| ((x as f32 + 0.5) * SQUARE, (y as f32 + 0.5) * SQUARE)));
    let kindAt = |(x, y): (f32, f32)| {
        if ground.isUnderwater(x, y).is_some() { 1 } else { 2 * ground.m_map.isCliffCell(x, y) as u8 }
    };
    let starts = (1..).map_while(|place| ground.m_waypoints.getWaypointByName(format!("Player_{place}_Start").as_bytes()));
    Ground {
        wide,
        high,
        kind: middles.clone().map(kindAt).collect(),
        height: middles.map(|(x, y)| (ground.getGroundHeight(x, y) / 4.0) as u8).collect(),
        starts: starts.map(|at| ground.m_waypoints.0[at].m_location).map(|at| [at.x, at.y]).collect(),
    }
}
