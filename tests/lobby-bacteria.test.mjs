import test from 'node:test';
import assert from 'node:assert/strict';
import { stages } from '../src/campaign.ts';
import { clearSight, Encounter, lobbyBacteriaTiming, playerSpeed, TILE } from '../src/game-entity.ts';

// Two long aisles with a door at each end. Place the fixture below the
// authored partitions so only these walls and doors affect the routes.
const map = [...Array(48).fill('############'), '#..........#', '#.########.#', '#..........#', '############'];
const stage = { id: 'lobby', map, threat: { kind: 'bacteria', x: 2, z: 48 } };
const still = { moving: false, sprint: false, crouch: false, hidden: false, light: false, voice: 0 };

function hunter() {
  const e = new Encounter(stage, TILE);
  e.angle = Math.PI / 2;
  return e;
}
function step(e, dt, x, z, cues = {}) {
  const p = { ...still, ...cues };
  e.tick(dt, x, z, false, false, p.moving, p.sprint, p.crouch, p.hidden, p.light, 0, undefined, p.voice);
}

test('lobby arrival uses reachable cover outside every explorer’s sight', () => {
  assert.ok(lobbyBacteriaTiming.warningAt < lobbyBacteriaTiming.revealAt);
  const e = new Encounter(stages.lobby, TILE);
  const players = [stages.lobby.spawn, [28, 19], [68, 2]].map(([x, z]) => ({ x: x * TILE, z: z * TILE }));
  for (let i = 0; i < 8; i++) {
    assert.ok(e.placeLobbyArrival(players));
    const distances = players.map(p => Math.hypot(e.x - p.x / TILE, e.z - p.z / TILE));
    assert.ok(Math.min(...distances) >= 5 && Math.min(...distances) <= 10);
    assert.ok(players.every(p => !clearSight(stages.lobby, p.x / TILE, p.z / TILE, e.x, e.z, 1.58, 2.55)));
  }
  const open = new Encounter({ ...stage, map: [...map.slice(0, 49), '############'] }, TILE);
  assert.equal(open.placeLobbyArrival([{ x: TILE, z: 48 * TILE }]), false);
  assert.deepEqual([open.x, open.z], [2, 48]);
});

test('a sound draws a stalk and a confirmed sighting starts a sprint-speed chase', () => {
  for (const hz of [30, 60, 120]) {
    const e = hunter();
    assert.equal(e.perceive(6, 48, still).seen, true);
    assert.equal(e.perceive(6, 48, { ...still, crouch: true }).seen, false);
    e.angle = -Math.PI / 2;
    step(e, 1 / hz, 6, 48, { moving: true, sprint: true });
    const afterNoise = e.x;
    assert.ok(e.danger <= 0.35);
    assert.ok(Math.abs((afterNoise - 2) * hz * TILE - 3.4) < 0.001);
    step(e, 1 / hz, 6, 48);
    assert.ok(Math.abs((e.x - afterNoise) * hz * TILE - playerSpeed.sprint) < 0.001);
    assert.ok(e.danger > 0.35);
    assert.equal(e.contact, false);
  }
});

test('around a corner the hunter checks the last visible cell, then listens there', () => {
  const e = hunter();
  step(e, 0.05, 6, 48);
  for (let i = 0; i < 60; i++) {
    step(e, 0.05, 6, 50);
    assert.equal(e.contact, false);
    assert.equal(e.z, 48);
  }
  assert.equal(e.x, 6);
  const angle = e.angle;
  step(e, 0.3, 6, 50);
  assert.notEqual(e.angle, angle);
  assert.deepEqual(e.checkpoint().lastSeen, [6, 48]);
});

test('concealment interrupts contact while the hunter still checks its last sighting', () => {
  const e = hunter();
  step(e, 0.05, 5, 48);
  const beforeHide = e.x;
  for (let i = 0; i < 60; i++) {
    step(e, 0.05, 5, 48, { hidden: true });
    assert.equal(e.danger, 0);
    assert.equal(e.contactPose, 0);
    assert.equal(e.contact, false);
  }
  assert.ok(e.x > beforeHide + 2);
  for (let i = 0; i < 15; i++) step(e, 0.05, e.x, e.z);
  assert.equal(e.contact, true);
});

test('the close-range wind-up completes in sight and a lost sightline interrupts the charge', () => {
  const longHall = '#' + '.'.repeat(30) + '#';
  const e = new Encounter({ ...stage, map: [...map.slice(0, 48), longHall, '#'.repeat(32), longHall] }, TILE);
  e.angle = Math.PI / 2;
  let runner = e.x + 2;
  let woundUp = false;
  for (let i = 0; i < 114; i++) {
    runner += playerSpeed.sprint / (60 * TILE);
    step(e, 1 / 60, runner, 48, { moving: true, sprint: true });
    woundUp ||= e.winding;
  }
  assert.ok(woundUp && e.lunging);
  const checkpoint = e.checkpoint();
  const migrated = hunter();
  migrated.restore(checkpoint);
  assert.ok(migrated.lunging);
  step(e, 0.05, runner, 50);
  assert.ok(!e.lunging && !e.winding && !e.contact);
  const { chaseCarry, ...legacy } = checkpoint;
  const legacyHunter = hunter();
  legacyHunter.restore(legacy);
  assert.equal(legacyHunter.checkpoint().chaseCarry, 0);
});
