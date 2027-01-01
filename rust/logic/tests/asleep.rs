//! Who sits still and has nothing to decide dozes until something comes of it, and nobody can tell: the game is the same as with a turn for him in each step (World::isThorough), also when he is disabled or ordered about in between.

#![allow(clippy::unwrap_used)]

mod field;

use enums::*;
use field::{FAST, Field, field};
use object::*;
use world::Order;

const GAME: &str = "
Locomotor Legs
  Surfaces = GROUND
  Speed = 40
  TurnRate = 360
  Acceleration = 300
  Braking = 300
  Appearance = TWO_LEGS
  StickToGround = Yes
End
Object Hacker
  KindOf = INFANTRY
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = HackInternetAIUpdate Tag_2
    UnpackTime = 700
    PackTime = 500
    PackUnpackVariationFactor = 0.5
    CashUpdateDelay = 1700
    RegularCashAmount = 5
    XpPerCashUpdate = 1
  End
  Behavior = PhysicsBehavior Tag_3
    Mass = 5.0
  End
  Locomotor = SET_NORMAL Legs
End
Object Leaflet
  Behavior = LeafletDropBehavior Tag_1
    Delay = 0
    DisabledDuration = 300
    AffectRadius = 60
  End
End
";

fn hack(f: &mut Field, who: &[Obj]) {
    f.w.now_nobody(|w| AIGroup_groupHackInternet(w, who, CommandSourceType::CMD_FROM_PLAYER))
}
/// What anybody could tell of them
fn seen(f: &Field, all: &[Obj]) -> Vec<String> {
    let w = &f.w;
    let of = |it: &Obj| {
        let pos = w[*it].getPosition();
        format!("{} {:?} {:?} {} {}", w[w[*it].m_ai.unwrap()].getCurrentStateID(), w[*it].m_disabledMask, w[*it].m_modelCondition, pos.x, pos.y)
    };
    all.iter().map(of).chain([format!("${}", w[w.the::<PlayerList>().getNthPlayer(1)].m_money.countMoney())]).collect()
}

/// A row of them for half a minute: some are told to stop, to walk or to hack again, and leaflets disable a part of them, as a deed in the middle of a step, or something does between two steps.
fn aField(game: (Order, u32, usize), isThorough: bool) -> (Vec<Vec<String>>, u64) {
    let mut f = field(game, GAME);
    f.w.isThorough = isThorough;
    f.w.watch_it(true);
    for (i, j) in [(0, 1), (1, 0)] {
        f.w.the_mut::<PlayerList>().setPlayerRelationship(i, j, Relationship::ENEMIES)
    }
    let all: Vec<Obj> = (0..40).map(|i| f.put(b"Hacker", 1, 100.0 + 30.0 * i as Real, 500.0)).collect();
    hack(&mut f, &all);
    let (mut frames, mut leaflet) = (Vec::new(), None);
    let steps = f.steps;
    let time = |tenths: i32| tenths * steps / 10;
    for step in 0..30 * steps {
        if step == time(103) || step == time(171) {
            leaflet = Some(f.put(b"Leaflet", 0, 300.0 + step as Real, 500.0))
        }
        if step == time(131) || step == time(203) {
            f.w.now(leaflet.unwrap(), |w| TheGameLogic_destroyObject(w, leaflet.unwrap()))
        }
        if step % 97 == 50 {
            let (it, until) = (all[step as usize % 40], f.w.frame + 20);
            f.w.now(it, |w| Object_setDisabledUntil(w, it, DisabledType::DISABLED_PARALYZED, until))
        }
        if step % 61 == 30 {
            let it = [all[step as usize % 40]];
            f.w.now_nobody(|w| AIGroup_groupIdle(w, &it, CommandSourceType::CMD_FROM_PLAYER))
        }
        if step % 113 == 100 {
            hack(&mut f, &all[10..30])
        }
        logic::update(&mut f.w);
        frames.push(seen(&f, &all))
    }
    let turns = f.w.watch.as_ref().unwrap().turns["HackInternetAIUpdate"].count;
    (frames, turns)
}

#[test]
fn who_sits_and_earns_sleeps_and_nobody_can_tell() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        let (each, turns) = aField((FAST, steps, threads), true);
        let (asleep, fewer) = aField((FAST, steps, threads), false);
        for (step, (each, asleep)) in each.iter().zip(&asleep).enumerate() {
            for (i, (a, b)) in each.iter().zip(asleep).enumerate() {
                assert_eq!(a, b, "{steps} steps a second, step {step}, number {i}")
            }
        }
        assert!(turns >= 40 * 29 * steps as u64 && fewer * 8 < turns, "{fewer} turns in place of {turns}")
    }
}
