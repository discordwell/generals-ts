//! A player whose plan is a few words: what it wants, in which order and from which minute on. It plays them in a full match as in macro mode (docs/macro.md), so that plans can be held against each other.
//! It knows no army and no unit by name, only what the book says of each.

use crate::example::{canShoot, far, makes, placeOf};
use crate::{Begin, Book, F, FACT, Glance, M, Makes, Orders, Own, Player, Row, Thing};
use std::collections::BTreeMap;

/// So many of a kind, from this 30th of a second on
#[derive(Clone, PartialEq, Debug)]
struct Goal {
    what: Want,
    count: usize,
    from: i32,
}
#[derive(Clone, Copy, PartialEq, Debug)]
enum Want {
    Power,
    Center,
    Barracks,
    Factory,
    Airfield,
    Guard,
    Income,
    Superweapon,
}
#[derive(Clone, Copy, PartialEq, Debug)]
enum Army {
    /// The dearest one for which there is money
    Dear,
    Cheap,
    Men,
    Tanks,
    /// One after the other
    Mix,
}
/// `center=1 barracks=1 factory=2@3 income=4@6 wave=15@5 army=tanks`: what stands first is wanted first, and `@3` is from minute 3 on. Power, and what something else needs, comes by itself.
#[derive(Clone, PartialEq, Debug)]
pub struct Plan {
    goals: Vec<Goal>,
    /// For each supply centre
    trucks: usize,
    dozers: usize,
    /// So many go together, and not before this 30th of a second.
    wave: usize,
    first: i32,
    army: Army,
    /// Of 100 dollars so many go to those who fight, and the others to buildings and whoever brings supplies.
    arms: i64,
}
const MINUTE: f32 = 1800.0;

impl Plan {
    pub fn read(text: &str) -> Result<Plan, String> {
        let mut plan = Plan { goals: Vec::new(), trucks: 4, dozers: 2, wave: 12, first: 0, army: Army::Mix, arms: 50 };
        for word in text.split_whitespace() {
            let unknown = || format!("plan: {word} is not understood");
            let (name, value) = word.split_once('=').ok_or_else(unknown)?;
            if name == "army" {
                plan.army = match value {
                    "dear" => Army::Dear,
                    "cheap" => Army::Cheap,
                    "men" => Army::Men,
                    "tanks" => Army::Tanks,
                    "mix" => Army::Mix,
                    _ => return Err(unknown()),
                };
                continue;
            }
            let (count, minute) = value.split_once('@').unwrap_or((value, "0"));
            let count: usize = count.parse().map_err(|_| unknown())?;
            let from = (minute.parse::<f32>().map_err(|_| unknown())? * MINUTE) as i32;
            let what = match name {
                "trucks" | "dozers" | "wave" if count == 0 => return Err(unknown()),
                "arms" if count <= 100 => {
                    plan.arms = count as i64;
                    continue;
                }
                "trucks" => {
                    plan.trucks = count;
                    continue;
                }
                "dozers" => {
                    plan.dozers = count;
                    continue;
                }
                "wave" => {
                    (plan.wave, plan.first) = (count, from);
                    continue;
                }
                "power" => Want::Power,
                "center" => Want::Center,
                "barracks" => Want::Barracks,
                "factory" => Want::Factory,
                "airfield" => Want::Airfield,
                "guard" => Want::Guard,
                "income" => Want::Income,
                "superweapon" => Want::Superweapon,
                _ => return Err(unknown()),
            };
            plan.goals.push(Goal { what, count, from })
        }
        Ok(plan)
    }
}
impl Want {
    fn kinds(self) -> &'static [&'static str] {
        match self {
            Want::Power => &["FS_POWER"],
            Want::Center => &["FS_SUPPLY_CENTER"],
            Want::Barracks => &["FS_BARRACKS"],
            Want::Factory => &["FS_WARFACTORY"],
            Want::Airfield => &["FS_AIRFIELD"],
            Want::Guard => &["FS_BASE_DEFENSE"],
            Want::Income => &["FS_SUPPLY_DROPZONE", "FS_BLACK_MARKET", "MONEY_HACKER"],
            Want::Superweapon => &["FS_SUPERWEAPON"],
        }
    }
    fn is(self, it: &Thing) -> bool {
        self.kinds().iter().any(|kind| it.is(kind)) && !it.is("FS_FAKE")
    }
    /// One of income is what 2,500 dollars buy: a drop zone, a black market, or four hackers.
    fn most(self, count: usize, it: &Thing) -> usize {
        if it.is("MONEY_HACKER") { 4 * count } else { count }
    }
}

