//! Thousands at once, put into a game that has begun, for whoever measures: armies that attack each other, and those who sit and earn. tools/armies.ts places the same in the page.

use enums::*;
use math::basetype::Coord3D;
use math::trig::{Cos, Sin};
use object::*;
use std::collections::BTreeSet;
use world::{W, World};

/// The numbers of those who play
pub fn players(w: &World) -> Vec<u8> {
    let list = w.the::<PlayerList>();
    (0..list.getPlayerCount() as u8).filter(|at| w[list.getNthPlayer(*at)].m_isPlayableSide).collect()
}
pub fn middle(w: &World) -> Coord3D {
    let extent = w.the::<ground::TerrainLogic>().getExtent();
    Coord3D { x: ((extent.lo.x + extent.hi.x) / 2.0).round(), y: ((extent.lo.y + extent.hi.y) / 2.0).round(), z: 0.0 }
}
fn place(w: &mut World, kind: ThingTemplateRef, team: Option<Idx<Team>>, x: f32, y: f32) -> Obj {
    w.now_nobody(|w| {
        let unit = TheThingFactory_newObject(w, kind, team);
        let z = w.the::<ground::TerrainLogic>().getGroundHeight(x, y);
        setPosition(&mut w.be(unit), &Coord3D { x, y, z });
        unit
    })
}

/// What this player can build that drives or walks on the ground and shoots
fn fighters(w: &World, player: u8) -> Vec<ThingTemplateRef> {
    let own = &w[w.the::<PlayerList>().getNthPlayer(player)].m_side;
    let fights = |it: &ThingTemplate| {
        let is = |kind| it.m_kindof.test(kind);
        (is(KindOfType::KINDOF_VEHICLE) || is(KindOfType::KINDOF_INFANTRY)) && is(KindOfType::KINDOF_CAN_ATTACK) && !is(KindOfType::KINDOF_AIRCRAFT)
    };
    let all = w.rules::<Rules>().TheThingFactory.iter();
    all.filter(|(_, it)| it.isBuildableItem() && it.m_defaultOwningSide == *own && fights(it)).map(|(at, _)| at).collect()
}
fn teamOf(w: &World, player: u8) -> Option<Idx<Team>> {
    w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam
}

/// So many units of each player in a block that faces the middle, on their way to attack: two players face each other there, and of more each has his side.
pub fn armies(w: &mut World, count: usize, middle: Coord3D) {
    let players = players(w);
    for (side, player) in players.iter().enumerate() {
        let (kinds, team) = (fighters(w, *player), teamOf(w, *player));
        if kinds.is_empty() || count == 0 {
            continue;
        }
        let (turn, across) = (side as f32 / players.len() as f32 * std::f32::consts::TAU, (count as f32).sqrt().ceil() as usize);
        let units: Vec<Obj> = (0..count)
            .map(|i| {
                let (out, aside) = (120.0 + (i / across) as f32 * 25.0, (i % across) as f32 * 25.0 - across as f32 * 12.5);
                let (x, y) = (middle.x + out * Cos(turn) - aside * Sin(turn), middle.y + out * Sin(turn) + aside * Cos(turn));
                place(w, kinds[i % kinds.len()], team, x, y)
            })
            .collect();
        w.now(units[0], |w| AIGroup_groupAttackMoveToPosition(w, &units, &middle, i32::MAX, CommandSourceType::CMD_FROM_AI))
    }
}

/// What somebody does who chooses all that he has and clicks: each of the first player's who can go is sent to the same place, near the far corner of the map.
pub fn sendAll(w: &mut World) {
    let (player, extent) = (players(w)[0], w.the::<ground::TerrainLogic>().getExtent());
    let there = |lo: f32, hi: f32| (lo + (hi - lo) * 0.85).round();
    let (x, y) = (there(extent.lo.x, extent.hi.x), there(extent.lo.y, extent.hi.y));
    let player = w.the::<PlayerList>().getNthPlayer(player);
    w.now_nobody(|w| {
        let isHis =
            |it: &Obj| Object::getControllingPlayer(w, *it) == Some(player) && w[*it].m_ai.is_some() && !Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE);
        let units: Vec<Obj> = w.the::<GameLogic>().objects.iter().copied().filter(isHis).collect();
        let place = Coord3D { x, y, z: w.the::<ground::TerrainLogic>().getGroundHeight(x, y) };
        AIGroup_groupMoveToPosition(w, &units, &place, false, CommandSourceType::CMD_FROM_PLAYER)
    })
}

