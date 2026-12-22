// The cube's rules, kept free of the DOM so they can be tested in Node.
// Ported from HTML5 Rubik (rubik.js by @diervo), which used YUI 3.
//
// Every cubie (one coloured sticker) is an element whose class list reads
// "<position> cubie <face> <M slice> <E slice> <S slice>", for example
// "utl cubie up LM UE BS". The position class places it in 3D with CSS.
import { CUBIE_MOVEMENTS, type Direction, type Movement } from './movements.ts';

export function position(className: string): string {
  return className.split(' ', 1)[0] ?? '';
}

export function opposite(direction: Direction): Direction {
  return direction === 'left' ? 'right' : 'left';
}

export function movementKey(m: Movement): string {
  return `${m.face}${m.slice}-${m.rotate}`;
}

// After a slice has turned, each cubie in it takes over the class of the
// position it landed on (position, face and slice classes alike). Its inner
// sticker element, which holds the colour, stays with it.
//
// `classNames` are the classes of the cubies in the turning slice, in DOM
// order. Returns their new classes in the same order. This keeps the
// original algorithm: the destination's class is read from the live list,
// falling back to a saved copy when that cubie has already been changed.
export function reorganize(classNames: readonly string[], m: Movement): string[] {
  const changes = CUBIE_MOVEMENTS[movementKey(m)];
  if (!changes) throw new Error(`Unknown movement ${movementKey(m)}`);

  const current = [...classNames];
  const original: Record<string, string> = {};

  current.forEach((className, index) => {
    const from = position(className);
    original[from] = className;
    const to = changes[from];
    if (to === undefined) throw new Error(`Cubie ${from} is not part of ${movementKey(m)}`);

    const destination = current.find((c) => position(c) === to) ?? original[to];
    if (destination === undefined) throw new Error(`No cubie found at ${to}`);
    current[index] = destination;
  });

  return current;
}

const TEXT_CLASSES = ['textLeft', 'textRight', 'textDown'] as const;

// A sticker's class is "<colour>" or "<colour> <text rotation>". Turning a
// slice spins some stickers by a quarter turn; this gives the new class.
export function nextTextClass(className: string, rotation: Direction): string {
  const [color = '', current] = className.split(' ');
  const rotated = (next: string) => (next ? `${color} ${next}` : color);

  switch (current) {
    case 'textLeft':
      return rotated(rotation === 'left' ? 'textDown' : '');
    case 'textRight':
      return rotated(rotation === 'left' ? '' : 'textDown');
    case 'textDown':
      return rotated(rotation === 'left' ? 'textRight' : 'textLeft');
    default:
      return rotated(rotation === 'left' ? 'textLeft' : 'textRight');
  }
}

export function isTextClass(name: string): boolean {
  return (TEXT_CLASSES as readonly string[]).includes(name);
}

// Which quarter-turns a sticker of the turned slice gets, given its cubie's
// (new) class. Mirrors the switch in the original _reorientCubies.
export function textRotations(cubieClassName: string, m: Movement): Direction[] {
  const classes = cubieClassName.split(' ');
  const on = (face: string) => classes.includes(face);
  const once = [m.rotate];
  const twice = [m.rotate, m.rotate];
  const inverted = [opposite(m.rotate)];
  const slice = `${m.face}${m.slice}`;

  if (slice === 'CS' || slice === 'FS') return once;
  if (slice === 'BS') return on('back') ? inverted : once;
  if (slice === 'LM') return on('left') ? once : [];
  if (slice === 'RM') return on('right') ? inverted : [];
  if (slice === 'CE' || slice === 'UE') {
    if (on('up')) return inverted;
    if (on('back')) return twice;
    if (on(m.rotate === 'left' ? 'right' : 'left')) return twice;
    return [];
  }
  if (slice === 'DE') {
    if (on('down')) return once;
    if (on('back')) return twice;
    if (on(m.rotate === 'left' ? 'right' : 'left')) return twice;
    return [];
  }
  return [];
}

export interface Swipe {
  // Classes of the cubie the swipe started on.
  cubieClassName: string;
  deltaX: number;
  deltaY: number;
  // The cube's current rotation around the Y axis, in degrees.
  rotationX: number;
}

// Turns a swipe across a cubie into a slice turn, taking the cube's
// rotation into account for the up and down faces. Returns null when the
// swipe doesn't map to a turn. Same rules as the original _onEndCube.
export function swipeMovement(swipe: Swipe): Movement | null {
  const parts = swipe.cubieClassName.split(' ');
  const face = parts[2];
  const horizontal = Math.abs(swipe.deltaX) > Math.abs(swipe.deltaY);
  const x = swipe.rotationX % 360;
  const deg = Math.abs(x);
  const upOrDown = face === 'up' || face === 'down';

  let rotateX: Direction = swipe.deltaX > 0 ? 'right' : 'left';
  let rotateY: Direction = swipe.deltaY > 0 ? 'right' : 'left';

  const turn = (sliceClass: string | undefined, rotate: Direction): Movement | null => {
    if (!sliceClass || sliceClass.length < 2) return null;
    return { face: sliceClass.charAt(0), slice: sliceClass.charAt(1), rotate };
  };

  if (horizontal) {
    if (!upOrDown) return turn(parts[4], rotateX);
    if (face === 'down') rotateX = opposite(rotateX);
    const rotateXInverted = opposite(rotateX);
    if (deg < 45) return turn(parts[5], rotateX);
    if (deg < 135) return turn(parts[3], x < 0 ? rotateXInverted : rotateX);
    if (deg < 225) return turn(parts[5], rotateXInverted);
    if (deg < 315) return turn(parts[3], x < 0 ? rotateX : rotateXInverted);
    return null;
  }

  if (face === 'front' || face === 'back') {
    if (face === 'back') rotateY = opposite(rotateY);
    return turn(parts[3], rotateY);
  }
  if (face === 'right' || face === 'left') {
    if (face === 'left') rotateY = opposite(rotateY);
    return turn(parts[5], rotateY);
  }
  if (upOrDown) {
    if (deg < 45) return turn(parts[3], rotateY);
    if (deg < 135) return turn(parts[5], opposite(rotateY));
    if (deg < 225) return turn(parts[3], opposite(rotateY));
    if (deg < 315) return turn(parts[5], rotateY);
  }
  return null;
}
