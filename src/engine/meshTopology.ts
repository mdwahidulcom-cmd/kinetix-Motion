import type {
  LayerType,
  Mesh2DTopology,
  MeshVertex2D,
  SelectionMode,
  StudioModifier,
} from './types';

export function createDefaultMesh2D(): Mesh2DTopology {
  return {
    vertices: [
      { id: 'v0', x: 0, y: 0 },
      { id: 'v1', x: 100, y: 0 },
      { id: 'v2', x: 100, y: 100 },
      { id: 'v3', x: 0, y: 100 },
    ],
    faces: [[0, 1, 2, 3]],
    insetRatio: 0,
    cutLines: [],
    tiltX: 0,
    tiltY: 0,
    extrudeDepth: 0,
    bevelSegments: 2,
  };
}

export function createCircleMesh2D(sides = 12): Mesh2DTopology {
  const vertices: MeshVertex2D[] = [];
  const face: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    vertices.push({
      id: `v${i}`,
      x: Math.round((50 + Math.cos(a) * 48) * 10) / 10,
      y: Math.round((50 + Math.sin(a) * 48) * 10) / 10,
    });
    face.push(i);
  }
  return {
    vertices,
    faces: [face],
    insetRatio: 0,
    cutLines: [],
    tiltX: 0,
    tiltY: 0,
    extrudeDepth: 0,
    bevelSegments: 2,
  };
}

export function createStarMesh2D(points = 5): Mesh2DTopology {
  const vertices: MeshVertex2D[] = [];
  const face: number[] = [];
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 46 : 21;
    vertices.push({
      id: `v${i}`,
      x: Math.round((50 + Math.cos(a) * r) * 10) / 10,
      y: Math.round((50 + Math.sin(a) * r) * 10) / 10,
    });
    face.push(i);
  }
  return {
    vertices,
    faces: [face],
    insetRatio: 0,
    cutLines: [],
    tiltX: 0,
    tiltY: 0,
    extrudeDepth: 0,
    bevelSegments: 2,
  };
}

export function getLayerMesh2D(
  layerType: LayerType,
  mesh?: Mesh2DTopology
): Mesh2DTopology {
  if (mesh) return mesh;
  if (layerType === 'shape-circle' || layerType === 'shape-ring') {
    return createCircleMesh2D(12);
  }
  if (layerType === 'shape-star') {
    return createStarMesh2D(5);
  }
  return createDefaultMesh2D();
}

export function getMeshFaces2D(mesh: Mesh2DTopology): number[][] {
  if (mesh.faces !== undefined) {
    return mesh.faces;
  }
  if (mesh.vertices.length >= 3) {
    return [mesh.vertices.map((_, i) => i)];
  }
  return [];
}

