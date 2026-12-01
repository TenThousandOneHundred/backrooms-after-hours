import { isLevelZero } from './level-zero-rooms';
import type { Stage } from './campaign-format';
import { TILE, clearSight } from './game-entity';
import { styleFor } from './world-materials';

type Source = { x: number; z: number };

export function roomAcoustics(stage: Stage, spills: Source[]) {
  const { open, floor } = styleFor(stage.theme, stage.id);
  const office = isLevelZero(stage.id);
  const machines: Source[] = [];
  const leaks: Source[] = spills.map(p => ({ x: p.x / TILE, z: p.z / TILE }));
  const structure: Source[] = [];
  for (const obj of [...stage.props, ...stage.objects]) {
    const label = (obj.model ?? '') + ' ' + ('name' in obj ? obj.name : (obj.label ?? ''));
    if (/machine|generator|turbine|switchboard|breaker|transformer|service.panel|pump|fusebox/i.test(label))
      machines.push(obj);
    if (/water|drain|pipe|sink|leak/i.test(label)) leaks.push(obj);
    if (/metal|vent|grate|gantry|shutter|duct|pipe/i.test(label)) structure.push(obj);
  }
  if (office) {
    // A handful of louder electrical bays punctuate the diffuse ceiling hum.
    // Keep the coordinates in tile space along with objects and wall partitions.
    for (let z = 3; z < stage.map.length; z += 3)
      for (let x = 1 + (z % 2) * 2; x < stage.map[z].length; x += 6)
        if (stage.map[z][x] === '.') machines.push({ x, z });
  } else if (!open) {
    for (let z = 1; z < stage.map.length - 1; z += 2)
      for (let x = 1; x < stage.map[z].length - 1; x++) {
        if (stage.map[z][x] !== '#' || stage.map[z][x + 1] !== '.') continue;
        const hash = (x * 59 + z * 97) % 37, point = { x: x + .55, z };
        if (hash === 0) machines.push(point);
        if (hash === 11) structure.push(point);
        if (hash === 19 || (floor === 'water' && hash % 7 === 0)) leaks.push(point);
      }
  }

  function listen(sources: Source[], x: number, z: number, yaw: number, reach: number) {
    let gain = 0, pan = 0, clarity = 0;
    for (const source of sources) {
      const dx = source.x * TILE - x, dz = source.z * TILE - z;
      const squared = dx * dx + dz * dz;
      if (squared >= reach * reach) continue;
      const distance = Math.sqrt(squared);
      const direct = (1 - distance / reach) ** 2;
      if (direct <= gain) continue;
      const visible = clearSight(stage, x / TILE, z / TILE, source.x, source.z);
      const received = direct * (visible ? 1 : .27);
      if (received <= gain) continue;
      // A slightly farther source in the listener's room can win over the one
      // directly behind the wall. High frequencies and stereo width fall away first.
      gain = received;
      clarity = (visible ? 1 : .13) / (1 + distance * .045);
      pan = (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.sqrt(4 + squared) * (visible ? 1 : .47);
    }
    return { gain, pan, clarity };
  }
  return (x: number, z: number, yaw: number) => ({
    machine: listen(machines, x, z, yaw, office ? 15 : 44),
    drip: listen(leaks, x, z, yaw, 35),
    steel: listen(structure, x, z, yaw, 64),
  });
}
