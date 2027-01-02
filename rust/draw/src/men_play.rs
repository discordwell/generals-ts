//! What one of our own men does (docs/men.md): which movement is his by the state that his unit is in, which went before it, and how far he has passed over from one to the other. The logic knows nothing of it.
//!
//! `goal` is what the state wants. On the way to it something may come first (the blast lifts him up, the parachute opens), and a goal that is a round may be broken for a moment: a shot while he aims, a new magazine or a look around
//! while he waits. Whatever ends falls back to the goal.
//!
//! Who is no soldier may stand in several ways that take turns (`stand_2`, `stand_3`): at the end of each round he does something else, out of the same pose. Nobody begins where the next one does, so that five who stop side by side do not
//! brandish their fists as one. He flees (`panic`) bent or upright, one way until he is safe, and cheers in turns (`cheer_2`).
//!
//! Who carries his weapon low while he goes (the missile defender) has movements between that and his shoulder: `set_off` into walking, `dash_off` into running, `halt` out of both, and `take_aim`. Who dies while he has it low dies so that it falls from there.
//!
//! Not everybody falls in the same way: a death may have endings that take turns (`die_back_2`, `crash_3`). And whose launcher is empty when he is hit falls with it empty (`die_back_empty`, `crash_3_empty`). Both are kinds of one movement,
//! found when it begins (`kind_of`); its name is that of the first one.
//!
//! Whose shot throws him a step back has `brace` beside `fire`: he stands braced (`brace`) until the next shot hits him there (`fire_on`), and steps forward again (`recover`) when none has come for a while.
//!
//! Whose `fire` is a round does not shoot but spray (the American who cleans poison away, 25 shots a second): the shots that follow each other find him in it and do not begin it anew, and it ends when no more come. While he goes and sprays he has `walk_fire`. No blow breaks it off.
//!
//! Who runs at his victim and has `charge` (the terrorist) does so with both arms up, from the order to attack until he is there; on every other way he runs as all do.
//!
//! Who marches (`march`) is in step with all others who do: the same foot comes down in the same picture, since his second in it is that of the match's clock and no chance's.
//!
//! Whose kind goes together (`Doing::together`, China's rows) does so wherever he walks or runs: all of them set down the same foot by the match's clock, 120 times a minute, or 180 where they run, and how fast one of them is says how long his steps are (enhance_stride.rs). So nobody falls out of step who sets off late, turns or climbs, and two kinds of unlike pace have one beat. And somebody may always be a part of a step behind the others (`Doing::behind`).
//!
//! Who gives himself up lays down his gun and kneels (`surrender`), and stays there with his hands up (`give_up`).
//!
//! Who is shot at what he has set up before him (a hacker at the keys) and has `die_at_work` falls over it.
//!
//! Something may bring him another way to carry what he has (`brings` in his file), as the weapon that an upgrade gives him does: then his movements are others under the same names. What goes round passes over into its counterpart at once, in step; whatever has an end, a shot or a fall, is done to its end with what he had.
//!
//! Who is hit and does not fall flinches now and then, where he stands: `hurt` while he waits, `hurt_aim` while he aims, `hurt_brace` while he stands braced. It is for the eye alone: no shot waits for it, and nothing that he does with his hands is broken off.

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
    /// He gives himself up: the game has no state for it, and its movement of this name says it (src/browser/cratelook.ts).
    pub const GIVES_UP: u32 = 1 << 13;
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
    /// He has the weapon that an upgrade gives him (WEAPONSET_PLAYER_UPGRADE). What that changes says `Doing::carries`.
    pub const ARMED: u32 = 1 << 29;
    /// It is night on the map.
    pub const NIGHT: u32 = 1 << 30;
    /// He goes on parade. His movement in the game says it too.
    pub const MARCHES: u32 = 1 << 31;
}
use state::*;

/// What the picture knows of a unit
#[derive(Clone, Copy, Default, Debug)]
pub struct Doing {
    pub states: u32,
    /// Goes up with each shot, and begins anew behind 255.
    pub shots: u8,
    /// The same for blows that take of his health: a bullet, a knife, a blast, and not poison, fire or radiation.
    pub hit: u8,
    /// Steps of the world a second
    pub speed: f32,
    /// How long the logic wants this to last (setAnimationCompletionTime, setAnimationLoopDuration), in seconds. 0: it does not say.
    pub lasts: f32,
    /// The thing's number, for chance: men of one kind do not do the same at the same time.
    pub number: u32,
    /// Which of his ways to carry something he has now: another number when the `Repertoire` is another one.
    pub carries: u32,
    /// Milliseconds of the match, the same for everybody who sees it: the beat for who marches
    pub clock: u32,
    /// He goes in step with all others of whom this is so.
    pub together: bool,
    /// So many steps he is behind them.
    pub behind: f32,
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

#[derive(Clone, Copy, Debug)]
pub struct Part {
    pub movement: usize,
    pub second: f32,
    /// How many of its seconds pass in one second
    pub pace: f32,
    /// How long his steps are, beside those of the movement
    pub stride: f32,
}
impl Default for Part {
    fn default() -> Part {
        Part { movement: 0, second: 0.0, pace: 0.0, stride: 1.0 }
    }
}

#[derive(Clone, Debug)]
pub struct Playing {
    pub now: Part,
    pub before: Part,
    /// How far he has passed over from `before` to `now`: 1 when nothing is left of it.
    pub over: f32,
    /// How fast it grew in the step that has just been made: 0 when it is over. A picture between two frames goes back by it.
    pub over_pace: f32,
    /// How fast he passes over, until it is done
    passes: f32,

    name: &'static str,
    goal: &'static str,
    states: u32,
    carries: u32,
    shots: u8,
    since_shot: f32,
    /// How long he waits after the last shot before he loads. Infinite when he has done it, or does not want to.
    loads_after: f32,
    /// His shots throw him a step back: he has `brace`.
    braces: bool,
    /// When he began what he does now his last rocket was away, and the next one not yet in the mouth.
    is_empty: bool,
    hit: u8,
    /// Seconds since the last blow that was not one with the blow before it
    since_blow: f32,
    since_flinch: f32,
    chance: u32,
    /// `Doing::clock`
    clock: u32,
    /// `Doing::together`
    together: bool,
    /// For so many seconds he is on his way and slower than who runs.
    slow: f32,
}

/// From here on he runs, and below the second one he walks again.
const RUNS: [f32; 2] = [15.5, 13.5];
/// So many seconds after a shot he still aims, whatever his state says: between two shots some weapons have none that tells of a fight.
const AIMS_ON: f32 = 2.2;
/// Who sprays goes on with it for so many seconds after a shot: longer than the pause between two of them.
const SPRAYS_ON: f32 = 0.3;
/// So long after his last shot he stands braced: more than the second that lies between two shots of who has `brace`.
const BRACES_ON: f32 = 1.3;
/// So many seconds of `recover` his foot is still behind him.
const STILL_BACK: f32 = 0.24;
/// What a shot does to him while he stands braced: one, or several that take turns by chance
const FURTHER: [&str; 3] = ["fire_on", "fire_on_2", "fire_on_3"];
/// So many seconds he takes to hold his weapon in the other way.
const CHANGES_HANDS: f32 = 0.35;
/// Time that he makes up for is made up for in pieces of at most so many seconds, so that what comes one behind the other (the blast lifts him up, and then he turns over in the air) follows each other in it too.
const PIECE: f32 = 1.0 / 30.0;
/// How he dies when he is shot, and the same for who carries his weapon low just then
const DEATHS: [[&str; 2]; 3] = [["die_back", "die_back_low"], ["die_front", "die_front_low"], ["die_spin", "die_spin_low"]];
/// The same for who is shot at what he has set up before him: he falls over it, and it stays as it is.
const AT_WORK: &str = "die_at_work";
/// The same for who is shot below his parachute: he hangs dead in its straps, and falls in a heap when it has set him down.
const HANGS: &str = "hang_dead";
const LANDED: &str = "die_landed";
/// The kinds that one movement may have beside its first
const KINDS: [&str; 3] = ["", "_2", "_3"];
/// What takes turns with its other kinds at the end of each round
const TURNS: [&str; 2] = ["stand", "cheer"];
/// What may have kinds beside that, of which he takes one when he begins: who set off together by one order would else run in step.
const KINDS_OF_WAY: [&str; 3] = ["panic", "set_off", "dash_off"];
/// So many seconds behind his shot the next rocket of who has `brace` comes out of the tube into the mouth of his launcher.
const NEXT_ROCKET: f32 = 0.17;
/// At this part of `reload` the next rocket is in the mouth of his launcher.
const LOADED: f32 = 0.78;
/// Of those who are hit this part flinches: in a crowd under fire not more than one in three at once.
const FLINCHES: f32 = 0.25;
/// Blows that come within so many seconds are one: the burst of a rifle. As long as he flinches at most, so that in a hail of blows the next ones do not begin while the first are still at it.
const ONE_BLOW: f32 = 0.5;
/// So many seconds lie at least between two times that one man flinches.
const FLINCHES_AGAIN: f32 = 1.5;
/// At this part of the movement of a shot he is back where the shot has found him.
const SHOT_IS_OVER: f32 = 0.8;
/// So many steps of the world a second goes whoever is on his way, as long as nobody has seen him go
const USUAL: f32 = 20.0;
/// So much faster or slower than the ground wants it, and no more, he sets his feet to come back into the step of those who march with him: nobody sees them slide.
const CATCHES_UP: f32 = 0.08;
/// How often in a minute those who go together set down a foot: quick time, and double time.
const STEPS: [(&str, u32); 2] = [("walk", 120), ("run", 180)];
/// And they walk only when they have been slow for so many seconds: who sets off, turns or is held up for a moment makes short steps at the beat of those who run.
const SLOW_FOR: f32 = 0.35;
/// What he does while he waits, now and then
const IDLE: [&str; 3] = ["look_about", "shift_weight", "helmet"];

/// Where somebody has a weapon that he carries low while he goes
#[derive(Clone, Copy, PartialEq, Debug)]
enum Carries {
    Low,
    High,
}

impl Playing {
    pub fn begin(doing: &Doing, all: &impl Repertoire) -> Playing {
        // Who is on his way when he comes into sight runs already: he neither stands there for a moment nor sets off only then.
        let doing = &Doing { speed: if doing.states & MOVING != 0 && doing.speed == 0.0 { USUAL } else { doing.speed }, ..*doing };
        let mut playing = Playing {
            now: Part::default(),
            before: Part::default(),
            over: 1.0,
            over_pace: 0.0,
            passes: 0.0,
            name: "",
            goal: "",
            states: doing.states,
            carries: doing.carries,
            shots: doing.shots,
            since_shot: f32::INFINITY,
            loads_after: f32::INFINITY,
            braces: all.find("brace").is_some(),
            is_empty: false,
            hit: doing.hit,
            since_blow: f32::INFINITY,
            since_flinch: f32::INFINITY,
            chance: doing.number.wrapping_mul(0x9e37_79b9) ^ 0x5bd1_e995,
            clock: doing.clock,
            together: doing.together,
            slow: if doing.states & MOVING != 0 { SLOW_FOR } else { 0.0 },
        };
        playing.goal = playing.wanted(doing, all);
        playing.start(playing.goal, all);
        let Movement { seconds, is_round, .. } = all.of(playing.now.movement);
        if is_round && playing.name != "march" {
            playing.now.second = playing.random() * seconds;
        } else if doing.states & DYING != 0 {
            // Who is dead when one first sees him fell before that: he lies there, and does not stand up to fall once more.
            playing.now.second = seconds;
        }
        playing.before = playing.now;
        playing.over = 1.0;
        playing.set_pace(doing, all);
        playing
    }

