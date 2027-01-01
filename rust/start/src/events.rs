//! Ours and not translated: the events of a pack (docs/events.md) come into the game that begins: one more player, who is everybody's enemy and owns all of their scripts, and kinds of teams. src/engine/events.ts says what each line means, and does
//! the same in the same order.

use crate::gameinfo::{GameInfo, GameSlot};
use crate::sideslist::{SidesInfo, SidesList, TeamsInfo};
use bitflags::KindOfMaskType;
use enums::*;
use object::*;
use rules::{EventLine, EventWord, PACK_ARMY, Rules};
use scripts::{ACTIONS, CONDITIONS, Condition, Parameter, Script, ScriptAction};
use world::{Idx, World};

type Result<T> = std::result::Result<T, String>;

struct Who {
    slot: usize,
    start: i32,
    team: i32,
    isHuman: bool,
    /// The name of his own team
    own: String,
}
fn whoPlays(w: &World, game: &GameInfo, sides: &SidesList) -> Vec<Who> {
    let plays = |it: &(usize, &GameSlot)| it.1.isOccupied() && !it.1.isObserver();
    let ownTeam = |slot: usize| {
        let player = playerNamed(w, sides, &format!("player{slot}"))?;
        w[player].m_defaultTeam.map(|team| text::shown(&w[w[team].m_proto].m_name))
    };
    let who = |(slot, it): (usize, &GameSlot)| Who {
        slot,
        start: it.m_startPos + 1,
        team: it.m_teamNumber,
        isHuman: it.isHuman(),
        own: ownTeam(slot).unwrap_or_default(),
    };
    game.m_slot.iter().enumerate().filter(plays).map(who).collect()
}
fn playerNamed(w: &World, sides: &SidesList, name: &str) -> Option<Idx<Player>> {
    sides.numberOf(name).map(|at| w.the::<PlayerList>().getNthPlayer(at))
}

/// Behind all others, so that nobody has another number because of him
pub fn addArmy(sides: &mut SidesList, game: &GameInfo, rules: &Rules) {
    let Some(army) = rules.eventArmy() else { return };
    let playing = game.m_slot.iter().enumerate().filter(|(_, it)| it.isOccupied() && !it.isObserver());
    let color = i32::from_str_radix(&army.words[1], 16).ok();
    sides.m_sides.push(SidesInfo {
        playerName: PACK_ARMY.into(),
        playerDisplayName: army.words[0].as_str().into(),
        playerFaction: "FactionCivilian".into(),
        playerEnemies: playing.map(|(slot, _)| format!("player{slot}").as_str().into()).collect(),
        playerColor: color,
        playerNightColor: color,
        ..Default::default()
    });
    sides.m_teamrec.push(TeamsInfo::default(&PACK_ARMY.into()))
}

fn isFriend(a: &Who, b: &Who) -> bool {
    a.team != -1 && a.team == b.team
}
/// The line once for each of those whom it means
fn forEach(words: Vec<String>, me: Option<&Who>, all: &[Who], out: &mut Vec<Vec<String>>) {
    let has = |who: &&str| words.iter().any(|word| word.contains(&format!("<{who}>")) || word.contains(&format!("<{who} ")));
    let Some(which) = ["enemy", "ally", "player"].into_iter().find(has) else { return out.push(words) };
    for it in all {
        // Of a line that belongs to nobody everybody is a player, and no one's enemy.
        let isMeant = match me {
            _ if which == "player" => true,
            Some(me) => me.slot != it.slot && isFriend(me, it) == (which == "ally"),
            None => false,
        };
        if isMeant {
            forEach(words.iter().map(|word| named(word, which, it)).collect(), me, all, out)
        }
    }
}
fn named(word: &str, who: &str, it: &Who) -> String {
    let (slot, start) = (it.slot.to_string(), it.start.to_string());
    word.replace(&format!("<{who}>"), &slot).replace(&format!("<{who} start>"), &start).replace(&format!("<{who} team>"), &it.own)
}
fn mine(words: &[String], me: Option<&Who>) -> Vec<String> {
    words.iter().map(|word| me.map_or_else(|| word.clone(), |me| named(word, "me", me))).collect()
}

