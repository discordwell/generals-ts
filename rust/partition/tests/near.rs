//! Who is near and who touches whom, held against a loop over all.

use bitflags::KindOfMaskType;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, Region3D, sqr};
use object::*;
use partition::{PartitionManager, Shape, collidesWith};
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order, World};

fields! {
    /// A module that notes who has touched it
    #[derive(Clone)]
    pub struct Feels : BehaviorModule, state {
        by: Vec<(u32, Coord3D)>, state;
    }
}
class!(Feels = 500, shared, is BehaviorModule);
const FEELS: ModuleClass = ModuleClass {
    onCollide: Some(|w, this, other, loc, _| {
        let number = w.number(other.unwrap());
        let this: Mine<Feels> = w.mine(own(this.idx()));
        w[this].by.push((number, *loc))
    }),
    ..ModuleClass::unsaved::<Feels>()
};

const FAST: Order = Order::Fast(1);
/// Soldiers, large machines on the move, small and large ones that are fixed, a shot, and one that nobody touches
const KINDS: [&[KindOfType]; 6] = [
    &[KindOfType::KINDOF_INFANTRY],
    &[KindOfType::KINDOF_VEHICLE],
    &[KindOfType::KINDOF_IMMOBILE],
    &[KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_STRUCTURE],
    &[KindOfType::KINDOF_PROJECTILE],
    &[KindOfType::KINDOF_NO_COLLIDE],
];
const MANY: [usize; 6] = [300, 40, 60, 40, 60, 10];
const SIZES: [f32; 6] = [8.0, 60.0, 20.0, 90.0, 2.0, 30.0];
const PLAYERS: i32 = 5;

struct Field {
    w: World,
    all: Vec<Obj>,
    chance: u32,
}
impl Field {
    /// From 0 to `most`
    fn chance(&mut self, most: f32) -> f32 {
        self.chance = self.chance.wrapping_mul(1664525).wrapping_add(1013904223);
        (self.chance >> 8) as f32 / (1 << 24) as f32 * most
    }
    fn place(&mut self) -> Coord3D {
        // Some are off the map, which ends at 5000: they are where nobody else is.
        let edge = self.chance(1.0);
        let middle = |isThere: bool| if isThere { 4990.0 } else { 0.0 };
        Coord3D { x: middle(edge < 0.05) + self.chance(1200.0) - 600.0, y: middle(edge > 0.95) + self.chance(1200.0) - 600.0, z: self.chance(10.0) }
    }
    fn new(order: Order, threads: usize) -> Field {
        let mut rules = Rules::default();
        let feels = ModuleInfo { class: Feels::NUMBER, data: rules.moduleDatas.add(UpdateModuleData::default()), ..Default::default() };
        let templates = KINDS.map(|kinds| {
            let template =
                ThingTemplate { m_kindof: KindOfMaskType::of(kinds.iter().copied()), m_behaviorModuleInfo: vec![feels.clone()], ..Default::default() };
            let key = rules.TheNameKeyGenerator.nameToKey(format!("{kinds:?}").as_bytes());
            rules.TheThingFactory.put(key, template, false)
        });
        let mut w = logic::begin(order, 3, Arc::new(rules), PLAYERS as usize, Arc::new(Threads::new(threads)));
        w.put(ModuleClasses::new(&logic::MODULES.iter().copied().chain([FEELS]).collect::<Vec<_>>()));
        w.knows(&[Feels::INFO]);
        let teams: Vec<_> = (0..PLAYERS as u8).map(|player| w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam.unwrap()).collect();
        let mut f = Field { w, all: Vec::new(), chance: 12345 };
        for (kind, template) in templates.into_iter().enumerate() {
            for i in 0..MANY[kind] {
                let (at, angle, major, minor, height) =
                    (f.place(), f.chance(6.0), f.chance(SIZES[kind]) + 1.0, f.chance(SIZES[kind]) + 1.0, f.chance(20.0) + 1.0);
                let shape = GeometryType([1, 2, 0][i % 3]);
                let half = height * 0.5;
                let (circle, sphere) = match shape {
                    GeometryType::GEOMETRY_BOX => (sqr(major) + sqr(minor), sqr(major) + sqr(minor) + sqr(half)),
                    GeometryType::GEOMETRY_SPHERE => (sqr(major), sqr(major)),
                    _ => (sqr(major), sqr(if half > major { half } else { major })),
                };
                let it = f.w.now_nobody(|w| {
                    let it = TheThingFactory_newObject(w, template, Some(teams[i % teams.len()]));
                    PartitionManager_unRegisterObject(w, it);
                    w[it].m_geometryInfo = GeometryInfo {
                        m_type: shape,
                        m_isSmall: major < 10.0,
                        m_height: height,
                        m_majorRadius: major,
                        m_minorRadius: if shape == GeometryType::GEOMETRY_BOX { minor } else { major },
                        m_boundingCircleRadius: circle.sqrt(),
                        m_boundingSphereRadius: sphere.sqrt(),
                    };
                    PartitionManager_registerObject(w, it);
                    it
                });
                f.put(it, &at, angle);
                f.all.push(it)
            }
        }
        f
    }
    fn put(&mut self, it: Obj, at: &Coord3D, angle: f32) {
        let mut mtx = logic::at(at.x, at.y, at.z);
        mtx.Rotate_Z(angle);
        self.w.now(it, |w| setTransformMatrix(w, &mtx))
    }
    /// A third of all go a little, some far away; what is fixed only where `isLoose`: nobody hears of a building that comes to him.
    fn go(&mut self, isLoose: bool) {
        for i in 0..self.all.len() {
            let it = self.all[i];
            if !isLoose && self.is(it, KindOfType::KINDOF_IMMOBILE) {
                continue;
            }
            let far = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 8.0, 8.0, 8.0, 500.0][self.chance(9.999) as usize];
            if far > 0.0 {
                let at = *self.w[it].getPosition();
                let at = Coord3D { x: at.x + self.chance(far) - far * 0.5, y: at.y + self.chance(far) - far * 0.5, ..at };
                let angle = self.chance(6.0);
                self.put(it, &at, angle)
            }
        }
    }
    fn is(&self, it: Obj, kind: KindOfType) -> bool {
        self.w.rules::<Rules>().TheThingFactory[self.w[it].m_template].m_kindof.test(kind)
    }
    fn isOnMap(&self, it: Obj) -> bool {
        let (at, radius) = (self.w[it].getPosition(), self.w[it].m_geometryInfo.m_boundingSphereRadius);
        at.x - radius <= 5000.0 && at.y - radius <= 5000.0
    }
}

