import * as T from "three";
import type { Stage } from "./stage";
import { PLOT } from "./plot";

type Pose = { x: number; y: number; z: number; dist: number; yaw: number; pitch: number };
/** 画面里能用的一块：从镜头的中心往四边各有多少像素 */
export type Box = { left: number; right: number; top: number; bottom: number };
const clamp = T.MathUtils.clamp;
/** 两指拧过这么多才开始转，弧度：拖着走的时候手指难免歪一点，不能跟着晃 */
const TWIST = 0.13;
/** 滚动停了这么久才算另起一串，毫秒 */
const PAUSE = 180,
  /** 捏完以后，夹带的滑动最多不理这么久，毫秒 */ TAIL = 450;

/** 单指（按住拖）平移，双指滑动旋转，双指捏合缩放。画面始终跟着手指走。
 *  触控板上按住 Shift 双指滑也是平移。鼠标：左键拖平移，右键拖或按住空格拖旋转。触屏：一指平移，两指旋转加缩放。 */
export class Lens {
  private goal: Pose = { x: 0, y: 0.05, z: 0, dist: 3, yaw: 0.4, pitch: 0.7 };
  private now: Pose = { ...this.goal };
  private probe: T.PerspectiveCamera;
  private ray = new T.Raycaster();
  private ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private raf = 0;
  private last = 0;
  private fingers = new Map<number, { x: number; y: number }>();
  private grab?: T.Vector3;
  /** 两根手指：中间那一点、隔多远、连线朝哪 */ private pair?: { x: number; y: number; d: number; a: number };
  /** 这一下两指是并着拖（转着看），还是捏着、拧着（拉近、推远、转、带着走）。动开了才定，定了就不变 */
  private feel?: { x: number; y: number; d: number; a: number; on: boolean; spun: boolean };
  private turn = false;
  /** 一根手指在转镜头，见 spin；slack 是还要挪出多少像素才算数 */ private lone = false;
  private slack = 0;
  space = false;
  private glide = new T.Vector2();
  private movedAt = 0;
  private calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** 用过哪些手势，提示据此消失 */
  onUse?: (what: "pan" | "turn" | "tilt" | "zoom") => void;
  /** 滚轮从哪来的：鼠标一格一格，拿来缩放；触控板是连着的，拿来旋转。换了设备会叫 onDevice */
  device: "pad" | "mouse" = /Mac/.test(navigator.platform) ? "pad" : "mouse";
  onDevice?: () => void;
  /** 自己指定，就不猜了 */ fixed?: "pad" | "mouse";
  private rolledAt = 0;
  /** 滑到一半按下去了、开始捏了：剩下的惯性到这一刻之前都不算数。断过一下就重新算 */ private spent = 0;
  /** 苹果浏览器正在捏 */ private pinching = false;
  /** 真有触控板：见过连着的滚动。苹果电脑还没滚过就先当有，可也许手里是鼠标 */ private padded = false;
  /** 这一串双指滑，横竖各走了多少：明显是横着转的，就不让它跟着上下晃 */ private swipe = { x: 0, y: 0 };
  /** 镜头每动一下 */
  onMove?: () => void;
  /** 镜头停下来 */
  onRest?: () => void;
  /** 轻点一下（没有拖动） */
  onTap?: (x: number, y: number) => void;
  private press?: { x: number; y: number; t: number };
  /** 大草地：能走多远、地有多高 */
  wide?: { reach: number; height(x: number, z: number): number };
  /** 大草地上镜头最低离地多高：在草尖上面，不钻进草里 */ least = () => 0.12;
  /** 这一点在不在房子、大石头里面：镜头不钻进去，墙是没有里子的 */
  solid?: (x: number, y: number, z: number) => boolean;
  /** 为了不钻进去，现在比该在的地方远了（近了）多少米 */ private slide = 0;
  /** 按下时先问一遍，谁返回 true 就归谁管：画笔、球 */
  readonly claims: ((e: PointerEvent) => boolean)[] = [];
  /** 按着空格拖是平移还是旋转。画画的时候左键归笔，空格就用来平移 */
  spacePans = false;

