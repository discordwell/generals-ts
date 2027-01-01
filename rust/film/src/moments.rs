//! What happens where, second by second, and out of that the places and times at which a film should be.

use crate::{Match, keep};
use enums::*;
use object::*;
use std::collections::BTreeMap;
use std::path::Path;
use world::World;

/// Units of the world. From its usual height the camera shows some four of these squares beside each other.
const SQUARE: Real = 120.0;
/// Squares around the one in the middle
const AROUND: i32 = 2;
const NEAR: i32 = 1;
/// Seconds
const LONG: u32 = 10;
const NEARLY: u32 = 6;
const BLOW: u32 = 3;
/// From the launch of a superweapon until all of it has come down
const STRIKE: u32 = 30;
/// Several that strike beside each other are one picture from high above.
const WIDE: i32 = 4;
/// Two moments are two when they lie so many seconds or so many squares apart.
const APART: (u32, i32) = (20, 8);

/// Of a square in one second
#[derive(Default, Clone)]
struct Here {
    /// Who can fight, by player, and those of them who walk
    units: BTreeMap<u8, u32>,
    soldiers: BTreeMap<u8, u32>,
    shots: u32,
    /// Of them those of soldiers
    rifles: u32,
    /// Units that died, and what they had cost
    fallen: u32,
    value: u32,
    /// Buildings
    razed: u32,
    /// Health that was taken from anybody
    harm: f32,
    /// Superweapons that were launched at a place here
    launches: u32,
}
impl Here {
    fn add(&mut self, other: &Here) {
        for (player, count) in &other.units {
            *self.units.entry(*player).or_default() += count
        }
        for (player, count) in &other.soldiers {
            *self.soldiers.entry(*player).or_default() += count
        }
        self.shots += other.shots;
        self.rifles += other.rifles;
        self.fallen += other.fallen;
        self.value += other.value;
        self.razed += other.razed;
        self.harm += other.harm;
        self.launches += other.launches
    }
    /// Units in all, and those who do not belong to the one who has the most here
    fn sides(&self) -> (u32, u32) {
        sidesOf(&self.units)
    }
}
fn sidesOf(all: &BTreeMap<u8, u32>) -> (u32, u32) {
    let (sum, most) = (all.values().sum(), all.values().copied().max().unwrap_or(0));
    (sum, sum - most)
}
type Square = (i32, i32);
type Second = BTreeMap<Square, Here>;

fn squareOf(x: Real, y: Real) -> Square {
    ((x / SQUARE).floor() as i32, (y / SQUARE).floor() as i32)
}

struct Moment {
    second: u32,
    square: Square,
    /// Most units at once, and of them those of all but the strongest player
    units: (u32, u32),
    /// The same of the soldiers, at the beginning
    soldiers: (u32, u32),
    all: Here,
    /// The second in which the most health is taken
    peak: u32,
}

