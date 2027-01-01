//! What one of our own men does (docs/men.md): which movement is his by the state that his unit is in, which went before it, and how far he has passed over from one to the other. The logic knows nothing of it.
//!
//! `goal` is what the state wants. On the way to it something may come first (the blast lifts him up, the parachute opens), and a goal that is a round may be broken for a moment: a shot while he aims, a new magazine or a look around
//! while he waits. Whatever ends falls back to the goal.

/// Bits of `Doing::states`: the words of the engine's ModelConditionFlags
pub mod state {
    pub const MOVING: u32 = 1;
    pub const DYING: u32 = 1 << 1;
    pub const EXPLODED_FLAILING: u32 = 1 << 2;
    pub const EXPLODED_BOUNCING: u32 = 1 << 3;
    pub const FREEFALL: u32 = 1 << 4;
    pub const PARACHUTING: u32 = 1 << 5;
    pub const ATTACKING: u32 = 1 << 6;
    pub const PREATTACK: u32 = 1 << 7;
    pub const FIRING: u32 = 1 << 8;
    pub const BETWEEN_FIRING_SHOTS: u32 = 1 << 9;
    pub const RELOADING: u32 = 1 << 10;
    pub const USING_WEAPON_B: u32 = 1 << 11;
    pub const USING_WEAPON_C: u32 = 1 << 12;
    pub const PRONE: u32 = 1 << 13;
    pub const RAISING_FLAG: u32 = 1 << 14;
    pub const UNPACKING: u32 = 1 << 15;
    pub const PACKING: u32 = 1 << 16;
    pub const SPECIAL_CHEERING: u32 = 1 << 17;
    pub const PANICKING: u32 = 1 << 18;
    pub const AFLAME: u32 = 1 << 19;
    pub const CLIMBING: u32 = 1 << 20;
    pub const RAPPELLING: u32 = 1 << 21;
    pub const REALLYDAMAGED: u32 = 1 << 22;
    pub const SPLATTED: u32 = 1 << 23;
    pub const CARRYING: u32 = 1 << 24;
    pub const STUNNED: u32 = 1 << 25;
    pub const STUNNED_FLAILING: u32 = 1 << 26;
    pub const DEPLOYED: u32 = 1 << 27;
    pub const ACTIVELY_CONSTRUCTING: u32 = 1 << 28;
}
use state::*;

/// What the picture knows of a unit
#[derive(Clone, Copy, Default, Debug)]
pub struct Doing {
    pub states: u32,
    /// Goes up with each shot, and begins anew behind 255.
    pub shots: u8,
    /// Steps of the world a second
    pub speed: f32,
    /// How long the logic wants this to last (setAnimationCompletionTime, setAnimationLoopDuration), in seconds. 0: it does not say.
    pub lasts: f32,
    /// The thing's number, for chance: men of one kind do not do the same at the same time.
    pub number: u32,
}

/// What the file says of a movement
#[derive(Clone, Copy, Debug)]
pub struct Movement {
    pub seconds: f32,
    /// Its end goes over into its beginning.
    pub is_round: bool,
    /// How far a round carries him. 0: he stays where he is.
    pub way: f32,
}

pub trait Repertoire {
    /// By its name, without the way to carry something. None if this man does not have it.
    fn find(&self, name: &str) -> Option<usize>;
    fn of(&self, movement: usize) -> Movement;
}

#[derive(Clone, Copy, Default, Debug)]
pub struct Part {
    pub movement: usize,
    pub second: f32,
    /// How many of its seconds pass in one second
    pub pace: f32,
}

#[derive(Clone, Debug)]
pub struct Playing {
    pub now: Part,
    pub before: Part,
    /// How far he has passed over from `before` to `now`: 1 when nothing is left of it.
    pub over: f32,
    pub over_pace: f32,

    name: &'static str,
    goal: &'static str,
    states: u32,
    shots: u8,
    since_shot: f32,
    /// How long he waits after the last shot before he loads. Infinite when he has done it, or does not want to.
    loads_after: f32,
    chance: u32,
}

/// From here on he runs, and below the second one he walks again.
const RUNS: [f32; 2] = [15.5, 13.5];
/// So many seconds after a shot he still aims, whatever his state says: between two shots some weapons have none that tells of a fight.
const AIMS_ON: f32 = 2.2;
/// What he does while he waits, now and then
const IDLE: [&str; 3] = ["look_about", "shift_weight", "helmet"];

