// The page's behaviour, ported from the original app.js (jQuery and
// Underscore) with the same behaviour.
import { Rubik } from './cube/rubik.ts';
import { jsonp } from './jsonp.ts';
import { type Pattern, parsePatterns, toMovement } from './patterns.ts';

let patterns: Pattern[] = [];
let currentMoves: string[] = [];
let currentMoveIndex = 0;

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`${selector} not found`);
  return found;
}

function start(): void {
  const cube = new Rubik();
  (window as unknown as { cube: Rubik }).cube = cube;
  cube.run();

  const select = element<HTMLSelectElement>('#patternName');
  const movesEl = element<HTMLElement>('.moves');
  const play = element<HTMLElement>('.play');

  const fillPatterns = () => {
    select.replaceChildren(
      new Option('Select Pattern'),
      ...patterns.map((pattern, index) => new Option(pattern.name, String(index))),
    );
  };

  const resetActiveMove = () => {
    movesEl.querySelectorAll('.active').forEach((el) => el.classList.remove('active'));
  };

  const displayCurrentMoves = () => {
    resetActiveMove();
    movesEl.replaceChildren(
      ...currentMoves.map((move) => {
        const span = document.createElement('span');
        span.textContent = move;
        return span;
      }),
    );
    play.classList.add('btn-success');
  };

  jsonp(document.body.dataset.patternsUrl ?? '')
    .then((payload) => {
      patterns = parsePatterns(payload);
      fillPatterns();
    })
    .catch((error: unknown) => console.error(error));

  element<HTMLElement>('#rotation').addEventListener('click', function (this: HTMLElement) {
    this.classList.toggle('btn-danger');
  });

  select.addEventListener('change', () => {
    currentMoveIndex = 0;
    currentMoves = patterns[Number(select.value)]?.moves ?? [];
    displayCurrentMoves();
  });

  play.addEventListener('click', () => {
    if (currentMoveIndex < currentMoves.length) {
      // As before, a move the cube doesn't know stops playback here, and a
      // move pressed while the cube is still turning is passed over.
      const movement = toMovement(currentMoves[currentMoveIndex]!);
      if (!movement) return;
      cube.move(movement);
      resetActiveMove();
      movesEl.children[currentMoveIndex]?.classList.add('active');
      currentMoveIndex++;
    }
    if (currentMoveIndex === currentMoves.length) {
      play.classList.remove('btn-success');
    }
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
