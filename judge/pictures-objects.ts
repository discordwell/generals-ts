// Orders for judge/pictures.ts that place objects, to see every one of the game in each of its states: the same as PicturesObjects.inl of the reference (tools/original/pictures.patch), order for order.
// judge/objects.ts writes such orders and compares what comes out. The head of PicturesObjects.inl explains them.

import type { BodyDamageType, DisabledType, DrawableID, ModelConditionFlags, ObjectID, StealthLookType, TimeOfDay, UpgradeTemplate, VeterancyLevel, Weather } from '../src/engine/all.ts'

declare const Engine: typeof import('../src/engine/all.ts')

export interface ObjectOrders {
  /** Whether the order was one of these. */
  carryOut(what: string, rest: string): boolean
  beginFrame(): void
  /** Nothing is drawn while the next order is due in more than so many frames. */
  ahead: number
}

/** Runs in the worker of a page that is held. */
export function prepareObjectOrders(): void {
  const { G, ModelConditionFlagType, KindOfType } = Engine
  let held: { draw: DrawableID, flags: ModelConditionFlags }[] = []
  let things: ObjectID[] = []
  let firstThing = 0 // INVALID_ID
  let isQuiet = false

  const placeThing = (rest: string): void => {
    const [x, y, degrees, colour, name, ...words] = rest.split(/\s+/)
    const data = G.TheWritableGlobalData!
    const flags = new Engine.ModelConditionFlags()
    flags.set(ModelConditionFlagType.MODELCONDITION_NIGHT, data.m_timeOfDay === Engine.TimeOfDay.TIME_OF_DAY_NIGHT ? 1 : 0)
    flags.set(ModelConditionFlagType.MODELCONDITION_SNOW, data.m_weather === Engine.Weather.WEATHER_SNOWY ? 1 : 0)
    let [percent, damage, up, isFree] = [-1, -1, 0.3, false]
    for (const word of words) {
      const [what, value] = word.split('=')
      if (word.startsWith('+')) flags.setBitByName(word.slice(1))
      else if (what === 'free') isFree = true
      else if (what === 'percent') percent = Number(value)
      else if (what === 'damage') damage = Number(value)
      else if (what === 'up') up = Number(value)
      else throw new Error(`unknown word ${word}`)
    }
    const found = G.TheThingFactory!.findTemplate(name!, false)
    if (!found) return
    const place = new Engine.Coord3D()
    place.x = Math.fround(Number(x))
    place.y = Math.fround(Number(y))
    place.z = Math.fround(G.TheTerrainLogic!.getGroundHeight(place.x, place.y) + Math.fround(up))
    const angle = Engine.normalizeAngle(Math.fround(Math.fround(Math.fround(Number(degrees)) * Engine.PI) / 180))
    if (firstThing === 0) firstThing = G.TheGameLogic!.getObjectIDCounter()
    if (isQuiet) Engine.InitRandom(Math.trunc(place.x + place.y * 1000) >>> 0)

    // As GameLogic::startNewGame does with the objects of a map.
    if (found.isKindOf(KindOfType.KINDOF_OPTIMIZED_TREE)) {
      const draw = G.TheThingFactory!.newDrawable(found, Engine.DrawableStatus.DRAWABLE_STATUS_NONE)!
      draw.setOrientation(angle)
      draw.setPosition(place)
      G.TheGameClient!.destroyDrawable(draw)
      return
    }
    if (found.isKindOf(KindOfType.KINDOF_PROP)) {
      G.TheTerrainVisual!.addProp(found, place, angle)
      G.TheTacticalView!.forceRedraw() // It looks which ones are to be seen only when the camera moves.
      return
    }
    const obj = G.TheThingFactory!.newObject(found, G.ThePlayerList!.getLocalPlayer()!.getDefaultTeam())
    if (!obj) return
    things.push(obj.getID())
    obj.setOrientation(angle)
    obj.setPosition(place)
    const def = Number(colour) < 0 ? null : G.TheMultiplayerSettings!.getColor(Number(colour))
    if (def) obj.setCustomIndicatorColor(def.getColor())
    if (percent >= 0) obj.setConstructionPercent(percent)
    if (damage >= 0) obj.getBodyModule()?.setDamageState(damage as BodyDamageType)
    if (isFree) return
    obj.setDisabled(Engine.DisabledType.DISABLED_HELD)
    obj.setStatus(Engine.MAKE_OBJECT_STATUS_MASK(Engine.ObjectStatusTypes.OBJECT_STATUS_NO_ATTACK))
    const draw = obj.getDrawable()
    if (draw) held.push({ draw: draw.getID(), flags })
  }

  const clearThings = (): void => {
    held = []
    things = []
    if (firstThing !== 0) for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) if (obj.getID() >= firstThing) G.TheGameLogic!.destroyObject(obj)
    G.TheTerrainRenderObject!.removeAllTrees()
    G.TheTerrainRenderObject!.removeAllProps()
    G.TheTerrainRenderObject!.clearAllScorches()
    ++G.TheScriptEngine!.getBreezeInfo().m_breezeVersion // the trees choose anew how they sway
  }

  const forAllThings = (what: string, number: number): void => {
    const { UPGRADE_TYPE_PLAYER, UPGRADE_TYPE_OBJECT } = Engine.UpgradeType
    const upgrades = [...upgradeTemplates()]
    if (what === 'upgrade') for (const upgrade of upgrades) if (upgrade.getUpgradeType() === UPGRADE_TYPE_PLAYER) G.ThePlayerList!.getLocalPlayer()!.addUpgrade(upgrade, Engine.UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
    for (const [at, id] of things.entries()) {
      const obj = G.TheGameLogic!.findObjectByID(id)
      if (!obj) continue
      if (isQuiet) Engine.InitRandom(at)
      const place = obj.getPosition().clone()
      const direction = obj.getUnitDirectionVector2D()
      place.x = Math.fround(place.x + Math.fround(number * direction.x))
      place.y = Math.fround(place.y + Math.fround(number * direction.y))
      place.z = G.TheTerrainLogic!.getGroundHeight(place.x, place.y)
      if (what === 'move') obj.getAI()?.aiMoveToPosition(place, Engine.CommandSourceType.CMD_FROM_PLAYER)
      else if (what === 'attack') obj.getAI()?.aiAttackPosition(place, Engine.NO_MAX_SHOTS_LIMIT, Engine.CommandSourceType.CMD_FROM_PLAYER)
      else if (what === 'kill') obj.kill()
      else if (what === 'upgrade') {
        for (const upgrade of upgrades) if (upgrade.getUpgradeType() === UPGRADE_TYPE_OBJECT && obj.affectedByUpgrade(upgrade)) obj.giveUpgrade(upgrade)
      } else if (what === 'level') obj.getExperienceTracker()?.setVeterancyLevel(number as VeterancyLevel)
      else if (what === 'look') obj.getDrawable()?.setStealthLook(number as StealthLookType)
      else if (what === 'disable') obj.setDisabled(number as DisabledType)
    }
  }
  const upgradeTemplates = function* (): Generator<UpgradeTemplate> {
    for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) yield upgrade
  }

  const orders: ObjectOrders = {
    ahead: 30,
    carryOut(what, rest) {
      if (what === 'quiet') {
        isQuiet = true
        G.TheWritableGlobalData!.m_useCloudMap = false
      }
      else if (what === 'bare') {
        Engine.HideControlBar(true)
        G.TheGameLogic!.setDrawIconUI(false)
      }
      else if (what === 'ahead') orders.ahead = Number(rest)
      else if (what === 'sky') {
        const [time, weather] = rest.split(/\s+/).map(Number)
        G.TheWritableGlobalData!.m_weather = weather as Weather
        G.TheWritableGlobalData!.setTimeOfDay(time as TimeOfDay)
        G.TheGameClient!.setTimeOfDay(time as TimeOfDay)
      } else if (what === 'thing') placeThing(rest)
      else if (what === 'all') forAllThings(rest.split(' ')[0]!, Number(rest.split(' ')[1] ?? 0))
      else if (what === 'clear') clearThings()
      else if (what !== 'templates') return false // The reference writes a list of them, for judge/objects.ts.
      return true
    },
    beginFrame() {
      for (const [at, { draw, flags }] of held.entries()) {
        const drawable = G.TheGameClient!.findDrawableByID(draw)
        if (!drawable || drawable.getModelConditionFlags().equals(flags)) continue
        if (isQuiet) Engine.InitRandom(at)
        drawable.replaceModelConditionFlags(flags, true) // at once, not when it is drawn: then the order would count
      }
      if (!isQuiet || !G.TheGameLogic!.isInGame()) return
      Engine.InitRandom(G.TheGameLogic!.getFrame())
      G.TheParticleSystemManager!.reset()
    },
  }
  ;(globalThis as unknown as { objectOrders: ObjectOrders }).objectOrders = orders
}
