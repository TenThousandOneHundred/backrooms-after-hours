import * as THREE from 'three';
import type { Stage } from './campaign';
import type { ModelKit } from './world-models';
import { TILE } from './world-units';

// A single repeating ceramic sheet, including grout, glaze lips and subtle
// variation between fired tiles. UVs on the reveal follow the curved surface.
function porcelainSheet() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#99aaa6';
  ctx.fillRect(0, 0, 256, 256);
  const shades = ['#e4e7dc', '#dedfd7', '#e7e9df', '#e2e5dc'];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 64, y = row * 64;
      ctx.fillStyle = shades[(row * 3 + col + (row & col)) % shades.length];
      ctx.fillRect(x + 1, y + 1, 62, 62);
      ctx.fillStyle = '#f2f2e9';
      ctx.fillRect(x + 1, y + 1, 62, 1);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function poolroomWallTexture() {
  const map = porcelainSheet();
  map.repeat.setScalar(TILE / .8);
  return map;
}

function porcelain(kit: ModelKit) {
  const map = porcelainSheet();
  kit.textures.push(map);
  const material = new THREE.MeshStandardMaterial({ map, roughness: .32, color: '#fafcf4' });
  kit.materials.set('pool arcade porcelain', material);
  return material;
}

function arcadeSection(width: number, height: number) {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const depth = .29, top = height + .015, spring = 2.04;
  const rise = Math.min(height - spring - .24, width * .43);
  const steps = Math.max(20, Math.ceil(width * 3));
  let distance = 0;
  for (let i = 0; i <= steps; i++) {
    const angle = i * Math.PI / steps;
    const x = -width * .5 * Math.cos(angle);
    const y = spring + rise * Math.sin(angle);
    if (i) distance += Math.hypot(x - positions[positions.length - 3], y - positions[positions.length - 2]);
    // Independent vertices keep the edge sharp between the arch face and the soffit.
    positions.push(x, top, depth, x, y, depth, x, top, -depth, x, y, -depth, x, y, depth, x, y, -depth);
    const u = (x + width / 2) / .8;
    uvs.push(u, top / .8, u, y / .8, u, top / .8, u, y / .8, distance / .8, 0, distance / .8, 2 * depth / .8);
    if (!i) continue;
    const j = (i - 1) * 6;
    indices.push(j, j + 1, j + 6, j + 1, j + 7, j + 6,
      j + 2, j + 8, j + 3, j + 3, j + 8, j + 9,
      j + 4, j + 5, j + 10, j + 5, j + 11, j + 10);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function addPoolroomArchitecture(stage: Stage, kit: ModelKit, statics: THREE.Group, height: number) {
  const material = porcelain(kit);
  const spans = new Map<number, THREE.BufferGeometry>();
  for (let z = 2; z < stage.map.length - 1; z += 3) {
    for (const run of stage.map[z].matchAll(/[^#]+/g)) {
      const cells = run[0].length;
      if (cells > 6) continue;
      let geometry = spans.get(cells);
      if (!geometry) {
        geometry = arcadeSection(cells * TILE, height);
        spans.set(cells, geometry);
        kit.geometries.push(geometry);
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set((run.index! + (cells - 1) / 2) * TILE, 0, (z + .36) * TILE);
      statics.add(mesh);
    }
  }
}
