//! Very many superweapons at once, without a page: a third of each kind in a ring around the armies, loaded, and all fired in the same frame by the order that a player's click gives. tools/hundred.ts does the same with a picture.

use crate::{Words, begin, time::measure};
use enums::*;
use line::{Game, History};
use math::basetype::Coord3D;
use math::trig::{Cos, Sin};
use object::*;
use powers::ParticleUplinkCannonUpdate;
use std::cell::RefCell;
use std::collections::{BTreeMap, BTreeSet};
use world::World;

const KINDS: [(SpecialPowerType, &str); 3] = [
    (SpecialPowerType::SPECIAL_PARTICLE_UPLINK_CANNON, "particle cannon"),
    (SpecialPowerType::SPECIAL_NEUTRON_MISSILE, "nuclear missile"),
    (SpecialPowerType::SPECIAL_SCUD_STORM, "SCUD storm"),
];
/// The step in which all are loaded and fired: a little later, and a computer player has used some of his.
const FIRE: u32 = 450;
/// The armies come a little before that: else not much of them is left.
const ARMIES: u32 = 390;

struct Weapon {
    who: Obj,
    id: u32,
    player: u8,
    kind: usize,
    power: u32,
    at: Coord3D,
    /// The step in which it struck, or 0, and how many missiles of it came down
    struck: u32,
    missiles: u32,
}
struct Missile {
    of: usize,
    at: Coord3D,
}
#[derive(Default)]
struct Strike {
    weapons: Vec<Weapon>,
    missiles: BTreeMap<u32, Missile>,
    known: BTreeSet<u32>,
}

fn around(w: &W, middle: Coord3D, turn: f32, out: f32) -> Coord3D {
    let (x, y) = (middle.x + out * Cos(turn), middle.y + out * Sin(turn));
    Coord3D { x, y, z: w.the::<ground::TerrainLogic>().getGroundHeight(x, y) }
}
fn put(w: &mut World, kind: ThingTemplateRef, player: u8, at: Coord3D) -> Obj {
    let team = w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam;
    w.now_nobody(|w| {
        let it = TheThingFactory_newObject(w, kind, team);
        setPosition(&mut w.be(it), &at);
        economy::onBuildComplete(w, it);
        it
    })
}
fn players(w: &World) -> Vec<u8> {
    let list = w.the::<PlayerList>();
    (0..list.getPlayerCount() as u8).filter(|at| w[list.getNthPlayer(*at)].m_isPlayableSide).collect()
}
fn middle(w: &World) -> Coord3D {
    let extent = w.the::<ground::TerrainLogic>().getExtent();
    Coord3D { x: ((extent.lo.x + extent.hi.x) / 2.0).round(), y: ((extent.lo.y + extent.hi.y) / 2.0).round(), z: 0.0 }
}
/// Its module, which of the kinds it is, and the number of the power
fn powerOf(w: &W, it: Obj) -> Option<(Idx<SpecialPowerModule>, usize, u32)> {
    w[it].m_behaviors.iter().find_map(|module| {
        let module = w.down::<BehaviorModule, SpecialPowerModule>(*module)?;
        let power = SpecialPowerModule::getSpecialPowerTemplate(w, module)?;
        Some((module, KINDS.iter().position(|(kind, _)| *kind == power.m_type)?, power.m_id))
    })
}

