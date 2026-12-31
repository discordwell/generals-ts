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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DShaderManager.h. Take this line away when the file is translated.

import { ChipsetType, Coord2D, Coord3D, CpuType, FilterModes, FilterTypes, type Ref, StaticGameLODLevel, TextureClass, W3DShaderManager_ShaderTypes, blank, untranslated } from './all.ts'

export class W3DShaderManager {
  static m_Textures: (TextureClass | null)[] = Array.from({ length: 8 }, () => null)
  static m_currentChipset: ChipsetType = 0 as ChipsetType
  static m_currentVendor: unknown = null
  static m_driverVersion: unknown = null
  static m_currentShader: W3DShaderManager_ShaderTypes = null as unknown as W3DShaderManager_ShaderTypes
  static m_currentShaderPass: number = 0
  static m_currentFilter: FilterTypes = 0 as FilterTypes
  static m_renderingToTexture: boolean = false
  static m_oldRenderSurface: unknown = null
  static m_renderTexture: unknown = null
  static m_newRenderSurface: unknown = null
  static m_oldDepthSurface: unknown = null
  constructor() {  }
  static init(): void { return untranslated('W3DShaderManager::init') }
  static shutdown(): void { return untranslated('W3DShaderManager::shutdown') }
  static getChipset(): ChipsetType { return untranslated('W3DShaderManager::getChipset') }
  static getCurrentVendor(): unknown { return untranslated('W3DShaderManager::getCurrentVendor') }
  static getCurrentDriverVersion(): number { return untranslated('W3DShaderManager::getCurrentDriverVersion') }
  static getShaderPasses(shader: W3DShaderManager_ShaderTypes): number { return untranslated('W3DShaderManager::getShaderPasses') }
  static setShader(shader: W3DShaderManager_ShaderTypes, pass: number): number { return untranslated('W3DShaderManager::setShader') }
  static setShroudTex(stage: number): number { return untranslated('W3DShaderManager::setShroudTex') }
  static resetShader(shader: W3DShaderManager_ShaderTypes): void { return untranslated('W3DShaderManager::resetShader') }
  static setTexture(stage: number, texture: TextureClass | null): void { return untranslated('W3DShaderManager::setTexture') }
  static getShaderTexture(stage: number): TextureClass | null { return untranslated('W3DShaderManager::getShaderTexture') }
  static getCurrentShader(): W3DShaderManager_ShaderTypes { return untranslated('W3DShaderManager::getCurrentShader') }
  static LoadAndCreateD3DShader(strFilePath: string | null, pDeclaration: number | null, Usage: number, ShaderType: boolean, pHandle: number | null): number { return untranslated('W3DShaderManager::LoadAndCreateD3DShader') }
  static testMinimumRequirements(videoChipType: ChipsetType | null, cpuType: CpuType | null, cpuFreq: Ref<number> | null, numRAM: Ref<number> | null, intBenchIndex: Ref<number> | null, floatBenchIndex: Ref<number> | null, memBenchIndex: Ref<number> | null): boolean { return untranslated('W3DShaderManager::testMinimumRequirements') }
  static getGPUPerformanceIndex(): StaticGameLODLevel { return untranslated('W3DShaderManager::getGPUPerformanceIndex') }
  static GetCPUBenchTime(): number { return untranslated('W3DShaderManager::GetCPUBenchTime') }
  static filterPreRender(filter: FilterTypes, skipRender: Ref<boolean>, scenePassMode: Ref<unknown>): boolean { return untranslated('W3DShaderManager::filterPreRender') }
  static filterPostRender(filter: FilterTypes, mode: FilterModes, scrollDelta: Coord2D, doExtraRender: Ref<boolean>): boolean { return untranslated('W3DShaderManager::filterPostRender') }
  static filterSetup(filter: FilterTypes, mode: FilterModes): boolean { return untranslated('W3DShaderManager::filterSetup') }
  static canRenderToTexture(): boolean { return untranslated('W3DShaderManager::canRenderToTexture') }
  static startRenderToTexture(): void { return untranslated('W3DShaderManager::startRenderToTexture') }
  static endRenderToTexture(): unknown { return untranslated('W3DShaderManager::endRenderToTexture') }
  static getRenderTexture(): unknown { return untranslated('W3DShaderManager::getRenderTexture') }
  static isRenderingToTexture(): boolean { return untranslated('W3DShaderManager::isRenderingToTexture') }
  static drawViewport(color: number): void { return untranslated('W3DShaderManager::drawViewport') }
}

export class W3DFilterInterface {
  init(): number { return untranslated('W3DFilterInterface::init = 0') }
  shutdown(): number { return untranslated('W3DFilterInterface::shutdown') }
  preRender(skipRender: Ref<boolean>, scenePassMode: Ref<unknown>): boolean { return untranslated('W3DFilterInterface::preRender') }
  postRender(mode: FilterModes, scrollDelta: Coord2D, doExtraRender: Ref<boolean>): boolean { return untranslated('W3DFilterInterface::postRender') }
  setup(mode: FilterModes): boolean { return untranslated('W3DFilterInterface::setup') }
  set(mode: FilterModes): number { return untranslated('W3DFilterInterface::set = 0') }
  reset(): void { return untranslated('W3DFilterInterface::reset = 0') }
}

