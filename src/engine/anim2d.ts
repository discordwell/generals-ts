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

// Translated to TypeScript and changed: Anim2D.h and Anim2D.cpp.

import {
  Anim2DMode, Anim2DModeNames, Anim2DStatus, Anim2DTemplate_NUM_FRAMES_INVALID, type FieldParse, G, GameClientRandomValue, GameMakeColor, INI, INILoadType, type Image, type Ref, Snapshot,
  SubsystemInterface, type Xfer, format, ref, refTo, toInt,
} from './all.ts'

const fround = Math.fround

/** A template of a 2D animation */
export class Anim2DTemplate {
  /** next animation in collections animation list */
  m_nextTemplate: Anim2DTemplate | null = null
  m_name: string
  /** array of image pointers that make up this animation */
  m_images: (Image | null)[] | null = null
  m_numFrames: number = Anim2DTemplate_NUM_FRAMES_INVALID
  /** frames between frame updates */
  m_framesBetweenUpdates: number = 0
  m_animMode: Anim2DMode = Anim2DMode.ANIM_2D_LOOP
  /** randomize animation instance start frames */
  m_randomizeStartFrame: boolean = false

  /** Field parse table for 2D animation templates */
  static readonly s_anim2DFieldParseTable: readonly FieldParse<Anim2DTemplate>[] = [
    ['NumberImages', Anim2DTemplate.parseNumImages, null, 0],
    ['Image', Anim2DTemplate.parseImage, null, 0],
    ['ImageSequence', Anim2DTemplate.parseImageSequence, null, 0],
    ['AnimationMode', INI.parseIndexList, Anim2DModeNames, 'm_animMode'],
    ['AnimationDelay', INI.parseDurationUnsignedShort, null, 'm_framesBetweenUpdates'],
    ['RandomizeStartFrame', INI.parseBool, null, 'm_randomizeStartFrame'],
    [null, null, null, 0],
  ]

  constructor(name: string) {
    this.m_name = name
  }

  destroy(): void {
    this.m_images = null
  }

  getName(): string { return this.m_name }
  getNumFrames(): number { return this.m_numFrames }
  getNumFramesBetweenUpdates(): number { return this.m_framesBetweenUpdates }
  getAnimMode(): Anim2DMode { return this.m_animMode }
  isRandomizedStartFrame(): boolean { return this.m_randomizeStartFrame }

  // list access for use by the Anim2DCollection only
  friend_setNextTemplate(animTemplate: Anim2DTemplate | null): void { this.m_nextTemplate = animTemplate }
  friend_getNextTemplate(): Anim2DTemplate | null { return this.m_nextTemplate }

  getFieldParse(): readonly FieldParse<Anim2DTemplate>[] { return Anim2DTemplate.s_anim2DFieldParseTable }

  /** Parse the number of images we will have in this animation and allocate the array for them */
  static parseNumImages(ini: INI, instance: Anim2DTemplate, store: Ref<unknown>, userData: unknown): void {
    // parse the integer data from the file
    const numFrames = ref(0)
    INI.parseUnsignedInt(ini, instance, numFrames, userData)

    // get the template we are to store into
    const animTemplate = instance

    // animations must have a minimum # of frames
    const minimumFrames = 1
    if (numFrames.value < minimumFrames) throw new Error('INI_INVALID_DATA')

    // allocate the image array
    animTemplate.allocateImages(numFrames.value & 0xffff)
  }

  /** Allocate the image array for an animation template and store the number of frames we have */
  allocateImages(numFrames: number): void {
    // store the number of frames
    this.m_numFrames = numFrames

    // allocate an array to hold the image pointers
    this.m_images = new Array<Image | null>(this.m_numFrames).fill(null)
  }

  /** Parsing a single image definition for an animation */
  static parseImage(ini: INI, instance: Anim2DTemplate, store: Ref<unknown>, userData: unknown): void {
    // parse the image name from the file and store as an image pointer
    const image = ref<Image | null>(null)
    INI.parseMappedImage(ini, instance, image, userData)

    //
    // assign the image to the animation template list of images ... note since we've pre-allocated
    // the array of images and the index an image is loaded into depends on its order specified
    // in INI, we need to get the number of images currently loaded into this animation template
    // so that we can put it at the next free image spot ... and then tell the animation
    // template we've loaded one more
    //
    const animTemplate = instance
    animTemplate.storeImage(image.value)
  }