/// Somebody on his way to build something
struct Site {
    look: i32,
    at: [f32; 2],
    /// Until then he is not asked again.
    until: i32,
}
pub struct Planned {
    plan: Plan,
    begin: Begin,
    sites: BTreeMap<u16, Site>,
    /// Where nobody could build, and until when nobody tries there again
    tried: Vec<([f32; 2], i32)>,
    /// When a worker was last sent to the supplies
    told: BTreeMap<u16, i32>,
    /// Who is out to fight
    away: Vec<u16>,
    sent: i32,
    /// What he has spent on those who fight, and on all others
    spent: [i64; 2],
    /// Which of the places to look for the enemy is next
    next: usize,
    /// Places by chance, always the same ones in the same match
    dice: u32,
}
impl Planned {
    pub fn new(plan: Plan) -> Planned {
        Planned {
            plan,
            begin: Begin::default(),
            sites: BTreeMap::new(),
            tried: Vec::new(),
            told: BTreeMap::new(),
            away: Vec::new(),
            sent: 0,
            spent: [0; 2],
            next: 0,
            dice: 1,
        }
    }
}
/// What the army can build or train at all, by any of its things
fn all<'a>(book: &'a Book, own: &[Own<'a>]) -> Vec<&'a Thing> {
    let mut all: Vec<&Thing> = own.iter().map(|it| it.thing).collect();
    let mut at = 0;
    while at < all.len() {
        for makes in &all[at].makes {
            if let Makes::Thing(look) = makes
                && let Some(it) = book.thing(*look)
                && !all.iter().any(|other| other.look == it.look)
            {
                all.push(it)
            }
        }
        at += 1
    }
    all
}

impl Player for Planned {
    fn begin(&mut self, begin: &Begin) {
        *self = Planned { begin: begin.clone(), dice: begin.player as u32 + 1, ..Planned::new(self.plan.clone()) }
    }
    fn look(&mut self, seen: &Glance, orders: &mut Orders) {
        let book: &Book = &self.begin.book.clone();
        let isMine = |row: &Row| row[F::OWNER] == self.begin.player as i32 && row[F::MARKS] & M::DEAD as i32 == 0;
        let rows = seen.names.iter().zip(&seen.rows).filter(|(_, row)| isMine(row));
        let own: Vec<Own> = rows.filter_map(|(name, row)| Some(Own { name: *name, at: placeOf(row), row, thing: book.thing(row[F::LOOK])? })).collect();
        let Some(home) = own.iter().find(|it| it.thing.is("COMMANDCENTER")).or(own.iter().find(|it| it.thing.is("STRUCTURE"))).map(|it| it.at) else { return };
        let mut money = seen.facts[FACT::MONEY];

        // Whose turn it is to spend. Without anybody who trains fighters there is nothing to wait for.
        let canTrain = own.iter().any(|it| it.row[F::BUILT] > 100 && self.trains(it.thing));
        if canTrain && self.spent[0] * 100 < self.plan.arms * (self.spent[0] + self.spent[1]) {
            let waits = self.train(seen, orders, book, &own, &mut money, 0);
            if !waits {
                self.build(seen, orders, book, &own, home, &mut money);
            }
        } else {
            let saved = self.build(seen, orders, book, &own, home, &mut money);
            self.train(seen, orders, book, &own, &mut money, saved);
        }
        self.gather(seen, orders, &own);
        if seen.frame >= self.sent + 150 {
            self.sent = seen.frame;
            self.fight(seen, orders, &own, home)
        }
    }
}
impl Planned {
    /// What comes next, for each dozer that has nothing to do. What it costs is put aside when there is not enough money yet: this is how much.
    fn build(&mut self, seen: &Glance, orders: &mut Orders, book: &Book, own: &[Own], home: [f32; 2], money: &mut i32) -> i32 {
        let now = seen.frame;
        let isThere = |site: &Site| own.iter().any(|it| it.thing.look == site.look && far(it.at, site.at) < 30.0);
        let isGone = |name: &u16| !own.iter().any(|it| it.name == *name && it.thing.is("DOZER"));
        // Who has begun is at it until it stands; who has not when his time is over has found no way or no room.
        let isOver = |name: &u16, site: &Site| {
            isGone(name)
                || if isThere(site) {
                    own.iter().any(|it| it.row[F::BUILT] > 100 && it.thing.look == site.look && far(it.at, site.at) < 30.0)
                } else {
                    site.until < now
                }
        };
        let over: Vec<u16> = self.sites.iter().filter(|(name, site)| isOver(name, site)).map(|(name, _)| *name).collect();
        for name in over {
            if let Some(site) = self.sites.remove(&name).filter(|site| !isThere(site)) {
                self.tried.push((site.at, now + 1800))
            }
        }
        let can = all(book, own);
        loop {
            let coming: Vec<i32> = self.sites.values().filter(|site| !isThere(site)).map(|site| site.look).collect();
            let Some(what) = self.wanted(seen, own, &can, &coming) else { return 0 };
            let free = own.iter().filter(|it| it.thing.is("DOZER") && !self.sites.contains_key(&it.name) && it.thing.makes.contains(&Makes::Thing(what.look)));
            // Who brings no supplies just now, and then the nearest
            let Some(dozer) = free.min_by(|a, b| (a.row[F::LOAD], far(a.at, home)).partial_cmp(&(b.row[F::LOAD], far(b.at, home))).unwrap()) else { return 0 };
            if what.cost > *money {
                return what.cost;
            }
            let Some(at) = self.place(seen, own, home, what) else { return 0 };
            orders.choose(&[dozer.name]);
            // One can only build where one sees. So he goes there first, and is asked again when he may be there.
            if seen.cellAt(at[0], at[1]) == 2 {
                orders.build(&what.name, at[0], at[1], 0.0);
                self.sites.insert(dozer.name, Site { look: what.look, at, until: now + 900 })
            } else {
                orders.goTo(at[0], at[1]);
                self.sites.insert(dozer.name, Site { look: what.look, at, until: now + 150 })
            };
            *money -= what.cost;
            self.spent[1] += what.cost as i64
        }
    }
    /// The first building of the plan that is missing and can be begun
    fn wanted<'a>(&self, seen: &Glance, own: &[Own], can: &[&'a Thing], coming: &[i32]) -> Option<&'a Thing> {
        let count = |want: Want| {
            own.iter().filter(|it| want.is(it.thing)).count()
                + can.iter().filter(|it| want.is(it)).map(|it| coming.iter().filter(|look| **look == it.look).count()).sum::<usize>()
        };
        let has = |look: i32| own.iter().any(|it| it.thing.look == look && it.row[F::BUILT] > 100);
        let comes = |look: i32| coming.contains(&look) || own.iter().any(|it| it.thing.look == look);
        // What has to stand before it: itself, something that it needs, or None while that is being built
        let first = |what: &'a Thing| {
            let mut what = what;
            for _ in 0..8 {
                let Some(any) = what.needs.iter().find(|any| !any.iter().any(|look| has(*look))) else { return Some(what).filter(|it| it.is("STRUCTURE")) };
                if any.iter().any(|look| comes(*look)) {
                    return None;
                }
                what = can.iter().find(|it| any.contains(&it.look))?
            }
            None
        };
        let goals = self.plan.goals.iter().filter(|goal| seen.frame >= goal.from);
        let what = goals.filter_map(|goal| {
            let what = can.iter().filter(|it| goal.what.is(it)).min_by_key(|it| it.cost)?;
            (count(goal.what) < goal.what.most(goal.count, what)).then(|| first(what)).flatten()
        });
        let what = what.into_iter().next()?;
        let (has, needs) = (seen.facts[FACT::PRODUCTION], seen.facts[FACT::CONSUMPTION]);
        let power = can.iter().find(|it| Want::Power.is(it) && it.power > 0);
        match power {
            Some(power) if what.power <= 0 && has < needs - what.power => (!comes(power.look)
                || own.iter().all(|it| it.thing.look != power.look || it.row[F::BUILT] > 100) && !coming.contains(&power.look))
            .then_some(*power),
            _ => Some(what),
        }
    }
    /// Does it train whoever fights in this plan?
    fn trains(&self, it: &Thing) -> bool {
        Want::Barracks.is(it) && self.plan.army != Army::Tanks || Want::Factory.is(it) && self.plan.army != Army::Men
    }
    /// Each building that has nothing to do makes somebody: dozers, trucks, hackers where the plan wants them, and then whoever can shoot, with what is not put aside for a building. Whether one waits for money
    fn train(&mut self, seen: &Glance, orders: &mut Orders, book: &Book, own: &[Own], money: &mut i32, saved: i32) -> bool {
        let count = |kind: &str| own.iter().filter(|it| it.thing.is(kind)).count();
        let centers = own.iter().filter(|it| Want::Center.is(it.thing) && it.row[F::BUILT] > 100).count();
        // The workers of one army do both.
        let areOne = own.iter().any(|it| it.thing.is("DOZER") && it.thing.is("HARVESTER"));
        let (mut dozers, mut trucks) = (count("DOZER"), count("HARVESTER"));
        let most = (if areOne { self.plan.dozers + self.plan.trucks * centers } else { self.plan.dozers }, self.plan.trucks * centers);
        let hackers = self.plan.goals.iter().filter(|goal| goal.what == Want::Income && seen.frame >= goal.from).map(|goal| 4 * goal.count).max().unwrap_or(0);
        let (mut hackersNow, mut waits) = (count("MONEY_HACKER"), false);
        for factory in own.iter().filter(|it| it.thing.is("STRUCTURE") && it.row[F::PROGRESS] == 0 && it.row[F::BUILT] > 100) {
            let can: Vec<&Thing> = makes(book, own, factory.thing).filter(|it| !it.is("STRUCTURE")).collect();
            let helper = can.iter().find(|it| {
                it.is("DOZER") && dozers < most.0 || it.is("HARVESTER") && !it.is("DOZER") && trucks < most.1 || it.is("MONEY_HACKER") && hackersNow < hackers
            });
            let (unit, left) = match helper {
                Some(helper) => (Some(*helper), *money),
                None => (if self.trains(factory.thing) { self.fighter(&can) } else { None }, *money - saved),
            };
            let Some(unit) = unit else { continue };
            if unit.cost > left {
                waits = true;
                continue;
            }
            dozers += unit.is("DOZER") as usize;
            trucks += unit.is("HARVESTER") as usize;
            hackersNow += unit.is("MONEY_HACKER") as usize;
            orders.choose(&[factory.name]);
            orders.train(&unit.name, 1);
            *money -= unit.cost;
            self.spent[helper.is_some() as usize] += unit.cost as i64
        }
        waits
    }
    fn fighter<'a>(&mut self, can: &[&'a Thing]) -> Option<&'a Thing> {
        let fighters: Vec<&&Thing> = can.iter().filter(|it| canShoot(it)).collect();
        let found = match self.plan.army {
            Army::Cheap => fighters.iter().min_by_key(|it| it.cost),
            Army::Dear => fighters.iter().max_by_key(|it| it.cost),
            _ if fighters.is_empty() => None,
            _ => {
                self.roll();
                fighters.get((self.dice >> 8) as usize % fighters.len())
            }
        };
        found.map(|it| **it)
    }
    /// Hackers sit down, and a worker who has built goes back to the supplies. Trucks do it by themselves, and whoever is told something again and again never gets there.
    fn gather(&mut self, seen: &Glance, orders: &mut Orders, own: &[Own]) {
        let isIdle = |it: &&Own| it.row[F::TASK] == 0 && it.row[F::HOLDER] == 0 && !self.sites.contains_key(&it.name);
        for it in own.iter().filter(isIdle) {
            if it.thing.is("MONEY_HACKER") {
                orders.choose(&[it.name]);
                orders.hack()
            } else if it.thing.is("HARVESTER") && it.thing.is("DOZER") && self.told.get(&it.name).is_none_or(|last| seen.frame > last + 600) {
                let isPile = |row: &Row| self.begin.book.thing(row[F::LOOK]).is_some_and(|it| it.is("SUPPLY_SOURCE"));
                let piles = (0..seen.rows.len()).filter(|i| isPile(&seen.rows[*i])).map(|i| (seen.names[i], far(placeOf(&seen.rows[i]), it.at)));
                if let Some((pile, _)) = piles.min_by(|a, b| a.1.total_cmp(&b.1)) {
                    self.told.insert(it.name, seen.frame);
                    orders.choose(&[it.name]);
                    orders.dock(pile)
                }
            }
        }
    }
    /// Who is at home goes against whoever comes near, and when there are enough they go out together, to where an enemy was seen last, or else to one place after the other where one can be.
    fn fight(&mut self, seen: &Glance, orders: &mut Orders, own: &[Own], home: [f32; 2]) {
        let army: Vec<&Own> = own.iter().filter(|it| canShoot(it.thing) && it.row[F::HOLDER] == 0).collect();
        self.away.retain(|name| army.iter().any(|it| it.name == *name));
        let atHome: Vec<&&Own> = army.iter().filter(|it| !self.away.contains(&it.name)).collect();
        let isFoe = |row: &Row| self.begin.enemies.contains(&(row[F::OWNER] as u8)) && row[F::MARKS] & (M::DEAD | M::SHOT) as i32 == 0;
        let foes: Vec<(usize, [f32; 2])> = (0..seen.rows.len()).filter(|i| isFoe(&seen.rows[*i])).map(|i| (i, placeOf(&seen.rows[i]))).collect();
        let nearest = |to: [f32; 2]| foes.iter().min_by(|a, b| far(a.1, to).total_cmp(&far(b.1, to)));
        if atHome.len() >= self.plan.wave && seen.frame >= self.plan.first {
            self.away.extend(atHome.iter().map(|it| it.name))
        } else if let Some((_, at)) =
            own.iter().filter(|it| it.thing.is("STRUCTURE")).filter_map(|it| nearest(it.at).filter(|foe| far(foe.1, it.at) < 350.0)).next()
            && !atHome.is_empty()
        {
            orders.choose(&atHome.iter().map(|it| it.name).collect::<Vec<_>>());
            orders.attackTowards(at[0], at[1])
        }
        let Some(first) = army.iter().find(|it| self.away.contains(&it.name)).map(|it| it.at) else { return };
        orders.choose(&self.away);
        match nearest(first) {
            Some((i, at)) if seen.isSeen[*i] && far(*at, first) < 350.0 && seen.rows[*i][F::MARKS] & M::BUILDING as i32 != 0 => orders.attack(seen.names[*i]),
            Some((_, at)) => orders.attackTowards(at[0], at[1]),
            None => {
                let piles = seen.rows.iter().filter(|row| self.begin.book.thing(row[F::LOOK]).is_some_and(|it| it.is("SUPPLY_SOURCE"))).map(placeOf);
                let places: Vec<[f32; 2]> = self.begin.ground.starts.iter().copied().chain(piles).filter(|at| far(*at, home) > 300.0).collect();
                if places.is_empty() {
                    return;
                }
                if far(first, places[self.next % places.len()]) < 200.0 {
                    self.next += 1
                }
                let at = places[self.next % places.len()];
                orders.attackTowards(at[0], at[1])
            }
        }
    }
    fn roll(&mut self) {
        self.dice = self.dice.wrapping_mul(1664525).wrapping_add(1013904223)
    }
    /// Somewhere around his home where the ground is good and nothing stands, in sight if there is such a place. A supply centre goes to the nearest pile that has none of his.
    fn place(&mut self, seen: &Glance, own: &[Own], home: [f32; 2], what: &Thing) -> Option<[f32; 2]> {
        let (ground, book) = (self.begin.ground.clone(), self.begin.book.clone());
        let stands: Vec<([f32; 2], &Thing)> =
            seen.rows.iter().filter_map(|row| Some((placeOf(row), book.thing(row[F::LOOK])?))).filter(|(_, it)| it.is("STRUCTURE")).collect();
        let hasOne = |at: &[f32; 2]| {
            own.iter().any(|it| Want::Center.is(it.thing) && far(it.at, *at) < 250.0)
                || self.sites.values().any(|site| site.look == what.look && far(site.at, *at) < 250.0)
        };
        let pile = stands.iter().filter(|(at, it)| it.is("SUPPLY_SOURCE") && !hasOne(at)).map(|it| it.0).min_by(|a, b| far(*a, home).total_cmp(&far(*b, home)));
        let (from, first) = if Want::Center.is(what) { (pile?, 90.0) } else { (home, 120.0) };
        self.tried.retain(|it| it.1 > seen.frame);
        let mut dark = None;
        for step in 0..200 {
            self.roll();
            let (angle, out) = ((self.dice >> 8) % 64, first + step as f32 * 3.0);
            // A direction by chance, in 64 steps, without asking anybody for a sine
            let (x, y) = ((angle % 16) as f32 / 8.0 - 1.0, 1.0);
            let way = [[x, y], [y, -x], [-x, -y], [-y, x]][angle as usize / 16];
            let long = far(way, [0.0, 0.0]);
            let at = [from[0] + way[0] / long * out, from[1] + way[1] / long * out];
            let isFree = |other: [f32; 2], radius: f32| far(other, at) > radius + what.radius + 25.0;
            if ground.isFlat(at[0], at[1], what.radius + 10.0)
                && stands.iter().all(|(other, it)| isFree(*other, it.radius))
                && self.sites.values().all(|site| isFree(site.at, what.radius))
                && self.tried.iter().all(|(other, _)| far(*other, at) > 20.0)
            {
                if seen.cellAt(at[0], at[1]) == 2 {
                    return Some(at);
                }
                dark = dark.or(Some(at))
            }
        }
        dark
    }
}