export class ScreenMotionBlurFilter extends W3DFilterInterface {
  m_maxCount: number = 0
  m_lastFrame: number = 0
  m_decrement: boolean = false
  m_skipRender: boolean = false
  m_additive: boolean = false
  m_doZoomTo: boolean = false
  m_priorDelta: Coord2D = blank(() => new Coord2D())
  m_panFactor: number = 0
  static m_zoomToPos: Coord3D = blank(() => new Coord3D())
  static m_zoomToValid: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof W3DFilterInterface>));  }
  override set(mode: FilterModes): number { return untranslated('ScreenMotionBlurFilter::set') }
  override init(): number { return untranslated('ScreenMotionBlurFilter::init') }
  override reset(): void { return untranslated('ScreenMotionBlurFilter::reset') }
  override shutdown(): number { return untranslated('ScreenMotionBlurFilter::shutdown') }
  override preRender(skipRender: Ref<boolean>, scenePassMode: Ref<unknown>): boolean { return untranslated('ScreenMotionBlurFilter::preRender') }
  override postRender(mode: FilterModes, scrollDelta: Coord2D, doExtraRender: Ref<boolean>): boolean { return untranslated('ScreenMotionBlurFilter::postRender') }
  override setup(mode: FilterModes): boolean { return untranslated('ScreenMotionBlurFilter::setup') }
  static setZoomToPos(pos: Coord3D | null): void { return untranslated('ScreenMotionBlurFilter::setZoomToPos') }
}

export class ScreenBWFilter extends W3DFilterInterface {
  m_dwBWPixelShader: number = 0
  static m_fadeFrames: number = 0
  static m_fadeDirection: number = 0
  static m_curFadeFrame: number = 0
  static m_curFadeValue: number = 0
  override init(): number { return untranslated('ScreenBWFilter::init') }
  override shutdown(): number { return untranslated('ScreenBWFilter::shutdown') }
  override preRender(skipRender: Ref<boolean>, scenePassMode: Ref<unknown>): boolean { return untranslated('ScreenBWFilter::preRender') }
  override postRender(mode: FilterModes, scrollDelta: Coord2D, doExtraRender: Ref<boolean>): boolean { return untranslated('ScreenBWFilter::postRender') }
  override setup(mode: FilterModes): boolean { return untranslated('ScreenBWFilter::setup') }
  static setFadeParameters(fadeFrames: number, direction: number): void { return untranslated('ScreenBWFilter::setFadeParameters') }
  override set(mode: FilterModes): number { return untranslated('ScreenBWFilter::set') }
  override reset(): void { return untranslated('ScreenBWFilter::reset') }
}

export class ScreenBWFilterDOT3 extends ScreenBWFilter {
  override init(): number { return untranslated('ScreenBWFilterDOT3::init') }
  override shutdown(): number { return untranslated('ScreenBWFilterDOT3::shutdown') }
  override preRender(skipRender: Ref<boolean>, scenePassMode: Ref<unknown>): boolean { return untranslated('ScreenBWFilterDOT3::preRender') }
  override postRender(mode: FilterModes, scrollDelta: Coord2D, doExtraRender: Ref<boolean>): boolean { return untranslated('ScreenBWFilterDOT3::postRender') }
  override setup(mode: FilterModes): boolean { return untranslated('ScreenBWFilterDOT3::setup') }
  override set(mode: FilterModes): number { return untranslated('ScreenBWFilterDOT3::set') }
  override reset(): void { return untranslated('ScreenBWFilterDOT3::reset') }
}

export class ScreenCrossFadeFilter extends W3DFilterInterface {
  static m_fadeFrames: number = 0
  static m_fadeDirection: number = 0
  static m_curFadeFrame: number = 0
  static m_curFadeValue: number = 0
  static m_skipRender: boolean = false
  static m_fadePatternTexture: TextureClass | null = null
  override init(): number { return untranslated('ScreenCrossFadeFilter::init') }
  override shutdown(): number { return untranslated('ScreenCrossFadeFilter::shutdown') }
  override preRender(skipRender: Ref<boolean>, scenePassMode: Ref<unknown>): boolean { return untranslated('ScreenCrossFadeFilter::preRender') }
  override postRender(mode: FilterModes, scrollDelta: Coord2D, doExtraRender: Ref<boolean>): boolean { return untranslated('ScreenCrossFadeFilter::postRender') }
  override setup(mode: FilterModes): boolean { return untranslated('ScreenCrossFadeFilter::setup') }
  static setFadeParameters(fadeFrames: number, direction: number): void { return untranslated('ScreenCrossFadeFilter::setFadeParameters') }
  static getCurrentFadeValue(): number { return untranslated('ScreenCrossFadeFilter::getCurrentFadeValue') }
  static getCurrentMaskTexture(): TextureClass | null { return untranslated('ScreenCrossFadeFilter::getCurrentMaskTexture') }
  override set(mode: FilterModes): number { return untranslated('ScreenCrossFadeFilter::set') }
  override reset(): void { return untranslated('ScreenCrossFadeFilter::reset') }
  updateFadeLevel(): boolean { return untranslated('ScreenCrossFadeFilter::updateFadeLevel') }
}