impl Playing {
    pub fn begin(doing: &Doing, all: &impl Repertoire) -> Playing {
        let mut playing = Playing {
            now: Part::default(),
            before: Part::default(),
            over: 1.0,
            over_pace: 0.0,
            name: "",
            goal: "",
            states: doing.states,
            shots: doing.shots,
            since_shot: f32::INFINITY,
            loads_after: f32::INFINITY,
            chance: doing.number.wrapping_mul(0x9e37_79b9) ^ 0x5bd1_e995,
        };
        playing.goal = playing.wanted(doing, all);
        playing.start(playing.goal, all);
        let Movement { seconds, is_round, .. } = all.of(playing.now.movement);
        if is_round {
            playing.now.second = playing.random() * seconds;
        }
        playing.before = playing.now;
        playing.over = 1.0;
        playing.set_pace(doing, all);
        playing
    }

    /// `step`: seconds since the last frame of the logic
    pub fn go_on(&mut self, doing: &Doing, all: &impl Repertoire, step: f32) {
        let rounds = advance(&mut self.now, all, step);
        advance(&mut self.before, all, step);
        self.over = (self.over + self.over_pace * step).min(1.0);
        self.since_shot += step;
        let fired = doing.shots != self.shots;
        self.shots = doing.shots;
        if fired {
            self.since_shot = 0.0;
            self.loads_after = if self.random() < 0.75 { AIMS_ON + 0.2 + 2.1 * self.random() } else { f32::INFINITY };
        }

        // What hangs on his speed and on the last shot can change without his state.
        let can_change = matches!(self.goal, "run" | "walk" | "limp" | "stand" | "wounded" | "aim");
        let goal = if doing.states == self.states && !can_change { self.goal } else { self.wanted(doing, all) };
        self.states = doing.states;
        if goal != self.goal {
            let first = match (self.goal, goal) {
                ("free_fall", "hang") => "chute_opens",
                ("hang" | "chute_opens", "stand") => "touch_down",
                (_, "flail") => "blown_up",
                _ => goal,
            };
            self.goal = goal;
            self.start(if all.find(first).is_some() { first } else { goal }, all);
        }
        if fired && matches!(self.goal, "strike" | "strike_b") {
            self.start(self.goal, all);
        } else if fired && self.goal == "aim" {
            let second = doing.states & (USING_WEAPON_B | USING_WEAPON_C) != 0 && all.find("fire_b").is_some();
            self.start(if second { "fire_b" } else { "fire" }, all);
        } else if rounds > 0 {
            let is_round = all.of(self.now.movement).is_round;
            if self.name != self.goal {
                self.start(self.goal, all);
            } else if self.goal == "stand" && is_round && self.random() < 0.3 {
                let idle = IDLE[(self.random() * IDLE.len() as f32) as usize % IDLE.len()];
                if all.find(idle).is_some() {
                    self.start(idle, all);
                }
            }
        }
        if self.goal == "stand" && self.since_shot > self.loads_after && !matches!(self.name, "load" | "touch_down") {
            self.loads_after = f32::INFINITY;
            if all.find("load").is_some() {
                self.start("load", all);
            }
        }
        self.set_pace(doing, all);
    }