const WAYS: [DistanceCalculationType; 4] = [
    DistanceCalculationType::FROM_CENTER_2D,
    DistanceCalculationType::FROM_CENTER_3D,
    DistanceCalculationType::FROM_BOUNDINGSPHERE_2D,
    DistanceCalculationType::FROM_BOUNDINGSPHERE_3D,
];

/// In the fast order a search finds everybody who is in range where he stands now, however far he has come since the cells were filled, and nobody else.
#[test]
fn a_search_finds_whom_a_loop_over_all_finds() {
    let mut f = Field::new(FAST, 3);
    let mut found = 0;
    for frame in 0..12 {
        partition::update(&mut f.w);
        let onMap: Vec<bool> = f.all.iter().map(|it| f.isOnMap(*it)).collect();
        f.go(true);
        for i in 0..300 {
            let around = if i % 3 == 0 { Around::Pos(f.place()) } else { Around::Thing(f.all[(i * 7 + frame) % f.all.len()]) };
            let (range, dc) = ([5.0, 40.0, 150.0, 700.0, 1e6][i % 5], WAYS[i % 4]);
            let of = if i % 2 == 0 { ANYBODY } else { 1 << (i % PLAYERS as usize) | 1 << 2 };
            let all = f.all.clone();
            f.w.now_nobody(|w| {
                let (from, me) = (around.pos(w), around.thing());
                let distance = |it: Obj| distance(dc, &from, me.map(|me| w[me].getGeometryInfo()), w[it].getPosition(), Some(w[it].getGeometryInfo())).0;
                let isHis = |it: Obj| of >> Object::getPlayerIndex(w, it).unwrap() & 1 != 0;
                let there = |i: usize, it: Obj| onMap[i] && Some(it) != me && isHis(it) && distance(it) < range * range;
                let mut want: Vec<_> = all
                    .iter()
                    .enumerate()
                    .filter(|(i, it)| there(*i, **it))
                    .map(|(_, it)| (distance(*it), math::unitrandom::mix(w.number(*it)), w.number(*it)))
                    .collect();
                want.sort_by(|a, b| a.partial_cmp(b).unwrap());
                let got: Vec<_> = iterateObjectsInRangeOf(w, of, around, range, dc, |_| true)
                    .into_iter()
                    .map(|(it, distSqr)| (distSqr, math::unitrandom::mix(w.number(it)), w.number(it)))
                    .collect();
                assert_eq!(got, want, "{around:?} {range} {dc:?}");
                found += want.len();
                // And the closest one among those that somebody lets through
                let isAllowed = |number: u32| number % 3 != 0;
                let closest = getClosestObjectOf(w, of, around, range, dc, |it| isAllowed(w.number(it))).map(|(it, distSqr)| (distSqr, w.number(it)));
                assert_eq!(closest, want.iter().find(|it| isAllowed(it.2)).map(|it| (it.0, it.2)))
            })
        }
    }
    assert!(found > 50_000, "{found}")
}

