import * as T from "three";
import { dice, ink, smooth, type Dice, type Solid } from "../../../engine/kit/clay";
import { Curve } from "../../../engine/kit/curve";
import { barkInk, limb, type WoodInk } from "../../../engine/kit/limb";
import type { Detail } from "../../../engine/things/types";

const UP = new T.Vector3(0, 1, 0);
/**
 * 看得见整根的枝：枯枝树、梅树、造型松用。和 trunk.ts 里的枝杈不同，它不钻进树冠，
 * 所以梢头要收圆，粗细要顺着往下变，长出来的地方要顺着上一根的走向
 */
export type Bough = {
  /** 从哪长、往哪伸 */ from: T.Vector3;
  dir: T.Vector3;
  long: number;
  /** 根上、梢上的半径，米 */ thick: number;
  tip: number;
  /** 一路往上翘多少：1 是伸到头几乎朝天，负的往下垂 */ rise: number;
  /** 左右扭多少 */ bend: number;
  /** 大枝先贴着树干往上，再往这边张开：树杈才是分出来的，不是插上去的 */ out?: T.Vector3;
};
/** 弯弯的一根枝经过哪几点。rows 段里每段往上掰一点、往旁边扭一点 */
export const wander = (b: Bough, r: Dice, rows = 4): T.Vector3[] => {
  const p = b.from.clone(),
    d = b.dir.clone().normalize(),
    out = [p.clone()],
    side = new T.Vector3().crossVectors(d, UP);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize();
  let turn = r() < 0.5 ? 1 : -1;
  for (let i = 0; i < rows; i++) {
    if (b.out && i && i < 3) d.addScaledVector(b.out, 0.62);
    d.addScaledVector(UP, (b.rise / rows) * (0.6 + 0.8 * (i / rows)))
      .addScaledVector(side, (turn * b.bend * r.of(0.5, 1.1)) / rows)
      .normalize();
    turn = -turn;
    p.addScaledVector(d, b.long / rows);
    out.push(p.clone());
  }
  return out;
};
/** 上一级：它走过的线、从它走到几成的地方分出来、那里有多粗 */
export type Parent = { path: T.Vector3[]; t: number; /** 走到几成的地方有多粗 */ fat(t: number): number };
/**
 * 把枝的根和上一级焊在一起：每个点都量一量离上一级的表面多远，越近，朝向和颜色越照着上一级来。
 * 两边在接缝上明暗一样，看上去就是从里面长出来的，没有一道舌头似的边
 */
const weld = (into: Solid, first: number, from: Parent, c: WoodInk) => {
  const curve = new Curve(from.path),
    long = curve.getLength(),
    fat = from.fat(from.t),
    /* 只看分叉附近的一截 */
    lo = Math.max(0, from.t - (fat * 5) / long),
    hi = Math.min(1, from.t + (fat * 6) / long),
    spine = Array.from({ length: 25 }, (_, k) => {
      const t = Math.min(1, lo + ((hi - lo) * k) / 24);
      return { p: curve.getPointAt(t), d: curve.getTangentAt(t), R: from.fat(t) };
    }),
    [base, light, shade] = [ink(c.base), ink(c.light), ink(c.shade)],
    p = new T.Vector3(),
    n = new T.Vector3(),
    out = new T.Vector3(),
    best = new T.Vector3();
  for (let i = first * 3; i < into.pos.length; i += 3) {
    p.fromArray(into.pos, i);
    let gap = Infinity,
      R = fat;
    for (const q of spine) {
      out.copy(p).sub(q.p);
      out.addScaledVector(q.d, -out.dot(q.d));
      const far = Math.hypot(p.x - q.p.x, p.y - q.p.y, p.z - q.p.z) - q.R;
      if (far < gap) {
        gap = far;
        R = q.R;
        best.copy(out);
      }
    }
    const near = 1 - smooth(R * 0.05, R * 1.25, gap);
    if (near <= 0 || best.lengthSq() < 1e-10) continue;
    n.fromArray(into.nor, i).lerp(best.normalize(), near).normalize().toArray(into.nor, i);
    barkInk(n, base, light, shade).toArray(into.ink, i);
  }
};
/** 画一根。order 是第几级分叉：越细切得越省 */
export const draw = (
  into: Solid,
  path: T.Vector3[],
  o: {
    thick: number;
    tip: number;
    order: 0 | 1 | 2;
    colours: WoodInk;
    seed: number;
    detail: Detail;
    /** 身上的棱有多明显 */ rib?: number;
    /** 从谁身上分出来。写了它，根就先沿着上一级的中心线走一段，和它差不多粗，再慢慢分出去、收细 */
    from?: Parent;
  },
) => {
  const [around, rows] = [
    [
      [10, 9],
      [6, 5],
      [4, 3],
    ],
    [
      [8, 10],
      [5, 6],
      [4, 3],
    ],
    [
      [5, 7],
      [4, 4],
      [3, 2],
    ],
  ][o.order][o.detail];
  const { from } = o,
    fat = from ? from.fat(from.t) : 0,
    first = into.pos.length / 3,
    root = path[0].clone();
  let hidden = 0;
  if (from) {
    /* 藏在上一级肚子里的一段：两个半径那么长。它在里面，所以上一级怎么弯都不会戳出来 */
    const c = new Curve(from.path),
      long = c.getLength(),
      back = [2.1, 1].map((k) => c.getPointAt(Math.max(0, from.t - (k * fat) / long)));
    hidden = back[0].distanceTo(back[1]) + back[1].distanceTo(root);
    path = [...back, ...path];
  }
  const long = path.reduce((n, p, i) => (i ? n + p.distanceTo(path[i - 1]) : 0), 0),
    /** 根上比上一级细一点点，藏得住；露头以后走出三四个半径那么远，才是自己的粗细 */
    base = (d: number) =>
      !from
        ? 0
        : Math.max(0, fat * 0.82 - o.thick) * (1 - smooth(hidden * 0.7, hidden + fat * 3.4, d)) ** 1.3;
  limb(
    {
      path,
      /* 前面慢慢细，梢头收圆再封口：钝钝的，不是一根刺，也不是锯断的 */
      radius: (t) => {
        const own = Math.max(0, (t * long - hidden) / Math.max(1e-6, long - hidden));
        return (
          (o.thick + base(t * long) + (o.tip - o.thick) * own ** 0.8) *
          /* 藏在里面的那头从细长起，开口才不会露在外面 */
          (from ? 0.45 + 0.55 * smooth(0, hidden * 0.75, t * long) : 1) *
          Math.sqrt(Math.max(0.12, 1 - smooth(0.84, 1.02, own) ** 2))
        );
      },
      lobe: (a, t) => 1 + (o.rib ?? 0.06) * Math.cos(a * 3 + o.seed + t * 2),
      around,
      rows,
      cap: true,
      colours: o.colours,
      open: (p) => 0.62 + 0.38 * smooth(-0.02, 0.14, p.y),
      seed: o.seed,
    },
    into,
  );
  if (from) weld(into, first, from, o.colours);
  return into;
};
/** 走到几成的地方：在哪、朝哪 */
export const along = (path: T.Vector3[], t: number) => {
  const c = new Curve(path);
  return { at: c.getPointAt(t), dir: c.getTangentAt(t) };
};

