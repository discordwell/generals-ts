//! Every class of modules can be made, saves itself, and is the same again when it is loaded.

use object::*;
use saves::{Linked, Names};
use std::sync::Arc;
use thing::ObjectMembers;
use threads::Threads;
use world::{ClassInfo, Order, World};
use xfer::{XferLoad, XferSave};

/// An object with one module of this class
fn with(class: &'static ClassInfo, order: Order) -> (World, Obj, Arc<Rules>) {
    let mut rules = Rules::default();
    // As a file has them: bodies and bodies in motion with a line, the others with none. The helpers have no data of their own.
    let read = |rules: &mut Rules, text: &str| {
        let module = TheModuleFactory.iter().find(|it| it.class == class.number)?;
        (module.newModuleData)(&mut INI::new(text.as_bytes(), b"", INILoadType::INI_LOAD_OVERWRITE, None), rules).ok()
    };
    let mut data: Box<dyn ModuleData> = ["MaxHealth =300\nInitialHealth =200\nEnd\n", "Mass =50\nEnd\n", "End\n"]
        .iter()
        .find_map(|text| read(&mut rules, text))
        .unwrap_or_else(|| Box::new(UpdateModuleData::default()));
    data.setModuleTagNameKey(rules.TheNameKeyGenerator.nameToKey(b"tag"));
    let data = rules.moduleDatas.push(data);
    let key = rules.TheNameKeyGenerator.nameToKey(b"thing");
    let template = ThingTemplate {
        m_nameString: "thing".into(),
        m_behaviorModuleInfo: vec![ModuleInfo { class: class.number, data, ..Default::default() }],
        ..Default::default()
    };
    let template = rules.TheThingFactory.put(key, template, false);
    let rules = Arc::new(rules);
    let mut w = logic::begin(order, 7, rules.clone(), 2, Arc::new(Threads::new(1)));
    let object = w.now(Obj::default(), |w| logic::construct(w, template, None, Default::default()));
    (w, object, rules)
}
fn saved(w: &mut World, object: Obj, rules: &Arc<Rules>) -> Vec<u8> {
    let (mut to, mut names) = (XferSave::default(), Names::new(rules.clone()));
    w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut to, names: &mut names })).unwrap();
    to.data
}

#[test]
fn every_class_of_modules_is_the_same_after_loading() {
    for module in logic::MODULES {
        for order in [Order::Exact, Order::Fast(1)] {
            let (mut w, object, rules) = with(module.class, order);
            // The first time a machine without a state gets its first one.
            saved(&mut w, object, &rules);
            let bytes = saved(&mut w, object, &rules);
            let (mut w, object, rules) = with(module.class, order);
            let (mut from, mut names) = (XferLoad::new(&bytes), Names::new(rules.clone()));
            let result = w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names }));
            assert_eq!((result, from.position()), (Ok(()), bytes.len()), "{}", module.class.name);
            assert!(saved(&mut w, object, &rules) == bytes, "{}", module.class.name)
        }
    }
}
