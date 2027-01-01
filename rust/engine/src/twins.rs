//! What the page has to know behind each frame: of each thing what is another than in the last one, who has gone, and what is to be seen or heard besides. As words of 32 bits, which src/rust/logic.ts reads in the same order and gives
//! to its twins. It only looks at the rows, so whoever writes to them has nothing to do for it.

use economy::{ProductionUpdate, workOf};
use enums::ProductionType;
use math::basetype::Coord3D;
use object::*;
use world::World;

/// Which of a thing's words follow, in this order.
mod has {
    /// Somebody new: his template, his team, who has made him
    pub const NEW: u32 = 1;
    /// 12 of his matrix
    pub const PLACE: u32 = 2;
    /// 3 of his speed
    pub const SPEED: u32 = 4;
    /// Health, and the most he can have
    pub const HEALTH: u32 = 8;
    /// 4 for the bits that go and 4 for those that come: ObjectStatusMaskType
    pub const STATUS: u32 = 16;
    /// The same of ModelConditionFlags
    pub const CONDITION: u32 = 32;
    pub const TEAM: u32 = 64;
    pub const LEVEL: u32 = 128;
    /// How far it is built, in percent, and who builds it
    pub const BUILT: u32 = 256;
    /// 4 for all bits of DisabledMaskType
    pub const DISABLED: u32 = 512;
    /// What a building makes: how many entries, and of each 8 words
    pub const PRODUCTION: u32 = 1024;
    /// 4 for all bits of UpgradeMaskType: those that are the thing's own
    pub const UPGRADES: u32 = 2048;
    /// 1 when its AI has nothing to do, and 2 more for a dozer that waits for work
    pub const IDLE: u32 = 4096;
    /// Inside of whom it is, or 0. These words come before those of its place.
    pub const INSIDE: u32 = 8192;
    /// How many special powers, and of each 5 words: in which frame it is ready, how often it is paused, since when, how far it was then, and when it is ready for all buildings of its player that have it
    pub const POWERS: u32 = 1 << 20;
}

/// What the page knows of a thing.
#[derive(Clone, Default)]
struct Told {
    id: u32,
    transform: [u32; 12],
    speed: [u32; 3],
    health: [u32; 2],
    status: u128,
    condition: u128,
    team: u32,
    level: u32,
    built: [u32; 2],
    disabled: u128,
    production: Vec<u32>,
    upgrades: u128,
    idle: u32,
    inside: u32,
    powers: Vec<u32>,
}

#[derive(Default)]
pub struct Twins {
    /// By the place of the thing's row
    told: Vec<Told>,
    missing: usize,
    /// By number, what the page knows of each player behind his first words
    players: Vec<Vec<u32>>,
}

/// What a player has: first, in every frame, his money, the power that is made and used and until when it is sabotaged. Then how many words follow, none if they are as before: his rank (5), his radars (3), the upgrades that he has and
/// those that are being made (4 and 4), what stands in the score (9), of each player how many units and buildings of his he has destroyed, and the names of his sciences, in three lists.
fn player(w: &World, player: Idx<Player>) -> ([u32; 4], Vec<u32>) {
    let it = &w[player];
    let (energy, score) = (&it.m_energy, &it.m_scoreKeeper);
    let first = [it.m_money.m_money, energy.m_energyProduction as u32, energy.m_energyConsumption as u32, energy.m_powerSabotagedTillFrame];
    let mut to: Vec<u32> = [it.m_rankLevel, it.m_skillPoints, it.m_sciencePurchasePoints, it.m_levelUp, it.m_levelDown].map(|it| it as u32).into();
    to.extend([it.m_radarCount as u32, it.m_disableProofRadarCount as u32, it.m_radarDisabled as u32]);
    to.extend(words(it.m_upgradesCompleted.0));
    to.extend(words(it.m_upgradesInProgress.0));
    to.extend(
        [score.m_totalMoneyEarned, score.m_totalMoneySpent, score.m_totalUnitsBuilt, score.m_totalUnitsLost, score.m_totalBuildingsBuilt].map(|it| it as u32),
    );
    to.extend(
        [score.m_totalBuildingsLost, score.m_totalTechBuildingsCaptured, score.m_totalFactionBuildingsCaptured, score.m_currentScore].map(|it| it as u32),
    );
    for that in 0..w.the::<PlayerList>().getPlayerCount() as u8 {
        to.extend([&score.m_totalUnitsDestroyed, &score.m_totalBuildingsDestroyed].map(|all| all.get(&that).copied().unwrap_or(0) as u32))
    }
    for sciences in [&it.m_sciences, &it.m_sciencesDisabled, &it.m_sciencesHidden] {
        to.push(sciences.len() as u32);
        sciences.iter().for_each(|science| text(&mut to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(NameKeyType(science.0))))
    }
    (first, to)
}