fn no<T>(words: &[String]) -> Result<T> {
    Err(format!("no script says this: {}", words.join(" ")))
}
/// The number of a condition or an action, and its parameters
fn filled(words: &[String], of: impl Fn(&str) -> Option<(usize, &'static [Parameter_ParameterType])>) -> Result<(i32, Vec<Parameter>)> {
    use Parameter_ParameterType as P;
    let Some((number, kinds)) = of(&words[0]).filter(|(_, kinds)| kinds.len() == words.len() - 1) else { return no(words) };
    let put = |(kind, word): (&P, &String)| {
        if *kind == P::KIND_OF_PARAM {
            let Some(bit) = KindOfMaskType::getSingleBitFromName(word.as_bytes()) else { return no(words) };
            return Ok(Parameter { m_string: word.as_str().into(), ..Parameter::new(*kind, bit) });
        }
        if ![P::INT, P::REAL, P::BOOLEAN, P::COMPARISON, P::SURFACES_ALLOWED].contains(kind) {
            return Ok(Parameter { m_string: word.as_str().into(), ..Parameter::new(*kind, 0) });
        }
        let n = word.split('*').try_fold(1.0, |product, part| part.parse::<f64>().ok().map(|n| product * n));
        n.map_or_else(|| no(words), |n| Ok(Parameter { m_real: n as f32, ..Parameter::new(*kind, n as i32) }))
    };
    Ok((number as i32, kinds.iter().zip(&words[1..]).map(put).collect::<Result<_>>()?))
}
fn conditionOf(words: &[String]) -> Result<Condition> {
    let (number, m_parms) = filled(words, |name| CONDITIONS.iter().position(|it| it.m_internalName == name).map(|at| (at, CONDITIONS[at].m_parameters)))?;
    Ok(Condition { m_conditionType: Condition_ConditionType(number), m_parms, number: 0 })
}
fn actionOf(words: &[String]) -> Result<ScriptAction> {
    let (number, m_parms) = filled(words, |name| ACTIONS.iter().position(|it| it.m_internalName == name).map(|at| (at, ACTIONS[at].m_parameters)))?;
    Ok(ScriptAction { m_actionType: ScriptAction_ScriptActionType(number), m_parms })
}
fn scriptOf(head: &[String], body: &[EventLine], me: Option<&Who>, all: &[Who]) -> Result<Script> {
    let mut script = Script {
        m_scriptName: mine(head, me)[0].as_str().into(),
        m_isOneShot: head[2] == "once",
        m_isSubroutine: head[2] == "called",
        m_condition: vec![Vec::new()],
        ..Default::default()
    };
    for line in body {
        let mut each = Vec::new();
        forEach(mine(&line.words, me), me, all, &mut each);
        match line.does {
            EventWord::Or => script.m_condition.push(Vec::new()),
            EventWord::If => {
                for words in &each {
                    script.m_condition.last_mut().unwrap().push(conditionOf(words)?)
                }
            }
            EventWord::Do => script.m_action.extend(each.iter().map(|words| actionOf(words)).collect::<Result<Vec<_>>>()?),
            _ => script.m_actionFalse.extend(each.iter().map(|words| actionOf(words)).collect::<Result<Vec<_>>>()?),
        }
    }
    Ok(script)
}
/// Whom a line with this WHOSE is for: None is the game itself.
fn whomFor<'a>(whose: &str, all: &'a [Who]) -> Result<Vec<Option<&'a Who>>> {
    let isFor: fn(&Who, &[Who]) -> bool = match whose {
        "" => return Ok(vec![None]),
        "player" => |_, _| true,
        "human" => |who, _| who.isHuman,
        "computer" => |who, _| !who.isHuman,
        "alone" => |who, all| all.iter().all(|it| it.slot == who.slot || isFriend(it, who)),
        _ => return Err(format!("nobody is {whose}")),
    };
    Ok(all.iter().filter(|who| isFor(who, all)).map(Some).collect())
}
fn linesFor(rules: &Rules, all: &[Who]) -> Vec<EventLine> {
    let count = all.len().to_string();
    rules.TheEvents.iter().map(|line| EventLine { does: line.does, words: line.words.iter().map(|word| word.replace("<players>", &count)).collect() }).collect()
}

