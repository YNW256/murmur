import * as T from "three";
import { dice } from "../kit/clay";
import type { Stage } from "../stage";
import { batch, BUG, finish } from "./bits";

/** 会吓到它们的：球、手 */
export type Scare = { x: number; y: number; z: number; r: number };
/** 花头：蝴蝶停在上面 */
export type Head = {
  x: number;
  y: number;
  z: number;
  r: number;
  /** 底下是花丛，不是水面 */ leafy?: boolean;
};

const FLIES = 6,
  DARTS = 3,
  /** 翅膀颜色：柔和偏灰，和花不打架 */ WINGS = [
    "#f7d98a",
    "#fbf4e6",
    "#a9c3e8",
    "#f3b49a",
    "#e9c3dd",
    "#f7d98a",
  ],
  SLIM = ["#5fa3a6", "#d98a72", "#7d93c4"];

/** 一对翅膀加一个身子。line 是半边翅膀的外形：x 往外，z 往前 */
const pair = (
  line: [number, number][],
  body: [number, number, number],
  tail: number,
  dark: string,
  /** 翅膀是固定的颜色（蜻蜓的淡翅膀）；不写就染成它自己的颜色 */ pale?: string,
) => {
  const pos: number[] = [],
    idx: number[] = [],
    ink: number[] = [],
    how: number[] = [],
    put = (x: number, side: number, z: number, c: T.Color, own: number, y = 0) => {
      pos.push(x, side, z);
      ink.push(c.r, c.g, c.b);
      how.push(own, y);
      return pos.length / 3 - 1;
    },
    white = new T.Color(pale ?? "#ffffff"),
    deep = white.clone().multiply(new T.Color(0.8, 0.76, 0.78)),
    tinted = pale ? 0 : 1,
    curve = new T.CatmullRomCurve3(
      line.map(([x, z]) => new T.Vector3(x, 0, z)),
      false,
      "centripetal",
    ).getPoints(line.length * 3);
  for (const side of [-1, 1]) {
    const hub = put(0.02, side, 0, deep, tinted),
      rim = curve.map((p) => put(Math.max(0, p.x), side, p.z, p.z > 0 ? white : deep, tinted));
    for (let i = 0; i + 1 < rim.length; i++) idx.push(hub, rim[i], rim[i + 1]);
  }
  /* 身子：一根两头尖的小棒，上下左右四条棱 */
  const [w, h, l] = body,
    c = new T.Color(dark),
    own = tail ? 1 : 0,
    nose = put(0, 0, l, c, own),
    end = put(0, 0, -l - tail, c, own),
    ring = [
      [w, 0],
      [0, h],
      [-w, 0],
      [0, -h],
    ].map(([x, y]) => put(x, 0, l * 0.35, c, own, y));
  for (let i = 0; i < 4; i++) idx.push(nose, ring[i], ring[(i + 1) % 4], end, ring[(i + 1) % 4], ring[i]);
  return finish(pos, idx, ink, how);
};
const butterfly = () =>
  pair(
    [
      [0, 0.1],
      [0.4, 0.62],
      [0.82, 0.86],
      [1.0, 0.66],
      [0.9, 0.3],
      [0.66, 0.02],
      [0.82, -0.22],
      [0.78, -0.56],
      [0.46, -0.72],
      [0.16, -0.46],
      [0, -0.14],
    ],
    [0.055, 0.055, 0.42],
    0,
    "#6a5548",
  );
const dragonfly = () =>
  pair(
    [
      [0, 0.06],
      [0.5, 0.2],
      [0.94, 0.2],
      [1.0, 0.1],
      [0.5, 0.02],
      [0.1, 0],
      [0.5, -0.1],
      [0.9, -0.22],
      [0.92, -0.33],
      [0.5, -0.28],
      [0, -0.08],
    ],
    [0.05, 0.05, 0.34],
    0.95,
    "#ffffff",
    "#e4eff0",
  );

