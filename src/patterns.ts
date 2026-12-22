// Parsing of the Rubik's cube patterns feed and of move notation, ported
// unchanged in behaviour from the original app.js.
import type { Direction, Movement } from './cube/movements.ts';

export interface Pattern {
  name: string;
  moves: string[];
}

// Face turn letter -> the cube engine's "<face><slice>" class.
const MOVE_MAP: Readonly<Record<string, string>> = {
  F: 'FS',
  B: 'BS',
  R: 'RM',
  L: 'LM',
  U: 'UE',
  D: 'DE',
};

// The APIfy feed is a JSON string of {"pattern": ...} objects that
// alternate pattern name and moves:
//   "[{\"pattern\": \"Checkerboard\"}, {\"pattern\": \"R2 L2 F2 B2 U2 D2\"}, ...]"
// Even items are names, odd items are moves. A name without moves gets an
// empty move list.
export function parsePatterns(payload: unknown): Pattern[] {
  const data: unknown = typeof payload === 'string' ? JSON.parse(payload) : payload;
  if (!Array.isArray(data)) throw new Error('Patterns feed is not a list');

  const texts = data.map((item: unknown) => String((item as { pattern?: unknown } | null)?.pattern));
  const names = texts.filter((_, i) => i % 2 === 0);
  const moves = texts.filter((_, i) => i % 2 !== 0).map(parseMoves);
  return names.map((name, i) => ({ name, moves: moves[i] ?? [] }));
}

// Same rules as the original: the first line break (with the indentation
// after it) becomes a space, every "X2" becomes "X X", then the text is
// split on whitespace.
export function parseMoves(text: string): string[] {
  return text
    .replace(/\n\s+/, ' ')
    .replace(/(.)2/g, '$1 $1')
    .split(/\s+/);
}

// Same rules as the original move(): the first character picks the face
// slice, and a second character of "'" turns it "left", anything else
// "right". Returns null where the original threw (a face it doesn't know).
export function toMovement(move: string): Movement | null {
  const slice = MOVE_MAP[move.charAt(0)];
  if (!slice) return null;
  const rotate: Direction = move.charAt(1) === "'" ? 'left' : 'right';
  return { face: slice.charAt(0), slice: slice.charAt(1), rotate };
}