/// The entries of its queue: their type, the template or the upgrade, their number, how far, for how many frames, how many of how many, and the door.
fn production(w: &World, object: Obj) -> Vec<u32> {
    let mut to = Vec::new();
    for module in w[object].m_behaviors.iter() {
        let Some(production) = module.down::<ProductionUpdate>() else { continue };
        for it in &w[production].m_productionQueue {
            let what = if it.m_type == ProductionType::PRODUCTION_UNIT { it.m_objectToProduce.index() } else { it.m_upgradeToResearch.index() };
            to.extend([it.m_type.0 as u32, what as u32, it.m_productionID.0 as u32, it.m_percentComplete.to_bits(), it.m_framesUnderConstruction as u32]);
            to.extend([it.m_productionQuantityTotal, it.m_productionQuantityProduced, it.m_exitDoor.0].map(|it| it as u32))
        }
    }
    to
}
/// A power that no building of its player shares has this in the place of its player's frame.
const NOT_SHARED: u32 = u32::MAX;
fn powers(w: &World, object: Obj) -> Vec<u32> {
    let (it, rules) = (&w[object], w.rules::<Rules>());
    let player = it.m_team.map(|team| w.the::<PlayerList>().getNthPlayer(w[team].m_player)).filter(|_| it.m_specialPowerBits.any());
    let Some(player) = player else { return Vec::new() };
    let all = it.m_behaviors.iter().filter_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module));
    all.flat_map(|module| {
        let data: &SpecialPowerModuleData = rules.moduleDatas.get(w[module].m_moduleData);
        let power = Some(data.m_specialPowerTemplate).filter(|it| it.is_some()).map(|it| rules.specialPower(it)).filter(|it| it.m_sharedNSync);
        let it = &w[module];
        let shared = power.map_or(NOT_SHARED, |power| w[player].getSpecialPowerReadyFrame(power).unwrap_or(0));
        [it.m_availableOnFrame, it.m_pausedCount as u32, it.m_pausedOnFrame, it.m_pausedPercent.to_bits(), shared]
    })
    .collect()
}
fn text(to: &mut Vec<u32>, text: &[u8]) {
    to.push(text.len() as u32);
    to.extend(text.chunks(4).map(|four| four.iter().rev().fold(0, |word, &byte| word << 8 | byte as u32)))
}
fn coord(it: &Coord3D) -> [u32; 3] {
    [it.x, it.y, it.z].map(f32::to_bits)
}
fn idle(w: &W, object: Obj) -> u32 {
    let isIdle = w[object].m_ai.is_some_and(|ai| AIInterface::isIdle(w, ai));
    let waits = workOf(w, object).is_some_and(|work| work.m_dozerMachine.m_idle.m_isMarkedAsIdle);
    isIdle as u32 | (waits as u32) << 1
}
fn words(bits: u128) -> [u32; 4] {
    [0, 32, 64, 96].map(|shift| (bits >> shift) as u32)
}

fn bodyOf(w: &World, object: Obj) -> Option<Idx<ActiveBody>> {
    w[object].m_body.and_then(|body| w.down(body))
}
fn look(w: &World, object: Obj) -> Told {
    let it = &w[object];
    let m = it.getTransformMatrix();
    let mut transform = [0; 12];
    for (at, word) in transform.iter_mut().enumerate() {
        *word = m[at / 4][at % 4].to_bits()
    }
    Told {
        id: w.number(object),
        transform,
        speed: it.m_physics.map_or([0; 3], |physics| coord(&w[physics].m_vel)),
        health: bodyOf(w, object).map_or([0; 2], |body| [w[body].m_currentHealth, w[body].m_maxHealth].map(f32::to_bits)),
        status: it.m_status.0,
        condition: it.m_modelCondition.0,
        team: it.m_team.map_or(0, |team| w[team].m_id),
        level: it.m_experienceTracker.m_currentLevel.0 as u32,
        built: [it.m_constructionPercent.to_bits(), it.m_builderID.0 as u32],
        disabled: it.m_disabledMask.0,
        production: production(w, object),
        upgrades: it.m_objectUpgradesCompleted.0,
        idle: 0,
        inside: it.m_containedBy.map_or(0, |container| w.number(container)),
        powers: powers(w, object),
    }
}

