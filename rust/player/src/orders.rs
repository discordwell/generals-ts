//! Orders as a player writes them: the bytes of a room (src/engine/networkorders.ts), with 1 + his name for a thing. Most of them are for whoever is chosen, as with the mouse: first `choose`, then what they shall do.

/// His orders of this look, in the order in which he gives them
#[derive(Default, Clone, Debug)]
pub struct Orders {
    all: Vec<Vec<u8>>,
}
/// GameMessage::Type of src/engine/enums.ts. rust/door/tests/orders.rs holds them against the engine's.
pub mod kind {
    pub const CREATE_SELECTED_GROUP: i32 = 1001;
    pub const CREATE_TEAM0: i32 = 1006;
    pub const SELECT_TEAM0: i32 = 1016;
    pub const SET_RALLY_POINT: i32 = 1043;
    pub const PURCHASE_SCIENCE: i32 = 1044;
    pub const QUEUE_UPGRADE: i32 = 1045;
    pub const QUEUE_UNIT_CREATE: i32 = 1047;
    pub const DOZER_CONSTRUCT: i32 = 1049;
    pub const SELL: i32 = 1052;
    pub const EVACUATE: i32 = 1054;
    pub const DO_ATTACK_OBJECT: i32 = 1059;
    pub const DO_FORCE_ATTACK_GROUND: i32 = 1061;
    pub const GET_REPAIRED: i32 = 1062;
    pub const DO_REPAIR: i32 = 1064;
    pub const RESUME_CONSTRUCTION: i32 = 1065;
    pub const ENTER: i32 = 1066;
    pub const DOCK: i32 = 1067;
    pub const INTERNET_HACK: i32 = 1076;
    pub const DO_MOVETO: i32 = 1068;
    pub const DO_ATTACKMOVETO: i32 = 1069;
    pub const DO_GUARD_POSITION: i32 = 1072;
    pub const DO_STOP: i32 = 1074;
}

impl Orders {
    pub fn clear(&mut self) {
        self.all.clear()
    }
    pub fn len(&self) -> usize {
        self.all.len()
    }
    pub fn is_empty(&self) -> bool {
        self.all.is_empty()
    }
    pub fn iter(&self) -> impl Iterator<Item = &[u8]> {
        self.all.iter().map(|it| &it[..])
    }
    /// One that somebody has written by himself
    pub fn push(&mut self, bytes: Vec<u8>) {
        self.all.push(bytes)
    }

    /// One in words: the name of a function below and what it takes, with blanks between them. `choose 4 7`, `build NAME 120 340`, `attackTowards 500 500`. Whether it is understood
    pub fn say(&mut self, line: &str) -> bool {
        let words: Vec<&str> = line.split_whitespace().collect();
        let Some((what, rest)) = words.split_first() else { return true };
        let name = |i: usize| rest.get(i).and_then(|word| word.parse::<u16>().ok());
        let number = |i: usize| rest.get(i).and_then(|word| word.parse::<f32>().ok()).filter(|it| it.is_finite());
        let names = |from: usize| rest.get(from..).and_then(|rest| rest.iter().map(|word| word.parse::<u16>().ok()).collect::<Option<Vec<u16>>>());
        let group = || name(0).filter(|group| *group < 10).map(|group| group as u8);
        let mut done = || {
            match *what {
                "choose" => self.choose(&names(0)?),
                "number" => self.number(group()?, &names(1)?),
                "call" => self.call(group()?),
                "goTo" => self.goTo(number(0)?, number(1)?),
                "attackTowards" => self.attackTowards(number(0)?, number(1)?),
                "attack" => self.attack(name(0)?),
                "shootAt" => self.shootAt(number(0)?, number(1)?),
                "guard" => self.guard(number(0)?, number(1)?),
                "stop" => self.stop(),
                "dock" => self.dock(name(0)?),
                "hack" => self.hack(),
                "enter" => self.enter(name(0)?),
                "leaveAll" => self.leaveAll(),
                "repair" => self.repair(name(0)?),
                "goOnBuilding" => self.goOnBuilding(name(0)?),
                "build" => self.build(rest.first()?, number(1)?, number(2)?, number(3).unwrap_or(0.0)),
                "train" => self.train(rest.first()?, 1),
                "research" => self.research(name(0)?, rest.get(1)?),
                "sell" => self.sell(),
                "gather" => self.gather(name(0)?, number(1)?, number(2)?),
                "learn" => self.learn(rest.first()?),
                _ => return None,
            }
            Some(())
        };
        done().is_some()
    }

    // ---- who

    /// These are chosen from now on, and nobody else. Names of `Glance::names`
    pub fn choose(&mut self, names: &[u16]) {
        self.order(kind::CREATE_SELECTED_GROUP, |to| {
            to.row(b'b', 1);
            to.int(1);
            to.things(names)
        })
    }
    /// They have this number from now on, 0 to 9, and nobody else has it.
    pub fn number(&mut self, group: u8, names: &[u16]) {
        self.order(kind::CREATE_TEAM0 + group as i32, |to| to.things(names))
    }
    /// Those with this number are chosen.
    pub fn call(&mut self, group: u8) {
        self.order(kind::SELECT_TEAM0 + group as i32, |_| {})
    }

