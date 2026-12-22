import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseMoves, parsePatterns, toMovement } from '../src/patterns.ts';

const mock = readFileSync(new URL('../data/rubiks_cube_patterns.json', import.meta.url), 'utf8');

test('parses the APIfy feed shape: a JSON string of alternating name/moves objects', () => {
  const patterns = parsePatterns(JSON.stringify(JSON.parse(mock)));
  assert.equal(patterns.length, 8);
  assert.deepEqual(patterns[0], {
    name: 'Checkerboard',
    moves: ['R', 'R', 'L', 'L', 'F', 'F', 'B', 'B', 'U', 'U', 'D', 'D'],
  });
});

test('accepts an already parsed list too', () => {
  assert.equal(parsePatterns(JSON.parse(mock)).length, 8);
});

test('joins move sequences that were split over lines', () => {
  const superflip = parsePatterns(mock).find((p) => p.name === 'Superflip');
  assert.ok(superflip);
  assert.ok(superflip.moves.every((move) => move.length > 0 && !/\s/.test(move)));
  assert.deepEqual(superflip.moves.slice(0, 4), ['U', 'R', 'R', 'F']);
  // 20 turns, 8 of them half turns.
  assert.equal(superflip.moves.length, 28);
});

test('ignores a trailing name with no moves', () => {
  assert.equal(parsePatterns([{ pattern: 'A' }, { pattern: 'R' }, { pattern: 'B' }]).length, 1);
});

test('rejects feeds that are not lists of pattern objects', () => {
  assert.throws(() => parsePatterns('{"a":1}'));
  assert.throws(() => parsePatterns([{ name: 'x' }]));
});

test('half turns become two quarter turns, primes are kept', () => {
  assert.deepEqual(parseMoves("  R2 U' F2' L  "), ['R', 'R', "U'", 'F', 'F', 'L']);
  assert.deepEqual(parseMoves('R² B'), ['R', 'R', 'B']);
});

test('unsupported notation is kept as written', () => {
  assert.deepEqual(parseMoves("M2 E M2 E'"), ['M2', 'E', 'M2', "E'"]);
});

test('maps face turns to cube slices, clockwise as seen from that face', () => {
  assert.deepEqual(toMovement('F'), { face: 'F', slice: 'S', rotate: 'right' });
  assert.deepEqual(toMovement("F'"), { face: 'F', slice: 'S', rotate: 'left' });
  assert.deepEqual(toMovement('B'), { face: 'B', slice: 'S', rotate: 'left' });
  assert.deepEqual(toMovement("B'"), { face: 'B', slice: 'S', rotate: 'right' });
  assert.deepEqual(toMovement('R'), { face: 'R', slice: 'M', rotate: 'left' });
  assert.deepEqual(toMovement("L'"), { face: 'L', slice: 'M', rotate: 'left' });
  assert.deepEqual(toMovement('U'), { face: 'U', slice: 'E', rotate: 'left' });
  assert.deepEqual(toMovement('D'), { face: 'D', slice: 'E', rotate: 'right' });
  assert.equal(toMovement('M'), null);
  assert.equal(toMovement('x'), null);
  assert.equal(toMovement('R2'), null);
});
