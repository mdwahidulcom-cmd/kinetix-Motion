import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { EditorTool, EvaluatedCameraState, SelectionMode } from '../engine/types';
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

interface UnifiedMesh3DLayerProps {
  mesh: EditableMesh3D;
  isSelected: boolean;
  selectionMode: SelectionMode;
  activeTool: EditorTool;
  selectedSubIndex: number;
  currentTime: number;
  cameraState: EvaluatedCameraState;
  onSelectLayer: () => void;
  onSelectSubIndex: (idx: number) => void;
  onUpdateMesh3D: (next: EditableMesh3D) => void;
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

export const UnifiedMesh3DLayer: React.FC<UnifiedMesh3DLayerProps> = ({
  mesh,
  isSelected,
  selectionMode,
  activeTool,
  selectedSubIndex,
  currentTime,
  cameraState,
  onSelectLayer,
  onSelectSubIndex,
  onUpdateMesh3D,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({
    mesh,
    isSelected,
    selectionMode,
    activeTool,
    selectedSubIndex,
    currentTime,
    cameraState,
  });
  stateRef.current = {
    mesh,
    isSelected,
    selectionMode,
    activeTool,
    selectedSubIndex,
    currentTime,
    cameraState,
  };

  const cbRef = useRef({
    onSelectLayer,
    onSelectSubIndex,
    onUpdateMesh3D,
  });
  cbRef.current = { onSelectLayer, onSelectSubIndex, onUpdateMesh3D };

  const syncFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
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
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const w = container.clientWidth || 300;
    const h = container.clientHeight || 300;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(2.3, 1.75, 2.9);
    camera.lookAt(0, 0, 0);

    const keyLight = new THREE.DirectionalLight('#fff4e0', 2.2);
    keyLight.position.set(4, 6, 4);
    scene.add(keyLight);
    scene.add(new THREE.HemisphereLight('#7dd3fc', '#0f172a', 0.9));

    const objectsGroup = new THREE.Group();
    const overlayGroup = new THREE.Group();
    scene.add(objectsGroup, overlayGroup);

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
    let hoverCut: { axis: 'x' | 'y'; coord: number } | null = null;
    let knifeStart: THREE.Vector3 | null = null;

    const renderScene = () => {
      const cam = stateRef.current.cameraState;
      const yaw = (cam.rotateY * Math.PI) / 180;
      const pitch = (cam.rotateX * Math.PI) / 180;
      const dist = Math.max(2.1, 3.6 - cam.z * 0.004);
      camera.position.set(
        Math.sin(yaw + 0.58) * dist,
        Math.sin(pitch + 0.42) * dist * 0.85,
        Math.cos(yaw + 0.58) * dist
      );
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };

    const syncMeshes = () => {
      disposeGroup(objectsGroup);
      disposeGroup(overlayGroup);
      pickableFaces = [];
      subPickables = [];

      const {
        mesh: baseItem,
        isSelected: sel,
        selectionMode: mode,
        activeTool: tool,
        selectedSubIndex: subIdx,
        currentTime: t,
      } = stateRef.current;

      const instances = applyModifiersToMesh3D(baseItem, t);

      instances.forEach((item, instIdx) => {
        const isPrimary = instIdx === 0;
        const posArr = triangulateFaces(item.vertices, item.faces);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        geo.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(item.color),
          roughness: item.roughness,
          metalness: item.metalness,
          side: THREE.DoubleSide,
          emissive: sel && isPrimary ? new THREE.Color(item.color) : new THREE.Color('#000000'),
          emissiveIntensity: sel && isPrimary ? 0.14 : 0,
        });

        const meshObj = new THREE.Mesh(geo, mat);
        meshObj.position.set(
          instIdx === 0 ? 0 : item.position[0] - baseItem.position[0],
          instIdx === 0 ? 0 : item.position[1] - baseItem.position[1],
          instIdx === 0 ? 0 : item.position[2] - baseItem.position[2]
        );
        meshObj.rotation.set(item.rotation[0], item.rotation[1], item.rotation[2]);
        meshObj.scale.set(item.scale[0], item.scale[1], item.scale[2]);
        objectsGroup.add(meshObj);
        if (isPrimary) {
          pickableFaces.push(meshObj);
        }

        // Edge wireframe
        const edgePos = buildEdgePositions(item.vertices, item.edges);
        const edgeGeo = new THREE.BufferGeometry();
        edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePos, 3));
        const edgeMat = new THREE.LineBasicMaterial({
          color: sel && isPrimary ? '#F59E0B' : '#94A3B8',
          transparent: true,
          opacity: isPrimary ? 0.85 : 0.45,
        });
        const wire = new THREE.LineSegments(edgeGeo, edgeMat);
        wire.position.copy(meshObj.position);
        wire.rotation.copy(meshObj.rotation);
        wire.scale.copy(meshObj.scale);
        overlayGroup.add(wire);

        if (!isPrimary || !sel) return;

        // Vertex / Edge / Face markers
        if (mode === 'vertex') {
          item.vertices.forEach((v, vi) => {
            const sph = new THREE.Mesh(
              new THREE.SphereGeometry(vi === subIdx ? 0.068 : 0.044, 10, 10),
              new THREE.MeshBasicMaterial({
                color: vi === subIdx ? '#F59E0B' : '#38BDF8',
              })
            );
            const pt = new THREE.Vector3(v[0], v[1], v[2])
              .multiply(meshObj.scale)
              .applyEuler(meshObj.rotation)
              .add(meshObj.position);
            sph.position.copy(pt);
            sph.userData.subIdx = vi;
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
                opacity: isSelEdge ? 0.95 : 0.25,
              })
            );
            edgePick.position.copy(mid);
            edgePick.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              pb.clone().sub(pa).normalize()
            );
            edgePick.userData.subIdx = ei;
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
                opacity: 0.42,
                side: THREE.DoubleSide,
              })
            );
            fMesh.position.copy(meshObj.position);
            fMesh.rotation.copy(meshObj.rotation);
            fMesh.scale.copy(meshObj.scale);
            overlayGroup.add(fMesh);
          }
        }

        // Hover Loop Cut directional yellow ring
        if (tool === 'loop-cut' && hoverCut) {
          const ringGeo = new THREE.EdgesGeometry(
            hoverCut.axis === 'y'
              ? new THREE.BoxGeometry(1.62, 0.02, 1.62)
              : new THREE.BoxGeometry(0.02, 1.62, 1.62)
          );
          const ring = new THREE.LineSegments(
            ringGeo,
            new THREE.LineBasicMaterial({ color: '#FACC15' })
          );
          if (hoverCut.axis === 'y') {
            ring.position.set(0, hoverCut.coord, 0);
          } else {
            ring.position.set(hoverCut.coord, 0, 0);
          }
          ring.rotation.copy(meshObj.rotation);
          ring.scale.copy(meshObj.scale);
          overlayGroup.add(ring);
        }
      });

      renderScene();
    };

    syncFnRef.current = syncMeshes;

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
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(pickableFaces, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const local = hit.object.worldToLocal(hit.point.clone());
        // Vertical cursor near horizontal edges -> vertical X cut; horizontal cursor -> horizontal Y cut
        const axis: 'x' | 'y' = Math.abs(local.y) > Math.abs(local.x) ? 'x' : 'y';
        const coord = axis === 'x' ? local.x : local.y;
        hoverCut = { axis, coord };
        syncMeshes();
      } else if (hoverCut) {
        hoverCut = null;
        syncMeshes();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      cbRef.current.onSelectLayer();
      const {
        activeTool: tool,
        selectionMode: mode,
        mesh: curMesh,
        selectedSubIndex: subIdx,
      } = stateRef.current;

      updateNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);

      if (tool === 'loop-cut') {
        e.stopPropagation();
        const hits = raycaster.intersectObjects(pickableFaces, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const local = hit.object.worldToLocal(hit.point.clone());
          const axis: 'x' | 'y' = Math.abs(local.y) > Math.abs(local.x) ? 'x' : 'y';
          cbRef.current.onUpdateMesh3D(
            applyLoopCut3D(curMesh, axis, axis === 'x' ? local.x : local.y)
          );
          hoverCut = null;
        }
        return;
      }

      if (tool === 'knife') {
        e.stopPropagation();
        const hits = raycaster.intersectObjects(pickableFaces, false);
        if (hits.length > 0) {
          const local = hits[0].object.worldToLocal(hits[0].point.clone());
          if (!knifeStart) {
            knifeStart = local;
          } else {
            cbRef.current.onUpdateMesh3D(
              applyKnifeCut3D(
                curMesh,
                [knifeStart.x, knifeStart.y, knifeStart.z],
                [local.x, local.y, local.z]
              )
            );
            knifeStart = null;
          }
        }
        return;
      }

      if (subPickables.length > 0) {
        const subHits = raycaster.intersectObjects(subPickables, false);
        if (subHits.length > 0 && typeof subHits[0].object.userData.subIdx === 'number') {
          cbRef.current.onSelectSubIndex(subHits[0].object.userData.subIdx);
        }
      }

      const objHits = raycaster.intersectObjects(pickableFaces, false);
      if (objHits.length > 0 && mode === 'face' && typeof objHits[0].faceIndex === 'number') {
        cbRef.current.onSelectSubIndex(Math.floor(objHits[0].faceIndex / 2));
      }

      if (tool === 'extrude' || tool === 'inset' || tool === 'bevel') {
        e.stopPropagation();
        const targetSub = objHits.length > 0 && mode === 'face' && typeof objHits[0].faceIndex === 'number'
          ? Math.floor(objHits[0].faceIndex / 2)
          : subIdx;
        if (tool === 'extrude') {
          cbRef.current.onUpdateMesh3D(applyExtrude3D(curMesh, targetSub, 0.35));
        } else if (tool === 'inset') {
          cbRef.current.onUpdateMesh3D(applyInsetFace3D(curMesh, targetSub));
        } else if (tool === 'bevel') {
          cbRef.current.onUpdateMesh3D(applyBevel3D(curMesh, 0.14, 2));
        }
        return;
      }

      // Vertex/Edge/Face sub-element or 3D Mesh drag transform with safe capture cleanup
      if (
        (tool === 'move' || tool === 'rotate' || tool === 'scale') &&
        (mode === 'vertex' || mode === 'edge' || mode === 'face' || tool === 'rotate')
      ) {
        e.stopPropagation();
        const startX = e.clientX;
        const startY = e.clientY;
        const baseMesh = curMesh;
        const onMove = (ev: PointerEvent) => {
          if (ev.pointerType === 'mouse' && (ev.buttons & 1) === 0) {
            cleanup();
            return;
          }
          const dx = (ev.clientX - startX) * 0.012;
          const dy = -(ev.clientY - startY) * 0.012;
          if (tool === 'rotate' && mode === 'face') {
            cbRef.current.onUpdateMesh3D({
              ...baseMesh,
              rotation: [
                baseMesh.rotation[0] + dy * 1.4,
                baseMesh.rotation[1] + dx * 1.8,
                baseMesh.rotation[2],
              ],
            });
          } else {
            cbRef.current.onUpdateMesh3D(
              transformMesh3DSelection(
                baseMesh,
                mode,
                stateRef.current.selectedSubIndex,
                tool === 'scale' ? 'scale' : tool === 'rotate' ? 'rotate' : 'move',
                [dx, dy, 0]
              )
            );
          }
        };
        const cleanup = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', cleanup);
          window.removeEventListener('pointercancel', cleanup);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', cleanup);
        window.addEventListener('pointercancel', cleanup);
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);

    syncMeshes();

    return () => {
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      disposeGroup(objectsGroup);
      disposeGroup(overlayGroup);
      if (scene.environment) scene.environment.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, []);

  useEffect(() => {
    syncFnRef.current?.();
  }, [mesh, isSelected, selectionMode, activeTool, selectedSubIndex, currentTime, cameraState]);

  return (
    <div
      ref={mountRef}
      data-testid={`unified-mesh3d-${mesh.id}`}
      className="w-full h-full relative"
    />
  );
};
