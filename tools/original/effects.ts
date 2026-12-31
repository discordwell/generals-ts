/**
 * Gives the pictures of the reference Electronic Arts' own particles. GeneralsX has rewritten them: a particle there reaches the colours and sizes of its key frames at another time, moves
 * between two frames, and is drawn in another order, so no picture of an explosion could be held against ours. What the reference itself has otherwise around them goes back too: light pulses,
 * the time of the first picture, hot air, what is seen under the shroud at the beginning, smoke and fire where no water is in the picture. And Pictures.inl gets the orders of PicturesEffects.inl.
 *
 *   node tools/original/effects.ts <GeneralsMD/Code of Electronic Arts> <clone of GeneralsX with the four patches and pictures.patch applied>
 */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [original, reference] = process.argv.slice(2)
if (!original || !reference) throw new Error('usage: node tools/original/effects.ts <GeneralsMD/Code> <clone of GeneralsX>')

const read = (folder: string, path: string): string => readFileSync(join(folder, path), 'latin1').replaceAll('\r', '')
const write = (path: string, text: string): void => writeFileSync(join(reference, path), text, 'latin1')

/** Replaces what has to be there, everywhere. */
function put(text: string, ...changes: [what: string | RegExp, by: string][]): string {
  for (const [what, by] of changes) {
    const changed = text.replaceAll(what, by)
    if (changed === text) throw new Error(`not found: ${what}`)
    text = changed
  }
  return text
}
const change = (path: string, ...changes: [what: string | RegExp, by: string][]): void => write(path, put(read(reference, path), ...changes))

/** Names that GeneralsX has changed. */
const modern = (text: string): string => text
  .replace(/\bNULL\b/g, 'nullptr')
  .replaceAll('(*begin).second->deleteInstance()', 'deleteInstance((*begin).second)')
  .replaceAll('m_allParticleSystemList.front()->deleteInstance()', 'deleteInstance(m_allParticleSystemList.front())')
  .replaceAll('m_allParticlesHead[ i ]->deleteInstance()', 'deleteInstance(m_allParticlesHead[ i ])')
  .replace(/\b(\w+)->deleteInstance\(\)/g, 'deleteInstance($1)')

// The particles themselves
const HEADER = 'Core/GameEngine/Include/GameClient/ParticleSys.h'
const dummy = /\/\/ TheSuperHackers @feature bobtista 31\/01\/2026\n[^]*?\n};\n/.exec(read(reference, HEADER))
if (!dummy) throw new Error('not found: ParticleSystemManagerDummy. Has this clone been changed already?')
write(HEADER, put(modern(read(original, 'GameEngine/Include/GameClient/ParticleSys.h')),
  ['WWMath/Matrix3D.h', 'WWMath/matrix3d.h'],
  ['inline Bool update( void )', 'Bool update( void )'],
  ['inline Bool isInvisible( void )', 'Bool isInvisible( void )'],
  [/^enum (ParticleSystemID|ParticlePriorityType)$/gm, 'enum $1 : Int'],
  ['static char *', 'static const char *const '],
  ['rts::equal_to<AsciiString> > TemplateMap', 'rts::equal_to<AsciiString>/**/> TemplateMap'],
  ['\tvirtual Int getOnScreenParticleCount( void ) = 0;', '\tvirtual Bool isDummy() const { return false; }\n\tvirtual Int getOnScreenParticleCount( void ) = 0;'],
  ['\tParticleSystem *createParticleSystem( const ParticleSystemTemplate *sysTemplate,', '\tvirtual ParticleSystem *createParticleSystem( const ParticleSystemTemplate *sysTemplate,'],
  ['extern void ParticleSystemDebugDisplay', `${dummy[0].replace('\tvirtual void draw() override {}\n', '')}\nextern void ParticleSystemDebugDisplay`]))
write('Core/GameEngine/Source/GameClient/System/ParticleSys.cpp', put(modern(read(original, 'GameEngine/Source/GameClient/System/ParticleSys.cpp')),
  ['\tfor( int i=0; i<MAX_KEYFRAMES; i++ )', '\tint i;\n\tfor( i=0; i<MAX_KEYFRAMES; i++ )'],
  ['crossProduct( &up, &along, &perp )', 'crossProduct( up, along, perp )'],
  ['crossProduct( &along, &perp, &up )', 'crossProduct( along, perp, up )'],
  ['min( m_accumulatedSizeBonus, (float)MAX_SIZE_BONUS )', 'std::min( m_accumulatedSizeBonus, (float)MAX_SIZE_BONUS )'],
  [' cos( angle )', ' Cos( angle )'], [' sin( angle )', ' Sin( angle )'],	// of the deterministic mathematics
  ['if( m_systemUnderControlID == nullptr )', 'if( m_systemUnderControl == nullptr )']))
