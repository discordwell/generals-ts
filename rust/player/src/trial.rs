//! A small copy, to try something out: some units on some ground, and who is left after so many seconds. It is made of what the player has seen and of the book, and never of the real world, so it knows no more than he does.
//!
//! It has the game's numbers (health, armor, damage also to those near by, range, pauses, magazines, speed, the flight of a shot, how far beside a soldier it goes) and five steps in a second. What it leaves out: ways around something, crowds that
//! stand in each other's way, turrets and turning (`AIMS` stands for both), ranks and bonuses, healing, fire and poison that go on, what puts a machine to sleep or kills its driver, and chance. `rust/x run door try` holds it against the engine itself.

use crate::{Book, Ground, Weapon};

/// One who fights
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Fighter {
    /// `F::LOOK`: what he is
    pub look: i32,
    /// Whoever has another number here is his enemy.
    pub side: u8,
    pub at: [f32; 2],
    /// Of 1. 0: dead
    pub health: f32,
}

/// Seconds of a step
const STEP: f32 = 0.2;
/// Steps of the longest flight that counts
const FLIGHT: usize = 16;
/// Seconds until somebody has turned to another one and aims at him, and until he notices on his way that he has come near enough to the first one
const AIMS: f32 = 0.3;
const NOTICES: f32 = 1.2;

/// What the book says of the kinds that fight, ready for many trials with the same ones
pub struct Trial {
    kinds: Vec<Kind>,
    /// Of each kind against each other one
    against: Vec<Against>,
    /// By the looks of the book: 1 + the place among the kinds
    places: Vec<u16>,
}
struct Kind {
    speed: f32,
    radius: f32,
    weapons: Vec<Weapon>,
}
/// The weapon that does most to this kind, and what a shot of it takes of its health, of 1. Nothing when none can
#[derive(Clone, Copy, Default)]
struct Against {
    weapon: u16,
    takes: f32,
    takesAround: f32,
}
/// What one of them is at
#[derive(Clone, Copy)]
struct Mind {
    kind: u16,
    target: u16,
    /// Seconds until he may shoot
    waits: f32,
    left: i32,
    hasNoticed: bool,
}
const NOBODY: u16 = u16::MAX;
fn larger(a: f32, b: f32) -> f32 {
    if a > b { a } else { b }
}
fn smaller(a: f32, b: f32) -> f32 {
    if a < b { a } else { b }
}
fn far(a: [f32; 2], b: [f32; 2]) -> f32 {
    (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])
}

impl Trial {
    /// Of everybody in the book who can be hurt
    pub fn new(book: &Book) -> Trial {
        let all: Vec<&crate::Thing> = book.things.iter().filter(|it| it.health > 0.0).collect();
        let mut places = vec![0; book.things.last().map_or(0, |last| last.look as usize + 1)];
        for (i, it) in all.iter().enumerate() {
            places[it.look as usize] = i as u16 + 1
        }
        let harms = |it: &&Weapon| it.hurts && it.range > 0.0;
        let kindOf = |it: &&crate::Thing| Kind { speed: it.speed, radius: it.radius, weapons: it.weapons.iter().filter(harms).cloned().collect() };
        let kinds: Vec<Kind> = all.iter().map(kindOf).collect();
        let against = |from: &Kind, to: &crate::Thing| {
            let (flies, isSoldier) = (to.is("AIRCRAFT"), to.is("INFANTRY"));
            // Of a shot that goes beside him he gets something when it bursts near enough: as often as the one circle is a part of the other.
            let part = |weapon: &Weapon, reach: f32| {
                let beside = weapon.scatter[0] + if isSoldier { weapon.scatter[1] } else { 0.0 };
                let hits = if beside > 0.0 { smaller((reach + to.radius) * (reach + to.radius) / (beside * beside), 1.0) } else { 1.0 };
                hits * to.armor.get(weapon.kind).copied().unwrap_or(1.0) / to.health
            };
            let reached = from.weapons.iter().enumerate().filter(|(_, weapon)| if flies { weapon.hitsAir } else { weapon.hitsGround });
            // What it does in a second, with the time to load
            let does = |it: &Weapon| {
                let pause = if it.clip > 0 { it.pause + it.load / it.clip as f32 } else { it.pause };
                it.damage * part(it, it.near) / larger(pause, 0.05)
            };
            let best = reached.max_by(|a, b| does(a.1).total_cmp(&does(b.1)));
            best.map_or(Against::default(), |(at, it)| Against {
                weapon: at as u16,
                takes: it.damage * part(it, it.near),
                takesAround: it.around[0] * part(it, it.around[1]),
            })
        };
        let against = kinds.iter().flat_map(|from| all.iter().map(move |to| against(from, to))).collect();
        Trial { against, kinds, places }
    }
    fn kindOf(&self, look: i32) -> u16 {
        self.places.get(look as usize).map_or(NOBODY, |place| place.wrapping_sub(1))
    }

