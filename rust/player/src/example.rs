//! A simple player, to begin from: it builds a base, trains whoever can shoot, and sends them off together. It knows no army and no unit by name, only what the book says of each.

use crate::{Begin, Book, F, FACT, Glance, M, Makes, Orders, Player, Row, Thing, Weapon};
use seen::PLACE;

/// What a base needs, one after the other, by the kind of building
const BASE: [&str; 7] = ["FS_POWER", "FS_SUPPLY_CENTER", "FS_BARRACKS", "FS_WARFACTORY", "FS_POWER", "FS_WARFACTORY", "FS_BARRACKS"];
/// So many go together.
const WAVE: usize = 12;
/// So many bring supplies.
const TRUCKS: usize = 4;

#[derive(Default)]
pub struct Example {
    begin: Begin,
    /// Where he has tried to build, and until when nobody tries there again
    tried: Vec<([f32; 2], i32)>,
    /// When he has last sent somebody to build, and when his men to fight
    built: i32,
    sent: i32,
    /// Until then they are out and go on, also when there are fewer of them.
    out: i32,
    /// Which of the places to look for the enemy is next
    next: usize,
    /// A place by chance, always the same one in the same match
    dice: u32,
}
/// One of his own
pub(crate) struct Own<'a> {
    pub name: u16,
    pub at: [f32; 2],
    pub row: &'a Row,
    pub thing: &'a Thing,
}
pub(crate) fn placeOf(row: &Row) -> [f32; 2] {
    [F::X, F::Y].map(|axis| row[axis] as f32 / PLACE as f32)
}
pub(crate) fn far(a: [f32; 2], b: [f32; 2]) -> f32 {
    ((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])).sqrt()
}
/// Whether it is worth its money in a fight on the ground: what its weapon does in a second
pub(crate) fn canShoot(it: &Thing) -> bool {
    let isStrong = |weapon: &Weapon| weapon.hurts && weapon.hitsGround && weapon.damage > 4.0 * weapon.pause && weapon.damage > 2.0;
    it.weapons.first().is_some_and(isStrong) && !["STRUCTURE", "DOZER", "HARVESTER", "AIRCRAFT"].iter().any(|kind| it.is(kind))
}

/// What somebody can make now: everything that it needs stands.
pub(crate) fn makes<'a>(book: &'a Book, own: &'a [Own], who: &'a Thing) -> impl Iterator<Item = &'a Thing> {
    let stands = |look: &i32| own.iter().any(|it| it.thing.look == *look && it.row[F::BUILT] > 100);
    let all = who.makes.iter().filter_map(|it| if let Makes::Thing(look) = it { book.thing(*look) } else { None });
    all.filter(move |it| it.needs.iter().all(|any| any.iter().any(stands)))
}

