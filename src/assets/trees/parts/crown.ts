import * as T from "three";
import { blend, dice, ink, smooth, type Leafy, type V3 } from "../../../engine/kit/clay";
import type { LeafInk, Outline } from "../../../engine/kit/leaves";
import type { Detail } from "../../../engine/things/types";

/** 一种叶子长什么样，长度算 1 */
export type LeafForm = {
  outline: Outline;
  /** 最宽处的一半 */ half: number;
  /** 叶尖抬高（正）还是垂下（负） */ rise: number;
  /** 中间拱起来多少 */ curl: number;
  /** 两边往上翘多少 */ cup?: number;
  /** 叶缘有多不齐 */ ragged?: number;
  /** 从叶根到叶尖亮起来多少，0 到 1 */ fade?: number;
  /** 叶子越小、一棵上越多，每片切得越省：0 大叶，1 中等，2 多半被盖着的，3 小叶，4 又小又多的 */ grain?:
    0 | 1 | 2 | 3 | 4;
  /** 远处还要圆的：切成六个点，不是四个 */ round?: boolean;
  /**
   * 掌状叶、扇叶这种，一条中线加半宽画不出来：另给半边的轮廓，从叶根绕到叶尖，[沿长, 半宽]。
   * 第一份凑近看，第二份几米外看，第三份远处看；没有第三份，远处就照 outline
   */
  rim?: [near: [number, number][], mid: [number, number][], far?: [number, number][]];
  /** 轮廓里头的那个中心在沿长几成，从它往外分面 */ heart?: number;
};
/** 一片叶子：长在哪、往哪伸、正面朝哪 */
export type Blade = {
  form: LeafForm;
  at: T.Vector3;
  along: T.Vector3;
  face: T.Vector3;
  length: number;
  /** 有多亮：0 是里层的颜色，0.5 是叶子本色，1 是外层嫩叶 */ lit: number;
  /** 整团在这里朝外的方向，受光主要看它 */ puff: T.Vector3;
  /** 跟着谁一起晃，不写就是叶根 */ hub?: T.Vector3;
  sway?: number;
  luck?: number;
  /** 秋天怎么过，不写就跟着整个树冠 */ fate?: number;
  /** 属于哪一簇：自己那一簇不会给自己投影子 */ lid?: number;
  /** 另用一套颜色，秋树和花要用 */ ink?: LeafInk;
  /** 不被别的簇遮暗：花总是盖在最外面 */ bright?: boolean;
};
/** 一簇叶子当成一把小伞：伞底下的叶子会暗 */
type Lid = { at: T.Vector3; dir: T.Vector3; r: number };
type Ramp = { deep: T.Color; main: T.Color; light: T.Color };

/** 一片叶子横着切几刀。靠叶尖的地方弯得急，切得也密，圆头才圆 */
const CLOSE = [
    [0.17, 0.36, 0.53, 0.67, 0.79, 0.89, 0.955, 0.991],
    [0.22, 0.45, 0.64, 0.81, 0.93, 0.987],
    [0.28, 0.56, 0.78, 0.92, 0.984],
    [0.26, 0.54, 0.8, 0.96],
    [0.32, 0.7, 0.94],
  ],
  NEARBY = [
    [0.34, 0.72, 0.955],
    [0.5, 0.9],
  ];
const UP = new T.Vector3(0, 1, 0),
  FLANK = 0.4;
/**
 * 一棵树的叶子。先把所有叶子和“伞”记下来，最后一起上色：
 * 每个点都看看自己被几把伞盖着，盖得越严越暗。簇和簇之间的前后就是这样分开的。
 */