    // ---- what whoever is chosen shall do

    pub fn goTo(&mut self, x: f32, y: f32) {
        self.order(kind::DO_MOVETO, |to| to.place(x, y))
    }
    /// On the way they attack whomever they meet.
    pub fn attackTowards(&mut self, x: f32, y: f32) {
        self.order(kind::DO_ATTACKMOVETO, |to| to.place(x, y))
    }
    pub fn attack(&mut self, name: u16) {
        self.to(kind::DO_ATTACK_OBJECT, name)
    }
    pub fn shootAt(&mut self, x: f32, y: f32) {
        self.order(kind::DO_FORCE_ATTACK_GROUND, |to| to.place(x, y))
    }
    pub fn guard(&mut self, x: f32, y: f32) {
        self.order(kind::DO_GUARD_POSITION, |to| {
            to.place(x, y);
            to.row(b'i', 1);
            to.int(0)
        })
    }
    pub fn stop(&mut self) {
        self.order(kind::DO_STOP, |_| {})
    }
    /// A truck to a pile of supplies, or to where it brings them
    pub fn dock(&mut self, name: u16) {
        self.to(kind::DOCK, name)
    }
    /// Hackers sit down and earn.
    pub fn hack(&mut self) {
        self.order(kind::INTERNET_HACK, |_| {})
    }
    pub fn enter(&mut self, name: u16) {
        self.order(kind::ENTER, |to| {
            to.row(b'o', 2);
            to.id(0);
            to.id(1 + name as i32)
        })
    }
    pub fn leaveAll(&mut self) {
        self.order(kind::EVACUATE, |_| {})
    }
    pub fn repair(&mut self, name: u16) {
        self.to(kind::DO_REPAIR, name)
    }
    pub fn goOnBuilding(&mut self, name: u16) {
        self.to(kind::RESUME_CONSTRUCTION, name)
    }
    /// The dozer that is chosen builds a thing of this name of the book there. `angle` in radians
    pub fn build(&mut self, what: &str, x: f32, y: f32, angle: f32) {
        self.order(kind::DOZER_CONSTRUCT, |to| {
            to.name(b'T', what);
            to.place(x, y);
            to.row(b'r', 1);
            to.bytes.extend(angle.to_le_bytes())
        })
    }
    /// The factory that is chosen makes one.
    pub fn train(&mut self, what: &str, number: i32) {
        self.order(kind::QUEUE_UNIT_CREATE, |to| {
            to.name(b'T', what);
            to.row(b'i', 1);
            to.int(number)
        })
    }
    /// The building that is chosen begins with this upgrade.
    pub fn research(&mut self, building: u16, upgrade: &str) {
        self.order(kind::QUEUE_UPGRADE, |to| {
            to.things(&[building]);
            to.name(b'U', upgrade)
        })
    }
    pub fn sell(&mut self) {
        self.order(kind::SELL, |_| {})
    }

    // ---- without anybody chosen

    pub fn gather(&mut self, building: u16, x: f32, y: f32) {
        self.order(kind::SET_RALLY_POINT, |to| {
            to.things(&[building]);
            to.place(x, y)
        })
    }
    pub fn learn(&mut self, science: &str) {
        self.order(kind::PURCHASE_SCIENCE, |to| to.name(b'S', science))
    }

    fn to(&mut self, kind: i32, name: u16) {
        self.order(kind, |to| to.things(&[name]))
    }
    fn order(&mut self, kind: i32, write: impl FnOnce(&mut Writer)) {
        let mut writer = Writer::default();
        writer.int(kind);
        write(&mut writer);
        self.all.push(writer.bytes)
    }
}

/// Whole numbers with 7 bits in a byte. An ID says how far it is from the one before.
#[derive(Default)]
struct Writer {
    bytes: Vec<u8>,
    last: i32,
}
impl Writer {
    fn int(&mut self, value: i32) {
        let mut n = ((value << 1) ^ (value >> 31)) as u32;
        while n > 0x7f {
            self.bytes.push((n & 0x7f) as u8 | 0x80);
            n >>= 7
        }
        self.bytes.push(n as u8)
    }
    /// So many arguments of the same kind follow.
    fn row(&mut self, letter: u8, count: usize) {
        if count > 0 {
            self.bytes.push(letter);
            self.int(count as i32)
        }
    }
    fn id(&mut self, id: i32) {
        self.int(id.wrapping_sub(self.last));
        self.last = id
    }
    fn things(&mut self, names: &[u16]) {
        self.row(b'o', names.len());
        names.iter().for_each(|name| self.id(1 + *name as i32))
    }
    fn place(&mut self, x: f32, y: f32) {
        self.row(b'l', 1);
        [x, y, 0.0].iter().for_each(|it| self.bytes.extend(it.to_le_bytes()))
    }
    /// A thing, an upgrade, a science by its name in the files
    fn name(&mut self, letter: u8, name: &str) {
        self.row(letter, 1);
        self.int(name.len() as i32);
        self.bytes.extend(name.as_bytes())
    }
}
