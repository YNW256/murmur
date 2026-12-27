/** 动画的底子：弹簧、补间，共用一个时钟；没有东西在动时时钟会停。 */
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
type Tick = (dt: number, now: number) => boolean; // 返回 false 就是停下来了
const running = new Set<Tick>();
let raf = 0,
  last = 0;
const beat = (now: number) => {
  const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
  last = now;
  for (const t of [...running]) if (!t(dt, now)) running.delete(t);
  raf = running.size ? requestAnimationFrame(beat) : 0;
};
export const run = (t: Tick) => {
  running.add(t);
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(beat);
  }
};
export const halt = (t: Tick) => running.delete(t);

/** 会被打断、能带着速度接着走的弹簧 */
export class Spring {
  v = 0;
  goal: number;
  private tick: Tick;
  constructor(
    public x: number,
    private fn: (x: number) => void,
    private k = 230,
    private c = 25,
  ) {
    this.goal = x;
    this.tick = (dt) => {
      for (let n = Math.ceil(dt / 0.006), h = dt / n; n--;) {
        this.v += (this.k * (this.goal - this.x) - this.c * this.v) * h;
        this.x += this.v * h;
      }
      const still = Math.abs(this.goal - this.x) < 0.05 && Math.abs(this.v) < 0.6;
      if (still) {
        this.x = this.goal;
        this.v = 0;
      }
      this.fn(this.x);
      return !still;
    };
  }
  to(goal: number, v = this.v) {
    this.goal = goal;
    this.v = v;
    if (calm) return this.set(goal);
    if (goal !== this.x || v) run(this.tick);
  }
  set(x: number) {
    this.x = this.goal = x;
    this.v = 0;
    halt(this.tick);
    this.fn(x);
  }
  feel(k: number, c: number) {
    this.k = k;
    this.c = c;
    return this;
  }
}
/** 从 0 走到 1。返回一个可以中途停掉的函数 */
export const tween = (ms: number, fn: (t: number) => void, done?: () => void) => {
  if (calm || ms <= 0) {
    fn(1);
    done?.();
    return () => {};
  }
  let s = 0;
  const t: Tick = (dt) => {
    s = Math.min(1, s + (dt * 1000) / ms);
    fn(s);
    if (s >= 1) done?.();
    return s < 1;
  };
  run(t);
  return () => {
    halt(t);
  };
};
export const outCubic = (t: number) => 1 - (1 - t) ** 3,
  inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const outBack = (t: number, s = 1.5) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;

/** 把弹簧算成 CSS 的 linear()，给 CSS 过渡和 element.animate 用 */
const curve = (k: number, c: number) => {
  let x = 0,
    v = 0,
    t = 0,
    quiet = 0;
  const pts: number[] = [0],
    h = 1 / 960;
  while (quiet < 0.03 && t < 1.6) {
    v += (k * (1 - x) - c * v) * h;
    x += v * h;
    t += h;
    quiet = Math.abs(1 - x) < 0.0015 ? quiet + h : 0;
    if (Math.round(t * 960) % 12 === 0) pts.push(x);
  }
  pts[pts.length - 1] = 1;
  return { css: `linear(${pts.map((n) => +n.toFixed(3)).join(",")})`, ms: Math.round(t * 1000) };
};
export const EASE = { pop: curve(420, 21), soft: curve(260, 26), calm: curve(170, 25) };
for (const [n, e] of Object.entries(EASE)) {
  document.documentElement.style.setProperty("--" + n, e.css);
  document.documentElement.style.setProperty("--" + n + "-t", e.ms + "ms");
}
/** 元素动画。spring 选上面三条之一 */
export const play = (
  el: Element,
  from: Keyframe,
  to: Keyframe = {},
  spring: keyof typeof EASE = "pop",
  delay = 0,
) => {
  if (calm) return;
  /* 没说停在哪的，就回到原位 */
  const rest: Keyframe = { opacity: 1, scale: 1, rotate: "0deg", translate: "0 0" },
    end = Object.fromEntries(Object.keys(from).map((k) => [k, to[k] ?? rest[k]])) as Keyframe;
  return el.animate([from, end], {
    duration: EASE[spring].ms,
    easing: EASE[spring].css,
    delay,
    fill: "backwards",
  });
};
