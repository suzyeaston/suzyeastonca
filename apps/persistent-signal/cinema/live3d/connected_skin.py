"""One indexed body surface, with garment classifications on faces.

Build from original topology, never by spatially welding already-separated
material patches. Eyes and eventual layered wardrobe stay separate objects.
This is a generic anatomical substrate, not a personalized likeness.
"""
from collections import defaultdict

def indexed_surface(faces_by_material, position, weights):
    """Return an indexed surface; each source vertex gets one position/weight.
    
    position(source_index, incident_materials) -> xyz
    weights(source_index) -> (four joint indices, four normalized weights)
    """
    incident = defaultdict(set)
    triangles, materials = [], []
    for material, faces in sorted(faces_by_material.items()):
        for face in faces:
            if len(face) != 3 or len(set(face)) != 3:
                raise ValueError("Expected nondegenerate triangles")
            triangles.append(face)
            materials.append(material)
            for v in face:
                incident[v].add(material)
    if not triangles:
        raise ValueError("Empty anatomical surface")
    ids = sorted(incident)
    index = {source: local for local, source in enumerate(ids)}
    pp, ss, ww = [], [], []
    for source in ids:
        pp.extend(position(source, frozenset(incident[source])))
        joints, skin = weights(source)
        if len(joints) != 4 or len(skin) != 4 or abs(sum(skin)-1) > .0001:
            raise ValueError("Expected four normalized skin influences")
        ss.extend(joints)
        ww.extend(skin)
    out = dict(position=pp, skinIndex=ss, skinWeight=ww,
               index=[index[v] for face in triangles for v in face],
               faceMaterial=materials, sourceIndex=ids)
    if component_count(out["index"], len(ids)) != 1:
        raise ValueError("Anatomical surface is not connected")
    return out

def component_count(indices, vertex_count):
    """Count connected components, including isolated vertices."""
    adj = [set() for _ in range(vertex_count)]
    if len(indices) % 3:
        raise ValueError("Invalid triangle index count")
    for a, b, c in zip(indices[::3], indices[1::3], indices[2::3]):
        if not all(0 <= i < vertex_count for i in (a,b,c)):
            raise ValueError("Triangle index out of bounds")
        adj[a].update((b,c)); adj[b].update((a,c)); adj[c].update((a,b))
    seen = set()
    count = 0
    for v in range(vertex_count):
        if v in seen:
            continue
        count += 1
        seen.add(v)
        stack = [v]
        while stack:
            u = stack.pop()
            for w in adj[u] - seen:
                seen.add(w)
                stack.append(w)
    return count
