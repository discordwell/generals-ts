//! Whether money comes in, and if not, why: each truck of a player of a kept game, with what it carries, where it is and what it waits for.

use crate::{Words, begin, orders};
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
        whose.map_or(player.m_playerType == enums::PlayerType::PLAYER_HUMAN && player.m_playerIndex > 1, |whose| player.m_playerIndex == whose)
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