/// In the original's order too only those are found whose players were asked for. Once friends of the enemy came to help whoever was shot at.
#[test]
fn a_search_in_the_original_order_finds_nobody_elses() {
    let mut f = Field::new(Order::Exact, 1);
    partition::update(&mut f.w);
    f.w.now_nobody(|w| {
        let (around, dc, of) = (Around::Pos(Coord3D::default()), DistanceCalculationType::FROM_CENTER_2D, 1 << 1 | 1 << 3);
        let isHis = |it: Obj| of >> Object::getPlayerIndex(w, it).unwrap() & 1 != 0;
        let (all, his) = (iterateObjectsInRange(w, around, 400.0, dc, |_| true), iterateObjectsInRangeOf(w, of, around, 400.0, dc, |_| true));
        assert!(his.len() > 20 && his == all.into_iter().filter(|it| isHis(it.0)).collect::<Vec<_>>());
        assert!(isHis(getClosestObjectOf(w, of, around, 400.0, dc, |_| true).unwrap().0))
    })
}

/// All pairs whose shapes touch, but for those of which both are fixed: with the place as each of the two sees it.
fn touching(f: &Field) -> Vec<(u32, u32, [Coord3D; 2])> {
    let mut all = Vec::new();
    for &a in &f.all {
        for &b in &f.all {
            let isFixed = f.is(a, KindOfType::KINDOF_IMMOBILE) && f.is(b, KindOfType::KINDOF_IMMOBILE);
            let isGhost = f.is(a, KindOfType::KINDOF_NO_COLLIDE) || f.is(b, KindOfType::KINDOF_NO_COLLIDE);
            if a == b || isFixed || isGhost || !f.isOnMap(a) || !f.isOnMap(b) {
                continue;
            }
            let (one, two) = (Shape::of(&f.w[a]), Shape::of(&f.w[b]));
            if let Some((mine, his)) = collidesWith(&one, &two).zip(collidesWith(&two, &one)) {
                all.push((f.w.number(a), f.w.number(b), [mine.loc, his.loc]))
            }
        }
    }
    all.sort_by_key(|it| (it.0, it.1));
    all
}
fn felt(f: &mut Field) -> Vec<(u32, u32, Coord3D)> {
    let mut all = Vec::new();
    for &it in &f.all {
        let number = f.w.number(it);
        let feels: Idx<Feels> = f.w[it].m_behaviors.iter().find_map(|module| module.down()).unwrap();
        all.extend(std::mem::take(&mut f.w[feels].by).into_iter().map(|(by, loc)| (number, by, loc)))
    }
    all
}

#[test]
fn who_touches_is_told_and_so_is_whom_he_touches() {
    for order in [FAST, Order::Exact] {
        let mut f = Field::new(order, 3);
        let mut count = 0;
        for _ in 0..12 {
            f.go(false);
            partition::update(&mut f.w);
            let (mut want, mut got) = (touching(&f), felt(&mut f));
            got.sort_by_key(|it| (it.0, it.1));
            // At the edge of the map the original's circles are wider than what is drawn.
            let isInside = |number: u32| f.w[f.w.find::<Object>(number).unwrap()].getPosition().x < 4800.0;
            got.retain(|it| order == FAST || isInside(it.0) && isInside(it.1));
            want.retain(|it| order == FAST || isInside(it.0) && isInside(it.1));
            // Each pair once, with the place of one of the two: of who has looked. The original overlooks many where large things are: the cells that it fills for a circle do not cover all of it.
            let isTrue =
                |it: &(u32, u32, Coord3D)| want.binary_search_by_key(&(it.0, it.1), |want| (want.0, want.1)).is_ok_and(|at| want[at].2.contains(&it.2));
            assert!(got.iter().all(isTrue) && got.windows(2).all(|two| (two[0].0, two[0].1) != (two[1].0, two[1].1)));
            assert!(if order == FAST { got.len() == want.len() } else { got.len() * 100 > want.len() * 60 }, "{} of {}", got.len(), want.len());
            count += want.len()
        }
        assert!(count > 1000, "{count}")
    }
}

