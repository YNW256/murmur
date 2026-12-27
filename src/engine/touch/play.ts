import * as T from "three";
import type { TouchSet } from "../params";
import type { Stage } from "../stage";
import { PLOT } from "../plot";
import { createBall } from "../material/earth";
import type { Lens } from "../camera";
import type { Land } from "../land";
import type { Burst, Touch } from "./field";
import { calm, halt, run } from "../motion/tween";
import type { Block } from "../things/types";
import type { Cushion } from "../life/cushion";

const W = PLOT.width / 2,
  D = PLOT.depth / 2,
  /** 球陷进草里：球心离地是半径的几成 */ SINK = 0.82,
  /** 浮在水上：球心离水面是半径的几成 */ FLOAT = 0.36,
  /** 在水里一上一下有多快，弧度每秒 */ BOB = 9.2,
  G = 9.8;
/** 球面印几朵浅色小花，滚起来才看得出在转 */
const print = () => {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#f7efdc";
  x.fillRect(0, 0, 1024, 512);
  const flower = (u: number, v: number, r: number, a: number) => {
    const sx = 1 / Math.max(0.35, Math.sin((v / 512) * Math.PI));
    x.save();
    x.translate(u, v);
    x.scale(sx, 1);
    x.rotate(a);
    x.fillStyle = "#e6d3ae";
    for (let i = 0; i < 5; i++) {
      x.rotate((Math.PI * 2) / 5);
      x.beginPath();
      x.ellipse(0, -r * 0.62, r * 0.4, r * 0.5, 0, 0, 7);
      x.fill();
    }
    x.fillStyle = "#f7efdc";
    x.beginPath();
    x.arc(0, 0, r * 0.24, 0, 7);
    x.fill();
    x.restore();
  };
  [
    [90, 250, 62, 0.2],
    [330, 180, 46, 1],
    [560, 290, 66, 0.6],
    [800, 200, 54, 2],
    [220, 390, 44, 0.4],
    [680, 420, 40, 1.4],
    [960, 350, 42, 0.9],
    [470, 90, 38, 0.1],
    [900, 80, 36, 1.7],
  ].forEach(([u, v, r, a]) => flower(u, v, r, a));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** (x, z) 离这块平台的边还有几米（在上面是负的），和平台在这里多高。斜的桥面是一段接一段的长方形，别的是椭圆 */
const lid = (b: Exclude<Block, { t: "ball" }>, x: number, z: number): [gap: number, high: number] => {
  const dx = x - b.x,
    dz = z - b.z,
    d = Math.hypot(dx, dz);
  if (b.t === "post") return [d - b.r, b.top];
  const c = Math.cos(b.yaw),
    s = Math.sin(b.yaw),
    lx = dx * c - dz * s,
    lz = dx * s + dz * c;
  if (b.lean !== undefined) {
    const u = Math.abs(lx) - b.rx,
      w = Math.abs(lz) - b.rz;
    return [
      Math.hypot(Math.max(0, u), Math.max(0, w)) + Math.min(0, Math.max(u, w)),
      b.top + b.lean * Math.max(-b.rx, Math.min(b.rx, lx)),
    ];
  }
  return [d < 1e-5 ? -Math.min(b.rx, b.rz) : d * (1 - 1 / Math.hypot(lx / b.rx, lz / b.rz)), b.top];
};
/** 球：能拖、能甩、会滚、会从地块边上掉下去再落回来。手：光标在草上划过。两样都只把动静写进触摸的场。 */
/** 收球要多久，秒 */
const LEAVE = 0.26;
export class Play {
  readonly ball = new T.Mesh(new T.SphereGeometry(1, 48, 32), createBall(print()));
  private s!: TouchSet;
  private grassH = 0.17;
  private p = new T.Vector3(0.1, 0, 0.55);
  private v = new T.Vector3();
  private last = new T.Vector2(0.1, 0.55);
  private free = false;
  private lost = 0;
  private held = false;
  private aim = new T.Vector2();
  private burst?: Burst;
  readonly hand = {
    x: 0,
    z: 0,
    px: 0,
    pz: 0,
    vx: 0,
    vz: 0,
    on: 0,
    at: 0,
    seen: false,
    r: 1,
    still: false,
    cx: 0,
    cy: 0,
    ox: 0,
    oz: 0,
  };
  /** 视线先碰到哪一株高的梢头。由 app/alive.ts 接上 */ tall?: (ray: T.Ray) => T.Vector3 | undefined;
  /** 手划过草时叫一次，提示用 */ onStroke?: () => void;
  /** 点了一下球，没拖 */ onTap?: (x: number, y: number) => void;
  /** 手机上当手用的那根手指 */ palm?: number;
  /** 手里拿着画笔时，手和球都先不理 */
  asleep = false;
  /** 底栏上有没有放球 */ private wanted = false;
  /** 正在收走，还剩几秒 */ private going = 0;
  get leaving() {
    return this.going > 0;
  }
  private down = { x: 0, y: 0, t: 0 };
  private ray = new T.Raycaster();
  private plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private hit = new T.Vector3();
  private off = new T.Vector2();
  constructor(
    private stage: Stage,
    lens: Lens,
    private touch: Touch,
    private land: Land,
  ) {
    const b = this.ball,
      cv = stage.canvas;
    b.castShadow = b.receiveShadow = true;
    b.visible = false;
    b.rotation.set(0.5, 0.8, 0.2);
    stage.scene.add(b);
    lens.claims.push((e) => {
      if (
        this.asleep ||
        !b.visible ||
        e.button ||
        this.lost ||
        !this.over(e.clientX, e.clientY) ||
        !this.under(
          e.clientX,
          e.clientY,
          this.land.wide ? this.p.y - this.land.height(this.p.x, this.p.z) : this.p.y,
        )
      )
        return false;
      this.held = true;
      this.free = this.cradled = false;
      this.lift = undefined;
      this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
      this.off.set(this.p.x - this.hit.x, this.p.z - this.hit.z);
      this.aim.set(this.p.x, this.p.z);
      cv.setPointerCapture(e.pointerId);
      cv.style.cursor = "grabbing";
      this.wake();
      return true;
    });
    cv.addEventListener("pointermove", (e) => {
      if (this.held) {
        if (this.under(e.clientX, e.clientY, this.land.wide ? this.r * SINK : this.rest)) {
          let ax = this.hit.x + this.off.x,
            az = this.hit.z + this.off.y;
          const m = this.r * 0.4;
          for (let i = 0; i < 6; i++) {
            const d = this.land.inside(ax, az);
            if (d >= m) break;
            const e = 0.01,
              gx = this.land.inside(ax + e, az) - d,
              gz = this.land.inside(ax, az + e) - d,
              l = Math.hypot(gx, gz) || 1;
            ax += (gx / l) * (m - d);
            az += (gz / l) * (m - d);
          }
          this.aim.set(ax, az);
          /* 光标到了吊床、蘑菇上面，球就拎起来 */
          this.look(e.clientX, e.clientY);
          this.lift = this.cushion?.perch(this.ray.ray, this.r, this.lift);
          if (this.lift) this.aim.set(this.lift.x, this.lift.z);
          this.wake();
        }
        return;
      }
      if (this.asleep) return this.leave();
      if ((e.buttons || e.pointerType === "touch") && e.pointerId !== this.palm) {
        this.leave();
        return;
      }
      const onBall = b.visible && this.over(e.clientX, e.clientY);
      cv.style.cursor = onBall ? "pointer" : "grab";
      if (onBall) {
        this.leave();
        return;
      }
      this.stroke(e.clientX, e.clientY);
    });
    for (const n of ["pointerup", "pointercancel"] as const)
      cv.addEventListener(n, (e) => {
        if (!this.held) return;
        if (
          n === "pointerup" &&
          performance.now() - this.down.t < 350 &&
          Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 5
        )
          this.onTap?.(e.clientX, e.clientY);
        this.held = false;
        this.free = true;
        this.lift = undefined;
        cv.style.cursor = "pointer";
        this.v.y = 0;
        const sp = Math.hypot(this.v.x, this.v.z),
          k = sp > 3.6 ? 3.6 / sp : 1;
        this.v.x *= k;
        this.v.z *= k;
        this.wake();
      });
    cv.addEventListener("pointerleave", () => this.leave());
    cv.addEventListener("pointerdown", () => this.leave());
  }
  get r() {
    return this.s.ballSize;
  }
  /** 球现在多快 */
  get speed(): { readonly x: number; readonly y: number; readonly z: number } {
    return this.v;
  }
  /** 球停稳时球心多高：陷进草里一点，跟着地面的坡走 */ get rest() {
    return this.restAt(this.p.x, this.p.z);
  }
  /** 这里要是有水：水面、河床多高，往哪流。由 water/waters 给 */
  pool?: (
    x: number,
    z: number,
  ) => { d: number; level: number; bed: number; flow: [number, number]; ice?: boolean } | undefined;
  private restAt(x: number, z: number) {
    const w = this.pool?.(x, z),
      /* 水够深就浮着，露出多半个；浅的地方停在河床上 */
      ground = w
        ? /* 冻实了的，球就在冰面上 */
          Math.max(w.bed + this.r * SINK, w.d > 0 ? w.level + this.r * (w.ice ? 1 : FLOAT) : -9)
        : this.r * SINK + this.land.height(x, z),
      top = this.topAt(x, z);
    return top === undefined ? ground : Math.max(ground, top);
  }
  /** 摆着的东西里，哪些会挡住球 */ blocks: Block[] = [];
  private near: Block[] = [];
  private nearAt = new T.Vector2(1e9, 0);
  /** 只看身边一米多的，东西再多也不费 */
  private around() {
    const { p } = this;
    if (Math.hypot(p.x - this.nearAt.x, p.z - this.nearAt.y) > 0.4) {
      this.nearAt.set(p.x, p.z);
      this.near = this.blocks.filter(
        (b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.3 + (b.t === "slab" ? Math.max(b.rx, b.rz) : b.r),
      );
    }
    return this.near;
  }
  setBlocks(l: Block[]) {
    this.blocks = l;
    if (this.cushion) this.cushion.solids = l;
    this.nearAt.set(1e9, 0);
    this.settle();
  }
  /** 正在往上翻的那一级台阶 */ private climb?: Block;
  /** 软的东西：布、蘑菇、跷跷板。由 app/alive.ts 接上 */ cushion?: Cushion;
  /** 让吊床兜着，停在里面了 */ private cradled = false;
  /** 手里的球抬到了吊床、蘑菇上空：球心该在哪 */ private lift?: T.Vector3;
  /** 托着球的东西动了，球醒过来，带着推它的那一下 */
  stir(vx = 0, vz = 0) {
    if (this.held || !this.ball.visible) return;
    this.v.x += vx;
    this.v.z += vz;
    const v = Math.hypot(this.v.x, this.v.z),
      k = v > 1.2 ? 1.2 / v : 1;
    this.v.x *= k;
    this.v.z *= k;
    this.cradled = false;
    this.free = true;
    this.wake();
  }
  /**
   * 球架在平台上时，球心多高；不在就没有。
   * 快到边上时球是顺着棱滚上来、滚下去的，不会一下子蹦高一截。
   */
  private topAt(x: number, z: number) {
    const { r } = this;
    let top: number | undefined;
    for (const b of this.around()) {
      if (b.t === "ball" || (b.t === "post" && b.door)) continue;
      const [gap, high] = lid(b, x, z);
      if (gap >= r) continue;
      const y = this.land.height(b.x, b.z) + high;
      if (b !== this.climb && this.p.y - r < y - r * 0.55) continue;
      top = Math.max(top ?? -Infinity, y + (gap > 0 ? Math.sqrt(r * r - gap * gap) : r));
    }
    return top;
  }
  /** 这里是不是架在平台上。是的话，球心多高 */
  private deckAt(x: number, z: number) {
    const top = this.topAt(x, z);
    return top !== undefined && top > this.r * SINK + this.land.height(x, z) ? top : undefined;
  }
  /** 脚下往哪边斜：站在平台上就看平台，不然看地 */
  private slopeAt(x: number, z: number): [number, number] {
    const top = this.deckAt(x, z);
    if (top === undefined) return this.land.slope(x, z);
    const e = 0.004,
      at = (dx: number, dz: number) => this.topAt(x + dx, z + dz) ?? top - e,
      sx = (at(-e, 0) - at(e, 0)) / (2 * e),
      sz = (at(0, -e) - at(0, e)) / (2 * e),
      k = Math.min(1, 1.4 / Math.max(1e-6, Math.hypot(sx, sz)));
    return [sx * k, sz * k];
  }
  /** 迎面一级台阶：不太高、冲得够快，就翻上去，慢一截；不然当墙 */
  private step(b: Block, high: number, nx: number, nz: number) {
    const { p, v, r } = this,
      h = high - (p.y - r),
      into = -(v.x * nx + v.z * nz);
    if (b === this.climb) return true;
    if (h > r * 1.05 || into < 0.5 * Math.sqrt(2 * G * (h - r * 0.5))) return false;
    this.climb = b;
    v.x *= 0.88;
    v.z *= 0.88;
    return true;
  }
  /** 撞上了哪一块、多快，(nx, nz) 从那一块指向球 */
  onHit?: (b: Block, speed: number, nx: number, nz: number) => void;
  /** 这一块会自己让开吗（小木门） */ yields?: (b: Block) => boolean;
  /** 撞上摆着的东西：推出来，再弹开一点 */
  private bump() {
    const { p, v, r } = this,
      away = (b: Block, nx: number, ny: number, nz: number, deep: number) => {
        p.x += nx * deep;
        p.y += ny * deep;
        p.z += nz * deep;
        const into = v.x * nx + v.y * ny + v.z * nz;
        if (into >= 0) return;
        this.onHit?.(b, -into, nx, nz);
        v.x -= nx * into * 1.4;
        v.y -= ny * into * 1.4;
        v.z -= nz * into * 1.4;
      };
    for (const b of this.around()) {
      const g = this.land.height(b.x, b.z);
      if (b.t === "ball") {
        const dx = p.x - b.x,
          dy = p.y - (g + b.y),
          dz = p.z - b.z,
          l = Math.hypot(dx, dy, dz) || 1e-4,
          deep = b.r + r * 0.94 - l;
        if (deep > 0) away(b, dx / l, this.held ? 0 : dy / l, dz / l, deep);
        continue;
      }
      if (b.t === "post" && b.door && this.yields?.(b)) continue;
      const [gap, high] = lid(b, p.x, p.z);
      if (b === this.climb && (gap >= r || p.y - r > g + high - r * 0.1)) this.climb = undefined;
      if (p.y - r >= g + high - r * 0.55) continue;
      if (b.t === "post") {
        const dx = p.x - b.x,
          dz = p.z - b.z,
          l = Math.hypot(dx, dz) || 1e-4,
          deep = b.r + r * 0.92 - l;
        if (deep > 0) away(b, dx / l, 0, dz / l, deep);
      } else {
        if (gap >= r * 0.92) continue;
        const dx = p.x - b.x,
          dz = p.z - b.z,
          l = Math.hypot(dx, dz) || 1e-4;
        if (this.step(b, g + high, dx / l, dz / l)) continue;
        away(b, dx / l, 0, dz / l, r * 0.92 - gap);
      }
    }
  }
  /** 地形变了，球跟着地面走 */ settle() {
    if (this.cradled) return this.stir();
    if (!this.free && !this.held && this.ball.visible) {
      this.p.y = this.rest;
      this.place();
      this.wake();
    }
  }
  set(s: TouchSet, grassH: number) {
    const grown = this.s && s.ballSize !== this.s.ballSize;
    this.s = { ...s };
    this.grassH = grassH;
    if (!this.going) this.ball.scale.setScalar(s.ballSize);
    if (!this.free || grown) this.p.y = Math.max(this.p.y, this.rest);
    if (grown && this.ball.visible) {
      this.free = true;
      this.wake();
    }
    if (!s.hand) this.hand.on = 0;
    this.place();
  }
  /** 拿起画笔时，手不摸草，球也先收走；放下画笔再落回来 */
  sleep(on: boolean) {
    this.asleep = on;
    this.show(this.wanted);
    if (on) this.leave();
  }
  show(want: boolean) {
    const on = want && !this.asleep;
    this.wanted = want;
    if ((this.ball.visible && !this.going) === on) return;
    if (on) {
      this.going = 0;
      this.ball.scale.setScalar(this.r);
      this.ball.visible = true;
      this.drop();
    } else {
      this.held = this.free = this.cradled = false;
      if (calm) this.ball.visible = false;
      else this.going = LEAVE;
    }
    this.wake();
  }
  /** (x, z) 要是让房子、长椅占着，就在旁边找一处空草地：一圈圈往外找，先找靠近镜头这边的 */
  private clearing(x: number, z: number): [number, number] {
    const open = (a: number, b: number) =>
      this.land.inside(a, b) > this.r &&
      this.blocks.every((q) => {
        if (q.t === "ball") return Math.hypot(a - q.x, b - q.z) > q.r + this.r;
        const [gap, high] = lid(q, a, b);
        /* 石板、木板这种矮的，球搁在上面就行 */
        return high < this.r * 0.5 || gap > this.r * 1.15;
      });
    if (!this.blocks.length || open(x, z)) return [x, z];
    for (let far = 0.25; far < 4; far += 0.25)
      for (let k = 0; k < 12; k++) {
        const a = Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6),
          [u, v] = [x + Math.cos(a) * far, z + Math.sin(a) * far];
        if (open(u, v)) return [u, v];
      }
    return [x, z];
  }
  /** 从半空落下来 */
  drop(x = this.home().x, z = this.home().z) {
    [x, z] = this.clearing(x, z);
    this.lost = 0;
    this.held = this.cradled = false;
    this.free = true;
    this.p.set(x, 0.95 + this.land.height(x, z), z);
    this.last.set(x, z);
    this.v.set(0, 0, 0);
    this.wake();
  }
  /** 球落在哪：大草地里落在镜头正看着的地方，不用满地去找 */ home: () => { x: number; z: number } = () => ({
    x: 0.1,
    z: 0.55,
  });
  /** 哪些地方要管住，越靠后越要紧：停着的球（看得见才算）、手、正在动的球 */
  get wants() {
    const l: { x: number; z: number; lead: boolean }[] = [],
      h = this.hand,
      p = this.p,
      busy = this.held || this.free;
    if (this.ball.visible && !this.lost && !busy) {
      const v = p.clone().project(this.stage.camera);
      if (
        v.z < 1 &&
        Math.abs(v.x) < 1.1 &&
        Math.abs(v.y) < 1.1 &&
        p.distanceTo(this.stage.camera.position) < 34
      )
        l.push({ x: p.x, z: p.z, lead: false });
    }
    if (h.seen || h.on > 0.02) l.push({ x: h.x, z: h.z, lead: false });
    if (this.ball.visible && !this.lost && busy)
      l.push({ x: p.x + this.v.x * 0.2, z: p.z + this.v.z * 0.2, lead: true });
    return l;
  }
  private place() {
    this.ball.position.copy(this.p);
    this.stage.sun.shadow.needsUpdate = true;
    this.stage.requestRender();
  }
  private look(x: number, y: number) {
    const r = this.stage.box;
    this.ray.setFromCamera(
      new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2),
      this.stage.camera,
    );
  }
  /** 屏幕上这一点是不是指着球 */
  over(x: number, y: number) {
    this.look(x, y);
    /* 球动了、这一帧还没画，先对好它现在在哪 */
    this.ball.updateMatrixWorld();
    if (this.ray.intersectObject(this.ball).length > 0) return true;
    if (!this.land.wide) return false;
    const c = this.stage.box,
      v = this.p.clone().project(this.stage.camera);
    return (
      v.z < 1 &&
      Math.hypot(((v.x + 1) / 2) * c.width + c.left - x, ((1 - v.y) / 2) * c.height + c.top - y) < 15
    );
  }
  /** 视线落在地面以上 h 的哪里；有坡就多试几次，落到坡面上 */
  private under(x: number, y: number, h: number) {
    this.look(x, y);
    this.plane.constant = -h;
    let q = this.ray.ray.intersectPlane(this.plane, this.hit);
    if (this.land.wide && q)
      for (let i = 0; i < 5; i++) {
        this.plane.constant = -h - this.land.height(this.hit.x, this.hit.z);
        q = this.ray.ray.intersectPlane(this.plane, this.hit);
        if (!q) return null;
      }
    return q;
  }
  /** 手划到屏幕上这一点。手机上那根手指按下去就算摸着 */
  pet(cx: number, cy: number) {
    this.stroke(cx, cy);
  }
  letGo() {
    this.leave();
  }
  private leave() {
    if (this.hand.seen) {
      this.hand.seen = false;
      this.wake();
    }
  }
  /** 镜头动了，手底下的草也跟着换 */
  follow() {
    const h = this.hand;
    if (h.seen && this.s.mode === "live") this.stroke(h.cx, h.cy);
  }
  /** 光标走到草上这一点（按草的半高算，手感才贴着草尖） */
  private stroke(cx: number, cy: number) {
    const h = this.hand;
    if (!this.s.hand || !this.under(cx, cy, this.grassH * 0.55)) return;
    let { x, z } = this.hit;
    /* 光标点在麦穗上：手在穗那里，不在它背后的地上。从草上划进麦田，这一段慢慢挪过去，不跳 */
    const up = this.tall?.(this.ray.ray);
    if (up || h.ox || h.oz) {
      const k = h.seen ? 1 - Math.exp(-Math.min(120, performance.now() - h.at) / 45) : 1;
      h.ox += ((up ? up.x - x : 0) - h.ox) * k;
      h.oz += ((up ? up.z - z : 0) - h.oz) * k;
      if (!up && Math.hypot(h.ox, h.oz) < 2e-3) h.ox = h.oz = 0;
      x += h.ox;
      z += h.oz;
    }
    h.cx = cx;
    h.cy = cy;
    if (
      this.land.wide
        ? this.land.inside(x, z) < 0 || this.stage.camera.position.distanceTo(this.hit) > 45
        : Math.abs(x) > W + 0.2 || Math.abs(z) > D + 0.2
    ) {
      this.leave();
      return;
    }
    if (!h.seen) {
      h.seen = true;
      h.x = h.px = x;
      h.z = h.pz = z;
      h.vx = h.vz = 0;
    }
    h.x = x;
    h.z = z;
    /* 离得远，手也跟着大一点，屏幕上才摸得着 */ h.r = T.MathUtils.clamp(
      this.stage.camera.position.distanceTo(this.hit) / 2.1,
      0.85,
      this.land.wide ? 7 : 2.4,
    );
    h.at = performance.now();
    this.wake();
    this.onStroke?.();
  }
  /** 球一动不动多久了，秒 */ private idle = 0;
  private wake() {
    this.idle = 0;
    run(this.tick);
  }
  /** 有东西落在 (x, z)：草往四周让一让，再晃回来。r 是它占多大一圈，米；k 是多沉，1 是一座房子 */
  thump(x: number, z: number, r: number, k: number) {
    this.burst = { x, z, r, k: k * 520 };
    this.wake();
  }
  /** 管的地方换了，场要重新对一次位 */ nudge() {
    this.wake();
  }
  private tick = (dt: number, now: number) => {
    if (this.stage.hold) return true;
    const h = this.hand,
      b = this.ball.visible && !this.lost && !this.going;
    /* 手：马上弹回的模式里，手停在草上，草就一直让着；留印子的模式里，停下来就慢慢抬起 */
    const live = this.s.mode === "live",
      fresh = h.seen && (live || now - h.at < 90);
    h.still = live && h.seen && now - h.at > 250;
    h.on += ((fresh ? 1 : 0) - h.on) * (1 - Math.exp(-dt * (fresh ? 26 : live ? 30 : 9)));
    if (h.on < 0.01 && !fresh) h.on = 0;
    const k = 1 - Math.exp(-dt * 20);
    h.vx += ((h.x - h.px) / dt - h.vx) * k;
    h.vz += ((h.z - h.pz) / dt - h.vz) * k;
    if (this.ball.visible) this.move(dt);
    const p = this.p,
      moving = Math.hypot(p.x - this.last.x, p.z - this.last.y) > 1e-5,
      /* 沉在水里还没浮上来的也算。收起来的不算：它停在收走那一刻的高处，算了就永远歇不下来 */
      air =
        this.ball.visible && !this.cradled && (p.y > this.rest + 0.002 || (this.afloat && this.v.y !== 0)),
      busy = this.held || moving || air || !!this.burst;
    this.idle = busy ? 0 : this.idle + dt;
    const more = this.touch.tick(
      dt,
      h.on > 0 ? h : undefined,
      b
        ? {
            x: p.x,
            y: p.y,
            z: p.z,
            px: this.last.x,
            pz: this.last.y,
            vx: this.v.x,
            vz: this.v.z,
            r: this.r,
            up: Math.max(0, p.y - this.rest),
            busy,
          }
        : undefined,
      this.burst,
    );
    this.burst = undefined;
    this.last.set(p.x, p.z);
    h.px = h.x;
    h.pz = h.z;
    this.stage.sun.shadow.needsUpdate = true;
    this.stage.requestRender();
    /* 刚放开的头一帧可能短得看不出它动了，多等一会儿再停 */
    const start = b && this.free && this.idle < 0.25;
    return more || busy || start || (h.on > 0 && !h.still) || this.lost > 0 || this.going > 0;
  };
  private move(dt: number) {
    const p = this.p,
      v = this.v;
    /* 收走：往上轻轻一跳，缩没了 */
    if (this.going > 0) {
      this.going = Math.max(0, this.going - dt);
      const t = 1 - this.going / LEAVE;
      this.place();
      this.ball.position.y += Math.sin(t * Math.PI * 0.62) * this.r * 0.9;
      this.ball.scale.setScalar(this.r * Math.max(0.001, 1 - t * t * (2.2 * t - 1.2)));
      if (!this.going) this.ball.visible = false;
      return;
    }
    if (this.lost > 0) {
      this.lost -= dt;
      if (this.lost <= 0) this.drop();
      return;
    }
    const x0 = p.x,
      z0 = p.z;
    if (this.held) {
      const k = 1 - Math.exp(-dt * 26),
        nx = p.x + (this.aim.x - p.x) * k,
        nz = p.z + (this.aim.y - p.z) * k,
        q = 1 - Math.exp(-dt * 16);
      v.x += ((nx - p.x) / dt - v.x) * q;
      v.z += ((nz - p.z) / dt - v.z) * q;
      p.x = nx;
      p.z = nz;
      if (this.lift) p.y += (this.lift.y - p.y) * (1 - Math.exp(-dt * 13));
      else {
        this.bump();
        p.y += (this.rest - p.y) * (1 - Math.exp(-dt * 14));
        this.cushion?.step(p, v, this.r, dt, true);
      }
    } else if (this.free) {
      /* 碰着软的东西：一帧分成几小步走，才陷得进去、弹得出来 */
      const soft = !!this.cushion?.near(p, this.r, Math.hypot(v.x, v.y, v.z) * dt),
        steps = soft ? Math.ceil(dt / 0.0035) : 1;
      for (let i = 0; i < steps && this.free && !this.lost; i++) this.fly(dt / steps, soft);
    }
    const dx = p.x - x0,
      dz = p.z - z0,
      l = Math.hypot(dx, dz);
    if (l > 1e-6)
      this.ball.quaternion.premultiply(
        new T.Quaternion().setFromAxisAngle(new T.Vector3(dz / l, 0, -dx / l), l / this.r),
      );
    this.place();
  }
  /** 这会儿让水托着 */ private afloat = false;
  /** 压在火上，正让火往外送 */ private urged = false;
  /** 在软的东西上待了多久没怎么动，秒 */ private quiet = 0;
  /** 松了手的球走一步。soft 是旁边有布、蘑菇、跷跷板 */
  private fly(dt: number, soft: boolean) {
    const { p, v } = this;
    const off = this.land.inside(p.x, p.z) < 0,
      on = p.y <= this.rest + 0.01,
      /* 木板、石头比草地硬：滚得远，上桥也不那么费劲 */
      ice = !off && !!this.pool?.(p.x, p.z)?.ice,
      hard = !off && (ice || this.deckAt(p.x, p.z) !== undefined),
      [sx, sz] = on && !off && !ice ? this.slopeAt(p.x, p.z) : [0, 0],
      steep = Math.hypot(sx, sz) > 0.14;
    /* 站在坡上会自己往下滚 */ if (steep) {
      const k = (G * (hard ? 0.34 : 0.62)) / (1 + sx * sx + sz * sz);
      v.x += sx * k * dt;
      v.z += sz * k * dt;
    }
    const floor = off ? -9 : this.restAt(p.x + v.x * dt, p.z + v.z * dt),
      pond = off || ice ? undefined : this.pool?.(p.x + v.x * dt, p.z + v.z * dt),
      /* 水托着的：沉下去又浮上来，一上一下慢慢停。底下是河床、木板的，照常磕上去 */
      swims = !!pond && pond.d > 0 && floor === pond.level + this.r * FLOAT && p.y < pond.level + this.r;
    if (swims) {
      /* 刚砸进来，劲多半给了水花 */
      if (!this.afloat && v.y < -0.9)
        this.burst = { x: p.x, z: p.z, r: this.r * 2.1, k: Math.min(4.5, -v.y) * 330 };
      if (!this.afloat) v.y *= 0.34;
      v.y += (BOB * BOB * (floor - p.y) - 0.34 * BOB * v.y) * dt;
    } else v.y -= G * dt;
    this.afloat = swims;
    p.y += v.y * dt;
    p.x += v.x * dt;
    p.z += v.z * dt;
    this.bump();
    if (swims) {
      const low = pond.bed + this.r * SINK;
      if (p.y < low) {
        p.y = low;
        v.y = Math.max(0, v.y);
      }
      if (Math.abs(p.y - floor) < 6e-4 && Math.abs(v.y) < 0.012) {
        p.y = floor;
        v.y = 0;
      }
    }
    if (swims || p.y <= floor || (on && !off && p.y < floor + 0.02 && v.y <= 0)) {
      const hit = swims ? 0 : -v.y,
        /* 翻台阶时一帧最多抬这么高，看着是滚上去的，不是跳上去的 */
        lift = (Math.hypot(v.x, v.z) * 1.2 + 0.7) * dt;
      if (!swims) p.y = hard && floor - p.y > lift ? p.y + lift : floor;
      if (hit > 0.9) {
        this.burst = { x: p.x, z: p.z, r: this.r * 2.1, k: Math.min(4.5, hit) * 330 };
        v.y = hit * 0.3;
      } else if (!swims) v.y = 0;
      const wet = off ? undefined : this.pool?.(p.x, p.z),
        [fx, fz] = wet && wet.d > 0 ? wet.flow : [0, 0];
      if (Math.hypot(fx, fz) > 0.02) {
        /* 漂在流水里：慢慢跟上水的快慢，不会停，直到靠岸 */
        const k = 1 - Math.exp(-dt * 1.6);
        v.x += (fx - v.x) * k;
        v.z += (fz - v.z) * k;
      } else {
        const sp = Math.hypot(v.x, v.z),
          drag =
            (0.35 + (1 - this.s.glide) ** 2 * 5) * (ice ? 0.07 : hard ? 0.5 : 1) + (wet && !hard ? 2 : 0),
          slow =
            Math.max(0, sp - (0.12 + (1 - this.s.glide) * 0.5) * (ice ? 0.22 : 1) * dt) *
            Math.exp(-drag * dt),
          q = sp > 1e-6 ? slow / sp : 0;
        v.x *= q;
        v.z *= q;
        /* 屏幕刷新快时，一帧加上去的那点速度很小，在坡上不能当成停了 */
        if (slow < 0.012 && !steep && !(soft && this.urged)) v.x = v.z = 0;
      }
    }
    if (p.y < (this.land.wide ? -60 : -1.6)) {
      this.lost = 0.55;
      p.set(0.1, -9, 0.55);
      this.last.set(0.1, 0.55);
      v.set(0, 0, 0);
    }
    if (soft && this.cushion) {
      const t = this.cushion.step(p, v, this.r, dt, false);
      this.urged = t.urged;
      /* 让吊床兜住了，也不怎么晃了：就停在里面 */
      this.quiet = t.held && v.length() < 0.035 ? this.quiet + dt : 0;
      if (this.quiet > 0.35) {
        v.set(0, 0, 0);
        this.quiet = 0;
        this.free = false;
        this.cradled = true;
        this.cushion.cradle();
        return;
      }
    }
    if (!v.x && !v.z && !v.y && p.y === this.rest && Math.hypot(...this.slopeAt(p.x, p.z)) <= 0.14)
      this.free = false;
  }
  /** 抚平草地：球留着，草立刻站好 */
  smooth() {
    this.touch.clear();
    this.hand.on = 0;
    if (this.ball.visible) this.wake();
  }
  stop() {
    halt(this.tick);
  }
}