pub fn find(game: &mut Match, last: u32, every: u32, many: usize, states: Option<&Path>, out: Option<&Path>) -> std::result::Result<(), String> {
    let begun = game.step() / 30;
    game.game.world.ask(|w| {
        for player in w.the::<PlayerList>().m_players.iter().filter(|player| w[**player].m_isPlayableSide) {
            let it = &w[*player];
            println!("player {}: {}, colour {:06x}", it.m_playerIndex, text::shown(&it.m_side), it.m_color & 0xff_ffff)
        }
    });
    let mut seconds: Vec<Second> = Vec::new();
    if let Some(folder) = states {
        std::fs::create_dir_all(folder).map_err(|error| format!("{}: {error}", folder.display()))?
    }
    while game.step() < last * 30 {
        let mut second = Second::new();
        loop {
            game.play();
            listen(&mut game.game.world, &mut second);
            if game.step().is_multiple_of(30) {
                break;
            }
        }
        game.game.world.ask(|w| count(w, &mut second));
        let now = game.step() / 30;
        if let Some(folder) = states.filter(|_| now.is_multiple_of(every)) {
            keep(game, folder)?
        }
        if now.is_multiple_of(60) {
            let mut players = BTreeMap::<u8, u32>::new();
            second.values().flat_map(|here| &here.units).for_each(|(player, count)| *players.entry(*player).or_default() += count);
            let mut most: Vec<(u32, u8)> = players.iter().map(|(player, count)| (*count, *player)).collect();
            most.sort_by(|a, b| b.cmp(a));
            let armies: Vec<String> = most.iter().take(8).map(|(count, player)| format!("{player}:{count}")).collect();
            println!("{} min: {} units of {} players, {}", now / 60, most.iter().map(|it| it.0).sum::<u32>(), most.len(), armies.join(" "))
        }
        seconds.push(second)
    }
    let mut lines = String::new();
    // Where there is a fight, and how it goes on for ten seconds
    let mut all: Vec<Moment> = Vec::new();
    for at in (0..seconds.len()).step_by(2) {
        for (square, _) in seconds[at].iter().filter(|(_, here)| here.shots + here.fallen > 0) {
            all.push(moment(&seconds, at, *square, AROUND, LONG, begun))
        }
    }
    lines += &say("where the most fight", &all, many, |it| it.units.1 as f32 * (1.0 + it.all.shots as f32).sqrt());
    lines += &say("where the most fall within ten seconds", &all, many, |it| it.all.fallen as f32);
    // Near by, and nobody in a tank who would hide them
    let mut near: Vec<Moment> = Vec::new();
    for at in 0..seconds.len() {
        for (square, _) in seconds[at].iter().filter(|(_, here)| here.rifles > 0) {
            let it = moment(&seconds, at, *square, NEAR, NEARLY, begun);
            if it.soldiers.1 >= 3 && it.soldiers.0 <= 24 && it.units.0 <= it.soldiers.0 + 3 {
                near.push(it)
            }
        }
    }
    lines += &say("where a few soldiers fight soldiers", &near, many, |it| {
        (if it.soldiers.1 < 8 { it.soldiers.1 } else { 8 }) as f32 * (it.all.rifles as f32).sqrt()
    });
    let mut blows: Vec<Moment> = Vec::new();
    for at in 0..seconds.len() {
        for (square, _) in seconds[at].iter().filter(|(_, here)| here.harm > 1000.0) {
            blows.push(moment(&seconds, at, *square, AROUND, BLOW, begun))
        }
    }
    let mut strikes: Vec<Moment> = Vec::new();
    for at in 0..seconds.len() {
        for (square, _) in seconds[at].iter().filter(|(_, here)| here.launches > 0) {
            strikes.push(moment(&seconds, at, *square, WIDE, STRIKE, begun))
        }
    }
    println!("\n{} superweapons were launched", seconds.iter().flat_map(|second| second.values()).map(|here| here.launches).sum::<u32>());
    lines += &say("where superweapons strike", &strikes, many, |it| {
        (it.all.launches * (1 + 4 * it.all.razed + it.all.fallen)) as f32
    });
    lines += &say("the hardest blows within three seconds", &blows, many, |it| it.all.harm);
    out.map_or(Ok(()), |out| std::fs::write(out, lines).map_err(|error| format!("{}: {error}", out.display())))
}

fn moment(seconds: &[Second], at: usize, square: Square, around: i32, long: u32, begun: u32) -> Moment {
    let mut all = Here::default();
    let (mut units, mut soldiers, mut peak, mut most) = ((0, 0), None, at, 0.0);
    for (number, second) in seconds.iter().enumerate().skip(at).take(long as usize) {
        let mut now = Here::default();
        for y in -around..=around {
            for x in -around..=around {
                if let Some(here) = second.get(&(square.0 + x, square.1 + y)) {
                    now.add(here)
                }
            }
        }
        let sides = now.sides();
        units = (units.0.max(sides.0), units.1.max(sides.1));
        soldiers.get_or_insert(sidesOf(&now.soldiers));
        if now.harm > most {
            (peak, most) = (number, now.harm)
        }
        all.add(&now)
    }
    Moment { second: begun + at as u32, square, units, soldiers: soldiers.unwrap_or_default(), all, peak: begun + peak as u32 }
}