/// The same on one thread and on many, from the front and from behind, and for somebody who gets the state as bytes.
#[test]
fn threads_and_places_decide_nothing() {
    let mut sums: Vec<Vec<(u32, u32, Coord3D)>> = Vec::new();
    for (threads, backwards, isHandedOver) in [(1, false, false), (3, false, false), (8, true, false), (2, false, true)] {
        let mut f = Field::new(FAST, threads);
        f.w.backwards = backwards;
        let mut all = Vec::new();
        for frame in 0..6 {
            f.go(false);
            if isHandedOver && frame == 3 {
                let mut bytes = Vec::new();
                f.w.put_state(&mut bytes);
                let mut other = Field::new(FAST, threads);
                other.w.take_state(&mut &bytes[..]).unwrap();
                (other.chance, other.all) = (f.chance, f.all.clone());
                f = other
            }
            partition::update(&mut f.w);
            all.extend(felt(&mut f))
        }
        sums.push(all)
    }
    assert!(sums.iter().all(|sum| *sum == sums[0]))
}

/// Somebody comes late into a game with more things than he has room for.
#[test]
fn who_takes_the_state_has_room_for_all() {
    for order in [FAST, Order::Exact] {
        let (mut f, mut late) = (Field::new(order, 1), Field::new(order, 1));
        let (template, team) = (f.w[f.all[0]].m_template, f.w[f.all[0]].m_team);
        for _ in 0..f.all.len() {
            let (it, at) = (f.w.now_nobody(|w| TheThingFactory_newObject(w, template, team)), f.place());
            f.put(it, &at, 0.0);
            f.all.push(it)
        }
        // Two have gone, and behind the state one of them is here again.
        let [.., one, last] = f.all[..] else { unreachable!() };
        [one, last].into_iter().for_each(|it| f.w.now_nobody(|w| PartitionManager_unRegisterObject(w, it)));
        // Somebody has seen it all, and sees nothing of it now.
        f.w.the_mut::<PartitionManager>().revealMapForPlayerPermanently(1);
        partition::update(&mut f.w);
        f.w.the_mut::<PartitionManager>().undoRevealMapForPlayerPermanently(1);
        let mut bytes = Vec::new();
        f.w.put_state(&mut bytes);
        late.w.take_state(&mut &bytes[..]).unwrap();
        for w in [&mut f.w, &mut late.w] {
            w.now_nobody(|w| PartitionManager_registerObject(w, last));
            partition::update(w)
        }
        assert_eq!(f.w.sums(), late.w.sums(), "{order:?}")
    }
}

/// A state comes from somebody else's machine, and a reference in it is a place in memory.
#[test]
fn a_state_leads_nowhere_but_to_rows_of_the_right_class() {
    for order in [FAST, Order::Exact] {
        let (mut f, mut other) = (Field::new(order, 1), Field::new(order, 1));
        partition::update(&mut f.w);
        let mut bytes = Vec::new();
        f.w.put_state(&mut bytes);
        let (it, team) = (f.all[0], f.w[f.all[0]].m_team.unwrap().bits());
        let number = f.w.number(it);
        let instead = |of: u32, by: u32| -> Vec<u8> {
            let (of, by) = (of.to_le_bytes(), by.to_le_bytes());
            let (mut all, mut count) = (bytes.clone(), 0);
            for at in 0..all.len() - 4 {
                if all[at..at + 4] == of {
                    all[at..at + 4].copy_from_slice(&by);
                    count += 1
                }
            }
            assert!(count > 0);
            all
        };
        let beyond = team | 0x7f_ffff;
        for spoilt in
            [instead(team, beyond), instead(team, it.bits()), instead(it.bits(), team), instead(it.bits(), it.bits() + 100_000), instead(team, 0x1ff << 23)]
        {
            assert!(other.w.take_state(&mut &spoilt[..]).is_err(), "{order:?}");
            assert!(other.w.find::<Object>(number).is_none(), "and nobody is there any more")
        }
        other.w.take_state(&mut &bytes[..]).unwrap();
        assert_eq!(f.w.sums(), other.w.sums());
        // A team that is no more, and somebody is in it all the same, as honest states have it too: who asks the empty row for its prototype gets a row of that class and nothing beyond all rows.
        let gone = f.w[it].m_team.unwrap();
        f.w.give_back(gone);
        bytes.clear();
        f.w.put_state(&mut bytes);
        other.w.take_state(&mut &bytes[..]).unwrap();
        assert!(!other.w.isThere(gone) && Team::default().m_proto == Idx::first(), "{order:?}");
        // As WebAssembly nothing can be caught.
        if cfg!(not(target_family = "wasm")) {
            assert!(std::panic::catch_unwind(|| it.cast::<Team>()).is_err(), "nor does a rule take a row for one of another class")
        }
    }
}

