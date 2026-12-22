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

test('joins the first line break in a move sequence, as before', () => {
  const superflip = parsePatterns(mock).find((p) => p.name === 'Superflip');
  assert.ok(superflip);
  assert.deepEqual(superflip.moves.slice(0, 4), ['U', 'R', 'R', 'F']);
  assert.ok(superflip.moves.every((move) => move.length > 0 && !/\s/.test(move)));
  assert.equal(superflip.moves.length, 28);
});

test('a trailing name with no moves gets an empty move list', () => {
  assert.deepEqual(parsePatterns([{ pattern: 'A' }, { pattern: 'R' }, { pattern: 'B' }]), [
    { name: 'A', moves: ['R'] },
    { name: 'B', moves: [] },
  ]);
});

test('rejects feeds that are not lists', () => {
  assert.throws(() => parsePatterns('{"a":1}'));
});

// These keep the original app.js rules, quirks included; the PR lists them
// as suggestions.
test('half turns become two quarter turns with the regex the app always used', () => {
  assert.deepEqual(parseMoves("R2 U' L"), ['R', 'R', "U'", 'L']);
  assert.deepEqual(parseMoves("F2'"), ['F', "F'"]);
  assert.deepEqual(parseMoves(' R'), ['', 'R']);
  assert.deepEqual(parseMoves("M2 E M2 E'"), ['M', 'M', 'E', 'M', 'M', "E'"]);
});

test('maps face turns to cube slices like the original move()', () => {
  assert.deepEqual(toMovement('F'), { face: 'F', slice: 'S', rotate: 'right' });
  assert.deepEqual(toMovement("B'"), { face: 'B', slice: 'S', rotate: 'left' });
  assert.deepEqual(toMovement('R'), { face: 'R', slice: 'M', rotate: 'right' });
  assert.deepEqual(toMovement("L'"), { face: 'L', slice: 'M', rotate: 'left' });
  assert.deepEqual(toMovement('U'), { face: 'U', slice: 'E', rotate: 'right' });
  assert.deepEqual(toMovement('D'), { face: 'D', slice: 'E', rotate: 'right' });
  assert.deepEqual(toMovement('Rw'), { face: 'R', slice: 'M', rotate: 'right' });
  assert.equal(toMovement('M'), null);
  assert.equal(toMovement(''), null);
});