impl Strike {
    fn place(&mut self, w: &mut World, count: usize) {
        *self = Strike::default();
        let (players, middle) = (players(w), middle(w));
        // Nobody can aim at what he has never seen.
        w.now_nobody(|w| players.iter().for_each(|player| PartitionManager_revealMapForPlayerPermanently(w, *player)));
        let all = &w.rules::<Rules>().TheThingFactory;
        let buildable = |kind| all.iter().filter(move |(_, it)| it.isBuildableItem() && it.m_kindof.test(kind));
        let superweapons: Vec<ThingTemplateRef> = buildable(KindOfType::KINDOF_FS_SUPERWEAPON).map(|(at, _)| at).collect();
        let (plant, energy) =
            buildable(KindOfType::KINDOF_FS_POWER).map(|(at, it)| (at, it.m_energyProduction)).max_by_key(|it| it.1).expect("these files have power plants");
        // Which power a building has its module says, so each of them is made once.
        let mut kinds = [ThingTemplateRef::NONE; 3];
        for kind in superweapons {
            let it = put(w, kind, players[0], middle);
            if let Some((_, which, _)) = w.ask(|w| powerOf(w, it))
                && kinds[which].is_none()
            {
                kinds[which] = kind
            }
            w.now(it, |w| TheGameLogic_destroyObject(w, it))
        }
        assert!(kinds.iter().all(|kind| kind.is_some()), "these files have not all three kinds");
        // First the power for all of them, and one plant more for what stands there already: whoever has too little of it for a moment stops loading.
        let (wanted, mut plants) = (kinds.map(|kind| -w.rules::<Rules>().TheThingFactory[kind].m_energyProduction), 0);
        for (at, player) in players.iter().enumerate() {
            let wants: i32 = (at..count).step_by(players.len()).map(|i| wanted[i % 3]).sum();
            for _ in 0..if wants > 0 { wants / energy + 2 } else { 0 } {
                let place = w.ask(|w| around(w, middle, plants as f32 * 0.05, 2150.0 + (plants / 126) as f32 * 150.0));
                put(w, plant, *player, place);
                plants += 1
            }
        }
        for i in 0..count {
            let (player, turn) = (players[i % players.len()], i as f32 / count as f32 * std::f32::consts::TAU);
            let place = w.ask(|w| around(w, middle, turn, 1300.0 + (i % 4) as f32 * 190.0));
            let who = put(w, kinds[i % 3], player, place);
            let (module, kind, power) = w.ask(|w| powerOf(w, who)).expect("it was asked before");
            let ready = w.frame + FIRE * line::stepsInFrame(w);
            w.now(who, |w| SpecialPowerModule::setReadyFrame(w, module, ready));
            // The blows lie around the middle, each a little further out than the one before.
            let at = w.ask(|w| around(w, middle, i as f32 * 2.399, 22.0 * (i as f32).sqrt()));
            self.weapons.push(Weapon { who, id: w.number(who), player, kind, power, at, struck: 0, missiles: 0 })
        }
    }

    /// For the order of each, as the page writes them.
    fn orders(&self, w: &W) -> Vec<u8> {
        let words = self.weapons.iter().flat_map(|it| {
            if let Some((module, _, _)) = powerOf(w, it.who).filter(|(module, _, _)| !SpecialPowerModule::isReady(w, *module)) {
                println!("{} of player {} is ready in frame {} and not in {}", KINDS[it.kind].1, it.player, w[module].m_availableOnFrame, w.getFrame())
            }
            let head = [GameMessage_Type::MSG_DO_SPECIAL_POWER_AT_LOCATION.0 as u32, it.player as u32, 6];
            let arguments = [
                [it.power, 0, 0, 0],
                [it.at.x.to_bits(), it.at.y.to_bits(), it.at.z.to_bits(), 0],
                [INVALID_ANGLE.to_bits(), 0, 0, 0],
                [0; 4],
                [0; 4],
                [it.id, 0, 0, 0],
            ];
            head.into_iter().chain(arguments.into_iter().flatten())
        });
        words.flat_map(u32::to_le_bytes).collect()
    }

