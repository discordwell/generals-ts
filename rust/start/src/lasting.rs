//! A war that does not end, for whoever wants to see what hours do to the engine: computers beat each other in an hour or two, and then nobody is left to fight.

use crate::newgame::placeNetworkBuildingsForPlayer;
use enums::KindOfType;
use object::{Money, Object, Player, PlayerList};
use players::{MoneyMembers, VictoryConditions};
use world::World;

/// No order of a player's: `keepAlive` in this step. Whoever plays the match again, or works it out beside, finds it among the orders.
pub const KEEP_ALIVE: i32 = 3101;
/// So much money somebody has at least who begins anew
const MONEY: u32 = 20_000;

/// Orders of whoever sits there count beside what the computer does.
pub fn isLasting(w: &World) -> bool {
    let it = w.the::<VictoryConditions>();
    it.m_victoryConditions == 0 && !it.m_players.isEmpty()
}
/// From the first time on nobody is beaten any more, whatever he has lost. Whoever has neither a command center nor anybody who could build one begins anew at his own start, as everybody has begun. Once a second is often enough.
pub fn keepAlive(w: &mut World) {
    w.the_mut::<VictoryConditions>().m_victoryConditions = 0;
    for index in w.the::<VictoryConditions>().m_players.iter() {
        let player = w.the::<PlayerList>().getNthPlayer(index);
        // A program that sits there gives an order now and then and builds nothing: a computer leads the army beside it, one harder than the next. Nothing happens where one does so already.
        w.now(player, |w| scripts::takeOver(w, player, 1 + i32::from(index) % 2));
        let canGoOn = w.now(player, |w| {
            let counts = [KindOfType::KINDOF_COMMANDCENTER, KindOfType::KINDOF_DOZER];
            Player::objects(w, player).any(|it| !w[it].isEffectivelyDead() && counts.iter().any(|kind| Object::isKindOf(w, it, *kind)))
        });
        if canGoOn {
            continue;
        }
        let place = w[player].m_mpStartIndex;
        placeNetworkBuildingsForPlayer(w, place, player);
        let has = w[player].m_money.countMoney();
        w.now(player, |w| Money::deposit(w, player, MONEY.saturating_sub(has)))
    }
}
