//! Not in the original: money that needs no supplies, when more than eight play (`isManyPlayers`): oil and whatever else on the map pays, black markets, supply drop zones, hackers. The original's computers have two or three of these.
//! Among many the supplies are gone after half an hour, and people build dozens.
//!
//! What pays is known by its modules (`earns`), so a building of a pack that makes money is one of them.

use crate::*;
use rules::{
    AutoDepositUpdateModuleData, HackInternetAIUpdateModuleData, ModuleInfo, MoneyCrateCollideModuleData, OCLUpdateModuleData, ObjectCreationListRef,
    ObjectCreationNugget,
};

/// Dollars that lie in a thing of this kind, for whoever picks it up
fn cashInCrate(w: &W, thing: ThingTemplateRef) -> Real {
    let rules = rules(w);
    let modules = rules.thing(thing).m_behaviorModuleInfo.iter();
    modules.filter_map(|module| rules.moduleDatas.find::<MoneyCrateCollideModuleData>(module.data)).map(|crate_| crate_.m_moneyProvided as Real).sum()
}
/// Dollars in all that this list brings
fn cashBroughtBy(w: &W, list: ObjectCreationListRef) -> Real {
    if !list.is_some() {
        return 0.0;
    }
    let cash = |nugget: &ObjectCreationNugget| match nugget {
        ObjectCreationNugget::DeliverPayload(it) => {
            let load = it.m_payload.iter().filter_map(|load| Some(cashInCrate(w, findTemplate(w, &load.m_payloadName)?) * load.m_payloadCount as Real));
            load.sum::<Real>() * it.m_formationSize as Real
        }
        ObjectCreationNugget::Generic(it) => it.m_templates.iter().filter(|thing| thing.is_some()).map(|thing| cashInCrate(w, *thing)).sum(),
        _ => 0.0,
    };
    rules(w).TheObjectCreationListStore[list].m_nuggets.iter().map(cash).sum()
}
/// Dollars a minute that a thing of this kind makes for its owner by itself. 0: none
pub fn earns(w: &W, thing: ThingTemplateRef) -> Real {
    let rules = rules(w);
    let each = |cash: Real, every: u32| cash * (60 * stepsPerSecond(w)) as Real / every.max(1) as Real;
    let of = |module: &ModuleInfo| match module.class {
        classes::AUTO_DEPOSIT_UPDATE => {
            let data = rules.moduleDatas.get::<AutoDepositUpdateModuleData>(module.data);
            if data.m_isActualMoney { each(data.m_depositAmount as Real, data.m_depositFrame) } else { 0.0 }
        }
        classes::OCL_UPDATE => {
            let data = rules.moduleDatas.get::<OCLUpdateModuleData>(module.data);
            each(cashBroughtBy(w, data.m_ocl), (data.m_minDelay + data.m_maxDelay) / 2)
        }
        classes::HACK_INTERNET_AI_UPDATE => {
            let data = rules.moduleDatas.get::<HackInternetAIUpdateModuleData>(module.data);
            each(data.m_regularCashAmount as Real, data.m_cashUpdateDelay)
        }
        _ => 0.0,
    };
    rules.thing(thing).m_behaviorModuleInfo.iter().map(of).sum()
}
/// The same of a thing that is there, with those who sit in it: what an enemy loses who loses it
pub fn worthOf(w: &W, obj: Obj) -> Real {
    let inside = w[obj].m_contain.map_or(0.0, |contain| w[contain].m_containList.iter().map(|rider| earns(w, w[*rider].m_template)).sum());
    earns(w, w[obj].m_template) + inside
}
