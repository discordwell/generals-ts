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

// Translated to TypeScript and changed: GameClient.h, GameClient.cpp and GameClientDispatch.cpp.
//
// Taken over from the reference: a run without a screen (TheGlobalData->m_headless) has dummies for display strings, fonts, mouse and windows, and no keyboard. updateHeadless is its too.
// Left out: what only a debug build draws, the measuring of memory, and the page that update shows for four seconds where the memory is too small. The reference has dropped that page as well,
// and its loop waits for a clock that may stand still here.

import {
  Anim2DCollection, CampaignManager, CommandTranslator, type CommandTranslator_CommandEvaluateType, type Coord3D, CreateIMEManagerInterface, type Display, type DisplayStringManager, DisplayStringManagerDummy,
  DrawGroupInfo, type Drawable, DrawableID, DrawableStatus, Eva, type FontLibrary, FontLibraryDummy, G, GUICommandTranslator, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type,
  type GameWindowManager, GameWindowManagerDummy, GetBriefingTextList, HeaderTemplateManager, HintSpyTranslator, HotKeyManager, HotKeyTranslator, INI, INILoadType, ImageCollection, type InGameUI, KEY_STATE_UP, KeyDefType, type Keyboard, KeyboardIO_StatusType,
  KindOfType, LOGICFRAMES_PER_SECOND, LookAtTranslator, MSEC_PER_LOGICFRAME_REAL, MetaEventTranslator, type Mouse, MouseDummy, type Object, ObjectCreationListFile, ObjectID, ObjectShroudStatus, PlaceEventTranslator,
  type RayEffectData, RayEffectSystem, type Region3D, Relationship, type Scorches, SelectionTranslator, Shell, type Snapshot, type SnowManager, SubsystemInterface, TRANSLATOR_ID_INVALID, TerrainDecalType,
  type TerrainVisual, type ThingTemplate, type TimeOfDay, UpdateDiplomacyBriefingText, type VideoPlayerInterface, WindowTranslator, type Xfer, XferMode, createChallengeGenerals, createLanguageFilter, ref, refTo,
  RTS,
} from './all.ts'

const DRAWABLE_HASH_SIZE = 8192

/** The variables that GameClient::update keeps to itself. */
export const GameClientFile = {
  playSizzle: false,
  lastFrame: 0xffffffff,
}

const textureNames: readonly string[] = [
  'ptspruce01.tga', 'exrktflame.tga', 'cvlimo3_d2.tga', 'exfthrowerstream.tga', 'uvrockbug_d1.tga', 'arcbackgroundc.tga', 'grade3.tga', 'framebasec.tga', 'gradec.tga', 'frametopc.tga',
  'arcbackgrounda.tga', 'arcglow2.tga', 'framebasea.tga', 'gradea.tga', 'frametopa.tga', 'sauserinterface256_002.tga', 'sauserinterface256_001.tga', 'unitbackgrounda.tga',
  'sauserinterface256_004.tga', 'sagentank.tga', 'sauserinterface256_005.tga', 'sagenair.tga', 'sauserinterface256_003.tga', 'sagenspec.tga', 'snuserinterface256_003.tga',
  'snuserinterface256_002.tga', 'unitbackgroundc.tga', 'snuserinterface256_004.tga', 'sngenredarm.tga', 'snuserinterface256_001.tga', 'sngenspewea.tga', 'sngensecpol.tga', 'ciburn.tga',
  'ptmaple02.tga', 'scuserinterface256_005.tga', 'scuserinterface256_002.tga', 'sauserinterface256_006.tga', 'pmcrates.tga',
]

/**
 * The Client message dispatcher, this is the last "translator" on the message
 * stream before the messages go to the network for processing. It gives
 * the client itself the opportunity to respond to any messages on the stream
 * or create new ones to pass along to the network and logic
 */
export class GameClientMessageDispatcher extends GameMessageTranslator {
  override destroy(): void {
    super.destroy()
  }

  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    if (msg.getType() >= GameMessage_Type.MSG_BEGIN_NETWORK_MESSAGES && msg.getType() <= GameMessage_Type.MSG_END_NETWORK_MESSAGES) return GameMessageDisposition.KEEP_MESSAGE
    if (msg.getType() === GameMessage_Type.MSG_NEW_GAME || msg.getType() === GameMessage_Type.MSG_CLEAR_GAME_DATA) return GameMessageDisposition.KEEP_MESSAGE

    if (msg.getType() === GameMessage_Type.MSG_FRAME_TICK) return GameMessageDisposition.KEEP_MESSAGE

    return GameMessageDisposition.DESTROY_MESSAGE
  }
}

export class GameClient_DrawableTOCEntry {
  name: string = ''
  id: number = 0
}

function shouldSaveDrawable(draw: Drawable): boolean {
  if (draw.testDrawableStatus(DrawableStatus.DRAWABLE_STATUS_NO_SAVE)) {
    if (draw.getObject() === null) {
      return false
    }
  }
  return true
}

/**
 * The GameClient class is used to instantiate a singleton which
 * implements the interface to all GameClient operations such as Drawable access and user-interface functions.
 */
export abstract class GameClient extends SubsystemInterface implements Snapshot {
  /** Simulation frame number from server */
  m_frame: number = 0

  /** All of the drawables in the world */
  m_drawableList: Drawable | null = null
  m_drawableVector: (Drawable | null)[] = []

