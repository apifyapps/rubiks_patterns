import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { nextTextClass, opposite, reorganize, swipeMovement, textRotations } from '../src/cube/logic.ts';
import { CUBIE_MOVEMENTS, type Movement } from '../src/cube/movements.ts';
import { MoveQueue } from '../src/cube/queue.ts';
import { parseMoves, toMovement } from '../src/patterns.ts';

// The 54 cubie classes of a solved cube, as written in views/index.haml.
const SOLVED = [
  'utl cubie up LM UE BS', 'ucl cubie up LM UE CS', 'ubl cubie up LM UE FS',
  'utc cubie up CM UE BS', 'ucc cubie up CM UE CS', 'ubc cubie up CM UE FS',
  'utr cubie up RM UE BS', 'ucr cubie up RM UE CS', 'ubr cubie up RM UE FS',
  'ftl cubie front LM UE FS', 'fcl cubie front LM CE FS', 'fbl cubie front LM DE FS',
  'ftc cubie front CM UE FS', 'fcc cubie front CM CE FS', 'fbc cubie front CM DE FS',
  'ftr cubie front RM UE FS', 'fcr cubie front RM CE FS', 'fbr cubie front RM DE FS',
  'dtl cubie down LM DE FS', 'dcl cubie down LM DE CS', 'dbl cubie down LM DE BS',
  'dtc cubie down CM DE FS', 'dcc cubie down CM DE CS', 'dbc cubie down CM DE BS',
  'dtr cubie down RM DE FS', 'dcr cubie down RM DE CS', 'dbr cubie down RM DE BS',
  'btl cubie back LM DE BS', 'bcl cubie back LM CE BS', 'bbl cubie back LM UE BS',
  'btc cubie back CM DE BS', 'bcc cubie back CM CE BS', 'bbc cubie back CM UE BS',
  'btr cubie back RM DE BS', 'bcr cubie back RM CE BS', 'bbr cubie back RM UE BS',
  'ltl cubie left LM UE BS', 'lcl cubie left LM CE BS', 'lbl cubie left LM DE BS',
  'ltc cubie left LM UE CS', 'lcc cubie left LM CE CS', 'lbc cubie left LM DE CS',
  'ltr cubie left LM UE FS', 'lcr cubie left LM CE FS', 'lbr cubie left LM DE FS',
  'rtl cubie right RM UE FS', 'rcl cubie right RM CE FS', 'rbl cubie right RM DE FS',
  'rtc cubie right RM UE CS', 'rcc cubie right RM CE CS', 'rbc cubie right RM DE CS',
  'rtr cubie right RM UE BS', 'rcr cubie right RM CE BS', 'rbr cubie right RM DE BS',
];

// A tiny model of the DOM: each cubie keeps an id (its sticker) and a class.
type Cube = Array<{ id: number; className: string }>;
const solvedCube = (): Cube => SOLVED.map((className, id) => ({ id, className }));

function turn(cube: Cube, m: Movement): Cube {
  const sliceClass = `${m.face}${m.slice}`;
  const inSlice = cube.filter((c) => c.className.split(' ').includes(sliceClass));
  const next = reorganize(inSlice.map((c) => c.className), m);
  const moved = new Map(inSlice.map((c, i) => [c.id, next[i]!]));
  return cube.map((c) => ({ id: c.id, className: moved.get(c.id) ?? c.className }));
}

const sorted = (cube: Cube) => [...cube].sort((a, b) => a.id - b.id);
const allMovements: Movement[] = Object.keys(CUBIE_MOVEMENTS).map((key) => {
  const [slice, rotate] = key.split('-') as [string, 'left' | 'right'];
  return { face: slice.charAt(0), slice: slice.charAt(1), rotate };
});

test('every turn moves each cubie of its slice to a distinct position', () => {
  for (const m of allMovements) {
    const after = turn(solvedCube(), m);
    const positions = after.map((c) => c.className.split(' ')[0]);
    assert.equal(new Set(positions).size, 54, `${m.face}${m.slice}-${m.rotate}`);
    assert.notDeepEqual(after, solvedCube(), `${m.face}${m.slice}-${m.rotate} changes the cube`);
  }
});

test('a turn followed by its opposite restores the cube', () => {
  for (const m of allMovements) {
    const back = turn(turn(solvedCube(), m), { ...m, rotate: opposite(m.rotate) });
    assert.deepEqual(sorted(back), solvedCube(), `${m.face}${m.slice}-${m.rotate}`);
  }
});

test('four quarter turns restore the cube', () => {
  for (const m of allMovements) {
    let cube = solvedCube();
    for (let i = 0; i < 4; i++) cube = turn(cube, m);
    assert.deepEqual(sorted(cube), solvedCube(), `${m.face}${m.slice}-${m.rotate}`);
  }
});

test('a turn keeps the stickers of a face together on one face', () => {
  // After R the up face's right column is on the front or back face.
  const cube = turn(solvedCube(), { face: 'R', slice: 'M', rotate: 'right' });
  const upRight = cube.filter((c) => ['utr', 'ucr', 'ubr'].includes(SOLVED[c.id]!.split(' ')[0]!));
  const faces = new Set(upRight.map((c) => c.className.split(' ')[2]));
  assert.equal(faces.size, 1);
  assert.ok(faces.has('front') || faces.has('back'));
});

