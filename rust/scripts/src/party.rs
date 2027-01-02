//! Several people who play a mission together, each with an army of his own (docs/own-armies.md): the party. The map knows one person, and its scripts name him. Here stands what each of their sentences means when he is several. What is not
//! in a list goes for the first alone, who is the map's own, as in the original. Where one person plays alone there is no party, and nobody asks here. src/engine/party.ts has the same lists.

use crate::engine::*;
use crate::scripts::*;
use enums::{Condition_ConditionType as C, KindOfType, Parameter_ParameterType as P, ScriptAction_ScriptActionType as A};
use ground::TerrainLogic;
use object::*;
use players::{ObjectObjectOwner, PlayerMembers};
use teams::*;
use text::AsciiString;
use world::{Idx, Now, W};

/// So many can play one mission.
pub const MOST_MEMBERS: usize = 4;

/// Of a mission that begins without a base: when the opening scene is over, of each kind of unit on the map every second one (with three people every third) is another one's. What there is one of stays the first one's.
pub const EACH_SECOND: f32 = -1.0;

/// Of whom a question about the player is asked
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Asks {
    First,
    /// Does one of them?
    One,
    /// Do all?
    All,
    /// It counts what all have together: `together`.
    Together,
}
pub fn asks(condition: C) -> Asks {
    match condition {
        C::PLAYER_ALL_DESTROYED
        | C::PLAYER_ALL_BUILDFACILITIES_DESTROYED
        | C::PLAYER_HAS_NO_POWER
        | C::SKIRMISH_PLAYER_IS_OUTSIDE_AREA
        | C::TEAM_DESTROYED
        | C::TEAM_STATE_IS_NOT
        | C::TEAM_INSIDE_AREA_ENTIRELY
        | C::TEAM_OUTSIDE_AREA_ENTIRELY
        | C::TEAM_EXITED_AREA_ENTIRELY
        | C::TEAM_ALL_HAS_OBJECT_STATUS => Asks::All,
        C::PLAYER_HAS_CREDITS
        | C::PLAYER_HAS_N_OR_FEWER_BUILDINGS
        | C::PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS
        | C::PLAYER_HAS_OBJECT_COMPARISON
        | C::PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA
        | C::PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA
        | C::PLAYER_LOST_OBJECT_TYPE
        | C::SKIRMISH_VALUE_IN_AREA
        | C::SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED
        | C::SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS => Asks::Together,
        // Which of its words a battle against a general says: once.
        C::SKIRMISH_PLAYER_FACTION | C::START_POSITION_IS => Asks::First,
        _ => Asks::One,
    }
}

/// To whom an action goes that names the player
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Goes {
    First,
    /// Each of them gets it, as much as the one would get.
    ToEach,
    /// A team, a building, a unit: to whoever has fewer of what comes, where they have as many to whoever has less in all, and then this time to one and next time to the other
    ByTurns,
}
/// `isOfHim`: it is he whom its first parameter names, or his team: he does something, or it is done with what is his.
pub fn goes(action: A, isOfHim: bool) -> Goes {
    match action {
        A::TEAM_TRANSFER_TO_PLAYER
        | A::NAMED_TRANSFER_OWNERSHIP_PLAYER
        | A::CREATE_REINFORCEMENT_TEAM
        | A::CREATE_OBJECT
        | A::CREATE_NAMED_ON_TEAM_AT_WAYPOINT
        | A::CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT
        | A::UNIT_SPAWN_NAMED_LOCATION_ORIENTATION => Goes::ByTurns,
        A::PLAYER_TRANSFER_OWNERSHIP_PLAYER | A::TEAM_MERGE_INTO_TEAM | A::TEAM_ATTACK_TEAM | A::NAMED_ATTACK_TEAM if !isOfHim => Goes::ByTurns,
        // A look at the map that has a name is for all of them by itself, and ends for all.
        A::MAP_REVEAL_PERMANENTLY_AT_WAYPOINT | A::SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST | A::PLAYER_REPAIR_NAMED_STRUCTURE => Goes::First,
        _ => Goes::ToEach,
    }
}

