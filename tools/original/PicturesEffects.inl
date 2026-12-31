// Part of the judge of generals-ts: orders of Pictures.inl for single effects, and what the particles are in each frame. GPL v3, like the engine it is built into.
//   empty                                      takes all particles, scorch marks and the lasers of "laser" away
//   seed N                                     the client's random numbers begin anew from N, the logic's stay
//   particle NAME X Y Z                        a particle system at X Y, Z above the ground
//   fx NAME X Y Z X2 Y2 Z2                     an FXList at the first place, with the second as the other end of its rays and tracers
//   fxobj NAME TEMPLATE X Y                    the same at an object that is made for it
//   laser TEMPLATE X Y Z X2 Y2 Z2 FRAMES       a drawable with a LaserUpdate between the two places, that takes FRAMES to become wide
//   scorch TYPE RADIUS X Y
//   power TEMPLATE POWER X Y X2 Y2             makes the object TEMPLATE at X Y for the player at this computer, and it uses its special power at X2 Y2
//   crop X Y W H                               writes from now on only this part of the pictures, "crop off" all of them
//   watch NAME FROM TO, watch off              writes a line for each frame into effects.txt: how many systems and particles there are, a sum of all that is drawn of them, and of the client's random
//                                              numbers. In the frames from FROM to TO, if they are said, each particle too
//   particles                                  writes each particle into effects.txt
#include "Common/SpecialPower.h"
#include "Common/ThingFactory.h"
#include "GameClient/Drawable.h"
#include "GameClient/ControlBar.h"
#include "GameClient/FXList.h"
#include "GameClient/ParticleSys.h"
#include "GameLogic/Module/LaserUpdate.h"
#include "GameLogic/Module/SpecialPowerModule.h"
#include "W3DDevice/GameClient/BaseHeightMap.h"

void JudgeSeedClient( UnsignedInt seed );			// RandomValue.cpp
UnsignedInt JudgeClientState();

