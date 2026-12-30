// Drives the original's own Xfer classes for judge/xfer.ts, which compiles this file twice: with ORIGINAL_EA over Electronic Arts' files, and without it over
// the reference's. GPL v3, like the files that it includes.
//
// It reads one call a line and answers each with one line: what the memory holds after it, the checksum, or the constant that was thrown.

#include <bitset>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <iostream>
#include <list>
#include <sstream>
#include <string>
#include <vector>
#include <arpa/inet.h>

// ---- What the classes need of the engine. The headers of these names are empty files that judge/xfer.ts makes. ----

typedef float Real;
typedef int Int;
typedef unsigned int UnsignedInt;
typedef unsigned short UnsignedShort;
typedef short Short;
typedef unsigned char UnsignedByte;
typedef char Byte;
typedef char Char;
typedef bool Bool;
typedef int64_t Int64;
typedef uint64_t UnsignedInt64;
typedef wchar_t WideChar;
#define TRUE true
#define FALSE false
#define BitTest( x, i ) ( ( (x) & (i) ) != 0 )
#define BitIsSet( x, i ) ( ( (x) & (i) ) != 0 )
#define BitSet( x, i ) ( (x) |= (i) )
#define BitClear( x, i ) ( (x ) &= ~(i) )
#define DEBUG_CRASH( m ) ((void)0)
#define DEBUG_ASSERTCRASH( c, m ) ((void)0)
#define CPP_11( x )
#define FALLTHROUGH [[fallthrough]]
#define NEW new
inline uint32_t htobe( uint32_t v ) { return htonl( v ); }

struct MemoryPoolObject { void deleteInstance() { delete this; } virtual ~MemoryPoolObject() {} };
#define MEMORY_POOL_GLUE_WITH_USERLOOKUP_CREATE( T, name ) public: virtual ~T(); private:
#define EMPTY_DTOR( T ) T::~T() {}
#define newInstance( T ) new T
inline void deleteInstance( MemoryPoolObject *p ) { delete p; }

/** Not a std::wstring: that calls functions of the system's library, for which a wchar_t has four bytes even when the compiler makes it two, as on Windows. */
template <class C> struct String
{
	std::vector<C> s;		// with the zero at the end
	String() : s( 1 ) {}
	String( const C *p ) : s( 1 ) { if( p ) set( p ); }
	const C *str() const { return s.data(); }
	Int getLength() const { return (Int)s.size() - 1; }
	void set( const C *p ) { clear(); while( *p ) add( *p++ ); }
	void clear() { s.assign( 1, 0 ); }
	void add( C c ) { s.back() = c; s.push_back( 0 ); }
	template <class... A> void format( const char *, A... ) {}
};
typedef String<char> AsciiString;
typedef String<wchar_t> UnicodeString;

struct RealRange { Real lo, hi; };
struct Coord2D { Real x, y; };
struct ICoord2D { Int x, y; };
struct Region2D { Coord2D lo, hi; };
struct IRegion2D { ICoord2D lo, hi; };
struct Coord3D { Real x, y, z; };
struct ICoord3D { Int x, y, z; };
struct Region3D { Coord3D lo, hi; };
struct IRegion3D { ICoord3D lo, hi; };
struct RGBColor { Real red, green, blue; };
struct RGBAColorReal { Real red, green, blue, alpha; };
struct RGBAColorInt { UnsignedInt red, green, blue, alpha; };
struct Vector4 { Real X, Y, Z, W; };
class Matrix3D { public: Vector4 row[3]; Vector4 &operator[]( int i ) { return row[i]; } };

enum ObjectID { INVALID_ID = 0, FORCE_OBJECTID_TO_LONG_SIZE = 0x7ffffff };
enum DrawableID { INVALID_DRAWABLE_ID = 0, FORCE_DRAWABLEID_TO_LONG_SIZE = 0x7ffffff };
enum ScienceType { SCIENCE_INVALID = -1, FORCE_SCIENCE_TO_LONG_SIZE = 0x7ffffff };
typedef std::vector<ScienceType> ScienceVec;
enum KindOfType { KINDOF_INVALID = -1, KINDOF_FIRST = 0 };

#ifdef ORIGINAL_EA
const size_t UPGRADE_MAX_COUNT = 128;
#else
const size_t UPGRADE_MAX_COUNT = 512;
#endif
struct UpgradeMaskType
{
	std::bitset<UPGRADE_MAX_COUNT> m_bits;
	bool testForAll( const UpgradeMaskType &that ) const { return ( m_bits & that.m_bits ) == that.m_bits; }
	void set( const UpgradeMaskType &that ) { m_bits |= that.m_bits; }
	void clear() { m_bits.reset(); }
};

