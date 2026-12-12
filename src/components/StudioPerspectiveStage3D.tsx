import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  EditorTool,
  EvaluatedCameraState,
  MotionLayer,
  SelectionMode,
} from '../engine/types';
import {
  applyBevel3D,
  applyExtrude3D,
  applyInsetFace3D,
  applyKnifeCut3D,
  applyLoopCut3D,
  transformMesh3DSelection,
  type EditableMesh3D,
} from '../engine/meshTopology';
import { applyModifiersToMesh3D } from '../engine/modifiers';

export type ViewportProjection = 'perspective' | 'orthographic' | 'camera' | '2d';
export type ViewportShading = 'solid' | 'wireframe' | 'rendered';

interface StudioPerspectiveStage3DProps {
  layers3D: MotionLayer[];
  meshes3DByLayerId: Record<string, EditableMesh3D>;
  selectedLayerId: string | null;
  selectionMode: SelectionMode;
  activeTool: EditorTool;
  selectedSubIndex: number;
  currentTime: number;
  cameraState: EvaluatedCameraState;
  projection: ViewportProjection;
  shading: ViewportShading;
  cameraAnglesTick?: { yaw: number; pitch: number; id: number } | null;
  onOrbitAngles?: (yaw: number, pitch: number) => void;
  onSelectLayer: (layerId: string) => void;
  onSelectSubIndex: (idx: number) => void;
  onUpdateMesh3D: (layerId: string, next: EditableMesh3D) => void;
}

function triangulateFaces(
  vertices: Array<[number, number, number]>,
  faces: number[][]
): Float32Array {
  const pos: number[] = [];
  for (const face of faces) {
    if (face.length < 3) continue;
    const v0 = vertices[face[0]];
    for (let i = 1; i < face.length - 1; i++) {
      const v1 = vertices[face[i]];
      const v2 = vertices[face[i + 1]];
      if (!v0 || !v1 || !v2) continue;
      pos.push(v0[0], v0[1], v0[2], v1[0], v1[1], v1[2], v2[0], v2[1], v2[2]);
    }
  }
  return new Float32Array(pos);
}

function buildEdgePositions(
  vertices: Array<[number, number, number]>,
  edges: Array<[number, number]>
): Float32Array {
  const arr: number[] = [];
  for (const [a, b] of edges) {
    const va = vertices[a];
    const vb = vertices[b];
    if (!va || !vb) continue;
    arr.push(va[0], va[1], va[2], vb[0], vb[1], vb[2]);
  }
  return new Float32Array(arr);
}

function createGizmoArrow(
  dir: THREE.Vector3,
  color: string,
  axis: 'x' | 'y' | 'z',
  length = 1.25
): THREE.Group {
  const grp = new THREE.Group();
  const shaftMat = new THREE.MeshBasicMaterial({ color, depthTest: false });
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, length * 0.78, 8),
    shaftMat
  );
  shaft.position.y = (length * 0.78) / 2;
  shaft.renderOrder = 20;
  shaft.userData.gizmoAxis = axis;

  const head = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, length * 0.26, 12),
    shaftMat
  );
  head.position.y = length * 0.78 + (length * 0.26) / 2;
  head.renderOrder = 20;
  head.userData.gizmoAxis = axis;

  grp.add(shaft, head);
  grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  grp.userData.gizmoAxis = axis;
  return grp;
}