export class Crown {
  readonly blades: Blade[] = [];
  /** 整个树冠秋天怎么过，见 clay.ts 的 TURNS */ fate = 0;
  private lids: Lid[] = [];
  private ramps = new Map<LeafInk, Ramp>();
  constructor(
    readonly into: Leafy,
    readonly detail: Detail,
    readonly ink: LeafInk,
    /** 伞底下有多暗 */ readonly depth: number,
  ) {}
  /** 撑一把伞，返回它的编号 */
  lid(at: T.Vector3, dir: T.Vector3, r: number) {
    return this.lids.push({ at, dir: dir.clone().addScaledVector(UP, 0.45).normalize(), r }) - 1;
  }
  /** 哪里有地。树脚边的东西才用：摆在地块边上时，悬在外面的不长 */ ground?: (at: T.Vector3) => boolean;
  add(b: Blade) {
    if (this.ground?.(b.at) !== false) this.blades.push(b);
  }
  /** 这一点被盖住几成 */
  shut(p: T.Vector3, mine = -1) {
    let open = 1;
    for (let i = 0; i < this.lids.length; i++) {
      if (i === mine) continue;
      const { at, dir, r } = this.lids[i],
        x = p.x - at.x,
        y = p.y - at.y,
        z = p.z - at.z,
        h = x * dir.x + y * dir.y + z * dir.z;
      if (h > r * 0.05 || h < -r * 2.4) continue;
      const side = Math.sqrt(Math.max(0, x * x + y * y + z * z - h * h));
      if (side < r * 1.15)
        open *= 1 - 0.62 * (1 - smooth(r * 0.45, r * 1.15, side)) * Math.exp(h / (r * 0.9));
    }
    return 1 - open;
  }
  /** 从暗到亮的一条颜色 */
  colour(k: number, own: LeafInk = this.ink) {
    let c = this.ramps.get(own);
    if (!c) this.ramps.set(own, (c = { deep: ink(own.deep), main: ink(own.main), light: ink(own.light) }));
    return k < 0
      ? c.deep.clone().multiplyScalar(Math.max(0.86, 1 + k * 0.4))
      : k < 0.5
        ? blend(c.deep, c.main, k * 2)
        : blend(c.main, c.light, k * 2 - 1);
  }
  /** 从 from 往 dir 看，路上 room 这么宽之内最靠外的叶子有多远。花和果子放在它外面，不会被埋住 */
  reach(from: T.Vector3, dir: T.Vector3, room: number) {
    const p = new T.Vector3();
    let far = 0;
    for (const b of this.blades)
      for (const t of [0.3, 0.6, 0.92]) {
        p.copy(b.at)
          .addScaledVector(b.along, b.length * t)
          .addScaledVector(b.face, b.length * b.form.rise * t * t)
          .sub(from);
        const out = p.dot(dir);
        if (out > far && p.addScaledVector(dir, -out).lengthSq() < (room + b.length * b.form.half * 0.6) ** 2)
          far = out;
      }
    return far;
  }
  /**
   * 树皮一样的外壳：把每片叶子上的点都记下来，问“朝 a 这边、y 这么高，叶子最外面离轴多远”。
   * 灯串、丝带贴着它走，就不会一截扎进叶子里、一截悬在外面
   */
  shell(axis: (y: number) => T.Vector3) {
    const spots: [a: number, y: number, far: number][] = [],
      p = new T.Vector3(),
      z = new T.Vector3();
    for (const b of this.blades) {
      z.crossVectors(b.along, b.face).normalize();
      for (const t of [0.25, 0.45, 0.62, 0.76, 0.88, 0.96, 1])
        for (const s of t < 1 ? [-0.92, -0.5, 0, 0.5, 0.92] : [0]) {
          p.copy(b.at)
            .addScaledVector(b.along, b.length * t)
            .addScaledVector(b.face, b.length * (b.form.rise * t * t + b.form.curl * Math.sin(Math.PI * t)))
            .addScaledVector(z, s * b.length * b.form.half * b.form.outline(t));
          const y = p.y;
          p.sub(axis(y));
          spots.push([Math.atan2(p.z, p.x), y, Math.hypot(p.x, p.z)]);
        }
    }
    return (a: number, y: number, wide: number, tall: number) => {
      let far = 0;
      for (const [b, h, d] of spots) {
        if (d <= far || Math.abs(h - y) > tall) continue;
        const turn = (b - a) / (Math.PI * 2);
        if (Math.abs(turn - Math.round(turn)) * Math.PI * 2 * d < wide) far = d;
      }
      return far;
    };
  }
  /**
   * 树冠中间垫的一团：叶缝里看进去是它，不是天空。底下是平的，也不黑。
   * ragged 是下沿长长短短差多少：枝条稀、从旁边就看得见下沿的树用，不然是一道笔直的横线
   */
  pith(at: T.Vector3, R: number, tall: number, seed: number, flat = -0.42, ragged = 0) {
    /* 远处的小团只要二十个面，反正外面盖着叶子 */
    const g = new T.IcosahedronGeometry(1, this.detail === 2 ? 0 : 1),
      q = g.attributes.position,
      r = dice(seed),
      hub: V3 = [at.x, at.y, at.z],
      n = new T.Vector3(),
      ids: number[] = [];
    for (let i = 0; i < q.count; i++) {
      n.fromBufferAttribute(q as T.BufferAttribute, i).normalize();
      const k =
          (this.detail === 2 ? 1.06 : 0.95) +
          0.1 * r.at(Math.round((n.x + 2) * 37 + (n.y + 2) * 911 + (n.z + 2) * 57)),
        hang = r.at(Math.round((n.x + 2) * 71 + (n.z + 2) * 523)),
        y = Math.max(flat, n.y) * (n.y < 0 ? 1 + ragged * (hang * 2 - 1) : 1),
        up = n.clone().lerp(UP, 0.45).normalize();
      ids.push(
        this.into.put(
          {
            p: [at.x + n.x * R * k, at.y + y * tall * k, at.z + n.z * R * k],
            n: [up.x, up.y, up.z],
            ink: this.colour(0.1 + 0.16 * smooth(-0.4, 0.9, n.y)),
          },
          hub,
          0.4,
          0,
          this.fate,
        ),
      );
    }
    for (let i = 0; i < ids.length; i += 3) this.into.tri(ids[i], ids[i + 1], ids[i + 2]);
    g.dispose();
  }
  /** 细高的树中间垫的是一根锥子：从 low 到 high，底下半径 R */
  spike(axis: (y: number) => T.Vector3, low: number, high: number, R: number) {
    const n = 8,
      tip = axis(high),
      put = (p: T.Vector3, out: T.Vector3, k: number) =>
        this.into.put(
          { p: [p.x, p.y, p.z], n: [out.x, out.y, out.z], ink: this.colour(k) },
          [tip.x, (low + high) / 2, tip.z],
          0.3,
          0,
          0,
        ),
      top = put(tip, UP, 0.2),
      foot = put(axis(low + R * 0.25), UP, 0),
      rim = Array.from({ length: n }, (_, i) => {
        const out = new T.Vector3(Math.cos((i / n) * 6.2832), 0, Math.sin((i / n) * 6.2832)),
          p = axis(low).addScaledVector(out, R);
        return put(p, out.addScaledVector(UP, 0.8).normalize(), 0.06);
      });
    for (let i = 0; i < n; i++) {
      this.into.tri(top, rim[(i + 1) % n], rim[i]);
      this.into.tri(foot, rim[i], rim[(i + 1) % n]);
    }
  }
  /** 上色最费时间。分段造的时候（stand.ts 的 craft）先记在这里，一截一截地写，画面不会卡 */
  static later?: Crown[];
  /** 全部上色，写进网格 */
  bake() {
    if (Crown.later) Crown.later.push(this);
    else this.blades.forEach((b, i) => this.write(b, i));
  }
  /** 同上，写一截歇一下 */
  *baking(step = 90): Generator<void, void> {
    for (let i = 0; i < this.blades.length; i++) {
      if (i && i % step === 0) yield;
      this.write(this.blades[i], i);
    }
  }
  private write(b: Blade, order: number) {
    const { form: f, length: L } = b,
      r = dice(order * 7 + 11),
      x = b.along,
      z = new T.Vector3().crossVectors(x, b.face).normalize(),
      y = new T.Vector3().crossVectors(z, x),
      hub: V3 = b.hub ? [b.hub.x, b.hub.y, b.hub.z] : [b.at.x, b.at.y, b.at.z],
      luck = (b.luck ?? r.at(90)) + (b.fate ?? this.fate),
      ragged = this.detail ? 0 : (f.ragged ?? 0.05),
      fade = f.fade ?? 0.42,
      sweep = (r.at(91) - 0.5) * 0.16,
      p = new T.Vector3(),
      n = new T.Vector3(),
      put = (t: number, across: number, w: number, side = across) => {
        const lift =
            f.rise * t * t + f.curl * Math.sin(Math.PI * t) + across * across * f.half * w * (f.cup ?? 0.1),
          slope = f.rise * 2 * t + f.curl * Math.PI * Math.cos(Math.PI * t);
        p.copy(b.at)
          .addScaledVector(x, L * t)
          .addScaledVector(y, L * lift)
          .addScaledVector(z, L * (across * f.half * w + sweep * t * t));
        n.copy(y)
          .addScaledVector(x, -slope)
          .addScaledVector(z, -across * 0.3)
          .normalize();
        if (n.dot(b.puff) < 0) n.negate();
        n.lerp(b.puff, 0.66).normalize();
        const k =
            b.lit + fade * (smooth(0, 0.95, t) - 0.7) - (b.bright ? 0 : this.depth * this.shut(p, b.lid)),
          c = this.colour(k, b.ink).multiplyScalar(1 + across * 0.022);
        return this.into.put(
          { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c, side },
          hub,
          b.sway ?? 1,
          t,
          luck,
        );
      },
      tri = (i: number, j: number, k: number) => this.into.tri(i, j, k);
    const rim = f.rim?.[this.detail];
    if (rim) {
      /* 左右两半各是一把小扇子。中脉两边深浅差一点，一片叶子才立得起来 */
      const heart = f.heart ?? 0.36;
      for (const side of [-1, 1]) {
        const mid = put(heart, side * 0.001, 1, 0),
          ids = rim.map(([t, w], i) => {
            const bite = i && i < rim.length - 1 ? 1 + (r.at(i + side * 9 + 20) - 0.5) * 2 * ragged : 1;
            return put(t, side * w * bite, 1, w ? 1 : 0.6);
          });
        for (let i = 0; i + 1 < ids.length; i++)
          if (side > 0) tri(mid, ids[i], ids[i + 1]);
          else tri(mid, ids[i + 1], ids[i]);
      }
      return;
    }
    if (this.detail === 2 && f.grain! >= 3 && !f.round) {
      const a = put(0, 0, 0),
        /* 远处的叶子没有中线，两边不能都算叶边，不然整片都少积一截雪 */
        l1 = put(0.56, -1, 1, FLANK),
        r1 = put(0.56, 1, 1, FLANK),
        e = put(1, 0, 0);
      tri(a, r1, l1);
      tri(l1, r1, e);
      return;
    }
    if (this.detail === 2 || (this.detail && f.grain! >= 3)) {
      /* 远处：六个点围一圈，圆头还在 */
      const a = put(0, 0, 0),
        [w1, w2] = [f.outline(0.45), f.outline(0.86)],
        l1 = put(0.45, -1, w1, FLANK),
        r1 = put(0.45, 1, w1, FLANK),
        l2 = put(0.86, -1, w2, FLANK),
        r2 = put(0.86, 1, w2, FLANK),
        e = put(1, 0, 0);
      tri(a, r1, l1);
      tri(l1, r1, l2);
      tri(r1, r2, l2);
      tri(l2, r2, e);
      return;
    }
    const rows = this.detail ? NEARBY[f.grain ? 1 : 0] : CLOSE[f.grain ?? 0],
      first = put(0, 0, 0);
    let last = [first, first, first];
    for (let i = 0; i < rows.length; i++) {
      const t = rows[i],
        w = f.outline(t),
        bite = (k: number) => w * (1 + (r.at(i * 2 + k) - 0.5) * 2 * ragged * smooth(0.2, 0.6, t)),
        row = [put(t, -1, bite(0)), put(t, 0, w), put(t, 1, bite(1))];
      if (!i) {
        tri(first, row[1], row[0]);
        tri(first, row[2], row[1]);
      } else
        for (const k of [0, 1]) {
          tri(last[k], last[k + 1], row[k]);
          tri(last[k + 1], row[k + 1], row[k]);
        }
      last = row;
    }
    const end = put(1, 0, 0);
    tri(last[0], last[1], end);
    tri(last[1], last[2], end);
  }
}

