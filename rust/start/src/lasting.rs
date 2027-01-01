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

/// Whoever has neither a building that counts nor anybody who could build one begins anew at his own start, as everybody has begun. Once a second is often enough: who has lost both still has his soldiers mostly, and a building or two.
pub fn keepAlive(w: &mut World) {
    let (all, beaten) = (w.the::<VictoryConditions>().m_players, w.the::<VictoryConditions>().m_isDefeated);
    for index in all.iter().filter(|it| !beaten.has(*it)) {
        let player = w.the::<PlayerList>().getNthPlayer(index);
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