  /** 换景还在后台备着：先记着要去哪，开场了再动身 */
  private later?: { go(): void; eye?: T.Vector3 };
  /** 开场以后镜头会到哪。还不知道就是眼前这里 */
  get heading() {
    return this.later?.eye ?? this.stage.camera.position;
  }
  private waiting = false;
  /** 正按时间走过去：从哪出发，走了几成，一共多少毫秒。平常是追着目标走，一两百毫秒就到 */
  private trip?: { from: Pose; t: number; ms: number };
  /** 到这一刻之前要去别处，都慢慢走 */ private slowly = 0;

  constructor(private stage: Stage) {
    this.probe = stage.camera.clone();
    const c = stage.canvas;
    c.style.cursor = "grab";
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener("wheel", (e) => this.wheel(e), { passive: false });
    c.addEventListener("pointerdown", (e) => this.down(e));
    c.addEventListener("pointermove", (e) => this.move(e));
    for (const n of ["pointerup", "pointercancel"] as const) c.addEventListener(n, (e) => this.up(e));
    /* 中键拿来平移，不要浏览器自己的滚屏 */
    c.addEventListener("mousedown", (e) => e.button === 1 && e.preventDefault());
    let start = 1;
    c.addEventListener("gesturestart", (e) => {
      e.preventDefault();
      start = this.goal.dist;
      this.pinching = this.padded = true;
    });
    c.addEventListener("gestureend", (e) => {
      e.preventDefault();
      this.pinching = false;
      this.spent = e.timeStamp + TAIL;
    });
    c.addEventListener("gesturechange", (e) => {
      e.preventDefault();
      this.zoomTo(start / e.scale, e.clientX, e.clientY);
    });
    addEventListener("keydown", (e) => {
      if (e.code === "Space" && !(e.target as Element).matches?.("input,button")) {
        e.preventDefault();
        this.space = true;
      }
    });
    addEventListener("keyup", (e) => {
      if (e.code === "Space") this.space = false;
    });
    addEventListener("blur", () => {
      this.space = false;
    });
  }
  /** 台上要换一处景了，还没备好：镜头先不动，要去哪记着。on 是 false 就算了，马上去 */
  wait(on: boolean) {
    this.waiting = on;
    if (on) return;
    const { later } = this;
    this.later = undefined;
    later?.go();
  }
  /** 开场了：这么多毫秒里走到新的地方，和别的一起到 */
  depart(ms: number) {
    this.slowly = performance.now() + ms;
    this.wait(false);
  }
  /** 目标换了：跳过去，慢慢走过去，或者平常那样追过去 */
  private head(jump: boolean) {
    this.glide.set(0, 0);
    this.trip = undefined;
    if (jump || this.calm) return this.snap();
    const ms = this.slowly - performance.now();
    if (ms > 250) this.trip = { from: { ...this.now }, t: 0, ms };
    this.wake();
  }
  /** 他自己伸手了：记着的不去了，正走着的停在眼前，从这里接着听手的 */
  private yield() {
    this.later = undefined;
    if (!this.trip) return;
    this.trip = undefined;
    this.goal = { ...this.now };
    this.slowly = 0;
  }
  look(position: number[], target: number[], jump = false) {
    if (this.waiting && !jump) {
      this.later = { go: () => this.look(position, target), eye: new T.Vector3().fromArray(position) };
      return;
    }
    const d = new T.Vector3().fromArray(position).sub(new T.Vector3().fromArray(target)),
      dist = d.length();
    let yaw = Math.atan2(d.x, d.z);
    yaw += Math.round((this.now.yaw - yaw) / (Math.PI * 2)) * Math.PI * 2;
    this.goal = { x: target[0], y: target[1], z: target[2], dist, yaw, pitch: Math.asin(d.y / dist) };
    this.head(jump);
  }
  /** 现在这个镜头：从哪看、看着哪。原样交给 look 就回到这里 */
  get view(): [number[], number[]] {
    const { x, y, z, dist, yaw, pitch } = this.goal,
      h = Math.cos(pitch) * dist,
      r = (v: number) => Math.round(v * 1000) / 1000;
    return [
      [r(x + Math.sin(yaw) * h), r(y + Math.sin(pitch) * dist), r(z + Math.cos(yaw) * h)],
      [r(x), r(y), r(z)],
    ];
  }
  /** 低头多少、绕到哪边，弧度 */
  get pitch() {
    return this.goal.pitch;
  }
  get yaw() {
    return this.goal.yaw;
  }
  /** 低头看：太平、太近时抬高、退远一点，画在地上的东西才看得见。本来就看得清就不动 */
  overlook(pitch: number, dist: number) {
    const g = this.goal;
    if (g.pitch >= pitch - 0.08 && g.dist >= dist * 0.8) return false;
    this.trip = undefined;
    g.pitch = Math.max(g.pitch, pitch);
    g.dist = Math.max(g.dist, dist);
    g.y = Math.min(g.y, 0.05);
    this.glide.set(0, 0);
    if (this.calm) this.snap();
    else this.wake();
    return true;
  }
  /** 这些点有一部分露在 box 外面：刚好挪到露得全，不多动。都看得见就不动 */
  reveal(points: T.Vector3[], box: Box, pad = 16) {
    const g: Pose = { ...this.goal },
      px = this.stage.high / 2 / Math.tan(T.MathUtils.degToRad(this.stage.camera.fov / 2)),
      s = this.span(points, g),
      k = Math.max(
        1,
        (s.right - s.left + 2 * pad) / (box.left + box.right),
        (s.bottom - s.top + 2 * pad) / (box.top + box.bottom),
      );
    let moved = k > 1.02;
    if (moved) g.dist = Math.min(this.most, g.dist * k);
    for (let i = 0; i < 5; i++) {
      const q = this.span(points, g),
        over = (lo: number, hi: number, a: number, b: number) =>
          hi > b - pad ? hi - b + pad : lo < pad - a ? lo + a - pad : 0,
        dx = over(q.left, q.right, box.left, box.right),
        dy = over(q.top, q.bottom, box.top, box.bottom),
        m = g.dist / px,
        z = (dy * m) / Math.max(0.3, Math.sin(g.pitch));
      if (Math.abs(dx) + Math.abs(dy) < 1) break;
      moved = true;
      g.x += Math.cos(g.yaw) * dx * m + Math.sin(g.yaw) * z;
      g.z += -Math.sin(g.yaw) * dx * m + Math.cos(g.yaw) * z;
    }
    if (!moved) return false;
    this.trip = undefined;
    this.goal = g;
    this.glide.set(0, 0);
    if (this.calm) this.snap();
    else this.wake();
    return true;
  }
  /** 这些点落在画面哪里：从镜头的中心量，往右、往下是正的，像素 */
  private span(points: T.Vector3[], pose: Pose) {
    this.place(this.probe, pose);
    const px = this.stage.high / 2 / Math.tan(T.MathUtils.degToRad(this.stage.camera.fov / 2)),
      q = new T.Vector3(),
      s = { left: 1e9, right: -1e9, top: 1e9, bottom: -1e9 };
    for (const p of points) {
      q.copy(p).applyMatrix4(this.probe.matrixWorldInverse);
      const k = px / Math.max(0.05, -q.z);
      s.left = Math.min(s.left, q.x * k);
      s.right = Math.max(s.right, q.x * k);
      s.top = Math.min(s.top, -q.y * k);
      s.bottom = Math.max(s.bottom, -q.y * k);
    }
    return s;
  }
  /** 镜头停下来以后，这些点是不是全在 box 里。box 是从镜头的中心往四边各有多少像素 */
  sees(points: T.Vector3[], box: Box, spare = 0) {
    const s = this.span(points, this.goal);
    return (
      -s.left <= box.left - spare &&
      s.right <= box.right - spare &&
      -s.top <= box.top - spare &&
      s.bottom <= box.bottom - spare
    );
  }
  /**
   * 挪过去、退到刚好把这些点框进 box。from 是从哪个方向看，不给就还是现在的方向；
   * near 是最近凑到多近，米
   */
  frame(
    points: T.Vector3[],
    box: Box,
    near: number,
    from: { yaw?: number; pitch?: number } = {},
    jump = false,
  ) {
    if (this.waiting && !jump) {
      this.later = { go: () => this.frame(points, box, near, from) };
      return;
    }
    const mid = new T.Box3().setFromPoints(points).getCenter(new T.Vector3()),
      g: Pose = { ...this.goal, ...from, x: mid.x, z: mid.z, dist: near },
      px = this.stage.high / 2 / Math.tan(T.MathUtils.degToRad(this.stage.camera.fov / 2));
    g.y = mid.y - (this.wide?.height(g.x, g.z) ?? 0);
    /* 先看差多少，再退、再挪，几遍就准了 */
    for (let i = 0; i < 14; i++) {
      const s = this.span(points, g),
        k = Math.max(
          (s.right - s.left) / (box.left + box.right),
          (s.bottom - s.top) / (box.top + box.bottom),
        );
      g.dist = clamp(g.dist * k, near, this.most);
      const m = g.dist / px,
        dx = ((s.left + s.right - box.right + box.left) / 2) * m,
        dy = ((s.top + s.bottom - box.bottom + box.top) / 2) * m;
      g.x += Math.cos(g.yaw) * dx;
      g.z -= Math.sin(g.yaw) * dx;
      g.y -= dy / Math.cos(g.pitch);
    }
    /* 转镜头是绕着看的那一点转的，让它落在地面附近，不要悬在半空 */
    const back = g.y - clamp(g.y, 0, 0.4),
      far = back / Math.tan(Math.max(0.12, g.pitch));
    const up = () => this.wide?.height(g.x, g.z) ?? 0,
      was = up();
    g.x -= Math.sin(g.yaw) * far;
    g.z -= Math.cos(g.yaw) * far;
    g.y += was - up() - back;
    g.dist += back / Math.sin(Math.max(0.12, g.pitch));
    g.yaw += Math.round((this.now.yaw - g.yaw) / (Math.PI * 2)) * Math.PI * 2;
    this.goal = g;
    this.head(jump);
  }
  /** 最远能退到哪。画面窄（手机竖着拿）就要退得更远，才装得下整块地 */
  private get most() {
    if (this.wide) return this.wide.reach * 1.1;
    const { wide, high } = this.stage;
    return 11 * clamp((1.5 * high) / Math.max(1, wide), 1, 2.4);
  }
  /** 镜头正看着地上的哪里 */
  get spot() {
    return { x: this.now.x, z: this.now.z, dist: this.now.dist };
  }
  /** 正看着的那一点 */
  aim(to: T.Vector3) {
    const { x, y, z } = this.now;
    return to.set(x, (this.wide?.height(x, z) ?? 0) + y, z);
  }
  /** 镜头前面 far 米的地方；看得近就是正看着的那一点 */
  ahead(far: number) {
    const n = this.now,
      k = Math.max(0, far - Math.cos(n.pitch) * n.dist * 0.6) * Math.cos(n.pitch);
    return { x: n.x - Math.sin(n.yaw) * k, z: n.z - Math.cos(n.yaw) * k };
  }
  private snap() {
    this.now = { ...this.goal };
    this.slide = this.clear(this.now);
    this.place(this.stage.camera, this.now, this.slide);
    this.stage.requestRender();
  }
  /** 顺着视线挪多少米才不在墙里：往外还是往里，哪边近走哪边 */
  private clear(p: Pose) {
    if (!this.solid) return 0;
    const flat = Math.cos(p.pitch),
      y = (this.wide?.height(p.x, p.z) ?? 0) + p.y,
      at = (d: number) =>
        this.solid!(
          p.x + Math.sin(p.yaw) * flat * d,
          y + Math.sin(p.pitch) * d,
          p.z + Math.cos(p.yaw) * flat * d,
        );
    if (!at(p.dist)) return 0;
    for (let k = 0.04; k < 8; k += 0.04) {
      if (!at(p.dist + k)) return k;
      if (p.dist - k > 0.4 && !at(p.dist - k)) return -k;
    }
    return 0;
  }
  private place(cam: T.PerspectiveCamera, p: Pose, slide = 0) {
    const dist = p.dist + slide,
      h = Math.cos(p.pitch) * dist;
    const up = this.wide?.height(p.x, p.z) ?? 0,
      X = p.x + Math.sin(p.yaw) * h,
      Z = p.z + Math.cos(p.yaw) * h,
      least = this.wide ? this.wide.height(X, Z) + this.least() : -9; /* 镜头不钻进坡里 */
    cam.position.set(X, Math.max(least, up + p.y + Math.sin(p.pitch) * dist), Z);
    cam.lookAt(p.x, up + p.y, p.z);
    cam.updateMatrixWorld();
  }
  /** 目标镜头下，屏幕这一点压着地面的哪里；太靠近地平线时返回空 */
  private under(x: number, y: number) {
    const s = this.stage.camera,
      r = this.stage.box;
    this.probe.projectionMatrix.copy(s.projectionMatrix);
    this.probe.projectionMatrixInverse.copy(s.projectionMatrixInverse);
    this.place(this.probe, this.goal, this.clear(this.goal));
    this.ray.setFromCamera(
      new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2),
      this.probe,
    );
    if (this.ray.ray.direction.y > -0.06) return undefined;
    this.ground.constant = 0;
    let q = this.ray.ray.intersectPlane(this.ground, new T.Vector3());
    if (this.wide && q)
      for (let i = 0; i < 4 && q; i++) {
        this.ground.constant = -this.wide.height(q.x, q.z);
        q = this.ray.ray.intersectPlane(this.ground, new T.Vector3());
      }
    return q ?? undefined;
  }
  private shift(dx: number, dz: number) {
    if (this.wide) {
      let x = this.goal.x + dx,
        z = this.goal.z + dz;
      const l = Math.hypot(x, z),
        m = this.wide.reach - 4;
      if (l > m) {
        x *= m / l;
        z *= m / l;
      }
      this.goal.x = x;
      this.goal.z = z;
      return;
    }
    this.goal.x = clamp(this.goal.x + dx, -PLOT.width / 2, PLOT.width / 2);
    this.goal.z = clamp(this.goal.z + dz, -PLOT.depth / 2, PLOT.depth / 2);
  }
  private rotate(dx: number, dy: number) {
    this.yield();
    const g = this.goal;
    g.yaw -= dx;
    g.pitch = clamp(g.pitch + dy, Math.asin(clamp((0.06 - g.y) / g.dist, -1, 1)), 1.5);
    this.onUse?.(this.lone ? "tilt" : "turn");
    this.wake();
  }
  private zoomTo(dist: number, x: number, y: number, used: "pan" | "zoom" = "zoom") {
    this.yield();
    const a = this.under(x, y),
      was = this.goal.dist;
    this.goal.dist = clamp(dist, 0.4, this.most);
    this.goal.pitch = Math.max(
      this.goal.pitch,
      Math.asin(clamp((0.06 - this.goal.y) / this.goal.dist, -1, 1)),
    );
    /* 放大到墙跟前就到头了：再捏也不攒着，不然往回放的时候要先空捏半天 */
    if (this.goal.dist < was)
      this.goal.dist = Math.min(was, this.goal.dist + Math.max(0, this.clear(this.goal)));
    const b = a && this.under(x, y);
    if (a && b) this.shift(a.x - b.x, a.z - b.z);
    this.onUse?.(used);
    this.wake();
  }
  /** 走到屏幕上这一点跟前 */
  walk(x: number, y: number) {
    this.yield();
    const p = this.under(x, y);
    if (!p) return false;
    this.glide.set(0, 0);
    this.shift(p.x - this.goal.x, p.z - this.goal.z);
    if (this.goal.dist > 2.2) this.goal.dist = Math.max(2.2, this.goal.dist * 0.62);
    this.wake();
    return true;
  }
  /** 一格一格的是鼠标：每格正好 120。苹果触控板的这个数永远是位移的 3 倍，凑巧整除也认得出来 */
  private guess(e: WheelEvent) {
    const w = (e as unknown as { wheelDeltaY?: number }).wheelDeltaY ?? 0,
      notch =
        e.deltaMode === 1 || (w !== 0 && w % 120 === 0 && !(e.deltaX && !e.shiftKey) && w !== -3 * e.deltaY),
      fresh = e.timeStamp - this.rolledAt > PAUSE;
    this.rolledAt = e.timeStamp;
    /* 一连串滚动里只在开头认一次，免得滚到一半从缩放变成旋转 */
    const is = this.fixed ?? (fresh ? (notch ? "mouse" : "pad") : this.device);
    this.padded ||= !notch;
    if (is === this.device) return;
    this.device = is;
    this.onDevice?.();
  }
  private wheel(e: WheelEvent) {
    e.preventDefault();
    const k = e.deltaMode === 1 ? 16 : 1,
      pinch = e.ctrlKey || e.metaKey,
      fresh = e.timeStamp - this.rolledAt > PAUSE;
    if (pinch) {
      /* 捏的时候手指总会带着横走一点，松手还有惯性：都不算转 */
      this.spent = e.timeStamp + TAIL;
      this.rolledAt = e.timeStamp;
    } else {
      this.guess(e);
      if (fresh) this.spent = 0;
      if (this.device === "pad" && (e.timeStamp < this.spent || this.pinching || this.fingers.size)) return;
      if (fresh) this.swipe = { x: 0, y: 0 };
    }
    if (!pinch && this.device === "mouse") {
      /* 按着 Shift 滚是左右转；平时滚一格拉近、推远一成多 */
      if (e.shiftKey) return this.rotate(-(e.deltaX || e.deltaY) * k * 0.0032, 0);
      const w = (e as unknown as { wheelDeltaY?: number }).wheelDeltaY,
        /* 火狐按行算，一格三行 */ n = clamp(
          e.deltaMode === 1 ? e.deltaY / 3 : w ? -w / 120 : e.deltaY / 100,
          -3,
          3,
        );
      return this.zoomTo(this.goal.dist * 1.13 ** n, e.clientX, e.clientY);
    }
    if (pinch)
      this.zoomTo(this.goal.dist * Math.exp(clamp(e.deltaY * k, -60, 60) * 0.011), e.clientX, e.clientY);
    else if (e.shiftKey) this.slideBy(-e.deltaX * k, -e.deltaY * k);
    else {
      const { swipe: s } = this;
      s.x += Math.abs(e.deltaX);
      s.y += Math.abs(e.deltaY);
      /* 手指走不了笔直：副的那个方向不到主的三成，就几乎不算；到了六成，照实算 */
      const keep = (mine: number, other: number) =>
        mine >= other ? 1 : 0.12 + 0.88 * T.MathUtils.smoothstep(mine / other, 0.25, 0.6);
      this.rotate(-e.deltaX * k * 0.0042 * keep(s.x, s.y), -e.deltaY * k * 0.0042 * keep(s.y, s.x));
    }
  }
  /** 照屏幕上的位移挪这么多像素 */
  private slideBy(dx: number, dy: number) {
    this.yield();
    const u =
        (2 * this.goal.dist * Math.tan(T.MathUtils.degToRad(this.stage.camera.fov / 2))) / this.stage.high,
      s = Math.sin(this.goal.yaw),
      c = Math.cos(this.goal.yaw);
    this.shift((-dx * c - dy * s) * u, (dx * s - dy * c) * u);
    this.onUse?.("pan");
    this.wake();
  }
  private down(e: PointerEvent) {
    /* 中键：手里拿着画笔、摆件时也能平移 */
    if (e.button === 1) return this.hold(e);
    if (!this.fingers.size && this.claims.some((f) => f(e))) return;
    this.hold(e);
  }
  /** 一根手指拿来转镜头：左右转，上下是俯仰。slack 是先挪出多少像素才算数 */
  spin(e: PointerEvent, slack = 0) {
    this.hold(e);
    this.turn = true;
    this.lone = true;
    this.grab = undefined;
    this.slack = slack;
  }
  /** 别人手里的一根手指交给镜头 */
  adopt(e: PointerEvent) {
    this.hold(e);
  }
  private hold(e: PointerEvent) {
    this.yield();
    this.stage.canvas.setPointerCapture(e.pointerId);
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.press =
      this.fingers.size === 1 && e.button === 0
        ? { x: e.clientX, y: e.clientY, t: performance.now() }
        : undefined;
    this.glide.set(0, 0);
    this.slack = 0;
    this.lone = false;
    this.feel = undefined;
    /* 两指一落下就记住是怎么放的：两根手指的移动一先一后报上来，等动了再记，就少算了头一步 */
    this.pair = this.fingers.size >= 2 ? this.pairNow() : undefined;
    this.spent = Infinity;
    /*
     * 触控板上一指按住、另一指拖着走，苹果会报成右键。触控板转镜头是双指滑，用不着右键，所以这样拖就是平移；
     * 鼠标的右键照旧是转
     */
    this.turn =
      (e.button === 2 && !(this.device === "pad" && this.padded)) || (this.space && !this.spacePans);
    this.grab = this.fingers.size === 1 && !this.turn ? this.under(e.clientX, e.clientY) : undefined;
    this.stage.canvas.style.cursor = this.turn ? "move" : "grabbing";
  }
  /** 两根手指：中点在哪，隔多远，朝哪个方向 */
  private pairNow() {
    const [a, b] = [...this.fingers.values()];
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)),
      a: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }
  private move(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    if (this.fingers.size >= 2) {
      const p = this.pairNow();
      if (this.pair) this.two(this.pair, p);
      this.pair = p;
      return;
    }
    if (!dx && !dy) return;
    if (this.turn) {
      if (this.slack) {
        const { press: p } = this;
        if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) > this.slack) this.slack = 0;
        return;
      }
      return this.rotate(dx * 0.006, dy * 0.006);
    }
    const x0 = this.goal.x,
      z0 = this.goal.z,
      hit = this.grab && this.under(e.clientX, e.clientY);
    if (this.grab && hit) this.shift(this.grab.x - hit.x, this.grab.z - hit.z);
    else {
      /* 按在天空上：没有可抓的地面，按屏幕比例挪 */
      this.slideBy(dx, dy);
      this.grab = undefined;
    }
    const t = performance.now(),
      dt = Math.max(8, t - this.movedAt) / 1000;
    this.glide.lerp(new T.Vector2((this.goal.x - x0) / dt, (this.goal.z - z0) / dt), 0.35);
    this.movedAt = t;
    this.now.x = this.goal.x;
    this.now.z = this.goal.z;
    this.onUse?.("pan");
    this.wake();
  }
  /** 两根手指捏住地面：拖着走是平移，扭是转，捏是远近，三样一起来。指头底下的那两点一直跟着手指 */
  private two(o: NonNullable<Lens["pair"]>, p: NonNullable<Lens["pair"]>) {
    const f = (this.feel ??= { ...o, on: false, spun: false }),
      turn = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b)),
      side = Math.hypot(p.x - f.x, p.y - f.y),
      pull = Math.abs(p.d - f.d),
      bent = turn(p.a, f.a);
    if (!f.on) {
      if (Math.max(side, pull, Math.abs(bent) * f.d * 0.5) < 6) return;
      f.on = true;
      /* 定下来之前走的那一小段也算上，不然会顿一下 */
      o = f;
    }
    const at = this.under(o.x, o.y);
    if (f.spun) this.goal.yaw += turn(p.a, o.a);
    else if (Math.abs(bent) > TWIST) {
      /* 刚认出来是在扭：前面欠的一起补上，镜头自己会化开 */
      f.spun = true;
      this.goal.yaw += bent;
    }
    this.zoomTo((this.goal.dist * o.d) / p.d, p.x, p.y, pull > side ? "zoom" : "pan");
    if (f.spun) this.onUse?.("turn");
    const now = at && this.under(p.x, p.y);
    if (at && now) this.shift(at.x - now.x, at.z - now.z);
  }
  private up(e: PointerEvent) {
    if (!this.fingers.delete(e.pointerId)) return;
    const p = this.press;
    this.press = undefined;
    if (
      p &&
      e.type === "pointerup" &&
      performance.now() - p.t < 350 &&
      Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5
    )
      this.onTap?.(e.clientX, e.clientY);
    this.pair = this.feel = undefined;
    if (this.fingers.size) {
      const [f] = this.fingers.values();
      this.grab = this.under(f.x, f.y);
      this.turn = false;
      this.glide.set(0, 0);
      return;
    }
    this.stage.canvas.style.cursor = "grab";
    if (performance.now() - this.movedAt > 60 || this.calm) this.glide.set(0, 0);
    this.glide.clampLength(0, 6);
    this.grab = undefined;
    this.wake();
  }
  /** 正在动 */
  get moving() {
    return this.raf !== 0;
  }
  private wake() {
    if (this.raf) return;
    this.last = performance.now();
    const step = (t: number) => {
      const dt = clamp((t - this.last) / 1000, 0.001, 0.05),
        g = this.goal,
        n = this.now;
      this.last = t;
      if (!this.fingers.size && this.glide.lengthSq() > 1e-4) {
        this.shift(this.glide.x * dt, this.glide.y * dt);
        this.glide.multiplyScalar(Math.exp(-dt * 7));
      } else if (!this.fingers.size) this.glide.set(0, 0);
      const k = this.calm ? 1 : 1 - Math.exp(-dt * 16),
        { trip } = this;
      let left = this.glide.lengthSq() > 0 ? 1 : 0;
      if (trip) {
        trip.t = Math.min(1, trip.t + (dt * 1000) / trip.ms);
        const u = trip.t * trip.t * (3 - 2 * trip.t);
        for (const q of Object.keys(g) as (keyof Pose)[]) n[q] = trip.from[q] + (g[q] - trip.from[q]) * u;
        if (trip.t < 1) left = 1;
        else this.trip = undefined;
      } else
        for (const q of Object.keys(g) as (keyof Pose)[]) {
          const d = g[q] - n[q];
          if (Math.abs(d) < 2e-4) n[q] = g[q];
          else {
            n[q] += d * k;
            left = 1;
          }
        }
      const slide = this.clear(n) - this.slide;
      this.slide += Math.abs(slide) < 1e-3 || this.calm ? slide : slide * (1 - Math.exp(-dt * 24));
      if (Math.abs(slide) >= 1e-3) left = 1;
      this.place(this.stage.camera, n, this.slide);
      this.stage.requestRender();
      this.onMove?.();
      this.raf = left ? requestAnimationFrame(step) : 0;
      if (!left) this.onRest?.();
    };
    this.raf = requestAnimationFrame(step);
  }
}
