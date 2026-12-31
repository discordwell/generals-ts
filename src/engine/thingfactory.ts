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

// Translated to TypeScript and changed: ThingFactory.cpp, ThingFactory.h.

import {
  DrawableStatus, G, GameLogicRandomValue, INI, INILoadType, OBJECT_STATUS_MASK_NONE, SubsystemInterface, TEST_STRING, ThingTemplate,
  type Drawable, type Object, type ObjectStatusMaskType, type Team,
} from './all.ts'

/** Implementation of the thing manager interface singleton */
export class ThingFactory extends SubsystemInterface {
  /** head of linked list */
  m_firstTemplate: ThingTemplate | null = null
  /** next available ID for templates, 16 bits wide; not zero! */
  m_nextTemplateID = 1
  /** all thing templates, for fast lookup. */
  m_templateHashMap: Map<string, ThingTemplate> = new Map()

  override destroy(): void {
    // free all the template data
    this.freeDatabase()
    super.destroy()
  }

  /** Free all data loaded into this template database */
  freeDatabase(): void {
    while (this.m_firstTemplate) {
      const tmpl = this.m_firstTemplate
      this.m_firstTemplate = this.m_firstTemplate.friend_getNextTemplate()
      tmpl.destroy()
    }

    this.m_templateHashMap.clear()
  }

  /** add the thing template passed in, into the database */
  addTemplate(tmplate: ThingTemplate): void {
    // Link it to the list
    tmplate.friend_setNextTemplate(this.m_firstTemplate)
    this.m_firstTemplate = tmplate

    // Add it to the hash table.
    this.m_templateHashMap.set(tmplate.getName(), tmplate)
  }

  /** Create a new template with name 'name' and add to our template list */
  newTemplate(name: string): ThingTemplate {
    const newTemplate = new ThingTemplate()

    // if the default template is present, get it and copy over any data to the new template
    const defaultT = this.findTemplate('DefaultThingTemplate', false)
    if (defaultT) {
      // copy over static data
      newTemplate.set(defaultT)
      newTemplate.setCopiedFromDefault()
    }

    // give template a unique identifier
    newTemplate.friend_setTemplateID(this.m_nextTemplateID)
    this.m_nextTemplateID = (this.m_nextTemplateID + 1) & 0xffff

    // assign name
    newTemplate.friend_setTemplateName(name)

    // add to list
    this.addTemplate(newTemplate)

    // return the newly created template
    return newTemplate
  }

  /** get the first template in our list */
  firstTemplate(): ThingTemplate | null { return this.m_firstTemplate }

  /** get a template given template database name. return null if not found. It is not the final override. */
  findTemplate(name: string, check = true): ThingTemplate | null { return this.findTemplateInternal(name, check) }

  /**
   * Create newTemplate, copy data from final override of 'thingTemplate' to the newly created one,
   * and add newTemplate as the m_override of that final override. NOTE that newTemplate
   * is *NOT* added to master template list, it is a hidden place to store
   * override values for 'thingTemplate'
   */
  newOverride(thingTemplate: ThingTemplate): ThingTemplate {
    // find final override of the 'parent' template
    const child = thingTemplate.friend_getFinalOverride()

    // allocate new template
    const newTemplate = new ThingTemplate()

    // copy data from final override to 'newTemplate' as a set of initial default values
    newTemplate.set(child)
    newTemplate.setCopiedFromDefault()

    newTemplate.markAsOverride()
    child.setNextOverride(newTemplate)

    // return the newly created override for us to set values with etc
    return newTemplate
  }

  override init(): void {}

  /**
   * The reference sets m_nextTemplateID back to the first template's ID + 1 at the end, so that two machines agree in their next game.
   * Electronic Arts' code counts on from game to game.
   */
  override reset(): void {
    // go through all templates and delete any overrides
    for (let t = this.m_firstTemplate; t;) {
      let possibleAdjustment = false
      // t itself can be deleted if it is something created for this map only. Therefore,
      // we need to store what the next item is so that we don't orphan a bunch of templates.
      const nextT = t.friend_getNextTemplate()
      if (t === this.m_firstTemplate) possibleAdjustment = true

      // if stillValid is null after we delete the overrides, then this template was created for
      // this map only. If it also happens to be m_firstTemplate, then we need to update m_firstTemplate
      // as well. Finally, if it was only created for this map, we need to remove the name from the
      // hash map, to prevent any crashes.
      const templateName = t.getName()

      const stillValid = t.deleteOverrides()
      if (stillValid === null && possibleAdjustment) this.m_firstTemplate = nextT

      if (stillValid === null) {
        // Also needs to be removed from the Hash map.
        this.m_templateHashMap.delete(templateName)
      }

      t = nextT
    }
  }