    /// A missile that bursts at the place it was sent to has struck, and a beam that stands there. One that somebody shoots down or that never leaves has not.
    fn look(&mut self, w: &W, step: u32) {
        let near = |a: Coord3D, b: Coord3D| (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < 300.0 * 300.0;
        let ofWeapon: BTreeMap<u32, usize> = self.weapons.iter().enumerate().map(|(at, it)| (it.id, at)).collect();
        for it in w.the::<GameLogic>().objects.iter().copied() {
            let isMissile = || w[it].m_behaviors.iter().any(|module| module.class() == classes::NEUTRON_MISSILE_UPDATE);
            if let Some(of) = ofWeapon.get(&(w[it].m_producerID.0 as u32))
                && (Object::isKindOf(w, it, KindOfType::KINDOF_PROJECTILE) || isMissile())
                && self.known.insert(w.getID(it).0 as u32)
            {
                self.missiles.insert(w.getID(it).0 as u32, Missile { of: *of, at: Coord3D { z: f32::INFINITY, ..Default::default() } });
            }
        }
        let weapons = &mut self.weapons;
        self.missiles.retain(|id, missile| {
            let it = w.findObjectByID(ObjectID(*id as i32));
            if let Some(it) = it {
                missile.at = *w[it].getPosition()
            }
            let isOver = it.is_none_or(|it| w[it].isEffectivelyDead());
            let weapon = &mut weapons[missile.of];
            if isOver && near(missile.at, weapon.at) && missile.at.z - weapon.at.z < 200.0 {
                weapon.struck = if weapon.struck == 0 { step } else { weapon.struck };
                weapon.missiles += 1
            }
            !isOver
        });
        for weapon in self.weapons.iter_mut().filter(|it| it.kind == 0 && it.struck == 0) {
            let Some(who) = w.findObjectByID(ObjectID(weapon.id as i32)) else { continue };
            let Some(beam) = w[who].m_behaviors.iter().find_map(|module| w.down::<BehaviorModule, ParticleUplinkCannonUpdate>(*module)) else { continue };
            if w[beam].m_laserStatus != LaserStatus::LASERSTATUS_NONE && near(w[beam].m_currentTargetPosition, weapon.at) {
                weapon.struck = step
            }
        }
    }
    fn say(&self) -> bool {
        for (kind, (_, name)) in KINDS.iter().enumerate() {
            let own = || self.weapons.iter().filter(move |it| it.kind == kind);
            let struck = || own().filter(|it| it.struck != 0).map(|it| (it.struck - FIRE) as f32 / 30.0);
            println!(
                "{name}: {} fired, {} struck, the first after {:.1} s, the last after {:.1} s, missiles that came down {}",
                own().count(),
                struck().count(),
                struck().fold(f32::INFINITY, |a, b| if b < a { b } else { a }),
                struck().fold(0.0, |a: f32, b| if b > a { b } else { a }),
                own().map(|it| it.missiles).sum::<u32>()
            )
        }
        self.weapons.iter().all(|it| it.struck != 0)
    }
}

/// So many units of each player in a block that faces the middle, on their way to attack: two players face each other there, and of more each has his side.
fn armies(w: &mut World, count: usize) {
    let (players, middle) = (players(w), middle(w));
    for (side, player) in players.iter().enumerate() {
        let (own, team) = {
            let it = &w[w.the::<PlayerList>().getNthPlayer(*player)];
            (it.m_side.clone(), it.m_defaultTeam)
        };
        let fights = |it: &ThingTemplate| {
            let is = |kind| it.m_kindof.test(kind);
            (is(KindOfType::KINDOF_VEHICLE) || is(KindOfType::KINDOF_INFANTRY)) && is(KindOfType::KINDOF_CAN_ATTACK) && !is(KindOfType::KINDOF_AIRCRAFT)
        };
        let all = w.rules::<Rules>().TheThingFactory.iter();
        let kinds: Vec<_> = all.filter(|(_, it)| it.isBuildableItem() && it.m_defaultOwningSide == own && fights(it)).map(|(at, _)| at).collect();
        if kinds.is_empty() {
            continue;
        }
        let (turn, across) = (side as f32 / players.len() as f32 * std::f32::consts::TAU, (count as f32).sqrt().ceil() as usize);
        let units: Vec<Obj> = (0..count)
            .map(|i| {
                let (out, aside) = (120.0 + (i / across) as f32 * 25.0, (i % across) as f32 * 25.0 - across as f32 * 12.5);
                let (x, y) = (middle.x + out * Cos(turn) - aside * Sin(turn), middle.y + out * Sin(turn) + aside * Cos(turn));
                w.now_nobody(|w| {
                    let unit = TheThingFactory_newObject(w, kinds[i % kinds.len()], team);
                    let z = w.the::<ground::TerrainLogic>().getGroundHeight(x, y);
                    setPosition(&mut w.be(unit), &Coord3D { x, y, z });
                    unit
                })
            })
            .collect();
        w.now(units[0], |w| AIGroup_groupAttackMoveToPosition(w, &units, &middle, i32::MAX, CommandSourceType::CMD_FROM_AI))
    }
}

pub fn hundred(history: &History, words: &Words) -> bool {
    let (count, army, seconds) = (words.number("count", 99) as usize, words.number("army", 300) as usize, words.number("seconds", 36));
    let strike = RefCell::new(Strike::default());
    let before = |game: &mut Game, step: u32| {
        let w = &mut game.world;
        match step {
            0 => strike.borrow_mut().place(w, count),
            ARMIES => armies(w, army),
            FIRE => return w.ask(|w| strike.borrow().orders(w)),
            _ if step > FIRE => w.ask(|w| strike.borrow_mut().look(w, step)),
            _ => {}
        }
        Vec::new()
    };
    let (steps, mut said) = (FIRE + seconds * 30, None);
    let mut game = measure(steps, FIRE, &|| begin(history, words), &mut |game, step| {
        // The second time is for the watch alone.
        if step == 0 && !strike.borrow().weapons.is_empty() {
            said.get_or_insert_with(|| strike.borrow().say());
        }
        before(game, step)
    });
    let memory = game.state().len() as f64 / 1e6;
    println!("{} players; the state has {memory:.1} MB; not there yet: {}", players(&game.world).len(), world::missing().join(", "));
    game.frame(&[]);
    said.unwrap_or_else(|| strike.borrow().say())
}