    /// What the state wants. The first line that fits, and that he has a movement for
    fn wanted(&self, doing: &Doing, all: &impl Repertoire) -> &'static str {
        let is = |bits: u32| doing.states & bits != 0;
        let second = is(USING_WEAPON_B | USING_WEAPON_C);
        let has = |name: &'static str| all.find(name).map(|_| name);
        let goes = is(MOVING) && doing.speed > 1.0;
        let special = if is(DYING) {
            // Once he has begun to die he dies in this way.
            return match self.goal {
                _ if is(EXPLODED_BOUNCING) => "crash",
                _ if is(EXPLODED_FLAILING) => "flail",
                "die_back" | "die_front" | "die_spin" | "crash" => self.goal,
                _ if is(SPLATTED) => "die_front",
                _ => ["die_back", "die_front", "die_spin"][(doing.number.wrapping_mul(0x9e37_79b9) >> 16) as usize % 3],
            };
        } else if is(STUNNED_FLAILING) {
            has("flail")
        } else if is(STUNNED) {
            has("crash")
        } else if is(FREEFALL) {
            has("free_fall")
        } else if is(PARACHUTING) {
            has("hang")
        } else if is(CLIMBING) {
            has("climb")
        } else if is(RAPPELLING) {
            has("slide_down")
        } else if is(RAISING_FLAG) {
            has("raise_flag")
        } else if is(UNPACKING) {
            has("unpack")
        } else if is(PACKING) {
            has("pack")
        } else if is(ACTIVELY_CONSTRUCTING) {
            has("hammer")
        } else if is(SPECIAL_CHEERING) {
            has("cheer")
        } else {
            None
        };
        if let Some(name) = special {
            return name;
        }
        if goes {
            if is(CARRYING) && has("carry").is_some() {
                return "carry";
            }
            let runs = doing.speed > RUNS[(self.goal == "run") as usize];
            return if runs || has("walk").is_none() {
                "run"
            } else if is(REALLYDAMAGED) && has("limp").is_some() {
                "limp"
            } else {
                "walk"
            };
        }
        if is(PREATTACK) {
            if let Some(name) = has(if second { "ready_b" } else { "ready" }) {
                return name;
            }
        }
        // A pause that is long enough to load in: only who has one brings a movement for it.
        if is(RELOADING) && !is(FIRING) && has("reload").is_some() {
            return "reload";
        }
        if is(FIRING | BETWEEN_FIRING_SHOTS | RELOADING | PREATTACK | ATTACKING) {
            let own = if second { has("strike_b") } else { has("strike") };
            if let Some(name) = own.filter(|_| is(FIRING) || matches!(self.goal, "strike" | "strike_b")).or(has("busy").filter(|_| is(FIRING))).or(has("aim")) {
                return name;
            }
        }
        if self.since_shot < AIMS_ON && has("aim").is_some() {
            return "aim";
        }
        if is(CARRYING) && has("hold").is_some() {
            return "hold";
        }
        if is(REALLYDAMAGED) && has("wounded").is_some() { "wounded" } else { "stand" }
    }

    fn start(&mut self, name: &'static str, all: &impl Repertoire) {
        let Some(movement) = all.find(name).or_else(|| all.find("stand")) else { return };
        // Two can be mixed and not three: of a passing that has hardly begun the older one goes on.
        if self.over >= 0.5 {
            self.before = self.now;
        }
        let Movement { seconds, way, .. } = all.of(movement);
        // Who begins to walk while he runs goes on with the same foot.
        let was = all.of(self.before.movement);
        let second = if way > 0.0 { if was.way > 0.0 { self.before.second / was.seconds * seconds } else { self.random() * seconds } } else { 0.0 };
        self.over = 0.0;
        self.over_pace = 1.0
            / match (self.name, name) {
                (_, "fire" | "fire_b" | "strike" | "strike_b" | "blown_up") => 0.06,
                ("crash", "stand") => 0.5,
                ("stand" | "aim", "aim" | "stand") | (_, "load") => 0.2,
                _ => 0.1,
            };
        self.name = name;
        self.now = Part { movement, second, pace: 1.0 };
    }

    /// Feet do not slide, and what the logic gives a time for takes that long.
    fn set_pace(&mut self, doing: &Doing, all: &impl Repertoire) {
        let Movement { seconds, way, is_round } = all.of(self.now.movement);
        self.now.pace = if self.name == "climb" {
            (doing.states & MOVING != 0) as u32 as f32
        } else if way > 0.0 {
            if doing.speed > 0.0 { doing.speed * seconds / way } else { 1.0 }
        } else if doing.lasts > 0.0 && !is_round && self.name == self.goal && !self.goal.starts_with("die_") {
            seconds / doing.lasts
        } else if self.name == "stand" {
            0.9 + 0.2 * (doing.number.wrapping_mul(0x9e37_79b9) >> 24) as f32 / 255.0
        } else {
            1.0
        };
    }

    /// From 0 to 1
    fn random(&mut self) -> f32 {
        self.chance ^= self.chance << 13;
        self.chance ^= self.chance >> 17;
        self.chance ^= self.chance << 5;
        (self.chance >> 8) as f32 / (1 << 24) as f32
    }
}

/// How many rounds have ended in this step: 1 for what is no round and has come to its end, each time.
fn advance(part: &mut Part, all: &impl Repertoire, step: f32) -> u32 {
    let Movement { seconds, is_round, .. } = all.of(part.movement);
    part.second += part.pace * step;
    if part.second < seconds {
        return 0;
    }
    if !is_round || seconds <= 0.0 {
        part.second = seconds;
        return 1;
    }
    let rounds = (part.second / seconds).floor();
    part.second -= rounds * seconds;
    rounds as u32
}

#[cfg(test)]
mod tests {
    use super::*;