/** 一簇叶子的位置 */
export type Star = { at: T.Vector3; dir: T.Vector3; size: number; lit: number; lid: number; puff: T.Vector3 };
/** 垂直于 dir、绕着它转 a 的方向 */
export const around = (dir: T.Vector3, a: number) => {
  const side = new T.Vector3(Math.abs(dir.y) > 0.98 ? 1 : 0, Math.abs(dir.y) > 0.98 ? 0 : 1, 0)
    .cross(dir)
    .normalize();
  return side.applyAxisAngle(dir, a);
};

/** 一簇：几片叶子从一点往外摊开，像一朵花，叶尖往下搭 */
export const star = (
  c: Crown,
  s: Omit<Star, "lid">,
  o: {
    form: LeafForm;
    leaves: number;
    seed: number;
    /** 往外指多少，0 摊平。给两个数，每片就在中间各取各的 */ up?: number | [number, number];
    sway?: number;
    ink?: LeafInk;
  },
): Star => {
  const r = dice(o.seed),
    lid = c.lid(s.at, s.dir, s.size),
    turn = r() * 6.28;
  /* 远处少一片，每片大一点 */
  const far = c.detail === 2 && o.leaves > 4,
    leaves = far ? 4 : o.leaves;
  const many = Array.isArray(o.up),
    [lo, hi] = Array.isArray(o.up) ? o.up : [o.up ?? 0.16, o.up ?? 0.16],
    first = r();
  for (let i = 0; i < leaves; i++) {
    const step = (first + i * 0.618) % 1,
      out = around(s.dir, turn + ((i + (r() - 0.5) * 0.3) / leaves) * Math.PI * 2),
      /* 一片高一片低地错开，立得高的短一点、亮一点，一簇才是鼓的，不是一朵摊平的大花 */
      tilt = lo + (hi - lo) * step + (r() - 0.5) * 0.16,
      stand = many ? step : 0.5,
      along = out.multiplyScalar(Math.cos(tilt)).addScaledVector(s.dir, Math.sin(tilt)).normalize();
    c.add({
      form: o.form,
      at: s.at.clone().addScaledVector(along, s.size * 0.03),
      along,
      face: s.dir,
      length: s.size * r.of(0.88, 1.1) * (far ? 1.1 : 1) * (1.09 - 0.18 * stand),
      lit: s.lit + (r() - 0.5) * 0.16 + (stand - 0.5) * 0.14,
      puff: s.puff,
      hub: s.at,
      sway: o.sway,
      lid,
      ink: o.ink,
    });
  }
  return { ...s, lid };
};