// Names of our own: kind 3 is "kind3", science 7 is "science7", upgrade 5 is "upgrade5" and has the bit 5 * 9.
static Int numberIn( const char *name, const char *word, Int count )
{
	char again[32];
	for( Int i = 0; i < count; ++i ) { snprintf( again, sizeof( again ), "%s%d", word, i ); if( !strcmp( again, name ) ) return i; }
	return -1;
}
static std::string nameOf( const char *word, Int i ) { return word + std::to_string( i ); }
struct KindOfMaskType
{
	static const char *getNameFromSingleBit( Int i ) { static std::string name; name = nameOf( "kind", i ); return i >= 0 && i < 100 ? name.c_str() : NULL; }
	static Int getSingleBitFromName( const char *token ) { return numberIn( token, "kind", 100 ); }
};
struct ScienceStore
{
	AsciiString getInternalNameForScience( ScienceType s ) { return nameOf( "science", s ).c_str(); }
	ScienceType getScienceFromInternalName( const AsciiString &name ) { return (ScienceType)numberIn( name.str(), "science", 100 ); }
} theScienceStore, *TheScienceStore = &theScienceStore;
struct UpgradeTemplate
{
	Int i; UpgradeTemplate *next;
	UpgradeTemplate *friend_getNext() const { return next; }
	UpgradeMaskType getUpgradeMask() const { UpgradeMaskType m; m.m_bits.set( i * 9 ); return m; }
	AsciiString getUpgradeName() const { return nameOf( "upgrade", i ).c_str(); }
};
struct UpgradeCenter
{
	UpgradeTemplate all[14];
	UpgradeCenter() { for( Int i = 0; i < 14; ++i ) { all[i].i = i; all[i].next = i ? &all[i - 1] : NULL; } }
	UpgradeTemplate *firstUpgradeTemplate() { return &all[13]; }
	const UpgradeTemplate *findUpgrade( const AsciiString &name ) { Int i = numberIn( name.str(), "upgrade", 14 ); return i < 0 ? NULL : &all[i]; }
} theUpgradeCenter, *TheUpgradeCenter = &theUpgradeCenter;
class Snapshot;
struct GameState
{
	Int added = 0;
	AsciiString realMapPathToPortableMapPath( const AsciiString &s ) { return ( "portable/" + std::string( s.str() ) ).c_str(); }
	AsciiString portableMapPathToRealMapPath( const AsciiString &s ) { return ( "real/" + std::string( s.str() ) ).c_str(); }
	void addPostProcessSnapshot( Snapshot * ) { ++added; }
} theGameState, *TheGameState = &theGameState;
struct GameLogic
{
	std::vector<UnsignedByte> buffer;
	std::vector<UnsignedByte> &getCRCBuffer() { return buffer; }
	Int getFrame() { return 0; }
	void storeCRCBuffer( size_t ) {}
} theGameLogic, *TheGameLogic = &theGameLogic;

// ---- The original's own files. ----

#include "Common/Snapshot.h"
#include "Common/XferDeepCRC.h"
#include "Common/XferLoad.h"
#include "Common/XferSave.h"
#include "Snapshot.cpp"
#include "Xfer.cpp"
#include "XferCRC.cpp"
#include "XferLoad.cpp"
#include "XferSave.cpp"
#ifndef ORIGINAL_EA
#include "XferDeepCRC.cpp"
#endif

// ---- The calls. ----

typedef std::vector<UnsignedByte> Memory;
static std::string hex( const void *p, size_t size )
{
	std::string out;
	char two[3];
	for( size_t i = 0; i < size; ++i ) { snprintf( two, 3, "%02x", ( (const UnsignedByte *)p )[i] ); out += two; }
	return out;
}
static Memory unhex( const std::string &s )
{
	Memory out;
	for( size_t i = 0; i + 1 < s.size(); i += 2 ) out.push_back( (UnsignedByte)strtol( s.substr( i, 2 ).c_str(), NULL, 16 ) );
	return out;
}
/** JavaScript does not keep the bits of a NaN that it reads, so in the answers every one looks the same. */
static void sameNaN( Real *p, size_t size ) { for( size_t i = 0; i < size / 4; ++i ) if( p[i] != p[i] ) { UnsignedInt bits = 0xffc00000; memcpy( &p[i], &bits, 4 ); } }

