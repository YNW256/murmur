import * as T from "three";
import { lump, type Dice } from "../../engine/kit/clay";
import {
  num,
  str,
  type Block,
  type Foot,
  type Knob,
  type Laid,
  type Piece,
  type Values,
  type World,
} from "../../engine/things/types";
import { BLOOMS, type BloomKind } from "./blooms";
import { BARE } from "./edging";
import type { Cell } from "./masonry";
import { floorOver, type Vault } from "./vault";
import { luckOf, type Run } from "./run";
import { creep, vine, VINE, type Face, type Grip, type VineLook, type VineShape } from "./vine";

/** 花的几种颜色：粉、白、杏黄、玫红、淡紫、雾蓝 */
const PETALS = [VINE.petal, VINE.petal, "#fbf3e2", "#f7cf86", "#e88a94", "#bda6dc", "#9fbbe4"];
/** 有藤了，才谈得上叶子的颜色、开多少花；开了花，才有花的样子和颜色 */
export const CLIMBS = { key: "climb", is: [], over: 0 };
const BLOOMING = [CLIMBS, { key: "bloom", is: [], over: 0 }];
/** 墙和拱门上的藤，几个能调的数都一样。climbs、blooms 是种子能换多远 */
export const vineKnobs = (
  climb: number,
  bloom = 0,
  o: { climbs?: [number, number]; blooms?: [number, number]; kinds?: BloomKind[] } = {},
): Knob[] => [
  {
    t: "num",
    key: "climb",
    name: "爬多少藤",
    min: 0,
    max: 1,
    step: 0.05,
    at: climb,
    d: 2,
    ...(o.climbs && { roam: o.climbs }),
  },
  {
    t: "num",
    key: "bloom",
    name: "开多少花",
    min: 0,
    max: 1,
    step: 0.05,
    at: bloom,
    d: 2,
    ...(o.blooms && { roam: o.blooms }),
    needs: CLIMBS,
  },
  {
    t: "sel",
    key: "flower",
    name: "什么花",
    at: "five",
    options: BLOOMS,
    more: true,
    roam: o.kinds,
    needs: BLOOMING,
  },
  {
    t: "col",
    key: "petal",
    name: "花的颜色",
    at: VINE.petal,
    ...(o.blooms && { roam: PETALS }),
    needs: BLOOMING,
  },
  {
    t: "col",
    key: "leaf",
    name: "藤叶",
    at: VINE.ink.main,
    ...(o.climbs && { roam: [VINE.ink.main, VINE.ink.main, "#9cc25f", "#7db25a", "#8fbb70"] }),
    needs: CLIMBS,
  },
];
/** 改了叶子的颜色，嫩叶和里层的跟着走 */
export const vineLook = (v: Values, leaf: number): VineLook => {
  const main = new T.Color(str(v, "leaf")),
    was = new T.Color(VINE.ink.main),
    shift = (hex: string) => {
      const c = new T.Color(hex);
      return (
        "#" + c.setRGB((c.r * main.r) / was.r, (c.g * main.g) / was.g, (c.b * main.b) / was.b).getHexString()
      );
    };
  return {
    ...VINE,
    leaf,
    ink: { deep: shift(VINE.ink.deep), main: str(v, "leaf"), light: shift(VINE.ink.light) },
    bloom: num(v, "bloom"),
    petal: str(v, "petal"),
    kind: str(v, "flower") as BloomKind,
  };
};

type VineMore = Omit<VineShape, "grips" | "detail">;
/** 一根藤只属于这一笔：在场上的坐标里长好，再搬到它的根那里 */
export const vinePiece = (
  key: string,
  grips: Grip[],
  root: T.Vector3,
  o: VineMore,
  look: VineLook,
): Piece => ({
  key: `vine|${key}|${JSON.stringify([o, look])}|${grips.map((g) => `${g.p.x.toFixed(3)},${g.p.y.toFixed(3)},${g.p.z.toFixed(3)}`).join(" ")}`,
  make(detail) {
    const l = lump();
    vine(l, { ...o, detail, grips: grips.map((g) => ({ p: g.p.clone().sub(root), n: g.n })) }, look);
    return l;
  },
});

