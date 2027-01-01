//! What the rules say, for whoever plays: the numbers that a person knows by heart or reads in a table. And the ground of the map, which lies in its file.

/// All things that there are, by `F::LOOK`, which is also the number that orders have for them
#[derive(Clone, Default, Debug)]
pub struct Book {
    /// In the order of their looks; there may be gaps
    pub things: Vec<Thing>,
    pub upgrades: Vec<Upgrade>,
    /// Steps of the rules in a second: 30 or 60. Times in this book are seconds.
    pub steps: u32,
}
#[derive(Clone, Default, Debug)]
pub struct Thing {
    pub look: i32,
    pub name: String,
    /// The army
    pub side: String,
    /// What kind of thing it is, by the words of the game's files: "STRUCTURE", "DOZER", "INFANTRY", "COMMANDCENTER" ...
    pub kinds: Vec<String>,
    pub cost: i32,
    /// Seconds to build it
    pub time: f32,
    /// Power that it gives, or takes when it is less than 0
    pub power: i32,
    /// How far it sees
    pub sight: f32,
    /// So far from its middle it reaches.
    pub radius: f32,
    pub health: f32,
    /// How far it goes in a second. 0 for what stands
    pub speed: f32,
    /// What of a damage it gets, by `Weapon::kind`: 1 is all of it
    pub armor: Vec<f32>,
    pub weapons: Vec<Weapon>,
    /// What can be ordered of it, button by button
    pub makes: Vec<Makes>,
    /// One of each of these lines has to stand before it can be built.
    pub needs: Vec<Vec<i32>>,
}
#[derive(Clone, Default, Debug, PartialEq)]
pub struct Weapon {
    pub slot: i32,
    pub range: f32,
    pub damage: f32,
    /// Which place in `Thing::armor` counts for it
    pub kind: usize,
    /// Whoever is so near to where it hits gets all of it.
    pub near: f32,
    /// Others get so much who are so near.
    pub around: [f32; 2],
    /// It does the same to his own side.
    pub isBlind: bool,
    /// So far beside it can hit: beside whoever it is, and that much more beside a soldier
    pub scatter: [f32; 2],
    /// Not nearer than this
    pub nearest: f32,
    /// Seconds from one shot to the next, in the middle
    pub pause: f32,
    /// So many shots, and then so many seconds to load. 0 shots: it never has to
    pub clip: i32,
    pub load: f32,
    /// How far a shot flies in a second
    pub flies: f32,
    pub hitsAir: bool,
    pub hitsGround: bool,
    /// It does harm. There are some that heal, clear mines or clean the ground.
    pub hurts: bool,
}
#[derive(Clone, Debug, PartialEq)]
pub enum Makes {
    /// The look of a unit that it trains, or of a building that it builds
    Thing(i32),
    /// A place in `Book::upgrades`
    Upgrade(usize),
}
#[derive(Clone, Default, Debug)]
pub struct Upgrade {
    pub name: String,
    pub cost: i32,
    pub time: f32,
}
impl Thing {
    pub fn is(&self, kind: &str) -> bool {
        self.kinds.iter().any(|it| it == kind)
    }
}
impl Book {
    pub fn thing(&self, look: i32) -> Option<&Thing> {
        self.things.binary_search_by_key(&look, |it| it.look).ok().map(|at| &self.things[at])
    }
    /// For a program that is not written in Rust
    pub fn json(&self) -> String {
        let list = |items: Vec<String>| format!("[{}]", items.join(","));
        let things = self.things.iter().map(|it| {
            let weapons = it.weapons.iter().map(|it| {
                let numbers = [("slot", it.slot as f32), ("range", it.range), ("nearest", it.nearest), ("damage", it.damage), ("kind", it.kind as f32), ("near", it.near), ("scatter", it.scatter[0]),
                    ("scatterSoldier", it.scatter[1]), ("aroundDamage", it.around[0]), ("aroundRange", it.around[1])];
                let others = [("pause", it.pause), ("clip", it.clip as f32), ("load", it.load), ("flies", it.flies)];
                let numbers: Vec<String> = numbers.iter().chain(&others).map(|(name, number)| format!("\"{name}\":{number}")).collect();
                format!("{{{},\"hitsAir\":{},\"hitsGround\":{},\"hurts\":{},\"isBlind\":{}}}", numbers.join(","), it.hitsAir, it.hitsGround, it.hurts, it.isBlind)
            });
            let makes = it.makes.iter().map(|it| match it {
                Makes::Thing(look) => format!(r#"{{"thing":{look}}}"#),
                Makes::Upgrade(at) => format!(r#"{{"upgrade":{at}}}"#),
            });
            format!(
                r#"{{"look":{},"name":{},"side":{},"kinds":{},"cost":{},"time":{},"power":{},"sight":{},"radius":{},"health":{},"speed":{},"armor":{},"weapons":{},"makes":{},"needs":{}}}"#,
                it.look,
                text(&it.name),
                text(&it.side),
                list(it.kinds.iter().map(|kind| text(kind)).collect()),
                it.cost,
                it.time,
                it.power,
                it.sight,
                it.radius,
                it.health,
                it.speed,
                list(it.armor.iter().map(|part| part.to_string()).collect()),
                list(weapons.collect()),
                list(makes.collect()),
                list(it.needs.iter().map(|any| list(any.iter().map(|look| look.to_string()).collect())).collect())
            )
        });
        let upgrades = self.upgrades.iter().map(|it| format!(r#"{{"name":{},"cost":{},"time":{}}}"#, text(&it.name), it.cost, it.time));
        format!(r#"{{"steps":{},"things":{},"upgrades":{}}}"#, self.steps, list(things.collect()), list(upgrades.collect()))
    }
}
/// Names of the files have neither quotation marks nor anything else that JSON would mind. Whatever a mod brings is made harmless.
fn text(it: &str) -> String {
    format!("\"{}\"", it.chars().map(|c| if c.is_control() || c == '"' || c == '\\' { '_' } else { c }).collect::<String>())
}

/// The map as its file has it, before anybody builds: squares of 10 units
#[derive(Clone, Default, Debug)]
pub struct Ground {
    pub wide: usize,
    pub high: usize,
    /// Row by row from y = 0: 0 is good ground, 1 water, 2 a cliff
    pub kind: Vec<u8>,
    /// How high it is, in 4 units
    pub height: Vec<u8>,
    /// Where somebody can begin. Who begins where nobody says.
    pub starts: Vec<[f32; 2]>,
}
pub const SQUARE: f32 = 10.0;
impl Ground {
    /// Good and flat ground, so far to each side: something may be built there, when nothing stands in the way.
    pub fn isFlat(&self, x: f32, y: f32, reach: f32) -> bool {
        let steps = ((2.0 * reach / SQUARE).ceil() as i32).max(1);
        let (mut lowest, mut highest) = (u8::MAX, 0);
        for (i, j) in (0..=steps).flat_map(|i| (0..=steps).map(move |j| (i, j))) {
            let at = [x - reach + 2.0 * reach * i as f32 / steps as f32, y - reach + 2.0 * reach * j as f32 / steps as f32];
            if !self.isOpen(at[0], at[1]) {
                return false;
            }
            let height = self.height[(at[1] / SQUARE) as usize * self.wide + (at[0] / SQUARE) as usize];
            (lowest, highest) = (lowest.min(height), highest.max(height))
        }
        highest - lowest <= 1
    }
    /// Can one stand there?
    pub fn isOpen(&self, x: f32, y: f32) -> bool {
        let (x, y) = ((x / SQUARE).floor(), (y / SQUARE).floor());
        x >= 0.0 && y >= 0.0 && x < self.wide as f32 && y < self.high as f32 && self.kind[y as usize * self.wide + x as usize] == 0
    }
}
