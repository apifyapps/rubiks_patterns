// A 3D Rubik's cube drawn with CSS transforms, driven by pointer events.
// Ported to TypeScript from HTML5 Rubik (rubik.js by @diervo,
// http://html5rubik.com/), which needed YUI 3 from a CDN that no longer
// exists. The cube's rules live in logic.ts; this file wires them to the DOM.
import type { Direction, Movement } from './movements.ts';
import { MoveQueue } from './queue.ts';
import { isTextClass, nextTextClass, reorganize, swipeMovement, textRotations } from './logic.ts';

// Which colour each face starts with (matches classes in rubik.scss).
const INIT_COLORS: Readonly<Record<string, string>> = {
  front: 'blue',
  back: 'green',
  up: 'red',
  down: 'white',
  left: 'orange',
  right: 'yellow',
};

// How far the cube turns per pixel dragged.
const DRAG_RATE = 1.2;
// The CSS transition is 0.2s; finish the turn even if transitionend is lost.
const TRANSITION_FALLBACK_MS = 600;
const SOLVE_STEP_MS = 350;

interface Point {
  x: number;
  y: number;
}

export interface RubikOptions {
  container?: string;
  cube?: string;
  rotation?: string;
  solve?: string;
  undo?: string;
  redo?: string;
  // Class put on the rotation button while drag-to-rotate is on.
  rotationActiveClass?: string;
  position?: Point;
}