  /**
   * This will parse the image sequence of an animation.  You can use this as a shortcut to
   * specifying a series of images for an animation instead of having to specify them all
   * individually.  Image names will be assumed to start with an appended "000" to the end
   * end of the first image name and incremented up to the number of images for the
   * animation.  NOTE: That the number images *must* have already been specified before
   * we can parse this entry so we know how many images to allocate and look for
   */
  static parseImageSequence(ini: INI, instance: Anim2DTemplate, store: Ref<unknown>, userData: unknown): void {
    // get the animation template
    const animTemplate = instance

    //
    // before we can read, allocate, and find all the images for the sequence ... we must
    // know how many total images are in this animation.  Verify that now
    //
    if (animTemplate.getNumFrames() === Anim2DTemplate_NUM_FRAMES_INVALID) throw new Error('INI_INVALID_DATA')

    //
    // the image storage has already been allocated, all we have to do now is count from
    // 0 to numImages - 1 and add those images to the template
    //
    const imageBaseName = ini.getNextAsciiString()
    for (let i = 0; i < animTemplate.getNumFrames(); ++i) {
      // construct this name
      const imageName = format('%s%03d', imageBaseName, i)

      // search for this image
      const image = G.TheMappedImageCollection!.findImageByName(imageName)

      // sanity
      if (image === null) throw new Error('INI_INVALID_DATA')

      // store the image in the next free frame
      animTemplate.storeImage(image)
    }
  }

  /** Store the image at the next open image slot for the animation */
  storeImage(image: Image | null): void {
    // sanity
    if (image === null) return

    // search through the image list and store at the next free spot
    for (let i = 0; i < this.m_numFrames; ++i) {
      if (this.m_images![i] === null) {
        this.m_images![i] = image
        return
      }
    }

    // if we got here we tried to store an image in an array that was too small
    throw new Error('INI_INVALID_DATA')
  }

  /** Return the Image* for the frame number requested */
  getFrame(frameNumber: number): Image | null {
    // sanity
    if (frameNumber < 0 || frameNumber >= this.m_numFrames) return null

    // return the image frame
    return this.m_images![frameNumber]!
  }
}

export class Anim2D extends Snapshot {
  /** current frame of our animation */
  m_currentFrame: number = 0
  /** last frame we updated on */
  m_lastUpdateFrame: number = 0
  /** pointer back to the template that defines this animation */
  m_template: Anim2DTemplate
  /** status bits (see Anim2DStatus) */
  m_status: number = Anim2DStatus.ANIM_2D_STATUS_NONE
  /** min animation frame used inclusively. */
  m_minFrame: number = 0
  /** max animation frame used inclusively. */
  m_maxFrame: number = 0
  /** duration between each frame. */
  m_framesBetweenUpdates: number = 0
  m_alpha: number = 1
  /** system collection (if any) we're registered with */
  m_collectionSystem: Anim2DCollection | null = null
  // system instance tracking list
  m_collectionSystemNext: Anim2D | null = null
  m_collectionSystemPrev: Anim2D | null = null

  constructor(animTemplate: Anim2DTemplate | null, collectionSystem: Anim2DCollection | null) {
    super()

    // set the template
    this.m_template = animTemplate!

    // set the initial frame for the animation based on the type of animation mode or randomize
    // m_maxFrame is still 0 here, as in the C++, so one that runs backwards begins at frame 0 too
    if (this.m_template.isRandomizedStartFrame()) this.randomizeCurrentFrame()
    else this.reset()

    this.m_minFrame = 0
    this.m_maxFrame = (this.m_template.getNumFrames() - 1) & 0xffff
    this.m_framesBetweenUpdates = this.m_template.getNumFramesBetweenUpdates()

    this.m_lastUpdateFrame = 0

    // if a system is present, register ourselves with that system
    this.m_collectionSystem = collectionSystem
    if (this.m_collectionSystem) this.m_collectionSystem.registerAnimation(this)
  }

  override destroy(): void {
    // if we were registered with a system, un-register ourselves
    if (this.m_collectionSystem) this.m_collectionSystem.unRegisterAnimation(this)
    super.destroy()
  }

  getCurrentFrame(): number { return this.m_currentFrame }

  /** Set the current animation frame */
  setCurrentFrame(frame: number): void {
    // set the frame
    this.m_currentFrame = frame & 0xffff

    // record the frame of this update to our current frame
    this.m_lastUpdateFrame = G.TheGameLogic!.getFrame()
  }

  /** Randomize the current frame */
  randomizeCurrentFrame(): void {
    // set the current frame to a random frame
    this.setCurrentFrame(GameClientRandomValue(0, this.m_template.getNumFrames() - 1))
  }

  /** Reset this animation instance to the "start" of the animation */
  reset(): void {
    switch (this.m_template.getAnimMode()) {
      case Anim2DMode.ANIM_2D_ONCE:
      case Anim2DMode.ANIM_2D_LOOP:
      case Anim2DMode.ANIM_2D_PING_PONG:
        this.setCurrentFrame(this.m_minFrame)
        break

      case Anim2DMode.ANIM_2D_ONCE_BACKWARDS:
      case Anim2DMode.ANIM_2D_LOOP_BACKWARDS:
      case Anim2DMode.ANIM_2D_PING_PONG_BACKWARDS:
        this.setCurrentFrame(this.m_maxFrame)
        break
    }
  }

