//! Not in the original: the numbers by which a computer player of the level Brutal plays, in one place. They are out of some ten thousand battles against Hard on maps for two, with each of the three sides, in which each number was drawn by chance out of two (judge/levels.ts). Minutes and
//! seconds are those of the game, whatever number of steps a second it has; what is in money is by what things cost.

use std::cell::Cell;
use std::sync::OnceLock;
use world::Now;

macro_rules! ways {
    ($($(#[$doc:meta])* $name:ident = $number:expr;)*) => {
        #[derive(Clone, Copy)]
        #[allow(non_camel_case_types, clippy::upper_case_acronyms)]
        enum Way { $($name),* }
        const NAMES: &[&str] = &[$(stringify!($name)),*];
        const BRUTAL: Numbers = [$($number),*];
        $($(#[$doc])* #[allow(non_snake_case)] pub(crate) fn $name() -> f32 { numbers(TURN.get())[Way::$name as usize] })*
    };
}
ways! {
    /// Above 0: it says who shoots at whom.
    AIM = 1.0;
    /// What a soldier who flies counts for when it chooses whom to train
    AIRCRAFT = 0.4;
    /// Minutes until it wants an airfield
    AIRFIELD = 20.0;
    /// With less at home than so many times what an enemy has there, all money goes into soldiers.
    ALARM = 2.6;
    /// An armor is worth so many times what it would have kept away in the last minutes. 0: what has hurt its soldiers does not count
    ARMORS = 1.0;
    /// The share of its money for soldiers and guns
    ARMY = 2.0;
    /// So much more with each minute
    ARMY_LATER = 0.5;
    /// Minutes until it wants a second barracks, when the first is always at work
    BARRACKS = 5.0;
    /// The share for factories and what lets them train more
    BASE = 0.3;
    /// It meets whoever comes in the open when it has so many times what he has, and beside its guns otherwise.
    BOLD = 0.7;
    /// So many may be on their way to capture something.
    CAPTORS = 5.0;
    /// It attacks with so many times what it knows of an enemy, which is half to two thirds of what he has. Against Hard, whose teams come one by one, it makes no difference; against whoever keeps his soldiers together it does.
    CAUTION = 1.25;
    /// The most supply centers
    CENTERS = 4.0;
    /// The most of them in the first minutes
    CENTERS_EARLY = 2.0;
    /// So much at most may somebody who gathers cost if there is to be one more at each supply center
    CHEAP = 400.0;
    /// He who keeps his distance (crews.rs) reckons with it that the others come nearer at this share of their speed at least. They can turn.
    CHASE = 0.0;
    /// Who is out comes home with less than so many times what stands against him.
    COURAGE = 0.6;
    /// How many times more it wants whom an empty seat waits for, and a vehicle for those who walk
    CREW = 4.0;
    /// What one who keeps his distance risks counts so many times what he takes.
    DARE = 3.0;
    /// Minutes in which the first share for income holds
    EARLY = 3.6;
    /// A kind of enemy for whom it has so many times enough counts half as much when it chooses whom to train.
    ENOUGH = 1.1;
    /// So much of what it spends on those on foot goes to riflemen, who keep other men away from those with rockets. 0: as the others are
    ESCORT = 0.0;
    /// The most factories for vehicles
    FACTORIES = 2.0;
    /// Minutes until it wants a second one
    FACTORY = 3.0;
    /// Seconds in which what was spent fades: of what went to soldiers in an alarm most are dead when it is over. 0: never
    FADES = 0.0;
    /// It takes supplies that are so many times as far from it as from an enemy.
    FAR_FIELD = 1.3;
    /// When it chooses what to attack: how little guns there frighten it, in money
    FEAR = 1500.0;
    /// The most of those who find what hides, when it looks for the last ones of somebody. 0: it trains none, and forgets a house that hides again.
    FINDERS = 3.0;
    /// Minutes until the first factory for vehicles
    FIRST_FACTORY = 0.9;
    /// What a flame thrower on wheels achieves against what its numbers say
    FLAMES = 0.5;
    /// Who builds or gathers flees from an enemy who is so near.
    FLEE = 250.0;
    /// A vehicle with seats sets out when this share of them is taken.
    FULL = 0.6;
    /// It buys an upgrade that is worth so many times its price to its soldiers.
    GAIN = 2.0;
    /// What a kind of enemy has taken from it counts so many times when it chooses whom to train.
    GRIEF = 1.0;
    /// Guns for each minute after GUARDS_FROM
    GUARDS = 0.5;
    /// Minutes until the first gun
    GUARDS_FROM = 6.0;
    /// Minutes until the first attack
    HOLD = 0.0;
    /// The most who earn without going anywhere
    HACKERS = 8.0;
    /// Minutes until the first of them
    HACKERS_FROM = 5.0;
    /// How many times more a house out of which men shoot is worth among guns than what it shoots by itself. 0: as it shoots
    HOUSES = 3.0;
    /// Above 0: who reaches farther than those before him and is faster keeps his distance.
    HAND = 0.0;
    /// The most orders to a group of them in a second
    HAND_ACTS = 2.0;
    /// A vehicle with less than this share of its health is repaired.
    HURT = 0.75;
    /// The same for soldiers on foot, if a place for it is near
    HURT_MEN = 0.5;
    /// The share for what brings more money
    INCOME = 3.0;
    /// The same in the first minutes. Who gathers comes before all shares.
    INCOME_EARLY = 1.0;
    /// So much larger is the share of what earns with each minute.
    INCOME_LATER = 0.0;
    /// So much farther than the others reach stays away who keeps his distance.
    KEEP = 10.0;
    /// With less than this share of its health a vehicle lets everybody out, and who keeps his distance stays behind the others.
    LAST = 0.3;
    /// Above 0: who is told to go home leaves first what he is at. Without it he goes for twenty seconds and then turns round.
    LEAVES = 1.0;
    /// Above 0: who can lock his weapon on to a vehicle does so.
    LOCK = 1.0;
    /// So much farther than others has he to reach who keeps his distance from them.
    LONGER = 8.0;
    /// The share for factories as long as it has fewer soldiers than is wise
    LOW_BASE = 0.2;
    /// The share for income then
    LOW_INCOME = 0.8;
    /// The most of each building that makes money by itself
    MARKETS = 3.0;
    /// Soldiers that it has for each gun before it builds the next
    MEN_FOR_A_GUN = 1.0;
    /// Among more than eight: minutes until growth.rs and income.rs build on beside its own plans
    MANY_BUILDS_ON = 2.0;
    /// Among more than eight: a house out of which soldiers shoot is worth so many times what these are on foot. 0: as it shoots by itself
    MANY_HOUSES = 4.0;
    /// Among more than eight: the most factories for vehicles, and for soldiers, when money lies there
    MANY_FACTORIES = 6.0;
    /// Among more than eight: what somebody who is as strong as it takes in a minute of the worth of what earns money
    MANY_FEAR = 0.08;
    /// Among more than eight: what it can put into what earns in a minute
    MANY_FLOW = 3000.0;
    /// Among more than eight: with fewer who build than so many nothing else is bought first.
    MANY_HANDS = 1.0;
    /// Among more than eight: so much money lies there for nothing.
    MANY_IDLE = 3000.0;
    /// Among more than eight: the most who build, when money lies there and none of them has time
    MANY_MOST_HANDS = 4.0;
    /// Among more than eight: minutes until it thinks of what earns without supplies
    MANY_TECH = 5.0;
    /// Among more than eight: what one usually has for soldiers and guns after each minute of the first ten
    MANY_USUAL = 2200.0;
    /// Minutes until it wants more than the first supply centers
    MORE_CENTERS = 4.0;
    /// The most guns
    MOST_GUARDS = 8.0;
    /// Seconds in which what somebody has taken from it fades
    MOURNS = 150.0;
    /// Another way has to bring so much more in a second than the one on which a group is, or it gets no order.
    MOVES = 120.0;
    /// When it chooses what to attack: how little the way counts
    NEAR = 1000.0;
    /// It captures what is so many times farther from it than from an enemy, squared.
    OIL = 8.0;
    /// It learns to capture when so many gather.
    OIL_FROM = 1.0;
    /// What one who dies of his own shot achieves against what his numbers say
    ONCE = 0.06;
    /// Minutes after which it attacks whatever he has
    PATIENCE = 60.0;
    /// How much it draws one who keeps his distance to whom he wants to shoot at, for each step that he is too far away
    PULL = 1.0;
    /// A raid is worth so much at least, in money.
    RAID = 1200.0;
    /// So much of quick ones stays at home between raids, and does not go out with an army.
    RAID_KEEP = 1400.0;
    /// No raid sets out unless so much stays at home, soldiers and guns, in money.
    RAID_STAYS = 1000.0;
    /// The most raids at a time. One is good against who plays as people do and costs a little against Hard; two were no better: docs/levels.md
    RAIDS = 1.0;
    /// Minutes until the first
    RAIDS_FROM = 2.0;
    /// Where its soldiers wait: this share of the way to the edge of its base
    RALLY = 1.3;
    /// What a vehicle that fires fast achieves against what its numbers say
    RAPID = 3.0;
    /// A vehicle counts for so many, where it can be repaired.
    REPAIR = 1.0;
    /// Above 0: who shoots out of vehicles rides in them.
    RIDE = 0.0;
    /// How far a weapon has to reach for that
    RIDERS_REACH = 110.0;
    /// What somebody on foot who does not reach so far counts for when it chooses whom to train, as long as it can have such vehicles
    RIFLES = 1.0;
    /// Where its guns stand: this share of the way to the edge of its base
    RING = 0.25;
    /// Minutes until the second supply center
    SECOND = 0.5;
    /// What it counts that somebody is good against buildings
    SIEGE = 0.1;
    /// The smallest army that sets out, in money
    SMALLEST_ATTACK = 3000.0;
    /// What it will spend on soldiers in the next minutes, when it reckons what an upgrade is worth
    SOON = 8000.0;
    /// Minutes until it wants a superweapon
    SUPERWEAPONS = 8.0;
    /// Minutes until it wants what lets it train better ones
    TECH = 6.0;
    /// What a tower that heals those around it counts for beside a gun
    TOWER = 9.0;
    /// So many more gather at each supply center than with Hard.
    TRUCKS = 1.0;
    /// So many who work unseen among an enemy's houses it has at a time.
    UNSEEN = 0.0;
    /// Minutes until the first
    UNSEEN_FROM = 3.0;
    /// It trains one only while so many houses are open to him, by all that it has seen.
    UNSEEN_HOUSES = 3.0;
    /// Minutes from which the house that he has to have before he can be trained comes before all shares
    UNSEEN_TECH = 4.0;
    /// Minutes until it buys upgrades of which it cannot say what they are good for
    UPGRADES = 6.0;
    /// So many on foot wait for the next vehicle before it trains no more of them.
    WALKERS = 6.0;
    /// Soldiers that it is wise to have for each minute after WISE_FROM, in money
    WISE = 1800.0;
    /// Until this minute nobody comes, and it buys nothing but what earns.
    WISE_FROM = 2.0;
}
type Numbers = [f32; NAMES.len()];

/// How somebody of this level plays. Whoever chooses it in a menu meets the first one. The others are there for programs that measure how good he is (judge/levels.ts, judge/gate.ts): made of the same parts, with no more money and no more sight, they
/// play as people do and the computers of the original do not.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Manner {
    Brutal,
    /// He throws nothing away: he grows as fast as he can behind his guns, looks, and comes late and with all that he has.
    Waits,
    /// He comes early, with few, and does not stop.
    Presses,
}
impl Manner {
    pub const ALL: [Manner; 3] = [Manner::Brutal, Manner::Waits, Manner::Presses];
}
/// Each nation has other soldiers and houses, and so some numbers of its own.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Nation {
    America,
    China,
    Gla,
}
impl Nation {
    const ALL: [Nation; 3] = [Nation::America, Nation::China, Nation::Gla];
    /// By the nation from which a general comes. Whoever has another name plays by the numbers of America.
    pub(crate) fn of(baseSide: &[u8]) -> Nation {
        if baseSide.eq_ignore_ascii_case(b"China") {
            Nation::China
        } else if baseSide.eq_ignore_ascii_case(b"GLA") {
            Nation::Gla
        } else {
            Nation::America
        }
    }
}
/// The place of his numbers in TRIED. Who waits or presses is there to measure by, and plays alike with each nation; among more than eight the nations of Brutal play alike too.
fn placeOf((manner, nation, isMany): Turn) -> usize {
    match manner {
        Manner::Brutal if isMany => 3,
        Manner::Brutal => nation as usize,
        Manner::Waits => 4,
        Manner::Presses => 5,
    }
}
fn numbers(turn: Turn) -> &'static Numbers {
    static ALL: [Numbers; 6] = [but(&AMERICA), but(&CHINA), but(&THE_GLA), AMONG_MANY, WAITS, PRESSES];
    TRIED[placeOf(turn)].get().unwrap_or(&ALL[placeOf(turn)])
}
/// What is otherwise with America, with China and with the GLA. Few numbers are: in a thousand battles of each alone the others were best where they are best for all.
const AMERICA: [(Way, f32); 0] = [];
const CHINA: [(Way, f32); 0] = [];
const THE_GLA: [(Way, f32); 1] = [(Way::ESCORT, 0.3)];
/// By these numbers Brutal played when the two were made. They stay: whoever measures by them asks the same as before.
const AS_THEN: [(Way, f32); 14] = [
    (Way::CAUTION, 0.01),
    (Way::COURAGE, 0.1),
    (Way::PATIENCE, 4.0),
    (Way::FINDERS, 0.0),
    (Way::LEAVES, 0.0),
    (Way::HOUSES, 0.0),
    (Way::WISE_FROM, 1.3),
    (Way::MOST_GUARDS, 4.0),
    (Way::CHEAP, 10000.0),
    (Way::ARMORS, 0.0),
    (Way::FIRST_FACTORY, 1.5),
    (Way::BARRACKS, 0.3),
    (Way::RALLY, 0.5),
    (Way::RAIDS, 0.0),
];
/// Brutal's when more than eight play: every neighbour goes for the weakest of his, the next base lies near, and nobody waits until somebody is ready (many.rs). Out of some thousand lives among Hards, each by other numbers. What made it stronger against
/// one opponent, as leaving a fight and standing at the edge of its base, takes from it here.
const AMONG_MANY: Numbers = over(
    but(&AS_THEN),
    &[
        (Way::ALARM, 1.3),
        (Way::CAPTORS, 4.0),
        (Way::CAUTION, 1.5),
        (Way::CENTERS_EARLY, 3.0),
        (Way::CHEAP, 400.0),
        (Way::FIRST_FACTORY, 0.9),
        (Way::FLEE, 150.0),
        (Way::GAIN, 3.0),
        (Way::GUARDS, 5.0),
        (Way::GUARDS_FROM, 0.7),
        (Way::INCOME_LATER, 1.0),
        (Way::MEN_FOR_A_GUN, 0.0),
        (Way::MOST_GUARDS, 40.0),
        (Way::OIL, 2.0),
        (Way::OIL_FROM, 1.0),
        (Way::SECOND, 0.3),
        (Way::TECH, 12.0),
    ],
);
const WAITS: Numbers = over(
    but(&AS_THEN),
    &[
        (Way::HOLD, 12.0),
        (Way::SMALLEST_ATTACK, 12000.0),
        (Way::CAUTION, 1.3),
        (Way::COURAGE, 0.6),
        (Way::PATIENCE, 60.0),
        (Way::GUARDS_FROM, 2.0),
        (Way::GUARDS, 1.0),
        (Way::MOST_GUARDS, 8.0),
        (Way::MORE_CENTERS, 3.0),
        (Way::CENTERS, 6.0),
    ],
);
const PRESSES: Numbers = over(
    but(&AS_THEN),
    &[(Way::SMALLEST_ATTACK, 1000.0), (Way::CAUTION, 0.0), (Way::COURAGE, 0.0), (Way::PATIENCE, 0.0), (Way::GUARDS, 0.0), (Way::WISE_FROM, 0.7)],
);
/// As Brutal plays, but for these
const fn but(own: &[(Way, f32)]) -> Numbers {
    over(BRUTAL, own)
}
const fn over(mut all: Numbers, own: &[(Way, f32)]) -> Numbers {
    let mut i = 0;
    while i < own.len() {
        all[own[i].0 as usize] = own[i].1;
        i += 1
    }
    all
}
/// Who, and whether more than eight play
type Turn = (Manner, Nation, bool);
thread_local! {
    /// By whose numbers the one plays whose turn it is
    static TURN: Cell<Turn> = const { Cell::new((Manner::Brutal, Nation::America, false)) };
}
/// Whatever asks for a number in there gets that of somebody who plays so.
pub(crate) fn inTurnOf<T>(turn: Turn, does: impl FnOnce() -> T) -> T {
    let before = TURN.replace(turn);
    let it = does();
    TURN.set(before);
    it
}
/// `Now::ask_each` for this crate, where nobody asks past it: by whose numbers somebody plays stands with the thread that has his turn, and the others that are asked beside it would answer by the numbers of America. Then what a computer decides would
/// turn on which thread has answered, and machines with more or fewer of them would part.
pub(crate) fn askEach<T: Send>(w: &Now, count: usize, ask: impl Fn(&Now, usize) -> T + Sync) -> Vec<T> {
    let turn = TURN.get();
    w.ask_each(count, |w, i| inTurnOf(turn, || ask(w, i)))
}
static TRIED: [OnceLock<Numbers>; 6] = [const { OnceLock::new() }; 6];
/// For programs that try something, once, before a game begins: "NAME:1,OTHER:0.5" in place of the numbers that stand here, or "Gla.NAME:1" for one nation alone. Neither the page nor a host gets there.
pub fn tryWays(line: &str) -> Result<(), String> {
    tryWaysOf(Manner::Brutal, line)
}
/// The same for one of those who are there to measure him by. What is said of Brutal without a nation holds also among more than eight.
pub fn tryWaysOf(manner: Manner, line: &str) -> Result<(), String> {
    let first = (manner, Nation::America, false);
    let turns = if manner == Manner::Brutal {
        vec![first, (manner, Nation::China, false), (manner, Nation::Gla, false), (manner, Nation::America, true)]
    } else {
        vec![first]
    };
    for turn in turns {
        let (_, nation, isMany) = turn;
        let mut all = *numbers(turn);
        for it in line.split(',').filter(|it| !it.is_empty()) {
            let (name, number) = it.split_once(':').ok_or(format!("{it} is not NAME:NUMBER"))?;
            let (whose, name) = name.split_once('.').map_or((None, name), |(whose, name)| (Some(whose), name));
            let at = NAMES.iter().position(|it| *it == name).ok_or(format!("there is no {name} in ways.rs"))?;
            let number = number.parse().map_err(|_| format!("{number} is no number"))?;
            if let Some(whose) = whose
                && !Nation::ALL.iter().any(|it| format!("{it:?}") == whose)
            {
                return Err(format!("there is no nation {whose}"));
            }
            if whose.is_none_or(|whose| !isMany && format!("{nation:?}") == whose) {
                all[at] = number
            }
        }
        TRIED[placeOf(turn)].set(all).map_err(|_| "these ways are set already")?
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Arc;
    use threads::Threads;
    use world::{Order, World};

    #[test]
    fn each_plays_by_his_own_numbers_while_it_is_his_turn() {
        let brutal = (HOLD(), CENTERS());
        inTurnOf((Manner::Waits, Nation::China, false), || {
            assert!(HOLD() > brutal.0);
            inTurnOf((Manner::Presses, Nation::China, false), || assert_eq!(CENTERS(), brutal.1, "what he does not say for himself is as with Brutal"));
            assert!(HOLD() > brutal.0)
        });
        assert_eq!((HOLD(), CENTERS()), brutal);
        inTurnOf((Manner::Brutal, Nation::China, true), || {
            assert!(MOST_GUARDS() > 8.0 && HOLD() == brutal.0, "among many he has others where that is said, and the same elsewhere")
        })
    }
    #[test]
    fn each_nation_has_what_is_otherwise_with_it_and_whoever_measures_has_none_of_it() {
        let escort = |manner, nation| inTurnOf((manner, nation, false), ESCORT);
        assert!(escort(Manner::Brutal, Nation::of(b"GLA")) > escort(Manner::Brutal, Nation::of(b"China")));
        assert_eq!(escort(Manner::Waits, Nation::Gla), escort(Manner::Waits, Nation::China));
        assert!(tryWaysOf(Manner::Waits, "Nobody.HOLD:3").is_err())
    }
    #[test]
    fn whoever_is_asked_on_another_thread_answers_by_the_numbers_of_him_whose_turn_it_is() {
        let mut w = World::new(Order::Fast(1), 1, Arc::new(()), Arc::new(Threads::new(4)));
        let his = inTurnOf((Manner::Brutal, Nation::Gla, false), ESCORT);
        assert_ne!(his, inTurnOf((Manner::Brutal, Nation::America, false), ESCORT), "else this test sees nothing");
        let answers = w.ask_all(|w| {
            let ask = |_: &Now, _| {
                std::thread::sleep(std::time::Duration::from_millis(1));
                (ESCORT(), std::thread::current().id())
            };
            inTurnOf((Manner::Brutal, Nation::Gla, false), || askEach(w, 64, ask))
        });
        let others = answers.iter().filter(|(_, thread)| *thread != std::thread::current().id()).count();
        assert!(others > 0 || cfg!(target_family = "wasm"), "only this thread has answered");
        assert!(answers.iter().all(|(number, _)| *number == his), "{answers:?}")
    }
    #[test]
    fn a_number_that_is_not_there_is_an_error() {
        assert!(tryWaysOf(Manner::Presses, "HOLD:3,NOBODY:1").is_err());
        assert!(tryWaysOf(Manner::Presses, "HOLD:early").is_err());
        tryWaysOf(Manner::Presses, "HOLD:3,GUARDS:2.5").unwrap();
        assert_eq!(inTurnOf((Manner::Presses, Nation::China, false), || (HOLD(), GUARDS())), (3.0, 2.5));
        assert_eq!(HOLD(), 0.0, "nobody else has them")
    }
}
