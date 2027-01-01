//! How armies lose what they lose: one by one, or together. A measure for computer players, and nothing here changes a game.
//!
//! All is in money, by what a thing costs. **His army** are his soldiers on the ground: who can fight and goes where he is told. Buildings, guns and who sits in them, who gathers, builds or hacks, and whatever flies are counted apart.
//!
//! - **The fight** is where and when a soldier falls, and **within reach** of it is who stands no farther than `REACH` from there: about as far as a gun shoots and a soldier then goes in some seconds.
//! - **His company** are those of his army who stand within reach, he too, and those who have fallen there in the last `JUST` seconds: or the last ones of every army would fall alone.
//! - **His army** is what he has anywhere, and who has fallen anywhere in the last `LATELY` seconds: or an army that goes man by man would be one man large each time, and always complete.
//! - He falls **together** with the others when his company is a fifth of his army. If not, he is **left over** when he has been in such a company not long ago and not far from there, and else he has come **alone**. The share that fell while less than a
//!   fifth of the army stood within reach is the sum of these two.
//! - He is **outmatched** when the others' soldiers and guns within reach, with those who have just fallen, cost twice as much as his company.
//! - Who dies of his own shot is neither: he is **spent**, as a shell is.
//! - **Taken** is what has gone by a shot of his.

mod look;

pub use look::Losses;
use std::collections::BTreeMap;

pub const REACH: f32 = 400.0;
pub const JUST: f32 = 15.0;
pub const LATELY: f32 = 180.0;
/// This share of an army is company.
pub const SHARE: f32 = 0.2;
/// Who was in company so many seconds ago, and no farther away than `NOT_FAR` reaches, is left over from it.
const NOT_LONG_AGO: f32 = 120.0;
const NOT_FAR: f32 = 1.5;
const OUTMATCHED: f32 = 2.0;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    Soldier,
    /// A gun of a base, and who sits in a building
    Gun,
    Building,
    /// Who gathers, builds or hacks
    Worker,
    Plane,
}
pub const KINDS: [(Kind, &str); 5] =
    [(Kind::Soldier, "soldiers"), (Kind::Gun, "guns"), (Kind::Building, "buildings"), (Kind::Worker, "workers"), (Kind::Plane, "planes")];

/// Something of somebody as it stands now
#[derive(Clone, Copy, Debug)]
pub struct Stand {
    pub id: u32,
    pub owner: u8,
    pub kind: Kind,
    pub cost: f32,
    pub x: f32,
    pub y: f32,
    /// In the base of its owner
    pub isHome: bool,
}
/// By whom somebody has fallen
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum By {
    Nobody,
    /// His own shot
    Himself,
    Player(u8),
}

/// What one player has lost and taken
#[derive(Clone, Default, Debug)]
pub struct Tally {
    pub lost: [f32; KINDS.len()],
    pub taken: [f32; KINDS.len()],
    pub spent: f32,
    /// Of the soldiers lost
    pub alone: f32,
    pub leftOver: f32,
    pub outmatched: f32,
    pub atHome: f32,
    /// Of those who fell in their own base: alone or left over
    pub strayAtHome: f32,
}
impl Tally {
    /// The share of his soldiers that fell while less than a fifth of his army stood within reach
    pub fn strays(&self) -> f32 {
        (self.alone + self.leftOver) / (self.lost[Kind::Soldier as usize] + 1.0)
    }
    /// What he takes for each that he loses, in all kinds
    pub fn exchange(&self) -> f32 {
        self.taken.iter().sum::<f32>() / (self.lost.iter().sum::<f32>() + self.spent + 1.0)
    }
}
struct Fallen {
    owner: u8,
    time: f32,
    x: f32,
    y: f32,
    cost: f32,
}

