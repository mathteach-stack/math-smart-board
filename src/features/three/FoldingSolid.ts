import * as THREE from 'three';
import type { ThreeState } from '../../types';

/** Solids whose planar net can be folded back into the solid with hinged faces. */
export function supportsFolding(solid: ThreeState['solid']): boolean {
  return solid === 'cube' || solid === 'cuboid' || solid === 'pyramid' || solid === 'prism';
}

const THICK_EDGE = 0x1e293b;

function faceMaterial(color: string, shift: number): THREE.MeshStandardMaterial {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s + 0.05), Math.max(0.25, Math.min(0.78, hsl.l + shift)));
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
}

function addMesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 20), new THREE.LineBasicMaterial({ color: THICK_EDGE, transparent: true, opacity: 0.75 }));
  mesh.add(edges);
  return mesh;
}

/** Plane lying in the local XZ plane, width along x, extending from z = 0 to z = length. */
function stripGeometry(width: number, length: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(width, length);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, length / 2);
  return g;
}

/** Triangle in the local XZ plane: base along x from -base/2 to base/2 at z = 0, apex at (0, 0, height). */
function triangleGeometry(base: number, height: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const positions = new Float32Array([-base / 2, 0, 0, base / 2, 0, 0, 0, 0, height]);
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

function polygonGeometry(points: { x: number; z: number }[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    positions.push(points[0].x, 0, points[0].z, points[i].x, 0, points[i].z, points[i + 1].x, 0, points[i + 1].z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Hinge a face to a base edge: the pivot sits at the edge midpoint and is yawed so that
 * its local +z points along the outward normal of the edge. Folding rotates about local x
 * by -foldAngle, so foldAngle = 0 is the flat net and foldAngle > 0 lifts the face up.
 */
function addHingedFace(
  parent: THREE.Object3D, mid: { x: number; z: number }, normal: { x: number; z: number }, foldAngle: number,
  build: (fold: THREE.Group) => void
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(mid.x, 0, mid.z);
  pivot.rotation.y = Math.atan2(normal.x, normal.z);
  const fold = new THREE.Group();
  fold.rotation.x = -foldAngle;
  pivot.add(fold);
  parent.add(pivot);
  build(fold);
  return fold;
}

function attachTop(parent: THREE.Object3D, offsetZ: number, foldAngle: number, build: (top: THREE.Group) => void): void {
  const topPivot = new THREE.Group();
  topPivot.position.set(0, 0, offsetZ);
  topPivot.rotation.x = -foldAngle;
  parent.add(topPivot);
  build(topPivot);
}

function normalize(x: number, z: number): { x: number; z: number } {
  const m = Math.hypot(x, z) || 1;
  return { x: x / m, z: z / m };
}

/**
 * Build the folding model of a solid for progress p in [0, 1].
 * p = 0: flat net lying on the ground plane; p = 1: fully folded 3D solid.
 */
export function buildFoldingGroup(state: ThreeState, progress: number): THREE.Group | null {
  if (!supportsFolding(state.solid)) return null;
  const p = Math.max(0, Math.min(1, progress));
  const group = new THREE.Group();
  group.name = 'fold-group';
  const { solid, size: s, height: h, depth: d, color } = state;
  const theta = (p * Math.PI) / 2;

  if (solid === 'cube' || solid === 'cuboid') {
    const w = s;
    const dep = solid === 'cube' ? s : d;
    const hei = solid === 'cube' ? s : h;
    addMesh(group, stripGeometry(w, dep), faceMaterial(color, -0.04)); // base (centered at z between -dep/2 and dep/2 after shifting)
    // The base strip extends from z=0 to dep; shift the whole folding model so it is centred on the origin.
    // (The shift is applied at the end through group position.)
    const edges: { mid: { x: number; z: number }; normal: { x: number; z: number }; width: number; top?: boolean }[] = [
      { mid: { x: 0, z: dep }, normal: { x: 0, z: 1 }, width: w, top: true },
      { mid: { x: 0, z: 0 }, normal: { x: 0, z: -1 }, width: w },
      { mid: { x: w / 2, z: dep / 2 }, normal: { x: 1, z: 0 }, width: dep },
      { mid: { x: -w / 2, z: dep / 2 }, normal: { x: -1, z: 0 }, width: dep }
    ];
    edges.forEach((edge, i) => {
      addHingedFace(group, edge.mid, edge.normal, theta, (fold) => {
        addMesh(fold, stripGeometry(edge.width, hei), faceMaterial(color, i % 2 === 0 ? 0.06 : -0.08));
        if (edge.top) {
          attachTop(fold, hei, theta, (top) => {
            addMesh(top, stripGeometry(w, dep), faceMaterial(color, 0.12));
          });
        }
      });
    });
    group.position.set(-w / 2, 0, -dep / 2);
    return group;
  }

  if (solid === 'pyramid') {
    const base = s;
    const slant = Math.hypot(base / 2, h);
    const foldAngle = Math.asin(Math.max(0, Math.min(1, h / slant)));
    const half = base / 2;
    addMesh(group, polygonGeometry([{ x: -half, z: -half }, { x: half, z: -half }, { x: half, z: half }, { x: -half, z: half }]), faceMaterial(color, -0.04));
    const edges: { mid: { x: number; z: number }; normal: { x: number; z: number } }[] = [
      { mid: { x: 0, z: half }, normal: { x: 0, z: 1 } },
      { mid: { x: half, z: 0 }, normal: { x: 1, z: 0 } },
      { mid: { x: 0, z: -half }, normal: { x: 0, z: -1 } },
      { mid: { x: -half, z: 0 }, normal: { x: -1, z: 0 } }
    ];
    edges.forEach((edge, i) => {
      addHingedFace(group, edge.mid, edge.normal, theta * (foldAngle / (Math.PI / 2)), (fold) => {
        addMesh(fold, triangleGeometry(base, slant), faceMaterial(color, i % 2 === 0 ? 0.08 : -0.06));
      });
    });
    return group;
  }

  // Triangular prism with an equilateral base.
  const side = s;
  const R = side / Math.sqrt(3);
  const v0 = { x: 0, z: R };
  const v1 = { x: -side / 2, z: -R / 2 };
  const v2 = { x: side / 2, z: -R / 2 };
  addMesh(group, polygonGeometry([v0, v1, v2]), faceMaterial(color, -0.04));
  const triHeight = (Math.sqrt(3) / 2) * side;
  const prismEdges: { a: { x: number; z: number }; b: { x: number; z: number }; top?: boolean }[] = [
    { a: v1, b: v2, top: true }, { a: v2, b: v0 }, { a: v0, b: v1 }
  ];
  prismEdges.forEach((edge, i) => {
    const mid = { x: (edge.a.x + edge.b.x) / 2, z: (edge.a.z + edge.b.z) / 2 };
    const out = normalize(mid.x, mid.z);
    addHingedFace(group, mid, out, theta, (fold) => {
      addMesh(fold, stripGeometry(side, h), faceMaterial(color, i % 2 === 0 ? 0.06 : -0.07));
      if (edge.top) {
        attachTop(fold, h, theta, (top) => {
          addMesh(top, triangleGeometry(side, triHeight), faceMaterial(color, 0.12));
        });
      }
    });
  });
  return group;
}
