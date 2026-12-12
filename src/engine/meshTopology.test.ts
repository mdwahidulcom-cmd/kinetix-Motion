import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBevel2D,
  applyBevel3D,
  applyExtrude2D,
  applyExtrude3D,
  applyInsetFace2D,
  applyInsetFace3D,
  applyKnifeCut2D,
  applyLoopCut2D,
  applyLoopCut3D,
  computeMeshClipPath,
  createCircleMesh2D,
  createDefaultMesh2D,
  createEditableMesh3D,
  createStarMesh2D,
  deleteMesh3DSelection,
  deleteMeshElements2D,
  getMeshEdges2D,
  getMeshFaces2D,
  moveMeshElements2D,
  rotateMeshElements2D,
  scaleMeshElements2D,
  subdivideMesh3D,
  transformMesh3DSelection,
} from './meshTopology.ts';
import {
  applyModifiersToMesh3D,
  createModifier,
  evaluate2DModifiers,
} from './modifiers.ts';
import {
  evaluateCameraState,
  evaluateWorldLayerTransform,
} from './interpolation.ts';
import { createBlankLayer } from './presets.ts';

test('2D mesh vertex and edge moves modify only targeted corners/lines', () => {
  const base = createDefaultMesh2D();
  const movedVertex = moveMeshElements2D(base, 'vertex', ['v1'], -15, 20);
  assert.equal(movedVertex.vertices[1].x, 85);
  assert.equal(movedVertex.vertices[1].y, 20);
  assert.equal(movedVertex.vertices[0].x, 0);
  assert.equal(movedVertex.vertices[2].x, 100);

  const movedEdge = moveMeshElements2D(base, 'edge', ['e0'], 0, 15);
  assert.equal(movedEdge.vertices[0].y, 15);
  assert.equal(movedEdge.vertices[1].y, 15);
  assert.equal(movedEdge.vertices[2].y, 100);
});

test('2D mesh loop-cut splits real faces, extrude adds real ring/edge faces, bevel adds multi-segment corners', () => {
  const base = createDefaultMesh2D();
  const rotated = rotateMeshElements2D(base, 'edge', ['e1'], 30);
  assert.notEqual(rotated.vertices[1].x, 100);

  const scaled = scaleMeshElements2D(base, 'face', [], 0.8);
  assert.equal(scaled.vertices[0].x, 10);
  assert.equal(scaled.vertices[2].x, 90);

  // Real loop cut splits 1 face -> 2 faces -> 4 faces + interior edges
  const cut1 = applyLoopCut2D(base, 'vertical', 50);
  assert.equal(getMeshFaces2D(cut1).length, 2);
  assert.equal(cut1.vertices.length, 6);
  assert.ok(getMeshEdges2D(cut1).length >= 7);

  const cut2 = applyLoopCut2D(cut1, 'horizontal', 50);
  assert.equal(getMeshFaces2D(cut2).length, 4);
  assert.equal(cut2.vertices.length, 9);

  // Extrude on a Circle creates concentric outer ring of real quad faces & vertices
  const circle = createCircleMesh2D(12);
  const extrudedCircle = applyExtrude2D(circle, 'face', [], 14);
  assert.equal(extrudedCircle.vertices.length, 24);
  assert.equal(getMeshFaces2D(extrudedCircle).length, 13);

  // Extrude on a single Edge creates 2 new vertices + 1 protruding quad face
  const extrudedEdge = applyExtrude2D(base, 'edge', ['e1'], 12);
  assert.equal(extrudedEdge.vertices.length, 6);
  assert.equal(getMeshFaces2D(extrudedEdge).length, 2);

  // Multi-segment Bevel creates (segments + 1) vertices per corner
  const beveled = applyBevel2D(base, 'face', [], 0.2, 2);
  assert.equal(beveled.vertices.length, 12);

  const inset = applyInsetFace2D(base, 0.15);
  assert.equal(inset.insetRatio, 0.15);

  const sliced = applyKnifeCut2D(base, { x: 10, y: 0 }, { x: 90, y: 100 });
  assert.equal(sliced.cutLines.length, 1);
  assert.equal(getMeshFaces2D(sliced).length, 2);

  const clip = computeMeshClipPath(beveled);
  assert.ok(clip && clip.startsWith('polygon('));
});

test('3D mesh real loop cut, extrude, bevel, subdivide, inset and vertex/edge/face transforms update topology', () => {
  const cube = createEditableMesh3D('cube', 0);
  assert.equal(cube.vertices.length, 8);
  assert.equal(cube.faces.length, 6);

  const movedV = transformMesh3DSelection(cube, 'vertex', 0, 'move', [0.5, 0, 0]);
  assert.ok(movedV.vertices[0][0] > cube.vertices[0][0]);
  assert.equal(movedV.vertices[1][0], cube.vertices[1][0]);

  const cutCube = applyLoopCut3D(cube, 'y', 0);
  assert.ok(cutCube.vertices.length > cube.vertices.length);
  assert.ok(cutCube.faces.length > cube.faces.length);
  assert.equal(cutCube.loopCuts, 1);

  const extrudedCube = applyExtrude3D(cube, 0, 0.4);
  assert.equal(extrudedCube.vertices.length, 12);
  assert.equal(extrudedCube.faces.length, 10);

  const beveledCube = applyBevel3D(cube, 0.15, 2);
  assert.ok(beveledCube.faces.length > cube.faces.length);

  const subCube = subdivideMesh3D(cube);
  assert.equal(subCube.faces.length, 24);

  const insetCube = applyInsetFace3D(cube, 0, 0.55);
  assert.equal(insetCube.vertices.length, 12);
  assert.equal(insetCube.faces.length, 10);
});