function required<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Rubik: ${selector} not found`);
  return element;
}

export class Rubik {
  readonly #container: HTMLElement;
  readonly #cube: HTMLElement;
  readonly #plane: HTMLElement;
  readonly #rotation: HTMLElement | null;
  readonly #rotationActiveClass: string;
  readonly #queue = new MoveQueue();

  #cubeXY: Point;
  #tempXY: Point;
  #start: Point = { x: 0, y: 0 };
  #delta: Point = { x: 0, y: 0 };
  #touchedCubie: HTMLElement | null = null;

  // Drag rotates the whole cube instead of turning a slice.
  #rotateMode = false;
  #moved = false;
  #multiTouch = false;
  readonly #pointers = new Map<number, Point>();

  #moving = false;
  #movement: Movement | null = null;
  #moveToken = 0;
  #solving: ReturnType<typeof setInterval> | null = null;
  #portrait = false;
  #orientationListener: ((event: DeviceOrientationEvent) => void) | null = null;

  constructor(options: RubikOptions = {}, root: ParentNode = document) {
    this.#container = required(root, options.container ?? '#cube-container');
    this.#cube = required(root, options.cube ?? '#cube');
    this.#rotation = root.querySelector(options.rotation ?? '#rotation');
    this.#rotationActiveClass = options.rotationActiveClass ?? 'pcRotation';

    this.#plane = document.createElement('div');
    this.#plane.id = 'plane';
    this.#cube.append(this.#plane);

    const position = options.position ?? { x: 30, y: -30 };
    this.#cubeXY = { ...position };
    this.#tempXY = { ...position };
    this.#setInitialColors();
    this.#applyRotation(position);

    this.#bind(root, options);
  }

  get moving(): boolean {
    return this.#moving;
  }

  get rotateMode(): boolean {
    return this.#rotateMode;
  }

  // Turns one slice. Returns false (and does nothing) while another turn is
  // still animating. `record` adds the turn to the undo history.
  move(m: Movement, record = true): boolean {
    if (this.#moving) return false;
    if (record) this.#queue.add({ ...m });

    const slice = Array.from(this.#cube.querySelectorAll<HTMLElement>(`.cubie.${m.face}${m.slice}`));
    this.#movement = m;
    this.#moving = true;
    this.#plane.replaceChildren(...slice);
    this.#plane.classList.add('moving', `${m.slice}-${m.rotate}`);

    const token = ++this.#moveToken;
    setTimeout(() => {
      if (this.#moving && token === this.#moveToken) this.#finishMove();
    }, TRANSITION_FALLBACK_MS);
    return true;
  }

  undo(): Movement | undefined {
    if (this.#moving) return undefined;
    const m = this.#queue.undo();
    if (m) this.move(m, false);
    return m;
  }

  redo(): Movement | undefined {
    if (this.#moving) return undefined;
    const m = this.#queue.redo();
    if (m) this.move(m, false);
    return m;
  }

  // Plays the history backwards until the cube is back where it started.
  solve(): void {
    if (this.#solving !== null) return;
    this.#solving = setInterval(() => {
      if (this.#moving) return;
      if (!this.undo()) this.#stopSolving();
    }, SOLVE_STEP_MS);
  }

  toggleRotateMode(): void {
    this.#rotateMode = !this.#rotateMode;
    this.#rotation?.classList.toggle(this.#rotationActiveClass, this.#rotateMode);
  }

  // Phones held upright rotate the cube with the gyroscope, as the original did.
  run(): void {
    const portrait = window.matchMedia?.('(orientation: portrait) and (pointer: coarse)');
    const update = () => {
      this.#portrait = Boolean(portrait?.matches);
      if (this.#portrait) this.#startGyroscope();
      else this.#stopGyroscope();
    };
    portrait?.addEventListener('change', update);
    update();
  }

  #stopSolving(): void {
    if (this.#solving !== null) clearInterval(this.#solving);
    this.#solving = null;
  }

  #bind(root: ParentNode, options: RubikOptions): void {
    this.#cube.addEventListener('transitionend', (event) => {
      if (this.#moving && event.target === this.#plane) {
        event.stopPropagation();
        this.#finishMove();
      }
    });

    const container = this.#container;
    container.style.touchAction = 'none';
    container.addEventListener('pointerdown', (e) => this.#onPointerDown(e));
    container.addEventListener('pointermove', (e) => this.#onPointerMove(e));
    container.addEventListener('pointerup', (e) => this.#onPointerUp(e));
    container.addEventListener('pointercancel', (e) => this.#onPointerUp(e));

    const click = (selector: string, handler: () => void) => {
      root.querySelector(selector)?.addEventListener('click', (event) => {
        event.preventDefault();
        handler();
      });
    };
    click(options.solve ?? '.solve', () => this.solve());
    click(options.undo ?? '.undo', () => this.undo());
    click(options.redo ?? '.redo', () => this.redo());
    if (this.#rotation) click(options.rotation ?? '#rotation', () => this.toggleRotateMode());

    document.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, select, textarea, [contenteditable]')) return;
      if (event.key === 'r' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        this.toggleRotateMode();
      }
    });
  }

  #onPointerDown(event: PointerEvent): void {
    event.preventDefault();
    const point = { x: event.clientX, y: event.clientY };
    this.#pointers.set(event.pointerId, point);
    this.#container.setPointerCapture?.(event.pointerId);

    if (this.#pointers.size === 1) {
      this.#touchedCubie = (event.target as Element | null)?.closest<HTMLElement>('.cubie') ?? null;
      this.#start = point;
      this.#delta = { x: 0, y: 0 };
      this.#moved = false;
    } else if (this.#pointers.size === 2) {
      // Two fingers rotate the whole cube.
      this.#multiTouch = true;
      this.#start = this.#pointerCenter();
      this.#delta = { x: 0, y: 0 };
    }
  }

  #onPointerMove(event: PointerEvent): void {
    if (!this.#pointers.has(event.pointerId)) return;
    event.preventDefault();
    this.#pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.#multiTouch) {
      if (!this.#portrait) this.#dragTo(this.#pointerCenter(), true);
    } else {
      this.#dragTo({ x: event.clientX, y: event.clientY }, this.#rotateMode);
    }
  }

  #onPointerUp(event: PointerEvent): void {
    if (!this.#pointers.delete(event.pointerId)) return;
    if (this.#pointers.size > 0) return;

    if (this.#multiTouch) {
      this.#multiTouch = false;
      this.#commitRotation();
      return;
    }

    if (this.#rotateMode || this.#moved) {
      // A drag-to-rotate is one gesture long, as in the original.
      if (this.#rotateMode) this.toggleRotateMode();
      this.#moved = false;
      this.#commitRotation();
      return;
    }

    const cubie = this.#touchedCubie;
    this.#touchedCubie = null;
    if (!cubie || (!this.#delta.x && !this.#delta.y)) return;

    this.#tempXY = { x: this.#tempXY.x % 360, y: this.#tempXY.y % 360 };
    const m = swipeMovement({
      cubieClassName: cubie.className,
      deltaX: this.#delta.x,
      deltaY: this.#delta.y,
      rotationX: this.#tempXY.x,
    });
    if (m) this.move(m);
  }

  #dragTo(point: Point, rotate: boolean): void {
    this.#delta = { x: (point.x - this.#start.x) / DRAG_RATE, y: (point.y - this.#start.y) / DRAG_RATE };
    if (!rotate) return;

    this.#tempXY = { x: this.#cubeXY.x + this.#delta.x, y: this.#cubeXY.y - this.#delta.y };
    this.#moved = true;
    this.#applyRotation(this.#tempXY);
  }

  #commitRotation(): void {
    this.#cubeXY = { ...this.#tempXY };
  }

  #pointerCenter(): Point {
    const points = [...this.#pointers.values()];
    const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
    return { x: sum.x / points.length, y: sum.y / points.length };
  }

  #applyRotation(p: Point): void {
    this.#cube.style.transform = `rotateX(${p.y}deg) rotateY(${p.x}deg)`;
  }

  #setInitialColors(): void {
    for (const [face, color] of Object.entries(INIT_COLORS)) {
      this.#cube.querySelectorAll(`.${face} > div`).forEach((sticker) => sticker.classList.add(color));
    }
  }

  #finishMove(): void {
    const m = this.#movement;
    this.#moveToken++;
    this.#plane.className = '';
    if (m) {
      const cubies = Array.from(this.#plane.children) as HTMLElement[];
      const classes = reorganize(
        cubies.map((c) => c.className),
        m,
      );
      cubies.forEach((cubie, i) => {
        cubie.className = classes[i]!;
        const sticker = cubie.firstElementChild;
        if (!sticker) return;
        for (const rotation of textRotations(cubie.className, m)) {
          sticker.className = nextTextClass(stickerClass(sticker), rotation);
        }
      });
      this.#cube.append(...cubies);
    }
    this.#movement = null;
    this.#moving = false;
  }

  #startGyroscope(): void {
    if (this.#orientationListener || typeof DeviceOrientationEvent === 'undefined') return;
    const base = { x: -20, y: 50 };
    this.#orientationListener = (event) => {
      const tiltLR = base.x + Math.round((event.gamma ?? 0) * 1.4);
      const tiltFR = base.y - Math.round((event.beta ?? 0) * 1.4);
      this.#cube.style.transform = `rotateY(${tiltLR}deg) rotateX(${tiltFR}deg)`;
    };
    window.addEventListener('deviceorientation', this.#orientationListener);
  }

  #stopGyroscope(): void {
    if (!this.#orientationListener) return;
    window.removeEventListener('deviceorientation', this.#orientationListener);
    this.#orientationListener = null;
    this.#applyRotation(this.#cubeXY);
  }
}

// The sticker's colour comes first, then at most one text rotation class.
function stickerClass(sticker: Element): string {
  const classes = Array.from(sticker.classList);
  const color = classes.find((c) => !isTextClass(c)) ?? '';
  const text = classes.find(isTextClass);
  return text ? `${color} ${text}` : color;
}

export type { Direction, Movement };