  override update(): void {}

  /** get a template given ID. return null if not found. note, this is not particularly fast (does a linear search). */
  findByTemplateID(id: number): ThingTemplate | null {
    id &= 0xffff // UnsignedShort: callers hand over the Int of a message
    for (let tmpl = this.m_firstTemplate; tmpl; tmpl = tmpl.friend_getNextTemplate()) {
      if (tmpl.getTemplateID() === id) return tmpl
    }
    return null
  }

  /** `check` only asks for a message in a debug build. */
  findTemplateInternal(name: string, check = true): ThingTemplate | null {
    const tIt = this.m_templateHashMap.get(name)
    if (tIt !== undefined) return tIt

    // LOAD_TEST_ASSETS: the reference has this in a debug build only, Electronic Arts' code always.
    if (name.startsWith(TEST_STRING)) {
      const tmplate = this.newTemplate('Un-namedTemplate')

      // load the values
      tmplate.initForLTA(name)

      // Kinda lame, but necessary.
      this.m_templateHashMap.delete('Un-namedTemplate')
      this.m_templateHashMap.set(name, tmplate)

      // add tmplate template to the database
      return this.findTemplateInternal(name)
    }

    return null
  }

  /** request a new object using the given template. this will throw an exception on failure; it will never return null. */
  newObject(tmplate: ThingTemplate | null, team: Team | null, statusBits: ObjectStatusMaskType = OBJECT_STATUS_MASK_NONE): Object {
    if (tmplate === null) throw new Error('ERROR_BAD_ARG')

    const asv = tmplate.getBuildVariations()
    if (asv.length !== 0) {
      const which = GameLogicRandomValue(0, asv.length - 1)
      const tmp = this.findTemplate(asv[which]!)
      if (tmp !== null) tmplate = tmp
    }

    // have the game logic create an object of the correct type.
    // (this will throw an exception on failure.)
    // Added ability to pass in optional statusBits. This is needed to be set prior to
    // the onCreate() calls... in the case of constructing.
    const obj = G.TheGameLogic!.friend_createObject(tmplate, statusBits, team)!

    // run the create function for the thing
    for (const m of obj.getBehaviorModules()) {
      const create = m.getCreate()
      if (!create) continue

      create.onCreate()
    }

    // all objects are part of the partition manager system, add it to that system now
    G.ThePartitionManager!.registerObject(obj)

    obj.initObject()

    return obj
  }

  /** request a new drawable using the given template. */
  newDrawable(tmplate: ThingTemplate | null, statusBits: DrawableStatus = DrawableStatus.DRAWABLE_STATUS_NONE): Drawable {
    if (tmplate === null) throw new Error('ERROR_BAD_ARG')

    return G.TheGameClient!.friend_createDrawable(tmplate, statusBits)!
  }

  /** Parse Object entry */
  static parseObjectDefinition(ini: INI, name: string, reskinFrom: string): void {
    // find existing item if present
    let thingTemplate = G.TheThingFactory!.findTemplateInternal(name, false)
    if (!thingTemplate) {
      // no item is present, create a new one
      thingTemplate = G.TheThingFactory!.newTemplate(name)
      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
        // This ThingTemplate is actually an override, so we will mark it as such so that it properly
        // gets deleted on ::reset().
        thingTemplate.markAsOverride()
      }
    } else if (ini.getLoadType() !== INILoadType.INI_LOAD_CREATE_OVERRIDES) {
      // Two objects of one name: only a debug build complains. The second definition is read over the first.
    } else {
      thingTemplate = G.TheThingFactory!.newOverride(thingTemplate)
    }

    if (reskinFrom !== '') {
      const reskinTmpl = G.TheThingFactory!.findTemplate(reskinFrom)
      if (reskinTmpl) {
        thingTemplate.copyFrom(reskinTmpl)
        thingTemplate.setCopiedFromDefault()
        thingTemplate.setReskinnedFrom(reskinTmpl)
        ini.initFromINI(thingTemplate, thingTemplate.getReskinFieldParse())
      } else {
        throw new Error(`INI_INVALID_DATA: ObjectReskin must come after the original Object (${reskinFrom}, ${name}).`)
      }
    } else {
      ini.initFromINI(thingTemplate, thingTemplate.getFieldParse())
    }

    thingTemplate.validate()

    if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) thingTemplate.resolveNames()
  }

  /** Post process phase after loading the database files */
  override postProcessLoad(): void {
    // go through all thing templates
    for (let thingTemplate = this.m_firstTemplate; thingTemplate; thingTemplate = thingTemplate.friend_getNextTemplate()) {
      // resolve the prerequisite names
      thingTemplate.resolveNames()
    }
  }
}