/// So many of the first player who sit in a square around this place, each alone, and earn from now on: a kind that has the module for it. How far apart they sit, or None if these rules have no such kind.
pub fn hackers(w: &mut World, count: usize, middle: Coord3D) -> Option<f32> {
    let team = teamOf(w, players(w)[0]);
    let earns = |it: &ThingTemplate| it.isBuildableItem() && it.m_behaviorModuleInfo.iter().any(|info| info.class == classes::HACK_INTERNET_AI_UPDATE);
    let kind = w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| earns(it)).map(|(at, _)| at)?;
    let extent = w.the::<ground::TerrainLogic>().getExtent();
    let across = (count as f32).sqrt().ceil();
    let apart = [(extent.hi.x - extent.lo.x - 200.0) / across, (extent.hi.y - extent.lo.y - 200.0) / across]
        .into_iter()
        .fold(14.0, |a: f32, b| if b < a { b } else { a });
    let units: Vec<Obj> = (0..count)
        .map(|i| {
            let (column, row) = ((i % across as usize) as f32, (i / across as usize) as f32);
            place(w, kind, team, middle.x + (column - across / 2.0) * apart, middle.y + (row - across / 2.0) * apart)
        })
        .collect();
    w.now_nobody(|w| AIGroup_groupHackInternet(w, &units, CommandSourceType::CMD_FROM_AI));
    Some(apart)
}

/// So many units of the first player in a square around this place, one kind after the other, each of which guards the spot where it stands. No enemy is near.
pub fn guards(w: &mut World, count: usize, middle: Coord3D) {
    for unit in square(w, count, middle) {
        let here = *w[unit].getPosition();
        w.now(unit, |w| AIGroup_groupGuardPosition(w, &[unit], &here, GuardMode::GUARDMODE_NORMAL, CommandSourceType::CMD_FROM_PLAYER))
    }
}
/// The same, and they wait for `drive`.
pub fn drivers(w: &mut World, count: usize, middle: Coord3D) -> Vec<Obj> {
    square(w, count, Coord3D { x: middle.x - DRIVE / 2.0, ..middle })
}
/// So far they go at once.
const DRIVE: f32 = 1500.0;
/// A hundred at a time set out for a place to the east, or back.
pub fn drive(w: &mut World, all: &[Obj], isBack: bool) {
    for group in all.chunks(100) {
        let group: Vec<Obj> = group.iter().copied().filter(|it| w.isThere(*it) && !w[*it].isEffectivelyDead()).collect();
        let Some(first) = group.first() else { continue };
        let from = *w[*first].getPosition();
        let goal = Coord3D { x: from.x + if isBack { -DRIVE } else { DRIVE }, ..from };
        w.now(*first, |w| AIGroup_groupMoveToPosition(w, &group, &goal, false, CommandSourceType::CMD_FROM_PLAYER))
    }
}
fn square(w: &mut World, count: usize, middle: Coord3D) -> Vec<Obj> {
    let player = players(w)[0];
    let (kinds, team) = (fighters(w, player), teamOf(w, player));
    if kinds.is_empty() {
        return Vec::new();
    }
    let extent = w.the::<ground::TerrainLogic>().getExtent();
    let across = (count as f32).sqrt().ceil();
    let apart = [(extent.hi.x - extent.lo.x - 200.0) / across, (extent.hi.y - extent.lo.y - 200.0) / across]
        .into_iter()
        .fold(25.0, |a: f32, b| if b < a { b } else { a });
    (0..count)
        .map(|i| {
            let (column, row) = ((i % across as usize) as f32, (i / across as usize) as f32);
            place(w, kinds[i % kinds.len()], team, middle.x + (column - across / 2.0) * apart, middle.y + (row - across / 2.0) * apart)
        })
        .collect()
}

