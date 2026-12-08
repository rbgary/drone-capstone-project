import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preparePlans } from './hold-test.mjs';

test('test plans use two seconds and independent IDs without modifying or copying private data', () => {
  const root = mkdtempSync(join(tmpdir(), 'hold-test-'));
  const source = join(root, 'normal'), dest = join(root, 'test');
  for (const folder of ['rooms', 'missions']) mkdirSync(join(source, folder), { recursive: true });
  const original = JSON.stringify({ id: 'mission-original', name: 'Lab', revision: 4,
    room_id: 'room-original', points: [{ id: 'P1', hold_s: 5 }] });
  writeFileSync(join(source, 'missions/mission-original.json'), original);
  writeFileSync(join(source, 'rooms/room-original.json'), JSON.stringify({ id: 'room-original' }));
  writeFileSync(join(source, 'session.json'), 'private sign-in');
  preparePlans(source, dest);
  const names = readdirSync(join(dest, 'missions'));
  assert.equal(names.length, 1);
  const copied = JSON.parse(readFileSync(join(dest, 'missions', names[0]), 'utf8'));
  assert.notEqual(copied.id, 'mission-original');
  assert.equal(copied.points[0].hold_s, 2);
  assert.equal(copied.room_id, 'room-original');
  assert.equal(copied.revision, 1);
  assert.equal(readFileSync(join(source, 'missions/mission-original.json'), 'utf8'), original);
  assert.deepEqual(readdirSync(dest).sort(), ['.plans-prepared', 'missions', 'rooms']);
  copied.points[0].hold_s = 3;
  writeFileSync(join(dest, 'missions', names[0]), JSON.stringify(copied));
  preparePlans(source, dest);
  assert.equal(JSON.parse(readFileSync(join(dest, 'missions', names[0]), 'utf8')).points[0].hold_s, 3);
  assert.deepEqual(readdirSync(join(dest, 'missions')), names);
});