change('Core/GameEngine/Source/Common/INI/INIParticleSys.cpp', ['\tsysTemplate->validate();\n', ''])
for (const game of ['Generals', 'GeneralsMD']) change(`${game}/Code/GameEngine/Source/GameLogic/ScriptEngine/ScriptEngine.cpp`, ['templ->m_particleAlignment != ParticleSystemInfo::PARTICLE_ALIGNMENT_BILLBOARD', 'templ->m_isGroundAligned'])
change('GeneralsMD/Code/GameEngine/Source/GameClient/GameClient.cpp', [`	if( !freezeTime && TheGameLogic->hasUpdated() )
	{
		TheParticleSystemManager->setLocalPlayerIndex(localPlayerIndex);
		TheParticleSystemManager->UPDATE();
	}
`, `	if( !freezeTime )
		TheParticleSystemManager->setLocalPlayerIndex(localPlayerIndex);
	TheParticleSystemManager->UPDATE();		// generals-ts: it looks itself whether the logic has gone on
`])

// How they are drawn
write('Core/GameEngineDevice/Include/W3DDevice/GameClient/W3DParticleSys.h', put(modern(read(original, 'GameEngineDevice/Include/W3DDevice/GameClient/W3DParticleSys.h')),
  ['WW3D2/PointGr.h', 'WW3D2/pointgr.h'], ['WW3D2/RInfo.h', 'WW3D2/rinfo.h'], ['WWLib/BitType.h', 'WWLib/bittype.h']))
