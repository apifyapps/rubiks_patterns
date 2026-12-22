import type { Movement } from './movements.ts';

// Undo/redo history of slice turns. Undo and redo hand back the stored
// movement with its direction flipped, as the original Y.Queue did.
export class MoveQueue {
  #moves: Movement[] = [];
  #current = -1;

  get size(): number {
    return this.#moves.length;
  }

  add(m: Movement): void {
    this.#moves = this.#moves.slice(0, this.#current + 1);
    this.#moves.push(m);
    this.#current = this.#moves.length - 1;
  }

  undo(): Movement | undefined {
    if (this.#current < 0) return undefined;
    const m = this.#moves[this.#current--]!;
    m.rotate = m.rotate === 'left' ? 'right' : 'left';
    return m;
  }

  redo(): Movement | undefined {
    if (this.#current + 1 >= this.#moves.length) return undefined;
    const m = this.#moves[++this.#current]!;
    m.rotate = m.rotate === 'left' ? 'right' : 'left';
    return m;
  }
}
