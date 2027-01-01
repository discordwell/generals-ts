//! Whether money comes in and buildings grow, and if not, why: each truck of a player of a kept game, with what it carries, where it is and what it waits for, each dozer with its work, and each building that is not finished.

use crate::{Words, begin, orders};
use economy::workOf;
use enums::{DozerTask, ObjectStatusTypes};
use line::History;
use object::{DockUpdate, Object, Player, PlayerList, SupplyTruckInterface};
use world::Now;

pub fn trucks(history: &History, words: &Words) -> bool {
    let mut game = begin(history, words);
    for (step, orders) in orders(history) {
        game.frame(orders);
        if step % words.number("every", 600) == 0 {
            game.world.now_nobody(|w| sayTrucks(w, words.get("player").map(|_| words.number("player", 0) as u8)))
        }
    }
    true
}
fn sayTrucks(w: &Now, whose: Option<u8>) {
    let isHe = |it: &world::Idx<Player>| {
        let player = &w[*it];
        whose.map_or(player.m_playerType == enums::PlayerType::PLAYER_HUMAN && player.m_playerIndex > 0, |whose| player.m_playerIndex == whose)
    };
    let Some(player) = w.the::<PlayerList>().m_players.iter().copied().find(isHe) else { return };
    println!("frame {}: money {}, earned {}", w.getFrame(), w[player].m_money.countMoney(), w[player].m_scoreKeeper.m_totalMoneyEarned);
    for it in Player::objects(w, player) {
        let (number, at) = (w.number(it), w[it].getPosition());
        if let Some(dock) = Object::getDockUpdateInterface(w, it) {
            let dock: &DockUpdate = &w[dock];
            let isInside = if dock.m_dockerInside { ", in there" } else { "" };
            println!("   dock {number} at {:.0}, {:.0}: queue {:?}, next {:?}{isInside}", at.x, at.y, dock.m_approachPositionOwners, dock.m_activeDocker)
        }
        if w[it].m_status.test(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            let (name, percent, builder) = (&Object::getTemplate(w, it).m_nameString, w[it].m_constructionPercent, w[it].m_builderID);
            println!("   site {number}, {name}, at {:.0}, {:.0}: {percent:.0} of 100, its builder is {builder:?}", at.x, at.y)
        }
        if let (Some(work), Some(ai)) = (workOf(w, it), w[it].m_ai) {
            let ai = &w[ai];
            let [build, repair, fortify] =
                [DozerTask::DOZER_TASK_BUILD, DozerTask::DOZER_TASK_REPAIR, DozerTask::DOZER_TASK_FORTIFY].map(|task| work.getTaskTarget(task));
            println!(
                "   dozer {number} at {:.0}, {:.0}: builds {build:?}, repairs {repair:?}, fortifies {fortify:?}, now {:?}, state {} of its work and {} of its AI, goal {:.0}, {:.0}{}{}{}",
                at.x,
                at.y,
                work.m_currentTask,
                work.m_dozerMachine.m_currentState,
                ai.m_stateMachine.m_currentState,
                ai.m_stateMachine.m_goalPosition.x,
                ai.m_stateMachine.m_goalPosition.y,
                if ai.m_waitingForPath { ", waits for a way" } else { "" },
                if ai.m_isBlocked { ", blocked" } else { "" },
                if ai.m_isBlockedAndStuck { ", stuck" } else { "" }
            )
        }
        let Some(ai) = Object::getSupplyTruckAI(w, it) else { continue };
        let (ai, boxes, isAtIt) = (&w[ai], SupplyTruckInterface::getNumberBoxes(w, ai), SupplyTruckInterface::isCurrentlyFerryingSupplies(w, ai));
        let docking = ai.m_states.map(|states| w[states].m_machine.m_currentState);
        println!(
            "   truck {number} at {:.0}, {:.0}: {boxes} boxes, {}state {}, {docking:?} at the dock {:?}{}{}",
            at.x,
            at.y,
            if isAtIt { "" } else { "does something else, " },
            ai.m_stateMachine.m_currentState,
            ai.m_stateMachine.m_goalObjectID,
            if ai.m_isBlocked { ", blocked" } else { "" },
            if ai.m_isBlockedAndStuck { ", stuck" } else { "" }
        )
    }
}