/** 沿着墙种藤。amount 是 0 到 1 */
export const coverWall = (
  o: {
    run: Run;
    cells: Cell[];
    world: World;
    h: number;
    amount: number;
    look: VineLook;
    seed: number;
    /** 底下的水洞：藤不从水里长出来，爬到洞口就停 */ vaults?: Vault[];
  },
  first: number,
): Pick<Laid, "puts" | "own"> => {
  const { run, cells, world, h, amount, look } = o,
    puts: Laid["puts"] = [],
    own: Piece[] = [];
  if (amount <= 0) return { puts, own };
  const /** 这一点上的墙头有多高 */
    crest = (x: number, z: number) => {
      let y = -Infinity;
      for (const c of cells) {
        const a = (x - c.x) * c.tx + (z - c.z) * c.tz,
          b = (x - c.x) * -c.tz + (z - c.z) * c.tx;
        if (Math.abs(a) < c.w / 2 + 0.004 && Math.abs(b) < h * c.thick) y = Math.max(y, c.y1);
      }
      return y;
    },
    open = ({ p }: Grip) =>
      (o.vaults ?? []).some(
        (v) => v.near(p.x, p.z, -0.05) && p.y - world.height(v.x, v.z) < floorOver(v, v.along(p.x, p.z))[1],
      ),
    plant = (whole: Grip[], seed: number, more: Omit<VineMore, "seed">) => {
      const stop = whole.findIndex(open),
        grips = stop < 0 ? whole : whole.slice(0, stop);
      if (grips.length < 4) return;
      const p = grips[0].p,
        root = new T.Vector3(p.x, world.height(p.x, p.z), p.z),
        k = own.length;
      own.push(vinePiece("wall", grips, root, { seed, ...more }, look));
      puts.push({ piece: first + k, m: new T.Matrix4().makeTranslation(root.x, 0, root.z) });
    };
  run.legs.forEach((leg, li) => {
    const tops: number[] = [],
      gap = 0.05,
      n = Math.max(2, Math.ceil(leg.length / gap));
    for (let i = 0; i <= n; i++) {
      const p = leg.at(Math.min(leg.length, i * gap));
      tops.push(crest(p.x, p.z));
    }
    const topAt = (s: number) => {
        const k = Math.min(n - 1e-6, Math.max(0, s / gap)),
          i = Math.floor(k),
          a = tops[i],
          b = tops[i + 1];
        /* 高低差得多的地方是台阶，取低的，藤才不会悬在半空 */
        return Math.abs(a - b) > 0.05 ? Math.min(a, b) : a + (b - a) * (k - i);
      },
      /** 摊平了的墙面：v 从这一侧的脚下往上，过了墙头就是顶面，再往后是另一侧往下 */
      face =
        (q: number): Face =>
        (s, v) => {
          if (s < 0.03 || s > leg.length - 0.03) return undefined;
          const p = leg.at(s),
            low = world.height(p.x, p.z),
            H = topAt(s) - low;
          if (!(H > 0.05) || v < -0.03) return undefined;
          const nx = -p.tz * q,
            nz = p.tx * q,
            /* 墙头的棱是圆的：越过棱的时候朝向慢慢转过去 */
            R = 0.03,
            over = (v - H) / (2 * h),
            across = v <= H ? 1 : over >= 1 ? -1 : 1 - 2 * over,
            y = v <= H ? v : over >= 1 ? H - (v - H - 2 * h) : H,
            up =
              v <= H
                ? T.MathUtils.smoothstep(v, H - R, H + R)
                : 1 - T.MathUtils.smoothstep(v, H + 2 * h - R, H + 2 * h + R),
            side = v <= H + h ? 1 : -1;
          if (y < 0) return undefined;
          return {
            p: new T.Vector3(p.x + nx * h * across, low + y, p.z + nz * h * across),
            n: new T.Vector3(nx * side * (1 - up), up, nz * side * (1 - up)).normalize(),
          };
        },
      H0 = (s: number) => {
        const p = leg.at(s);
        return topAt(s) - world.height(p.x, p.z);
      },
      /** 从头开始隔 each 米一根，墙砌到哪种到哪。first 是再短也至少有一根 */
      along = (each: number, kind: number, first: boolean, fn: (r: Dice, i: number, u: number) => void) => {
        for (let i = 0; ; i++) {
          const r = luckOf(o.seed * 91 + 17 + kind, li, i),
            u = (i + r.of(0.25, 0.75)) * each;
          if (u < leg.length - 0.08) fn(r, i, u);
          else {
            if (!i && first) fn(r, i, leg.length / 2);
            return;
          }
        }
      },
      /* 往上爬的：两侧轮着来 */
      many = (0.35 + amount * 2.2 + amount * amount * 4) * Math.min(1, amount * 6);
    along(1 / many, 0, amount > 0.04 && li === 0, (r, i, u) => {
      const q = (i + li) % 2 ? -1 : 1,
        H = H0(u);
      if (!(H > 0.08)) return;
      const lean = r.of(0.25, 0.75) * (r() < 0.5 ? 1 : -1) * (1 - 0.5 * amount),
        /* 爬得满时分两层：底下一层暗、贴着墙，上面一层亮、垫高一点 */
        low = amount > 0.45 && (i >> 1) % 2 === 0;
      plant(
        creep(face(q), {
          u,
          v: 0,
          heading: Math.PI / 2 + lean,
          length: H * r.of(0.95, 1.4) + h * 1.6 * r() ** 2 + amount * 0.25,
          wander: 0.55,
          seed: Math.floor(r() * 1e6),
        }),
        Math.floor(r() * 1e6),
        {
          dense: 0.8 + amount * 0.4,
          shoots: 2 + amount * 2.4,
          under: low ? amount * 0.9 : 0,
          lift: low ? 0 : Math.max(0, amount - 0.45) * 0.05,
        },
      );
    });
    /* 从墙头垂下来的：藤多了才有 */
    if (amount <= 0.32) return;
    along(1 / ((amount - 0.3) * 6.5), 5, false, (r, i, u) => {
      const q = i % 2 ? 1 : -1,
        H = H0(u);
      if (!(H > 0.12)) return;
      plant(
        creep(face(q), {
          u,
          v: H + h * r.of(0.5, 1.4),
          heading: -Math.PI / 2 + r.of(-0.3, 0.3),
          length: h + H * r.of(0.35, 0.85),
          wander: 0.3,
          seed: Math.floor(r() * 1e6),
        }),
        Math.floor(r() * 1e6),
        { dense: 1.2, hang: true, shoots: 1, lift: Math.max(0, amount - 0.45) * 0.07 },
      );
    });
  });
  return { puts, own };
};