  /** This is called after we are drawn ... if sufficient time has passed since our last frame update we will update our current frame */
  tryNextFrame(): void {
    // how many frames have passed since our last update
    if ((G.TheGameLogic!.getFrame() - this.m_lastUpdateFrame) >>> 0 >= this.m_framesBetweenUpdates) {
      switch (this.m_template.getAnimMode()) {
        case Anim2DMode.ANIM_2D_ONCE:
          if (this.m_currentFrame < this.m_maxFrame) this.setCurrentFrame(this.m_currentFrame + 1)
          else this.setStatus(Anim2DStatus.ANIM_2D_STATUS_COMPLETE)
          break

        case Anim2DMode.ANIM_2D_ONCE_BACKWARDS:
          if (this.m_currentFrame > this.m_minFrame) this.setCurrentFrame(this.m_currentFrame - 1)
          else this.setStatus(Anim2DStatus.ANIM_2D_STATUS_COMPLETE)
          break

        case Anim2DMode.ANIM_2D_LOOP:
          if (this.m_currentFrame === this.m_maxFrame) this.setCurrentFrame(this.m_minFrame)
          else this.setCurrentFrame(this.m_currentFrame + 1)
          break

        case Anim2DMode.ANIM_2D_LOOP_BACKWARDS:
          if (this.m_currentFrame > this.m_minFrame) this.setCurrentFrame(this.m_currentFrame - 1)
          else this.setCurrentFrame(this.m_maxFrame)
          break

        case Anim2DMode.ANIM_2D_PING_PONG:
        case Anim2DMode.ANIM_2D_PING_PONG_BACKWARDS:
          if (this.m_status & Anim2DStatus.ANIM_2D_STATUS_REVERSED) {
            //
            // decrement frame, unless we're at frame 0 in which case we
            // increment and reverse directions
            //
            if (this.m_currentFrame === this.m_minFrame) {
              this.setCurrentFrame(this.m_currentFrame + 1)
              this.clearStatus(Anim2DStatus.ANIM_2D_STATUS_REVERSED)
            } else {
              this.setCurrentFrame(this.m_currentFrame - 1)
            }
          } else {
            //
            // increment frame, unless we're at the end in which case we decrement
            // and reverse directions
            //
            if (this.m_currentFrame === this.m_maxFrame) {
              this.setCurrentFrame(this.m_currentFrame - 1)
              this.setStatus(Anim2DStatus.ANIM_2D_STATUS_REVERSED)
            } else {
              this.setCurrentFrame(this.m_currentFrame + 1)
            }
          }
          break
      }
    }
  }

  /** Set status bit */
  setStatus(statusBits: number): void { this.m_status = (this.m_status | statusBits) & 0xff }
  /** Clear status bit */
  clearStatus(statusBits: number): void { this.m_status = this.m_status & ~statusBits & 0xff }
  getStatus(): number { return this.m_status }
  setAlpha(alpha: number): void { this.m_alpha = alpha }
  getAlpha(): number { return this.m_alpha }

  //Allows you to play a segment of an animation.
  setMinFrame(frame: number): void { this.m_minFrame = frame & 0xffff }
  setMaxFrame(frame: number): void { this.m_maxFrame = frame & 0xffff }

  /** Return the "natural" width of the image for our current frame */
  getCurrentFrameWidth(): number {
    const currentFrameImage = this.m_template.getFrame(this.m_currentFrame)

    if (currentFrameImage) return currentFrameImage.getImageWidth() >>> 0

    return 0
  }

  /** Return the "natural" height of the image for our current frame */
  getCurrentFrameHeight(): number {
    const currentFrameImage = this.m_template.getFrame(this.m_currentFrame)

    if (currentFrameImage) return currentFrameImage.getImageHeight() >>> 0

    return 0
  }

  getAnimTemplate(): Anim2DTemplate { return this.m_template }

  /** Draw an Anim2D using the natural width and height of the image data */
  draw(x: number, y: number): void {
    // get the current image
    const image = this.m_template.getFrame(this.m_currentFrame)!

    // get the natural width and height of this image
    const imageSize = image.getImageSize()

    // draw the image
    const color = GameMakeColor(255, 255, 255, toInt(fround(255 * this.m_alpha)) & 0xff)
    G.TheDisplay!.drawImage(image, x, y, x + imageSize.x, y + imageSize.y, color)

    //
    // see if it's time for us to go to the next frame in the sequence, we do not update
    // frame numbers for animation instances that are registered with a system as the
    // system will update them during its update phase
    //
    if (this.m_collectionSystem === null && !(this.m_status & Anim2DStatus.ANIM_2D_STATUS_FROZEN)) this.tryNextFrame()
  }

