//! Thousands at once, put into a game that has begun, for whoever measures: armies that attack each other, and those who sit and earn. tools/armies.ts places the same in the page.

use enums::*;
use math::basetype::Coord3D;
use math::trig::{Cos, Sin};
use object::*;
use world::World;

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
    let player = players(w)[0];
    let (kinds, team) = (fighters(w, player), teamOf(w, player));
    if kinds.is_empty() {
        return;
    }
    let extent = w.the::<ground::TerrainLogic>().getExtent();
    let across = (count as f32).sqrt().ceil();
    let apart = [(extent.hi.x - extent.lo.x - 200.0) / across, (extent.hi.y - extent.lo.y - 200.0) / across]
        .into_iter()
        .fold(25.0, |a: f32, b| if b < a { b } else { a });
    for i in 0..count {
        let (column, row) = ((i % across as usize) as f32, (i / across as usize) as f32);
        let unit = place(w, kinds[i % kinds.len()], team, middle.x + (column - across / 2.0) * apart, middle.y + (row - across / 2.0) * apart);
        let here = *w[unit].getPosition();
        w.now(unit, |w| AIGroup_groupGuardPosition(w, &[unit], &here, GuardMode::GUARDMODE_NORMAL, CommandSourceType::CMD_FROM_PLAYER))
    }
}
