//! How armies lose what they lose: one by one, or together. A measure for computer players, and nothing here changes a game.
//!
//! All is in money, by what a thing costs. **His army** are his soldiers on the ground: who can fight and goes where he is told. Buildings, guns and who sits in them, who gathers, builds or hacks, and whatever flies are counted apart.
//!
//! - **The fight** is where and when a soldier falls, and **within reach** of it is who stands no farther than `REACH` from there: about as far as a gun shoots and a soldier then goes in some seconds. Whose weapon reaches so far that it and a half are
//!   more than that is within reach from there, and so are the others from his place: he who fires from behind is not alone.
//! - **His company** are those of his army who stand within reach, he too, and those who have fallen there in the last `JUST` seconds: or the last ones of every army would fall alone.
//! - **His army** is what he has anywhere, and who has fallen anywhere in the last `LATELY` seconds: or an army that goes man by man would be one man large each time, and always complete.
//! - He falls **together** with the others when his company is a fifth of his army. If not, he has come **alone**; but he is **left over** when he has been in such a company not long ago and not far from there, and less than half of it is still
//!   there: it was beaten, or has gone without him. If more of it is there he holds ground with them, and is no stray. The share of **strays** is who came alone and who was left over.
//! - He is **outmatched** when the others' soldiers and guns within reach, with those who have just fallen, cost twice as much as his company.
//! - He is one of a **few** when he and at most two others of his army stand within reach, though it has more than `MANY` soldiers. A large army with several fronts falls by companies of twenty that are less than a fifth of it: so a share of strays
//!   says more of an army of thirty than of one of three hundred, and this one says of both how many are fed in one by one.
//! - Who dies of his own shot is neither: he is **spent**, as a shell is.
//! - **Taken** is what has gone by a shot of his.
//!
//! Each number stands for the minutes before the tenth and for those from then on: at first everybody is few.

mod fights;
mod look;

pub use fights::{Door, Fight, Fights, Side};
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
/// Less than this share of his company still there: it was beaten, or has gone.
const GONE: f32 = 0.5;
/// An army is large enough not to send its soldiers by ones and twos.
const MANY: usize = 12;
const FEW: usize = 3;
/// Seconds of the match from which on it is late
pub const LATE: f32 = 600.0;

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
    /// How far his farthest weapon reaches
    pub range: f32,
    /// In the base of its owner
    pub isHome: bool,
    /// It has fired in the last seconds.
    pub shoots: bool,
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
    pub few: f32,
    pub atHome: f32,
    /// Of those who fell in their own base: alone or left over
    pub strayAtHome: f32,
}
impl Tally {
    fn add(&mut self, other: &Tally) {
        for (sum, it) in self.lost.iter_mut().chain(&mut self.taken).zip(other.lost.iter().chain(&other.taken)) {
            *sum += it
        }
        let sums = [&mut self.spent, &mut self.alone, &mut self.leftOver, &mut self.outmatched, &mut self.few, &mut self.atHome, &mut self.strayAtHome];
        for (sum, it) in sums.into_iter().zip([other.spent, other.alone, other.leftOver, other.outmatched, other.few, other.atHome, other.strayAtHome]) {
            *sum += it
        }
    }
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
    range: f32,
}
/// When and where a soldier was last in company, and how large that was
struct Met {
    time: f32,
    x: f32,
    y: f32,
    company: f32,
}

