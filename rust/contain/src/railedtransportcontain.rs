/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: RailedTransportContain.cpp: a train, which lets people in and out through its dock.

use crate::opencontain::owner;
use crate::*;
use fields::fields;
use object::*;

use ContainModuleInterface as Contain;

fields! {
    #[derive(Clone)]
    pub struct RailedTransportContain : TransportContain, version 1 {

    }
}
class!(RailedTransportContain = classes::RAILED_TRANSPORT_CONTAIN, shared, is TransportContain OpenContain UpdateModule BehaviorModule);

/// getDockUpdateInterface
fn dockOf(w: &W, it: Obj) -> Option<Idx<DockUpdate>> {
    w[it].m_behaviors.iter().find_map(|module| w.down(*module))
}
impl RailedTransportContain {
    pub const MODULE: ModuleClass = ModuleClass { contain: Some(&Self::CONTAIN), exit: Some(&Self::EXIT), ..ModuleClass::of::<Self>() };
    const CONTAIN: Contain = Contain {
        // if we are in transit we cannot exit, when we're in transit, the dock is closed. we can now exit, note we're not extending the base class cause *we* handle it all
        isSpecificRiderFreeToExit: |w, this, _| dockOf(w, owner(w, this)).is_none_or(|dock| w[dock].m_dockOpen),
        onRemoving: |w, this, rider| {
            // extend functionality
            TransportContain::onRemoving(w, this, rider);
            // once we have removed all our contents we are "open" for docking again for more transportation
            if Contain::getContainCount(w, this) == 0
                && let Some(dock) = dockOf(w, owner(w, this))
            {
                w[dock].m_dockOpen = true
            }
        },
        ..TransportContain::CONTAIN
    };
    // A fault of the original: it looks for the dock that unloads by a function that gives nothing here, so nobody leaves the train one by one.
    const EXIT: ExitInterface = ExitInterface { exitObjectViaDoor: |_, _, _, _| {}, ..TransportContain::EXIT };
}