export const StudioPerspectiveStage3D: React.FC<StudioPerspectiveStage3DProps> = ({
  layers3D,
  meshes3DByLayerId,
  selectedLayerId,
  selectionMode,
  activeTool,
  selectedSubIndex,
  currentTime,
  cameraState,
  projection,
  shading,
  cameraAnglesTick,
  onOrbitAngles,
  onSelectLayer,
  onSelectSubIndex,
  onUpdateMesh3D,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  const stateRef = useRef({
    layers3D,
    meshes3DByLayerId,
    selectedLayerId,
    selectionMode,
    activeTool,
    selectedSubIndex,
    currentTime,
    cameraState,
    projection,
    shading,
  });
  stateRef.current = {
    layers3D,
    meshes3DByLayerId,
    selectedLayerId,
    selectionMode,
    activeTool,
    selectedSubIndex,
    currentTime,
    cameraState,
    projection,
    shading,
  };

  const cbRef = useRef({
    onOrbitAngles,
    onSelectLayer,
    onSelectSubIndex,
    onUpdateMesh3D,
  });
  cbRef.current = {
    onOrbitAngles,
    onSelectLayer,
    onSelectSubIndex,
    onUpdateMesh3D,
  };

  const apiRef = useRef<{
    syncMeshes: () => void;
    snapAngles: (yaw: number, pitch: number) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setClearColor(0x000000, 0);

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(220, container.clientHeight);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a101c, 0.038);

    const perspCam = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 120);
    perspCam.position.set(2.95, 2.25, 4.45);

    const orthoFrustum = 4.6;
    const aspect = initW / initH;
    const orthoCam = new THREE.OrthographicCamera(
      (-orthoFrustum * aspect) / 2,
      (orthoFrustum * aspect) / 2,
      orthoFrustum / 2,
      -orthoFrustum / 2,
      0.1,
      120
    );
    orthoCam.position.copy(perspCam.position);

    const controls = new OrbitControls(perspCam, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.3, 0);
    controls.update();

    // Three-point crisp studio lighting matching clean silver-slate cube shading
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 1.35);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(2.5, 8, 5.5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.75);
    fillLight.position.set(-5, 2, -2);
    scene.add(fillLight);

    // Subtle deep cobalt perspective grid matching reference screenshot
    const grid = new THREE.GridHelper(32, 32, 0x35507d, 0x1f3152);
    grid.position.y = -0.58;
    scene.add(grid);

    // Glowing Red X & Green Z axis floor lines across the perspective grid
    const xLineGeo = new THREE.BoxGeometry(32, 0.016, 0.016);
    const xLine = new THREE.Mesh(
      xLineGeo,
      new THREE.MeshBasicMaterial({ color: 0xef4444, toneMapped: false })
    );
    xLine.position.set(0, -0.57, 0);
    const zLineGeo = new THREE.BoxGeometry(0.016, 0.016, 32);
    const zLine = new THREE.Mesh(
      zLineGeo,
      new THREE.MeshBasicMaterial({ color: 0x22c55e, toneMapped: false })
    );
    zLine.position.set(0, -0.57, 0);
    scene.add(xLine, zLine);

    // Background wireframe reference cube on mid-left (subtle spatial landmark)
    const refCubeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.6, 0.6, 0.6));
    const refCube = new THREE.LineSegments(
      refCubeGeo,
      new THREE.LineBasicMaterial({ color: '#8FA2BE', transparent: true, opacity: 0.78 })
    );
    refCube.position.set(-2.75, 0.72, -0.7);
    refCube.rotation.set(0.18, 0.55, 0);
    scene.add(refCube);

    const objectsGroup = new THREE.Group();
    const overlayGroup = new THREE.Group();
    const gizmoGroup = new THREE.Group();
    scene.add(objectsGroup, overlayGroup, gizmoGroup);

    const disposeGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const obj = group.children[0];
        group.remove(obj);
        obj.traverse((child) => {
          const m = child as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
            else m.material.dispose();
          }
        });
      }
    };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pickableFaces: THREE.Mesh[] = [];
    let subPickables: THREE.Object3D[] = [];
    let gizmoPickables: THREE.Object3D[] = [];
    let hoverCut: { layerId: string; axis: 'x' | 'y'; coord: number } | null = null;
    let knifeStart: { layerId: string; pt: THREE.Vector3 } | null = null;

    const getActiveCamera = () => {
      if (stateRef.current.projection === 'orthographic') {
        orthoCam.position.copy(perspCam.position);
        orthoCam.lookAt(controls.target);
        return orthoCam;
      }
      return perspCam;
    };

    let renderBusy = false;
    let renderDirty = false;
    let frameId = 0;

    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 24);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        cb();
      }
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        controls.update();
        renderer.render(scene, getActiveCamera());
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const emitOrbitAngles = () => {
      const off = perspCam.position.clone().sub(controls.target);
      const yaw = Math.atan2(off.x, off.z);
      const pitch = Math.atan2(off.y, Math.hypot(off.x, off.z));
      cbRef.current.onOrbitAngles?.(yaw, pitch);
    };

    controls.addEventListener('change', () => {
      emitOrbitAngles();
      requestRender();
    });

    const syncMeshes = () => {
      disposeGroup(objectsGroup);
      disposeGroup(overlayGroup);
      disposeGroup(gizmoGroup);
      pickableFaces = [];
      subPickables = [];
      gizmoPickables = [];

      const {
        layers3D: list3D,
        meshes3DByLayerId: map3D,
        selectedLayerId: selLayerId,
        selectionMode: mode,
        activeTool: tool,
        selectedSubIndex: subIdx,
        currentTime: t,
        shading: shadeMode,
        cameraState: camSt,
      } = stateRef.current;

      if (stateRef.current.projection === 'camera' && camSt.active) {
        const yaw = (camSt.rotateY * Math.PI) / 180 + 0.56;
        const pitch = (camSt.rotateX * Math.PI) / 180 + 0.44;
        const dist = Math.max(2.2, 4.6 - camSt.z * 0.005);
        perspCam.position.set(
          Math.sin(yaw) * Math.cos(pitch) * dist,
          Math.sin(pitch) * dist + 0.35,
          Math.cos(yaw) * Math.cos(pitch) * dist
        );
        controls.update();
      }

      list3D.forEach((layer) => {
        if (!layer.visible) return;
        const baseMesh = map3D[layer.id];
        if (!baseMesh) return;
        const isSel = layer.id === selLayerId;

        const instances = applyModifiersToMesh3D(baseMesh, t);
        instances.forEach((item, instIdx) => {
          const isPrimary = instIdx === 0;
          const posArr = triangulateFaces(item.vertices, item.faces);
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
          geo.computeVertexNormals();

          const mat =
            shadeMode === 'wireframe'
              ? new THREE.MeshBasicMaterial({
                  color: isSel ? '#F59E0B' : '#94A3B8',
                  wireframe: true,
                })
              : new THREE.MeshStandardMaterial({
                  color: new THREE.Color(
                    shadeMode === 'rendered'
                      ? layer.style.fillColor || item.color
                      : '#CBD5E1'
                  ),
                  roughness: shadeMode === 'rendered' ? item.roughness : 0.65,
                  metalness: shadeMode === 'rendered' ? item.metalness : 0.08,
                  flatShading: true,
                  side: THREE.DoubleSide,
                });

          const meshObj = new THREE.Mesh(geo, mat);
          meshObj.position.set(item.position[0], item.position[1] + 0.25, item.position[2]);
          meshObj.rotation.set(item.rotation[0], item.rotation[1], item.rotation[2]);
          meshObj.scale.set(item.scale[0], item.scale[1], item.scale[2]);
          meshObj.userData.layerId = layer.id;
          objectsGroup.add(meshObj);
          if (isPrimary) pickableFaces.push(meshObj);

          // Selection / Mesh Edge Wireframe (Glowing Amber-Orange when selected!)
          const edgePos = buildEdgePositions(item.vertices, item.edges);
          const edgeGeo = new THREE.BufferGeometry();
          edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePos, 3));
          const wire = new THREE.LineSegments(
            edgeGeo,
            new THREE.LineBasicMaterial({
              color: isSel && isPrimary ? '#F59E0B' : '#64748B',
              transparent: true,
              opacity: isSel && isPrimary ? 0.98 : 0.48,
            })
          );
          wire.position.copy(meshObj.position);
          wire.rotation.copy(meshObj.rotation);
          wire.scale.copy(meshObj.scale);
          overlayGroup.add(wire);

          if (!isPrimary || !isSel) return;

          // Sub-element markers for Blender Vertex / Edge / Face Edit Mode
          if (mode === 'vertex') {
            item.vertices.forEach((v, vi) => {
              const sph = new THREE.Mesh(
                new THREE.SphereGeometry(vi === subIdx ? 0.068 : 0.044, 10, 10),
                new THREE.MeshBasicMaterial({
                  color: vi === subIdx ? '#F59E0B' : '#38BDF8',
                  depthTest: false,
                })
              );
              const pt = new THREE.Vector3(v[0], v[1], v[2])
                .multiply(meshObj.scale)
                .applyEuler(meshObj.rotation)
                .add(meshObj.position);
              sph.position.copy(pt);
              sph.renderOrder = 15;
              sph.userData.subIdx = vi;
              sph.userData.layerId = layer.id;
              overlayGroup.add(sph);
              subPickables.push(sph);
            });
          } else if (mode === 'edge') {
            item.edges.forEach((ePair, ei) => {
              const va = item.vertices[ePair[0]];
              const vb = item.vertices[ePair[1]];
              if (!va || !vb) return;
              const pa = new THREE.Vector3(va[0], va[1], va[2])
                .multiply(meshObj.scale)
                .applyEuler(meshObj.rotation)
                .add(meshObj.position);
              const pb = new THREE.Vector3(vb[0], vb[1], vb[2])
                .multiply(meshObj.scale)
                .applyEuler(meshObj.rotation)
                .add(meshObj.position);
              const mid = pa.clone().add(pb).multiplyScalar(0.5);
              const len = Math.max(0.05, pa.distanceTo(pb));
              const isSelEdge = ei === subIdx;
              const edgePick = new THREE.Mesh(
                new THREE.CylinderGeometry(isSelEdge ? 0.032 : 0.022, isSelEdge ? 0.032 : 0.022, len, 6),
                new THREE.MeshBasicMaterial({
                  color: isSelEdge ? '#F59E0B' : '#38BDF8',
                  transparent: true,
                  opacity: isSelEdge ? 0.95 : 0.3,
                  depthTest: false,
                })
              );
              edgePick.position.copy(mid);
              edgePick.quaternion.setFromUnitVectors(
                new THREE.Vector3(0, 1, 0),
                pb.clone().sub(pa).normalize()
              );
              edgePick.renderOrder = 15;
              edgePick.userData.subIdx = ei;
              edgePick.userData.layerId = layer.id;
              overlayGroup.add(edgePick);
              subPickables.push(edgePick);
            });
          } else if (mode === 'face') {
            const face = item.faces[Math.max(0, Math.min(item.faces.length - 1, subIdx))];
            if (face && face.length >= 3) {
              const fPos = triangulateFaces(item.vertices, [face]);
              const fGeo = new THREE.BufferGeometry();
              fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
              const fMesh = new THREE.Mesh(
                fGeo,
                new THREE.MeshBasicMaterial({
                  color: '#F59E0B',
                  transparent: true,
                  opacity: 0.24,
                  side: THREE.DoubleSide,
                })
              );
              fMesh.position.copy(meshObj.position);
              fMesh.rotation.copy(meshObj.rotation);
              fMesh.scale.copy(meshObj.scale);
              overlayGroup.add(fMesh);
            }
          }

          // RGB 3D Transform Gizmo Arrows at Center of Selected Object
          const gizmoAnchor = new THREE.Group();
          gizmoAnchor.position.copy(meshObj.position);
          const xArrow = createGizmoArrow(new THREE.Vector3(1, 0, 0), '#EF4444', 'x', 1.15);
          const yArrow = createGizmoArrow(new THREE.Vector3(0, 1, 0), '#22C55E', 'y', 1.15);
          const zArrow = createGizmoArrow(new THREE.Vector3(0, 0, 1), '#3B82F6', 'z', 1.15);
          const pivotRing = new THREE.Mesh(
            new THREE.SphereGeometry(0.06, 12, 12),
            new THREE.MeshBasicMaterial({ color: '#F8FAFC', depthTest: false })
          );
          pivotRing.renderOrder = 22;
          gizmoAnchor.add(xArrow, yArrow, zArrow, pivotRing);
          gizmoGroup.add(gizmoAnchor);
          gizmoPickables.push(xArrow, yArrow, zArrow);

          // Loop Cut preview ring
          if (tool === 'loop-cut' && hoverCut?.layerId === layer.id) {
            const ringGeo = new THREE.EdgesGeometry(
              hoverCut.axis === 'y'
                ? new THREE.BoxGeometry(1.56, 0.02, 1.56)
                : new THREE.BoxGeometry(0.02, 1.56, 1.56)
            );
            const ring = new THREE.LineSegments(
              ringGeo,
              new THREE.LineBasicMaterial({ color: '#FACC15' })
            );
            ring.position.copy(meshObj.position);
            if (hoverCut.axis === 'y') ring.position.y += hoverCut.coord;
            else ring.position.x += hoverCut.coord;
            ring.rotation.copy(meshObj.rotation);
            ring.scale.copy(meshObj.scale);
            overlayGroup.add(ring);
          }
        });
      });

      requestRender();
    };

    const snapAngles = (yaw: number, pitch: number) => {
      const dist = perspCam.position.distanceTo(controls.target) || 4.8;
      perspCam.position.set(
        controls.target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
        controls.target.y + Math.sin(pitch) * dist,
        controls.target.z + Math.cos(yaw) * Math.cos(pitch) * dist
      );
      controls.update();
      requestRender();
    };

    apiRef.current = { syncMeshes, snapAngles };

    const updateNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (stateRef.current.activeTool !== 'loop-cut') {
        if (hoverCut) {
          hoverCut = null;
          syncMeshes();
        }
        return;
      }
      updateNdc(e);
      raycaster.setFromCamera(pointerNdc, getActiveCamera());
      const hits = raycaster.intersectObjects(pickableFaces, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const lId = String(hit.object.userData.layerId || '');
        const local = hit.object.worldToLocal(hit.point.clone());
        const axis: 'x' | 'y' = Math.abs(local.y) > Math.abs(local.x) ? 'x' : 'y';
        hoverCut = { layerId: lId, axis, coord: axis === 'x' ? local.x : local.y };
        syncMeshes();
      } else if (hoverCut) {
        hoverCut = null;
        syncMeshes();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      updateNdc(e);
      raycaster.setFromCamera(pointerNdc, getActiveCamera());

      const {
        activeTool: tool,
        selectionMode: mode,
        selectedLayerId: selId,
        meshes3DByLayerId: map3D,
        selectedSubIndex: subIdx,
      } = stateRef.current;

      // 1. Check Gizmo Arrow drag (Red X, Green Y, Blue Z)
      if (gizmoPickables.length > 0 && selId && map3D[selId]) {
        const gHits = raycaster.intersectObjects(gizmoPickables, true);
        if (gHits.length > 0) {
          const axis = (gHits[0].object.userData.gizmoAxis ||
            gHits[0].object.parent?.userData.gizmoAxis) as 'x' | 'y' | 'z' | undefined;
          if (axis) {
            e.stopPropagation();
            controls.enabled = false;
            const startX = e.clientX;
            const startY = e.clientY;
            const baseMesh = map3D[selId];
            const onMove = (ev: PointerEvent) => {
              if (ev.pointerType === 'mouse' && (ev.buttons & 1) === 0) {
                cleanup();
                return;
              }
              const delta =
                axis === 'y'
                  ? -(ev.clientY - startY) * 0.012
                  : axis === 'x'
                    ? (ev.clientX - startX) * 0.012
                    : (ev.clientX - startX + (ev.clientY - startY)) * 0.008;

              if (mode === 'vertex' || mode === 'edge' || mode === 'face') {
                const vec: [number, number, number] = [
                  axis === 'x' ? delta : 0,
                  axis === 'y' ? delta : 0,
                  axis === 'z' ? delta : 0,
                ];
                cbRef.current.onUpdateMesh3D(
                  selId,
                  transformMesh3DSelection(
                    baseMesh,
                    mode,
                    stateRef.current.selectedSubIndex,
                    tool === 'scale' ? 'scale' : tool === 'rotate' ? 'rotate' : 'move',
                    vec
                  )
                );
              } else if (tool === 'rotate') {
                const nextRot = [...baseMesh.rotation] as [number, number, number];
                nextRot[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] += delta * 1.4;
                cbRef.current.onUpdateMesh3D(selId, { ...baseMesh, rotation: nextRot });
              } else if (tool === 'scale') {
                const nextScale = [...baseMesh.scale] as [number, number, number];
                const idx = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
                nextScale[idx] = Math.max(0.2, nextScale[idx] + delta);
                cbRef.current.onUpdateMesh3D(selId, { ...baseMesh, scale: nextScale });
              } else {
                const nextPos = [...baseMesh.position] as [number, number, number];
                nextPos[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] += delta;
                cbRef.current.onUpdateMesh3D(selId, { ...baseMesh, position: nextPos });
              }
            };
            const cleanup = () => {
              controls.enabled = true;
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', cleanup);
              window.removeEventListener('pointercancel', cleanup);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', cleanup);
            window.addEventListener('pointercancel', cleanup);
            return;
          }
        }
      }

      // 2. Check Sub-element pick (Vertex / Edge handles)
      if (subPickables.length > 0) {
        const subHits = raycaster.intersectObjects(subPickables, false);
        if (subHits.length > 0 && typeof subHits[0].object.userData.subIdx === 'number') {
          const lId = String(subHits[0].object.userData.layerId || selId || '');
          const sIdx = subHits[0].object.userData.subIdx as number;
          cbRef.current.onSelectLayer(lId);
          cbRef.current.onSelectSubIndex(sIdx);
          if (map3D[lId] && (tool === 'move' || tool === 'scale' || tool === 'rotate' || tool === 'select')) {
            e.stopPropagation();
            controls.enabled = false;
            const startX = e.clientX;
            const startY = e.clientY;
            const baseMesh = map3D[lId];
            const onMove = (ev: PointerEvent) => {
              if (ev.pointerType === 'mouse' && (ev.buttons & 1) === 0) {
                cleanup();
                return;
              }
              const dx = (ev.clientX - startX) * 0.012;
              const dy = -(ev.clientY - startY) * 0.012;
              cbRef.current.onUpdateMesh3D(
                lId,
                transformMesh3DSelection(
                  baseMesh,
                  mode,
                  sIdx,
                  tool === 'scale' ? 'scale' : tool === 'rotate' ? 'rotate' : 'move',
                  [dx, dy, 0]
                )
              );
            };
            const cleanup = () => {
              controls.enabled = true;
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', cleanup);
              window.removeEventListener('pointercancel', cleanup);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', cleanup);
            window.addEventListener('pointercancel', cleanup);
            return;
          }
        }
      }

      // 3. Object or face hit
      const objHits = raycaster.intersectObjects(pickableFaces, false);
      if (objHits.length > 0) {
        const hit = objHits[0];
        const lId = String(hit.object.userData.layerId || '');
        const targetMesh = map3D[lId];
        if (!targetMesh) return;
        cbRef.current.onSelectLayer(lId);

        if (tool === 'loop-cut') {
          e.stopPropagation();
          const local = hit.object.worldToLocal(hit.point.clone());
          const axis: 'x' | 'y' = Math.abs(local.y) > Math.abs(local.x) ? 'x' : 'y';
          cbRef.current.onUpdateMesh3D(
            lId,
            applyLoopCut3D(targetMesh, axis, axis === 'x' ? local.x : local.y)
          );
          hoverCut = null;
          return;
        }

        if (tool === 'knife') {
          e.stopPropagation();
          const local = hit.object.worldToLocal(hit.point.clone());
          if (!knifeStart || knifeStart.layerId !== lId) {
            knifeStart = { layerId: lId, pt: local };
          } else {
            cbRef.current.onUpdateMesh3D(
              lId,
              applyKnifeCut3D(
                targetMesh,
                [knifeStart.pt.x, knifeStart.pt.y, knifeStart.pt.z],
                [local.x, local.y, local.z]
              )
            );
            knifeStart = null;
          }
          return;
        }

        const faceHitIdx =
          mode === 'face' && typeof hit.faceIndex === 'number'
            ? Math.floor(hit.faceIndex / 2)
            : subIdx;
        if (mode === 'face' && typeof hit.faceIndex === 'number') {
          cbRef.current.onSelectSubIndex(faceHitIdx);
        }

        if (tool === 'extrude') {
          e.stopPropagation();
          cbRef.current.onUpdateMesh3D(lId, applyExtrude3D(targetMesh, faceHitIdx, 0.35));
          return;
        }
        if (tool === 'inset') {
          e.stopPropagation();
          cbRef.current.onUpdateMesh3D(lId, applyInsetFace3D(targetMesh, faceHitIdx));
          return;
        }
        if (tool === 'bevel') {
          e.stopPropagation();
          cbRef.current.onUpdateMesh3D(lId, applyBevel3D(targetMesh, 0.14, 2));
          return;
        }
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.round(entry.contentRect.width));
        const h = Math.max(180, Math.round(entry.contentRect.height));
        const asp = w / h;
        perspCam.aspect = asp;
        perspCam.updateProjectionMatrix();
        orthoCam.left = (-orthoFrustum * asp) / 2;
        orthoCam.right = (orthoFrustum * asp) / 2;
        orthoCam.top = orthoFrustum / 2;
        orthoCam.bottom = -orthoFrustum / 2;
        orthoCam.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      }
    });
    ro.observe(container);

    syncMeshes();
    emitOrbitAngles();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      disposeGroup(objectsGroup);
      disposeGroup(overlayGroup);
      disposeGroup(gizmoGroup);
      xLineGeo.dispose();
      zLineGeo.dispose();
      refCubeGeo.dispose();
      if (scene.environment) scene.environment.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, []);

  useEffect(() => {
    apiRef.current?.syncMeshes();
  }, [
    layers3D,
    meshes3DByLayerId,
    selectedLayerId,
    selectionMode,
    activeTool,
    selectedSubIndex,
    currentTime,
    cameraState,
    projection,
    shading,
  ]);

  useEffect(() => {
    if (cameraAnglesTick) {
      apiRef.current?.snapAngles(cameraAnglesTick.yaw, cameraAnglesTick.pitch);
    }
  }, [cameraAnglesTick]);

  return (
    <div
      ref={mountRef}
      data-testid="studio-perspective-stage-3d"
      className="w-full h-full relative cursor-grab active:cursor-grabbing"
    />
  );
};
