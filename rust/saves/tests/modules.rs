//! Every class of modules can be made, saves itself, and is the same again when it is loaded.

use enums::{ModuleInterfaceType, ModuleType};
use object::*;
use saves::{Linked, Names};
use std::sync::Arc;
use thing::ObjectMembers;
use threads::Threads;
use world::{Order, World};
use xfer::{XferLoad, XferSave};

/// An object with one module of this class, out of an INI file that says nothing else of it
fn with(module: &ModuleTemplate, order: Order) -> (World, Obj, Arc<Rules>) {
    let mut rules = Rules::default();
    let word = if module.interfaces & ModuleInterfaceType::MODULEINTERFACE_BODY.0 != 0 { "Body" } else { "Behavior" };
    let text = format!("Object Thing\n  {word} = {} ModuleTag_01\n  End\nEnd\n", module.name);
    INI::new(text.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let template = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Thing").unwrap());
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
    for module in TheModuleFactory.iter().filter(|it| it.moduleType == ModuleType::MODULETYPE_BEHAVIOR) {
        for order in [Order::Exact, Order::Fast(1)] {
            let (mut w, object, rules) = with(module, order);
            // The first time a machine without a state gets its first one.
            saved(&mut w, object, &rules);
            let bytes = saved(&mut w, object, &rules);
            let (mut w, object, rules) = with(module, order);
            let (mut from, mut names) = (XferLoad::new(&bytes), Names::new(rules.clone()));
            let result = w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names }));
            assert_eq!((result, from.position()), (Ok(()), bytes.len()), "{}", module.name);
            assert!(saved(&mut w, object, &rules) == bytes, "{}", module.name)
        }
    }
}