  /** For allocating drawable id's */
  m_nextDrawableID: DrawableID = 1

  /** translators we have used */
  m_translators: number[] = Array.from({ length: 32 }, () => TRANSLATOR_ID_INVALID)
  /** number of translators in m_translators[] */
  m_numTranslators: number = 0
  /** the command translator on the message stream */
  m_commandTranslator: CommandTranslator | null = null

  /** Keeps track of the number of rendered objects -- resets each frame. */
  m_renderedObjectCount: number = 0

  /** the drawable TOC */
  m_drawableTOC: GameClient_DrawableTOCEntry[] = []

  /** the drawables that have registered here during drawablepostdraw */
  m_textBearingDrawableList: Drawable[] = []

  constructor() {
    super()
    // An engine may have run here before.
    GameClientFile.playSizzle = false
    GameClientFile.lastFrame = 0xffffffff
    G.TheDrawGroupInfo = new DrawGroupInfo()
  }

  override destroy(): void {
    G.TheDrawGroupInfo = null

    // clear any drawable TOC we might have
    this.m_drawableTOC.length = 0

    G.TheCampaignManager?.destroy()
    G.TheCampaignManager = null

    // destroy all Drawables
    let nextDraw: Drawable | null
    for (let draw = this.m_drawableList; draw; draw = nextDraw) {
      nextDraw = draw.getNextDrawable()
      GameClient.prototype.destroyDrawable.call(this, draw)
    }
    this.m_drawableList = null

    // delete the ray effects
    G.TheRayEffects?.destroy()
    G.TheRayEffects = null

    // delete the hot key manager
    G.TheHotKeyManager?.destroy()
    G.TheHotKeyManager = null

    // destroy the in-game user interface
    G.TheInGameUI?.destroy()
    G.TheInGameUI = null

    G.TheChallengeGenerals?.destroy()
    G.TheChallengeGenerals = null

    // delete the shell
    G.TheShell?.destroy()
    G.TheShell = null

    G.TheIMEManager?.destroy()
    G.TheIMEManager = null

    // delete window manager
    G.TheWindowManager?.destroy()
    G.TheWindowManager = null

    // delete the font library
    G.TheFontLibrary?.reset()
    G.TheFontLibrary?.destroy()
    G.TheFontLibrary = null

    G.TheMouse?.destroy()
    G.TheMouse = null

    // I had to put in here so that drawables free their track marks before
    // the terrain visual deletes the track laying system. MW

    // destroy the terrain visual representation
    G.TheTerrainVisual?.destroy()
    G.TheTerrainVisual = null

    // destroy the display
    G.TheDisplay?.destroy()
    G.TheDisplay = null

    G.TheHeaderTemplateManager?.destroy()
    G.TheHeaderTemplateManager = null

    G.TheLanguageFilter?.destroy()
    G.TheLanguageFilter = null

    G.TheVideoPlayer?.destroy()
    G.TheVideoPlayer = null

    // destroy all translators
    for (let i = 0; i < this.m_numTranslators; i++) G.TheMessageStream!.removeTranslator(this.m_translators[i]!)
    this.m_numTranslators = 0
    this.m_commandTranslator = null

    G.TheAnim2DCollection?.destroy()
    G.TheAnim2DCollection = null

    G.TheMappedImageCollection?.destroy()
    G.TheMappedImageCollection = null

    G.TheKeyboard?.destroy()
    G.TheKeyboard = null

    G.TheDisplayStringManager?.destroy()
    G.TheDisplayStringManager = null

    G.TheEva?.destroy()
    G.TheEva = null

    G.TheSnowManager?.destroy()
    G.TheSnowManager = null

    super.destroy()
  }