/// The kinds of teams, behind those of the map: when the players are there, and before the teams are.
pub fn addTeams(w: &World, sides: &mut SidesList, game: &GameInfo, rules: &Rules) -> Result<()> {
    if rules.eventArmy().is_none() {
        return Ok(());
    }
    let all = whoPlays(w, game, sides);
    for line in linesFor(rules, &all).iter().filter(|line| line.does == EventWord::Team) {
        for me in whomFor(&line.words[1], &all)? {
            let words = mine(&line.words, me);
            let [name, _, owner, things, free, born, died, idle] = &words[..] else { return no(&words) };
            let side = playerNamed(w, sides, owner).map(|player| w[player].m_side.clone()).unwrap_or_default();
            let isHis = |thing: &&str| {
                let it = rules.TheNameKeyGenerator.findKey(thing.as_bytes()).map(|key| rules.TheThingFactory.find(key)).filter(|it| it.is_some());
                it.is_some_and(|it| rules.TheThingFactory[rules.TheThingFactory.getFinalOverride(it)].m_defaultOwningSide == side)
            };
            let its = things.split(' ').find(isHis).or(things.split(' ').next()).unwrap_or_default();
            let info = TeamTemplateInfo {
                m_unitsInfo: vec![TCreateUnitsInfo { minUnits: 1, maxUnits: 1, unitThingName: its.into() }],
                m_isAIRecruitable: free == "1",
                m_scriptOnCreate: born.as_str().into(),
                m_scriptOnUnitDestroyed: died.as_str().into(),
                m_scriptOnIdle: idle.as_str().into(),
                ..Default::default()
            };
            sides.m_teamrec.push(TeamsInfo { teamName: name.as_str().into(), teamOwner: owner.as_str().into(), teamIsSingleton: false, info })
        }
    }
    Ok(())
}
/// All scripts, which belong to the army: when the teams are there
pub fn addScripts(w: &World, sides: &mut SidesList, game: &GameInfo, rules: &Rules) -> Result<()> {
    let Some(army) = rules.eventArmy().and_then(|_| sides.numberOf(PACK_ARMY)) else { return Ok(()) };
    let all = whoPlays(w, game, sides);
    let lines = linesFor(rules, &all);
    let mut scripts = Vec::new();
    for (at, line) in lines.iter().enumerate().filter(|(_, line)| line.does == EventWord::Script) {
        let body = lines[at + 1..].iter().take_while(|line| matches!(line.does, EventWord::If | EventWord::Or | EventWord::Do | EventWord::Else)).count();
        for me in whomFor(&line.words[1], &all)? {
            scripts.push(scriptOf(&line.words, &lines[at + 1..at + 1 + body], me, &all)?)
        }
    }
    sides.m_sides[army as usize].m_scripts.get_or_insert_default().m_firstScript.splice(0..0, scripts);
    Ok(())
}
/// When somebody has lost, if the events say it otherwise
pub fn beaten(rules: &Rules) -> i32 {
    let said = rules.TheEvents.iter().find(|line| line.does == EventWord::Beaten);
    match said.map(|line| &line.words[0][..]) {
        Some("units") => VictoryType::VICTORY_NOUNITS.0,
        Some("all") => VictoryType::VICTORY_NOUNITS.0 | VictoryType::VICTORY_NOBUILDINGS.0,
        Some("events") => players::VICTORY_BY_EVENTS,
        _ => VictoryType::VICTORY_NOBUILDINGS.0,
    }
}