    /// `step`: seconds since the last frame of the logic
    pub fn go_on(&mut self, doing: &Doing, all: &impl Repertoire, step: f32) {
        let was = self.goal;
        self.go_on_by(doing, all, step);
        // The blow comes at once. What begins has neither moved yet nor passed over from what he did before: its first picture shows him standing, where the original already falls. He was hit between the picture before and this one, so he has that time.
        if doing.states & (DYING | STUNNED | STUNNED_FLAILING) != 0 && self.goal != was {
            let pieces = (step / PIECE).ceil();
            (0..pieces as u32).for_each(|_| self.go_on_by(doing, all, step / pieces));
        }
    }

    fn go_on_by(&mut self, doing: &Doing, all: &impl Repertoire, step: f32) {
        self.clock = doing.clock;
        self.together = doing.together;
        self.slow = if doing.states & MOVING == 0 || doing.speed > RUNS[1] { 0.0 } else { self.slow + step };
        let mut rounds = advance(&mut self.now, all, step);
        advance(&mut self.before, all, step);
        let was = self.over;
        self.over = (was + self.passes * step).min(1.0);
        self.over_pace = if step > 0.0 { (self.over - was) / step } else { 0.0 };
        self.since_shot += step;
        self.since_blow += step;
        self.since_flinch += step;
        let is_hit = doing.hit != self.hit && self.since_blow > ONE_BLOW;
        self.hit = doing.hit;
        if is_hit {
            self.since_blow = 0.0;
        }
        let fired = doing.shots != self.shots;
        self.shots = doing.shots;
        if fired {
            self.since_shot = 0.0;
            self.loads_after = if self.random() < 0.75 { AIMS_ON + 0.2 + 2.1 * self.random() } else { f32::INFINITY };
        }

        // What hangs on his speed and on the last shot can change without his state.
        let can_change = matches!(self.goal, "run" | "charge" | "march" | "walk" | "walk_fire" | "panic" | "limp" | "stand" | "wounded" | "aim");
        let is_other_way = std::mem::replace(&mut self.carries, doing.carries) != doing.carries;
        let goal = if doing.states == self.states && !is_other_way && !can_change { self.goal } else { self.wanted(doing, all) };
        self.states = doing.states;
        if is_other_way {
            self.braces = all.find("brace").is_some();
        }
        if goal != self.goal {
            let was = std::mem::replace(&mut self.goal, goal);
            // Who is stepping forward again does so to the end before he waits.
            if self.name != "recover" || !matches!(goal, "aim" | "stand" | "wounded") {
                self.go_over(was, all);
                // A round that ended in this picture was one of what he has left.
                rounds = 0;
            }
        } else if is_other_way && all.of(self.now.movement).is_round {
            self.start(if all.find(self.name).is_some() { self.name } else { self.goal }, all);
            self.passes = self.passes.min(1.0 / CHANGES_HANDS);
        }
        if fired && matches!(self.goal, "strike" | "strike_b") {
            self.start(self.goal, all);
        } else if fired && self.goal == "aim" {
            let second = doing.states & (USING_WEAPON_B | USING_WEAPON_C) != 0 && all.find("fire_b").is_some();
            let is_back = self.is_thrown_back() || self.name == "recover" && self.now.second < STILL_BACK;
            let name = match () {
                _ if second => "fire_b",
                _ if !is_back => "fire",
                _ => self.further_shot(all),
            };
            if name != self.name || !self.sprays(all) {
                self.start(name, all);
            }
        } else if self.sprays(all) {
            if self.since_shot > SPRAYS_ON {
                self.start("aim", all);
            }
        } else if self.is_thrown_back() && self.since_shot > BRACES_ON && self.name != "hurt_brace" {
            self.start("recover", all);
        } else if rounds > 0 && self.is_thrown_back() {
            if self.name != "brace" {
                self.start("brace", all);
            }
        } else if rounds > 0 {
            let is_round = all.of(self.now.movement).is_round;
            if self.name == "recover" {
                self.go_over("aim", all);
            } else if self.name != self.goal {
                self.start_anew(all);
            } else if is_round {
                let waits = self.goal == "stand" && self.random() < 0.3;
                let idle = waits.then(|| IDLE[(self.random() * IDLE.len() as f32) as usize % IDLE.len()]).filter(|idle| all.find(idle).is_some());
                if let Some(idle) = idle {
                    self.start(idle, all);
                } else if Self::takes_turns(self.goal, all) {
                    self.start_anew(all);
                }
            }
        }
        if self.goal == "stand" && self.since_shot > self.loads_after && !matches!(self.name, "load" | "touch_down" | "recover" | "hurt") {
            self.loads_after = f32::INFINITY;
            if all.find("load").is_some() {
                self.start("load", all);
            }
        }
        if is_hit && self.since_flinch > FLINCHES_AGAIN && flinches(doing) {
            if let Some(name) = self.flinch(all) {
                self.since_flinch = 0.0;
                self.start(name, all);
            }
        }
        self.set_pace(doing, all);
    }

    /// He is dying, and that happens once: the game says so, or he has nothing but a way to stand that comes to an end (the poisoned, for whom the game has no such word).
    pub fn dies(&self, all: &impl Repertoire) -> bool {
        self.states & DYING != 0 || self.name == "stand" && !all.of(self.now.movement).is_round
    }

    pub fn has_just_shot(&self) -> bool {
        self.since_shot == 0.0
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
                // He comes down first, and lies where he is set down.
                _ if is(PARACHUTING) => has(HANGS).unwrap_or("hang"),
                _ if is(FREEFALL) => "free_fall",
                "crash" => "crash",
                HANGS | LANDED if has(LANDED).is_some() => LANDED,
                begun if begun == AT_WORK || DEATHS.iter().flatten().any(|&death| death == begun) => begun,
                _ if has(AT_WORK).is_some() && self.is_at_work(all) => AT_WORK,
                _ => {
                    let chosen = if is(SPLATTED) { 1 } else { (doing.number.wrapping_mul(0x9e37_79b9) >> 16) as usize % 3 };
                    let [death, low] = DEATHS[chosen];
                    has(low).filter(|_| self.carries(all) == Some(Carries::Low)).unwrap_or(death)
                }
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
        } else if is(GIVES_UP) {
            has("give_up")
        } else {
            None
        };
        if let Some(name) = special {
            return name;
        }
        if goes {
            if self.since_shot < SPRAYS_ON && has("walk_fire").is_some() {
                return "walk_fire";
            }
            if is(PANICKING) && has("panic").is_some() {
                return "panic";
            }
            if is(CARRYING) && has("carry").is_some() {
                return "carry";
            }
            if is(ATTACKING) && has("charge").is_some() {
                return "charge";
            }
            if is(MARCHES) && has("march").is_some() {
                return "march";
            }
            let runs = doing.speed > RUNS[(self.goal == "run") as usize] || self.together && self.slow < SLOW_FOR && !is(REALLYDAMAGED);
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

    /// How he flinches from where he stands. None: he does something that nothing may break off, or he is still on his way to where he wants to stand.
    fn flinch(&self, all: &impl Repertoire) -> Option<&'static str> {
        let is_shot = self.name == "fire" || FURTHER.contains(&self.name);
        let is_over = self.now.second > SHOT_IS_OVER * all.of(self.now.movement).seconds && !self.has_empty_launcher(all);
        let name = match self.name {
            _ if self.over < 1.0 || self.sprays(all) => return None,
            "stand" | "wounded" => "hurt",
            "aim" => "hurt_aim",
            "brace" => "hurt_brace",
            _ if is_shot && is_over => {
                if self.braces {
                    "hurt_brace"
                } else {
                    "hurt_aim"
                }
            }
            _ => return None,
        };
        all.find(name).map(|_| name)
    }

    /// He stands a step back, where a shot has thrown him, or is on his way there.
    fn is_thrown_back(&self) -> bool {
        self.braces && (matches!(self.name, "fire" | "brace" | "hurt_brace") || FURTHER.contains(&self.name))
    }

    /// He is in the middle of a shot that has no end: his `fire` is a round.
    fn sprays(&self, all: &impl Repertoire) -> bool {
        self.name == "fire" && all.of(self.now.movement).is_round
    }

    /// One of those that he has, and never the same one twice running: then a row of shots is no loop.
    fn further_shot(&mut self, all: &impl Repertoire) -> &'static str {
        let others = FURTHER.map(|name| (name != self.name && all.find(name).is_some()).then_some(name));
        let count = others.iter().flatten().count();
        let chosen = (self.random() * count as f32) as usize;
        others.into_iter().flatten().nth(chosen).unwrap_or(FURTHER[0])
    }

    /// What he works at lies open before him: in the last quarter of `unpack`, as long as he is at the keys, and in the first quarter of `pack`.
    fn is_at_work(&self, all: &impl Repertoire) -> bool {
        let seconds = all.of(self.now.movement).seconds;
        match self.name {
            "busy" => true,
            "unpack" => self.now.second > 0.72 * seconds,
            "pack" => self.now.second < 0.28 * seconds,
            _ => false,
        }
    }

