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

function fillPatterns(select: HTMLSelectElement): void {
  const placeholder = new Option('Select Pattern', '');
  select.replaceChildren(placeholder, ...patterns.map((pattern, index) => new Option(pattern.name, String(index))));
}

function displayCurrentMoves(movesEl: HTMLElement, play: HTMLElement): void {
  movesEl.replaceChildren(
    ...currentMoves.map((move) => {
      const span = document.createElement('span');
      span.textContent = move;
      if (!toMovement(move)) span.classList.add('unsupported');
      return span;
    }),
  );
  play.classList.toggle('btn-success', currentMoves.length > 0);
}

function markActiveMove(movesEl: HTMLElement): void {
  movesEl.querySelectorAll('.active').forEach((el) => el.classList.remove('active'));
  movesEl.children[currentMoveIndex]?.classList.add('active');
}

function start(): void {
  const cube = new Rubik({ rotationActiveClass: 'btn-danger' });
  cube.run();
  // Handy for trying moves from the browser console.
  (window as unknown as { cube: Rubik }).cube = cube;

  const select = element<HTMLSelectElement>('#patternName');
  const movesEl = element<HTMLElement>('.moves');
  const play = element<HTMLElement>('.play');
  const status = element<HTMLElement>('#patterns-status');

  select.addEventListener('change', () => {
    const pattern = select.value === '' ? undefined : patterns[Number(select.value)];
    currentMoves = pattern?.moves ?? [];
    currentMoveIndex = 0;
    displayCurrentMoves(movesEl, play);
  });

  play.addEventListener('click', (event) => {
    event.preventDefault();
    if (currentMoveIndex >= currentMoves.length || cube.moving) return;

    const movement = toMovement(currentMoves[currentMoveIndex]!);
    if (movement && !cube.move(movement)) return;
    markActiveMove(movesEl);
    currentMoveIndex++;
    if (currentMoveIndex === currentMoves.length) play.classList.remove('btn-success');
  });

  const source = document.body.dataset.patternsUrl ?? '';
  status.textContent = 'Loading patterns…';
  jsonp(source)
    .then((payload) => {
      patterns = parsePatterns(payload);
      fillPatterns(select);
      status.textContent = '';
    })
    .catch((error: unknown) => {
      console.error(error);
      status.textContent = `Couldn't load the patterns from ${source}. The source may be offline.`;
    });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