    /// (name, seconds, is a round, way)
    struct Man(&'static [(&'static str, f32, bool, f32)]);
    impl Repertoire for Man {
        fn find(&self, name: &str) -> Option<usize> {
            self.0.iter().position(|movement| movement.0 == name)
        }
        fn of(&self, movement: usize) -> Movement {
            let (_, seconds, is_round, way) = self.0[movement];
            Movement { seconds, is_round, way }
        }
    }
    const SOLDIER: Man = Man(&[
        ("stand", 5.0, true, 0.0),
        ("run", 0.7333, true, 16.0),
        ("walk", 1.1, true, 11.5),
        ("aim", 4.0, true, 0.0),
        ("fire", 0.3, false, 0.0),
        ("load", 3.0, false, 0.0),
        ("die_back", 2.3, false, 0.0),
        ("die_front", 2.6, false, 0.0),
        ("die_spin", 2.4, false, 0.0),
        ("free_fall", 1.2, true, 0.0),
        ("chute_opens", 1.5, false, 0.0),
        ("hang", 2.1, true, 0.0),
        ("touch_down", 2.0, false, 0.0),
        ("unpack", 3.4, false, 0.0),
    ]);
    const STEP: f32 = 1.0 / 30.0;

    /// The names of all that he does, one behind the other
    fn play(playing: &mut Playing, doing: Doing, seconds: f32) -> Vec<&'static str> {
        let mut names = vec![playing.name];
        for _ in 0..(seconds / STEP).round() as u32 {
            playing.go_on(&doing, &SOLDIER, STEP);
            if *names.last().unwrap() != playing.name {
                names.push(playing.name);
            }
        }
        names
    }

    #[test]
    fn each_shot_is_seen_and_then_he_aims_on() {
        let mut doing = Doing { states: ATTACKING, number: 7, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        for _ in 0..3 {
            doing.shots += 1;
            doing.states = ATTACKING | FIRING;
            play(&mut playing, doing, 0.1);
            assert_eq!(playing.name, "fire");
            assert!(playing.now.second < 0.1, "it begins anew with each shot: {}", playing.now.second);
        }
        assert_eq!(play(&mut playing, Doing { states: ATTACKING | RELOADING, ..doing }, 1.0), ["fire", "aim"]);
    }

    #[test]
    fn who_shoots_aims_though_his_state_says_nothing_of_it() {
        let mut doing = Doing { number: 4, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        for _ in 0..3 {
            doing.shots += 1;
            let names = play(&mut playing, doing, 1.0);
            assert_eq!(names.last(), Some(&"aim"), "{names:?}");
            assert!(names.contains(&"fire"));
        }
        assert_eq!(play(&mut playing, doing, 1.3), ["aim", "stand"]);
    }

    #[test]
    fn who_has_fired_loads_once_in_the_quiet_and_breaks_off_for_an_order() {
        let mut loaded = 0;
        for number in 0..200 {
            let doing = Doing { states: ATTACKING, number, ..Doing::default() };
            let mut playing = Playing::begin(&doing, &SOLDIER);
            let doing = Doing { states: ATTACKING | FIRING, shots: 1, ..doing };
            play(&mut playing, doing, 0.5);
            let quiet = Doing { states: 0, ..doing };
            assert!(!play(&mut playing, quiet, 1.4).contains(&"load"), "not before two seconds");
            let after = play(&mut playing, quiet, 30.0);
            let times = after.iter().filter(|&&name| name == "load").count();
            assert!(times < 2);
            loaded += times;
        }
        assert!((100..190).contains(&loaded), "most of them, and not all: {loaded}");
        let doing = Doing { states: ATTACKING | FIRING, shots: 0, number: 3, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        playing.loads_after = 2.0;
        playing.since_shot = 1.9;
        play(&mut playing, Doing { states: 0, ..doing }, 1.0);
        assert_eq!(playing.name, "load");
        assert_eq!(play(&mut playing, Doing { states: MOVING, speed: 20.0, ..doing }, 2.0), ["load", "run"]);
    }

    #[test]
    fn feet_go_as_fast_as_he_does() {
        let doing = Doing { states: MOVING, speed: 20.0, number: 1, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        play(&mut playing, doing, 1.0);
        assert!((playing.now.pace * 16.0 / 0.7333 - 20.0).abs() < 1e-3);
        play(&mut playing, Doing { speed: 8.0, ..doing }, 1.0);
        assert_eq!(playing.name, "walk");
        assert!((playing.now.pace * 11.5 / 1.1 - 8.0).abs() < 1e-3);
    }

    #[test]
    fn he_falls_hangs_and_lands_one_after_the_other() {
        let doing = Doing { states: FREEFALL, number: 5, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        play(&mut playing, doing, 1.0);
        assert_eq!(play(&mut playing, Doing { states: PARACHUTING, ..doing }, 4.0), ["free_fall", "chute_opens", "hang"]);
        assert_eq!(play(&mut playing, Doing { states: 0, ..doing }, 2.5), ["hang", "touch_down", "stand"]);
    }

    #[test]
    fn a_dead_man_stays_as_he_lies() {
        let doing = Doing { number: 9, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        let names = play(&mut playing, Doing { states: DYING, ..doing }, 9.0);
        assert!(names.last().unwrap().starts_with("die_") && names.len() == 2, "{names:?}");
        assert_eq!(playing.now.second, SOLDIER.of(playing.now.movement).seconds);
        assert_eq!(playing.over, 1.0);
    }

    #[test]
    fn what_the_logic_gives_a_time_for_takes_that_long() {
        let doing = Doing { states: UNPACKING, lasts: 1.7, number: 2, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        play(&mut playing, doing, 1.6);
        assert!(playing.now.second < 3.4 && playing.now.second > 3.0);
    }
}