test('sticker text rotation cycles through the four orientations', () => {
  let className = 'blue';
  const seen = [];
  for (let i = 0; i < 4; i++) {
    className = nextTextClass(className, 'left');
    seen.push(className);
  }
  assert.deepEqual(seen, ['blue textLeft', 'blue textDown', 'blue textRight', 'blue']);
  assert.equal(nextTextClass(nextTextClass('red', 'right'), 'left'), 'red');
});

test('text rotations follow the original rules', () => {
  const left: Movement = { face: 'U', slice: 'E', rotate: 'left' };
  assert.deepEqual(textRotations('utl cubie up LM UE BS', left), ['right']);
  assert.deepEqual(textRotations('bbl cubie back LM UE BS', left), ['left', 'left']);
  assert.deepEqual(textRotations('rtl cubie right RM UE FS', left), ['left', 'left']);
  assert.deepEqual(textRotations('ftl cubie front LM UE FS', left), []);
  assert.deepEqual(textRotations('ftl cubie front LM UE FS', { face: 'F', slice: 'S', rotate: 'right' }), ['right']);
  assert.deepEqual(textRotations('ftc cubie front CM UE FS', { face: 'C', slice: 'M', rotate: 'right' }), []);
});

test('swipes turn the slice under the finger', () => {
  const front = 'fcc cubie front CM CE FS';
  assert.deepEqual(swipeMovement({ cubieClassName: front, deltaX: 80, deltaY: 5, rotationX: 30 }), {
    face: 'C', slice: 'E', rotate: 'right',
  });
  assert.deepEqual(swipeMovement({ cubieClassName: front, deltaX: 5, deltaY: -80, rotationX: 30 }), {
    face: 'C', slice: 'M', rotate: 'left',
  });
  const back = 'bcc cubie back CM CE BS';
  assert.equal(swipeMovement({ cubieClassName: back, deltaX: 0, deltaY: 80, rotationX: 30 })?.rotate, 'left');
  const up = 'utl cubie up LM UE BS';
  assert.deepEqual(swipeMovement({ cubieClassName: up, deltaX: 80, deltaY: 0, rotationX: 30 }), {
    face: 'B', slice: 'S', rotate: 'right',
  });
  assert.deepEqual(swipeMovement({ cubieClassName: up, deltaX: 80, deltaY: 0, rotationX: 90 }), {
    face: 'L', slice: 'M', rotate: 'right',
  });
  assert.equal(swipeMovement({ cubieClassName: up, deltaX: 80, deltaY: 0, rotationX: 330 }), null);
});

test('the move queue undoes and redoes with flipped directions', () => {
  const queue = new MoveQueue();
  queue.add({ face: 'R', slice: 'M', rotate: 'right' });
  queue.add({ face: 'U', slice: 'E', rotate: 'left' });
  assert.deepEqual(queue.undo(), { face: 'U', slice: 'E', rotate: 'right' });
  assert.deepEqual(queue.redo(), { face: 'U', slice: 'E', rotate: 'left' });
  assert.equal(queue.redo(), undefined);
  queue.undo();
  queue.undo();
  assert.equal(queue.undo(), undefined);
  queue.add({ face: 'F', slice: 'S', rotate: 'right' });
  assert.equal(queue.size, 1);
});

// Sticker colour of each cubie on a solved cube, by the face it starts on.
const COLORS: Record<string, string> = { up: 'U', down: 'D', front: 'F', back: 'B', left: 'L', right: 'R' };
const OPPOSITE: Record<string, string> = { U: 'D', D: 'U', F: 'B', B: 'F', L: 'R', R: 'L' };

function playMoves(text: string): Map<string, string> {
  let cube = solvedCube();
  for (const move of parseMoves(text)) cube = turn(cube, toMovement(move)!);
  // position -> colour of the sticker now there
  return new Map(cube.map((c) => [c.className.split(' ')[0]!, COLORS[SOLVED[c.id]!.split(' ')[2]!]!]));
}

const faceOf = (pos: string) => pos.charAt(0).toUpperCase();
const cellKind = (pos: string) => (pos.slice(1) === 'cc' ? 'center' : pos.slice(1).includes('c') ? 'edge' : 'corner');

test('clockwise turns follow standard notation', () => {
  // U moves the front's top row to the left face; R moves the front's right
  // column up; F moves the up face's bottom row to the right face.
  const where = (moves: string, from: string) => [...playMoves(moves)].filter(([, c]) => c === from);
  assert.ok(where('U', 'F').some(([pos]) => pos.startsWith('l')));
  assert.ok(where('R', 'F').some(([pos]) => pos.startsWith('u')));
  assert.ok(where('F', 'U').some(([pos]) => pos.startsWith('r')));
  assert.ok(where('L', 'F').some(([pos]) => pos.startsWith('d')));
  assert.ok(where('D', 'F').some(([pos]) => pos.startsWith('r')));
  assert.ok(where('B', 'U').some(([pos]) => pos.startsWith('l')));
});

test('the Superflip from the mock data flips every edge and nothing else', () => {
  const state = playMoves("U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2");
  for (const [pos, color] of state) {
    const face = faceOf(pos);
    if (cellKind(pos) === 'edge') {
      assert.notEqual(color, face, `${pos} is flipped`);
      assert.notEqual(color, OPPOSITE[face], `${pos} shows a neighbouring colour`);
    } else {
      assert.equal(color, face, `${pos} stays in place`);
    }
  }
});

test('the Checkerboard from the mock data alternates opposite colours', () => {
  for (const [pos, color] of playMoves('R2 L2 F2 B2 U2 D2')) {
    const face = faceOf(pos);
    assert.equal(color, cellKind(pos) === 'edge' ? OPPOSITE[face] : face, pos);
  }
});