  /** Initialize resources for the game client */
  override init(): void {
    const headless = G.TheWritableGlobalData!.m_headless

    this.setFrameRate(MSEC_PER_LOGICFRAME_REAL) // tell W3D what our expected framerate is

    const ini = new INI()
    // Load the DrawGroupInfo here, before the Display Manager is loaded.
    ini.load('Data\\INI\\DrawGroupInfo.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    // Override the ini values with localized versions:
    if (G.TheGlobalLanguageData && G.TheGlobalLanguageData.m_drawGroupInfoFont.name !== '') {
      G.TheDrawGroupInfo!.m_fontName = G.TheGlobalLanguageData.m_drawGroupInfoFont.name
      G.TheDrawGroupInfo!.m_fontSize = G.TheGlobalLanguageData.m_drawGroupInfoFont.size
      G.TheDrawGroupInfo!.m_fontIsBold = G.TheGlobalLanguageData.m_drawGroupInfoFont.bold
    }

    // create the display string factory
    G.TheDisplayStringManager = headless ? new DisplayStringManagerDummy() : this.createDisplayStringManager()
    if (G.TheDisplayStringManager) {
      G.TheDisplayStringManager.init()
      G.TheDisplayStringManager.setName('TheDisplayStringManager')
    }

    // create the keyboard
    if (!headless) {
      G.TheKeyboard = this.createKeyboard()
      G.TheKeyboard!.init()
      G.TheKeyboard!.setName('TheKeyboard')
    }

    // allocate and load image collection for the GUI and just load the 256x256 ones for now
    G.TheMappedImageCollection = new ImageCollection()
    G.TheMappedImageCollection.load(512)

    // now that we have all the images loaded ... load any animation definitions from those images
    G.TheAnim2DCollection = new Anim2DCollection()
    G.TheAnim2DCollection.init()
    G.TheAnim2DCollection.setName('TheAnim2DCollection')

    // register message translators
    const stream = G.TheMessageStream
    if (stream) {
      //
      // NOTE: Make sure m_translators[] is large enough to accomodate all the translators you
      // are loading here.  See MAX_CLIENT_TRANSLATORS
      //
      this.m_translators[this.m_numTranslators++] = stream.attachTranslator(new WindowTranslator(), 10)
      this.m_translators[this.m_numTranslators++] = stream.attachTranslator(new MetaEventTranslator(), 20)
      this.m_translators[this.m_numTranslators++] = stream.attachTranslator(new HotKeyTranslator(), 25)
      this.m_translators[this.m_numTranslators++] = stream.attachTranslator(new PlaceEventTranslator(), 30)
      this.m_translators[this.m_numTranslators++] = stream.attachTranslator(new GUICommandTranslator(), 40)
      this.m_translators[this.m_numTranslators++] = stream.attachTranslator(new SelectionTranslator(), 50)
      this.m_translators[this.m_numTranslators++] = stream.attachTranslator(new LookAtTranslator(), 60)
      this.m_translators[this.m_numTranslators] = stream.attachTranslator(new CommandTranslator(), 70)
      // we keep a pointer to the command translator because it's useful
      this.m_commandTranslator = stream.findTranslator(this.m_translators[this.m_numTranslators++]!) as CommandTranslator
      this.m_translators[this.m_numTranslators++] = stream.attachTranslator(new HintSpyTranslator(), 100)

      //
      // the client message translator should probably remain as the last reaction of the
      // client before the messages are given to the network for processing.  This
      // lets all systems in the client give events that can be processed by the
      // client message translator
      //
      this.m_translators[this.m_numTranslators++] = stream.attachTranslator(new GameClientMessageDispatcher(), 999999999)
    }

    // create the font library
    G.TheFontLibrary = headless ? new FontLibraryDummy() : this.createFontLibrary()
    if (G.TheFontLibrary) G.TheFontLibrary.init()

    // create the mouse
    G.TheMouse = headless ? new MouseDummy() : this.createMouse()
    G.TheMouse!.parseIni()
    G.TheMouse!.initCursorResources()
    G.TheMouse!.setName('TheMouse')

    // instantiate the display
    G.TheDisplay = this.createGameDisplay()
    if (G.TheDisplay) {
      G.TheDisplay.init()
      G.TheDisplay.setName('TheDisplay')
    }

    G.TheHeaderTemplateManager = new HeaderTemplateManager()
    G.TheHeaderTemplateManager.init()

    // create the window manager
    G.TheWindowManager = headless ? new GameWindowManagerDummy() : this.createWindowManager()
    if (G.TheWindowManager) {
      G.TheWindowManager.init()
      G.TheWindowManager.setName('TheWindowManager')
    }

    // create the IME manager
    G.TheIMEManager = CreateIMEManagerInterface()
    if (G.TheIMEManager) {
      G.TheIMEManager.init()
      G.TheIMEManager.setName('TheIMEManager')
    }

    // create the shell
    G.TheShell = new Shell()
    G.TheShell.init()
    G.TheShell.setName('TheShell')

    // instantiate the in-game user interface
    G.TheInGameUI = this.createInGameUI()
    if (G.TheInGameUI) {
      G.TheInGameUI.init()
      G.TheInGameUI.setName('TheInGameUI')
    }

    G.TheChallengeGenerals = RTS.GENERALS ? null : createChallengeGenerals()
    if (G.TheChallengeGenerals) {
      G.TheChallengeGenerals.init()
    }

    G.TheHotKeyManager = new HotKeyManager()
    G.TheHotKeyManager.init()
    G.TheHotKeyManager.setName('TheHotKeyManager')

    // instantiate the terrain visual display
    G.TheTerrainVisual = this.createTerrainVisual()
    if (G.TheTerrainVisual) {
      G.TheTerrainVisual.init()
      G.TheTerrainVisual.setName('TheTerrainVisual')
    }

    // allocate the ray effects manager
    G.TheRayEffects = new RayEffectSystem()
    G.TheRayEffects.init()
    G.TheRayEffects.setName('TheRayEffects')

    G.TheMouse!.init() // finish initializing the mouse.

    // set the limits of the mouse now that we've created the display and such
    if (G.TheMouse) {
      G.TheMouse.setPosition(0, 0)
      G.TheMouse.setMouseLimits()
      G.TheMouse.setName('TheMouse')
    }

    // create the video player
    G.TheVideoPlayer = this.createVideoPlayer()
    if (G.TheVideoPlayer) {
      G.TheVideoPlayer.init()
      G.TheVideoPlayer.setName('TheVideoPlayer')
    }

    // create the language filter.
    G.TheLanguageFilter = createLanguageFilter()
    if (G.TheLanguageFilter) {
      G.TheLanguageFilter.init()
      G.TheLanguageFilter.setName('TheLanguageFilter')
    }

    G.TheCampaignManager = new CampaignManager()
    G.TheCampaignManager.init()

    G.TheEva = new Eva()
    G.TheEva.init()
    G.TheEva.setName('TheEva')

    G.TheDisplayStringManager!.postProcessLoad()

    G.TheSnowManager = this.createSnowManager()
    if (G.TheSnowManager) {
      G.TheSnowManager.init()
      G.TheSnowManager.setName('TheSnowManager')
    }
  }

  /** Reset the game client for a new game */
  override reset(): void {
    this.m_drawableVector.length = 0
    while (this.m_drawableVector.length < DRAWABLE_HASH_SIZE) this.m_drawableVector.push(null)

    // need to reset the in game UI to clear drawables before they are destroyed
    G.TheInGameUI!.reset()

    // destroy all Drawables
    let nextDraw: Drawable | null
    for (let draw = this.m_drawableList; draw; draw = nextDraw) {
      nextDraw = draw.getNextDrawable()
      this.destroyDrawable(draw)
    }
    this.m_drawableList = null

    G.TheDisplay!.reset()
    G.TheTerrainVisual!.reset()
    G.TheRayEffects!.reset()
    G.TheVideoPlayer!.reset()
    G.TheEva!.reset()
    if (G.TheSnowManager) G.TheSnowManager.reset()

    // clear any drawable TOC we might have
    this.m_drawableTOC.length = 0
  }

  /** Return a new unique object id. */
  allocDrawableID(): DrawableID {
    const ret = this.m_nextDrawableID
    this.m_nextDrawableID = (this.m_nextDrawableID + 1) | 0
    return ret
  }

  /** Given a drawable, register it with the GameClient and give it a unique ID. */
  registerDrawable(draw: Drawable): void {
    // assign this drawable a unique ID, this will add it to the fast lookup table too
    draw.setID(this.allocDrawableID())

    // add the drawable to the master list
    draw.prependToList(refTo(this, 'm_drawableList'))
  }

  /** Redraw all views, update the GUI, play sound effects, etc. */
  override update(): void {
    // create the FRAME_TICK message
    const frameMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_FRAME_TICK)
    frameMsg.appendTimestampArgument(this.getFrame())
    const TheGlobalData = G.TheWritableGlobalData!
    const TheDisplay = G.TheDisplay!
    // We need to show the movie first.
    if (TheGlobalData.m_playIntro && !TheDisplay.isMoviePlaying()) {
      if (G.TheGameLODManager && G.TheGameLODManager.didMemPass()) TheDisplay.playLogoMovie('EALogoMovie', 5000, 3000)
      else TheDisplay.playLogoMovie('EALogoMovie640', 5000, 3000)
      TheGlobalData.m_playIntro = false
      TheGlobalData.m_afterIntro = true
      GameClientFile.playSizzle = true
    }

    // Initial Game Codition.  We must show the movie first and then we can display the shell
    if (TheGlobalData.m_afterIntro && !TheDisplay.isMoviePlaying()) {
      if (GameClientFile.playSizzle && TheGlobalData.m_playSizzle) {
        TheGlobalData.m_allowExitOutOfMovies = true
        if (G.TheGameLODManager && G.TheGameLODManager.didMemPass()) TheDisplay.playMovie('Sizzle')
        else TheDisplay.playMovie('Sizzle640')
        GameClientFile.playSizzle = false
      } else {
        TheGlobalData.m_breakTheMovie = true
        TheGlobalData.m_allowExitOutOfMovies = true

        G.TheShell!.showShellMap(true)
        G.TheShell!.showShell()
        TheGlobalData.m_afterIntro = false
      }
    }

    // Update snow particles.
    if (G.TheSnowManager) G.TheSnowManager.UPDATE()

    // update animation 2d collection
    G.TheAnim2DCollection!.UPDATE()

    // update the keyboard
    if (G.TheKeyboard) {
      G.TheKeyboard.UPDATE()
      G.TheKeyboard.createStreamMessages()
    }

    // Update the Eva stuff
    G.TheEva!.UPDATE()

    // update the mouse
    if (G.TheMouse) {
      G.TheMouse.UPDATE()
      G.TheMouse.createStreamMessages()
    }

    if (G.TheInGameUI!.isCameraTrackingDrawable()) {
      const draw = G.TheInGameUI!.getFirstSelectedDrawable()
      if (draw) {
        const pos = draw.getPosition()
        G.TheTacticalView!.lookAt(pos)
      } else G.TheInGameUI!.setCameraTrackingDrawable(false)
    }

    if (TheGlobalData.m_playIntro || TheGlobalData.m_afterIntro) {
      // redraw all views, update the GUI
      TheDisplay.DRAW()
      TheDisplay.UPDATE()
      return
    }

    // update the window system itself
    G.TheWindowManager!.UPDATE()

    // update the video player
    G.TheVideoPlayer!.UPDATE()

    let freezeTime = G.TheTacticalView!.isTimeFrozen() && !G.TheTacticalView!.isCameraMovementFinished()
    freezeTime = freezeTime || G.TheScriptEngine!.isTimeFrozenDebug()
    freezeTime = freezeTime || G.TheScriptEngine!.isTimeFrozenScript()
    freezeTime = freezeTime || G.TheGameLogic!.isGamePaused()
    const localPlayerIndex = G.ThePlayerList ? G.ThePlayerList.getLocalPlayer()!.getPlayerIndex() : 0

    // hack to let client spin fast in network games but still do effects at the same pace. -MDC
    freezeTime = freezeTime || GameClientFile.lastFrame === this.m_frame
    GameClientFile.lastFrame = this.m_frame

    if (!freezeTime) {
      G.TheGhostObjectManager!.updateOrphanedObjects(null, 0)

      // call the update for all client drawables
      let draw = this.firstDrawable()
      while (draw) {
        // update() could free the Drawable, so go ahead and grab 'next'
        const next = draw.getNextDrawable()

        // immobile objects need to take snapshots whenever they become fogged
        // so need to refresh their status.  We can't rely on external calls
        // to getShroudStatus() because they are only made for visible on-screen
        // objects.
        const object = draw.getObject()
        if (object) {
          let ss = object.getShroudedStatus(localPlayerIndex)
          if (ss >= ObjectShroudStatus.OBJECTSHROUD_FOGGED && draw.getShroudClearFrame() !== 0) {
            let limit = 2 * LOGICFRAMES_PER_SECOND
            if (object.isEffectivelyDead()) {
              // extend the time, so we can see the dead plane blow up & crash.
              limit += 3 * LOGICFRAMES_PER_SECOND
            }
            if (G.TheGameLogic!.getFrame() < (limit + draw.getShroudClearFrame()) >>> 0) {
              // It's been less than 2 seconds since we could see them clear, so keep showing them.
              ss = ObjectShroudStatus.OBJECTSHROUD_CLEAR
            }
          }
          draw.setFullyObscuredByShroud(ss >= ObjectShroudStatus.OBJECTSHROUD_FOGGED)
        }
        draw.updateDrawable()
        draw = next
      }
    }

    // update all particle systems
    if (!freezeTime) {
      // update particle systems. The display does the rest while it draws.
      G.TheParticleSystemManager!.setLocalPlayerIndex(localPlayerIndex)
    }

    // update the terrain visuals
    G.TheTerrainVisual!.UPDATE()

    // update display
    TheDisplay.UPDATE()

    // redraw all views, update the GUI
    TheDisplay.DRAW()

    // let display string factory handle its update
    G.TheDisplayStringManager!.update()

    // update the shell
    G.TheShell!.UPDATE()

    // update the in game UI
    G.TheInGameUI!.UPDATE()
  }