    /// Where he has his weapon now. None: somewhere else, in his hands, on the ground or in the air.
    fn carries(&self, all: &impl Repertoire) -> Option<Carries> {
        let is_first_half = self.now.second < 0.5 * all.of(self.now.movement).seconds;
        Some(match self.name {
            "walk" | "run" | "limp" => Carries::Low,
            "take_aim" | "halt" if is_first_half => Carries::Low,
            "set_off" | "dash_off" if !is_first_half => Carries::Low,
            "stand" | "wounded" | "hurt" | "hurt_aim" | "hurt_brace" | "helmet" | "raise" | "aim" | "lower" | "fire" | "brace" | "recover" | "take_aim"
            | "halt" | "set_off" | "dash_off" => Carries::High,
            name if FURTHER.contains(&name) => Carries::High,
            _ => return None,
        })
    }

    /// Begins what leads from one goal to the one that he has now, if there is a movement for it, and else the goal itself.
    fn go_over(&mut self, was: &str, all: &impl Repertoire) {
        let carries = self.carries(all);
        let is_low = carries == Some(Carries::Low);
        let first = match (was, self.goal) {
            ("free_fall", "hang") => "chute_opens",
            ("hang" | "chute_opens", "stand") => "touch_down",
            (_, "flail") => "blown_up",
            // What he carries low he brings up to his eye, and from one stance to the other he sets one foot and then the other. A shot waits for none of it.
            ("run" | "walk" | "limp" | "stand" | "wounded", "aim") => {
                if is_low {
                    "take_aim"
                } else {
                    "raise"
                }
            }
            ("run" | "walk" | "limp" | "aim", "stand" | "wounded") if is_low => "halt",
            ("aim", "stand" | "wounded") => "lower",
            (_, "give_up") => "surrender",
            (_, "walk" | "limp") if carries == Some(Carries::High) => "set_off",
            (_, "run") if carries == Some(Carries::High) => "dash_off",
            (_, goal) => goal,
        };
        self.start(if all.find(first).is_some() { first } else { self.goal }, all);
    }

    /// Whether the mouth of a launcher is empty now. Who flies through the air does not load.
    fn has_empty_launcher(&self, all: &impl Repertoire) -> bool {
        match self.name {
            "fire" if !self.braces => true,
            "fire" | "fire_on" | "fire_on_2" | "fire_on_3" => self.now.second < NEXT_ROCKET,
            "reload" => self.now.second < LOADED * all.of(self.now.movement).seconds,
            "blown_up" | "flail" => self.is_empty,
            _ => false,
        }
    }

    /// He has more than one kind of this, and they take turns.
    fn takes_turns(name: &str, all: &impl Repertoire) -> bool {
        TURNS.contains(&name) && all.find(&format!("{name}_2")).is_some()
    }

    /// Begins the goal behind something that ends where the goal begins.
    fn start_anew(&mut self, all: &impl Repertoire) {
        self.start(self.goal, all);
        if Self::takes_turns(self.goal, all) {
            self.now.second = 0.0;
        }
    }

    /// The movement of this name. Who falls has one of its kinds by chance, so that three who fall side by side do not lie there as one man three times, and no rocket if he has just fired it. So has who stands, flees, sets off or cheers, and never the same one twice running.
    fn kind_of(&mut self, name: &str, all: &impl Repertoire) -> Option<usize> {
        let falls = name.starts_with("die_") || matches!(name, "blown_up" | "flail" | "crash");
        if !falls && !TURNS.contains(&name) && !KINDS_OF_WAY.contains(&name) {
            return all.find(name);
        }
        let mut kinds: Vec<String> = KINDS.iter().map(|kind| format!("{name}{kind}")).filter(|name| all.find(name).is_some()).collect();
        if !falls && kinds.len() < 2 {
            return all.find(name);
        }
        if !falls && self.name == name {
            kinds.retain(|kind| all.find(kind) != Some(self.now.movement));
        }
        let chosen = kinds.get((self.random() * kinds.len() as f32) as usize)?;
        all.find(&format!("{chosen}_empty")).filter(|_| self.is_empty).or_else(|| all.find(chosen))
    }

    fn start(&mut self, name: &'static str, all: &impl Repertoire) {
        self.is_empty = self.has_empty_launcher(all);
        let Some(movement) = self.kind_of(name, all).or_else(|| all.find("stand")) else { return };
        let was = self.now;
        // Two can be mixed and not three: of a passing that has hardly begun the older one goes on.
        if self.over >= 0.5 {
            self.before = self.now;
        }
        let Movement { seconds, way, is_round } = all.of(movement);
        // Who begins to walk while he runs goes on with the same foot.
        let going = [was, self.before].into_iter().find(|part| all.of(part.movement).way > 0.0);
        let takes_turns = Self::takes_turns(name, all);
        let second = match going {
            _ if takes_turns => self.random() * seconds,
            _ if way <= 0.0 => 0.0,
            _ if name == "march" => self.beat(seconds),
            Some(part) => part.second / all.of(part.movement).seconds * seconds,
            None if is_round => self.random() * seconds,
            None => 0.0,
        };
        let sprays = self.sprays(all);
        let is_still = self.is_thrown_back() || self.braces && self.name == "aim" && self.over >= 1.0;
        self.over = 0.0;
        self.over_pace = 0.0;
        self.passes = 1.0
            / match (self.name, name) {
                // What he sprays with is long, and points far to the side just then.
                ("fire", "aim") if sprays => 0.45,
                ("walk_fire", _) | (_, "walk_fire") => 0.3,
                // It begins where he stands, and its largest step is the first: nothing may soften that.
                (_, "fire" | "fire_on" | "fire_on_2" | "fire_on_3") if is_still => 0.03,
                (_, "fire" | "fire_on" | "fire_on_2" | "fire_on_3" | "fire_b" | "strike" | "strike_b" | "blown_up") => 0.06,
                ("fire" | "fire_on" | "fire_on_2" | "fire_on_3" | "hurt_brace", "brace") => 0.1,
                // A blow is there at once too.
                (_, "hurt" | "hurt_aim" | "hurt_brace") => 0.04,
                // An order takes him out of it: his foot has a long way.
                _ if self.is_thrown_back() || self.name == "recover" => 0.2,
                (_, "set_off" | "dash_off") => 0.15,
                // His arms come down from the lines.
                (_, HANGS) => 0.3,
                // Both arms have to go up, or come down.
                (_, "charge") | ("charge", "run" | "walk" | "stand") => 0.2,
                // Out of the quiet into the step, and out of it again
                (_, "march") | ("march", "stand") => 0.2,
                // Each has a beat of its own.
                ("walk", "run") | ("run", "walk") if self.together => 0.2,
                ("hang", "surrender") | ("give_up", _) => 0.3,
                ("crash", "stand") => 0.5,
                // He comes into the middle of what he does there.
                _ if takes_turns => 0.35,
                ("stand" | "aim", "aim" | "stand") | (_, "load") => 0.2,
                _ => 0.1,
            };
        self.name = name;
        self.now = Part { movement, second, pace: 1.0, stride: 1.0 };
    }

    /// Feet do not slide, and what the logic gives a time for takes that long.
    fn set_pace(&mut self, doing: &Doing, all: &impl Repertoire) {
        let Movement { seconds, way, is_round } = all.of(self.now.movement);
        if let Some(&(_, steps)) = STEPS.iter().find(|(name, _)| self.together && *name == self.name).filter(|_| way > 0.0) {
            // A round is two steps.
            let (round, all) = (120.0 / steps as f32, (self.clock as u64 * steps as u64 % 120_000) as f32 / 120_000.0);
            self.now =
                Part { second: (all - doing.behind / 2.0).rem_euclid(1.0) * seconds, pace: seconds / round, stride: doing.speed * round / way, ..self.now };
            return;
        }
        self.now.pace = if self.name == "climb" {
            (doing.states & MOVING != 0) as u32 as f32
        } else if way > 0.0 {
            let pace = if doing.speed > 0.0 { doing.speed * seconds / way } else { 1.0 };
            if self.name == "march" { pace + self.out_of_step(seconds).clamp(-CATCHES_UP, CATCHES_UP) } else { pace }
        } else if doing.lasts > 0.0 && !is_round && self.name == self.goal && !self.goal.starts_with("die_") {
            seconds / doing.lasts
        } else if self.name == "stand" {
            0.9 + 0.2 * (doing.number.wrapping_mul(0x9e37_79b9) >> 24) as f32 / 255.0
        } else {
            1.0
        };
    }

    /// Where in this round all are who do it in step
    fn beat(&self, seconds: f32) -> f32 {
        (self.clock as f64 / 1000.0 % seconds as f64) as f32
    }
    /// So many seconds he is behind them. Below 0: ahead.
    fn out_of_step(&self, seconds: f32) -> f32 {
        let behind = self.beat(seconds) - self.now.second;
        behind - (behind / seconds).round() * seconds
    }

    /// From 0 to 1
    fn random(&mut self) -> f32 {
        self.chance ^= self.chance << 13;
        self.chance ^= self.chance >> 17;
        self.chance ^= self.chance << 5;
        (self.chance >> 8) as f32 / (1 << 24) as f32
    }
}