write('Core/GameEngineDevice/Source/W3DDevice/GameClient/W3DParticleSys.cpp', put(modern(read(original, 'GameEngineDevice/Source/W3DDevice/GameClient/W3DParticleSys.cpp')),
  ['common/GlobalData.h', 'Common/GlobalData.h'], ['GameClient/heightmap.h', 'GameClient/HeightMap.h'], ['WW3D2/Camera.h', 'WW3D2/camera.h'], ['#include "Common/QuickTrig.h"\n', ''],
  ['set->addSmudgeToSet();', 'set->addSmudgeToSet( p );\n\t\t\t\t\tsmudge->m_draw = true;'],
  [/^\t*(?:if \(TheSmudgeManager\)\n\t*)?TheSmudgeManager->setSmudgeCountLastFrame\(.*\n/gm, '']))
change('Core/Libraries/Source/WWVegas/WW3D2/pointgr.cpp', ['const bool sort = Billboard &&', 'const bool sort =		// generals-ts: also what lies on the ground'])
change('Core/Libraries/Source/WWVegas/WW3D2/sortingrenderer.cpp', ['\tsize_t start = 0u;\n\tconst size_t entryCount = sort_entries.size();\n',
  '\tRenderer::Apply_Render_State_Changes();\t\t// generals-ts: before the first draw and not within it, where it would put the camera back over the places of the particles\n\tsize_t start = 0u;\n\tconst size_t entryCount = sort_entries.size();\n'])
change('Core/GameEngineDevice/Source/W3DDevice/GameClient/W3DSmudge.cpp', ['verts[4].uv.Y=verts[0].uv.Y+uvSpanY*(0.5f+offset.Y);', 'verts[4].uv.Y=verts[0].uv.Y+uvSpanY*(0.5f+offset.X);		// generals-ts: X twice, as in the original'])

// What stands around them
const functionOf = (text: string, head: string): string => {
  const start = text.indexOf(head)
  if (start < 0) throw new Error(`not found: ${head}`)
  return text.slice(start, text.indexOf('\n}\n', start) + 3)
}
const DRAWABLE = 'GeneralsMD/Code/GameEngine/Source/GameClient/Drawable.cpp'
const drawable = read(reference, DRAWABLE)
const sway = 'void Drawable::applyPhysicsXform(' // generals-ts: how a vehicle rocks and sways, not a frame later
write(DRAWABLE, put(drawable, [functionOf(drawable, sway), modern(functionOf(read(original, 'GameEngine/Source/GameClient/Drawable.cpp'), sway))],
  ['atan2(vel->z, sqrt(', 'WWMath::Atan2f(vel->z, sqrtf('], ['* sin( m_loco', '* WWMath::Sinf( m_loco'], ['* cos( m_loco', '* WWMath::Cosf( m_loco'],	// the deterministic mathematics
  [/\tPhysicsXformInfo physicsXform;\n\tif \(calcPhysicsXform\(physicsXform\)\)\n\t\{[^]*?\n\t\}\n/g, ''])) // and not before it has been seen
change('Core/GameEngine/Source/GameClient/FXList.cpp', ['\t\tif (TheGlobalData && !TheGlobalData->isExplosionDynamicLights())\n\t\t\treturn;\n', ''],
  ['= atan2(', '= WWMath::Atan2f('], ['* cos(angle)', '* WWMath::Cosf(angle)'], ['* sin(angle)', '* WWMath::Sinf(angle)'])
const UPDATE = 'GeneralsMD/Code/GameEngine/Source/GameLogic/Object/Update/' // sparks lie where the simulation's numbers say, not the client's
change(`${UPDATE}EMPUpdate.cpp`, [/#if RETAIL_COMPATIBLE_CRC\n[^]*?#endif\n/g, `						Coord3D fromLogic = {0,0,0};		// generals-ts: as in the original
						curVictim->getGeometryInfo().makeRandomOffsetWithinFootprint( fromLogic, LogicRandomValueClass() );
						fromLogic.z = GameLogicRandomValue(3, victimHeight);
						const Int delayFromLogic = GameLogicRandomValue(1, 100);
`],
  ['							curVictim->getGeometryInfo().makeRandomOffsetWithinFootprint( offs, ClientRandomValueClass() );\n							offs.z = GameClientRandomValue(3, victimHeight);\n', '							offs = fromLogic;\n'],
  ['GameClientRandomValue(1,100)', 'delayFromLogic'])
change(`${UPDATE}SpecialAbilityUpdate.cpp`, [/#if RETAIL_COMPATIBLE_CRC\n *\/\/ TheSuperHackers @fix The particle system[^]*?#endif\n/g,
  '          Coord3D fromLogic = {0,0,0};		// generals-ts: as in the original\n          target->getGeometryInfo().makeRandomOffsetWithinFootprint( fromLogic, LogicRandomValueClass() );\n'],
  ['            target->getGeometryInfo().makeRandomOffsetWithinFootprint( offs, ClientRandomValueClass() );\n', '            offs = fromLogic;\n'])
change('Core/GameEngineDevice/Source/W3DDevice/GameClient/Drawable/Draw/W3DTankDraw.cpp', ['\tW3DModelDraw::doDrawModule(transformMtx);\n',
  '\tif (getRenderObject() && getDrawable()->getObject() && getDrawable()->getObject()->getPhysics())\n\t\tcreateTreadEmitters();\t\t// generals-ts: before the smoke of the model, as in the original\n\tW3DModelDraw::doDrawModule(transformMtx);\n'])
change('GeneralsMD/Code/GameEngine/Source/GameLogic/Object/Damage/TransitionDamageFX.cpp',
  ['getLocalEffectPos( &modData->m_particleSystem[ newState ][ i ].locInfo, draw, LogicRandomValueClass() );', 'pos = getLocalEffectPos( &modData->m_particleSystem[ newState ][ i ].locInfo, draw, LogicRandomValueClass() );\t\t// generals-ts: the place itself, as in the original'],
  ['pos = getLocalEffectPos( &modData->m_particleSystem[ newState ][ i ].locInfo, draw, ClientRandomValueClass() );', ''])
change('Core/GameEngineDevice/Source/W3DDevice/GameClient/W3DDisplay.cpp',
  ['\nvoid W3DDisplay::update()\n', '\nstatic UnsignedInt s_lastClientFrame = ~0u;		// generals-ts\nvoid W3DDisplay::update()\n'],
  ['\tWW3D::Sync(TheGameLogic->hasUpdated());\n', `	// generals-ts: whenever the client's frame has gone on since the last picture, so also with the first picture of a game
	WW3D::Sync(!freezeTime && !TheFramePacer->isGameHalted() && s_lastClientFrame != TheGameClient->getFrame());
	s_lastClientFrame = TheGameClient->getFrame();
`],
  ['\tupdatePerformanceMetrics();\n\tif (TheGlobalData->m_enableDynamicLOD', '\ts_lastClientFrame = TheGameClient->getFrame();\n\tupdatePerformanceMetrics();\n\tif (TheGlobalData->m_enableDynamicLOD'],
  ['\t\t\tTheParticleSystemManager->DRAW();\n', ''])

change('Core/GameEngineDevice/Source/W3DDevice/GameClient/BaseHeightMap.cpp', ['m_staticScorches->addScorch(location, radius, type);', 'm_scorches->addScorch(location, radius, type);\t\t// generals-ts: one list for the marks of the map and of the battle, as in the original'])
change('Core/GameEngineDevice/Source/W3DDevice/GameClient/W3DSnow.cpp', ['m_time += WW3D::Get_Logic_Frame_Time_Seconds();', 'm_time += WW3D::Get_Sync_Frame_Time() / 1000.0f;\t\t// generals-ts: snow falls only when time passes'])
change('Core/GameEngine/Source/GameClient/Snow.cpp', [/^void SnowManager::updateIniSettings/gm, '// generals-ts: rand() of Visual C++\nstatic int windowsRand()\n{\n\tstatic unsigned int hold = 1;\n\thold = hold * 214013u + 2531011u;\n\treturn ( hold >> 16 ) & 0x7fff;\n}\n\nvoid SnowManager::updateIniSettings'], ['rand()%(boxDimensions)', 'windowsRand()%(boxDimensions)'])
change('Core/GameEngineDevice/Include/W3DDevice/GameClient/W3DScorch.h', ['MAX_SCORCH_VERTEX = 32768', 'MAX_SCORCH_VERTEX = 8194'], ['MAX_SCORCH_INDEX = 65535', 'MAX_SCORCH_INDEX = 6 * 8194'])
change('Core/GameEngineDevice/Source/W3DDevice/GameClient/W3DView.cpp', ['\tTheGameClient->iterateDrawablesInRegion( &axisAlignedRegion, drawDrawable, nullptr );\n',
  '\tif (WW3D::Get_Sync_Frame_Time() && TheGameLogic->getFrame() > 0)\t\t// generals-ts: make sure some time actually elapsed, as in the original, whose first picture of a game is that of frame 1\n\t\tTheGameClient->iterateDrawablesInRegion( &axisAlignedRegion, drawDrawable, nullptr );\n'])
change('Core/GameEngineDevice/Source/W3DDevice/GameClient/W3DScorch.cpp', [/\(TheGlobalData->m_terrainAmbient\[0\]\.(\w+) \+ TheGlobalData->m_terrainDiffuse\[0\]\.\w+\) \/ 2\.0f/g,
  'TheGlobalData->m_terrainAmbient[0].$1 + TheGlobalData->m_terrainDiffuse[0].$1 / 2.0f'])
change('GeneralsMD/Code/GameEngine/Include/GameClient/Drawable.h', ['InvalidShroudClearFrame = ~0u;', 'InvalidShroudClearFrame = 0;		// generals-ts: as in the original'])

change('Core/Libraries/Source/WWVegas/WW3D2/ww3d.cpp', ['\tFractionalSyncMs += milliseconds;\n',
  '\tif (ThePictureClock == 0)\t\t// time that Sync does not take would set animations back that begin meanwhile\n\t\tFractionalSyncMs += milliseconds;\n'])

// The orders
const INL = 'Core/GeneralsX/Platform/SDL3/Source/'
copyFileSync(new URL('PicturesEffects.inl', import.meta.url), join(reference, INL, 'PicturesEffects.inl'))
change(`${INL}Pictures.inl`,
  ['extern "C" int stbi_write_png', '#include "PicturesEffects.inl"\nextern "C" int stbi_write_png'],
  ['std::vector<unsigned char> rgb( desc.Width * desc.Height * 3 );', 'const UINT width = s_crop[ 2 ] ? s_crop[ 2 ] : desc.Width, height = s_crop[ 3 ] ? s_crop[ 3 ] : desc.Height;\n\t\tstd::vector<unsigned char> rgb( width * height * 3 );'],
  ['y < desc.Height;', 'y < height;'], ['x < desc.Width;', 'x < width;'],
  ['+ y * rect.Pitch + x * 4', '+ ( s_crop[ 1 ] + y ) * rect.Pitch + ( s_crop[ 0 ] + x ) * 4'],
  ['&rgb[ ( y * desc.Width + x ) * 3 ]', '&rgb[ ( y * width + x ) * 3 ]'],
  ['desc.Width, desc.Height, 3, rgb.data(), desc.Width * 3', 'width, height, 3, rgb.data(), width * 3'],
  ['!carryOutWindows( order ) )', '!carryOutWindows( order ) && !effectOrder( order.what, order.rest ) )'],
  ['	++s_frame;\n', '	writeWatched();\n	++s_frame;\n'])
change('Core/GameEngine/Source/Common/RandomValue.cpp', ['void InitRandom( UnsignedInt seed )\n', `void JudgeSeedClient( UnsignedInt seed )
{
	seedRandom( seed, theGameClientSeed );
	TheJudgeClientDraws = 0;
}
UnsignedInt JudgeClientState()
{
	return theGameClientSeed[0] ^ theGameClientSeed[1] ^ theGameClientSeed[2] ^ theGameClientSeed[3] ^ theGameClientSeed[4] ^ theGameClientSeed[5];
}

void InitRandom( UnsignedInt seed )
`])