  /** A picture between two frames of the logic (FramePacer): the camera scrolls, and what moves is on its way. */
  updateBetween(): void {
    G.TheLookAtTranslator!.scroll()
    G.TheInGameUI!.moveCameraByKeys()
    G.TheDisplay!.drawBetween()
  }

  /**
   * Update particles to prevent accumulation in headless mode. Particles are generated during GameLogic and only cleaned up during rendering. This lets them finish their lifecycle naturally
   * instead of abruptly removing them with reset(). The reference calls it before each frame of the logic, and never update(), when it plays recordings without a screen.
   */
  updateHeadless(): void {
    G.TheParticleSystemManager!.update()
  }

  /** Call the given callback function for each object contained within the given region. */
  iterateDrawablesInRegion<T>(region: Region3D | null, userFunc: (draw: Drawable, userData: T) => void, userData: T): void {
    let nextDrawable: Drawable | null

    for (let draw = this.m_drawableList; draw; draw = nextDrawable) {
      nextDrawable = draw.getNextDrawable()

      const pos = draw.getPosition()!
      if (
        region === null ||
        (pos.x >= region.lo.x && pos.x <= region.hi.x &&
          pos.y >= region.lo.y && pos.y <= region.hi.y &&
          pos.z >= region.lo.z && pos.z <= region.hi.z)
      ) {
        userFunc(draw, userData)
      }
    }
  }