/// Whether this blow makes him flinch. It hangs on him and on the blow alone: men who stand side by side and are hit by one blast do not do the same, and what else he does by chance stays as it is.
fn flinches(doing: &Doing) -> bool {
    let chance = doing.number.wrapping_add(doing.hit as u32 * 0x2f35).wrapping_mul(0x9e37_79b9) >> 8;
    (chance as f32) < FLINCHES * (1 << 24) as f32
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

    /// Whose shot throws him about, and who carries his weapon low while he runs
    const THROWN: Man = Man(&[
        ("take_aim", 0.5, false, 0.0),
        ("stand", 5.0, true, 0.0),
        ("run", 0.7333, true, 16.0),
        ("aim", 4.0, true, 0.0),
        ("fire", 0.8, false, 0.0),
        ("brace", 4.0, true, 0.0),
        ("fire_on", 0.8, false, 0.0),
        ("fire_on_2", 0.8, false, 0.0),
        ("fire_on_3", 0.8, false, 0.0),
        ("raise", 0.6, false, 0.0),
        ("lower", 0.9, false, 0.0),
        ("recover", 1.2, false, 0.0),
        ("load", 3.0, false, 0.0),
        ("die_back", 2.3, false, 0.0),
        ("die_front", 2.6, false, 0.0),
        ("die_spin", 2.4, false, 0.0),
    ]);
    /// Who has it on his shoulder while he stands, and slung low while he goes
    const SLUNG: Man = Man(&[
        ("stand", 5.0, true, 0.0),
        ("walk", 1.1, true, 11.5),
        ("run", 0.7333, true, 16.0),
        ("aim", 4.0, true, 0.0),
        ("raise", 0.6, false, 0.0),
        ("take_aim", 0.5, false, 0.0),
        ("halt", 0.9, false, 0.0),
        ("set_off", 0.8667, false, 9.06),
        ("dash_off", 0.6667, false, 14.5),
        ("load", 6.0, false, 0.0),
        ("die_back", 2.3, false, 0.0),
        ("die_front", 2.6, false, 0.0),
        ("die_spin", 2.4, false, 0.0),
        ("die_back_low", 2.3, false, 0.0),
        ("die_front_low", 2.6, false, 0.0),
        ("die_spin_low", 2.4, false, 0.0),
    ]);
    fn goes(playing: &mut Playing, doing: Doing, frames: u32) -> Vec<&'static str> {
        let mut names = vec![playing.name];
        for _ in 0..frames {
            playing.go_on(&doing, &SLUNG, STEP);
            if *names.last().unwrap() != playing.name {
                names.push(playing.name);
            }
        }
        names
    }

    #[test]
    fn who_comes_into_sight_on_his_way_is_running_from_the_first_picture_on() {
        for man in [&SOLDIER, &SLUNG] {
            // How fast he goes is known from his second frame on.
            let doing = Doing { states: MOVING, number: 3, ..Doing::default() };
            let mut playing = Playing::begin(&doing, man);
            for _ in 0..30 {
                assert_eq!((man.0[playing.now.movement].0, playing.over), ("run", 1.0));
                playing.go_on(&Doing { speed: 20.0, ..doing }, man, STEP);
            }
        }
    }

    #[test]
    fn from_standing_to_going_and_back_the_weapon_has_a_movement_of_its_own() {
        let still = Doing { number: 5, ..Doing::default() };
        let at = |speed| Doing { states: MOVING, speed, ..still };
        let mut playing = Playing::begin(&still, &SLUNG);
        assert_eq!(goes(&mut playing, at(11.0), 60), ["stand", "set_off", "walk"]);
        assert_eq!(goes(&mut playing, still, 40), ["walk", "halt", "stand"]);
        // He walks for the first frames before he is fast, and his foot goes on.
        assert_eq!(goes(&mut playing, at(8.0), 3), ["stand", "set_off"]);
        let part = playing.now.second / 0.8667;
        assert_eq!(goes(&mut playing, at(20.0), 1), ["set_off", "dash_off"]);
        assert!((playing.now.second / 0.6667 - part).abs() < 0.04, "{} after {part}", playing.now.second / 0.6667);
        assert_eq!(goes(&mut playing, at(20.0), 40), ["dash_off", "run"]);
        assert_eq!(goes(&mut playing, Doing { states: ATTACKING, ..still }, 20), ["run", "take_aim", "aim"]);
        // It is still on his shoulder.
        assert_eq!(goes(&mut playing, at(20.0), 4), ["aim", "dash_off"]);
        assert_eq!(goes(&mut playing, Doing { states: ATTACKING, ..still }, 22), ["dash_off", "raise", "aim"]);
    }

    /// In one picture of his run in some twenty he stood there at once: a round of it ended in just the picture in which the order came, and that was counted for what had begun in its place.
    #[test]
    fn who_stops_or_aims_out_of_his_run_brakes_first_in_whatever_picture_the_order_comes() {
        let still = Doing { number: 5, ..Doing::default() };
        let runs = Doing { states: MOVING, speed: 20.0, ..still };
        for pictures in 40..90 {
            let running = || {
                let mut playing = Playing::begin(&still, &SLUNG);
                goes(&mut playing, runs, pictures);
                playing
            };
            assert_eq!(goes(&mut running(), still, 40), ["run", "halt", "stand"], "after {pictures} pictures");
            assert_eq!(goes(&mut running(), Doing { states: ATTACKING, ..still }, 20), ["run", "take_aim", "aim"], "after {pictures} pictures");
        }
    }

    /// A guard whom Jarmen Kell has shot before the film of a mission shows him stood there, rifle in hand, and fell a second later than in the original.
    #[test]
    fn who_is_dead_when_he_comes_into_sight_lies_there_already_and_who_dies_in_sight_falls() {
        for number in 0..50 {
            let dead = Doing { states: DYING, number, ..Doing::default() };
            let mut playing = Playing::begin(&dead, &SOLDIER);
            assert!(
                playing.name.starts_with("die_") && playing.now.second == SOLDIER.of(playing.now.movement).seconds,
                "{} at {}",
                playing.name,
                playing.now.second
            );
            let lies = playing.now.movement;
            (0..60).for_each(|_| playing.go_on(&dead, &SOLDIER, STEP));
            assert_eq!(playing.now.movement, lies, "and he goes on lying as he lay");

            let mut playing = Playing::begin(&Doing { states: 0, ..dead }, &SOLDIER);
            playing.go_on(&dead, &SOLDIER, STEP);
            assert!(playing.name.starts_with("die_") && playing.now.second < 0.1, "{} at {}", playing.name, playing.now.second);
        }
    }

    /// In the first picture of a blow ours still stood there, and who was thrown hung upright in the air: what he did before hid what had begun.
    #[test]
    fn the_first_picture_of_a_blow_shows_him_as_far_as_the_time_since_the_one_before_it() {
        const THROWN: Man = Man(&[("stand", 5.0, true, 0.0), ("die_front", 2.3, false, 0.0), ("blown_up", 0.2, false, 0.0), ("flail", 0.9333, true, 0.0)]);
        let first = |states: u32, step: f32| {
            let mut playing = Playing::begin(&Doing::default(), &THROWN);
            playing.go_on(&Doing::default(), &THROWN, STEP);
            playing.go_on(&Doing { states, ..Doing::default() }, &THROWN, step);
            playing
        };
        for step in [1.0 / 60.0, STEP, 0.1, 0.33, 0.6] {
            let shot = first(DYING | SPLATTED, step);
            assert!(shot.name == "die_front" && (shot.now.second - step).abs() < 1e-3, "{} at {} after {step} s", shot.name, shot.now.second);
            assert!(shot.over >= (step / 0.1).min(1.0) - 1e-3, "after {step} s he is {} on his way out of standing", shot.over);
            for states in [DYING | EXPLODED_FLAILING, STUNNED_FLAILING] {
                let thrown = first(states, step);
                assert_eq!(thrown.name, if step < 0.19 { "blown_up" } else { "flail" }, "after {step} s");
                assert!(thrown.over >= (step / 0.06).min(1.0) - 1e-3 || thrown.name == "flail", "after {step} s he is {} on his way up", thrown.over);
            }
        }
        let stands = first(0, 0.33);
        assert_eq!(stands.name, "stand", "and nobody else is hurried");
    }

    #[test]
    fn who_is_shot_below_his_parachute_hangs_dead_in_it_and_falls_in_a_heap_where_it_sets_him_down() {
        const IN_THE_AIR: Man = Man(&[
            ("stand", 5.0, true, 0.0),
            ("hang", 2.1, true, 0.0),
            ("touch_down", 2.0, false, 0.0),
            ("die_back", 2.2, false, 0.0),
            ("die_front", 2.3, false, 0.0),
            ("die_spin", 2.2, false, 0.0),
            ("hang_dead", 2.1, true, 0.0),
            ("die_landed", 1.9, false, 0.0),
        ]);
        for number in 0..20 {
            let hangs = Doing { states: PARACHUTING, number, ..Doing::default() };
            let mut playing = Playing::begin(&hangs, &IN_THE_AIR);
            let mut after = |states: u32, frames: u32| {
                (0..frames).for_each(|_| playing.go_on(&Doing { states, ..hangs }, &IN_THE_AIR, STEP));
                playing.name
            };
            assert_eq!(after(PARACHUTING, 30), "hang");
            assert_eq!(after(PARACHUTING | DYING, 90), "hang_dead");
            assert_eq!(after(DYING, 1), "die_landed");
            assert_eq!(after(DYING, 200), "die_landed", "and he does not fall once more");
        }
    }

    #[test]
    fn who_is_told_to_attack_charges_all_the_way_and_only_then() {
        const BOMBER: Man = Man(&[
            ("stand", 5.0, true, 0.0),
            ("run", 0.6667, true, 14.8),
            ("walk", 1.1, true, 11.5),
            ("charge", 0.6, true, 14.4),
            ("ready", 0.8, false, 0.0),
            ("die_back", 2.2, false, 0.0),
            ("die_front", 2.3, false, 0.0),
            ("die_spin", 2.2, false, 0.0),
        ]);
        let still = Doing { number: 9, ..Doing::default() };
        let goes = Doing { states: MOVING, speed: 20.0, ..still };
        let attacks = Doing { states: MOVING | ATTACKING, ..goes };
        for (man, its) in [(&BOMBER, "charge"), (&SOLDIER, "run")] {
            let mut playing = Playing::begin(&still, man);
            let mut after = |doing: Doing, seconds: f32| {
                for _ in 0..(seconds / STEP).round() as u32 {
                    playing.go_on(&doing, man, STEP);
                }
                (playing.name, playing.now.pace)
            };
            assert_eq!(after(goes, 0.5).0, "run");
            assert_eq!(after(attacks, 0.1).0, its);
            let (name, pace) = after(attacks, 2.0);
            let Movement { seconds, way, .. } = man.of(man.find(name).unwrap());
            assert!(name == its && (pace - 20.0 * seconds / way).abs() < 1e-4, "his feet do not slide: {pace}");
            // A slope or a crowd slows him down, and he charges on.
            assert_eq!(after(Doing { speed: 9.0, ..attacks }, 0.5).0, if its == "charge" { its } else { "walk" });
            assert_eq!(after(goes, 0.5).0, "run", "told to go elsewhere he lets his arms down");
            assert_eq!(after(attacks, 0.5).0, its);
            assert_eq!(after(still, 0.2).0, "stand");
        }
        let mut playing = Playing::begin(&attacks, &BOMBER);
        playing.go_on(&Doing { states: ATTACKING | PREATTACK, ..still }, &BOMBER, STEP);
        assert_eq!(playing.name, "ready");
    }

    /// Who goes on parade, and can give himself up
    const PARADER: Man = Man(&[
        ("stand", 5.0, true, 0.0),
        ("run", 0.7333, true, 16.0),
        ("walk", 1.1, true, 11.5),
        ("march", 1.1333, true, 11.34),
        ("surrender", 3.0, false, 0.0),
        ("give_up", 4.0, true, 0.0),
        ("die_back", 2.2, false, 0.0),
        ("die_front", 2.3, false, 0.0),
        ("die_spin", 2.2, false, 0.0),
    ]);

    #[test]
    fn all_who_march_set_down_the_same_foot_in_the_same_picture() {
        let seconds = PARADER.0[3].1;
        // Each comes at a time of his own, some out of the quiet and some already on their way, and each is held up once.
        let mut men: Vec<(u32, Option<Playing>)> = (0..40).map(|number| (number, None)).collect();
        for frame in 0..900_u32 {
            let clock = 7_000_000 + 33 * frame;
            let mut at = Vec::new();
            for (number, playing) in &mut men {
                let (comes, held) = (*number * 7 % 60, 300 + *number * 5);
                let still = Doing { number: *number, clock, ..Doing::default() };
                let speed = if (held..held + 20).contains(&frame) { 6.0 } else { 10.1 };
                let doing = if *number % 2 == 0 && frame < comes + 20 { still } else { Doing { states: MOVING | MARCHES, speed, ..still } };
                match playing {
                    _ if frame < comes => continue,
                    None => *playing = Some(Playing::begin(&doing, &PARADER)),
                    Some(playing) => playing.go_on(&doing, &PARADER, 0.033),
                }
                let playing = playing.as_ref().unwrap();
                assert_eq!(playing.name, if doing.states == 0 { "stand" } else { "march" });
                if playing.name == "march" {
                    at.push(playing.now.second);
                    let slides = (playing.now.pace - speed * seconds / 11.34).abs();
                    assert!(slides < 0.081 || playing.over_pace == 0.0 && playing.over == 1.0 && frame == comes, "nobody sees his feet slide: {slides}");
                }
            }
            if (100..300).contains(&frame) || frame > 700 {
                let apart = at
                    .iter()
                    .map(|second| (second - at[0]) - ((second - at[0]) / seconds).round() * seconds)
                    .fold(0.0, |most: f32, apart| most.max(apart.abs()));
                assert!(at.len() == 40 && apart < 0.034, "all in one step at {frame}: {apart} s apart");
            }
        }
    }

    #[test]
    fn a_kind_that_goes_together_sets_down_the_same_foot_whatever_each_ones_pace_and_no_foot_slides() {
        // Two kinds of unlike pace. Each sets off at a time of his own, some come into sight on their way, and each turns once, where he nearly stands for a moment, and climbs once.
        let mut men: Vec<(u32, Option<Playing>)> = (0..60).map(|number| (number, None)).collect();
        for frame in 0..400_u32 {
            let clock = 70_000_000 + 33 * frame;
            for (number, playing) in &mut men {
                let (sets_off, turns, climbs) = (*number * 7 % 60, 100 + *number, 200 + *number * 3);
                let full = if *number % 2 == 0 { 25.25 } else { 20.2 + 0.1 * *number as f32 };
                let speed = match frame {
                    _ if frame < sets_off => 0.0,
                    _ if (turns..turns + 7).contains(&frame) => 6.0,
                    _ if (climbs..climbs + 40).contains(&frame) => 0.7 * full,
                    _ => full.min(3.4 * (frame - sets_off + 1) as f32),
                };
                let behind = if *number == 31 { 0.5 } else { 0.0 };
                let doing = Doing { states: if speed > 0.0 { MOVING } else { 0 }, speed, number: *number, clock, together: true, behind, ..Doing::default() };
                match playing {
                    _ if *number % 5 == 0 && frame < sets_off + 10 => continue,
                    None => *playing = Some(Playing::begin(&doing, &SOLDIER)),
                    Some(playing) => playing.go_on(&doing, &SOLDIER, 0.033),
                }
                let playing = playing.as_ref().unwrap();
                assert_eq!(playing.name, if speed == 0.0 { "stand" } else { "run" }, "{number} at {frame}");
                if speed > 0.0 {
                    let Movement { seconds, way, .. } = SOLDIER.of(playing.now.movement);
                    let (is, all) = (playing.now.second / seconds, (clock as f64 / 1000.0 * 1.5 % 1.0) as f32);
                    let apart = (all - is - behind / 2.0).rem_euclid(1.0);
                    assert!(apart.min(1.0 - apart) < 1e-3, "{number} at {frame}: {is} of a round, and the beat is at {all}");
                    assert!((playing.now.pace / seconds * playing.now.stride * way - speed).abs() < 1e-3, "his feet do not slide");
                }
            }
        }
    }

    #[test]
    fn who_goes_together_walks_when_he_stays_slow_and_all_who_walk_have_one_beat_too() {
        let mut men = [(10.1, 0), (12.0, 9)].map(|(speed, late)| {
            let doing = Doing { states: MOVING, speed, number: late, together: true, ..Doing::default() };
            (Playing::begin(&Doing { states: 0, speed: 0.0, ..doing }, &SOLDIER), doing, late)
        });
        for frame in 0..60 {
            for (playing, doing, late) in &mut men {
                playing.go_on(&Doing { states: if frame < *late { 0 } else { MOVING }, clock: 33 * frame, ..*doing }, &SOLDIER, 0.033);
            }
        }
        let [a, b] = men.map(|(playing, ..)| (playing.name, playing.now.second));
        assert!(a == b && a.0 == "walk", "{a:?} and {b:?}");
    }

    #[test]
    fn who_is_not_on_parade_goes_as_ever_and_who_has_no_march_walks() {
        for (man, states, its) in [(&PARADER, MOVING, "walk"), (&SOLDIER, MOVING | MARCHES, "walk"), (&PARADER, MOVING | MARCHES, "march")] {
            let doing = Doing { states, speed: 10.0, number: 3, clock: 5000, ..Doing::default() };
            let mut playing = Playing::begin(&doing, man);
            (0..30).for_each(|_| playing.go_on(&doing, man, STEP));
            assert_eq!(playing.name, its);
            // The bomb goes off.
            playing.go_on(&Doing { states: MOVING, speed: 20.0, ..doing }, man, STEP);
            assert_eq!(playing.name, "run");
            playing.go_on(&Doing { states: DYING, speed: 0.0, ..doing }, man, STEP);
            assert!(playing.name.starts_with("die_"));
        }
    }

    #[test]
    fn who_gives_himself_up_lays_down_his_gun_and_then_kneels_until_he_is_told_otherwise() {
        let still = Doing { number: 3, ..Doing::default() };
        for (man, its) in [(&PARADER, ["stand", "surrender", "give_up"]), (&SOLDIER, ["stand"; 3])] {
            let mut playing = Playing::begin(&still, man);
            let all = [0, 2, 20].map(|seconds| {
                (0..seconds * 30).for_each(|_| playing.go_on(&Doing { states: GIVES_UP, ..still }, man, STEP));
                playing.name
            });
            assert_eq!(all, its);
            playing.go_on(&Doing { states: MOVING, speed: 20.0, ..still }, man, STEP);
            assert_eq!(playing.name, "run");
        }
    }

    #[test]
    fn who_is_shot_at_the_keys_falls_over_them() {
        const AT_THE_KEYS: Man = Man(&[
            ("stand", 5.6, true, 0.0),
            ("unpack", 4.0, false, 0.0),
            ("busy", 4.8, true, 0.0),
            ("pack", 4.0, false, 0.0),
            ("die_back", 4.2, false, 0.0),
            ("die_front", 4.3, false, 0.0),
            ("die_spin", 4.0, false, 0.0),
            ("die_at_work", 3.4, false, 0.0),
        ]);
        for number in 0..40 {
            for (states, seconds, is_open) in
                [(0, 1.0, false), (UNPACKING, 1.0, false), (UNPACKING, 3.5, true), (FIRING, 1.0, true), (PACKING, 0.5, true), (PACKING, 3.0, false)]
            {
                let doing = Doing { states, number, ..Doing::default() };
                let mut playing = Playing::begin(&doing, &AT_THE_KEYS);
                for _ in 0..(seconds / STEP) as u32 {
                    playing.go_on(&doing, &AT_THE_KEYS, STEP);
                }
                let before = playing.name;
                for _ in 0..30 {
                    playing.go_on(&Doing { states: DYING, ..doing }, &AT_THE_KEYS, STEP);
                    assert!(playing.name.starts_with("die_") && (playing.name == AT_WORK) == is_open, "{before} for {seconds} s, then {}", playing.name);
                }
            }
        }
    }

    #[test]
    fn who_dies_while_he_carries_it_low_does_not_lift_it_first() {
        for number in 0..40 {
            let run = Doing { states: MOVING, speed: 20.0, number, ..Doing::default() };
            for (before, is_low) in [
                (run, true),
                (Doing { states: MOVING, speed: 10.0, ..run }, true),
                (Doing { states: 0, speed: 0.0, ..run }, false),
                (Doing { states: ATTACKING, speed: 0.0, ..run }, false),
            ] {
                let mut playing = Playing::begin(&before, &SLUNG);
                let names = goes(&mut playing, Doing { states: DYING, speed: 0.0, ..run }, 120);
                assert!(names.len() == 2 && names[1].starts_with("die_") && names[1].ends_with("_low") == is_low, "once, and from where he has it: {names:?}");
            }
        }
    }

    /// So many shots, `every` seconds one behind the other. What he does, each thing once; all further shots count as one.
    fn shots(playing: &mut Playing, doing: &mut Doing, count: u32, every: f32) -> Vec<&'static str> {
        let mut names = vec![playing.name];
        for _ in 0..count {
            doing.shots = doing.shots.wrapping_add(1);
            for frame in 0..(every / STEP).round() as u32 {
                playing.go_on(doing, &THROWN, STEP);
                let name = if FURTHER.contains(&playing.name) { "fire_on" } else { playing.name };
                if *names.last().unwrap() != name || frame == 0 {
                    names.push(name);
                }
            }
        }
        names
    }
    fn aiming(number: u32) -> (Playing, Doing) {
        let doing = Doing { states: ATTACKING, number, ..Doing::default() };
        (Playing::begin(&doing, &THROWN), doing)
    }

    #[test]
    fn a_shot_throws_him_back_the_next_ones_hit_him_there_and_behind_the_last_he_steps_forward() {
        let (mut playing, mut doing) = aiming(7);
        assert_eq!(shots(&mut playing, &mut doing, 3, 1.0), ["aim", "fire", "brace", "fire_on", "brace", "fire_on", "brace"]);
        doing.states = 0;
        let mut names = vec![playing.name];
        for _ in 0..90 {
            playing.go_on(&doing, &THROWN, STEP);
            if *names.last().unwrap() != playing.name {
                names.push(playing.name);
            }
        }
        assert_eq!(names, ["brace", "recover", "lower", "stand"], "the step forward is not broken off by waiting");
    }

    #[test]
    fn with_a_shot_each_half_second_each_is_seen_from_its_beginning() {
        let (mut playing, mut doing) = aiming(3);
        assert_eq!(shots(&mut playing, &mut doing, 1, 0.5), ["aim", "fire"]);
        let (mut kinds, mut was) = (std::collections::BTreeSet::new(), "");
        for _ in 0..12 {
            doing.shots += 1;
            playing.go_on(&doing, &THROWN, STEP);
            assert!(FURTHER.contains(&playing.name) && playing.now.second == 0.0);
            assert_ne!(playing.name, was, "never the same one twice running");
            was = playing.name;
            kinds.insert(was);
            playing.go_on(&doing, &THROWN, STEP);
            assert!(playing.over == 1.0 && playing.now.second > 0.0, "the first picture of the shot is not softened: {}", playing.over);
            (0..13).for_each(|_| playing.go_on(&doing, &THROWN, STEP));
        }
        assert_eq!(kinds.len(), 3, "all take turns");
    }

    #[test]
    fn an_order_and_death_break_off_all_that_a_shot_does_to_him_at_any_moment() {
        for order in [Doing { states: MOVING, speed: 20.0, ..Doing::default() }, Doing { states: DYING, ..Doing::default() }] {
            for frames in 1..90 {
                let (mut playing, mut doing) = aiming(frames);
                shots(&mut playing, &mut doing, 2, 1.0);
                (0..frames).for_each(|_| playing.go_on(&doing, &THROWN, STEP));
                let was = playing.name;
                playing.go_on(&Doing { shots: doing.shots, number: frames, ..order }, &THROWN, STEP);
                assert!(playing.name == "run" || playing.name.starts_with("die_"), "{was} goes on: {}", playing.name);
                let passing = 1.0 / playing.passes;
                assert!(playing.over < 0.5 && (0.09..0.31).contains(&passing), "{was}: {passing}");
            }
        }
    }

    #[test]
    fn a_shot_finds_him_where_his_foot_is() {
        for (after, name) in [(1.4, "fire_on"), (2.0, "fire"), (3.5, "fire")] {
            let (mut playing, mut doing) = aiming(5);
            shots(&mut playing, &mut doing, 1, after);
            assert_eq!(shots(&mut playing, &mut doing, 1, 0.1)[1], name, "{after} seconds after the one before");
        }
    }

    #[test]
    fn he_brings_it_up_before_he_aims_and_a_shot_does_not_wait_for_that() {
        let run = Doing { states: MOVING, speed: 20.0, number: 8, ..Doing::default() };
        let stand = Doing { states: 0, speed: 0.0, ..run };
        for (run, shot_after, expected) in [
            (run, None, ["run", "take_aim", "aim"]),
            (run, Some(5), ["run", "take_aim", "fire"]),
            (stand, None, ["stand", "raise", "aim"]),
            (stand, Some(3), ["stand", "raise", "fire"]),
        ] {
            let mut playing = Playing::begin(&run, &THROWN);
            let mut names = vec![playing.name];
            for frame in 0..20 {
                playing.go_on(&Doing { states: ATTACKING, speed: 0.0, shots: shot_after.is_some_and(|after| frame >= after) as u8, ..run }, &THROWN, STEP);
                if *names.last().unwrap() != playing.name {
                    names.push(playing.name);
                }
            }
            assert_eq!(names, expected);
        }
    }

    /// Who folds down his night vision with the first steps: three kinds of it, each on another foot
    const BY_NIGHT: Man = Man(&[
        ("stand", 5.0, true, 0.0),
        ("run", 0.7333, true, 16.0),
        ("dash_off", 0.6667, false, 14.5),
        ("dash_off_2", 1.1667, false, 25.5),
        ("dash_off_3", 0.9, false, 19.6),
    ]);

    #[test]
    fn who_set_off_together_by_one_order_do_not_run_in_step() {
        let run = Doing { states: MOVING, speed: 16.0 / 0.7333, ..Doing::default() };
        let feet = (0..30).map(|number| {
            let mut playing = Playing::begin(&Doing { states: 0, speed: 0.0, number, ..run }, &BY_NIGHT);
            (0..60).for_each(|_| playing.go_on(&Doing { number, ..run }, &BY_NIGHT, STEP));
            assert_eq!(playing.name, "run");
            (playing.now.second * 10.0).round() as u32
        });
        let mut squad = std::collections::BTreeMap::new();
        feet.for_each(|second| *squad.entry(second).or_insert(0) += 1);
        assert!(squad.values().filter(|&&men| men > 4).count() == 3, "{squad:?}");
    }

    #[test]
    fn who_has_no_brace_passes_over_into_his_shot_as_ever() {
        let doing = Doing { states: ATTACKING, number: 7, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        play(&mut playing, Doing { shots: 1, ..doing }, STEP);
        assert_eq!((playing.name, playing.passes), ("fire", 1.0 / 0.06));
        assert_eq!(play(&mut playing, Doing { shots: 1, ..doing }, 2.5), ["fire", "aim"]);
    }

    #[test]
    fn what_he_has_passed_over_from_does_not_come_back_between_two_frames() {
        let doing = Doing { states: MOVING, speed: 20.0, number: 3, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        let still = Doing { states: 0, speed: 0.0, ..doing };
        let mut was = 0.0;
        playing.go_on(&still, &SOLDIER, STEP);
        assert_eq!((playing.name, playing.over, playing.over_pace), ("stand", 0.0, 0.0));
        for _ in 0..30 {
            playing.go_on(&still, &SOLDIER, STEP);
            // The first picture behind a frame shows what the last one before it has shown.
            assert!((playing.over - playing.over_pace * STEP - was).abs() < 1e-6, "{} by {} after {was}", playing.over, playing.over_pace);
            was = playing.over;
        }
        assert_eq!((playing.over, playing.over_pace), (1.0, 0.0));
    }

    /// Who sprays: his `fire` is a round.
    const SPRAYER: Man = Man(&[
        ("stand", 5.0, true, 0.0),
        ("run", 0.7333, true, 16.0),
        ("walk", 1.1, true, 11.5),
        ("aim", 4.0, true, 0.0),
        ("fire", 4.4, true, 0.0),
        ("walk_fire", 4.4, true, 54.0),
        ("hurt_aim", 0.3333, false, 0.0),
    ]);

    /// A shot in every second frame for so many frames, and what he did last
    fn spray(playing: &mut Playing, doing: &mut Doing, frames: u32) {
        for frame in 0..frames {
            doing.shots = doing.shots.wrapping_add((frame % 2 == 0) as u8);
            doing.states = doing.states & !(FIRING | ATTACKING) | if frame % 2 == 0 { FIRING } else { 0 };
            playing.go_on(doing, &SPRAYER, STEP);
        }
    }

    #[test]
    fn who_sprays_goes_on_from_shot_to_shot_and_ends_when_no_more_come() {
        let mut doing = Doing { number: 3, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SPRAYER);
        spray(&mut playing, &mut doing, 60);
        assert_eq!(playing.name, "fire");
        assert!((1.8..2.1).contains(&playing.now.second), "no shot begins it anew: {}", playing.now.second);
        spray(&mut playing, &mut doing, 90);
        assert_eq!(playing.name, "fire");
        assert!(playing.now.second < 0.8, "and it is a round: {}", playing.now.second);
        doing.states = 0;
        let mut names = vec![playing.name];
        for _ in 0..90 {
            playing.go_on(&doing, &SPRAYER, STEP);
            if *names.last().unwrap() != playing.name {
                names.push(playing.name);
            }
        }
        assert_eq!(names, ["fire", "aim", "stand"]);
    }

    #[test]
    fn no_blow_breaks_off_what_he_sprays() {
        for number in 0..40 {
            let mut doing = Doing { number, ..Doing::default() };
            let mut playing = Playing::begin(&doing, &SPRAYER);
            for _ in 0..12 {
                spray(&mut playing, &mut doing, 20);
                assert_eq!(playing.name, "fire");
                doing.hit += 1;
            }
        }
    }

    #[test]
    fn who_sprays_while_he_goes_does_both() {
        let mut doing = Doing { states: MOVING, speed: 20.0, number: 3, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SPRAYER);
        assert_eq!(playing.name, "run");
        spray(&mut playing, &mut doing, 30);
        assert_eq!(playing.name, "walk_fire");
        assert!((playing.now.pace * 54.0 / 4.4 - 20.0).abs() < 0.01, "his feet do not slide: {}", playing.now.pace);
        doing.states = MOVING;
        for _ in 0..15 {
            playing.go_on(&doing, &SPRAYER, STEP);
        }
        assert_eq!(playing.name, "run");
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
    fn who_is_shot_below_his_parachute_falls_down_on_the_ground_and_not_in_the_air() {
        let doing = Doing { states: PARACHUTING, number: 5, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &SOLDIER);
        assert_eq!(play(&mut playing, Doing { states: PARACHUTING | DYING, ..doing }, 2.0), ["hang"]);
        let names = play(&mut playing, Doing { states: DYING, ..doing }, 9.0);
        assert!(names.len() == 2 && names[1].starts_with("die_"), "{names:?}");
    }

    /// Who fires a launcher, with more than one way to fall
    const LAUNCHER: Man = Man(&[
        ("stand", 5.0, true, 0.0),
        ("aim", 4.0, true, 0.0),
        ("fire", 1.0, false, 0.0),
        ("brace", 4.0, true, 0.0),
        ("fire_on", 1.0, false, 0.0),
        ("recover", 2.4, false, 0.0),
        ("flail", 0.9333, true, 0.0),
        ("flail_empty", 0.9333, true, 0.0),
        ("die_back", 2.2, false, 0.0),
        ("die_back_2", 2.2, false, 0.0),
        ("die_back_3", 2.2, false, 0.0),
        ("die_front", 2.3, false, 0.0),
        ("die_spin", 2.2, false, 0.0),
        ("crash", 1.4, false, 0.0),
        ("crash_2", 1.4, false, 0.0),
        ("die_back_empty", 2.2, false, 0.0),
        ("die_back_2_empty", 2.2, false, 0.0),
        ("die_back_3_empty", 2.2, false, 0.0),
        ("die_front_empty", 2.3, false, 0.0),
        ("die_spin_empty", 2.2, false, 0.0),
        ("crash_empty", 1.4, false, 0.0),
        ("crash_2_empty", 1.4, false, 0.0),
    ]);
    fn frames(playing: &mut Playing, doing: &Doing, count: u32) -> Vec<&'static str> {
        (0..count)
            .map(|_| {
                playing.go_on(doing, &LAUNCHER, STEP);
                LAUNCHER.0[playing.now.movement].0
            })
            .collect()
    }

    #[test]
    fn who_falls_on_his_back_does_not_always_lie_in_the_same_way_and_stays_as_he_lies() {
        let mut seen = std::collections::BTreeMap::new();
        for number in 0..90 {
            let doing = Doing { number, ..Doing::default() };
            let mut playing = Playing::begin(&doing, &LAUNCHER);
            let falls = frames(&mut playing, &Doing { states: DYING, ..doing }, 200);
            assert!(falls.iter().all(|name| name == &falls[0]), "one death, to its end: {falls:?}");
            *seen.entry(falls[0]).or_insert(0) += 1;
        }
        assert!(["die_back", "die_back_2", "die_back_3"].iter().all(|name| seen.get(name).is_some_and(|&times| times >= 4)), "{seen:?}");
        assert!(seen.keys().all(|name| !name.ends_with("_empty")), "he has not fired: {seen:?}");
    }

    #[test]
    fn who_is_hit_while_his_launcher_is_empty_falls_without_a_rocket_in_it() {
        for number in 0..40 {
            let aims = Doing { states: ATTACKING, number, ..Doing::default() };
            let fired = Doing { shots: 1, ..aims };
            // Before the flash is out the next rocket comes into the mouth.
            for (after, is_empty) in [(2, true), (4, true), (7, false), (15, false), (29, false), (36, false), (60, false), (130, false)] {
                let mut playing = Playing::begin(&aims, &LAUNCHER);
                frames(&mut playing, &aims, 30);
                frames(&mut playing, &fired, after);
                let mut blown = playing.clone();
                let falls = frames(&mut playing, &Doing { states: DYING, ..fired }, 90);
                assert!(falls.iter().all(|name| name.ends_with("_empty") == is_empty), "{after} pictures behind the shot: {falls:?}");
                let flies = frames(&mut blown, &Doing { states: DYING | EXPLODED_FLAILING, ..fired }, 40);
                let lies = frames(&mut blown, &Doing { states: DYING | EXPLODED_BOUNCING, ..fired }, 60);
                assert!(flies.iter().chain(&lies).all(|name| name.ends_with("_empty") == is_empty), "{after} pictures behind the shot: {flies:?} {lies:?}");
                assert!(lies[0].starts_with("crash"), "{lies:?}");
            }
        }
    }

    #[test]
    fn who_loads_in_a_pause_has_an_empty_launcher_until_the_rocket_is_in() {
        const LOADS: Man = Man(&[
            ("stand", 5.0, true, 0.0),
            ("aim", 4.0, true, 0.0),
            ("fire", 2.0, false, 0.0),
            ("reload", 2.0, false, 0.0),
            ("die_back", 2.2, false, 0.0),
            ("die_front", 2.2, false, 0.0),
            ("die_spin", 2.2, false, 0.0),
            ("die_back_empty", 2.2, false, 0.0),
            ("die_front_empty", 2.2, false, 0.0),
            ("die_spin_empty", 2.2, false, 0.0),
        ]);
        for (pause, after, is_empty) in [(RELOADING, 2, true), (RELOADING, 44, true), (RELOADING, 49, false), (0, 20, true), (0, 55, true)] {
            let aims = Doing { states: ATTACKING, number: 3, ..Doing::default() };
            let mut playing = Playing::begin(&aims, &LOADS);
            let doing = Doing { states: ATTACKING | pause, shots: 1, ..aims };
            (0..after).for_each(|_| playing.go_on(&doing, &LOADS, STEP));
            playing.go_on(&Doing { states: DYING, ..doing }, &LOADS, STEP);
            let falls = LOADS.0[playing.now.movement].0;
            assert!(falls.starts_with("die_") && falls.ends_with("_empty") == is_empty, "{after} pictures behind the shot: {falls}");
        }
    }

    /// Who fires a launcher or a rifle, and flinches when he is hit
    const FIGHTS: [Man; 2] = [
        Man(&[
            ("stand", 5.0, true, 0.0),
            ("run", 0.7333, true, 16.0),
            ("aim", 4.0, true, 0.0),
            ("fire", 1.0, false, 0.0),
            ("brace", 4.0, true, 0.0),
            ("fire_on", 1.0, false, 0.0),
            ("fire_on_2", 1.0, false, 0.0),
            ("recover", 1.2, false, 0.0),
            ("load", 4.0, false, 0.0),
            ("hurt", 0.5, false, 0.0),
            ("hurt_aim", 0.3333, false, 0.0),
            ("hurt_brace", 0.3333, false, 0.0),
            ("die_back", 2.2, false, 0.0),
            ("die_front", 2.2, false, 0.0),
            ("die_spin", 2.2, false, 0.0),
        ]),
        Man(&[
            ("stand", 5.0, true, 0.0),
            ("run", 0.7333, true, 16.0),
            ("aim", 4.0, true, 0.0),
            ("fire", 0.8, false, 0.0),
            ("load", 3.0, false, 0.0),
            ("hurt", 0.5, false, 0.0),
            ("hurt_aim", 0.3333, false, 0.0),
            ("die_back", 2.2, false, 0.0),
            ("die_front", 2.2, false, 0.0),
            ("die_spin", 2.2, false, 0.0),
        ]),
    ];

    #[test]
    fn who_is_hit_flinches_where_he_stands_and_who_aims_is_back_within_a_third_of_a_second() {
        for (man, states, shots, wait, hurt, back) in [
            (0, 0, 0, 30, "hurt", "stand"),
            (0, ATTACKING, 0, 30, "hurt_aim", "aim"),
            (1, ATTACKING, 0, 30, "hurt_aim", "aim"),
            (0, ATTACKING, 1, 36, "hurt_brace", "brace"),
            (0, ATTACKING, 1, 27, "hurt_brace", "brace"),
        ] {
            let mut flinched = 0;
            for number in 0..100 {
                let begins = Doing { states, number, ..Doing::default() };
                let mut playing = Playing::begin(&begins, &FIGHTS[man]);
                (0..20).for_each(|_| playing.go_on(&begins, &FIGHTS[man], STEP));
                let doing = Doing { shots, ..begins };
                (0..wait).for_each(|_| playing.go_on(&doing, &FIGHTS[man], STEP));
                playing.go_on(&Doing { hit: 1, ..doing }, &FIGHTS[man], STEP);
                if playing.name == hurt {
                    flinched += 1;
                    let pictures = if hurt == "hurt" { 15 } else { 10 };
                    (0..pictures).for_each(|_| playing.go_on(&Doing { hit: 1, ..doing }, &FIGHTS[man], STEP));
                    assert_eq!(playing.name, back);
                }
            }
            assert!((15..=33).contains(&flinched), "{hurt}: {flinched} of 100");
        }
    }

    #[test]
    fn of_a_crowd_under_fire_not_more_than_one_in_three_flinches_at_once_and_nobody_trembles() {
        // A blast hits all at once; rifles hit each with three blows within a fifth of a second, some every second and some more often.
        for (every, blows) in [(90, 1), (27, 3), (11, 3), (1, 1)] {
            let count = 120;
            let mut men: Vec<(Playing, Doing, u32, u32)> = (0..count)
                .map(|number| {
                    let doing = Doing { states: ATTACKING, number: 400 + number, ..Doing::default() };
                    (Playing::begin(&doing, &FIGHTS[1]), doing, 1000, 0)
                })
                .collect();
            let mut times = 0;
            for frame in 0..900 {
                let mut at_once = 0;
                for (k, (playing, doing, since, _)) in men.iter_mut().enumerate() {
                    let of_his = if blows == 1 { frame } else { frame + 7 * k as u32 };
                    doing.hit = doing.hit.wrapping_add((of_his % every / 3 < blows && of_his % every % 3 == 0) as u8);
                    playing.go_on(doing, &FIGHTS[1], STEP);
                    *since += 1;
                    if playing.name == "hurt_aim" && playing.now.second == 0.0 {
                        assert!(*since >= 45, "again after {since} pictures");
                        *since = 0;
                        times += 1;
                    }
                    at_once += (playing.name == "hurt_aim") as u32;
                }
                assert!(at_once * 3 <= count, "{at_once} of {count} at once, hit every {every} pictures");
            }
            assert!(times > count, "one sees that they are hit: {times} times in half a minute");
        }
    }

    #[test]
    fn a_blow_changes_no_shot_and_breaks_off_no_shot_no_death_and_nothing_that_he_does_with_his_hands() {
        for (man, all) in FIGHTS.iter().enumerate() {
            for number in 0..60 {
                let begins = Doing { states: ATTACKING, number, ..Doing::default() };
                let (mut calm, mut hit) = (Playing::begin(&begins, all), Playing::begin(&begins, all));
                let (mut doing, mut flinched) = (begins, false);
                for frame in 0..900_u32 {
                    // He fires, has a pause, runs, waits until he has loaded, and dies.
                    let fires = matches!(frame, 30..=150 | 240..=330) && frame % [30, 27][man] == 0;
                    doing.shots = doing.shots.wrapping_add(fires as u8);
                    (doing.states, doing.speed) = match frame {
                        0..=330 => (ATTACKING, 0.0),
                        331..=390 => (MOVING, 20.0),
                        391..=840 => (0, 0.0),
                        _ => (DYING, 0.0),
                    };
                    calm.go_on(&doing, all, STEP);
                    hit.go_on(&Doing { hit: (frame / 2) as u8, ..doing }, all, STEP);
                    flinched |= hit.name.starts_with("hurt");
                    let is_shot = |playing: &Playing| playing.name == "fire" || FURTHER.contains(&playing.name);
                    if fires {
                        assert!(is_shot(&calm) && is_shot(&hit) && hit.now.second == 0.0, "at {frame}: {} and {}", calm.name, hit.name);
                    }
                    if is_shot(&calm) && calm.now.second < SHOT_IS_OVER * all.of(calm.now.movement).seconds {
                        assert!(is_shot(&hit) && hit.now.second == calm.now.second, "at {frame}: {} and {}", calm.name, hit.name);
                    }
                    if calm.name.starts_with("die_") || calm.name == "run" || hit.name == "load" {
                        assert!(!hit.name.starts_with("hurt"));
                    }
                }
                assert!(flinched && calm.name == hit.name && hit.name.starts_with("die_"), "{} and {}", calm.name, hit.name);
            }
        }
    }

    /// Who lives on the maps: he stands, flees and cheers in more than one way.
    const TOWNSMAN: Man = Man(&[
        ("stand", 8.0, true, 0.0),
        ("stand_2", 9.0, true, 0.0),
        ("stand_3", 8.4, true, 0.0),
        ("walk", 1.1, true, 10.2),
        ("run", 0.6, true, 12.8),
        ("panic", 1.8, true, 43.8),
        ("panic_2", 2.0, true, 46.4),
        ("cheer", 3.2, true, 0.0),
        ("cheer_2", 3.6, true, 0.0),
        ("die_back", 3.0, false, 0.0),
        ("die_front", 2.9, false, 0.0),
        ("die_spin", 3.0, false, 0.0),
    ]);
    /// The movements that he plays one behind the other, and where in each he was when it began
    fn kinds_of(man: &Man, playing: &mut Playing, doing: Doing, seconds: f32) -> Vec<(&'static str, f32)> {
        let mut kinds = vec![(man.0[playing.now.movement].0, playing.now.second)];
        for _ in 0..(seconds / STEP) as u32 {
            playing.go_on(&doing, man, STEP);
            let kind = man.0[playing.now.movement].0;
            if kinds.last().unwrap().0 != kind {
                kinds.push((kind, playing.now.second));
            }
        }
        kinds
    }

    #[test]
    fn who_waits_for_nothing_does_one_thing_and_then_another() {
        for (states, first) in [(0, "stand"), (SPECIAL_CHEERING, "cheer")] {
            let doing = Doing { states, number: 11, ..Doing::default() };
            let kinds = kinds_of(&TOWNSMAN, &mut Playing::begin(&doing, &TOWNSMAN), doing, 90.0);
            assert!(kinds.len() > 8, "a round and then another kind: {kinds:?}");
            assert!(kinds.iter().all(|(kind, _)| kind.starts_with(first)));
            assert!(kinds[1..].iter().all(|&(_, second)| second == 0.0), "the next one begins where this one ends: {kinds:?}");
        }
        // A soldier has one, and it goes on and on.
        let doing = Doing { number: 11, ..Doing::default() };
        assert_eq!(kinds_of(&SOLDIER, &mut Playing::begin(&doing, &SOLDIER), doing, 60.0).len(), 1);
    }

    #[test]
    fn who_stop_side_by_side_do_not_do_the_same() {
        let mut same = std::collections::BTreeMap::new();
        for number in 0..50 {
            let goes = Doing { states: MOVING, speed: 10.0, number, ..Doing::default() };
            let mut playing = Playing::begin(&goes, &TOWNSMAN);
            play_on(&TOWNSMAN, &mut playing, goes, 2.0);
            play_on(&TOWNSMAN, &mut playing, Doing { states: 0, speed: 0.0, ..goes }, 1.0);
            *same.entry((playing.now.movement, playing.now.second as u32)).or_insert(0) += 1;
        }
        assert!(same.values().all(|&count| count <= 10), "how many of fifty are in the same second of the same movement: {same:?}");
    }
    fn play_on(man: &Man, playing: &mut Playing, doing: Doing, seconds: f32) {
        for _ in 0..(seconds / STEP).round() as u32 {
            playing.go_on(&doing, man, STEP);
        }
    }

    /// Three ways to carry something, whose movements stand in one list as in the file
    const WAYS: Man = Man(&[
        ("stones/stand", 7.0, true, 0.0),
        ("stones/stand_2", 6.2, true, 0.0),
        ("stones/run", 0.7, true, 14.0),
        ("stones/ready", 0.8, false, 0.0),
        ("stones/strike", 2.3, false, 0.0),
        ("pistol/stand", 7.0, true, 0.0),
        ("pistol/aim", 4.0, true, 0.0),
        ("pistol/fire", 0.7, false, 0.0),
        ("pistol/die_back", 2.2, false, 0.0),
        ("pistol/die_front", 2.2, false, 0.0),
        ("pistol/die_spin", 2.2, false, 0.0),
        ("rifle/stand", 5.0, true, 0.0),
        ("rifle/run", 0.8, true, 16.0),
        ("rifle/aim", 4.0, true, 0.0),
        ("rifle/fire", 0.3, false, 0.0),
    ]);
    struct Way(&'static str);
    impl Repertoire for Way {
        fn find(&self, name: &str) -> Option<usize> {
            WAYS.find(&format!("{}/{name}", self.0))
        }
        fn of(&self, movement: usize) -> Movement {
            WAYS.of(movement)
        }
    }
    fn what(part: Part) -> &'static str {
        WAYS.0[part.movement].0
    }

    #[test]
    fn whom_an_upgrade_arms_passes_over_from_what_he_did_to_the_same_with_his_rifle() {
        for (states, speed, was, is) in
            [(0, 0.0, "stones/stand", "rifle/stand"), (MOVING, 20.0, "stones/run", "rifle/run"), (ATTACKING, 0.0, "pistol/aim", "rifle/aim")]
        {
            for number in 0..20 {
                let (before, rifle) = (Way(was.split_once('/').unwrap().0), Way("rifle"));
                let doing = Doing { states, speed, number, ..Doing::default() };
                let mut playing = Playing::begin(&doing, &before);
                (0..40).for_each(|_| playing.go_on(&doing, &before, STEP));
                assert!(what(playing.now).starts_with(was));
                let step = playing.now.second / WAYS.of(playing.now.movement).seconds;
                let armed = Doing { carries: 1, ..doing };
                playing.go_on(&armed, &rifle, STEP);
                assert_eq!((what(playing.now), playing.over), (is, 0.0), "the picture is still the one before");
                assert!(what(playing.before).starts_with(was));
                if speed > 0.0 {
                    let [now, then] = [playing.now.second / 0.8, step + STEP * speed / 14.0];
                    assert!((now - then - (now - then).round()).abs() < 1e-3, "his feet stay in step: {now} and {then}");
                }
                for _ in 0..12 {
                    let over = playing.over;
                    playing.go_on(&armed, &rifle, STEP);
                    assert!(what(playing.now) == is && playing.over >= over && playing.over - over < 0.11, "{over} and then {}", playing.over);
                }
                assert_eq!(playing.over, 1.0);
            }
        }
    }

    #[test]
    fn who_is_armed_in_the_middle_of_a_shot_ends_it_and_shoots_the_next_one_with_his_rifle() {
        let (pistol, rifle) = (Way("pistol"), Way("rifle"));
        let mut doing = Doing { states: ATTACKING | FIRING, number: 3, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &pistol);
        doing.shots = 1;
        (0..6).for_each(|_| playing.go_on(&doing, &pistol, STEP));
        doing.carries = 1;
        let all: Vec<_> = (0..30)
            .map(|_| {
                playing.go_on(&doing, &rifle, STEP);
                what(playing.now)
            })
            .collect();
        assert_eq!(all.iter().filter(|&&name| name == "pistol/fire").count(), 15, "{all:?}");
        assert!(all[15..].iter().all(|&name| name == "rifle/aim"), "{all:?}");
        doing.shots = 2;
        playing.go_on(&doing, &rifle, STEP);
        assert_eq!(what(playing.now), "rifle/fire");
    }

    #[test]
    fn who_throws_stones_does_not_throw_his_rifle_and_who_is_dead_keeps_what_he_had() {
        let mut doing = Doing { states: ATTACKING | PREATTACK, number: 3, ..Doing::default() };
        let mut playing = Playing::begin(&doing, &Way("stones"));
        doing.states = ATTACKING | FIRING;
        doing.shots = 1;
        playing.go_on(&doing, &Way("stones"), STEP);
        assert_eq!(what(playing.now), "stones/strike");
        doing.carries = 1;
        playing.go_on(&doing, &Way("rifle"), STEP);
        assert_eq!(what(playing.now), "rifle/aim");

        let dies = Doing { states: DYING, number: 3, ..Doing::default() };
        let mut playing = Playing::begin(&dies, &Way("pistol"));
        let fell = playing.now.movement;
        (0..90).for_each(|_| playing.go_on(&Doing { carries: 1, ..dies }, &Way("rifle"), STEP));
        assert_eq!(playing.now.movement, fell);
    }

    #[test]
    fn who_is_afraid_flees_in_one_way_until_he_is_safe() {
        let mut ways = [0; 2];
        for number in 0..40 {
            let walks = Doing { states: MOVING, speed: 10.0, number, ..Doing::default() };
            let mut playing = Playing::begin(&walks, &TOWNSMAN);
            let flees = Doing { states: MOVING | PANICKING, speed: 25.0, ..walks };
            let kinds = kinds_of(&TOWNSMAN, &mut playing, flees, 12.0);
            assert_eq!(kinds.len(), 2, "he walks, and then he flees: {kinds:?}");
            ways[(kinds[1].0 == "panic_2") as usize] += 1;
            assert_eq!(playing.now.pace, 25.0 * TOWNSMAN.of(playing.now.movement).seconds / TOWNSMAN.of(playing.now.movement).way, "his feet do not slide");
            play_on(&TOWNSMAN, &mut playing, Doing { speed: 0.0, ..flees }, 0.5);
            assert_eq!(playing.name, "stand", "who is stopped does not run on the spot");
            play_on(&TOWNSMAN, &mut playing, walks, 0.5);
            assert_eq!(playing.name, "walk");
        }
        assert!(ways.iter().all(|&count| count > 8), "{ways:?}");
        // Who has no movement for it runs.
        let flees = Doing { states: MOVING | PANICKING, speed: 25.0, ..Doing::default() };
        assert_eq!(Playing::begin(&flees, &SOLDIER).name, "run");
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