  /** Drawing an Anim2D using a forced width and height */
  draw_Int_Int_Int_Int(x: number, y: number, width: number, height: number): void {
    // get the current image
    const image = this.m_template.getFrame(this.m_currentFrame)

    // draw image to the display
    const color = GameMakeColor(255, 255, 255, toInt(fround(255 * this.m_alpha)) & 0xff)
    G.TheDisplay!.drawImage(image, x, y, x + width, y + height, color)

    //
    // see if it's time for us to go to the next frame in the sequence, we do not update
    // frame numbers for animation instances that are registered with a system as the
    // system will update them during its update phase
    //
    if (this.m_collectionSystem === null && !(this.m_status & Anim2DStatus.ANIM_2D_STATUS_FROZEN)) this.tryNextFrame()
  }

  override crc(xfer: Xfer): void {}

  /** Xfer Method. Version Info: 1: Initial version */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // current frame
    xfer.xferUnsignedShort(refTo(this, 'm_currentFrame'))

    // last update frame
    xfer.xferUnsignedInt(refTo(this, 'm_lastUpdateFrame'))

    // status
    xfer.xferUnsignedByte(refTo(this, 'm_status'))

    // min frame
    xfer.xferUnsignedShort(refTo(this, 'm_minFrame'))

    // max frame
    xfer.xferUnsignedShort(refTo(this, 'm_maxFrame'))

    // frames between updates
    xfer.xferUnsignedInt(refTo(this, 'm_framesBetweenUpdates'))

    // alpha
    xfer.xferReal(refTo(this, 'm_alpha'))
  }

  override loadPostProcess(): void {}
}

export class Anim2DCollection extends SubsystemInterface {
  /** list of available animation templates */
  m_templateList: Anim2DTemplate | null = null
  /** list of all the anim 2D instance we're tracking */
  m_instanceList: Anim2D | null = null

  override destroy(): void {
    // delete all the templates
    while (this.m_templateList) {
      // get next template
      const nextTemplate = this.m_templateList.friend_getNextTemplate()

      // delete this template
      this.m_templateList.destroy()

      // set the head of our list to the next template
      this.m_templateList = nextTemplate
    }
    super.destroy()
  }

  /** Initialize 2D animation collection */
  override init(): void {
    const ini = new INI()

    ini.load('Data\\INI\\Animation2D.ini', INILoadType.INI_LOAD_OVERWRITE, null)
  }

  override reset(): void {}

  /** System update phase */
  override update(): void {
    // go through all our animations
    for (let anim = this.m_instanceList; anim; anim = anim.m_collectionSystemNext) {
      // try to update the frame
      if (!(anim.getStatus() & Anim2DStatus.ANIM_2D_STATUS_FROZEN)) anim.tryNextFrame()
    }
  }

  /** Search the template list for a template with a matching name */
  findTemplate(name: string): Anim2DTemplate | null {
    // search the list
    for (let animTemplate = this.m_templateList; animTemplate; animTemplate = animTemplate.friend_getNextTemplate()) {
      if (animTemplate.getName() === name) return animTemplate
    }

    return null // template not found
  }

  getTemplateHead(): Anim2DTemplate | null { return this.m_templateList }

  getNextTemplate(animTemplate: Anim2DTemplate | null): Anim2DTemplate | null {
    if (animTemplate) return animTemplate.friend_getNextTemplate()
    return null
  }

  /** Allocate a new template, assign name, and link to our internal list */
  newTemplate(name: string): Anim2DTemplate {
    // allocate a new template
    const animTemplate = new Anim2DTemplate(name)

    // link to our template list
    animTemplate.friend_setNextTemplate(this.m_templateList)
    this.m_templateList = animTemplate

    // return the new template
    return animTemplate
  }

  /** Register animation instance with us.  When an animation instance is registered it can be updated even when it's not drawn */
  registerAnimation(anim: Anim2D | null): void {
    // sanity
    if (anim === null) return

    // tie to our list
    anim.m_collectionSystemPrev = null
    anim.m_collectionSystemNext = this.m_instanceList
    if (this.m_instanceList) this.m_instanceList.m_collectionSystemPrev = anim
    this.m_instanceList = anim
  }

  unRegisterAnimation(anim: Anim2D | null): void {
    // sanity
    if (anim === null) return

    // if animation is not registered with us do nothing
    if (anim.m_collectionSystem !== this) return

    // unlink from our instance list
    if (anim.m_collectionSystemNext) anim.m_collectionSystemNext.m_collectionSystemPrev = anim.m_collectionSystemPrev
    if (anim.m_collectionSystemPrev) anim.m_collectionSystemPrev.m_collectionSystemNext = anim.m_collectionSystemNext
    else this.m_instanceList = anim.m_collectionSystemNext
  }
}