  /**
   * Helper function to update fake GLA structures to become visible to certain players.
   * We should only call this during critical moments, such as changing teams, changing to
   * observer, etc.
   */
  updateFakeDrawables(): void {
    for (let draw = this.getDrawableList(); draw; draw = draw.getNextDrawable()) {
      const object = draw.getObject()

      if (object && object.isKindOf(KindOfType.KINDOF_FS_FAKE)) {
        const rel = G.ThePlayerList!.getLocalPlayer()!.getRelationship(object.getTeam())
        if (rel === Relationship.ALLIES || rel === Relationship.NEUTRAL) draw.setTerrainDecal(TerrainDecalType.TERRAIN_DECAL_SHADOW_TEXTURE)
        else draw.setTerrainDecal(TerrainDecalType.TERRAIN_DECAL_NONE)
      }
    }
  }

  /** Destroy the drawable immediately. */
  destroyDrawable(draw: Drawable | null): void {
    // remove any notion of the Drawable in the in-game user interface
    G.TheInGameUI!.disregardDrawable(draw)

    // remove from the master list
    draw!.removeFromList(refTo(this, 'm_drawableList'))

    //
    // because drawables and objects are tightly coupled, not only MUST we maintain
    // our links in all instances, but it is NECESSARY for the client to actually
    // modify data in the logic, that is the pointer in an object to *this* drawable
    //
    const obj = draw!.getObject()
    if (obj) {
      obj.friend_bindToDrawable(null)
    }

    // remove the drawable from our hash of drawables
    this.removeDrawableFromLookupTable(draw)

    // free storage
    draw!.destroy()
  }

