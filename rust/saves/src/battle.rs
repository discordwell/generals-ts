//! `saves battle`: a saved game of computer players runs on to its end, and a line for each minute says how they stand.

use crate::facts::{Facts, sumOfThings};
use economy::workOf;
use enums::*;
use object::*;
use players::VictoryConditions;
use scripts::{Parameter, Script, ScriptEngine, actionTemplate, conditionTemplate};
use std::collections::BTreeMap;
use std::time::Instant;
use world::{Idx, World};

/// Of one player: what he has, finished and alive
fn stands(w: &mut World, player: Idx<Player>) -> String {
    let (row, now) = (&w[player], w.frame * 30 / w.steps());
    let name = text::shown(&row.m_side);
    let (money, made, used) = (row.m_money.m_money, row.m_energy.m_energyProduction, row.m_energy.m_energyConsumption);
    let score = &row.m_scoreKeeper;
    let counts =
        format!("built {} lost {}, units {} lost {}", score.m_totalBuildingsBuilt, score.m_totalBuildingsLost, score.m_totalUnitsBuilt, score.m_totalUnitsLost);
    let all = w.now_nobody(|w| {
        let all: Vec<Obj> = Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()).collect();
        let is = |kind| all.iter().filter(|it| Object::isKindOf(w, **it, kind)).count();
        (is(KindOfType::KINDOF_STRUCTURE), is(KindOfType::KINDOF_DOZER), is(KindOfType::KINDOF_HARVESTER), all.len())
    });
    format!("{name} ${money} power {made}/{used} houses {} dozers {} trucks {} all {} ({counts}) at {now}", all.0, all.1, all.2, all.3)
}
/// Everything that a player has, by its kind
fn what(w: &mut World, player: Idx<Player>) -> String {
    let mut all = BTreeMap::new();
    w.now_nobody(|w| {
        for it in Player::objects(w, player) {
            let name = text::shown(&Object::getTemplate(w, it).m_nameString).to_string();
            let unfinished = if w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) { " unfinished" } else { "" };
            *all.entry(format!("{name}{unfinished}")).or_insert(0) += 1
        }
    });
    all.iter().map(|(name, count)| format!("{count} {name}")).collect::<Vec<_>>().join(", ")
}

/// What he waits for: buildings that come next, teams in the making, and what his dozers do
fn waits(w: &mut World, player: Idx<Player>) -> String {
    let Some(ai) = w[player].m_ai else { return String::new() };
    let mut text = String::new();
    let all = w.rules::<Rules>().TheThingFactory.iter().map(|(_, it)| text::shown(&it.m_nameString).to_string()).collect::<Vec<_>>();
    let called = |it: ThingTemplateRef| &all[it.index()];
    for info in &w[player].m_pBuildList {
        let isThere = w.find::<Object>(info.m_objectID.0 as u32).is_some();
        if info.m_priorityBuild && !isThere {
            text +=
                &format!("    wants {} at {:.0} {:.0}, {} more\n", text::shown(&info.m_templateName), info.m_location.x, info.m_location.y, info.m_numRebuilds)
        }
    }
    let it = &w[ai];
    text += &format!(
        "    structures: ready {} timer {} delay {}; teams: ready {} timer {} delay {}\n",
        it.m_readyToBuildStructure, it.m_structureTimer, it.m_buildDelay, it.m_readyToBuildTeam, it.m_teamTimer, it.m_teamDelay
    );
    for (queue, name) in [(&it.m_teamBuildQueue, "builds"), (&it.m_teamReadyQueue, "gathers")] {
        for queued in queue {
            let team = queued.m_team.map(|team| text::shown(&w[w[team].m_proto].m_name).to_string());
            let orders: Vec<String> = queued
                .m_workOrders
                .iter()
                .map(|it| format!("{}/{} {} in {}", it.m_numCompleted, it.m_numRequired, called(it.m_thing), it.m_factoryID.0))
                .collect();
            text += &format!("    {name} {team:?} since {}: {}\n", queued.m_frameStarted, orders.join(", "))
        }
    }
    w.now_nobody(|w| {
        for it in
            Player::objects(w, player).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER) || Object::isKindOf(w, *it, KindOfType::KINDOF_HARVESTER))
        {
            let Some(ai) = w[it].m_ai else { continue };
            let at = w[it].getPosition();
            let works = workOf(w, it).map_or(Vec::new(), |work| work.m_task.iter().map(|it| it.m_targetObjectID.0).collect());
            // Of a worker: whether he gathers, is told to, and where
            let gathers = Object::getSupplyTruckAI(w, it).map_or(String::new(), |truck| {
                let (ferries, wants) = (SupplyTruckInterface::isCurrentlyFerryingSupplies(w, truck), SupplyTruckInterface::isForcedIntoWantingState(w, truck));
                format!(", supplies {ferries} {wants} {}", SupplyTruckInterface::getPreferredDockID(w, truck).0)
            });
            text += &format!(
                "    {} at {:.0} {:.0} {:.0}: state {}, works {works:?}{gathers}\n",
                called(w[it].m_template),
                at.x,
                at.y,
                at.z,
                w[ai].getCurrentStateID() as i32
            )
        }
    });
    text
}