/// Goes by what it is told once a second. It knows no world, so a test can tell it of an army that never was.
pub struct Count {
    reach: f32,
    just: f32,
    lately: f32,
    stands: BTreeMap<u32, Stand>,
    fallen: Vec<Fallen>,
    met: BTreeMap<u32, Met>,
    /// Of each player before `LATE` and from then on
    pub tallies: BTreeMap<(u8, bool), Tally>,
    pub fights: Fights,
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
        Count { reach, just, lately, stands: BTreeMap::new(), fallen: Vec::new(), met: BTreeMap::new(), tallies: BTreeMap::new(), fights: Fights::default() }
    }
    /// So far the two of them count as in the same fight.
    fn reach(&self, one: f32, other: f32) -> f32 {
        let range = 1.5 * if one > other { one } else { other };
        if range > self.reach { range } else { self.reach }
    }
    /// Who of his army stands within reach of him, he too
    fn standing(&self, him: &Stand, isOne: impl Fn(u8, Kind) -> bool) -> f32 {
        let isHere = |it: &&Stand| isOne(it.owner, it.kind) && isNear(it.x, it.y, him.x, him.y, self.reach(it.range, him.range));
        self.stands.values().filter(isHere).map(|it| it.cost).sum::<f32>()
    }
    /// And who has just fallen there
    fn within(&self, time: f32, him: &Stand, isOne: impl Fn(u8, Kind) -> bool) -> f32 {
        let isHere =
            |it: &&Fallen| it.time + self.just >= time && isOne(it.owner, Kind::Soldier) && isNear(it.x, it.y, him.x, him.y, self.reach(it.range, him.range));
        self.standing(him, &isOne) + self.fallen.iter().filter(isHere).map(|it| it.cost).sum::<f32>()
    }
    fn tally(&mut self, player: u8, time: f32) -> &mut Tally {
        self.tallies.entry((player, time >= LATE)).or_default()
    }
    /// Of the whole match
    pub fn total(&self, player: u8) -> Tally {
        let mut all = self.tallies.get(&(player, false)).cloned().unwrap_or_default();
        if let Some(late) = self.tallies.get(&(player, true)) {
            all.add(late)
        }
        all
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
                self.tally(by, time).taken[is] += it.cost
            }
            if *by == By::Himself {
                self.tally(it.owner, time).spent += it.cost;
                continue;
            }
            if it.kind != Kind::Soldier {
                self.tally(it.owner, time).lost[is] += it.cost;
                continue;
            }
            let isComrade = |owner, kind| owner == it.owner && kind == Kind::Soldier;
            let company = self.within(time, &it, isComrade);
            let others = self.within(time, &it, |owner, kind| owner != it.owner && matches!(kind, Kind::Soldier | Kind::Gun));
            let isHere = |met: &&Met| met.time + NOT_LONG_AGO >= time && isNear(met.x, met.y, it.x, it.y, self.reach * NOT_FAR);
            let met = self.met.get(id).filter(isHere).map(|met| met.company);
            let isTogether = company >= SHARE * armies[&it.owner];
            let isLeft = !isTogether && met.is_some_and(|before| self.standing(&it, isComrade) < GONE * before);
            let isAlone = !isTogether && met.is_none();
            let comrades = || self.stands.values().filter(|other| isComrade(other.owner, other.kind));
            let isFew =
                comrades().count() > MANY && comrades().filter(|other| isNear(other.x, other.y, it.x, it.y, self.reach(other.range, it.range))).count() <= FEW;
            let tally = self.tally(it.owner, time);
            tally.lost[is] += it.cost;
            tally.alone += if isAlone { it.cost } else { 0.0 };
            tally.leftOver += if isLeft { it.cost } else { 0.0 };
            if others > OUTMATCHED * company {
                tally.outmatched += it.cost
            }
            tally.few += if isFew { it.cost } else { 0.0 };
            if it.isHome {
                tally.atHome += it.cost;
                tally.strayAtHome += if isAlone || isLeft { it.cost } else { 0.0 }
            }
            fallen.push(Fallen { owner: it.owner, time, x: it.x, y: it.y, cost: it.cost, range: it.range })
        }
        self.fallen.append(&mut fallen);
        let now = now.into_iter().map(|it| (it.id, it)).collect();
        self.fights.second(time, &self.stands, falls, &now);
        self.stands = now;
        let armies = self.armies();
        for it in self.stands.values().filter(|it| it.kind == Kind::Soldier) {
            let company = self.within(time, it, |owner, kind| owner == it.owner && kind == Kind::Soldier);
            if company >= SHARE * armies[&it.owner] {
                self.met.insert(it.id, Met { time, x: it.x, y: it.y, company });
            }
        }
        self.met.retain(|id, _| self.stands.contains_key(id))
    }
}