/** 一根枝从根到梢怎么变细，和 draw 里是同一条线 */
const taper = (thick: number, tip: number) => (t: number) => thick + (tip - thick) * t ** 0.8;
/** 树干往上接着长成主梢：返回整条线、树干占几成、哪里多粗。树干和主梢是同一根，接的地方就没有台阶 */
export const leaderOf = (
  trunk: T.Vector3[],
  o: {
    /** 树干中段、树干头上、主梢梢头的半径，米 */ thick: number;
    head: number;
    tip: number;
    /** 主梢多长，往哪边歪、歪多少，左右扭多少 */ long: number;
    turn: number;
    tilt: number;
    bend: number;
    seed: number;
  },
) => {
  const end = trunk.at(-1)!,
    before = trunk.at(-2)!,
    more = wander(
      {
        from: end,
        dir: end
          .clone()
          .sub(before)
          .normalize()
          .add(new T.Vector3(Math.cos(o.turn), 0, Math.sin(o.turn)).multiplyScalar(o.tilt)),
        long: o.long,
        thick: o.head,
        tip: o.tip,
        rise: 0.5,
        bend: o.bend,
      },
      dice(o.seed),
      5,
    ),
    path = [...trunk, ...more.slice(1)],
    far = (l: T.Vector3[]) => l.reduce((n, p, i) => (i ? n + p.distanceTo(l[i - 1]) : 0), 0),
    head = far(trunk) / far(path);
  return {
    path,
    head,
    fat: (t: number) => {
      const k = Math.max(0, (t - head) / (1 - head)),
        /* 树干那一截和主梢那一截的粗细在接头处一样，变细的快慢也抹匀 */
        body = o.thick * 1.12 + (o.head - o.thick * 1.12) * Math.min(1, t / head) ** 0.9;
      return (
        (k > 0 ? o.head + (o.tip - o.head) * k ** 0.85 : body) *
        Math.sqrt(Math.max(0.12, 1 - smooth(0.9, 1.01, k) ** 2))
      );
    },
  };
};

export type Twig = {
  path: T.Vector3[];
  /** 第几级：0 主梢，1 大枝，2 小枝，3 细枝 */ level: number;
  tip: number;
};
/**
 * 一整副枝条：树干往上接着长成主梢，旁边分出大枝，大枝再分小枝、细枝。
 * 分叉一左一右错开，都往外、往上长，不往树心里扎
 */