/// Goes by what it is told once a second. It knows no world, so a test can tell it of an army that never was.
pub struct Count {
    reach: f32,
    just: f32,
    lately: f32,
    stands: BTreeMap<u32, Stand>,
    fallen: Vec<Fallen>,
    /// When and where each soldier was last in company
    met: BTreeMap<u32, (f32, f32, f32)>,
    pub tallies: BTreeMap<u8, Tally>,
}
impl Default for Count {
    fn default() -> Self {
        Count::with(REACH, JUST, LATELY)
    }
}
fn isNear(ax: f32, ay: f32, bx: f32, by: f32, far: f32) -> bool {
    (ax - bx) * (ax - bx) + (ay - by) * (ay - by) <= far * far
}
impl Count {
    pub fn with(reach: f32, just: f32, lately: f32) -> Self {
        Count { reach, just, lately, stands: BTreeMap::new(), fallen: Vec::new(), met: BTreeMap::new(), tallies: BTreeMap::new() }
    }
    /// Who stands within reach of this place, of the army of `owner` or of all the others with their guns, and who has just fallen there
    fn within(&self, time: f32, x: f32, y: f32, isOne: impl Fn(u8, Kind) -> bool) -> f32 {
        let standing = self.stands.values().filter(|it| isOne(it.owner, it.kind) && isNear(it.x, it.y, x, y, self.reach)).map(|it| it.cost).sum::<f32>();
        let fallen = self.fallen.iter().filter(|it| it.time + self.just >= time && isOne(it.owner, Kind::Soldier) && isNear(it.x, it.y, x, y, self.reach));
        standing + fallen.map(|it| it.cost).sum::<f32>()
    }
    fn armies(&self) -> BTreeMap<u8, f32> {
        let mut armies = BTreeMap::new();
        let standing = self.stands.values().filter(|it| it.kind == Kind::Soldier).map(|it| (it.owner, it.cost));
        for (owner, cost) in standing.chain(self.fallen.iter().map(|it| (it.owner, it.cost))) {
            *armies.entry(owner).or_default() += cost
        }
        armies
    }
    /// What has come of everybody in the second that is over, and how all stand now. `time` is in seconds.
    pub fn second(&mut self, time: f32, falls: &[(u32, By)], now: impl IntoIterator<Item = Stand>) {
        self.fallen.retain(|it| it.time + self.lately >= time);
        let armies = self.armies();
        let mut fallen = Vec::new();
        for (id, by) in falls {
            let Some(it) = self.stands.get(id).copied() else { continue };
            let is = it.kind as usize;
            if let By::Player(by) = *by
                && by != it.owner
            {
                self.tallies.entry(by).or_default().taken[is] += it.cost
            }
            if *by == By::Himself {
                self.tallies.entry(it.owner).or_default().spent += it.cost;
                continue;
            }
            if it.kind != Kind::Soldier {
                self.tallies.entry(it.owner).or_default().lost[is] += it.cost;
                continue;
            }
            let company = self.within(time, it.x, it.y, |owner, kind| owner == it.owner && kind == Kind::Soldier);
            let others = self.within(time, it.x, it.y, |owner, kind| owner != it.owner && matches!(kind, Kind::Soldier | Kind::Gun));
            let isTogether = company >= SHARE * armies[&it.owner];
            let isLeft = self.met.get(id).is_some_and(|(when, x, y)| when + NOT_LONG_AGO >= time && isNear(*x, *y, it.x, it.y, self.reach * NOT_FAR));
            let tally = self.tallies.entry(it.owner).or_default();
            tally.lost[is] += it.cost;
            if !isTogether {
                *if isLeft { &mut tally.leftOver } else { &mut tally.alone } += it.cost
            }
            if others > OUTMATCHED * company {
                tally.outmatched += it.cost
            }
            if it.isHome {
                tally.atHome += it.cost;
                tally.strayAtHome += if isTogether { 0.0 } else { it.cost }
            }
            fallen.push(Fallen { owner: it.owner, time, x: it.x, y: it.y, cost: it.cost })
        }
        self.fallen.append(&mut fallen);
        self.stands = now.into_iter().map(|it| (it.id, it)).collect();
        let armies = self.armies();
        for it in self.stands.values().filter(|it| it.kind == Kind::Soldier) {
            if self.within(time, it.x, it.y, |owner, kind| owner == it.owner && kind == Kind::Soldier) >= SHARE * armies[&it.owner] {
                self.met.insert(it.id, (time, it.x, it.y));
            }
        }
        self.met.retain(|id, _| self.stands.contains_key(id))
    }
}