namespace {

unsigned int s_crop[ 4 ] = {};
std::string s_watch;
unsigned int s_watchFrom = 0, s_watchTo = 0;
std::vector<DrawableID> s_lasers;

Coord3D placeOnGround( std::istringstream &in, bool height = true )
{
	Coord3D pos;
	pos.z = 0;
	in >> pos.x >> pos.y;
	if( height ) in >> pos.z;
	pos.z += TheTerrainLogic->getGroundHeight( pos.x, pos.y );
	return pos;
}

FILE *effectsFile()
{
	static FILE *out = fopen( ( std::string( getenv( "GENERALS_PICTURES_OUT" ) ? getenv( "GENERALS_PICTURES_OUT" ) : "." ) + "/effects.txt" ).c_str(), "w" );
	return out;
}

unsigned int bitsOf( Real value )
{
	unsigned int bits;
	value += 0.0f;			// no negative zero
	memcpy( &bits, &value, 4 );
	return bits;
}

struct Drawn { unsigned int bits[ 9 ]; };
Drawn drawnOf( Particle *p )
{
	const Coord3D *pos = p->getPosition();
	const RGBColor *color = p->getColor();
	return { { bitsOf( pos->x ), bitsOf( pos->y ), bitsOf( pos->z ), bitsOf( p->getSize() ), bitsOf( p->getAngle() ), bitsOf( p->getAlpha() ), bitsOf( color->red ), bitsOf( color->green ), bitsOf( color->blue ) } };
}

void writeParticles();
void writeWatched()
{
	if( s_watch.empty() || TheParticleSystemManager == nullptr )
		return;
	unsigned int sum = 2166136261u, systems = 0, particles = 0;
	for( ParticleSystem *sys : TheParticleSystemManager->getAllParticleSystems() )
	{
		++systems;
		for( Particle *p = sys->getFirstParticle(); p; p = p->m_systemNext, ++particles )
			for( unsigned int bits : drawnOf( p ).bits )
				sum = ( sum ^ bits ) * 16777619u;
	}
	fprintf( effectsFile(), "%s frame %u systems %u particles %u sum %08x random %08x\n", s_watch.c_str(), TheGameLogic->getFrame(), systems, particles, sum, JudgeClientState() );
	if( TheGameLogic->getFrame() >= s_watchFrom && TheGameLogic->getFrame() <= s_watchTo ) writeParticles();
}

void writeParticles()
{
	for( ParticleSystem *sys : TheParticleSystemManager->getAllParticleSystems() )
	{
		fprintf( effectsFile(), "# %s %s\n", sys->getTemplate()->getName().str(), sys->getParticleTypeName().str() );
		for( Particle *p = sys->getFirstParticle(); p; p = p->m_systemNext )
		{
			for( unsigned int bits : drawnOf( p ).bits )
			{
				float value;
				memcpy( &value, &bits, 4 );
				fprintf( effectsFile(), " %.9g", value );
			}
			fputc( '\n', effectsFile() );
		}
	}
}

bool effectOrder( const std::string &what, const std::string &rest )
{
	std::istringstream in( rest );
	std::string name, other;
	if( what == "empty" )
	{
		// Not reset(), after which numbers of systems that units still remember would be given out again.
		while( !TheParticleSystemManager->getAllParticleSystems().empty() )
			deleteInstance( TheParticleSystemManager->getAllParticleSystems().front() );
		TheTerrainRenderObject->clearAllScorches();
		for( DrawableID id : s_lasers )
			if( Drawable *draw = TheGameClient->findDrawableByID( id ) )
				TheGameClient->destroyDrawable( draw );
		s_lasers.clear();
	}
	else if( what == "seed" )
	{
		UnsignedInt seed = 0;
		in >> seed;
		JudgeSeedClient( seed );
	}
	else if( what == "particle" )
	{
		in >> name;
		const Coord3D pos = placeOnGround( in );
		ParticleSystem *sys = TheParticleSystemManager->createParticleSystem( TheParticleSystemManager->findTemplate( name.c_str() ) );
		if( sys ) sys->setPosition( &pos );
	}
	else if( what == "fx" )
	{
		in >> name;
		const Coord3D pos = placeOnGround( in ), target = placeOnGround( in );
		Matrix3D matrix( TRUE );
		matrix.Set_Translation( Vector3( pos.x, pos.y, pos.z ) );
		FXList::doFXPos( TheFXListStore->findFXList( name.c_str() ), &pos, &matrix, 600.0f, &target );
	}
	else if( what == "fxobj" )
	{
		in >> name >> other;
		const Coord3D pos = placeOnGround( in, false );
		Object *obj = TheThingFactory->newObject( TheThingFactory->findTemplate( other.c_str() ), ThePlayerList->getLocalPlayer()->getDefaultTeam() );
		obj->setPosition( &pos );
		FXList::doFXObj( TheFXListStore->findFXList( name.c_str() ), obj );
	}
	else if( what == "laser" )
	{
		in >> name;
		const Coord3D pos = placeOnGround( in ), target = placeOnGround( in );
		Int frames = 0;
		in >> frames;
		Drawable *draw = TheThingFactory->newDrawable( TheThingFactory->findTemplate( name.c_str() ) );
		draw->setPosition( &pos );
		static NameKeyType key = NAMEKEY( "LaserUpdate" );
		LaserUpdate *update = static_cast<LaserUpdate *>( draw->findClientUpdateModule( key ) );
#if RTS_GENERALS
		if( update ) update->initLaser( nullptr, &pos, &target, frames );
#else
		if( update ) update->initLaser( nullptr, nullptr, &pos, &target, "", frames );
#endif
		s_lasers.push_back( draw->getID() );
	}
	else if( what == "scorch" )
	{
		int type = 0;
		Real radius = 0;
		in >> type >> radius;
		const Coord3D pos = placeOnGround( in, false );
		TheGameClient->addScorch( &pos, radius, static_cast<Scorches>( type ) );
	}
	else if( what == "power" )
	{
		in >> name >> other;
		const Coord3D pos = placeOnGround( in, false ), target = placeOnGround( in, false );
		Object *obj = TheThingFactory->newObject( TheThingFactory->findTemplate( name.c_str() ), ThePlayerList->getLocalPlayer()->getDefaultTeam() );
		obj->setPosition( &pos );
		const SpecialPowerTemplate *power = TheSpecialPowerStore->findSpecialPowerTemplate( other.c_str() );
		SpecialPowerModuleInterface *module = obj->getSpecialPowerModule( power );
		if( module == nullptr ) { fprintf( stderr, "pictures: %s has no power %s\n", name.c_str(), other.c_str() ); return true; }
		module->setReadyFrame( 0 );
		obj->doSpecialPowerAtLocation( power, &target, INVALID_ANGLE, COMMAND_FIRED_BY_SCRIPT, TRUE );
	}
	else if( what == "crop" )
	{
		for( unsigned int &value : s_crop ) { value = 0; in >> value; }
	}
	else if( what == "watch" )
	{
		s_watchFrom = s_watchTo = 0;
		in >> s_watch >> s_watchFrom >> s_watchTo;
		if( s_watch == "off" ) s_watch.clear();
	}
	else if( what == "particles" ) writeParticles();
	else return false;
	return true;
}

}