  /** Add drawable to lookup table for fast id searching */
  addDrawableToLookupTable(draw: Drawable | null): void {
    // sanity
    if (draw === null) return

    // add to lookup
    const newID = draw.getID()
    while (newID >= this.m_drawableVector.length) this.m_drawableVector.push(null)

    this.m_drawableVector[newID] = draw
  }

  /** Remove drawable from lookup table of fast id searching */
  removeDrawableFromLookupTable(draw: Drawable | null): void {
    // sanity
    if (draw === null) return

    // remove from table. The C++ writes behind the table when reset() has made it small again and the ID is a high one.
    if (draw.getID() < this.m_drawableVector.length) this.m_drawableVector[draw.getID()] = null
  }

  /** Given an ID, return the associated drawable */
  findDrawableByID(id: DrawableID): Drawable | null {
    if (id === DrawableID.INVALID_DRAWABLE_ID) return null

    if (id < this.m_drawableVector.length) return this.m_drawableVector[id]!

    return null
  }

  /** Load a map into the game interface */
  loadMap(mapName: string): boolean {
    // sanity
    if (mapName === '') return false

    // who calls this?

    return true
  }

  /** Unload a map from the game interface */
  unloadMap(mapName: string): void {
    // who calls this?
  }

  /** Tell all the drawables what time of day it is now */
  setTimeOfDay(tod: TimeOfDay): void {
    let draw = this.firstDrawable()

    while (draw) {
      draw.setTimeOfDay(tod)

      draw = draw.getNextDrawable()
    }
  }

  /** assign all selected drawables to the specified group */
  assignSelectedDrawablesToGroup(group: number): void {}

  /** select all drawables belong to the specifies group */
  selectDrawablesInGroup(group: number): void {}

  addTextBearingDrawable(tbd: Drawable | null): void {
    if (tbd !== null) this.m_textBearingDrawableList.push(tbd)
  }

  flushTextBearingDrawables(): void {
    // WALK THIS LIST AND CALL EACH DRAWABLES TEXTY STUFF
    for (const it of this.m_textBearingDrawableList) it.drawUIText()

    this.m_textBearingDrawableList.length = 0
  }

  evaluateContextCommand(draw: Drawable | null, pos: Coord3D | null, cmdType: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    if (this.m_commandTranslator) return this.m_commandTranslator.evaluateContextCommand(draw, pos, cmdType)
    else return GameMessage_Type.MSG_INVALID
  }

  /** Get the ray effect data for a drawable */
  getRayEffectData(draw: Drawable | null, effectData: RayEffectData | null): void {
    G.TheRayEffects!.getRayEffectData(draw, effectData)
  }

  /** remove the drawble from the ray effects sytem if present */
  removeFromRayEffects(draw: Drawable | null): void {
    G.TheRayEffects!.deleteRayEffect(draw)
  }

  /** frees all shadow resources used by this module - used by Options screen. */
  releaseShadows(): void {
    for (let draw = this.firstDrawable(); draw; draw = draw.getNextDrawable()) draw.releaseShadows()
  }

  /** create shadow resources if not already present. Used by Options screen. */
  allocateShadows(): void {
    for (let draw = this.firstDrawable(); draw; draw = draw.getNextDrawable()) draw.allocateShadows()
  }

  /**
   * Preload assets for the currently loaded map.  Those assets include all the damage states
   * for every building loaded, as well as any faction units/structures we can build and
   * all their damage states
   */
  preloadAssets(timeOfDay: TimeOfDay): void {
    // first, for every drawable in the map load the assets for all states we care about
    for (let draw = this.firstDrawable(); draw; draw = draw.getNextDrawable()) draw.preloadAssets(timeOfDay)

    //
    // now create a temporary drawble for each of the faction things we can create, preload
    // their assets, and dump the drawable
    //
    for (let tTemplate = G.TheThingFactory!.firstTemplate(); tTemplate; tTemplate = tTemplate.friend_getNextTemplate()) {
      // if this isn't one of the objects that can be preloaded ignore it
      if (!tTemplate.isKindOf(KindOfType.KINDOF_PRELOAD) && !G.TheWritableGlobalData!.m_preloadEverything) continue

      // create the drawable and do the preloading
      const draw = G.TheThingFactory!.newDrawable(tTemplate)
      if (draw) {
        // preload the assets
        draw.preloadAssets(timeOfDay)

        // destroy the drawable
        G.TheGameClient!.destroyDrawable(draw)
      }
    }

    const debrisModelNamesGlobalHack = ObjectCreationListFile.debrisModelNamesGlobalHack
    for (const name of debrisModelNamesGlobalHack) {
      G.TheDisplay!.preloadModelAssets(name)
    }
    debrisModelNamesGlobalHack.length = 0

    G.TheControlBar!.preloadAssets(timeOfDay)

    G.TheParticleSystemManager!.preloadAssets(timeOfDay)

    for (const name of textureNames) G.TheDisplay!.preloadTextureAssets(name)
  }

  /** Given a string name, find the drawable TOC entry (if any) associated with it */
  findTOCEntryByName(name: string): GameClient_DrawableTOCEntry | null {
    for (const it of this.m_drawableTOC) if (it.name === name) return it

    return null
  }

  /** Given a drawable TOC identifier, find the drawable TOC if any */
  findTOCEntryById(id: number): GameClient_DrawableTOCEntry | null {
    for (const it of this.m_drawableTOC) if (it.id === id) return it

    return null
  }

