// What the crate air says to the page: circles on the ground that show where something comes down, and who is selected by himself. rust/engine/src/twins.rs writes it, logic.ts hands it on.

import { ChinookAIUpdate, ChinookCombatDropState, ChinookFlightStatus, type Drawable, type GameLogic, GameClientRandomValueReal, G, JetAIUpdate, Matrix3D, RadiusDecal, RadiusDecalTemplate, type ShadowType, type Object as Thing, WaveGuideUpdate } from '../engine/all.ts'
import type { Words } from './small.ts'
import { ofThisGame } from './thisgame.ts'

/** `kind` in twins.rs. */
const DECAL = 60, DECAL_ENDS = 61, DECAL_MOVES = 62, SELECTED = 63, STRAFED = 64, PARTICLES_AT = 65, WAVE = 66, ROPE = 67, ROPES_FALL = 68

/** By the thing whose they are, and its number for it */
const decals = new Map<string, RadiusDecal>()

/** Of a helicopter that lets people down, by their numbers */
const ropes = new Map<number, Map<number, Drawable>>()

/** Helicopters near the ground, which stir up the dust, and jets that a missile has locked on to */
const flying = ofThisGame(new Set<ChinookAIUpdate | JetAIUpdate>())
export function seeFlight(thing: Thing, status: ChinookFlightStatus, until: number): void {
  const ai = thing.getAIUpdateInterface()
  if (ai instanceof ChinookAIUpdate) ai.m_flightStatus = status
  else if (ai instanceof JetAIUpdate) ai.m_untargetableExpireFrame = until
  else return
  if (status !== ChinookFlightStatus.CHINOOK_FLYING || until !== 0) flying.add(ai)
  else if (flying.delete(ai) && ai instanceof JetAIUpdate) ai.positionLockon(false)
}
const jets = ofThisGame(new Set<JetAIUpdate>())
export function seeJet(thing: Thing): void {
  const ai = thing.getAIUpdateInterface()
  if (ai instanceof JetAIUpdate) jets.add(ai)
}
const above = new Matrix3D(true)
/** Of JetAIUpdate::update what only its drawable has, so that Rust says nothing of it: whoever stands or rolls lower than MinHeight is drawn that high, or his wheels would be in the ground, or in the deck of his carrier. */
function lift(ai: JetAIUpdate): void {
  const jet = ai.getObject()!, draw = jet.getDrawable()
  if (jet.isDestroyed()) jets.delete(ai)
  if (!draw || jet.isEffectivelyDead()) return
  const by = Math.fround(Math.fround(ai.friend_getMinHeight() + jet.getCarrierDeckHeight()) - Math.max(0, jet.getHeightAboveTerrain()))
  if (by > 0) {
    if (draw.getInstanceMatrix().Row[11] === by) return
    above.Set_Z_Translation(by)
    draw.setInstanceMatrix(above)
  } else if (!draw.isInstanceIdentity()) draw.setInstanceMatrix(null)
}
/** Once for each of the logic's steps */
export function fly(): void {
  for (const ai of jets) lift(ai)
  for (const ai of flying) {
    const thing = ai.getObject()!
    if (thing.isDestroyed()) flying.delete(ai)
    else if (ai instanceof ChinookAIUpdate) ai.washGround()
    else ai.buildLockonDrawableIfNecessary(false)
  }
}

/** False: nobody knows this kind. */
export function seeAir(kind: number, isMine: boolean, words: Words, logic: GameLogic): boolean {
  switch (kind) {
    case DECAL: {
      const place = `${words.int} ${words.int}`, player = G.ThePlayerList!.getNthPlayer(words.int), pos = words.coord(), radius = words.real, template = new RadiusDecalTemplate(), decal = new RadiusDecal()
      template.m_minOpacity = words.real
      template.m_maxOpacity = words.real
      template.m_shadowType = words.int as ShadowType
      template.m_opacityThrobTime = words.int
      template.m_color = words.int
      template.m_onlyVisibleToOwningPlayer = words.int !== 0
      template.m_name = words.text
      decals.get(place)?.clear()
      template.createRadiusDecal(pos, radius, player, decal)
      decals.set(place, decal)
      return true
    }
    case DECAL_MOVES: {
      decals.get(`${words.int} ${words.int}`)?.setPosition(words.coord())
      return true
    }
    case STRAFED: {
      const pos = words.coord(), manager = G.TheParticleSystemManager!, template = manager.findTemplate(words.text), system = isMine && template ? manager.createParticleSystem(template) : null
      if (!system) return true
      pos.x += GameClientRandomValueReal(-5, 5)
      pos.y += GameClientRandomValueReal(-5, 5)
      pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
      system.setPosition(pos)
      return true
    }
    case PARTICLES_AT: {
      const at = new Matrix3D()
      for (let i = 0; i < 12; i++) at.Row[i] = words.real
      const manager = G.TheParticleSystemManager!, template = manager.findTemplate(words.text), system = isMine && template ? manager.createParticleSystem(template) : null
      system?.setLocalTransform(at)
      return true
    }
    case WAVE: {
      const thing = logic.findObjectByID(words.int), isOver = words.int !== 0
      if (isOver) G.TheRadar!.refreshTerrain(G.TheTerrainLogic)
      const wave = thing?.getBehaviorModules().find(module => module instanceof WaveGuideUpdate)
      if (!wave || isOver) return true
      if (!wave.m_initialized) wave.makeSpray()
      wave.m_initialized = true
      wave.transformWaveShape()
      wave.doShapeEffects()
      wave.doWaterMotion()
      wave.doShoreEffects()
      return true
    }
    case ROPE: {
      const who = words.int, number = words.int, pos = words.coord(), length = words.real, most = words.real
      const its = logic.findObjectByID(who)?.getAIUpdateInterface(), template = its instanceof ChinookAIUpdate ? G.TheThingFactory!.findTemplate(its.friend_getData().m_ropeName) : null
      if (!(its instanceof ChinookAIUpdate) || !template) return true
      const mine = ropes.get(who) ?? new Map<number, Drawable>(), d = its.friend_getData()
      ropes.set(who, mine)
      let rope = mine.get(number)
      if (!rope) {
        rope = G.TheThingFactory!.newDrawable(template)!
        mine.set(number, rope)
        rope.setPosition(pos)
        ChinookCombatDropState.initRopeParms(rope, most, d.m_ropeWidth, d.m_ropeColor, d.m_ropeWobbleLen, d.m_ropeWobbleAmp, d.m_ropeWobbleRate)
      }
      ChinookCombatDropState.setRopeCurLen(rope, length)
      return true
    }
    case ROPES_FALL: {
      const who = words.int, until = logic.getFrame() + words.int, gravity = G.TheWritableGlobalData!.m_gravity
      for (const rope of ropes.get(who)?.values() ?? []) {
        // give it a little kick
        ChinookCombatDropState.setRopeSpeed(rope, gravity * 30, 1e10, gravity)
        rope.setExpirationDate(until)
      }
      ropes.delete(who)
      return true
    }
    case SELECTED: {
      const draw = logic.findObjectByID(words.int)?.getDrawable()
      if (draw && isMine) G.TheInGameUI!.selectDrawable(draw)
      return true
    }
    case DECAL_ENDS: {
      const place = `${words.int} ${words.int}`
      decals.get(place)?.clear()
      decals.delete(place)
      return true
    }
    default: return false
  }
}

/** Once for each of the logic's steps: they throb. */
export const throb = (): void => { for (const decal of decals.values()) decal.update() }
ofThisGame({
  clear(): void {
    for (const decal of decals.values()) decal.clear()
    decals.clear()
    ropes.clear()
  },
})
