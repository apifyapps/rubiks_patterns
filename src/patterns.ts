// Parsing of the Rubik's cube patterns feed and of move notation.
import type { Direction, Movement } from './cube/movements.ts';

export interface Pattern {
  name: string;
  moves: string[];
}

// Face turn letter -> the cube engine's "<face><slice>" class, and which
// engine direction is a clockwise turn as seen looking at that face.
// Opposite faces share a slice axis, so one of each pair turns "left".
// (The app used "right" for every face until 2026, which turned U, R and B
// the wrong way, so patterns with quarter turns came out wrong.)
const MOVE_SLICES: Readonly<Record<string, { slice: string; clockwise: Direction }>> = {
  F: { slice: 'FS', clockwise: 'right' },
  B: { slice: 'BS', clockwise: 'left' },
  R: { slice: 'RM', clockwise: 'left' },
  L: { slice: 'LM', clockwise: 'right' },
  U: { slice: 'UE', clockwise: 'left' },
  D: { slice: 'DE', clockwise: 'right' },
};

const FACE_TURN = /^([FBRLUD])(2|²)?('|’)?$/;

// The APIfy feed is a JSON string (or, from other sources, the parsed
// array) of {"pattern": ...} objects that alternate pattern name and moves:
//   [{"pattern": "Checkerboard"}, {"pattern": "R2 L2 F2 B2 U2 D2"}, ...]
export function parsePatterns(payload: unknown): Pattern[] {
  const data: unknown = typeof payload === 'string' ? JSON.parse(payload) : payload;
  if (!Array.isArray(data)) throw new Error('Patterns feed is not a list');

  const texts = data.map((item: unknown) => {
    const text = (item as { pattern?: unknown } | null)?.pattern;
    if (typeof text !== 'string') throw new Error('Patterns feed item has no "pattern" text');
    return text;
  });

  const patterns: Pattern[] = [];
  for (let i = 0; i + 1 < texts.length; i += 2) {
    patterns.push({ name: texts[i]!.trim(), moves: parseMoves(texts[i + 1]!) });
  }
  return patterns;
}

// Splits a move sequence into single quarter turns, writing half turns
// ("F2", also "F2'") as two quarter turns ("F F"), as the app always did.
// Anything that isn't a face turn is kept as written; the player skips it.
export function parseMoves(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((token) => {
      const match = FACE_TURN.exec(token);
      if (!match) return [token];
      const [, face, double, prime] = match;
      if (double) return [face!, face!];
      return [prime ? `${face}'` : face!];
    });
}

// "R" -> turn the right face clockwise, "R'" -> anticlockwise (standard
// Singmaster notation). Returns null for notation the cube can't play
// (slice moves, whole-cube rotations, half turns not yet split).
export function toMovement(move: string): Movement | null {
  const match = FACE_TURN.exec(move);
  if (!match || match[2]) return null;
  const { slice, clockwise } = MOVE_SLICES[match[1]!]!;
  const rotate: Direction = match[3] ? (clockwise === 'left' ? 'right' : 'left') : clockwise;
  return { face: slice.charAt(0), slice: slice.charAt(1), rotate };
}
