// A 3D Rubik's cube drawn with CSS transforms.
// Ported to TypeScript from HTML5 Rubik (rubik.js by @diervo,
// http://html5rubik.com/), which needed YUI 3 from yui.yahooapis.com, a CDN
// that no longer exists, so the cube could no longer load at all.
//
// The behaviour is kept as it was. YUI's gesture events are replaced by
// their nearest browser equivalents:
//   gesturemovestart/move/end (one finger or the mouse) -> pointer events
//   gesturestart/change/end (Safari two-finger gestures) -> two pointers down
//   Y.UA.mobile -> a touch-first device ("pointer: coarse")
//   Y.later -> setTimeout/setInterval, Node.transition -> CSS transition
// The cube's rules (logic.ts) and movement map (movements.ts) are unchanged.
import type { Movement } from './movements.ts';
import { MoveQueue } from './queue.ts';
import { isTextClass, nextTextClass, reorganize, swipeMovement, textRotations } from './logic.ts';

// Which colour each face starts with (matches classes in rubik.scss).
const INIT_CONFIG: Readonly<Record<string, string>> = {
  front: 'blue',
  back: 'green',
  up: 'red',
  down: 'white',
  left: 'orange',
  right: 'yellow',
};

interface Point {
  x: number;
  y: number;
}

export interface RubikOptions {
  container?: string;
  src?: string;
  controls?: string;
  messages?: string;
  solve?: string;
  undo?: string;
  redo?: string;
  position?: Point;
}

function isMobile(): boolean {
  return Boolean(window.matchMedia?.('(pointer: coarse)').matches);
}

// window.orientation is 0 on a phone held upright, undefined on desktops.
function windowOrientation(): number | undefined {
  return (window as unknown as { orientation?: number }).orientation;
}

function setStyles(element: HTMLElement | null, styles: Record<string, string>): void {
  if (!element) return;
  for (const [property, value] of Object.entries(styles)) element.style.setProperty(property, value);
}

export class Rubik {
  readonly #container: HTMLElement;
  readonly #cube: HTMLElement;
  readonly #plane: HTMLElement;
  readonly #controls: HTMLElement | null;
  readonly #rotation: HTMLElement | null;
  readonly #tutorial: HTMLElement | null;
  readonly #queue = new MoveQueue();
  readonly #mobile = isMobile();

  #cubeXY: Point;
  #tempXY: Point;
  #startX = 0;
  #startY = 0;
  #deltaX = 0;
  #deltaY = 0;
  #tempCubie: HTMLElement | null = null;
  #enableRotation = false;
  #gesture = false;
  #moved = false;
  #moving = false;
  #portrait = false;
  #expectingTransition = false;
  #movement: Movement | null = null;
  #rotationAttach: ((event: DeviceOrientationEvent) => void) | null = null;
  readonly #pointers = new Map<number, Point>();
  #multiTouch = false;

