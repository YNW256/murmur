/**
 * 一长串活分到几帧里做，每帧只做几毫秒，画面就不会停住。
 * 活写成 generator，做完一小段就 yield 一下；赶时间就用 drain 一口气做完，结果是一样的。
 */
export const drain = <V>(steps: Generator<unknown, V>): V => {
  for (;;) {
    const q = steps.next();
    if (q.done) return q.value;
  }
};
/** 每帧花在这上面的时间，毫秒 */
const EACH = 8;
/** 谁管着一帧里的时间，见 engine/stage.ts */
type Clock = { enter(t: number): void; until(most: number): number };

/** 同一时间只做一串，后来的顶掉前面的。等它的人（then）一帧一个地叫 */
export class Slices {
  constructor(private clock: Clock) {}
  private steps?: Generator<void, unknown>;
  private each = EACH;
  private waits: (() => void)[] = [];
  private raf = 0;
  /** 还有没做完的，或者有人在等 */
  get busy() {
    return !!this.steps || this.waits.length > 0;
  }
  get working() {
    return !!this.steps;
  }
  /** each 是每帧最多花多少毫秒：台上正演着的时候要少占一点 */
  start(steps: Generator<void, unknown>, each = EACH) {
    this.steps = steps;
    this.each = each;
    this.wake();
  }
  /** 正做着的不做了 */
  stop() {
    this.steps = undefined;
  }
  /** 做完以后再做 f。没有活在做，就是下一帧 */
  then(f: () => void) {
    this.waits.push(f);
    this.wake();
  }
  private wake() {
    this.raf ||= requestAnimationFrame((t) => this.tick(t));
  }
  private tick(t: number) {
    this.raf = 0;
    this.clock.enter(t);
    const until = this.clock.until(this.each);
    const { steps } = this;
    if (steps) {
      /* 出了错就算做完：等它的人自己会从头算，不能一直等下去 */
      let done = true;
      try {
        do done = !!steps.next().done;
        while (!done && performance.now() < until);
      } finally {
        if (done && this.steps === steps) this.steps = undefined;
        if (this.busy) this.wake();
      }
      return;
    }
    if (this.waits.length > 1) this.wake();
    this.waits.shift()?.();
  }
}