impl Player for Example {
    fn begin(&mut self, begin: &Begin) {
        *self = Example { begin: begin.clone(), dice: begin.player as u32 + 1, ..Example::default() }
    }
    fn look(&mut self, seen: &Glance, orders: &mut Orders) {
        let book: &Book = &self.begin.book.clone();
        let isMine = |row: &Row| row[F::OWNER] == self.begin.player as i32 && row[F::MARKS] & M::DEAD as i32 == 0;
        let own: Vec<Own> = seen
            .names
            .iter()
            .zip(&seen.rows)
            .filter(|(_, row)| isMine(row))
            .filter_map(|(name, row)| Some(Own { name: *name, at: placeOf(row), row, thing: book.thing(row[F::LOOK])? }))
            .collect();
        let Some(home) = own.iter().find(|it| it.thing.is("COMMANDCENTER")).or(own.first()).map(|it| it.at) else { return };
        let mut money = seen.facts[FACT::MONEY];

        // Build what comes next. Whoever builds already is left alone.
        // An army without power plants does not wait for one.
        let builder = own.iter().find(|it| it.thing.is("DOZER"));
        let canMake = |kind: &str| {
            builder.is_some_and(|it| it.thing.makes.iter().any(|makes| matches!(makes, Makes::Thing(look) if book.thing(*look).is_some_and(|it| it.is(kind)))))
        };
        let base: Vec<&str> = BASE.into_iter().filter(|kind| canMake(kind)).collect();
        let count = |kind: &str| own.iter().filter(|it| it.thing.is(kind)).count();
        let wanted = (0..base.len()).find(|i| count(base[*i]) < base[..=*i].iter().filter(|kind| **kind == base[*i]).count()).map(|i| base[i]);
        let isBuilding = own.iter().any(|it| it.row[F::BUILT] < 100);
        if let (Some(kind), Some(dozer), false) = (wanted, builder, isBuilding || seen.frame < self.built + 15) {
            let what = makes(book, &own, dozer.thing).find(|it| it.is(kind) && it.cost <= money);
            if let Some(what) = what
                && let Some(at) = self.place(seen, home, what)
            {
                orders.choose(&[dozer.name]);
                self.built = seen.frame;
                // One can only build where one sees. So he goes there first.
                if seen.cellAt(at[0], at[1]) == 2 {
                    orders.build(&what.name, at[0], at[1], 0.0);
                    money -= what.cost;
                    self.tried.push((at, seen.frame + 1800))
                } else {
                    orders.goTo(at[0], at[1]);
                    self.built += 90
                }
            }
        }
        // Each building that has nothing to do makes somebody: a dozer when there is none, trucks for the supplies, and then whoever can shoot, the dearest one for which there is money. What the next building costs is kept back.
        let saves = if wanted.is_some() && seen.frame < self.built + 2700 { 1000 } else { 0 };
        for factory in own.iter().filter(|it| it.thing.is("STRUCTURE") && it.row[F::PROGRESS] == 0 && it.row[F::BUILT] > 100) {
            let wants = |it: &&Thing| {
                if count("DOZER") == 0 {
                    it.is("DOZER")
                } else if it.is("HARVESTER") {
                    count("HARVESTER") < TRUCKS
                } else {
                    canShoot(it) && it.cost + saves <= money
                }
            };
            let units = makes(book, &own, factory.thing).filter(|it| it.cost <= money && !it.is("STRUCTURE")).filter(wants);
            if let Some(unit) = units.max_by_key(|it| it.cost) {
                orders.choose(&[factory.name]);
                orders.train(&unit.name, 1);
                money -= unit.cost
            }
        }
        // When there are enough of them they go where an enemy was seen last, or else to one place after the other where somebody can have begun. On their way they fight whoever fights, and buildings only when they are told to.
        let army: Vec<&Own> = own.iter().filter(|it| canShoot(it.thing) && it.row[F::HOLDER] == 0).collect();
        let Some(first) = army.first().map(|it| it.at) else { return };
        let isFoe = |row: &Row| self.begin.enemies.contains(&(row[F::OWNER] as u8)) && row[F::MARKS] & (M::DEAD | M::SHOT) as i32 == 0;
        let foes = (0..seen.rows.len()).filter(|i| isFoe(&seen.rows[*i]));
        let nearest = foes.min_by(|a, b| far(placeOf(&seen.rows[*a]), first).total_cmp(&far(placeOf(&seen.rows[*b]), first)));
        if (army.len() >= WAVE || seen.frame < self.out) && seen.frame > self.sent + 150 {
            if army.len() >= WAVE {
                self.out = seen.frame + 2700
            }
            self.sent = seen.frame;
            let others: Vec<[f32; 2]> = self.begin.ground.starts.iter().copied().filter(|at| far(*at, home) > 300.0).collect();
            if nearest.is_none() && !others.is_empty() && far(first, others[self.next % others.len()]) < 200.0 {
                self.next += 1
            }
            orders.choose(&army.iter().map(|it| it.name).collect::<Vec<_>>());
            match nearest {
                Some(i) if seen.isSeen[i] && far(placeOf(&seen.rows[i]), first) < 350.0 && seen.rows[i][F::MARKS] & M::BUILDING as i32 != 0 => {
                    orders.attack(seen.names[i])
                }
                Some(i) => orders.attackTowards(placeOf(&seen.rows[i])[0], placeOf(&seen.rows[i])[1]),
                None => others.get(self.next % others.len().max(1)).into_iter().for_each(|at| orders.attackTowards(at[0], at[1])),
            }
        }
    }
}
impl Example {
    /// Somewhere around his home where the ground is good and nothing stands, in sight if there is such a place. One who brings supplies goes to the nearest pile of them.
    fn place(&mut self, seen: &Glance, home: [f32; 2], what: &Thing) -> Option<[f32; 2]> {
        let (ground, book) = (self.begin.ground.clone(), self.begin.book.clone());
        let stands: Vec<([f32; 2], &Thing)> =
            seen.rows.iter().filter_map(|row| Some((placeOf(row), book.thing(row[F::LOOK])?))).filter(|(_, it)| it.is("STRUCTURE")).collect();
        let pile = stands.iter().filter(|(_, it)| it.is("SUPPLY_SOURCE")).map(|it| it.0).min_by(|a, b| far(*a, home).total_cmp(&far(*b, home)));
        let (from, first) = if let Some(pile) = pile.filter(|_| what.is("FS_SUPPLY_CENTER")) { (pile, 90.0) } else { (home, 120.0) };
        self.tried.retain(|it| it.1 > seen.frame);
        let mut dark = None;
        for step in 0..160 {
            self.dice = self.dice.wrapping_mul(1664525).wrapping_add(1013904223);
            let (angle, out) = ((self.dice >> 8) % 64, first + step as f32 * 3.0);
            // A direction by chance, in 64 steps, without asking anybody for a sine
            let (x, y) = ((angle % 16) as f32 / 8.0 - 1.0, 1.0);
            let way = [[x, y], [y, -x], [-x, -y], [-y, x]][angle as usize / 16];
            let long = far(way, [0.0, 0.0]);
            let at = [from[0] + way[0] / long * out, from[1] + way[1] / long * out];
            let isOpen = ground.isFlat(at[0], at[1], what.radius + 10.0);
            let isFree =
                stands.iter().all(|(other, it)| far(*other, at) > it.radius + what.radius + 25.0) && self.tried.iter().all(|(other, _)| far(*other, at) > 20.0);
            if isOpen && isFree {
                if seen.cellAt(at[0], at[1]) == 2 {
                    return Some(at);
                }
                dark = dark.or(Some(at))
            }
        }
        dark
    }
}
