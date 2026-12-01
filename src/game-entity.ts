import { TILE } from './world-units.ts';
import { coverFits, coverBlocksSight, coverZone } from "./concourse-cover.ts";
import { crossesPartition } from './level-zero-rooms.ts';
import { concourseFloor } from './concourse-plan.ts';
import { shoutStrength } from './voice-reach.ts';
import type { Stage } from './campaign';

// Entity positions and pathfinding stay in tile space. Geometry and camera are in metres.
type Cell = [number, number];
const key = (x: number, z: number) => `${x},${z}`;
const dirs: Cell[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
export const tileAt = (stage: Stage, x: number, z: number) =>
  stage.map[Math.round(z)]?.[Math.round(x)] ?? '#';
export { TILE };
export function canStandAt(stage: Stage, x: number, z: number, crouch=false, jump=0, doors:readonly number[] = []) {
  if (stage.id === "lobby" && !coverFits(x,z,crouch,jump,doors)) return false;
  const radius = 0.27;
  if (crossesPartition(stage.id, x/TILE, z/TILE, x/TILE, z/TILE, radius/TILE)) return false;
  const minX = Math.floor((x - radius) / TILE + 0.5), maxX = Math.floor((x + radius) / TILE + 0.5);
  const minZ = Math.floor((z - radius) / TILE + 0.5), maxZ = Math.floor((z + radius) / TILE + 0.5);
  for (let iz = minZ; iz <= maxZ; iz++)
    for (let ix = minX; ix <= maxX; ix++)
      if (tileAt(stage, ix, iz) === '#') {
        const nearX = Math.max((ix - 0.5) * TILE, Math.min((ix + 0.5) * TILE, x));
        const nearZ = Math.max((iz - 0.5) * TILE, Math.min((iz + 0.5) * TILE, z));
        if (Math.hypot(x - nearX, z - nearZ) < radius) return false;
      }
  return true;
}
const walkable = (stage: Stage, x: number, z: number) => !['#', 'X'].includes(tileAt(stage, x, z));
export function clearSight(stage: Stage, x: number, z: number, px: number, pz: number,
  eye=1.58, targetEye=1.58, doors:readonly number[] = []) {
  if (crossesPartition(stage.id, x, z, px, pz)) return false;
  if(stage.id==='lobby' && coverBlocksSight(x*TILE,concourseFloor(x,z)+eye,z*TILE,
    px*TILE,concourseFloor(px,pz)+targetEye,pz*TILE,doors)) return false;
  const steps = Math.ceil(Math.hypot(px - x, pz - z) * 4);
  for (let i = 1; i < steps; i++) {
    const tx = Math.round(x + (px - x) * i / steps), tz = Math.round(z + (pz - z) * i / steps);
    if (tileAt(stage, tx, tz) === '#') return false;
  }
  return true;
}

// Wall panels can lie between navigation cell centres. Cache the static edges
// a full-height hunter can traverse; closed closet doorways stay outside its route.
const coverEdges = new Map<number,boolean>();
function hunterEdge(x:number,z:number,tx:number,tz:number){
  const key=(Math.min(z,tz)*128+Math.min(x,tx))*2+Number(x===tx);
  const cached=coverEdges.get(key);
  if(cached!==undefined)return cached;
  let clear = !crossesPartition('lobby', x, z, tx, tz, 0.27 / TILE);
  for(let i=0;i<=12&&clear;i++)clear=coverFits((x+(tx-x)*i/12)*TILE,(z+(tz-z)*i/12)*TILE,false);
  coverEdges.set(key,clear);
  return clear;
}
function search(stage: Stage, x: number, z: number, target?: Cell): Cell[] {
  const sx = Math.round(x),
    sz = Math.round(z);
  const cells: Cell[] = [[sx, sz]],
    parent: number[] = [-1],
    visited = new Set([key(sx, sz)]);
  let destination = -1;
  for (let i = 0; i < cells.length; i++) {
    const [cx, cz] = cells[i];
    if (target && cx === target[0] && cz === target[1]) {
      destination = i;
      break;
    }
    for (const [dx, dz] of dirs) {
      const tx = cx + dx,
        tz = cz + dz,
        id = key(tx, tz);
      if (visited.has(id) || !walkable(stage, tx, tz) || (stage.id==='lobby' && !hunterEdge(cx,cz,tx,tz))) continue;
      visited.add(id);
      cells.push([tx, tz]);
      parent.push(i);
    }
  }
  if (!target) return cells;
  if (destination < 0 && stage.id==='lobby') {
    // A noise inside a low shaft can lead a hunter to the mouth, even when its
    // body cannot occupy the target cell.
    let best = Infinity;
    for(let i=0;i<cells.length;i++){
      const [cx,cz]=cells[i], distance=(cx-target[0])**2+(cz-target[1])**2;
      if(distance<best){best=distance;destination=i;}
    }
  }
  if (destination < 0) return [];
  // Replanning halfway into the destination cell must finish the last step.
  if (stage.id === 'lobby' && destination === 0 && (Math.abs(sx - x) > 0.001 || Math.abs(sz - z) > 0.001))
    return [[sx, sz]];
  const path: Cell[] = [];
  while (destination > 0) {
    path.push(cells[destination]);
    destination = parent[destination];
  }
  return path.reverse();
}

type Profile = {
  sight: number;
  hearing: number;
  speed: number;
  memory: number;
  gaze?: 'freeze' | 'retreat';
  blind?: boolean;
  chase?: boolean;
};
const profiles: Record<string, Profile> = {
  bacteria: { sight: 1.8, hearing: 5.6, speed: 12.85, memory: 4.5 },
  skinstealer: { sight: 1.8, hearing: 5, speed: 12.8, memory: 4 },
  smiler: { sight: 2.4, hearing: 6, speed: 13.1, memory: 5 },
  hound: { sight: 1.5, hearing: 6.8, speed: 13.05, memory: 3, gaze: 'retreat' },
  partygoer: { sight: 1.7, hearing: 5.2, speed: 13, memory: 2.6 },
  crawler: { sight: 0, hearing: 7.2, speed: 13, memory: 3.5, blind: true },
  animation: { sight: 2, hearing: 4.8, speed: 13.2, memory: 4, gaze: 'freeze' },
  king: { sight: 2, hearing: 5.2, speed: 12.9, memory: 4, gaze: 'retreat' },
  camera: { sight: 7, hearing: 0, speed: 0, memory: 1 },
  membri: { sight: 1.4, hearing: 4.8, speed: 13.35, memory: 0.8 },
  neighborhoodwatch: { sight: 12, hearing: 0, speed: 13.15, memory: 2.4 },
  farmer: { sight: 2.2, hearing: 6, speed: 13.05, memory: 5, chase: true },
  scratcher: { sight: 0, hearing: 7.2, speed: 13, memory: 3.5, blind: true },
  bonethief: { sight: 1, hearing: 0, speed: 0, memory: 0 },
  partyhost: { sight: 1.8, hearing: 5.8, speed: 13.1, memory: 3 },
  leviathan: { sight: 1.6, hearing: 4.8, speed: 12.9, memory: 4 },
  shark: { sight: 1.8, hearing: 5.8, speed: 13.05, memory: 4.2 },
  wretch: { sight: 0, hearing: 4.5, speed: 12.95, memory: 3.1, blind: true },
  moth: { sight: 1.5, hearing: 3.4, speed: 12.75, memory: 2 },
  watcher: { sight: 2, hearing: 4.8, speed: 13.3, memory: 4, gaze: 'freeze' },
  kitty: { sight: 2, hearing: 4.8, speed: 13.25, memory: 3, gaze: 'freeze' },
  clump: { sight: 1.4, hearing: 5.6, speed: 12.7, memory: 4.5 },
  faceling: { sight: 1.8, hearing: 5, speed: 12.7, memory: 2.6 },
};
export const playerSpeed = { walk: 4, sprint: 12, crouch: 1.75 } as const;
export const bacteriaChargeSeconds = 0.85;
const lobbySearchSpeed = 3.4;
export const lobbyBacteriaTiming = { warningAt: 171, revealAt: 180 } as const;

type PlayerCues = {
  moving: boolean;
  sprint: boolean;
  crouch: boolean;
  hidden: boolean;
  light: boolean;
  voice: number;
};

export class Encounter {
  x: number;
  z: number;
  angle = 0;
  danger = 0;
  contact = false;
  contactPose = 0;
  heardVoice = false;
  heldByGaze = false;
  private stalkClock = 10;
  private readonly lobbyBacteria: boolean;
  private readonly shelterLights: Stage['objects'];
  private chaseCarry = 0;
  private pursuitSeconds = 0;
  private recovery = 0;
  get winding() { return this.pursuitSeconds >= 1.1 && this.pursuitSeconds < 1.8; }
  get lunging() { return this.pursuitSeconds >= 1.8; }
  private memory = 0;
  private repath = 0;
  private pause = 1.6;
  private attack = 0;
  reach = 0;
  private tiles: Cell[];
  private path: Cell[] = [];
  private lastSeen: Cell;
  private profile: Profile;
  readonly kind: string;
  private home: NonNullable<Stage['threat']>;
  private stage: Stage;
  private tileSize: number;
  constructor(stage: Stage, tileSize: number, threat = stage.threat!) {
    this.stage = stage;
    this.tileSize = tileSize;
    this.home = threat;
    this.x = threat.x;
    this.z = threat.z;
    this.lastSeen = [this.x, this.z];
    this.tiles = search(stage, this.x, this.z);
    this.kind = threat.kind.toLowerCase().replace(/[^a-z]/g, '');
    this.profile = { ...(profiles[this.kind] ?? profiles.bacteria) };
    this.shelterLights = this.kind === 'smiler' && stage.id === 'blackgarage'
      ? stage.objects.filter(o => o.kind === 'hide' && o.model === 'light') : [];
    this.lobbyBacteria = stage.id === 'lobby' && this.kind === 'bacteria';
    if (this.lobbyBacteria) {
      this.profile.sight = 5.4;
      this.profile.speed = playerSpeed.sprint;
    }
    if (['run', 'hotelchase', 'pipes', 'pipesreturn'].includes(stage.id)) {
      this.profile.chase = true;
      this.profile.speed = 13.15;
    }
    if (this.kind === 'smiler' && stage.id === 'slides') this.profile.gaze = 'retreat';
    if (threat.speed) this.profile.speed = threat.speed;
  }
  // Solo or the authoritative host calls this once on reveal. Explorer poses
  // use world metres, as do the solo camera and the co-op pose packets.
  placeLobbyArrival(explorers: readonly { x: number; z: number }[], doors: readonly number[] = []) {
    if (!this.lobbyBacteria || !explorers.length) return false;
    const players = explorers.map(p => ({ x: p.x / this.tileSize, z: p.z / this.tileSize }));
    const nearby: Cell[] = [], distant: Cell[] = [];
    for (const cell of this.tiles) {
      const [x, z] = cell;
      let nearestSquared = Infinity;
      for (const p of players) nearestSquared = Math.min(nearestSquared, (p.x - x) ** 2 + (p.z - z) ** 2);
      if (nearestSquared < 25) continue;
      const pool = nearestSquared <= 100 ? nearby : distant;
      pool.push(cell);
    }
    for (const pool of [nearby, distant]) {
      // Sample without replacement so the first valid room is uniformly chosen.
      for (let n = pool.length; n > 0; n--) {
        const i = Math.floor(Math.random() * n), [x, z] = pool[i];
        pool[i] = pool[n - 1];
        if (players.some(p =>
          clearSight(this.stage, p.x, p.z, x, z, 1.58, 2.55, doors) ||
          clearSight(this.stage, p.x, p.z, x, z, 1.58, 0.8, doors))) continue;
        this.x = x;
        this.z = z;
        this.angle = Math.random() * Math.PI * 2;
        this.memory = 0;
        this.chaseCarry = 0;
        this.lastSeen = [x, z];
        this.path = [];
        this.repath = 0;
        return true;
      }
    }
    return false;
  }
  checkpoint() {
    const {x,z,angle,danger,contact,contactPose,heardVoice,heldByGaze,stalkClock,pursuitSeconds,
      recovery,memory,pause,attack,reach,lastSeen,chaseCarry} = this;
    return {x,z,angle,danger,contact,contactPose,heardVoice,heldByGaze,stalkClock,pursuitSeconds,
      recovery,memory,pause,attack,reach,lastSeen,chaseCarry};
  }
  restore(checkpoint: ReturnType<Encounter['checkpoint']>) {
    Object.assign(this, checkpoint);
    this.path = [];
    this.repath = 0;
  }
  releaseContact() {
    if (this.lobbyBacteria) {
      this.chaseCarry = 0;
      this.pursuitSeconds = 0;
    }
    this.attack = 0;
    this.contact = false;
    this.contactPose = 0;
  }
  private voiceRadius(volume: number, hidden: boolean) {
    return volume < 0.1 ? 0 : this.profile.hearing * (0.25 + 1.25 * volume + 6 * shoutStrength(volume)) * (hidden ? 0.42 : 1);
  }
  canHearVoice(volume: number, px: number, pz: number, hidden: boolean) {
    const radius = this.voiceRadius(volume, hidden);
    const distance = Math.hypot(this.x - px, this.z - pz);
    return radius > 0 && distance <= radius && (distance <= radius * 0.52 || clearSight(this.stage, this.x, this.z, px, pz));
  }
  perceive(px: number, pz: number, cues: PlayerCues, doors: readonly number[] = [], jump = 0) {
    const dx = px - this.x, dz = pz - this.z;
    const distance = Math.hypot(dx, dz);
    const zone = this.stage.id === 'lobby' && coverZone(px*TILE, pz*TILE, cues.crouch, doors, jump);
    const inLight = this.shelterLights.some(lamp => (lamp.x - px) ** 2 + (lamp.z - pz) ** 2 <= 0.8 ** 2);
    const sheltered = inLight || (this.kind === 'neighborhoodwatch' && tileAt(this.stage, px, pz) === '=') ||
      (this.kind === 'partyhost' && Math.hypot(px - this.home.x, pz - this.home.z) > 4.7);
    const hidden = cues.hidden || (!!zone && zone !== 'cubicle') || sheltered;
    const p = this.profile;
    const radius = this.voiceRadius(cues.voice, hidden);
    const line = distance <= Math.max(16, radius) && clearSight(this.stage, this.x, this.z, px, pz,
      1.58, (cues.crouch ? 0.97 : 1.58) + jump, doors);
    const transmission = line ? 1 : 0.52;
    const heardVoice = !sheltered && radius > 0 && distance <= radius * transmission;
    const footfall = cues.crouch ? 0.10 : cues.sprint ? 1.3 : 0.56;
    const heardSteps = !hidden && cues.moving && distance < p.hearing * footfall * transmission;
    const camera = this.kind === 'camera', watch = this.kind === 'neighborhoodwatch';
    const facing = (dx * Math.sin(this.angle) + dz * Math.cos(this.angle)) / Math.max(0.001, distance);
    const inView = distance < (camera || watch ? 1 : 0.4) || facing > (watch ? 0.48 : camera ? 0.68 : 0.72);
    const light = cues.light && this.kind === 'leviathan' ? 4.6 : cues.light && this.kind === 'moth' ? 3.8 : 1;
    const seen = !hidden && line && !p.blind && inView && distance < p.sight * (cues.crouch ? 0.64 : 1) * light &&
      (!camera || !cues.crouch);
    return { distance, hidden, line, seen, heardSteps, heardVoice };
  }
  investigate(x: number, z: number) {
    this.lastSeen = [x, z];
    this.memory = Math.max(this.memory, 16);
    this.repath = 0;
  }
  tick(
    dt: number,
    px: number,
    pz: number,
    visible: boolean,
    illuminated: boolean,
    moving: boolean,
    sprinting: boolean,
    crouched: boolean,
    hidden: boolean,
    flashlight: boolean,
    grace: number,
    distraction?: { x: number; z: number },
    voice = 0,
    doors:readonly number[] = [],
    jump=0,
  ) {
    this.contact = false;
    this.contactPose = 0;
    const dx = this.x - px,
      dz = this.z - pz,
      distance = Math.hypot(dx, dz);
    const cues = this.perceive(px, pz, { moving, sprint: sprinting, crouch: crouched, hidden, light: flashlight, voice }, doors, jump);
    hidden = cues.hidden;
    const { line } = cues;
    const home = this.home;
    if (this.kind === 'bonethief') {
      const withinReach = grace <= 0 && !hidden && distance < 0.77 && line;
      if (withinReach) this.angle = Math.atan2(-dx, -dz);
      this.reach = Math.max(0, Math.min(1, this.reach + dt * (withinReach ? 1.35 : -3)));
      this.contact = withinReach && this.reach >= 1;
      this.danger = this.reach;
      return;
    }
    const wasHearingVoice = this.heardVoice;
    this.heardVoice = grace <= 0 && !distraction && cues.heardVoice;
    if (this.heardVoice && !wasHearingVoice) this.repath = 0;
    const looking = visible && line && !hidden;
    const sweepingCamera = this.kind === 'camera';
    if (sweepingCamera) this.angle += dt * 0.43;
    const p = this.profile;
    const detectsPlayer = cues.seen || cues.heardSteps;
    const sense = grace <= 0 && !hidden && (detectsPlayer || p.chase === true);
    const sighted = !distraction && grace <= 0 && cues.seen;
    // A charge belongs at the end of a chase, when the wind-up is visible.
    const exposed = this.kind === 'bacteria' && sighted &&
      (!this.lobbyBacteria || distance < 2.6 || this.winding || this.lunging);
    if (this.lobbyBacteria) {
      this.chaseCarry = sighted ? 1.15 : Math.max(0, this.chaseCarry - dt);
      if (distraction || grace > 0) this.chaseCarry = 0;
    }
    this.recovery = Math.max(0, this.recovery - dt);
    if (this.lunging && !exposed) this.recovery = 3;
    this.pursuitSeconds = exposed && this.recovery === 0 ? this.pursuitSeconds + dt : 0;
    if (this.pursuitSeconds >= 1.8 + bacteriaChargeSeconds) {
      this.pursuitSeconds = 0;
      this.recovery = 3;
    }
    const wasSearching = this.memory > 0;
    if (sense || this.heardVoice) {
      if (this.memory === 0) this.repath = 0;
      this.memory = this.lobbyBacteria && !sighted
        ? Math.max(p.memory, Math.min(12, distance * this.tileSize / lobbySearchSpeed + 1.5))
        : p.memory;
      const nextX = Math.round(px), nextZ = Math.round(pz);
      if (!this.path.length && (this.lastSeen[0] !== nextX || this.lastSeen[1] !== nextZ)) this.repath = 0;
      this.lastSeen = [nextX, nextZ];
    } else this.memory = Math.max(0, this.memory - dt);
    // Entering a locker silences the explorer. The lobby hunter still checks
    // the last place it saw them, even after the host selects another explorer.
    if (!this.lobbyBacteria && hidden && !this.heardVoice) this.memory = 0;
    if (distraction) {
      this.memory = 2;
      this.lastSeen = [distraction.x, distraction.z];
    }
    if (this.lobbyBacteria && wasSearching && this.memory === 0) {
      this.path = [];
      this.pause = 1.6;
      this.stalkClock = Math.max(this.stalkClock, this.pause);
    }
    let alert = this.memory > 0 ? 1 : 0.38;
    if (this.lobbyBacteria && this.chaseCarry === 0) {
      // A sound across a wall can draw a search without triggering chase music.
      alert = this.memory > 0 ? 0.35 : line ? 0.18 : 0;
    }
    this.danger = hidden || grace > 0 ? 0 : Math.max(0, 1 - distance / 8) * alert;
    if (sweepingCamera) {
      this.attack = sense ? this.attack + dt : 0;
      this.contact = this.attack > 1.25;
      return;
    }
    this.heldByGaze = looking && p.gaze === 'freeze';
    if (grace > 0 || this.heldByGaze) {
      this.attack = 0;
      return;
    }
    const retreat = looking && p.gaze === 'retreat' && illuminated;
    this.repath -= dt;
    this.pause -= dt;
    this.stalkClock -= dt;
    if (this.repath <= 0) {
      this.repath = this.memory > 0 ? 0.45 : 1.3;
      if (retreat) {
        const near = this.tiles.filter(
          ([x, z]) => Math.hypot(this.x - x, this.z - z) < 4 && Math.hypot(px - x, pz - z) > distance + 1,
        );
        const spot = near[Math.floor(Math.random() * near.length)];
        this.path = spot ? search(this.stage, this.x, this.z, spot) : [];
      } else if (this.memory > 0) {
        this.path = search(this.stage, this.x, this.z, this.lastSeen);
      } else if (this.kind === 'partyhost' || this.kind === 'membri') {
        const post: Cell = [home.x, home.z];
        this.path = Math.round(this.x) === home.x && Math.round(this.z) === home.z
          ? [post] : search(this.stage, this.x, this.z, post);
      } else if (this.kind === 'bacteria' && this.stalkClock <= 0) {
        const [lastX, lastZ] = this.lastSeen;
        const unseen = this.tiles.filter(([x, z]) => {
          const d = Math.hypot(lastX - x, lastZ - z);
          return d >= 3 && d <= 5.5 && !clearSight(this.stage, lastX, lastZ, x, z);
        });
        const spot = unseen[Math.floor(Math.random() * unseen.length)];
        if (spot) this.path = search(this.stage, this.x, this.z, spot);
        this.stalkClock = 12 + Math.random() * 7;
      } else if (!this.path.length && this.pause <= 0) {
        const near = this.tiles.filter(
          ([x, z]) =>
            Math.hypot(this.x - x, this.z - z) > 2 &&
            Math.hypot(this.x - x, this.z - z) < 8,
        );
        const spot = near[Math.floor(Math.random() * near.length)];
        if (spot) this.path = search(this.stage, this.x, this.z, spot);
        this.pause = 2 + Math.random() * 2.2;
      }
    }
    const tracking = !distraction && !hidden && !retreat && line &&
      (this.lobbyBacteria ? sighted : sense || this.heardVoice);
    const patrolSpeed = Math.min(2.4, p.speed * 0.32);
    // A lost target or a ringing phone draws a searching gait. Confirmed prey triggers the chase.
    const hunting = this.lobbyBacteria ? this.chaseCarry > 0 : (sense && detectsPlayer) || this.heardVoice;
    const searchSpeed = this.lobbyBacteria ? lobbySearchSpeed : 4.2;
    let speed = this.memory > 0 ? Math.min(searchSpeed, p.speed) : patrolSpeed;
    if (hunting) speed = p.speed;
    if (this.winding) speed = Math.min(0.8, p.speed);
    if (this.lunging) speed = Math.max(13.8, p.speed);
    let remaining = dt * speed / this.tileSize;
    // Spend the whole movement budget across cell centres, including frames that cross a corner.
    while (remaining > 0) {
      const ax = Math.round(this.x), az = Math.round(this.z);
      const direct = tracking && Math.round(px) === ax && Math.round(pz) === az;
      let next = direct ? [px, pz] : this.path[0];
      if (!next) break;
      let centering = false;
      if (!direct) {
        if (next[0] !== ax && Math.abs(this.z - az) > 0.035) {
          next = [this.x, az];
          centering = true;
        } else if (next[1] !== az && Math.abs(this.x - ax) > 0.035) {
          next = [ax, this.z];
          centering = true;
        }
      }
      const tx = next[0] - this.x, tz = next[1] - this.z;
      const len = Math.hypot(tx, tz);
      if (len > 0.00001) this.angle = Math.atan2(tx, tz);
      if (this.stage.id==='lobby' && len>.00001) {
        const fraction=Math.min(1,remaining/len);
        const nextX = this.x + tx * fraction, nextZ = this.z + tz * fraction;
        if (crossesPartition('lobby', this.x, this.z, nextX, nextZ, 0.27 / TILE) ||
          !coverFits(nextX * TILE, nextZ * TILE, false, 0, doors)) break;
      }
      if (len > remaining) {
        this.x += tx * remaining / len;
        this.z += tz * remaining / len;
        break;
      }
      this.x = next[0];
      this.z = next[1];
      remaining -= len;
      if (direct) break;
      if (!centering) this.path.shift();
    }
    if (this.lobbyBacteria && !sighted && this.memory > 0 && !this.path.length) {
      // Listen at the last cue and sweep the room entrance before moving on.
      this.angle += dt * 0.9;
    }
    const canStrike = !distraction && !hidden && !retreat && this.memory > 0 && line &&
      (!this.lobbyBacteria || sighted);
    const reach = this.lunging ? 0.52 : 0.4;
    const hold = this.lunging ? 0.12 : 0.38;
    if (canStrike && distance < reach && (this.stage.id!=='lobby' ||
      clearSight(this.stage,this.x,this.z,px,pz,.78,.78,doors))) {
      this.attack += dt;
      if (this.attack > hold) this.contact = true;
    } else this.attack = 0;
    if (canStrike) {
      const approach = Math.max(0, Math.min(1, (1.25 - distance) / (1.25 - reach)));
      this.contactPose = approach / 3 + (2 / 3) * Math.min(1, this.attack / hold);
    }
  }
}