type Bug = {
  p: T.Vector3;
  v: T.Vector3;
  aim: T.Vector3;
  /** 在做什么，还要多久 */ mood: "fly" | "sit" | "hover" | "dash";
  left: number;
  yaw: number;
  bank: number;
  pitch: number;
  flap: number;
  beat: number;
  /** 这一趟是去点水的 */ dip: boolean;
  /** 出来了几成：白天出来，天黑就没了 */ out: number;
  r: ReturnType<typeof dice>;
  size: number;
};
const newBug = (i: number, size: number): Bug => ({
  p: new T.Vector3(0, -9, 0),
  v: new T.Vector3(),
  aim: new T.Vector3(),
  mood: "fly",
  left: 0,
  yaw: 0,
  bank: 0,
  pitch: 0,
  flap: 0.4,
  beat: i * 1.7,
  dip: false,
  out: 0,
  r: dice(i * 77 + 5),
  size,
});
const turnTo = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const D = new T.Vector3();

/** 蝴蝶和蜻蜓。一共不到十只，直接在主线程上想：去哪、停不停、谁靠近了要躲 */
export class Bugs {
  private flies = Array.from({ length: FLIES }, (_, i) => newBug(i, 0.052 + (i % 3) * 0.007));
  private darts = Array.from({ length: DARTS }, (_, i) => newBug(i + 40, 0.085));
  private wings: ReturnType<typeof batch>;
  private slim: ReturnType<typeof batch>;
  /** 花头，和水面上能停的地方 */ private heads: Head[] = [];
  private pads: Head[] = [];
  /** 蜻蜓点了一下水 */ onDip?: (x: number, z: number) => void;
  /** (x, z) 这里往下最先碰到的叶子、花多高。没有就是空的 */ perch?: (
    x: number,
    z: number,
    from: number,
  ) => number | undefined;
  constructor(stage: Stage) {
    this.wings = batch(stage, butterfly(), FLIES, "life-butterflies");
    this.slim = batch(stage, dragonfly(), DARTS, "life-dragonflies");
    WINGS.forEach((c, i) => this.paint(this.wings, i, c));
    SLIM.forEach((c, i) => this.paint(this.slim, i, c));
  }
  private paint(b: ReturnType<typeof batch>, i: number, c: string) {
    const k = new T.Color(c);
    b.ink.setXYZ(i, k.r, k.g, k.b);
    b.end.setXYZW(i, 0, 1, BUG, 0);
  }
  set(heads: Head[], pads: Head[]) {
    this.heads = heads;
    this.pads = pads;
  }
  /** 花和水边一共请得动几只 */
  private guests(much: number) {
    return [
      this.heads.length ? Math.min(FLIES, this.heads.length * 2, Math.round(0.6 + much * 5)) : 0,
      this.pads.length ? Math.min(DARTS, this.pads.length, Math.round(0.4 + much * 3)) : 0,
    ];
  }
  /** much 多少，day 白天几成。返回还有没有在飞的 */
  tick(
    dt: number,
    much: number,
    day: number,
    near: Scare[],
    wind: [number, number],
    sees: (x: number, y: number, z: number, r: number) => boolean,
  ) {
    const on = much > 0.01 && day > 0.02,
      [nf, nd] = on ? this.guests(much) : [0, 0],
      /* 只在看得见的花上活动 */
      heads = nf ? this.heads.filter((h) => sees(h.x, h.y, h.z, 0.4)) : [],
      pads = nd ? this.pads.filter((h) => sees(h.x, h.y, h.z, 0.4)) : [];
    let any = false;
    for (const [list, n, b, homes, think] of [
      [this.flies, nf, this.wings, heads, this.flutter],
      [this.darts, nd, this.slim, pads, this.dart],
    ] as const) {
      let shown = false;
      list.forEach((q, i) => {
        const want = i < n && homes.length ? day : 0;
        if (want && q.out < 0.01) this.enter(q, homes);
        q.out += (want - q.out) * (1 - Math.exp(-dt * 2.4));
        if (q.out < 0.01 && !want) {
          q.out = 0;
          b.way.setW(i, 0);
          return;
        }
        shown = true;
        if (homes.length) think(q, dt, homes, near, wind);
        b.from.setXYZW(i, q.p.x, q.p.y, q.p.z, q.flap);
        b.way.setXYZW(i, q.yaw, q.pitch, q.bank, q.size * q.out);
      });
      b.mesh.visible = shown;
      b.g.instanceCount = shown ? list.length : 0;
      if (shown) {
        for (const a of [b.from, b.way]) {
          a.clearUpdateRanges();
          a.needsUpdate = true;
        }
        any = true;
      }
    }
    return any;
  }
  private enter(q: Bug, homes: Head[]) {
    const h = q.r.pick(homes);
    q.p.set(h.x + q.r.of(-0.4, 0.4), h.y + q.r.of(0.25, 0.5), h.z + q.r.of(-0.4, 0.4));
    q.v.set(0, 0, 0);
    q.left = 0;
    q.mood = "fly";
    this.target(q, homes);
  }
  /** 挑下一处。away 是要离谁远一点 */
  private target(q: Bug, homes: Head[], away?: Scare) {
    let best = q.r.pick(homes);
    const mates = [...this.flies, ...this.darts].filter((o) => o !== q && o.out > 0.1);
    for (let k = 0; k < 4; k++) {
      const h = q.r.pick(homes),
        /* 别往同伴那里挤 */
        crowd = (o: Head) =>
          mates.reduce((n, m) => n + Math.max(0, 0.5 - Math.hypot(o.x - m.aim.x, o.z - m.aim.z)) * 2, 0),
        score = (o: Head) =>
          crowd(o) +
          (away
            ? -Math.hypot(o.x - away.x, o.z - away.z)
            : Math.abs(Math.hypot(o.x - q.p.x, o.z - q.p.z) - 0.7));
      if (score(h) < score(best)) best = h;
    }
    /* 花头高高低低，往下看一眼那里到底多高，才不会停在半空 */
    for (let k = 0; k < 3; k++) {
      const a = q.r() * 6.28,
        d = Math.sqrt(q.r()) * best.r;
      q.aim.set(best.x + Math.cos(a) * d, best.y, best.z + Math.sin(a) * d);
      if (!best.leafy) return;
      const y = this.perch?.(q.aim.x, q.aim.z, best.y + 0.15);
      if (y === undefined || y < best.y - 0.3) continue;
      q.aim.y = y + 0.012;
      return;
    }
  }
  private threat(q: Bug, near: Scare[], room: number) {
    return near.find((s) => Math.hypot(q.p.x - s.x, q.p.y - s.y, q.p.z - s.z) < s.r + room);
  }
  /** 蝴蝶：忽高忽低地飞，绕着花转，停下来慢慢开合翅膀；球和手靠近就惊起来 */
  private flutter = (q: Bug, dt: number, homes: Head[], near: Scare[], wind: [number, number]) => {
    const s = this.threat(q, near, 0.36);
    if (s) {
      D.set(q.p.x - s.x, 0.25, q.p.z - s.z).normalize();
      q.v.addScaledVector(D, dt * 9);
      if (q.mood === "sit" || q.left < 0.2) this.target(q, homes, s);
      q.mood = "fly";
      q.left = 1.1;
    }
    if (q.mood === "sit") {
      q.left -= dt;
      q.beat += dt * 2.3;
      /* 停着：翅膀合起来的时候多，慢慢摊开一下 */
      const open = 0.72 + 0.62 * Math.sin(q.beat);
      q.flap += (open - q.flap) * (1 - Math.exp(-dt * 8));
      q.pitch += (-0.25 - q.pitch) * (1 - Math.exp(-dt * 6));
      q.bank *= Math.exp(-dt * 6);
      if (q.left > 0) return;
      q.mood = "fly";
      q.left = q.r.of(0.6, 1.8);
      q.v.y += 0.35;
      this.target(q, homes);
    }
    q.left -= dt;
    const hurry = s || q.left > 1.8 ? 1.9 : 1;
    q.beat += dt * 33 * (0.75 + 0.35 * hurry * Math.sin(q.beat * 0.11 + q.size * 90) ** 2);
    q.flap = 0.42 + 0.92 * Math.sin(q.beat);
    D.copy(q.aim).sub(q.p);
    const far = D.length(),
      /* 离花还远就飞得高一点，到了再落下去 */
      lift = Math.min(0.3, far * 0.45);
    D.y += lift;
    D.normalize();
    const t = q.beat * 0.09,
      go = Math.min(0.6, 0.16 + far * 0.8) * hurry,
      k = 1 - Math.exp(-dt * 3.2);
    q.v.x += (D.x * go + 0.24 * Math.sin(t * 1.9 + q.size * 300) + wind[0] * 0.18 - q.v.x) * k;
    q.v.z += (D.z * go + 0.24 * Math.cos(t * 1.4 + q.size * 500) + wind[1] * 0.18 - q.v.z) * k;
    q.v.y += (D.y * go + 0.2 * Math.sin(t * 3.1) - q.v.y) * k;
    q.p.addScaledVector(q.v, dt);
    /* 扇一下抬一下，身子跟着颠 */
    q.p.y += Math.cos(q.beat) * 0.16 * dt;
    q.yaw = turnTo(q.yaw, Math.atan2(q.v.x, q.v.z), 1 - Math.exp(-dt * 6));
    q.pitch += (-0.35 - q.v.y * 0.5 - q.pitch) * k;
    q.bank += (0.35 * Math.sin(t * 2.3) - q.bank) * k;
    if (far < 0.05 && q.left <= 0 && !s) {
      q.mood = "sit";
      q.p.copy(q.aim);
      q.v.set(0, 0, 0);
      q.beat = 0.6;
      q.left = q.r.of(1.2, 3.4);
    } else if (q.left < -4) {
      q.left = q.r.of(0.3, 1);
      this.target(q, homes);
    }
  };
  /** 蜻蜓：停在半空不动，忽然一下平平地冲到另一处；偶尔点一下水 */
  private dart = (q: Bug, dt: number, homes: Head[], near: Scare[]) => {
    q.beat += dt * 95;
    q.flap = 0.24 + 0.3 * Math.sin(q.beat);
    const s = this.threat(q, near, 0.45);
    q.left -= dt;
    if (q.mood !== "dash" && (s || q.left <= 0)) {
      this.target(q, homes, s);
      q.mood = "dash";
      q.dip = !s && q.r() < 0.28;
      q.aim.y += q.dip ? 0.035 : q.r.of(0.16, 0.36);
      q.yaw = turnTo(q.yaw, Math.atan2(q.aim.x - q.p.x, q.aim.z - q.p.z), 0.7);
    }
    const dash = q.mood === "dash",
      w = dash ? 7.5 : 5;
    D.copy(q.aim).sub(q.p);
    const far = D.length();
    /* 临界阻尼的弹簧：起步猛，到了稳稳停住 */
    q.v.addScaledVector(D, w * w * dt).multiplyScalar(Math.exp(-2 * w * 0.82 * dt));
    const top = 2.6;
    if (q.v.length() > top) q.v.setLength(top);
    q.p.addScaledVector(q.v, dt);
    q.p.y += Math.sin(q.beat * 0.045 + q.size * 40) * 0.02 * dt;
    const go = Math.hypot(q.v.x, q.v.z);
    if (go > 0.12) q.yaw = turnTo(q.yaw, Math.atan2(q.v.x, q.v.z), 1 - Math.exp(-dt * 12));
    q.pitch += (Math.min(0.35, go * 0.16) - q.pitch) * (1 - Math.exp(-dt * 7));
    q.bank += (0 - q.bank) * (1 - Math.exp(-dt * 7));
    if (dash && far < 0.03) {
      if (q.dip) {
        /* 点水：碰一下就抬起来 */
        this.onDip?.(q.p.x, q.p.z);
        q.dip = false;
        q.aim.y += 0.2;
      } else {
        q.mood = "hover";
        q.left = q.r.of(0.8, 3.2);
      }
    }
  };
}