  constructor(cfg: RubikOptions = {}) {
    this.#container = document.querySelector<HTMLElement>(cfg.container ?? '#cube-container')!;
    this.#cube = document.querySelector<HTMLElement>(cfg.src ?? '#cube')!;
    if (!this.#container || !this.#cube) throw new Error('Rubik: cube elements not found');
    this.#plane = document.createElement('div');
    this.#plane.id = 'plane';
    this.#controls = document.querySelector(cfg.controls ?? '#cube-controls');
    this.#rotation = document.querySelector(cfg.controls ?? '#rotation');
    this.#tutorial = document.querySelector(cfg.messages ?? '#tutorial');
    this.#cube.append(this.#plane);
    this.#setScroll();

    this.#bind(cfg);

    this.#setInitialColors();
    const pos = cfg.position ?? { x: 30, y: -30 };
    this.#cube.style.transform = `rotateX(${pos.y}deg) rotateY(${pos.x}deg)`;
    this.#cubeXY = { ...pos };
    this.#tempXY = { ...pos };
  }

  get moving(): boolean {
    return this.#moving;
  }

  // The original _doMovement. Ignored while another turn is animating.
  // `fromQueue` turns (undo/redo) are not added to the history.
  move(m: Movement, fromQueue = false): boolean {
    this.#expectingTransition = true;
    if (this.#moving) return false;
    if (!fromQueue) this.#queue.add({ ...m });

    const list = Array.from(this.#cube.querySelectorAll<HTMLElement>(`.${m.face}${m.slice}`));
    this.#movement = m;
    this.#moving = true;
    this.#plane.replaceChildren(...list);
    this.#plane.classList.add('moving', `${m.slice}-${m.rotate}`);
    return true;
  }

  run(): void {
    this.#portrait = windowOrientation() === 0;
    if (this.#portrait) this.#initPortrait();
    else this.#initLandscape();
  }

  #bind(cfg: RubikOptions): void {
    this.#cube.addEventListener('transitionend', (evt) => this.#endTransition(evt));

    const container = this.#container;
    container.style.touchAction = 'none';
    container.addEventListener('pointerdown', (e) => this.#onPointerDown(e));
    container.addEventListener('pointermove', (e) => this.#onPointerMove(e));
    container.addEventListener('pointerup', (e) => this.#onPointerUp(e));
    container.addEventListener('pointercancel', (e) => this.#onPointerUp(e));

    // YUI's gesturemovestart fires on press, with the default prevented.
    const onPress = (selector: string, handler: () => void) => {
      document.querySelector(selector)?.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        handler();
      });
    };
    onPress(cfg.solve ?? '.solve', () => this.#solveFake());
    onPress(cfg.undo ?? '.undo', () => this.#undoMove());
    onPress(cfg.redo ?? '.redo', () => this.#redoMove());

    if (this.#mobile) {
      // Rotation with two fingers is on by default.
      this.#enableRotation = true;
    } else {
      this.#rotation?.addEventListener('click', () => this.#onRotationToggle());
      document.addEventListener('keypress', (e) => this.#keyPress(e));
    }

    window.addEventListener('orientationchange', () => this.#changeOrientation());
    document.body.addEventListener('pointerdown', () => this.#setScroll());
  }

  #keyPress(e: KeyboardEvent): void {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'r') this.#onRotationToggle();
  }

  #undoMove(): Movement | undefined {
    if (this.#moving) return undefined;
    const movement = this.#queue.undo();
    this.#expectingTransition = true;
    if (movement) this.move(movement, true);
    return movement;
  }

  #redoMove(): void {
    if (this.#moving) return;
    const movement = this.#queue.redo();
    this.#expectingTransition = true;
    if (movement) this.move(movement, true);
  }

  #solveFake(): void {
    const solving = setInterval(() => {
      const m = this.#undoMove();
      if (!m) clearInterval(solving);
    }, 350);
  }

  #changeOrientation(): void {
    this.#setScroll();
    this.#portrait = windowOrientation() === 0 ? this.#changeToPortrait() : this.#changeToLandscape();
  }

  // Desktop only: the next drag rotates the whole cube.
  #onRotationToggle(): void {
    const enabled = this.#enableRotation;
    this.#rotation?.classList.toggle('pcRotation', !enabled);
    this.#enableRotation = !enabled;
    this.#gesture = !enabled;
  }

  #setScroll(): void {
    setTimeout(() => window.scrollTo(0, 1), 1);
  }

  #setInitialColors(): void {
    for (const [face, color] of Object.entries(INIT_CONFIG)) {
      document.querySelectorAll(`.${face} > div`).forEach((el) => el.classList.add(color));
    }
  }

  #endTransition(evt: Event): void {
    if (!this.#expectingTransition) return;
    evt.stopPropagation();
    this.#plane.className = '';
    this.#reorganizeCubies();
    this.#reorientCubies();
    this.#detachToPlane();
    this.#moving = false;
    this.#expectingTransition = false;
  }

  // ---- pointers (YUI gesture events) ----

  #onPointerDown(evt: PointerEvent): void {
    evt.preventDefault();
    this.#pointers.set(evt.pointerId, { x: evt.clientX, y: evt.clientY });
    this.#container.setPointerCapture?.(evt.pointerId);
    if (this.#pointers.size === 1) {
      this.#onTouchCube(evt.target as Element | null, evt.clientX, evt.clientY);
    } else if (this.#pointers.size === 2) {
      this.#multiTouch = true;
      const c = this.#pointerCenter();
      this.#multiTouchStart(c.x, c.y);
    }
  }

  #onPointerMove(evt: PointerEvent): void {
    if (!this.#pointers.has(evt.pointerId)) return;
    evt.preventDefault();
    this.#pointers.set(evt.pointerId, { x: evt.clientX, y: evt.clientY });
    if (this.#multiTouch) {
      const c = this.#pointerCenter();
      this.#multiTouchMove(c.x, c.y);
    } else {
      this.#onMoveCube(evt.clientX, evt.clientY);
    }
  }

  #onPointerUp(evt: PointerEvent): void {
    if (!this.#pointers.delete(evt.pointerId) || this.#pointers.size > 0) return;
    if (this.#multiTouch) {
      this.#multiTouch = false;
      this.#multiTouchEnd();
    }
    this.#onEndCube();
  }

  #pointerCenter(): Point {
    const points = [...this.#pointers.values()];
    return {
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
    };
  }

  // ---- the original handlers ----

  // First finger or click on the cube: remember where.
  #onTouchCube(target: Element | null, x: number, y: number): void {
    this.#tempCubie = target?.closest<HTMLElement>('.cubie') ?? null;
    this.#startX = x;
    this.#startY = y;
    this.#deltaX = 0;
    this.#deltaY = 0;
  }

  // Mouse or finger moving: rotate the whole cube if a rotation gesture is on.
  #onMoveCube(clientX: number, clientY: number): void {
    const deltaX = (this.#deltaX = (clientX - this.#startX) / 1.2);
    const deltaY = (this.#deltaY = (clientY - this.#startY) / 1.2);
    const x = this.#cubeXY.x + deltaX;
    const y = this.#cubeXY.y - deltaY;
    if (this.#gesture) {
      this.#tempXY = { x, y };
      this.#moved = true;
      this.#cube.style.transform = `rotateX(${y}deg) rotateY(${x}deg)`;
    } else {
      this.#moved = false;
    }
  }

  // Release: turn the slice that was swiped, unless the cube was rotated.
  #onEndCube(): void {
    if (this.#gesture || this.#moved || !this.#tempCubie) {
      this.#gesture = false;
      this.#moved = false;
      if (!this.#mobile) {
        this.#onRotationToggle();
        this.#multiTouchEnd();
      }
      return;
    }
    if (!this.#deltaX && !this.#deltaY) return;
    this.#tempXY = { x: this.#tempXY.x % 360, y: this.#tempXY.y % 360 };
    this.#expectingTransition = true;
    const movement = swipeMovement({
      cubieClassName: this.#tempCubie.className,
      deltaX: this.#deltaX,
      deltaY: this.#deltaY,
      rotationX: this.#tempXY.x,
    });
    if (movement) this.move(movement);
  }

  #multiTouchStart(x: number, y: number): void {
    this.#startX = x;
    this.#startY = y;
    this.#gesture = true;
  }

  #multiTouchMove(x: number, y: number): void {
    if (this.#portrait || !this.#enableRotation) return;
    this.#onMoveCube(x, y);
  }

  #multiTouchEnd(): void {
    this.#gesture = false;
    this.#cubeXY = { x: this.#tempXY.x, y: this.#tempXY.y };
  }

  // ---- turning ----

  #detachToPlane(): void {
    this.#cube.append(...Array.from(this.#plane.children));
  }

  #reorganizeCubies(): void {
    const m = this.#movement;
    if (!m) return;
    const cubies = Array.from(this.#plane.children) as HTMLElement[];
    const classes = reorganize(
      cubies.map((c) => c.className),
      m,
    );
    cubies.forEach((cubie, i) => {
      cubie.className = classes[i]!;
    });
  }

  #reorientCubies(): void {
    const m = this.#movement;
    if (!m) return;
    for (const cubie of Array.from(this.#plane.children)) {
      const sticker = cubie.firstElementChild;
      if (!sticker) continue;
      for (const rotation of textRotations(cubie.className, m)) {
        sticker.className = nextTextClass(stickerClass(sticker), rotation);
      }
    }
  }

  // ---- phone held upright: gyroscope rotation ----

  #startRotationMode(): void {
    if (typeof DeviceOrientationEvent === 'undefined') return;
    this.#tempXY = { x: -20, y: 50 };
    this.#rotationAttach = (evt) => {
      const tiltLR = this.#tempXY.x + Math.round((evt.gamma ?? 0) * 1.4);
      const tiltFR = this.#tempXY.y - Math.round((evt.beta ?? 0) * 1.4);
      this.#cube.style.transform = `rotateY(${tiltLR}deg) rotateX(${tiltFR}deg)`;
    };
    window.addEventListener('deviceorientation', this.#rotationAttach, false);
  }