/// The scripts that name `word` in what they do or ask, and how their conditions stand for this player
fn scripts(w: &mut World, player: Idx<Player>, word: &str) -> String {
    let all = w.the::<ScriptEngine>().m_scripts.clone();
    let (index, mut text) = (w[player].m_playerIndex as usize, String::new());
    let has = |parms: &[Parameter]| parms.iter().any(|it| text::shown(&it.m_string).contains(word));
    let says = |parms: &[Parameter]| {
        parms
            .iter()
            .map(|it| if it.m_string.is_empty() { format!("{}", it.m_int) } else { text::shown(&it.m_string).to_string() })
            .collect::<Vec<_>>()
            .join(" ")
    };
    let Some(list) = all.lists.get(index).and_then(Option::as_ref) else { return text };
    let mine: Vec<u32> = list.scripts.clone().chain(list.groups.clone().flat_map(|group| all.groups[group as usize].scripts.clone())).collect();
    for (i, script) in mine.into_iter().map(|i| (i as usize, &all.scripts[i as usize])) {
        // What only makes lists of kinds of things
        if script.m_action.len() > 50 {
            continue;
        }
        let isIt = script.m_action.iter().any(|it| has(&it.m_parms) || actionTemplate(it.m_actionType).m_internalName.to_string().contains(word))
            || script.m_condition.iter().flatten().any(|it| has(&it.m_parms))
            || text::shown(&script.m_scriptName).contains(word);
        if !isIt {
            continue;
        }
        let isActive = w.the::<ScriptEngine>().m_isActive[i];
        text += &format!(
            "    {} active {isActive} easy {} at {}\n",
            text::shown(&script.m_scriptName),
            script.m_easy,
            w.the::<ScriptEngine>().m_frameToEvaluateAt[i]
        );
        for (or, conditions) in script.m_condition.iter().enumerate() {
            for condition in conditions {
                let only = Script { m_condition: vec![vec![condition.clone()]], ..script.clone() };
                let holds = w.now_nobody(|w| ScriptEngine::evaluateConditions(w, &only, None, Some(player)));
                text += &format!("        {or} {} {}: {holds}\n", conditionTemplate(condition.m_conditionType).m_internalName, says(&condition.m_parms))
            }
        }
        for action in &script.m_action {
            text += &format!("        -> {} {}\n", actionTemplate(action.m_actionType).m_internalName, says(&action.m_parms))
        }
    }
    text
}

/// Until `last`, or until one is left who has not lost. Frames are the original's.
pub fn battle(mut w: World, last: u32, every: u32, isLong: bool, word: Option<&str>, mut facts: Option<Facts>) {
    let all: Vec<Idx<Player>> = w.the::<PlayerList>().m_players.iter().copied().filter(|it| w[*it].m_isSkirmishAI).collect();
    let mut who = Players::NONE;
    all.iter().for_each(|it| who.set(w[*it].m_playerIndex, true));
    // As a skirmish begins: whoever has no building any more has lost.
    let victory = w.the_mut::<VictoryConditions>();
    (victory.m_players, victory.m_victoryConditions) = (who, VictoryType::VICTORY_NOBUILDINGS.0);
    let (start, first) = (Instant::now(), w.frame);
    let inFrame = w.steps() / 30;
    while w.frame < last * inFrame {
        logic::update(&mut w);
        let (now, isOver) = (w.frame / inFrame, w.the::<VictoryConditions>().m_singleAllianceRemaining);
        if let Some(facts) = &mut facts
            && w.frame.is_multiple_of(w.steps())
        {
            facts.look(&w, &all, now);
            let sum = sumOfThings(&mut w);
            println!("x {now} {} {sum:x}", w.random.draws)
        }
        if let Some(facts) = &facts
            && (isOver || w.frame.is_multiple_of(every * inFrame))
        {
            println!("{}", facts.say(&mut w, &all, now))
        }
        if w.frame.is_multiple_of(every * inFrame) {
            for &player in &all {
                println!("{}", stands(&mut w, player));
                if isLong {
                    println!("    {}\n{}", what(&mut w, player), waits(&mut w, player))
                }
                if let Some(word) = word {
                    println!("{}", scripts(&mut w, player, word))
                }
            }
        }
        if isOver {
            break;
        }
    }
    let alive = all.iter().filter(|it| !w[**it].m_isPlayerDead).map(|it| text::shown(&w[*it].m_side).to_string()).collect::<Vec<_>>();
    if facts.is_some() {
        let alive: Vec<u8> = all.iter().filter(|it| !w[**it].m_isPlayerDead).map(|it| w[*it].m_playerIndex).collect();
        println!("over {{\"frame\":{},\"alive\":{alive:?}}}", w.frame / inFrame)
    }
    let took = start.elapsed().as_secs_f64();
    println!(
        "frame {}: left {}. {:.2} ms a step. Not there yet: {}",
        w.frame / inFrame,
        alive.join(" "),
        took * 1000.0 / f64::from(w.frame - first),
        world::missing().join(", ")
    )
}