impl Twins {
    /// All that is there now the page knows already.
    pub fn begin(&mut self, w: &World) {
        for object in w.all::<Object>() {
            // Who is idle it does not know.
            *self.of(object) = Told { idle: u32::MAX, ..look(w, object) }
        }
    }
    fn of(&mut self, object: Obj) -> &mut Told {
        let place = object.place();
        if self.told.len() <= place {
            self.told.resize(place + 1, Told::default())
        }
        &mut self.told[place]
    }

    pub fn look(&self, w: &World, to: &mut Vec<u32>) {
        for object in w.all::<Object>() {
            let it = look(w, object);
            to.extend([it.id, w[object].m_template.index() as u32]);
            to.extend(it.transform);
            to.extend(it.health)
        }
    }

    /// The names by which the page finds what is a number here: of all things with the number that orders call them by, and of the weapons.
    pub fn names(&self, w: &World) -> Vec<u32> {
        let (things, weapons) = (&w.rules::<Rules>().TheThingFactory, &w.rules::<Rules>().TheWeaponStore);
        let mut to = vec![things.iter().count() as u32];
        for (_, thing) in things.iter() {
            to.push(thing.m_templateID as u32);
            text(&mut to, &thing.m_nameString)
        }
        to.push(weapons.iter().count() as u32);
        weapons.iter().for_each(|(_, weapon)| text(&mut to, &weapon.m_name));
        to
    }

    pub fn write(&mut self, w: &mut World, to: &mut Vec<u32>) {
        // By their numbers, since the page makes them in this order.
        let mut all: Vec<Obj> = w.all::<Object>().collect();
        all.sort_unstable_by_key(|object| w.number(*object));

        // First who has gone: his row may be somebody else's by now.
        let gone: Vec<u32> = self.told.iter().map(|it| it.id).filter(|id| *id != 0 && w.find::<Object>(*id).is_none()).collect();
        to.push(gone.len() as u32);
        to.extend(&gone);

        let count = to.len();
        to.push(0);
        let idle = w.ask(|w| all.iter().map(|object| idle(w, *object)).collect::<Vec<_>>());
        for (object, idle) in all.into_iter().zip(idle) {
            let (now, told) = (Told { idle, ..look(w, object) }, self.of(object));
            let isNew = told.id != now.id;
            if isNew {
                *told = Told { id: now.id, ..Default::default() }
            }
            let at = to.len();
            to.extend([now.id, 0]);
            let mut mask = 0;
            let mut put = |is: bool, bit: u32, words: &[u32]| {
                if is {
                    mask |= bit;
                    to.extend(words)
                }
            };
            put(isNew, has::NEW, &[w[object].m_template.index() as u32, now.team, w[object].m_producerID.0 as u32]);
            put(now.inside != told.inside, has::INSIDE, &[now.inside]);
            put(now.transform != told.transform, has::PLACE, &now.transform);
            put(now.speed != told.speed, has::SPEED, &now.speed);
            // A new level gives a twin another health by itself.
            put(now.health != told.health || now.level != told.level, has::HEALTH, &now.health);
            for (bit, now, told) in [(has::STATUS, now.status, told.status), (has::CONDITION, now.condition, told.condition)] {
                put(now != told, bit, &[words(told & !now), words(now & !told)].concat())
            }
            put(!isNew && now.team != told.team, has::TEAM, &[now.team]);
            put(now.level != told.level, has::LEVEL, &[now.level]);
            put(now.built != told.built, has::BUILT, &now.built);
            put(now.disabled != told.disabled, has::DISABLED, &words(now.disabled));
            put(now.production != told.production, has::PRODUCTION, &[&[now.production.len() as u32 / 8], &now.production[..]].concat());
            put(now.upgrades != told.upgrades, has::UPGRADES, &words(now.upgrades));
            put(now.idle != told.idle, has::IDLE, &[now.idle]);
            put(now.powers != told.powers, has::POWERS, &[&[now.powers.len() as u32 / 5], &now.powers[..]].concat());
            if mask == 0 {
                to.truncate(at);
                continue;
            }
            to[at + 1] = mask;
            to[count] += 1;
            *told = now
        }
        for told in self.told.iter_mut().filter(|it| gone.contains(&it.id)) {
            told.id = 0
        }

        let players = w.the::<PlayerList>().m_players.clone();
        self.players.resize(players.len(), Vec::new());
        to.push(players.len() as u32);
        for (row, told) in players.iter().zip(&mut self.players) {
            let (first, rest) = player(w, *row);
            to.extend(first);
            if *told == rest {
                to.push(0)
            } else {
                to.push(rest.len() as u32);
                to.extend(&rest);
                *told = rest
            }
        }

        let shown = std::mem::take(&mut w.the_mut::<Shown>().0);
        let missing = world::missing();
        let isMissing = missing.len() != self.missing;
        to.push(shown.len() as u32 + isMissing as u32);
        for (audience, seen) in &shown {
            put_seen(to, w, *audience, seen)
        }
        if isMissing {
            self.missing = missing.len();
            to.extend([kind::MISSING, 0, 0]);
            text(to, missing.join("\n").as_bytes())
        }
    }
}