export const skeleton = (
  into: Solid,
  o: {
    /** 树干连着主梢，一共经过哪些点，见 leaderOf */ trunk: T.Vector3[];
    /** 它走到几成的地方有多粗 */ stem(t: number): number;
    /** 树干占这条线的几成，再往上是主梢 */ head: number;
    /** 大枝大概多粗（半径，米） */ thick: number;
    /** 主梢多长，米 */ leader: number;
    /** 几根大枝，长在树干走到几成之间，多长 */ boughs: number;
    from: [number, number];
    long: number;
    /** 大枝往外张多开，0 朝天，1 平着伸 */ open: number;
    rise: number;
    bend: number;
    /** 小枝多密，1 是一根大枝三根小枝 */ twigs: number;
    colours: WoodInk;
    seed: number;
    detail: Detail;
    turn: number;
  },
): Twig[] => {
  const out: Twig[] = [],
    far = o.detail === 2,
    add = (b: Bough, level: number, seed: number, rows: number, from: Parent) => {
      const path = wander(b, dice(seed), rows);
      if (!(far && level > 2))
        draw(into, path, {
          thick: b.thick,
          tip: b.tip,
          order: Math.min(2, level) as 0 | 1 | 2,
          colours: o.colours,
          seed: seed % 97,
          detail: o.detail,
          from,
        });
      out.push({ path, level, tip: b.tip });
      return path;
    },
    /** 从一根枝上分几根小的出来 */
    fork = (
      path: T.Vector3[],
      level: number,
      /** 这根枝走到几成的地方有多粗 */ fat: (t: number) => number,
      long: number,
      n: number,
      seed: number,
      span: [number, number] = [0.34, 0.9],
    ) => {
      const r = dice(seed);
      let side = r() < 0.5 ? 1 : -1;
      for (let k = 0; k < n; k++) {
        const t = span[0] + ((span[1] - span[0]) * (k + r.of(0.2, 0.8))) / n,
          { at, dir } = along(path, t),
          /* 叉开的方向：左右交替，再往外、往上掰一点 */
          across = new T.Vector3().crossVectors(dir, UP);
        if (across.lengthSq() < 0.05) across.set(Math.cos(seed), 0, Math.sin(seed));
        across.normalize().applyAxisAngle(dir, r.of(-0.7, 0.7));
        const away = new T.Vector3(at.x, 0, at.z).normalize(),
          d = dir
            .clone()
            .multiplyScalar(0.62)
            .addScaledVector(across, side * r.of(0.6, 0.9))
            .addScaledVector(away, 0.22)
            .addScaledVector(UP, 0.2),
          own = fat(t) * r.of(0.62, 0.76),
          L = long * r.of(0.42, 0.62) * (1.15 - 0.4 * t),
          kid = add(
            { from: at, dir: d, long: L, thick: own, tip: own * 0.62, rise: o.rise * 0.9, bend: o.bend },
            level,
            seed * 7 + k + 1,
            3,
            { path, t, fat },
          );
        side = -side;
        /* 细枝只有一半的小枝上才有，不然就碎了 */
        if (level < 3)
          fork(
            kid,
            level + 1,
            taper(own, own * 0.62),
            L,
            Math.round(o.twigs * (r() < 0.45 ? 1.2 : 0.2)),
            seed * 5 + k,
          );
      }
    };
  /* 主梢和树干是同一根，这里只在它身上分小枝 */
  out.push({ path: o.trunk.slice(-4), level: 0, tip: o.stem(1) });
  fork(o.trunk, 2, o.stem, o.leader * 0.85, Math.round(2.6 * o.twigs), o.seed * 17 + 5, [
    o.head + (1 - o.head) * 0.34,
    0.94,
  ]);
  const r = dice(o.seed * 13 + 9);
  for (let k = 0; k < o.boughs; k++) {
    const t = o.head * (o.from[0] + (o.from[1] - o.from[0]) * (o.boughs > 1 ? k / (o.boughs - 1) : 0.4)),
      /* 一圈匀匀地分，不会两根挤在一边 */
      a = o.turn + k * 2.399963 + r.of(-0.25, 0.25),
      { at } = along(o.trunk, Math.min(0.99, t)),
      out2 = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      tilt = (Math.PI / 2) * (1 - o.open) + r.of(-0.12, 0.12),
      /* 起头比最后张开的角度陡得多 */
      steep = Math.min(1.35, tilt + 0.62),
      thick = Math.min(o.stem(t) * 0.8, o.thick * r.of(0.76, 0.94) * (1.14 - 0.3 * (t / o.head))),
      /* 下面的长，上面的短，外形是圆的 */
      long = o.long * (1.12 - 0.36 * (k / Math.max(1, o.boughs - 1))) * r.of(0.9, 1.1),
      path = add(
        {
          from: at,
          dir: out2.clone().multiplyScalar(Math.cos(steep)).addScaledVector(UP, Math.sin(steep)),
          out: out2,
          long,
          thick,
          tip: thick * 0.44,
          rise: o.rise * 0.85,
          bend: o.bend,
        },
        1,
        o.seed * 41 + k * 3 + 7,
        5,
        { path: o.trunk, t, fat: o.stem },
      );
    fork(path, 2, taper(thick, thick * 0.44), long, Math.round(3 * o.twigs), o.seed * 23 + k * 11 + 3);
  }
  return out;
};
