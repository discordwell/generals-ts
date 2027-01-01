//! Who plays: money, power, who is whose friend, which things belong to whom, upgrades, sciences, what may be built and what it costs, and who has lost. The structs stand in `object` (player.rs).
//!
//! What changes a player is a deed (`&mut Now`): he has no turn, and what he has is shared by all who are his.

mod beacon;
mod buildcost;
mod energy;
mod money;
mod ownership;
mod player;
mod playerlist;
mod science;
mod scorekeeper;
mod team;
mod upgrade;
mod victoryconditions;
pub use beacon::*;
pub use buildcost::*;
pub use energy::*;
pub use money::*;
pub use ownership::*;
pub use player::*;
pub use playerlist::*;
pub use science::*;
pub use scorekeeper::*;
pub use team::*;
pub use upgrade::*;
pub use victoryconditions::*;

use enums::PlayerType;
use object::{Object, Player, slots};

/// Puts the functions of this crate into the slots of those who lie below it.
pub fn fill() {
    slots::Object_setTeam.fill(Object::setTeam);
    slots::Object_restoreTeam.fill(|w, this, team| Object::setOrRestoreTeam(w, this, team, true));
    slots::Player_scoreTheKill.fill(Player::scoreTheKill);
    slots::Player_onDisabledEdge.fill(Object::adjustPowerOnDisabledEdge);
    slots::Object_updateUpgradeModules.fill(Object::updateUpgradeModules);
    slots::Player_attemptToPurchaseScience.fill(|w, player, science| {
        let player = getNthPlayer(w, player);
        Player::attemptToPurchaseScience(w, player, science);
    });
    slots::Player_setLogicalRetaliationModeEnabled.fill(|w, player, set| {
        let player = getNthPlayer(w, player);
        w[player].m_logicalRetaliationModeEnabled = set
    });
    slots::Player_isComputer.fill(|w, player| w[getNthPlayer(w, player)].m_playerType == PlayerType::PLAYER_COMPUTER);
    slots::Player_setAttackedBy.fill(|w, player, by| {
        let (player, now) = (getNthPlayer(w, player), w.getFrame());
        w[player].m_attackedBy.set(by, true);
        w[player].m_attackedFrame = now
    });
    slots::Player_isLogicalRetaliationModeEnabled.fill(|w, player| w[getNthPlayer(w, player)].m_logicalRetaliationModeEnabled);
    slots::Object_giveVeterancyUpgrade.fill(Object::giveVeterancyUpgrade);
    slots::Player_transferAssetsFromThat.fill(|w, player, that| {
        let (player, that) = (getNthPlayer(w, player), getNthPlayer(w, that));
        Player::transferAssetsFromThat(w, player, that)
    });
    slots::Player_selfDestruct.fill(selfDestruct);
    slots::Player_placeBeacon.fill(placeBeacon);
    slots::Player_removeBeacons.fill(removeBeacons);
    slots::Player_killPlayer.fill(|w, player| {
        let player = getNthPlayer(w, player);
        Player::killPlayer(w, player)
    });
}