impl ScriptEngine {
    pub fn isParty(&self) -> bool {
        self.m_party.len() > 1
    }
    /// The player of this number, or, where he is the first of a party, the member whose turn it is
    pub(crate) fn memberFor(&self, player: u8) -> u8 {
        if self.m_party.first() == Some(&player) { self.m_party[self.m_member as usize] } else { player }
    }
    /// Does one of these parameters name the map's person, or his team?
    fn named(&self, parameters: &[Parameter]) -> Option<usize> {
        parameters.iter().position(|it| matches!(it.m_paramType, P::SIDE | P::TEAM) && self.m_partyNames.contains(&it.m_string))
    }
    /// How scripts call the first
    pub(crate) fn namesOfFirst(&self) -> Vec<AsciiString> {
        let Some(name) = self.m_party.first().and_then(|first| self.m_playerNames.get(*first as usize)) else { return Vec::new() };
        let dummy = if self.m_isChallengeCampaign { &[THE_PLAYER, TEAM_THE_PLAYER][..] } else { &[] };
        let team = [b"team", &name[..]].concat();
        [name.clone(), team.into(), LOCAL_PLAYER.into()].into_iter().chain(dummy.iter().map(|it| (*it).into())).collect()
    }
}

/// All of the party where the first is meant, else him alone
pub(crate) fn together(w: &W, player: Idx<Player>) -> [Option<Idx<Player>>; MOST_MEMBERS] {
    let (it, mut all) = (engine(w), [None; MOST_MEMBERS]);
    all[0] = Some(player);
    if it.isParty() && it.m_party[0] == w[player].m_playerIndex {
        for (place, member) in all.iter_mut().zip(&it.m_party) {
            *place = Some(w.the::<PlayerList>().getNthPlayer(*member))
        }
    }
    all
}
/// By whose command centre he has the battles against generals find out which side he is, and choose what is shown and said: that goes by the first one, whatever side the others have.
pub(crate) fn isAskedForSide(w: &W, first: Idx<Player>, member: Idx<Player>, kinds: &[ThingTemplateRef]) -> bool {
    let asksFor = |player: Idx<Player>| {
        let side = w[player].m_playerTemplate;
        let building = side.is_some().then(|| crate::conditions::findTemplate(w, &rules(w).ThePlayerTemplateStore[side].m_startingBuilding)).flatten();
        building.is_some_and(|building| kinds.iter().any(|it| rules(w).isEquivalentTo(*it, building)))
    };
    first != member && asksFor(member) && !asksFor(first)
}
pub(crate) fn evaluate(w: &mut Now, condition: &Condition, ask: fn(&mut Now, &Condition) -> bool) -> bool {
    let whom = if engine(w).named(&condition.m_parms).is_some() { asks(condition.m_conditionType) } else { Asks::First };
    if matches!(whom, Asks::First | Asks::Together) {
        return ask(w, condition);
    }
    // Each is asked, also when the answer is known: some questions note what they have seen. Of whoever has left nothing is known: he would have power enough for ever.
    let (mut count, asked) = (0, living(w));
    for member in asked.iter().copied() {
        w.the_mut::<ScriptEngine>().m_member = member;
        count += ask(w, condition) as usize
    }
    w.the_mut::<ScriptEngine>().m_member = 0;
    if whom == Asks::All { count == asked.len() } else { count > 0 }
}
pub(crate) fn act(w: &mut Now, action: &ScriptAction, does: impl Fn(&mut Now)) {
    let named = engine(w).named(&action.m_parms);
    // What the map makes for him belongs to a team of his.
    let team = if action.m_actionType == A::CREATE_REINFORCEMENT_TEAM { teamForThem(w, &action.m_parms[0]) } else { None };
    let whom = if named.is_some() || team.is_some() { goes(action.m_actionType, named == Some(0)) } else { Goes::First };
    let members = engine(w).m_party.len() as u8;
    let of = |w: &mut Now, member: u8| {
        w.the_mut::<ScriptEngine>().m_member = member;
        does(w);
        w.the_mut::<ScriptEngine>().m_member = 0
    };
    match whom {
        Goes::First => does(w),
        Goes::ToEach => (0..members).for_each(|member| of(w, member)),
        Goes::ByTurns => {
            if let Some(member) = whoseAlready(w, action) {
                let member = whoNeedsBuilder(w, action, member);
                return of(w, member);
            }
            if let Some(member) = whoseBaseIsNear(w, action) {
                return of(w, member);
            }
            let party = living(w);
            // Whoever is attacked is another one each time. He is given nothing, so it does not matter what he has.
            if matches!(action.m_actionType, A::TEAM_ATTACK_TEAM | A::NAMED_ATTACK_TEAM) {
                let member = nextOf(w, &party);
                return of(w, member);
            }
            let kinds = whatComes(w, action, team);
            let hasBuilder = kinds.iter().any(|it| rules(w).thing(*it).isKindOf(KindOfType::KINDOF_DOZER));
            let has: Vec<i32> = party
                .iter()
                .map(|member| {
                    let player = playerAt(w, *member);
                    // Who builds is as good as another who builds, whatever his side: without one he could do nothing with his money.
                    if hasBuilder {
                        return peopleOf(w, player).into_iter().filter(|it| isBuilder(w, *it)).count() as i32;
                    }
                    Player::countObjectsByThingTemplate(w, player, &kinds, true, false).into_iter().sum()
                })
                .collect();
            let least = has.iter().min().copied().unwrap_or(0);
            // Where they have as many of it, whoever has less in all. After that by turns, and the second is the first who gets something.
            let inAll = |member: u8| peopleOf(w, playerAt(w, member)).into_iter().filter(|it| !w[*it].isEffectivelyDead()).count();
            let poorest: Vec<(u8, usize)> = party.iter().zip(&has).filter(|(_, has)| **has == least).map(|(member, _)| (*member, inAll(*member))).collect();
            let fewest = poorest.iter().map(|(_, count)| *count).min().unwrap_or(0);
            let these: Vec<u8> = poorest.iter().filter(|(_, count)| *count == fewest).map(|(member, _)| *member).collect();
            let member = nextOf(w, &these);
            if let Some(team) = team {
                let player = playerAt(w, member);
                TeamPrototype::setControllingPlayer(w, team, player)
            }
            of(w, member)
        }
    }
}
fn isBuilder(w: &W, obj: Obj) -> bool {
    Object::isKindOf(w, obj, KindOfType::KINDOF_DOZER) && !w[obj].isEffectivelyDead()
}
/// Some maps send somebody who builds for each that is lost, always by a team of one name, and that is one's already. Who is on his way is nobody's yet: when he is handed over he goes to whoever has the fewest who build. The whole kind of
/// team goes along, and so whoever has come by it before leaves it, and stays whose he is.
fn whoNeedsBuilder(w: &mut Now, action: &ScriptAction, already: u8) -> u8 {
    let named = action.m_parms.first().filter(|_| action.m_actionType == A::TEAM_TRANSFER_TO_PLAYER);
    let Some(team) = named.and_then(|it| ScriptEngine::getTeamNamed(w, it.getString())) else { return already };
    if !Team::members(w, team).any(|it| isBuilder(w, it)) {
        return already;
    }
    let (kind, extent) = (w[team].m_proto, w.the::<TerrainLogic>().getExtent());
    let isOfKind = |w: &W, obj: Obj| w[obj].m_team.is_some_and(|it| w[it].m_proto == kind);
    let isOnWay =
        |w: &W, obj: Obj| isOfKind(w, obj) && (w[obj].m_team == Some(team) || w[obj].m_containedBy.is_some() || !extent.isInRegionNoZ(w[obj].getPosition()));
    let has = |member: u8| peopleOf(w, playerAt(w, member)).into_iter().filter(|it| isBuilder(w, *it) && !isOnWay(w, *it)).count();
    let has: Vec<(u8, usize)> = living(w).into_iter().map(|member| (member, has(member))).collect();
    let least = has.iter().map(|(_, count)| *count).min().unwrap_or(0);
    let Some((needs, _)) = has.iter().find(|(_, count)| *count == least).filter(|_| !has.contains(&(already, least))) else { return already };
    let owner = playerAt(w, already);
    for obj in peopleOf(w, owner) {
        if isOfKind(w, obj) && !isOnWay(w, obj) {
            Object::setTeam(w, obj, w[owner].m_defaultTeam)
        }
    }
    *needs
}
fn playerAt(w: &W, member: u8) -> Idx<Player> {
    w.the::<PlayerList>().getNthPlayer(engine(w).m_party[member as usize])
}
/// Those whose army somebody still leads, by their places in `m_party`: what one had who has left for good is another one's (MSG_SELF_DESTRUCT). Where that goes for nobody it is all of them.
fn living(w: &W) -> Vec<u8> {
    let all: Vec<u8> = (0..engine(w).m_party.len() as u8).collect();
    let alive: Vec<u8> = all.iter().copied().filter(|member| !w[playerAt(w, *member)].isPlayerDead()).collect();
    if alive.is_empty() { all } else { alive }
}
/// All that he has is another one's from now on. Teams to which the map has given a name stay together and keep it: else a script would take one that has gone over for one that has fallen, and a mission can be lost by that.
pub fn leaveTo(w: &mut Now, heir: u8, him: u8) {
    let [hisOwn, theHeir] = [him, heir].map(|it| w.the::<PlayerList>().getNthPlayer(it));
    let own = w[hisOwn].m_defaultTeam.map(|team| w[team].m_proto);
    let named: Vec<_> = w[hisOwn].m_playerTeamPrototypes.iter().copied().filter(|kind| Some(*kind) != own).collect();
    let look: &W = w;
    let teams = named.iter().flat_map(|kind| look[*kind].m_teamInstances.iter().copied());
    let people: Vec<(Obj, Idx<Team>)> = teams.flat_map(|team| Team::members(look, team).map(move |it| (it, team))).collect();
    Player_transferAssetsFromThat(w, heir, him);
    for kind in named {
        TeamPrototype::setControllingPlayer(w, kind, theHeir)
    }
    for (obj, team) in people {
        if Object::getControllingPlayer(w, obj) == Some(theHeir) {
            Object::setTeam(w, obj, Some(team))
        }
    }
}
/// By turns among all, and who is none of these is passed over.
fn nextOf(w: &mut Now, these: &[u8]) -> u8 {
    let it = w.the_mut::<ScriptEngine>();
    it.m_gifts = it.m_gifts.wrapping_add(1);
    let (turn, members) = (it.m_gifts, it.m_party.len() as u32);
    (0..members).map(|at| (turn.wrapping_add(at) % members) as u8).find(|member| these.contains(member)).unwrap_or(0)
}
/// Who can be chosen, by their numbers: who rides in something goes where it goes.
pub fn peopleOf(w: &W, player: Idx<Player>) -> Vec<Obj> {
    let mut people: Vec<Obj> = Player::objects(w, player).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_SELECTABLE)).collect();
    people.sort_by_key(|it| w.getID(*it));
    people
}
/// Whoever plays may give orders from now on.
pub(crate) fn openingIsOver(w: &mut Now) {
    if !std::mem::take(&mut w.the_mut::<ScriptEngine>().m_isToShare) {
        return;
    }
    let (first, members) = (playerAt(w, 0), living(w).into_iter().map(|it| playerAt(w, it)).collect::<Vec<_>>());
    let extent = w.the::<TerrainLogic>().getExtent();
    let mut kinds: Vec<(ThingTemplateRef, usize)> = Vec::new();
    for obj in peopleOf(w, first) {
        if Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE) || w[obj].m_containedBy.is_some() || !extent.isInRegionNoZ(w[obj].getPosition()) {
            continue;
        }
        let kind = w[obj].m_template;
        let at = kinds.iter().position(|(it, _)| *it == kind).unwrap_or(kinds.len());
        if at == kinds.len() {
            kinds.push((kind, 0))
        }
        let his = members[kinds[at].1 % members.len()];
        kinds[at].1 += 1;
        if his != first {
            let (team, riders) = (w[his].m_defaultTeam, w[obj].m_contain.map_or(Vec::new(), |it| ContainModuleInterface::getContainedItemsList(w, it)));
            riders.into_iter().chain([obj]).for_each(|it| Object::setTeam(w, it, team))
        }
    }
}
/// What changes hands and is one's of them already stays his: a team takes all others of its name along, and who loses somebody by it may get a new one by a script, for ever.
fn whoseAlready(w: &W, action: &ScriptAction) -> Option<u8> {
    let what = action
        .m_parms
        .first()
        .filter(|_| matches!(action.m_actionType, A::TEAM_TRANSFER_TO_PLAYER | A::NAMED_TRANSFER_OWNERSHIP_PLAYER | A::TEAM_MERGE_INTO_TEAM))?;
    let owner = if what.m_paramType == P::UNIT {
        Object::getControllingPlayer(w, engine(w).getUnitNamed(what.getString())?)?
    } else {
        Team::getControllingPlayer(w, ScriptEngine::getTeamNamed(w, what.getString())?)
    };
    engine(w).m_party.iter().position(|it| *it == w[owner].m_playerIndex).map(|at| at as u8)
}
/// A building that changes hands by itself goes to whoever has a building of his own nearest to it. Else one has in the middle of his base what is the other one's.
fn whoseBaseIsNear(w: &W, action: &ScriptAction) -> Option<u8> {
    let what = action.m_parms.first().filter(|_| action.m_actionType == A::NAMED_TRANSFER_OWNERSHIP_PLAYER)?;
    let building = engine(w).getUnitNamed(what.getString()).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE))?;
    let at = w[building].getPosition();
    let far = |member: &u8| {
        let player = w.the::<PlayerList>().getNthPlayer(*member);
        let his = Player::objects(w, player).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)).map(|it| {
            let (dx, dy) = (w[it].getPosition().x - at.x, w[it].getPosition().y - at.y);
            dx * dx + dy * dy
        });
        his.min_by(f32::total_cmp)
    };
    let all = engine(w).m_party.iter().enumerate().filter_map(|(at, member)| Some((at as u8, far(member)?)));
    all.min_by(|a, b| a.1.total_cmp(&b.1)).map(|(at, _)| at)
}
/// Which things these are, as far as the action says it
fn whatComes(w: &W, action: &ScriptAction, kind: Option<Idx<TeamPrototype>>) -> Vec<ThingTemplateRef> {
    let named = |name: &AsciiString| crate::conditions::findTemplate(w, name);
    let of = |obj: Obj| w[obj].m_template;
    let mut all: Vec<ThingTemplateRef> = match kind {
        Some(kind) => w[kind].m_teamTemplate.m_unitsInfo.iter().filter(|it| it.maxUnits > 0).filter_map(|it| named(&it.unitThingName)).collect(),
        None => match action.m_parms.iter().find(|it| matches!(it.m_paramType, P::OBJECT_TYPE | P::UNIT | P::TEAM)) {
            Some(it) if it.m_paramType == P::UNIT && action.m_actionType == A::NAMED_TRANSFER_OWNERSHIP_PLAYER => {
                engine(w).getUnitNamed(it.getString()).map(of).into_iter().collect()
            }
            Some(it) if it.m_paramType == P::TEAM => {
                ScriptEngine::getTeamNamed(w, it.getString()).into_iter().flat_map(|team| Team::members(w, team)).map(of).collect()
            }
            _ => action.m_parms.iter().find(|it| it.m_paramType == P::OBJECT_TYPE).and_then(|it| named(it.getString())).into_iter().collect(),
        },
    };
    all.sort_by_key(|it| it.index());
    all.dedup();
    all
}
/// A kind of team of one of them of which nobody is there any more or yet: who comes now can be another one's. While there are some the next ones go where they have gone, since scripts call all of them by one name.
fn teamForThem(w: &W, name: &Parameter) -> Option<Idx<TeamPrototype>> {
    let team = TeamFactory::findTeamPrototype(w, name.getString())?;
    let isFree = w[team].m_teamInstances.iter().all(|team| !Team::hasAnyObjects(w, *team));
    (isFree && engine(w).m_party.contains(&w[team].m_owningPlayer)).then_some(team)
}