export function getMeshEdges2D(
  mesh: Mesh2DTopology
): Array<{ id: string; aIndex: number; bIndex: number; a: MeshVertex2D; b: MeshVertex2D }> {
  const verts = mesh.vertices;
  const faces = getMeshFaces2D(mesh);
  const seen = new Set<string>();
  const edges: Array<{
    id: string;
    aIndex: number;
    bIndex: number;
    a: MeshVertex2D;
    b: MeshVertex2D;
  }> = [];

  if (faces.length === 0) return edges;

  if (faces.length === 1) {
    for (let i = 0; i < verts.length; i++) {
      const next = (i + 1) % verts.length;
      edges.push({
        id: `e${i}`,
        aIndex: i,
        bIndex: next,
        a: verts[i],
        b: verts[next],
      });
    }
    return edges;
  }

  for (const face of faces) {
    for (let i = 0; i < face.length; i++) {
      const aIndex = face[i];
      const bIndex = face[(i + 1) % face.length];
      if (aIndex === bIndex || !verts[aIndex] || !verts[bIndex]) continue;
      const min = Math.min(aIndex, bIndex);
      const max = Math.max(aIndex, bIndex);
      const key = `${min}_${max}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({
        id: `e_${key}`,
        aIndex,
        bIndex,
        a: verts[aIndex],
        b: verts[bIndex],
      });
    }
  }
  return edges;
}

function getTargetVertexIndices(
  mesh: Mesh2DTopology,
  mode: SelectionMode,
  selectedIds: string[]
): number[] {
  const count = mesh.vertices.length;
  const faces = getMeshFaces2D(mesh);

  if (mode === 'object') {
    return Array.from({ length: count }, (_, i) => i);
  }
  if (mode === 'face') {
    if (selectedIds.length === 0) {
      return Array.from({ length: count }, (_, i) => i);
    }
    const set = new Set<number>();
    for (const id of selectedIds) {
      if (id.startsWith('f')) {
        const fi = Number(id.slice(1));
        const face = faces[fi];
        if (face) face.forEach((vi) => set.add(vi));
      } else {
        const vi = mesh.vertices.findIndex((v) => v.id === id);
        if (vi >= 0) set.add(vi);
      }
    }
    return set.size ? Array.from(set) : Array.from({ length: count }, (_, i) => i);
  }
  if (mode === 'vertex') {
    const indices = selectedIds
      .map((id) => mesh.vertices.findIndex((v) => v.id === id))
      .filter((idx) => idx >= 0);
    return indices.length ? indices : [0];
  }
  if (mode === 'edge') {
    const set = new Set<number>();
    const edges = getMeshEdges2D(mesh);
    for (const id of selectedIds) {
      const edge = edges.find((e) => e.id === id);
      if (edge) {
        set.add(edge.aIndex);
        set.add(edge.bIndex);
      } else if (/^e\d+$/.test(id)) {
        const idx = Number(id.slice(1));
        if (idx >= 0 && idx < count) {
          set.add(idx);
          set.add((idx + 1) % count);
        }
      }
    }
    return set.size ? Array.from(set) : [0, 1];
  }
  return Array.from({ length: count }, (_, i) => i);
}

function clampCoord(val: number): number {
  return Math.round(Math.max(-55, Math.min(155, val)) * 10) / 10;
}

export function moveMeshElements2D(
  mesh: Mesh2DTopology,
  mode: SelectionMode,
  selectedIds: string[],
  dxPct: number,
  dyPct: number
): Mesh2DTopology {
  const targetIndices = new Set(
    getTargetVertexIndices(mesh, mode, selectedIds)
  );
  return {
    ...mesh,
    vertices: mesh.vertices.map((v, idx) =>
      targetIndices.has(idx)
        ? {
            ...v,
            x: clampCoord(v.x + dxPct),
            y: clampCoord(v.y + dyPct),
          }
        : v
    ),
  };
}

export function rotateMeshElements2D(
  mesh: Mesh2DTopology,
  mode: SelectionMode,
  selectedIds: string[],
  deltaDeg: number
): Mesh2DTopology {
  const indices = getTargetVertexIndices(mesh, mode, selectedIds);
  if (indices.length === 0) return mesh;

  let cx = 50;
  let cy = 50;
  if (indices.length > 1) {
    cx = indices.reduce((s, i) => s + mesh.vertices[i].x, 0) / indices.length;
    cy = indices.reduce((s, i) => s + mesh.vertices[i].y, 0) / indices.length;
  } else {
    cx = mesh.vertices.reduce((s, v) => s + v.x, 0) / mesh.vertices.length;
    cy = mesh.vertices.reduce((s, v) => s + v.y, 0) / mesh.vertices.length;
  }

  const rad = (deltaDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const set = new Set(indices);

  return {
    ...mesh,
    vertices: mesh.vertices.map((v, idx) => {
      if (!set.has(idx)) return v;
      const rx = v.x - cx;
      const ry = v.y - cy;
      return {
        ...v,
        x: clampCoord(cx + rx * cos - ry * sin),
        y: clampCoord(cy + rx * sin + ry * cos),
      };
    }),
  };
}

export function scaleMeshElements2D(
  mesh: Mesh2DTopology,
  mode: SelectionMode,
  selectedIds: string[],
  factor: number
): Mesh2DTopology {
  const safeFactor = Math.max(0.25, Math.min(2.5, factor));
  const indices = getTargetVertexIndices(mesh, mode, selectedIds);
  if (indices.length === 0) return mesh;

  let cx = 50;
  let cy = 50;
  if (indices.length > 1) {
    cx = indices.reduce((s, i) => s + mesh.vertices[i].x, 0) / indices.length;
    cy = indices.reduce((s, i) => s + mesh.vertices[i].y, 0) / indices.length;
  } else {
    cx = mesh.vertices.reduce((s, v) => s + v.x, 0) / mesh.vertices.length;
    cy = mesh.vertices.reduce((s, v) => s + v.y, 0) / mesh.vertices.length;
  }

  const set = new Set(indices);
  return {
    ...mesh,
    vertices: mesh.vertices.map((v, idx) => {
      if (!set.has(idx)) return v;
      return {
        ...v,
        x: clampCoord(cx + (v.x - cx) * safeFactor),
        y: clampCoord(cy + (v.y - cy) * safeFactor),
      };
    }),
  };
}

/**
 * Real Blender 2D/2.5D Loop Cut:
 * Slices EVERY crossed polygon face along `x = positionPct` (vertical) or
 * `y = positionPct` (horizontal), inserting shared edge vertices, splitting
 * each face into two connected sub-faces, and building real shared interior
 * cut edges that bend all attached faces when moved.
 */
export function applyLoopCut2D(
  mesh: Mesh2DTopology,
  orientation: 'vertical' | 'horizontal',
  positionPct = 50
): Mesh2DTopology {
  const p = Math.max(6, Math.min(94, positionPct));
  const cutId = `cut_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

  const nextVerts = [...mesh.vertices];
  const faces = getMeshFaces2D(mesh);
  const edgeSplitCache = new Map<string, number>();
  const allNewCuts: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

  const getOrSplitEdge = (ai: number, bi: number): number | null => {
    const key = ai < bi ? `${ai}_${bi}` : `${bi}_${ai}`;
    const existing = edgeSplitCache.get(key);
    if (existing !== undefined) return existing;

    const a = nextVerts[ai];
    const b = nextVerts[bi];
    const aCoord = orientation === 'vertical' ? a.x : a.y;
    const bCoord = orientation === 'vertical' ? b.x : b.y;
    const crosses =
      (aCoord < p - 0.15 && bCoord > p + 0.15) ||
      (aCoord > p + 0.15 && bCoord < p - 0.15);
    if (!crosses) return null;

    const t = (p - aCoord) / (bCoord - aCoord);
    const ix = clampCoord(a.x + (b.x - a.x) * t);
    const iy = clampCoord(a.y + (b.y - a.y) * t);
    const newIdx = nextVerts.length;
    nextVerts.push({
      id: `v_${cutId}_${newIdx}`,
      x: ix,
      y: iy,
    });
    edgeSplitCache.set(key, newIdx);
    return newIdx;
  };

  const nextFaces: number[][] = [];
  const pushUnique = (arr: number[], idx: number) => {
    if (arr[arr.length - 1] !== idx && !arr.includes(idx)) {
      arr.push(idx);
    }
  };

  for (const face of faces) {
    if (face.length < 3) continue;
    const sideA: number[] = [];
    const sideB: number[] = [];
    const hits: number[] = [];

    for (let i = 0; i < face.length; i++) {
      const curr = face[i];
      const next = face[(i + 1) % face.length];
      const coord = orientation === 'vertical' ? nextVerts[curr].x : nextVerts[curr].y;
      const onPlane = Math.abs(coord - p) <= 0.15;

      if (onPlane) {
        pushUnique(sideA, curr);
        pushUnique(sideB, curr);
        pushUnique(hits, curr);
      } else if (coord < p) {
        pushUnique(sideA, curr);
      } else {
        pushUnique(sideB, curr);
      }

      const splitIdx = getOrSplitEdge(curr, next);
      if (splitIdx !== null) {
        pushUnique(sideA, splitIdx);
        pushUnique(sideB, splitIdx);
        pushUnique(hits, splitIdx);
      }
    }

    if (hits.length >= 2 && sideA.length >= 3 && sideB.length >= 3) {
      nextFaces.push(sideA, sideB);
      const va = nextVerts[hits[0]];
      const vb = nextVerts[hits[1]];
      allNewCuts.push({ x1: va.x, y1: va.y, x2: vb.x, y2: vb.y });
    } else {
      nextFaces.push(face);
    }
  }

  const cutLinesToAdd =
    allNewCuts.length > 0
      ? allNewCuts.map((c, idx) => ({ id: `${cutId}_${idx}`, ...c }))
      : [
          orientation === 'vertical'
            ? { id: cutId, x1: p, y1: 0, x2: p, y2: 100 }
            : { id: cutId, x1: 0, y1: p, x2: 100, y2: p },
        ];

  return {
    ...mesh,
    vertices: nextVerts,
    faces: nextFaces,
    cutLines: [...mesh.cutLines, ...cutLinesToAdd],
  };
}

/**
 * Real Blender Extrude (`E`):
 * - In `edge` mode: creates 2 new extruded vertices + 1 new quad face projecting outward from the selected edge!
 * - In `face` mode: creates an outer concentric extruded ring of vertices + N quad bridge faces (works on quads & circles)!
 * - In `vertex` mode: extrudes a new connected vertex outward radially.
 */
export function applyExtrude2D(
  mesh: Mesh2DTopology,
  mode: SelectionMode,
  selectedIds: string[],
  step = 12
): Mesh2DTopology {
  const faces = getMeshFaces2D(mesh);
  const edges = getMeshEdges2D(mesh);
  const nextVerts = [...mesh.vertices];
  const uid = `ext_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 4)}`;
  const dist = Math.max(4, Math.min(35, Math.abs(step) || 12));

  if (mode === 'edge' && edges.length > 0) {
    const targetEdge =
      edges.find((e) => selectedIds.includes(e.id)) ?? edges[0];
    const cx = nextVerts.reduce((s, v) => s + v.x, 0) / nextVerts.length;
    const cy = nextVerts.reduce((s, v) => s + v.y, 0) / nextVerts.length;

    const dx = targetEdge.b.x - targetEdge.a.x;
    const dy = targetEdge.b.y - targetEdge.a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Candidate normal
    let nx = dy / len;
    let ny = -dx / len;
    const midX = (targetEdge.a.x + targetEdge.b.x) * 0.5;
    const midY = (targetEdge.a.y + targetEdge.b.y) * 0.5;
    if (nx * (midX - cx) + ny * (midY - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }

    const idxA = nextVerts.length;
    const idxB = idxA + 1;
    nextVerts.push(
      {
        id: `${uid}_a`,
        x: clampCoord(targetEdge.a.x + nx * dist),
        y: clampCoord(targetEdge.a.y + ny * dist),
      },
      {
        id: `${uid}_b`,
        x: clampCoord(targetEdge.b.x + nx * dist),
        y: clampCoord(targetEdge.b.y + ny * dist),
      }
    );

    const newQuad = [targetEdge.aIndex, targetEdge.bIndex, idxB, idxA];
    return {
      ...mesh,
      vertices: nextVerts,
      faces: [...faces, newQuad],
      extrudeDepth: Math.min(36, (mesh.extrudeDepth || 0) + Math.round(dist * 0.6)),
    };
  }

  if (mode === 'vertex') {
    const cx = nextVerts.reduce((s, v) => s + v.x, 0) / nextVerts.length;
    const cy = nextVerts.reduce((s, v) => s + v.y, 0) / nextVerts.length;
    const targetIndices = getTargetVertexIndices(mesh, 'vertex', selectedIds);
    const vIdx = targetIndices[0] ?? 0;
    const v = nextVerts[vIdx];
    const vx = v.x - cx;
    const vy = v.y - cy;
    const len = Math.hypot(vx, vy) || 1;
    const nextV = {
      id: `${uid}_v`,
      x: clampCoord(v.x + (vx / len) * dist),
      y: clampCoord(v.y + (vy / len) * dist),
    };
    const newIdx = nextVerts.length;
    nextVerts.push(nextV);
    const prevIdx = (vIdx - 1 + mesh.vertices.length) % mesh.vertices.length;
    return {
      ...mesh,
      vertices: nextVerts,
      faces: [...faces, [prevIdx, vIdx, newIdx]],
      extrudeDepth: Math.min(36, (mesh.extrudeDepth || 0) + Math.round(dist * 0.5)),
    };
  }

  // Face mode (works on Quads, Circles, Polygons): Extrude outer ring of vertices + ring faces!
  if (nextVerts.length <= 24) {
    const targetFaceIdx =
      selectedIds[0]?.startsWith('f')
        ? Math.max(0, Math.min(faces.length - 1, Number(selectedIds[0].slice(1))))
        : 0;
    const face = faces[targetFaceIdx] ?? nextVerts.map((_, i) => i);
    const cx = face.reduce((s, vi) => s + nextVerts[vi].x, 0) / face.length;
    const cy = face.reduce((s, vi) => s + nextVerts[vi].y, 0) / face.length;

    const baseOffset = nextVerts.length;
    const outerLoop: number[] = [];
    for (let i = 0; i < face.length; i++) {
      const v = nextVerts[face[i]];
      const vx = v.x - cx;
      const vy = v.y - cy;
      const len = Math.hypot(vx, vy) || 1;
      nextVerts.push({
        id: `${uid}_${i}`,
        x: clampCoord(v.x + (vx / len) * dist),
        y: clampCoord(v.y + (vy / len) * dist),
      });
      outerLoop.push(baseOffset + i);
    }

    const ringFaces: number[][] = [];
    for (let i = 0; i < face.length; i++) {
      const n = (i + 1) % face.length;
      ringFaces.push([face[i], face[n], outerLoop[n], outerLoop[i]]);
    }

    return {
      ...mesh,
      vertices: nextVerts,
      faces: [...faces, ...ringFaces],
      extrudeDepth: Math.min(36, Math.max(0, (mesh.extrudeDepth || 0) + step)),
    };
  }

  return {
    ...mesh,
    extrudeDepth: Math.min(36, Math.max(0, (mesh.extrudeDepth || 0) + step)),
  };
}

/**
 * Multi-segment Blender Bevel (`B`):
 * Chamfers or rounds targeted corners with `segments` steps (creating `segments + 1` vertices per corner)
 * and updates polygon faces cleanly.
 */
export function applyBevel2D(
  mesh: Mesh2DTopology,
  mode: SelectionMode,
  selectedIds: string[],
  bevelRatio = 0.16,
  segments = 1
): Mesh2DTopology {
  if (mesh.vertices.length >= 48) return mesh;
  const segCount = Math.max(1, Math.min(4, segments));
  const targetSet = new Set(getTargetVertexIndices(mesh, mode, selectedIds));
  const verts = mesh.vertices;
  const nextVerts: MeshVertex2D[] = [];
  const oldToNewMap = new Map<number, number[]>();
  const uid = Math.random().toString(36).slice(2, 5);

  for (let i = 0; i < verts.length; i++) {
    const prev = verts[(i - 1 + verts.length) % verts.length];
    const curr = verts[i];
    const next = verts[(i + 1) % verts.length];

    if (targetSet.has(i) || mode === 'face' || mode === 'object') {
      const p1x = curr.x + (prev.x - curr.x) * bevelRatio;
      const p1y = curr.y + (prev.y - curr.y) * bevelRatio;
      const p2x = curr.x + (next.x - curr.x) * bevelRatio;
      const p2y = curr.y + (next.y - curr.y) * bevelRatio;
      const created: number[] = [];

      for (let s = 0; s <= segCount; s++) {
        const t = s / segCount;
        // Quadratic Bezier curve through (p1 -> curr -> p2) for smooth rounded multi-segment bevel
        const u = 1 - t;
        const bx = u * u * p1x + 2 * u * t * curr.x + t * t * p2x;
        const by = u * u * p1y + 2 * u * t * curr.y + t * t * p2y;
        const newIdx = nextVerts.length;
        nextVerts.push({
          id: `${curr.id}_b${s}_${uid}`,
          x: clampCoord(bx),
          y: clampCoord(by),
        });
        created.push(newIdx);
      }
      oldToNewMap.set(i, created);
    } else {
      const newIdx = nextVerts.length;
      nextVerts.push(curr);
      oldToNewMap.set(i, [newIdx]);
    }
  }

  const prevFaces = getMeshFaces2D(mesh);
  const nextFaces: number[][] = prevFaces.map((face) => {
    const rebuilt: number[] = [];
    for (const vi of face) {
      const mapped = oldToNewMap.get(vi);
      if (mapped) rebuilt.push(...mapped);
    }
    return rebuilt;
  });

  return {
    ...mesh,
    vertices: nextVerts,
    faces: nextFaces,
    bevelSegments: segCount,
  };
}

export function applyInsetFace2D(
  mesh: Mesh2DTopology,
  step = 0.12
): Mesh2DTopology {
  const nextRatio = Math.min(
    0.42,
    Math.round(((mesh.insetRatio || 0) + step) * 100) / 100
  );
  return {
    ...mesh,
    insetRatio: nextRatio,
  };
}

export function applyKnifeCut2D(
  mesh: Mesh2DTopology,
  p1: { x: number; y: number },
  p2: { x: number; y: number }
): Mesh2DTopology {
  const id = `knife_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const lenSq = dx * dx + dy * dy;

  if (lenSq < 1) {
    return {
      ...mesh,
      cutLines: [
        ...mesh.cutLines,
        {
          id,
          x1: clampCoord(p1.x),
          y1: clampCoord(p1.y),
          x2: clampCoord(p2.x),
          y2: clampCoord(p2.y),
        },
      ],
    };
  }

  // Real face split across line equation passing through p1 -> p2
  const faces = getMeshFaces2D(mesh);
  const nextVerts = [...mesh.vertices];
  const edgeSplitCache = new Map<string, number>();

  const signedDist = (pt: { x: number; y: number }) =>
    (pt.x - p1.x) * -dy + (pt.y - p1.y) * dx;

  const getSplit = (ai: number, bi: number): number | null => {
    const key = ai < bi ? `${ai}_${bi}` : `${bi}_${ai}`;
    const cached = edgeSplitCache.get(key);
    if (cached !== undefined) return cached;
    const a = nextVerts[ai];
    const b = nextVerts[bi];
    const da = signedDist(a);
    const db = signedDist(b);
    if ((da < -0.5 && db > 0.5) || (da > 0.5 && db < -0.5)) {
      const t = da / (da - db);
      const newIdx = nextVerts.length;
      nextVerts.push({
        id: `vk_${id}_${newIdx}`,
        x: clampCoord(a.x + (b.x - a.x) * t),
        y: clampCoord(a.y + (b.y - a.y) * t),
      });
      edgeSplitCache.set(key, newIdx);
      return newIdx;
    }
    return null;
  };

  const nextFaces: number[][] = [];
  for (const face of faces) {
    const sA: number[] = [];
    const sB: number[] = [];
    let hits = 0;
    for (let i = 0; i < face.length; i++) {
      const curr = face[i];
      const next = face[(i + 1) % face.length];
      const d = signedDist(nextVerts[curr]);
      if (d <= 0) sA.push(curr);
      if (d >= 0) sB.push(curr);
      const splitIdx = getSplit(curr, next);
      if (splitIdx !== null) {
        sA.push(splitIdx);
        sB.push(splitIdx);
        hits++;
      }
    }
    if (hits >= 2 && sA.length >= 3 && sB.length >= 3) {
      nextFaces.push(sA, sB);
    } else {
      nextFaces.push(face);
    }
  }

  return {
    ...mesh,
    vertices: nextVerts,
    faces: nextFaces,
    cutLines: [
      ...mesh.cutLines,
      {
        id,
        x1: clampCoord(p1.x),
        y1: clampCoord(p1.y),
        x2: clampCoord(p2.x),
        y2: clampCoord(p2.y),
      },
    ],
  };
}

export function getInsetPolygonVertices(
  mesh: Mesh2DTopology
): MeshVertex2D[] {
  const ratio = mesh.insetRatio || 0;
  if (ratio <= 0 || mesh.vertices.length < 3) return [];
  const faces = getMeshFaces2D(mesh);
  const primary = faces[0] ?? mesh.vertices.map((_, i) => i);
  const cx =
    primary.reduce((s, vi) => s + (mesh.vertices[vi]?.x ?? 50), 0) / primary.length;
  const cy =
    primary.reduce((s, vi) => s + (mesh.vertices[vi]?.y ?? 50), 0) / primary.length;
  return primary.map((vi) => {
    const v = mesh.vertices[vi];
    return {
      id: `${v.id}_in`,
      x: clampCoord(v.x + (cx - v.x) * ratio * 2),
      y: clampCoord(v.y + (cy - v.y) * ratio * 2),
    };
  });
}

export function deleteMeshElements2D(
  mesh: Mesh2DTopology,
  mode: SelectionMode,
  selectedIds: string[]
): Mesh2DTopology {
  const faces = getMeshFaces2D(mesh);
  if (faces.length === 0 || mesh.vertices.length === 0) return mesh;

  let nextFaces: number[][] = [];

  if (mode === 'face') {
    const removeFaceIndices = new Set<number>();
    for (const id of selectedIds) {
      if (id.startsWith('f')) {
        const fi = Number(id.slice(1));
        if (!Number.isNaN(fi) && fi >= 0 && fi < faces.length) {
          removeFaceIndices.add(fi);
        }
      }
    }
    if (removeFaceIndices.size === 0) {
      removeFaceIndices.add(0);
    }
    nextFaces = faces.filter((_, fi) => !removeFaceIndices.has(fi));
  } else if (mode === 'edge') {
    const edges = getMeshEdges2D(mesh);
    const edgePairs: Array<[number, number]> = [];
    for (const id of selectedIds) {
      const edge = edges.find((e) => e.id === id);
      if (edge) edgePairs.push([edge.aIndex, edge.bIndex]);
    }
    if (edgePairs.length === 0 && edges[0]) {
      edgePairs.push([edges[0].aIndex, edges[0].bIndex]);
    }
    if (edgePairs.length === 0) return mesh;

    const hasEdge = (face: number[], a: number, b: number) => {
      for (let i = 0; i < face.length; i++) {
        const u = face[i];
        const v = face[(i + 1) % face.length];
        if ((u === a && v === b) || (u === b && v === a)) return true;
      }
      return false;
    };

    if (faces.length === 1) {
      // Single polygon: remove vertices of targeted edge if >= 3 vertices remain, else remove face
      const removeSet = new Set(edgePairs.flat());
      const trimmed = faces[0].filter((vi) => !removeSet.has(vi));
      nextFaces = trimmed.length >= 3 ? [trimmed] : [];
    } else {
      // Multi-face mesh: Blender X -> Edges deletes faces sharing any selected edge
      nextFaces = faces.filter(
        (face) => !edgePairs.some(([a, b]) => hasEdge(face, a, b))
      );
    }
  } else {
    // Vertex (or object fallback -> remove first selected vertex)
    const targetIndices = new Set(
      getTargetVertexIndices(mesh, mode === 'object' ? 'vertex' : mode, selectedIds)
    );
    if (targetIndices.size === 0 && mesh.vertices.length > 0) {
      targetIndices.add(0);
    }

    if (faces.length === 1) {
      // Single face polygon: dissolve deleted vertex from boundary loop (e.g. Quad -> Triangle)
      const trimmed = faces[0].filter((vi) => !targetIndices.has(vi));
      nextFaces = trimmed.length >= 3 ? [trimmed] : [];
    } else {
      // Multi-face mesh: Blender X -> Vertices removes all faces touching deleted vertices
      nextFaces = faces.filter(
        (face) => !face.some((vi) => targetIndices.has(vi))
      );
    }
  }

  // Prune unreferenced vertices and remap indices cleanly
  const usedOldIndices = new Set<number>();
  for (const face of nextFaces) {
    for (const vi of face) usedOldIndices.add(vi);
  }
  const remap = new Map<number, number>();
  const compactedVerts: MeshVertex2D[] = [];
  mesh.vertices.forEach((v, oldIdx) => {
    if (usedOldIndices.has(oldIdx)) {
      remap.set(oldIdx, compactedVerts.length);
      compactedVerts.push(v);
    }
  });

  const remappedFaces = nextFaces
    .map((face) =>
      face
        .map((vi) => remap.get(vi))
        .filter((vi): vi is number => vi !== undefined)
    )
    .filter((face) => face.length >= 3);

  return {
    ...mesh,
    vertices: compactedVerts,
    faces: remappedFaces,
    cutLines: remappedFaces.length <= 1 ? [] : mesh.cutLines,
  };
}

export function computeMeshClipPath(
  mesh?: Mesh2DTopology
): string | undefined {
  if (!mesh) return undefined;
  const faces = mesh.faces !== undefined ? mesh.faces : getMeshFaces2D(mesh);
  if (faces.length === 0 || mesh.vertices.length < 3) {
    return 'polygon(0% 0%, 0% 0%, 0% 0%)';
  }

  const isDefaultQuad =
    faces.length === 1 &&
    mesh.vertices.length === 4 &&
    faces[0].length === 4 &&
    mesh.vertices[0].x === 0 &&
    mesh.vertices[0].y === 0 &&
    mesh.vertices[1].x === 100 &&
    mesh.vertices[1].y === 0 &&
    mesh.vertices[2].x === 100 &&
    mesh.vertices[2].y === 100 &&
    mesh.vertices[3].x === 0 &&
    mesh.vertices[3].y === 100;
  if (isDefaultQuad) return undefined;

  if (faces.length === 1) {
    const ordered = faces[0]
      .map((vi) => mesh.vertices[vi])
      .filter(Boolean);
    if (ordered.length < 3) return 'polygon(0% 0%, 0% 0%, 0% 0%)';
    return `polygon(${ordered.map((v) => `${v.x.toFixed(1)}% ${v.y.toFixed(1)}%`).join(', ')})`;
  }

  // Trace directed outer boundary loop for multi-face meshes (preserves concave notches/deleted faces)
  const dirEdges = new Map<string, [number, number]>();
  for (const f of faces) {
    for (let i = 0; i < f.length; i++) {
      const a = f[i];
      const b = f[(i + 1) % f.length];
      const revKey = `${b}_${a}`;
      if (dirEdges.has(revKey)) {
        dirEdges.delete(revKey);
      } else {
        dirEdges.set(`${a}_${b}`, [a, b]);
      }
    }
  }

  const nextByStart = new Map<number, number>();
  for (const [a, b] of dirEdges.values()) {
    if (!nextByStart.has(a)) nextByStart.set(a, b);
  }

  const firstEdge = dirEdges.values().next().value as [number, number] | undefined;
  if (firstEdge) {
    const loop: MeshVertex2D[] = [];
    const seen = new Set<number>();
    let curr: number | undefined = firstEdge[0];
    while (curr !== undefined && !seen.has(curr) && loop.length <= mesh.vertices.length + 2) {
      seen.add(curr);
      const v = mesh.vertices[curr];
      if (v) loop.push(v);
      curr = nextByStart.get(curr);
    }
    if (loop.length >= 3) {
      return `polygon(${loop.map((v) => `${v.x.toFixed(1)}% ${v.y.toFixed(1)}%`).join(', ')})`;
    }
  }

  const pts = mesh.vertices
    .map((v) => `${v.x.toFixed(1)}% ${v.y.toFixed(1)}%`)
    .join(', ');
  return `polygon(${pts})`;
}

// ==========================================
// Editable 3D Mesh Topology (Real Loop Cut / Extrude / Bevel / Inset)
// ==========================================

export type Mesh3DPrimitive = 'cube' | 'prism' | 'bevel-card' | 'ring';

export interface EditableMesh3D {
  id: string;
  name: string;
  primitive: Mesh3DPrimitive;
  color: string;
  roughness: number;
  metalness: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  vertices: Array<[number, number, number]>;
  faces: number[][];
  edges: Array<[number, number]>;
  insetRatio: number;
  loopCuts: number;
  knifeSlices: Array<{ a: [number, number, number]; b: [number, number, number] }>;
  modifiers: StudioModifier[];
}

function rebuildEdgesFromFaces(faces: number[][]): Array<[number, number]> {
  const seen = new Set<string>();
  const edges: Array<[number, number]> = [];
  for (const face of faces) {
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      if (a === b) continue;
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([a, b]);
      }
    }
  }
  return edges;
}

export function createEditableMesh3D(
  primitive: Mesh3DPrimitive,
  index = 0
): EditableMesh3D {
  const palette = ['#F59E0B', '#38BDF8', '#10B981', '#A78BFA'];
  const color = palette[index % palette.length];
  const id = `mesh3d_${Date.now().toString(36)}_${index}`;

  if (primitive === 'prism') {
    const h = 0.7;
    const r = 0.75;
    const vertices: Array<[number, number, number]> = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      vertices.push([Math.cos(a) * r, -h, Math.sin(a) * r]);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      vertices.push([Math.cos(a) * r, h, Math.sin(a) * r]);
    }
    const faces: number[][] = [
      [0, 1, 2, 3, 4, 5],
      [11, 10, 9, 8, 7, 6],
    ];
    for (let i = 0; i < 6; i++) {
      const n = (i + 1) % 6;
      faces.push([i, n, n + 6, i + 6]);
    }
    return {
      id,
      name: 'Hex Prism',
      primitive,
      color,
      roughness: 0.28,
      metalness: 0.65,
      position: [index === 0 ? 0 : (index - 0.5) * 1.4, 0, 0],
      rotation: [0.15, 0.35, 0],
      scale: [1, 1, 1],
      vertices,
      faces,
      edges: rebuildEdgesFromFaces(faces),
      insetRatio: 0,
      loopCuts: 0,
      knifeSlices: [],
      modifiers: [],
    };
  }

  const w = primitive === 'bevel-card' ? 1.15 : 0.72;
  const h = primitive === 'bevel-card' ? 0.68 : 0.72;
  const d = primitive === 'bevel-card' ? 0.14 : 0.72;

  const vertices: Array<[number, number, number]> = [
    [-w, -h, -d],
    [w, -h, -d],
    [w, h, -d],
    [-w, h, -d],
    [-w, -h, d],
    [w, -h, d],
    [w, h, d],
    [-w, h, d],
  ];
  const faces: number[][] = [
    [4, 5, 6, 7],
    [0, 3, 2, 1],
    [2, 3, 7, 6],
    [0, 1, 5, 4],
    [0, 4, 7, 3],
    [1, 2, 6, 5],
  ];

  return {
    id,
    name: primitive === 'bevel-card' ? '3D Card' : 'Motion Cube',
    primitive,
    color,
    roughness: primitive === 'bevel-card' ? 0.2 : 0.32,
    metalness: primitive === 'bevel-card' ? 0.4 : 0.7,
    position: [index === 0 ? 0 : (index % 2 === 0 ? -1.2 : 1.2), 0, 0],
    rotation: [0.22, -0.45, 0],
    scale: [1, 1, 1],
    vertices,
    faces,
    edges: rebuildEdgesFromFaces(faces),
    insetRatio: 0,
    loopCuts: 0,
    knifeSlices: [],
    modifiers: [],
  };
}

export function getTargetVertices3D(
  mesh: EditableMesh3D,
  mode: SelectionMode,
  selectedIndex: number
): number[] {
  if (mode === 'object') {
    return mesh.vertices.map((_, i) => i);
  }
  if (mode === 'vertex') {
    const idx = Math.max(0, Math.min(mesh.vertices.length - 1, selectedIndex));
    return [idx];
  }
  if (mode === 'edge') {
    const edge = mesh.edges[Math.max(0, Math.min(mesh.edges.length - 1, selectedIndex))];
    return edge ? [edge[0], edge[1]] : [0, 1];
  }
  const face = mesh.faces[Math.max(0, Math.min(mesh.faces.length - 1, selectedIndex))];
  return face ? [...face] : [0, 1, 2, 3];
}

export function transformMesh3DSelection(
  mesh: EditableMesh3D,
  mode: SelectionMode,
  selectedIndex: number,
  action: 'move' | 'rotate' | 'scale',
  delta: [number, number, number]
): EditableMesh3D {
  if (mode === 'object') {
    if (action === 'move') {
      return {
        ...mesh,
        position: [
          mesh.position[0] + delta[0],
          mesh.position[1] + delta[1],
          mesh.position[2] + delta[2],
        ],
      };
    }
    if (action === 'rotate') {
      return {
        ...mesh,
        rotation: [
          mesh.rotation[0] + delta[0],
          mesh.rotation[1] + delta[1],
          mesh.rotation[2] + delta[2],
        ],
      };
    }
    return {
      ...mesh,
      scale: [
        Math.max(0.2, mesh.scale[0] + delta[0]),
        Math.max(0.2, mesh.scale[1] + delta[1]),
        Math.max(0.2, mesh.scale[2] + delta[2]),
      ],
    };
  }

  const targetIndices = getTargetVertices3D(mesh, mode, selectedIndex);
  const targetSet = new Set(targetIndices);
  const nextVerts = mesh.vertices.map((v) => [...v] as [number, number, number]);

  let cx = 0;
  let cy = 0;
  let cz = 0;
  if (targetIndices.length > 1) {
    for (const idx of targetIndices) {
      cx += nextVerts[idx][0];
      cy += nextVerts[idx][1];
      cz += nextVerts[idx][2];
    }
    cx /= targetIndices.length;
    cy /= targetIndices.length;
    cz /= targetIndices.length;
  }

  for (const idx of targetSet) {
    const v = nextVerts[idx];
    if (action === 'move') {
      v[0] += delta[0];
      v[1] += delta[1];
      v[2] += delta[2];
    } else if (action === 'scale') {
      const f = Math.max(0.35, 1 + delta[0]);
      v[0] = cx + (v[0] - cx) * f;
      v[1] = cy + (v[1] - cy) * f;
      v[2] = cz + (v[2] - cz) * f;
    } else if (action === 'rotate') {
      const angY = delta[1] || delta[0];
      const cos = Math.cos(angY);
      const sin = Math.sin(angY);
      const rx = v[0] - cx;
      const rz = v[2] - cz;
      v[0] = cx + rx * cos - rz * sin;
      v[2] = cz + rx * sin + rz * cos;
    }
  }

  return {
    ...mesh,
    vertices: nextVerts,
  };
}

export function applyLoopCut3D(
  mesh: EditableMesh3D,
  axis: 'x' | 'y' | 'z' = 'y',
  cutCoord?: number
): EditableMesh3D {
  const axisIdx = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const coords = mesh.vertices.map((v) => v[axisIdx]);
  const minC = Math.min(...coords);
  const maxC = Math.max(...coords);
  const offsetIndex = mesh.loopCuts % 3;
  const planeVal =
    cutCoord !== undefined
      ? cutCoord
      : minC + (maxC - minC) * (offsetIndex === 0 ? 0.5 : offsetIndex === 1 ? 0.28 : 0.72);

  const newVerts = mesh.vertices.map((v) => [...v] as [number, number, number]);
  const edgeMidCache = new Map<string, number>();

  const getOrCreateSplitVertex = (a: number, b: number): number | null => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    const existing = edgeMidCache.get(key);
    if (existing !== undefined) return existing;

    const va = newVerts[a];
    const vb = newVerts[b];
    const da = va[axisIdx] - planeVal;
    const db = vb[axisIdx] - planeVal;
    if ((da < -1e-4 && db > 1e-4) || (da > 1e-4 && db < -1e-4)) {
      const t = da / (da - db);
      const pt: [number, number, number] = [
        va[0] + (vb[0] - va[0]) * t,
        va[1] + (vb[1] - va[1]) * t,
        va[2] + (vb[2] - va[2]) * t,
      ];
      const idx = newVerts.length;
      newVerts.push(pt);
      edgeMidCache.set(key, idx);
      return idx;
    }
    return null;
  };

  const nextFaces: number[][] = [];
  let cutAnyFace = false;

  for (const face of mesh.faces) {
    const sideA: number[] = [];
    const sideB: number[] = [];
    const hits: number[] = [];

    for (let i = 0; i < face.length; i++) {
      const curr = face[i];
      const next = face[(i + 1) % face.length];
      const val = newVerts[curr][axisIdx] - planeVal;

      if (val <= 0) sideA.push(curr);
      if (val >= 0) sideB.push(curr);

      const splitIdx = getOrCreateSplitVertex(curr, next);
      if (splitIdx !== null) {
        sideA.push(splitIdx);
        sideB.push(splitIdx);
        hits.push(splitIdx);
      }
    }

    if (hits.length >= 2 && sideA.length >= 3 && sideB.length >= 3) {
      cutAnyFace = true;
      nextFaces.push(sideA, sideB);
    } else {
      nextFaces.push(face);
    }
  }

  if (!cutAnyFace && cutCoord === undefined) {
    const altAxis: 'x' | 'y' | 'z' = axis === 'y' ? 'x' : axis === 'x' ? 'z' : 'y';
    return applyLoopCut3D(mesh, altAxis, 0);
  }

  return {
    ...mesh,
    vertices: newVerts,
    faces: nextFaces,
    edges: rebuildEdgesFromFaces(nextFaces),
    loopCuts: mesh.loopCuts + 1,
  };
}

function computeFaceNormal(
  vertices: Array<[number, number, number]>,
  face: number[]
): [number, number, number] {
  if (face.length < 3) return [0, 1, 0];
  const p0 = vertices[face[0]];
  const p1 = vertices[face[1]];
  const p2 = vertices[face[2]];
  const ux = p1[0] - p0[0];
  const uy = p1[1] - p0[1];
  const uz = p1[2] - p0[2];
  const vx = p2[0] - p0[0];
  const vy = p2[1] - p0[1];
  const vz = p2[2] - p0[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

export function applyExtrude3D(
  mesh: EditableMesh3D,
  faceIndex = 0,
  distance = 0.35
): EditableMesh3D {
  const safeIdx = Math.max(0, Math.min(mesh.faces.length - 1, faceIndex));
  const face = mesh.faces[safeIdx];
  if (!face || face.length < 3) return mesh;

  const [nx, ny, nz] = computeFaceNormal(mesh.vertices, face);
  const newVerts = [...mesh.vertices];
  const baseIdx = newVerts.length;
  const extrudedFace: number[] = [];

  for (let i = 0; i < face.length; i++) {
    const v = mesh.vertices[face[i]];
    newVerts.push([
      v[0] + nx * distance,
      v[1] + ny * distance,
      v[2] + nz * distance,
    ]);
    extrudedFace.push(baseIdx + i);
  }

  const nextFaces = mesh.faces.filter((_, i) => i !== safeIdx);
  nextFaces.push(extrudedFace);
  for (let i = 0; i < face.length; i++) {
    const n = (i + 1) % face.length;
    nextFaces.push([face[i], face[n], extrudedFace[n], extrudedFace[i]]);
  }

  return {
    ...mesh,
    vertices: newVerts,
    faces: nextFaces,
    edges: rebuildEdgesFromFaces(nextFaces),
  };
}

export function applyBevel3D(
  mesh: EditableMesh3D,
  amount = 0.14,
  segments = 1
): EditableMesh3D {
  let out = mesh;
  const segCount = Math.max(1, Math.min(3, segments));
  const stepAmt = amount / segCount;

  for (let pass = 0; pass < segCount; pass++) {
    if (out.faces.length > 72) break;
    const newVerts: Array<[number, number, number]> = [];
    const nextFaces: number[][] = [];
    const edgeSplitMap = new Map<string, [number, number]>();

    for (let fi = 0; fi < out.faces.length; fi++) {
      const face = out.faces[fi];
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (const vi of face) {
        cx += out.vertices[vi][0];
        cy += out.vertices[vi][1];
        cz += out.vertices[vi][2];
      }
      cx /= face.length;
      cy /= face.length;
      cz /= face.length;

      const insetVerts: number[] = [];
      for (let i = 0; i < face.length; i++) {
        const vi = face[i];
        const v = out.vertices[vi];
        const newIdx = newVerts.length;
        newVerts.push([
          v[0] + (cx - v[0]) * stepAmt,
          v[1] + (cy - v[1]) * stepAmt,
          v[2] + (cz - v[2]) * stepAmt,
        ]);
        insetVerts.push(newIdx);
      }
      nextFaces.push(insetVerts);

      for (let i = 0; i < face.length; i++) {
        const a = face[i];
        const b = face[(i + 1) % face.length];
        edgeSplitMap.set(`${fi}_${a}_${b}`, [
          insetVerts[i],
          insetVerts[(i + 1) % face.length],
        ]);
      }
    }

    for (let f1 = 0; f1 < out.faces.length; f1++) {
      const face1 = out.faces[f1];
      for (let i = 0; i < face1.length; i++) {
        const a = face1[i];
        const b = face1[(i + 1) % face1.length];
        for (let f2 = f1 + 1; f2 < out.faces.length; f2++) {
          const opp = edgeSplitMap.get(`${f2}_${b}_${a}`);
          const cur = edgeSplitMap.get(`${f1}_${a}_${b}`);
          if (cur && opp) {
            nextFaces.push([cur[0], opp[1], opp[0], cur[1]]);
          }
        }
      }
    }

    out = {
      ...out,
      vertices: newVerts,
      faces: nextFaces,
      edges: rebuildEdgesFromFaces(nextFaces),
    };
  }

  return out;
}

export function subdivideMesh3D(mesh: EditableMesh3D): EditableMesh3D {
  if (mesh.faces.length > 96) return mesh;
  const newVerts = mesh.vertices.map((v) => [...v] as [number, number, number]);
  const edgeMidCache = new Map<string, number>();

  const getMid = (a: number, b: number): number => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    const found = edgeMidCache.get(key);
    if (found !== undefined) return found;
    const va = newVerts[a];
    const vb = newVerts[b];
    const idx = newVerts.length;
    newVerts.push([
      (va[0] + vb[0]) * 0.5,
      (va[1] + vb[1]) * 0.5,
      (va[2] + vb[2]) * 0.5,
    ]);
    edgeMidCache.set(key, idx);
    return idx;
  };

  const nextFaces: number[][] = [];
  for (const face of mesh.faces) {
    if (face.length < 3) continue;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const vi of face) {
      cx += newVerts[vi][0];
      cy += newVerts[vi][1];
      cz += newVerts[vi][2];
    }
    const centerIdx = newVerts.length;
    newVerts.push([cx / face.length, cy / face.length, cz / face.length]);

    const mids = face.map((vi, idx) => getMid(vi, face[(idx + 1) % face.length]));
    for (let i = 0; i < face.length; i++) {
      const prevMid = mids[(i - 1 + face.length) % face.length];
      nextFaces.push([prevMid, face[i], mids[i], centerIdx]);
    }
  }

  return {
    ...mesh,
    vertices: newVerts,
    faces: nextFaces,
    edges: rebuildEdgesFromFaces(nextFaces),
  };
}

export function applyInsetFace3D(
  mesh: EditableMesh3D,
  faceIndex = 0,
  insetScale = 0.58
): EditableMesh3D {
  const safeIdx = Math.max(0, Math.min(mesh.faces.length - 1, faceIndex));
  const face = mesh.faces[safeIdx];
  if (!face || face.length < 3) return mesh;

  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const vi of face) {
    cx += mesh.vertices[vi][0];
    cy += mesh.vertices[vi][1];
    cz += mesh.vertices[vi][2];
  }
  cx /= face.length;
  cy /= face.length;
  cz /= face.length;

  const [nx, ny, nz] = computeFaceNormal(mesh.vertices, face);

  const baseIdx = mesh.vertices.length;
  const newVerts = [...mesh.vertices];
  const innerFace: number[] = [];

  for (let i = 0; i < face.length; i++) {
    const v = mesh.vertices[face[i]];
    const ix = cx + (v[0] - cx) * insetScale - nx * 0.07;
    const iy = cy + (v[1] - cy) * insetScale - ny * 0.07;
    const iz = cz + (v[2] - cz) * insetScale - nz * 0.07;
    newVerts.push([ix, iy, iz]);
    innerFace.push(baseIdx + i);
  }

  const nextFaces = mesh.faces.filter((_, idx) => idx !== safeIdx);
  nextFaces.push(innerFace);
  for (let i = 0; i < face.length; i++) {
    const nextI = (i + 1) % face.length;
    nextFaces.push([
      face[i],
      face[nextI],
      innerFace[nextI],
      innerFace[i],
    ]);
  }

  return {
    ...mesh,
    vertices: newVerts,
    faces: nextFaces,
    edges: rebuildEdgesFromFaces(nextFaces),
    insetRatio: Math.min(0.45, mesh.insetRatio + 0.15),
  };
}

export function applyKnifeCut3D(
  mesh: EditableMesh3D,
  a: [number, number, number],
  b: [number, number, number]
): EditableMesh3D {
  return {
    ...mesh,
    knifeSlices: [...mesh.knifeSlices, { a, b }],
  };
}

export function deleteMesh3DSelection(
  mesh: EditableMesh3D,
  mode: SelectionMode,
  selectedIndex: number
): EditableMesh3D {
  if (mesh.faces.length === 0 || mesh.vertices.length === 0) return mesh;

  let nextFaces: number[][] = [];
  if (mode === 'face') {
    const safeIdx = Math.max(0, Math.min(mesh.faces.length - 1, selectedIndex));
    nextFaces = mesh.faces.filter((_, fi) => fi !== safeIdx);
  } else if (mode === 'edge') {
    const safeEdgeIdx = Math.max(0, Math.min(mesh.edges.length - 1, selectedIndex));
    const edge = mesh.edges[safeEdgeIdx];
    if (!edge) return mesh;
    const [ea, eb] = edge;
    nextFaces = mesh.faces.filter((face) => {
      for (let i = 0; i < face.length; i++) {
        const u = face[i];
        const v = face[(i + 1) % face.length];
        if ((u === ea && v === eb) || (u === eb && v === ea)) return false;
      }
      return true;
    });
  } else {
    // Vertex (or object fallback -> delete selected vertex & attached faces like Blender X -> Vertices)
    const safeVertIdx = Math.max(0, Math.min(mesh.vertices.length - 1, selectedIndex));
    nextFaces = mesh.faces.filter((face) => !face.includes(safeVertIdx));
  }

  // Prune unused vertices and remap indices
  const used = new Set<number>();
  for (const face of nextFaces) {
    for (const vi of face) used.add(vi);
  }
  const remap = new Map<number, number>();
  const compactedVerts: Array<[number, number, number]> = [];
  mesh.vertices.forEach((v, oldIdx) => {
    if (used.has(oldIdx)) {
      remap.set(oldIdx, compactedVerts.length);
      compactedVerts.push([...v] as [number, number, number]);
    }
  });
  const remappedFaces = nextFaces
    .map((face) =>
      face
        .map((vi) => remap.get(vi))
        .filter((vi): vi is number => vi !== undefined)
    )
    .filter((face) => face.length >= 3);

  return {
    ...mesh,
    vertices: compactedVerts,
    faces: remappedFaces,
    edges: rebuildEdgesFromFaces(remappedFaces),
  };
}