/** 墙脚下：一串挨着的椭圆，草贴着墙长，边上露一线土 */
export const underWall = (cells: Cell[], h: number): { feet: Foot[]; blocks: Block[] } => {
  const feet: Foot[] = [],
    blocks: Block[] = [];
  for (const c of cells) {
    if (c.row !== 0) continue;
    const half = h * c.thick,
      k = Math.max(1, Math.round(c.w / (half * 1.6)));
    for (let i = 0; i < k; i++) {
      const s = ((i + 0.5) / k - 0.5) * c.w;
      feet.push({
        x: c.x + c.tx * s,
        z: c.z + c.tz * s,
        rx: Math.max(half * 0.9, (c.w / k) * 0.72),
        rz: half * 0.98,
        yaw: -Math.atan2(c.tz, c.tx),
        ...BARE,
        dark: 0.5,
      });
    }
  }
  /* 挡球：每隔半个墙厚立一根柱子，到这里的墙头那么高 */
  for (const c of cells) {
    if (c.row !== 0) continue;
    const n = Math.max(1, Math.round(c.w / h));
    let top = c.y1;
    for (const d of cells)
      if (
        Math.abs((d.x - c.x) * c.tx + (d.z - c.z) * c.tz) < (c.w + d.w) / 2 &&
        Math.abs((d.x - c.x) * -c.tz + (d.z - c.z) * c.tx) < h
      )
        top = Math.max(top, d.y1);
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n - 0.5) * c.w;
      blocks.push({ t: "post", x: c.x + c.tx * s, z: c.z + c.tz * s, r: h * c.thick, top: top - c.y0 });
    }
  }
  return { feet, blocks };
};
