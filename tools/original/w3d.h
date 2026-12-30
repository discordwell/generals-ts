/* What the parts of w3d.cpp share. This stands before everything else in each file of the engine that is built for it. */
#pragma once
#include <math.h>
#include <cmath>
#include <stdint.h>
#include <string.h>
#include <strings.h>
/* The library of GCC 13 lacks these two names. */
namespace std { using ::sinf; using ::cosf; }

void put(uint32_t); void put(int); void put(float); void put(const char *);
void floats(const void *, int); void ints(const void *, int); void bytes(const void *, int);
void say(const char *);

class HLodDefClass; class SnapPointsClass; class ChunkLoadClass; class MeshModelClass; class MeshLoadContextClass; class VertexMaterialClass;
void put_proxies(HLodDefClass &);
void put_points(SnapPointsClass *);
bool put_collection(ChunkLoadClass &);
void put_filtertable();
void put_mesh(MeshModelClass *, MeshLoadContextClass *);
void put_args(const char *, const char *);