/// Somebody who still has buildings: where they stand, in the middle, and how many units he has
struct Side {
    player: u8,
    home: Coord3D,
    units: usize,
}
fn sides(w: &W) -> Vec<Side> {
    let list = w.the::<PlayerList>();
    let side = |player: u8| {
        let this = list.getNthPlayer(player);
        let homes = Player::objects(w, this).filter(|it| !w[*it].isEffectivelyDead() && Object::isKindOf(w, *it, KindOfType::KINDOF_MP_COUNT_FOR_VICTORY));
        let places: Vec<&Coord3D> = homes.map(|it| w[it].getPosition()).collect();
        let mean = |of: fn(&Coord3D) -> f32| places.iter().map(|it| of(it)).sum::<f32>() / places.len() as f32;
        (!places.is_empty()).then(|| Side {
            player,
            home: Coord3D { x: mean(|it| it.x), y: mean(|it| it.y), z: 0.0 },
            units: Player::strength(w, this).0 as usize,
        })
    };
    (0..list.getPlayerCount() as u8).filter(|at| w[list.getNthPlayer(*at)].m_isPlayableSide).filter_map(side).collect()
}
/// All kinds that somebody can have at some time: those that the buttons of his things make, and the buttons of these
fn reaches(w: &W, player: u8) -> Vec<ThingTemplateRef> {
    let (rules, makes) = (rules(w), [GUICommandType::GUI_COMMAND_UNIT_BUILD, GUICommandType::GUI_COMMAND_DOZER_CONSTRUCT]);
    let mut all = Vec::new();
    let add = |all: &mut Vec<ThingTemplateRef>, kind| {
        let kind = rules.TheThingFactory.getFinalOverride(kind);
        if !all.contains(&kind) {
            all.push(kind)
        }
    };
    Player::objects(w, w.the::<PlayerList>().getNthPlayer(player)).for_each(|it| add(&mut all, w[it].m_template));
    let mut at = 0;
    while let Some(kind) = all.get(at) {
        let set = rules.TheNameKeyGenerator.findKey(&rules.TheThingFactory[*kind].m_commandSetString).map(|key| rules.TheControlBar.m_commandSets.find(key));
        let buttons = set.filter(|set| set.is_some()).map(|set| rules.commandSet(set).m_command);
        for button in buttons.into_iter().flatten().filter(|button| button.is_some()).map(|button| rules.commandButton(button)) {
            if makes.contains(&button.m_command) && button.m_thingTemplate.is_some() {
                add(&mut all, button.m_thingTemplate)
            }
        }
        at += 1
    }
    all
}
/// What somebody has who spends as much money on each kind as on each other, and has no more of one than he may: many of the cheap ones, few of the dear ones, one of each hero. Helicopters are among them, and no jets, who need an airfield.
fn bought(w: &W, player: u8, count: usize) -> Vec<ThingTemplateRef> {
    let fights = |it: &ThingTemplate| {
        let is = |kind| it.m_kindof.test(kind);
        (is(KindOfType::KINDOF_VEHICLE) || is(KindOfType::KINDOF_INFANTRY) || is(KindOfType::KINDOF_AIRCRAFT))
            && is(KindOfType::KINDOF_CAN_ATTACK)
            && !is(KindOfType::KINDOF_DOZER)
            && (!is(KindOfType::KINDOF_AIRCRAFT) || is(KindOfType::KINDOF_PRODUCED_AT_HELIPAD))
    };
    let all = reaches(w, player).into_iter().map(|at| (at, &rules(w).TheThingFactory[at])).filter(|(_, it)| fights(it));
    let mut kinds: Vec<(ThingTemplateRef, u32, u32, u32)> = all
        .map(|(at, it)| {
            let most = w.the::<GameLogic>().getMaxSimultaneousOfType(it);
            (at, u32::from(it.m_buildCost).max(100), if most == 0 { u32::MAX } else { most }, 0)
        })
        .collect();
    let mut next = || {
        let (at, _, _, has) = kinds.iter_mut().filter(|(.., most, has)| has < most).min_by_key(|(_, cost, _, has)| (*has + 1) * *cost)?;
        *has += 1;
        Some(*at)
    };
    (0..count).map_while(|_| next()).collect()
}