/// As a table for the eye, and a line of JSON for each
fn say(what: &str, all: &[Moment], many: usize, worth: impl Fn(&Moment) -> f32) -> String {
    let mut lines = String::new();
    println!("\n{what}\n   frame   min      x      y  units others  shots fallen   value razed    harm  peak launched  score");
    let mut order: Vec<(f32, &Moment)> = all.iter().map(|it| (worth(it), it)).filter(|it| it.0 > 0.0).collect();
    order.sort_by(|a, b| b.0.total_cmp(&a.0).then(a.1.second.cmp(&b.1.second)).then(a.1.square.cmp(&b.1.square)));
    let mut taken: Vec<&Moment> = Vec::new();
    for (score, it) in order {
        let isNear = |other: &&&Moment| {
            other.second.abs_diff(it.second) < APART.0 && (other.square.0 - it.square.0).abs().max((other.square.1 - it.square.1).abs()) < APART.1
        };
        if taken.iter().any(|other| isNear(&other)) {
            continue;
        }
        let middle = |square: i32| (square as f32 + 0.5) * SQUARE;
        let (units, others) = it.units;
        let Here { shots, fallen, value, razed, harm, launches, .. } = it.all;
        println!(
            "{:>8} {:>5.1} {:>6.0} {:>6.0} {units:>6} {others:>6} {shots:>6} {fallen:>6} {value:>7} {razed:>5} {harm:>7.0} {:>5} {launches:>8} {score:>6.0}",
            it.second * 30,
            it.second as f32 / 60.0,
            middle(it.square.0),
            middle(it.square.1),
            it.peak * 30
        );
        lines += &format!(
            "{{\"what\":\"{what}\",\"from\":{},\"x\":{},\"y\":{},\"units\":{units},\"others\":{others},\"shots\":{shots},\"fallen\":{fallen},\"value\":{value},\"razed\":{razed},\"launched\":{launches},\"peak\":{}}}\n",
            it.second * 30,
            middle(it.square.0),
            middle(it.square.1),
            it.peak * 30
        );
        taken.push(it);
        if taken.len() == many {
            break;
        }
    }
    lines
}

fn isUnit(w: &W, obj: Obj) -> bool {
    let is = |kind: KindOfType| Object::isKindOf(w, obj, kind);
    (is(KindOfType::KINDOF_INFANTRY) || is(KindOfType::KINDOF_VEHICLE))
        && is(KindOfType::KINDOF_CAN_ATTACK)
        && !is(KindOfType::KINDOF_PROJECTILE)
        && !is(KindOfType::KINDOF_DOZER)
}

/// What this frame has left to be seen. Nobody else reads it here.
fn listen(w: &mut World, second: &mut Second) {
    let shown = std::mem::take(&mut w.the_mut::<Shown>().0);
    w.ask(|w| {
        let mut at = |who: ObjectID, act: &mut dyn FnMut(Obj, &mut Here)| {
            if let Some(obj) = w.findObjectByID(who) {
                let pos = w[obj].getPosition();
                act(obj, second.entry(squareOf(pos.x, pos.y)).or_default())
            }
        };
        for (_, seen) in &shown {
            match seen {
                Seen::Shot { who, .. } => at(*who, &mut |obj, here| {
                    here.shots += 1;
                    here.rifles += Object::isKindOf(w, obj, KindOfType::KINDOF_INFANTRY) as u32
                }),
                // Who shall die at once gets a million. It is no more than he had.
                Seen::Hit { victim, amount, .. } => at(*victim, &mut |obj, here| {
                    let most = Object::getActiveBody(w, obj).map_or(0.0, |body| w[body].m_maxHealth);
                    // Nor does it say anything of who cannot die.
                    here.harm += if most > 50000.0 {
                        0.0
                    } else if *amount < most {
                        *amount
                    } else {
                        most
                    }
                }),
                Seen::Died { who, .. } => at(*who, &mut |obj, here| {
                    if isUnit(w, obj) {
                        here.fallen += 1;
                        here.value += Object::getTemplate(w, obj).m_buildCost as u32
                    } else if Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE) {
                        here.razed += 1
                    }
                }),
                _ => {}
            }
        }
    });
    for pos in shown.iter().filter_map(|(_, seen)| if let Seen::Launch { pos } = seen { Some(pos) } else { None }) {
        second.entry(squareOf(pos.x, pos.y)).or_default().launches += 1
    }
}
fn count(w: &W, second: &mut Second) {
    for obj in allObjects(w).filter(|obj| !w[*obj].isEffectivelyDead() && isUnit(w, *obj)) {
        let Some(player) = Object::getControllingPlayer(w, obj) else { continue };
        let pos = w[obj].getPosition();
        let here = second.entry(squareOf(pos.x, pos.y)).or_default();
        *here.units.entry(w[player].m_playerIndex).or_default() += 1;
        if Object::isKindOf(w, obj, KindOfType::KINDOF_INFANTRY) {
            *here.soldiers.entry(w[player].m_playerIndex).or_default() += 1
        }
    }
}
