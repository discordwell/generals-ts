/* What only a file of the engine itself can see: judge/w3d.ts builds this once for each of these files, which stands in SOURCE. */
#include SOURCE

#if defined(IN_motchan)
void put_filtertable() { floats(filtertable, FILTER_TABLE_SIZE); }

#elif defined(IN_hlod)
void put_proxies(HLodDefClass &d) {
	put(d.ProxyArray ? d.ProxyArray->Length() : -1);
	if (d.ProxyArray) for (int i = 0; i < d.ProxyArray->Length(); i++) { put((*d.ProxyArray)[i].Get_Bone_Index()); put((*d.ProxyArray)[i].Get_Name()); }
}

#elif defined(IN_collect)
void put_points(SnapPointsClass *p) { put(p ? p->Count() : -1); if (p) for (int i = 0; i < p->Count(); i++) floats(&(*p)[i], 3); }
bool put_collection(ChunkLoadClass &cload) {
	CollectionDefClass &d = *new CollectionDefClass;
	if (d.Load(cload) != WW3D_ERROR_OK) return false;
	put(d.Name); put(d.ObjectNames.Count());
	for (int i = 0; i < d.ObjectNames.Count(); i++) put(d.ObjectNames[i]);
	put(d.ProxyList.Count());
	for (int i = 0; i < d.ProxyList.Count(); i++) { put(d.ProxyList[i].Get_Name()); floats(&d.ProxyList[i].Get_Transform(), 12); }
	put_points(d.SnapPoints);
	return true;
}

#elif defined(IN_meshmdlio)
#include <string>
#include <vector>
extern std::vector<std::string> textures, mapper_args;
template <class T, class L> static int place(const T &x, L &list) { for (int i = 0; i < list.Count(); i++) if (list[i] == x) return i; return -1; }

/* A set of materials: for each pass one or many, as numbers of the lists. */
static void put_materials(MeshMatDescClass &d, MeshLoadContextClass *c, int passes) {
	for (int p = 0; p < passes; p++) {
		put(place(d.Material[p], c->VertexMaterials));
		put(d.MaterialArray[p] ? 1 : 0); if (d.MaterialArray[p]) for (int i = 0; i < d.VertexCount; i++) put(place(d.MaterialArray[p]->Peek_Element(i), c->VertexMaterials));
		put(d.Shader[p] == 0 ? -1 : place(d.Shader[p], c->Shaders));
		put(d.ShaderArray[p] ? 1 : 0); if (d.ShaderArray[p]) for (int i = 0; i < d.PolyCount; i++) put(place(d.ShaderArray[p]->Get_Element(i), c->Shaders));
		put(d.DCGSource[p] == VertexMaterialClass::MATERIAL ? 0 : 1);
		for (int s = 0; s < MeshMatDescClass::MAX_TEX_STAGES; s++) {
			put(place(d.Texture[p][s], c->Textures));
			put(d.TextureArray[p][s] ? 1 : 0); if (d.TextureArray[p][s]) for (int i = 0; i < d.PolyCount; i++) put(place(d.TextureArray[p][s]->Peek_Element(i), c->Textures));
			int uv = d.UVSource[p][s]; put(uv != -1 ? 1 : 0); if (uv != -1) floats(d.UV[uv]->Get_Array(), d.UV[uv]->Get_Count() * 2);
		}
	}
	put(d.ColorArray[0] ? 1 : 0); if (d.ColorArray[0]) ints(d.ColorArray[0]->Get_Array(), d.VertexCount);
}

/* Called where the engine would go on to make materials for the graphics card. */
void put_mesh(MeshModelClass *m, MeshLoadContextClass *c) {
	put(m->Get_Name()); put((uint32_t)m->W3dAttributes); put((int)m->SortLevel); put(m->Flags & ~7);
	put(m->PolyCount); put(m->VertexCount); floats(&m->BoundBoxMin, 3); floats(&m->BoundBoxMax, 3); floats(&m->BoundSphereCenter, 3); put(m->BoundSphereRadius);
	floats(m->Vertex->Get_Array(), m->VertexCount * 3); floats(m->VertexNorm->Get_Array(), m->VertexCount * 3);
	for (int i = 0; i < m->PolyCount; i++) { TriIndex &t = m->Poly->Get_Array()[i]; put((int)t.I); put((int)t.J); put((int)t.K); }
	bytes(m->PolySurfaceType->Get_Array(), m->PolyCount);
	put(m->VertexShadeIdx ? 1 : 0); if (m->VertexShadeIdx) ints(m->VertexShadeIdx->Get_Array(), m->VertexCount);
	put(m->VertexBoneLink ? 1 : 0); if (m->VertexBoneLink) for (int i = 0; i < m->VertexCount; i++) put((int)m->VertexBoneLink->Get_Array()[i]);
	put(m->UserText ? m->UserText->Get_Array() : "");
	AABTreeClass *tree = m->Get_Flag(MeshModelClass::SKIN) ? nullptr : m->CullTree; /* post_process */
	put(tree ? tree->NodeCount : -1);
	if (tree) { ints(tree->PolyIndices, tree->PolyCount); for (int i = 0; i < tree->NodeCount; i++) ints(&tree->Nodes[i], 8); }
	say("mesh");

	if (int n = c->LegacyMaterials.Count()) { put(n); put((int)textures.size()); for (std::string &t : textures) put(t.c_str()); say("materials of version 3"); return; }
	put(m->DefMatDesc->PassCount); put(c->Shaders.Count());
	for (int i = 0; i < c->Shaders.Count(); i++) {
		ShaderClass &s = c->Shaders[i];
		put((int)s.Get_Depth_Compare()); put((int)s.Get_Depth_Mask()); put((int)s.Get_Dst_Blend_Func()); put((int)s.Get_Primary_Gradient()); put((int)s.Get_Secondary_Gradient()); put((int)s.Get_Src_Blend_Func());
		put((int)s.Get_Texturing()); put((int)s.Get_Alpha_Test()); put((int)s.Get_Post_Detail_Color_Func()); put((int)s.Get_Post_Detail_Alpha_Func());
	}
	put((int)textures.size()); for (std::string &t : textures) put(t.c_str());
	put(c->VertexMaterials.Count());
	for (int i = 0; i < c->VertexMaterials.Count(); i++) {
		VertexMaterialClass *v = c->VertexMaterials[i]; Vector3 a;
		put(v->Get_Name()); v->Get_Ambient(&a); floats(&a, 3); v->Get_Diffuse(&a); floats(&a, 3); v->Get_Specular(&a); floats(&a, 3); v->Get_Emissive(&a); floats(&a, 3); put(v->Get_Shininess()); put(v->Get_Opacity());
	}
	for (std::string &a : mapper_args) put(a.c_str());
	say("materials");
	put_materials(*m->DefMatDesc, c, MeshMatDescClass::MAX_PASSES); say("passes");
	put_materials(c->AlternateMatDesc, c, MeshMatDescClass::MAX_PASSES); say("alternate passes");
}
void put_args(const char *a, const char *b) { mapper_args.push_back(a ? a : "-"); mapper_args.push_back(b ? b : "-"); }
#endif
