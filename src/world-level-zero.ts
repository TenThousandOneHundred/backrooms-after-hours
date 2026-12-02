import * as THREE from 'three';
import type { Stage } from './campaign';
import type { ModelKit } from './world-models';
import { crossesPartition } from './level-zero-rooms';
import { hash } from './world-materials';
import { TILE } from './world-units';

// Positions sit at the centres of .6 by 1.2 m suspended ceiling tiles. Fixtures
// in every third row are staggered, while the tile joints continue across bays.
export function officeLamps(stage: Stage, open: (x: number, z: number) => boolean) {
  const lamps = [];
  for (let row = 0; row * 4.8 < stage.map.length * TILE; row++) {
    const z = row * 4.8 + .6;
    for (let col = 0; col * 3.6 < stage.map[0].length * TILE; col++) {
      const x = col * 3.6 + (row % 3 === 1 ? 2.1 : .3);
      const tx = x / TILE, tz = z / TILE;
      if (!open(Math.round(tx), Math.round(tz)) ||
          !open(Math.round((x-.3)/TILE), Math.round((z-.6)/TILE)) ||
          !open(Math.round((x+.3)/TILE), Math.round((z+.6)/TILE)) ||
          !open(Math.round((x-.3)/TILE), Math.round((z+.6)/TILE)) ||
          !open(Math.round((x+.3)/TILE), Math.round((z-.6)/TILE)) ||
          crossesPartition(stage.id, tx, tz, tx, tz, .22)) continue;
      const failedBank = hash(Math.floor(col/2), Math.floor(row/2), 525) < .11;
      lamps.push({x, z, off: failedBank || hash(col, row, 71) > .98});
    }
  }
  return lamps;
}

// A flush troffer has no visible sides below the ceiling. Paint its reflector
// and four tubes on one face so large suites can batch each ballast bank.
export function officeFixtures(kit: ModelKit, group: THREE.Group) {
  const face = new THREE.PlaneGeometry(.598, 1.198);
  face.rotateX(Math.PI / 2);
  kit.geometries.push(face);
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#393328';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#655d48';
  ctx.fillRect(2, 2, 124, 252);
  for (let lane = 0; lane < 4; lane++) {
    const x = 11 + 30*lane;
    const glass = ctx.createLinearGradient(x, 0, x+15, 0);
    glass.addColorStop(0, '#c5bd9f');
    glass.addColorStop(.25, '#fffdef');
    glass.addColorStop(.68, '#ffffff');
    glass.addColorStop(1, '#cdc8aa');
    ctx.fillStyle = glass;
    ctx.fillRect(x, 6, 15, 244);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  kit.textures.push(map);
  const lit = new THREE.MeshBasicMaterial({ map });
  lit.color.setRGB(2.9, 2.84, 2.57);
  const unlit = new THREE.MeshLambertMaterial({ map, color: '#93876a' });
  kit.materials.set('office fluorescent tubes', lit);
  kit.materials.set('office unlit troffer', unlit);
  return (x: number, y: number, z: number, off: boolean) => {
    const mesh = new THREE.Mesh(face, off ? unlit : lit);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
}