    /// They fight for so long, and `all` is how they stand then. Each goes for the nearest enemy whom he can hurt. `ground`: whoever would step into water or off a cliff stays where he is.
    pub fn fight(&self, all: &mut [Fighter], seconds: f32, ground: Option<&Ground>) {
        let count = self.kinds.len();
        let begin = |it: &Fighter| {
            let kind = self.kindOf(it.look);
            let weapon = self.kinds.get(kind as usize).and_then(|kind| kind.weapons.first());
            Mind { kind, target: NOBODY, waits: 0.0, left: weapon.map_or(0, |weapon| weapon.clip), hasNoticed: false }
        };
        let mut minds: Vec<Mind> = all.iter().map(begin).collect();
        // What arrives in the next steps: whom it hits, and how much it takes
        let mut flying: [Vec<(u16, f32)>; FLIGHT] = Default::default();
        for step in 0..(seconds / STEP).ceil() as usize {
            for i in 0..all.len() {
                let (me, mut mind) = (all[i], minds[i]);
                let Some(kind) = self.kinds.get(mind.kind as usize).filter(|kind| me.health > 0.0 && !kind.weapons.is_empty()) else { continue };
                let against = &self.against[mind.kind as usize * count..][..count];
                // He looks for another one when his is dead, and now and then whether somebody has come nearer.
                if mind.target == NOBODY || all[mind.target as usize].health <= 0.0 || (step + i) % 5 == 0 {
                    let (mut nearest, mut target) = (f32::INFINITY, NOBODY);
                    for (other, it) in all.iter().enumerate() {
                        let away = far(it.at, me.at);
                        if away < nearest
                            && it.side != me.side
                            && it.health > 0.0
                            && minds[other].kind != NOBODY
                            && against[minds[other].kind as usize].takes > 0.0
                        {
                            (nearest, target) = (away, other as u16)
                        }
                    }
                    if target != mind.target {
                        mind.target = target;
                        mind.waits = larger(mind.waits, AIMS)
                    }
                }
                mind.waits -= STEP;
                if let Some(it) = all.get(mind.target as usize).copied() {
                    let place = minds[mind.target as usize].kind as usize;
                    let Against { weapon, takes, .. } = against[place];
                    let weapon = &kind.weapons[weapon as usize];
                    let away = far(it.at, me.at).sqrt();
                    let between = away - kind.radius - self.kinds[place].radius;
                    if between > weapon.range || away < weapon.nearest {
                        mind.waits = larger(mind.waits, 0.0);
                        let goes = smaller(kind.speed * STEP, larger(between - weapon.range, 0.0)) / larger(away, 1.0);
                        let to = [0, 1].map(|axis| me.at[axis] + (it.at[axis] - me.at[axis]) * goes);
                        if ground.is_none_or(|ground| ground.isOpen(to[0], to[1])) {
                            all[i].at = to
                        }
                    }
                    if between <= weapon.range && !mind.hasNoticed {
                        mind.hasNoticed = true;
                        mind.waits = larger(mind.waits, NOTICES)
                    }
                    while mind.waits <= 0.0 && between <= weapon.range && away >= weapon.nearest {
                        let after = (away / (larger(weapon.flies, 1.0) * STEP)) as usize;
                        let to = &mut flying[(step + after.min(FLIGHT - 1)) % FLIGHT];
                        to.push((mind.target, takes));
                        let reach = larger(weapon.near, weapon.around[1]);
                        for (other, near) in all.iter().enumerate().filter(|_| reach > 0.0) {
                            let place = minds[other].kind;
                            if other == mind.target as usize || other == i || place == NOBODY || near.side == me.side && !weapon.isBlind {
                                continue;
                            }
                            let away = far(near.at, it.at).sqrt() - self.kinds[place as usize].radius;
                            if away < reach {
                                let Against { takes, takesAround, .. } = against[place as usize];
                                to.push((other as u16, if away > weapon.near { takesAround } else { takes }))
                            }
                        }
                        mind.left -= 1;
                        let isEmpty = weapon.clip > 0 && mind.left <= 0;
                        if isEmpty {
                            mind.left = weapon.clip
                        }
                        mind.waits += larger(if isEmpty { larger(weapon.load, weapon.pause) } else { weapon.pause }, 0.02)
                    }
                }
                minds[i] = mind
            }
            for (target, takes) in flying[step % FLIGHT].drain(..) {
                all[target as usize].health -= takes
            }
            all.iter_mut().filter(|it| it.health < 0.0).for_each(|it| it.health = 0.0)
        }
    }
}