  /** Add an drawable TOC entry */
  addTOCEntry(name: string, id: number): void {
    const tocEntry = new GameClient_DrawableTOCEntry()
    tocEntry.name = name
    tocEntry.id = id & 0xffff
    this.m_drawableTOC.push(tocEntry)
  }

  /** Xfer drawable table of contents */
  xferDrawableTOC(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // clear our current table of contents
    this.m_drawableTOC.length = 0

    // xfer the table
    const tocCount = ref(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // generate a new TOC based on the drawables that are in the map
      for (let draw = this.getDrawableList(); draw; draw = draw.getNextDrawable()) {
        if (!shouldSaveDrawable(draw)) continue

        // get the name we're working with
        const templateName = draw.getTemplate()!.getName()

        // if is this drawable name already in the TOC, skip it
        if (this.findTOCEntryByName(templateName) !== null) continue

        // add this entry to the TOC
        this.addTOCEntry(templateName, ++tocCount.value)
      }

      // xfer entries in the TOC
      xfer.xferUnsignedInt(tocCount)

      // xfer each TOC entry
      for (const tocEntry of this.m_drawableTOC) {
        // xfer the name
        xfer.xferAsciiString(refTo(tocEntry, 'name'))

        // xfer the paired id
        xfer.xferUnsignedShort(refTo(tocEntry, 'id'))
      }
    } else {
      const templateName = ref('')
      const id = ref(0)

      // how many entries are we going to read
      xfer.xferUnsignedInt(tocCount)

      // read all the entries
      for (let i = 0; i < tocCount.value; ++i) {
        // read the name
        xfer.xferAsciiString(templateName)

        // read the id
        xfer.xferUnsignedShort(id)

        // add this to the TOC
        this.addTOCEntry(templateName.value, id.value)
      }
    }
  }

  /**
   * Version History:
   * 1: Initial
   * 2: Adding mission briefing history
   * 3: Added block markers around drawable data, no version checking is done and therefore
   *    this version breaks compatibility with previous versions. (CBD)
   */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = 3
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // client frame number
    xfer.xferUnsignedInt(refTo(this, 'm_frame'))

    //
    // note that we do not do the id counter here, we did it in the game state block because
    // it's important to do that part very early in the load process
    //

    //
    // xfer a table of contents that contain thing template and indentifier pairs.  this
    // table of contents is good for this save file only as unique numbers are only
    // generated and stored for the actual things that are on this map
    //
    this.xferDrawableTOC(xfer)

    // drawable count
    const drawableCount = ref(0)
    for (let draw = this.getDrawableList(); draw; draw = draw.getNextDrawable()) {
      if (xfer.getXferMode() === XferMode.XFER_SAVE && !shouldSaveDrawable(draw)) continue
      drawableCount.value = (drawableCount.value + 1) & 0xffff
    }
    xfer.xferUnsignedShort(drawableCount)