/// Physics changes a little about whoever stands still, by rounding. For the original that is no move: nobody looks whether he touches somebody now.
#[test]
fn whoever_trembles_has_not_moved() {
    let mut f = Field::new(Order::Exact, 1);
    let round = |w: &W, it: &Obj| w[*it].m_geometryInfo.m_type == GeometryType::GEOMETRY_CYLINDER;
    let pair: Vec<Obj> = f.w.ask(|w| f.all.iter().copied().filter(|it| round(w, it)).take(2).collect());
    let (a, b) = (pair[0], pair[1]);
    for it in [a, b] {
        f.w.now_nobody(|w| {
            PartitionManager_unRegisterObject(w, it);
            let shape = &mut w[it].m_geometryInfo;
            (shape.m_majorRadius, shape.m_minorRadius, shape.m_boundingCircleRadius) = (5.0, 5.0, 5.0);
            PartitionManager_registerObject(w, it)
        })
    }
    f.put(b, &Coord3D { x: -900.0, y: -900.0, z: 0.0 }, 0.0);
    // Ten apart they touch.
    for (x, angle, isTold) in [
        (-920.0, 0.0, false),
        (-910.004, 0.0, false),
        (-909.999, 0.0, false),
        (-909.999, 0.005, false),
        (-909.999, 0.05, true),
        (-920.0, 0.0, false),
        (-910.004, 0.0, false),
        (-909.95, 0.0, true),
    ] {
        f.put(a, &Coord3D { x, y: -900.0, z: 0.0 }, angle);
        let told = partition::touched(&mut f.w).iter().any(|it| [it.0, it.1] == [a, b] || [it.0, it.1] == [b, a]);
        assert_eq!(told, isTold, "to {x}, turned to {angle}")
    }
    // Nor does he come into another area of the scripts by it, or by turning.
    let place = |f: &Field| f.w[f.w[a].m_more.unwrap()].m_iPos.x;
    for (x, angle, is) in [(-920.004, 0.0, -920), (-919.999, 0.0, -920), (-919.995, 0.05, -920), (-919.9, 0.05, -919)] {
        f.put(a, &Coord3D { x, y: -900.0, z: 0.0 }, angle);
        assert_eq!(place(&f), is, "to {x}")
    }
}

/// Whether somebody is near enough for a weapon that has to touch its target: the original asks as if he looked along the map, whichever way he stands. A truck full of explosives that came across went off a frame too early.
#[test]
fn for_a_weapon_that_touches_it_does_not_count_which_way_one_looks() {
    for order in [Order::Exact, FAST] {
        let mut f = Field::new(order, 1);
        let (a, b) = (f.all[0], f.all[1]);
        for (it, x) in [(a, -920.0), (b, -900.0)] {
            f.w.now_nobody(|w| {
                PartitionManager_unRegisterObject(w, it);
                let shape = &mut w[it].m_geometryInfo;
                shape.m_type = GeometryType::GEOMETRY_BOX;
                (shape.m_majorRadius, shape.m_minorRadius, shape.m_height) = (12.0, 4.0, 10.0);
                (shape.m_boundingCircleRadius, shape.m_boundingSphereRadius) = (13.0, 15.0);
                PartitionManager_registerObject(w, it)
            });
            f.put(it, &Coord3D { x, y: -900.0, z: 0.0 }, 0.0)
        }
        let touches = |f: &mut Field, angle: f32| {
            f.put(a, &Coord3D { x: -920.0, y: -900.0, z: 0.0 }, angle);
            partition::update(&mut f.w);
            f.w.ask(|w| PartitionManager_doesCollide(w, a, b))
        };
        // One behind the other, 24 long and 20 apart, they touch. Turned across he would be only 8 long in that direction.
        assert!(touches(&mut f, 0.0), "{order:?}");
        assert!(touches(&mut f, std::f32::consts::FRAC_PI_2), "{order:?}")
    }
}