const dirDown = (out: T.Vector3) => out.clone().addScaledVector(UP, -0.8).normalize();
export type InkOf = (dir: T.Vector3, luck: number) => LeafInk | undefined;
export type DomeShape = {
  /** 中心和半径 */ at: T.Vector3;
  R: number;
  /** 压扁 */ squash: number;
  form: LeafForm;
  /** 底下铺的那层另用一种切法：多半被盖着，切得省一点，就能多铺几片 */ shellForm?: LeafForm;
  /** 叶子多长，米 */ leaf: number;
  /** 底下铺的一层有几片，外面盖几簇 */ shell: number;
  stars: number;
  /** 最低到哪，-1 到 1 */ low?: number;
  seed: number;
  /** 整团亮一点还是暗一点 */ lit?: number;
  /** 朝这边的叶子是什么颜色，luck 是 0 到 1 的随机数。不写就都一样 */ inkOf?: InkOf;
  /** 中间垫的那团占几成，0 就不垫 */ pith?: number;
  /** 垂在下沿里圈的叶子，一圈几片；hang 是垂得多直，1 直直往下 */ hem?: number;
  hang?: number;
  /** 底下朝下挂的，几片 */ under?: number;
  /** 叶子往外翘多少，扁扁的叶伞要小 */ lift?: number;
  /** 外面那几簇比底下的叶子大几倍 */ starSize?: number;
  /** 一簇里的叶子各翘多高 */ rear?: [number, number];
  /** 外面那几簇往里贴多少，占半径几成 */ snug?: number;
  /** 这一点不长叶子：埋在旁边那一团里的，看不见，省下来 */ skip?(p: T.Vector3): boolean;
};
/**
 * 一团圆圆的树冠。
 * 里面一层叶子像瓦片一样从上往下叠，叶尖朝外，下沿自然垂成一圈；
 * 外面再盖几簇摊开的“花”，又亮又完整，远远近近就分出来了。
 */