    // drawable data
    const objectID = ref<ObjectID>(ObjectID.INVALID_ID)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // iterate all drawables
      for (let draw = this.getDrawableList(); draw; draw = draw.getNextDrawable()) {
        if (!shouldSaveDrawable(draw)) continue

        // get TOC entry for this drawable
        const tocEntry = this.findTOCEntryByName(draw.getTemplate()!.getName())
        if (tocEntry === null) {
          throw new Error('SC_INVALID_DATA')
        }

        // xfer toc id entry
        xfer.xferUnsignedShort(refTo(tocEntry, 'id'))

        // begin data block
        xfer.beginBlock()

        // write the object ID this drawable is attached to
        const object = draw.getObject()
        objectID.value = object ? object.getID() : ObjectID.INVALID_ID
        xfer.xferObjectID(objectID)

        // write snapshot data
        xfer.xferSnapshot(draw)

        // end data block
        xfer.endBlock()
      }
    } else {
      const tocID = ref(0)

      // read all entries
      for (let i = 0; i < drawableCount.value; ++i) {
        // read toc id entry
        xfer.xferUnsignedShort(tocID)

        // find TOC entry with this identifier
        const tocEntry = this.findTOCEntryById(tocID.value)
        if (tocEntry === null) {
          throw new Error('SC_INVALID_DATA')
        }

        // read data block size
        const dataSize = xfer.beginBlock()

        // find matching thing template
        const thingTemplate = G.TheThingFactory!.findTemplate(tocEntry.name)
        if (thingTemplate === null) {
          xfer.skip(dataSize)
          continue
        }

        // read the object ID this drawable is attached to (if any)
        xfer.xferObjectID(objectID)

        //
        // if we have an attached object ID, we won't create a new drawable, we'll use the
        // one that has been created and attached to the object already
        //
        let draw: Drawable | null
        if (objectID.value !== ObjectID.INVALID_ID) {
          const object = G.TheGameLogic!.findObjectByID(objectID.value)

          // sanity
          if (object === null) {
            throw new Error('SC_INVALID_DATA')
          }

          // get the drawable from the object
          draw = object.getDrawable()
          if (draw === null) {
            throw new Error('SC_INVALID_DATA')
          }

          // srj sez: some objects (eg, diguised bombtrucks) may have an "abnormal" drawable. so check.
          //
          // note carefully: we do NOT want to use isEquivalentTo() here, because different object reskins
          // SHOULD count as different templates for our purposes here (which are purely visual). however, we
          // do need to compare getFinalOverride, because draw->getTemplate() is always gonna return the final
          // override, while TheThingFactory->findTemplate does not.
          //
          const drawTemplate = draw.getTemplate()!
          if (drawTemplate.getFinalOverride() !== thingTemplate.getFinalOverride()) {
            G.TheGameClient!.destroyDrawable(draw)
            draw = G.TheThingFactory!.newDrawable(thingTemplate)!
            G.TheGameLogic!.bindObjectAndDrawable(object, draw)
          }
        } else {
          //
          // there was no object attached to this drawable when we saved, we need to create a
          // whole brand new drawable now
          //
          draw = G.TheThingFactory!.newDrawable(thingTemplate)

          // sanity
          if (draw === null) {
            throw new Error('SC_INVALID_DATA')
          }
        }

        // xfer the drawable data
        xfer.xferSnapshot(draw)

        // end block (not necessary since this is a no-op but symettrically nice)
        xfer.endBlock()
      }
    }

    // xfer the in-game mission briefing history list
    if (version.value >= 2) {
      if (xfer.getXferMode() === XferMode.XFER_SAVE) {
        const bList = GetBriefingTextList()!
        const numEntries = ref(bList.length)
        xfer.xferInt(numEntries)
        for (const bIt of bList) {
          const tempStr = ref(bIt)
          xfer.xferAsciiString(tempStr)
        }
      } else {
        const numEntries = ref(0)
        xfer.xferInt(numEntries)
        UpdateDiplomacyBriefingText('', true) // clear out briefing list first
        while (numEntries.value-- > 0) {
          const tempStr = ref('')
          xfer.xferAsciiString(tempStr)
          UpdateDiplomacyBriefingText(tempStr.value, false)
        }
      }
    }
  }

  loadPostProcess(): void {
    //
    // due to the fact that during the load process we have called newDrawable for drawables
    // without objects, and then overwrote their ids with data from the save file, our allocater
    // id may be far higher than it needs to be.  We'll pull it back down as low as we can
    //
    for (let draw = this.getDrawableList(); draw; draw = draw.getNextDrawable()) if (draw.getID() >= this.m_nextDrawableID) this.m_nextDrawableID = (draw.getID() + 1) | 0
  }

  crc(xfer: Xfer): void {}

  /** Set the GameClient's internal frame number */
  setFrame(frame: number): void { this.m_frame = frame }
  /** Returns the current simulation frame number */
  getFrame(): number { return this.m_frame }

  setDrawableIDCounter(nextDrawableID: DrawableID): void { this.m_nextDrawableID = nextDrawableID }
  getDrawableIDCounter(): DrawableID { return this.m_nextDrawableID }

  /** The reference's: Escape ends a film for which everything waits. */
  static isMovieAbortRequested(): boolean {
    const keyboard = G.TheKeyboard
    if (keyboard) {
      keyboard.UPDATE()
      for (const io of keyboard.m_keys) {
        if (io.key === KeyDefType.KEY_NONE) break
        if (io.key === KeyDefType.KEY_ESC && io.status === KeyboardIO_StatusType.STATUS_UNUSED && io.state & KEY_STATE_UP) {
          io.status = KeyboardIO_StatusType.STATUS_USED
          return true
        }
      }
    }

    return G.TheGameEngine!.getQuitting()
  }

  firstDrawable(): Drawable | null { return this.m_drawableList }
  getDrawableList(): Drawable | null { return this.m_drawableList }

  resetRenderedObjectCount(): void { this.m_renderedObjectCount = 0 }
  getRenderedObjectCount(): number { return this.m_renderedObjectCount }
  incrementRenderedObjectCount(): void { this.m_renderedObjectCount = (this.m_renderedObjectCount + 1) >>> 0 }

  /** create effect needing start and end location */
  abstract createRayEffectByTemplate(start: Coord3D, end: Coord3D, tmpl: ThingTemplate | null): void
  abstract addScorch(pos: Coord3D, radius: number, type: Scorches): void
  abstract friend_createDrawable(thing: ThingTemplate | null, statusBits?: DrawableStatus): Drawable | null
  abstract setTeamColor(red: number, green: number, blue: number): void
  abstract adjustLOD(adj: number): void
  abstract notifyTerrainObjectMoved(obj: Object): void

  /** Factory for Display classes. Called during init to instantiate TheDisplay. */
  abstract createGameDisplay(): Display | null
  /** Factory for InGameUI classes. Called during init to instantiate TheInGameUI */
  abstract createInGameUI(): InGameUI | null
  /** Factory to window manager */
  abstract createWindowManager(): GameWindowManager | null
  /** Factory for font library */
  abstract createFontLibrary(): FontLibrary | null
  /** Factory for display strings */
  abstract createDisplayStringManager(): DisplayStringManager | null
  /** Factory for video device */
  abstract createVideoPlayer(): VideoPlayerInterface | null
  /** Factory for TerrainVisual classes. Called during init to instance TheTerrainVisual */
  abstract createTerrainVisual(): TerrainVisual | null
  /** factory for the keyboard */
  abstract createKeyboard(): Keyboard | null
  /** factory for the mouse */
  abstract createMouse(): Mouse | null
  abstract createSnowManager(): SnowManager | null
  abstract setFrameRate(msecsPerFrame: number): void
}