/// The original looks for what such a weapon touches in the cells around it, and something large stands in fewer cells than it covers: so it may be found only when one is a good deal inside of it. In the fast order it is found where the two begin to touch.
#[test]
fn something_large_is_touched_as_late_as_the_original_finds_it() {
    let found = [Order::Exact, FAST].map(|order| {
        let mut f = Field::new(order, 1);
        // As the field of all tests has them
        let cell = 50.0;
        let (a, b) = (f.all[0], f.all[1]);
        for (it, radius) in [(a, 0.5 * cell), (b, 0.9 * cell)] {
            f.w.now_nobody(|w| {
                PartitionManager_unRegisterObject(w, it);
                w[it].m_geometryInfo = GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, false, 1.0, radius, radius);
                PartitionManager_registerObject(w, it)
            })
        }
        // Wherever in its cell the large one stands: how far apart are their middles when they touch first?
        [0.0, 0.25, 0.5, 0.75].map(|part| {
            let x = -900.0 + part * cell;
            f.put(b, &Coord3D { x, y: -900.0, z: 0.0 }, 0.0);
            let isTouched = |far: &i32| {
                f.put(a, &Coord3D { x: x - *far as f32 / 100.0 * cell, y: -900.0, z: 0.0 }, 0.0);
                partition::update(&mut f.w);
                f.w.ask(|w| PartitionManager_doesCollide(w, a, b))
            };
            (0..150).rev().find(isTouched).unwrap()
        })
    });
    assert!(found[1].iter().all(|far| (138..=140).contains(far)), "{found:?}");
    assert!(found[0].iter().all(|far| *far <= 140) && found[0].iter().any(|far| *far < 130), "{found:?}")
}

/// A question that is asked while somebody searches can begin a search of its own. By the rules Original the first one then passes by whoever the second has met, a fault of the original that decides whom a hunter sees. In the fast order nobody is missed.
#[test]
fn a_search_inside_of_a_search_hides_whom_it_has_met() {
    for order in [Order::Exact, FAST] {
        let mut f = Field::new(order, 1);
        let all = f.all.clone();
        let (me, near) = (all[0], [all[1], all[2], all[3]]);
        for (i, it) in all.iter().enumerate() {
            // Only these four are here, side by side; all others are far away.
            let x = if i < 4 { -900.0 + 4.0 * i as f32 } else { 3000.0 };
            f.put(*it, &Coord3D { x, y: -900.0, z: 0.0 }, 0.0)
        }
        partition::settle(&mut f.w);
        let found = |f: &mut Field, asksAround: bool| {
            f.w.ask(|w| {
                let dc = DistanceCalculationType::FROM_CENTER_2D;
                let asks = |_: Obj| {
                    if asksAround {
                        iterateObjectsInRange(w, Around::Thing(me), 60.0, dc, |_| true);
                    }
                    true
                };
                iterateObjectsInRange(w, Around::Thing(me), 60.0, dc, asks).len()
            })
        };
        assert_eq!(found(&mut f, false), near.len(), "{order:?}: all of them");
        assert_eq!(found(&mut f, true), if order == Order::Exact { 1 } else { near.len() }, "{order:?}: with a search inside")
    }
}

/// A file can say that a place is looked for a thousand million far away, where one step more is the same number again.
#[test]
fn a_place_is_looked_for_on_the_map_and_not_behind_it() {
    let mut f = Field::new(FAST, 1);
    let field = Region3D { lo: Coord3D::default(), hi: Coord3D { x: 400.0, y: 300.0, z: 0.0 } };
    f.w.put(ground::TerrainLogic::field(field));
    let center = Coord3D { x: 200.0, y: 100.0, z: 0.0 };
    for (minRadius, maxRadius) in [(0.0, 1e9), (1e9, 1e9), (0.0, f32::INFINITY)] {
        // No place is high enough.
        let options = FindPositionOptions { minRadius, maxRadius, maxZDelta: -1.0, startAngle: Some(0.0), ..Default::default() };
        assert!(f.w.now_nobody(|w| PartitionManager_findPositionAround(w, &center, &options)).is_none())
    }
}