export const dome = (c: Crown, o: DomeShape) => {
  const r = dice(o.seed),
    far = c.detail === 2,
    low = o.low ?? -0.36,
    count = Math.round(o.shell * (far ? (o.shellForm ? 0.36 : 0.5) : 1)),
    grow = far ? (o.shellForm ? 1.42 : 1.3) : 1,
    lit = o.lit ?? 0,
    phase = r() * 6.28,
    /* 不是正圆的球：横着看有几个鼓包 */
    bulge = (a: number) => 1 + 0.05 * Math.sin(a * 3 + phase) + 0.035 * Math.sin(a * 2 - phase),
    spot = (dir: T.Vector3, k: number) => {
      const b = bulge(Math.atan2(dir.z, dir.x)) * k * o.R;
      return new T.Vector3(o.at.x + dir.x * b, o.at.y + dir.y * k * o.R * o.squash, o.at.z + dir.z * b);
    },
    puffAt = (dir: T.Vector3) => new T.Vector3(dir.x, dir.y / o.squash + 0.25, dir.z).normalize(),
    /* 越高越亮，下沿最暗 */
    height = (y: number) => 0.33 + 0.3 * y + lit;
  const pith = o.pith ?? 0.82;
  if (pith)
    c.pith(
      o.at.clone().addScaledVector(UP, o.R * o.squash * 0.05),
      o.R * pith,
      o.R * o.squash * pith * 1.1,
      o.seed,
    );
  const shingle = (dir: T.Vector3, at: T.Vector3, k: number, length: number, hang = 0) => {
    if (o.skip?.(at)) return;
    const out = new T.Vector3(dir.x, 0, dir.z);
    if (out.lengthSq() < 1e-4) out.set(1, 0, 0);
    out.normalize();
    /* 顺着球面往下，越到下面越直直垂着 */
    const down = out
        .clone()
        .multiplyScalar(Math.max(0.34 - hang * 0.34, dir.y))
        .addScaledVector(UP, -Math.sqrt(Math.max(0.02, 1 - Math.max(0, dir.y) ** 2)) * o.squash)
        .applyAxisAngle(UP, (r() - 0.5) * 0.5)
        .normalize(),
      tilt =
        r.of(0.32, 0.8) *
        (o.lift ?? 1) *
        (1 - hang * 0.6) *
        smooth(low - 0.4, 0.2, dir.y) *
        (1 - 0.75 * smooth(0.55, 0.95, dir.y)),
      norm = new T.Vector3(dir.x, dir.y / o.squash, dir.z),
      along = down.clone().multiplyScalar(Math.cos(tilt));
    norm.addScaledVector(down, -norm.dot(down)).normalize();
    along.addScaledVector(norm, Math.sin(tilt)).normalize();
    c.add({
      form: o.shellForm ?? o.form,
      at,
      along,
      /* 各自歪着一点，从旁边看过去才看得见叶面，不是一条线 */
      face: norm.applyAxisAngle(along, (r() - 0.5) * 1.75 * (1 - hang * 0.6)),
      length: length * r.of(0.85, 1.12),
      lit: k + (r() - 0.5) * 0.2,
      puff: puffAt(dir),
      ink: o.inkOf?.(dir, r()),
    });
  };
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * (1 - low),
      q = Math.sqrt(1 - y * y),
      a = i * 2.399963 + phase + (r() - 0.5) * 0.35,
      dir = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
    shingle(dir, spot(dir, r.of(0.8, 0.92)), height(y) - 0.16, o.leaf * grow);
  }
  /* 里圈再垂一排暗的，从底下看不会空 */
  const hem = Math.round((o.hem ?? 0) * (far ? 0.6 : 1));
  for (let i = 0; i < hem; i++) {
    const a = ((i + r() * 0.5) / hem) * 6.2832,
      q = Math.sqrt(1 - low * low),
      dir = new T.Vector3(Math.cos(a) * q, low, Math.sin(a) * q);
    shingle(dir, spot(dir, 0.68), height(low) - 0.24, o.leaf * grow, o.hang ?? 1);
  }
  /* 树冠底下再挂几片朝下的：从下往上看，看到的是叶子，不是垫着的那团 */
  const under = far ? 0 : (o.under ?? 0);
  for (let i = 0; i < under; i++) {
    const a = i * 2.399963 + phase,
      q = 0.62 * Math.sqrt((i + 0.6) / under),
      out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      steep = r.of(0.5, 0.95),
      along = out.clone().multiplyScalar(Math.cos(steep)).addScaledVector(UP, -Math.sin(steep)).normalize(),
      face = out.clone().multiplyScalar(-Math.sin(steep)).addScaledVector(UP, -Math.cos(steep));
    c.add({
      form: o.shellForm ?? o.form,
      at: o.at
        .clone()
        .addScaledVector(out, q * o.R * 0.8)
        .addScaledVector(UP, -o.R * o.squash * pith * 0.3),
      along,
      face: face.applyAxisAngle(along, (r() - 0.5) * 0.7),
      length: o.leaf * r.of(0.8, 1.02),
      lit: height(low) - 0.14 + (r() - 0.5) * 0.14,
      puff: out.clone().addScaledVector(UP, 0.5).normalize(),
      ink: o.inkOf?.(dirDown(out), r()),
      bright: true,
    });
  }
  /* 另起一串随机数：远处底下的叶子少几片，外面这几簇也还在原来的位置 */
  const r2 = dice(o.seed * 3 + 701);
  const stars = Array.from({ length: o.stars }, (_, i): Star | undefined => {
    const y = 0.97 - ((i + 0.3 * r2()) / o.stars) * (1.05 - low * 0.35),
      q = Math.sqrt(Math.max(0, 1 - y * y)),
      a = i * 2.399963 + phase * 1.7 + (r2() - 0.5) * 0.4,
      dir = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q),
      /* 顶上那簇贴低一点，不然从旁边看像一片飘着的叶子 */
      k = r2.of(0.98, 1.07) - (o.snug ?? 0) - 0.12 * smooth(0.6, 0.97, y);
    if (o.skip?.(spot(dir, k))) return;
    return star(
      c,
      {
        at: spot(dir, k),
        dir: dir.clone().addScaledVector(UP, 0.3).normalize(),
        size: o.leaf * r2.of(0.86, 1.06) * (o.starSize ?? 1),
        lit: height(y) + 0.3,
        puff: puffAt(dir),
      },
      { form: o.form, leaves: i % 3 ? 5 : 6, seed: o.seed * 31 + i, up: o.rear, ink: o.inkOf?.(dir, r2()) },
    );
  });
  /* spot 和 puffAt 给花和果子找地方用 */
  return { stars: stars.filter((s) => s !== undefined), spot, puffAt };
};
/** 在圆冠外面匀匀地挑 n 个朝向，从 top 到 low */
export const scatter = (n: number, top: number, low: number, seed: number): T.Vector3[] => {
  const r = dice(seed),
    turn = r() * 6.28;
  return Array.from({ length: n }, (_, i) => {
    const y = top - ((i + r.of(0.25, 0.75)) / n) * (top - low),
      q = Math.sqrt(1 - y * y),
      a = i * 2.399963 + turn + (r() - 0.5) * 0.5;
    return new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
  });
};