  #endRotationMode(): void {
    if (this.#rotationAttach) window.removeEventListener('deviceorientation', this.#rotationAttach);
  }

  // The original also faded in a #tutorial element in these four methods.
  // The page has none, so that step (which threw in the original) is skipped.
  #initPortrait(): void {
    this.#startRotationMode();
    setStyles(this.#cube, { zoom: '1.20', margin: '80px 180px', display: 'block' });
  }

  #changeToPortrait(): boolean {
    this.#startRotationMode();
    setStyles(this.#controls, { display: 'none' });
    setStyles(this.#cube, { zoom: '1.20', margin: '80px 180px', display: 'block' });
    return true;
  }

  #initLandscape(): void {
    setStyles(this.#cube, { opacity: '1' });
    setStyles(this.#controls, { display: 'block', opacity: '1' });
  }

  #changeToLandscape(): boolean {
    this.#endRotationMode();
    setStyles(this.#cube, { zoom: '0.85', margin: '40px 110px' });
    setStyles(this.#controls, { display: 'block', opacity: '1' });
    return false;
  }
}

// The sticker's colour comes first, then at most one text rotation class.
function stickerClass(sticker: Element): string {
  const classes = Array.from(sticker.classList);
  const color = classes.find((c) => !isTextClass(c)) ?? '';
  const text = classes.find(isTextClass);
  return text ? `${color} ${text}` : color;
}