/** Has a snapshot in a snapshot. `crc` and `xfer` do different things. */
class Nested : public Snapshot
{
public:
	Int depth; UnsignedByte flag; AsciiString name;
	Nested( Int d ) : depth( d ), flag( 7 ), name( "nested" ) {}
	void step( Xfer *xfer )
	{
		xfer->xferInt( &depth );
		if( depth > 0 && depth < 5 ) { Nested inner( depth - 1 ); xfer->xferSnapshot( &inner ); }
	}
	virtual void crc( Xfer *xfer ) { xfer->xferUnsignedByte( &flag ); step( xfer ); }
	virtual void xfer( Xfer *xfer ) { XferVersion v = 3; xfer->xferVersion( &v, 3 ); xfer->xferAsciiString( &name ); step( xfer ); }
	virtual void loadPostProcess() {}
};

template <class T> static std::string plain( Xfer *x, void ( Xfer::*f )( T * ), Memory m, bool reals = false )
{
	m.resize( sizeof( T ) );
	T value;
	memcpy( (void *)&value, m.data(), sizeof( T ) );
	( x->*f )( &value );
	if( reals ) sameNaN( (Real *)&value, sizeof( T ) );
	return hex( &value, sizeof( T ) );
}
template <class L> static std::string list( Xfer *x, void ( Xfer::*f )( L * ), const Memory &m )
{
	typedef typename L::value_type T;
	L values;
	for( size_t i = 0; i + 4 <= m.size(); i += 4 ) { Int v; memcpy( &v, &m[i], 4 ); values.push_back( (T)v ); }
	( x->*f )( &values );
	std::string out;
	for( T v : values ) out += hex( &v, 4 );
	return out;
}