/// A battle of so many units in all: everybody who has a building gets as many more as it takes that all have the same, of what he can build. Each army stands between its own base and the nearest enemy's, in so many rows in front of the middle, and goes there to fight: a hundred units with one order, as somebody does it who has groups.
/// Where somebody stands already, in water, on rocks and in buildings nobody is put, and the army stands deeper there. How many each has then, by his number
pub fn battle(w: &mut World, total: usize, deep: usize) -> Vec<(u8, usize)> {
    const APART: f32 = 25.0;
    let sides = w.ask(sides);
    let cell = |x: f32, y: f32| ((x / APART).round() as i32, (y / APART).round() as i32);
    let units = |w: &W| {
        let isUnit = |it: &Obj| Object::isKindOf(w, *it, KindOfType::KINDOF_VEHICLE) || Object::isKindOf(w, *it, KindOfType::KINDOF_INFANTRY);
        w.the::<GameLogic>().objects.iter().copied().filter(isUnit).map(|it| cell(w[it].getPosition().x, w[it].getPosition().y)).collect()
    };
    let mut taken: BTreeSet<(i32, i32)> = w.ask(units);
    let mut all = Vec::new();
    for (i, side) in sides.iter().enumerate() {
        let far = |other: &&Side| {
            let (x, y) = (other.home.x - side.home.x, other.home.y - side.home.y);
            (x * x + y * y).sqrt()
        };
        let others = sides.iter().filter(|it| w.the::<PlayerList>().isFoe(side.player, it.player));
        let Some(enemy) = others.min_by(|a, b| far(a).total_cmp(&far(b))) else { continue };
        let long = far(&enemy) + 1.0;
        let (ahead, aside) = ((enemy.home.x - side.home.x) / long, (enemy.home.y - side.home.y) / long);
        let count = (total / sides.len() + usize::from(i < total % sides.len())).saturating_sub(side.units);
        let across = count.div_ceil(deep.max(1));
        let (kinds, team) = (w.ask(|w| bought(w, side.player, count)), teamOf(w, side.player));
        let mut places = Vec::new();
        for at in 0..across * 200 {
            if places.len() == kinds.len() {
                break;
            }
            let (out, along) = (long / 2.0 - 120.0 - (at / across) as f32 * APART, ((at % across) as f32 - across as f32 / 2.0) * APART);
            let (x, y) = (side.home.x + out * ahead - along * aside, side.home.y + out * aside + along * ahead);
            let isFree = |w: &W| {
                let pos = Coord3D { x, y, z: w.the::<ground::TerrainLogic>().getGroundHeight(x, y) };
                TerrainLogic_getMaximumPathfindExtent(w).isInRegionNoZ(&pos)
                    && Pathfinder_getCellType(w, PathfindLayerEnum::LAYER_GROUND, &pos) == Some(PathfindCell_CellType::CELL_CLEAR)
            };
            if !taken.contains(&cell(x, y)) && w.ask(isFree) {
                taken.insert(cell(x, y));
                places.push((at % across, x, y))
            }
        }
        // The kinds come mixed, and who stands side by side goes together.
        let mut army: Vec<(usize, Obj)> = places.iter().zip(&kinds).map(|((column, x, y), kind)| (*column, place(w, *kind, team, *x, *y))).collect();
        army.sort_by_key(|(column, _)| *column);
        for group in army.chunks(100) {
            let group: Vec<Obj> = group.iter().map(|(_, it)| *it).collect();
            let mean = |of: fn(&Coord3D) -> f32| group.iter().map(|it| of(w[*it].getPosition())).sum::<f32>() / group.len() as f32;
            let extent = w.the::<ground::TerrainLogic>().getExtent();
            let (x, y) = (mean(|it| it.x) + long / 2.0 * ahead, mean(|it| it.y) + long / 2.0 * aside);
            let within = |it: f32, lo: f32, hi: f32| {
                if it < lo + 100.0 {
                    lo + 100.0
                } else if it > hi - 100.0 {
                    hi - 100.0
                } else {
                    it
                }
            };
            let (x, y) = (within(x, extent.lo.x, extent.hi.x), within(y, extent.lo.y, extent.hi.y));
            let goal = Coord3D { x, y, z: w.the::<ground::TerrainLogic>().getGroundHeight(x, y) };
            w.now(group[0], |w| AIGroup_groupAttackMoveToPosition(w, &group, &goal, i32::MAX, CommandSourceType::CMD_FROM_PLAYER))
        }
        all.push((side.player, side.units + army.len()))
    }
    all
}