mod kind {
    pub const SHOT: u32 = 1;
    pub const BURST: u32 = 2;
    pub const HIT: u32 = 3;
    pub const DIED: u32 = 4;
    pub const EFFECT: u32 = 5;
    pub const SOUND: u32 = 6;
    pub const MESSAGE: u32 = 7;
    pub const EVA: u32 = 8;
    /// The names of what was asked for and is not written yet: all of them, when there is one more
    pub const MISSING: u32 = 9;
    pub const FLOATING: u32 = 10;
    pub const LASER: u32 = 11;
    pub const PARTICLES: u32 = 12;
    pub const LOOP: u32 = 13;
    pub const ANIMATION: u32 = 14;
    pub const FLASH: u32 = 15;
    pub const UPLINK: u32 = 17;
    pub const RADAR: u32 = 18;
}
/// Its kind, for whom it is (two words), and what it says.
fn put_seen(to: &mut Vec<u32>, w: &World, audience: Audience, seen: &Seen) {
    let begin = |to: &mut Vec<u32>, kind: u32| {
        let whom = match audience {
            Audience::All => [0, 0],
            Audience::Place => [1, 0],
            Audience::Thing => [2, 0],
            Audience::Player(player) => [3, player as u32],
        };
        to.push(kind);
        to.extend(whom)
    };
    match seen {
        Seen::Shot { who, weapon, slot, victim, pos } => {
            begin(to, kind::SHOT);
            to.extend([who.0 as u32, weapon.index() as u32, slot.0 as u32, victim.0 as u32]);
            to.extend(coord(pos))
        }
        Seen::Burst { who, weapon, pos } => {
            begin(to, kind::BURST);
            to.extend([who.0 as u32, weapon.index() as u32]);
            to.extend(coord(pos))
        }
        Seen::Hit { victim, source, damageType, amount } => {
            begin(to, kind::HIT);
            to.extend([victim.0 as u32, source.0 as u32, damageType.0 as u32, amount.to_bits()])
        }
        Seen::Died { who, killer, damageType, deathType } => {
            begin(to, kind::DIED);
            to.extend([who.0 as u32, killer.0 as u32, damageType.0 as u32, deathType.0 as u32])
        }
        Seen::Effect { fx, who, pos } => {
            begin(to, kind::EFFECT);
            to.push(who.0 as u32);
            to.extend(coord(pos));
            text(to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(*fx))
        }
        Seen::Sound { name, who, pos } => {
            begin(to, kind::SOUND);
            to.push(who.0 as u32);
            to.extend(coord(pos));
            text(to, name)
        }
        Seen::Message { label } => {
            begin(to, kind::MESSAGE);
            text(to, label)
        }
        Seen::Eva { message } => {
            begin(to, kind::EVA);
            to.push(*message as u32)
        }
        Seen::Floating { label, amount, pos, color } => {
            begin(to, kind::FLOATING);
            to.extend([*amount as u32, *color]);
            to.extend(coord(pos));
            text(to, label)
        }
        Seen::Laser { laser, from, to: target, start, end } => {
            begin(to, kind::LASER);
            to.extend([laser.0 as u32, from.0 as u32, target.0 as u32]);
            to.extend(coord(start));
            to.extend(coord(end))
        }
        Seen::Particles { system, who, offset, frames } => {
            begin(to, kind::PARTICLES);
            to.extend([who.0 as u32, *frames]);
            to.extend(coord(offset));
            text(to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(*system))
        }
        Seen::Loop { name, who, isOn } => {
            begin(to, kind::LOOP);
            to.extend([who.0 as u32, *isOn as u32]);
            text(to, name)
        }
        Seen::Animation { who, frames, isLoop } => {
            begin(to, kind::ANIMATION);
            to.extend([who.0 as u32, *frames, *isLoop as u32])
        }
        Seen::Flash { who, by } => {
            begin(to, kind::FLASH);
            to.extend([who.0 as u32, by.0 as u32])
        }
        Seen::Uplink { who, status, laser, at, scorch } => {
            begin(to, kind::UPLINK);
            to.extend([who.0 as u32, status.0 as u32, laser.0 as u32, *scorch as u32]);
            to.extend(coord(at))
        }
        Seen::Radar { event, who, pos } => {
            begin(to, kind::RADAR);
            to.extend([*event as u32, who.0 as u32]);
            to.extend(coord(pos))
        }
    }
}