static std::string call( Xfer *&x, std::istringstream &in )
{
	std::string op, a;
	in >> op >> a;
	const Memory m = unhex( a );
#define PLAIN( name, T ) if( op == #name ) return plain<T>( x, &Xfer::name, m );
#define REALS( name, T ) if( op == #name ) return plain<T>( x, &Xfer::name, m, true );
	PLAIN( xferByte, Byte ) PLAIN( xferUnsignedByte, UnsignedByte ) PLAIN( xferInt, Int ) PLAIN( xferInt64, Int64 ) PLAIN( xferUnsignedInt, UnsignedInt )
	PLAIN( xferShort, Short ) PLAIN( xferUnsignedShort, UnsignedShort ) REALS( xferReal, Real ) REALS( xferCoord3D, Coord3D ) PLAIN( xferICoord3D, ICoord3D )
	REALS( xferRegion3D, Region3D ) PLAIN( xferIRegion3D, IRegion3D ) REALS( xferCoord2D, Coord2D ) PLAIN( xferICoord2D, ICoord2D )
	REALS( xferRegion2D, Region2D ) PLAIN( xferIRegion2D, IRegion2D ) REALS( xferRealRange, RealRange ) PLAIN( xferColor, Color ) REALS( xferRGBColor, RGBColor )
	REALS( xferRGBAColorReal, RGBAColorReal ) PLAIN( xferRGBAColorInt, RGBAColorInt ) PLAIN( xferObjectID, ObjectID ) PLAIN( xferDrawableID, DrawableID )
	PLAIN( xferScienceType, ScienceType ) PLAIN( xferKindOf, KindOfType ) REALS( xferMatrix3D, Matrix3D )
	if( op == "xferSTLObjectIDVector" ) return list( x, &Xfer::xferSTLObjectIDVector, m );
	if( op == "xferSTLObjectIDList" ) return list( x, &Xfer::xferSTLObjectIDList, m );
	if( op == "xferSTLIntList" ) return list( x, &Xfer::xferSTLIntList, m );
	if( op == "xferScienceVec" ) return list( x, &Xfer::xferScienceVec, m );
	if( op == "xferSTLIntListNull" ) { x->xferSTLIntList( NULL ); return ""; }
	if( op == "xferBool" )
	{
		Bool value = m[0] != 0;
		x->xferBool( &value );
		UnsignedByte byte;
		memcpy( &byte, &value, 1 );
		return byte ? "01" : "00";
	}
	if( op == "xferVersion" ) { Int current; in >> current; UnsignedByte v = m[0]; x->xferVersion( &v, (UnsignedByte)current ); return hex( &v, 1 ); }
	if( op == "xferUpgradeMask" )
	{
		UpgradeMaskType mask;
		memcpy( (void *)&mask, m.data(), 16 );
		x->xferUpgradeMask( &mask );
		return hex( &mask, 16 );
	}
	if( op == "xferUser" ) { Memory data = m; data.resize( m.size() + 8 ); x->xferUser( data.data(), (Int)m.size() ); return hex( data.data(), m.size() ); }
	if( op == "xferUserEnum" ) { KindOfType value; memcpy( &value, m.data(), 4 ); x->xferUser( &value, sizeof( value ) ); return hex( &value, 4 ); }
	if( op == "xferUserMatrix3D" ) { Matrix3D mtx; memcpy( &mtx, m.data(), 48 ); x->xferUser( &mtx, sizeof( Matrix3D ) ); sameNaN( &mtx[0].X, 48 ); return hex( &mtx, 48 ); }
	if( op == "xferMarkerLabel" ) { x->xferMarkerLabel( AsciiString( "label" ) ); return ""; }
	if( op == "xferAsciiString" || op == "xferMapName" )
	{
		AsciiString s;
		for( UnsignedByte c : m ) s.add( (Char)c );
		if( op == "xferMapName" ) x->xferMapName( &s ); else x->xferAsciiString( &s );
		return hex( s.str(), s.getLength() );
	}
	if( op == "xferUnicodeString" )
	{
		UnicodeString s;
		for( size_t i = 0; i + 1 < m.size(); i += 2 ) s.add( (WideChar)( m[i] | m[i + 1] << 8 ) );
		x->xferUnicodeString( &s );
		std::string out;
		for( Int i = 0; i < s.getLength(); ++i )
		{
			// The reference's characters have four bytes, so it makes one of two that belong together.
			const UnsignedInt c = (UnsignedInt)s.str()[i];
			const UnsignedShort units[2] = { (UnsignedShort)( 0xd800 + ( ( c - 0x10000 ) >> 10 ) ), (UnsignedShort)( 0xdc00 + ( c & 0x3ff ) ) }, unit = (UnsignedShort)c;
			out += c > 0xffff ? hex( units, 4 ) : hex( &unit, 2 );
		}
		return out;
	}
	if( op == "snapshot" )
	{
		if( a == "null" ) { x->xferSnapshot( NULL ); return ""; }
		Nested nested( atoi( a.c_str() ) );
		x->xferSnapshot( &nested );
		return std::to_string( nested.depth ) + " " + std::to_string( nested.flag ) + " " + hex( nested.name.str(), nested.name.getLength() ) + " " + std::to_string( TheGameState->added );
	}
	if( op == "setOptions" ) { x->setOptions( strtoul( a.c_str(), NULL, 10 ) ); return std::to_string( x->getOptions() ); }
	if( op == "clearOptions" ) { x->clearOptions( strtoul( a.c_str(), NULL, 10 ) ); return std::to_string( x->getOptions() ); }
	if( op == "beginBlock" ) return std::to_string( x->beginBlock() );
	if( op == "endBlock" ) { x->endBlock(); return ""; }
	if( op == "skip" ) { x->skip( atoi( a.c_str() ) ); return ""; }
	if( op == "skipBlock" ) { const Int size = x->beginBlock(); x->skip( size ); return std::to_string( size ); }
	if( op == "open" ) { x->open( a.c_str() ); return x->getIdentifier().str(); }
	if( op == "close" ) { x->close(); return x->getIdentifier().str(); }
	if( op == "delete" ) { delete x; x = NULL; return ""; }
	if( op == "new" )
	{
		if( a == "XferSave" ) x = new XferSave;
		if( a == "XferLoad" ) x = new XferLoad;
		if( a == "XferCRC" ) x = new XferCRC;
#ifdef ORIGINAL_EA
		if( a == "XferDeepCRC" ) x = new XferDeepCRC;
#else
		if( a == "XferDeepCRC(false)" ) x = new XferDeepCRC( FALSE );
#endif
		return std::to_string( x->getXferMode() ) + " " + std::to_string( x->getOptions() );
	}
	return "unknown call";
}

int main()
{
	std::string line;
	Xfer *x = NULL;
	while( std::getline( std::cin, line ) )
	{
		std::istringstream in( line );
		std::string out;
		try { out = call( x, in ); } catch( XferStatus status ) { out = "throw " + std::to_string( (Int)status ); }
		if( XferCRC *crc = dynamic_cast<XferCRC *>( x ) ) { char sum[12]; snprintf( sum, sizeof( sum ), " %08x", crc->getCRC() ); out += sum; }
		puts( out.c_str() );
	}
}