test('Blender modifiers, Null Object parenting, and 3D Camera evaluate cleanly', () => {
  const cube = createEditableMesh3D('cube', 0);
  const arrMod = { ...createModifier('array'), count: 4 };
  const mirMod = { ...createModifier('mirror'), axis: 'x' as const };
  const waveMod = createModifier('wave');

  const modified3D = applyModifiersToMesh3D(
    { ...cube, modifiers: [waveMod, arrMod, mirMod] },
    1.2
  );
  assert.equal(modified3D.length, 8);
  assert.notEqual(modified3D[0].vertices[0][1], cube.vertices[0][1]);

  const layer = createBlankLayer('visual-card', 0);
  layer.modifiers = [
    createModifier('bevel'),
    { ...createModifier('array'), count: 3 },
    createModifier('solidify'),
  ];
  const eval2D = evaluate2DModifiers(layer, 0.5);
  assert.equal(eval2D.instances.length, 3);
  assert.equal(eval2D.mesh.vertices.length, 8);
  assert.ok(eval2D.solidifyLayers >= 2);

  // Null Object parenting & 3D Camera evaluation
  const nullObj = createBlankLayer('null-3d', 0);
  nullObj.baseTransform.x = 65;
  nullObj.baseTransform.rotation = 25;
  nullObj.spatial3D = { z: 50, rotateX: 10, rotateY: -12, fov: 950 };

  const childCircle = createBlankLayer('shape-circle', 1);
  childCircle.parentId = nullObj.id;
  childCircle.baseTransform.x = 50;

  const cam = createBlankLayer('camera-3d', 2);
  cam.spatial3D = { z: 120, rotateX: -8, rotateY: 15, fov: 850 };

  const worldChild = evaluateWorldLayerTransform(
    childCircle,
    [nullObj, childCircle, cam],
    1.5
  );
  assert.equal(worldChild.x, 65);
  assert.equal(worldChild.rotation, 25);
  assert.equal(worldChild.z, 50);

  const camState = evaluateCameraState([nullObj, childCircle, cam], 1.5);
  assert.equal(camState.active, true);
  assert.equal(camState.z, 120);
  assert.equal(camState.fov, 850);
});

test('Blender X/Delete vertex, edge, and face removal reshapes 2D and 3D meshes immediately', () => {
  // 2D Single-face quad: deleting 1 vertex turns quad (4) -> triangle (3)
  const quad = createDefaultMesh2D();
  const tri = deleteMeshElements2D(quad, 'vertex', ['v0']);
  assert.equal(tri.vertices.length, 3);
  assert.equal(getMeshFaces2D(tri).length, 1);
  assert.equal(computeMeshClipPath(tri), 'polygon(100.0% 0.0%, 100.0% 100.0%, 0.0% 100.0%)');

  // Dragging a vertex outside 0..100 still produces a real polygon clipPath (no square snap-back)
  const extrudedOut = moveMeshElements2D(quad, 'vertex', ['v1'], 25, -20);
  assert.equal(extrudedOut.vertices[1].x, 125);
  assert.equal(extrudedOut.vertices[1].y, -20);
  assert.ok(computeMeshClipPath(extrudedOut)?.includes('125.0% -20.0%'));

  // 2D Circle: deleting 1 vertex reduces 12 -> 11 vertices
  const circle = createCircleMesh2D(12);
  const circleMinusOne = deleteMeshElements2D(circle, 'vertex', ['v0']);
  assert.equal(circleMinusOne.vertices.length, 11);
  assert.equal(getMeshFaces2D(circleMinusOne)[0].length, 11);

  // 2D Star mesh starts with 10 vertices and updates shape when vertex removed
  const star = createStarMesh2D(5);
  assert.equal(star.vertices.length, 10);
  const starMinusTip = deleteMeshElements2D(star, 'vertex', ['v0']);
  assert.equal(starMinusTip.vertices.length, 9);

  // 2D Multi-face loop-cut mesh: deleting shared vertex or face removes touched faces cleanly
  const splitQuad = applyLoopCut2D(quad, 'vertical', 50);
  assert.equal(getMeshFaces2D(splitQuad).length, 2);
  const halfDeleted = deleteMeshElements2D(splitQuad, 'face', ['f0']);
  assert.equal(getMeshFaces2D(halfDeleted).length, 1);
  assert.equal(halfDeleted.vertices.length, 4);

  // Deleting the last remaining face leaves 0 faces (does NOT regenerate fallback polygon)
  const emptyMesh = deleteMeshElements2D(quad, 'face', ['f0']);
  assert.equal(getMeshFaces2D(emptyMesh).length, 0);
  assert.equal(computeMeshClipPath(emptyMesh), 'polygon(0% 0%, 0% 0%, 0% 0%)');

  // 3D Cube: Blender X -> Vertex removes 3 incident faces (6 -> 3); Edge removes 2 (6 -> 4); Face removes 1 (6 -> 5)
  const cube = createEditableMesh3D('cube', 0);
  const cubeDelVert = deleteMesh3DSelection(cube, 'vertex', 0);
  assert.equal(cubeDelVert.vertices.length, 7);
  assert.equal(cubeDelVert.faces.length, 3);

  const cubeDelEdge = deleteMesh3DSelection(cube, 'edge', 0);
  assert.equal(cubeDelEdge.faces.length, 4);

  const cubeDelFace = deleteMesh3DSelection(cube, 'face', 0);
  assert.equal(cubeDelFace.faces.length, 5);
});

