import type { Group } from 'three';
import type { Stage } from './campaign';
import type { ModelKit } from './world-models';
import { TILE } from './world-units';

export function addHabitableArchitecture(stage: Stage, kit: ModelKit, statics: Group, height: number) {
  // Continuous dropped girders give each parking aisle a structural rhythm.
  for (let z = 2; z < stage.map.length - 1; z += 3) {
    for (const run of stage.map[z].matchAll(/[^#]+/g)) {
      const span = run[0].length * TILE;
      const x = (run.index! - .5) * TILE + span / 2;
      const edge = (z + .35) * TILE;
      kit.cube(statics, '#91948e', x, height - .18, edge, span, .36, .46);
      kit.cube(statics, '#787c76', x, height - .37, edge, span, .035, .5);
      // Formwork impressions at the ends of successive concrete pours.
      for (let j = 1; j < run[0].length; j += 2) {
        kit.cube(statics, '#80857e', (run.index! + j - .5) * TILE,
          height - .18, edge, .016, .34, .466);
      }
    }
  }

  // Use the parked vehicles themselves to orient the stalls. Start the paint just
  // inside the rear wall and leave the aisle end open on either side of the deck.
  for (const car of stage.objects.filter(item => item.model === 'car')) {
    const aisle = car.z < stage.map.length / 2 ? 1 : -1;
    const rear = car.z * TILE - aisle * 1.42;
    const centerX = car.x * TILE;
    const paint = '#c5c0a5';
    const gaps = [.94, 1.04, 1.06, .93];
    for (const lane of [-1, 1]) {
      let offset = 0;
      for (const length of gaps) {
        kit.cube(statics, paint, centerX + lane * 1.32, .016,
          rear + aisle * (offset + length / 2), .072, .008, length);
        offset += length + .035;
      }
    }
    kit.cube(statics, paint, centerX, .016, rear, 2.64, .008, .072);
  }
}
