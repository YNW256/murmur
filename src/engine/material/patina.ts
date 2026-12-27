import * as T from "three";
import { dice, type Dice } from "../kit/clay";
import { shared } from "./shared";

/**
 * 旧痕图：每种料一张，网页打开以后用程序画出来，着色器只管查。没有图片文件，也不拖慢开场：分成一小段一小段画。
 *
 * 图上存的不是颜色，是“磨损的先后和样子”：离中间值（128）越远的地方，磨得越早。
 * 滑块只是一道门槛，拿去和图比，所以拉动是连着变的，网格一个点也不用重造。
 * 图首尾相接，可以一直铺下去；远处用它自己缩小的那几级，自然变淡，不闪。
 *
 * 要给别的料加一张（灰泥的斑驳）：写一个 Recipe，加进 RECIPES，
 * shared.ts 里添一个 uPatina…，在 things.ts 的 surfaceColour 里照 stoneSkin、woodSkin 那样查。
 */
type Recipe = {
  /** 边长多少个点 */ size: number;
  /** 竖着多少个点，不写就是方的。木纹顺着长，竖着不用那么密 */ tall?: number;
  /** 画好以后放进哪个 uniform */ into: T.IUniform;
  /** 往上画。画一段歇一下 */ paint(s: Sheet): Generator<void, void>;
};

/** 一条边：里面的点满足 x * a + y * b <= d */
type Side = [a: number, b: number, d: number];
type Dab = {
  /** 画在第几个通道 */ on: 0 | 1 | 2 | 3;
  /** 正中在哪，占图的几成 */ x: number;
  y: number;
  /** 离正中最远多少 */ reach: number;
  sides: Side[];
  /** 画成多少，-1 到 1 */ value: number;
  /** 盖住几成 */ cover?: number;
  /** 朝这个方向慢慢实起来，另一头淡没了：一边利、一边虚。长度是一共走多远的倒数 */ fade?: [number, number];
};
/** 顺着木纹的一条：两头收尖，中心线跟着纹理弯。位置、长短都是占图的几成 */
type Strand = {
  on: 0 | 1 | 2 | 3;
  /** 竖着从哪到哪 */ from: number;
  long: number;
  /** 走到竖着 v 的地方，中心在横着的哪里 */ at(v: number): number;
  /** 走到几成（0 到 1）时有多宽，是半宽 */ wide(t: number): number;
  value: number;
  cover?: number;
  /** 哪一边是虚的：-1 左，1 右，0 两边都利 */ soft?: -1 | 0 | 1;
};
/** 一张首尾相接的图，四个通道各画各的 */
export class Sheet {
  readonly px: Uint8Array;
  constructor(
    readonly size: number,
    readonly tall = size,
  ) {
    this.px = new Uint8Array(size * tall * 4).fill(128);
  }
  /** 顺着木纹画一条 */
  strand({ on, from, long, at, wide, value, cover = 1, soft = 0 }: Strand) {
    const { size: n, tall: m, px } = this,
      ink = 128 + value * 127,
      last = Math.floor((from + long) * m);
    for (let v = Math.ceil(from * m); v <= last; v++) {
      const y = v / m,
        half = wide((y - from) / long) * n;
      if (half < 0.04) continue;
      const x = at(y) * n,
        row = (((v % m) + m) % m) * n;
      for (let u = Math.floor(x - half - 0.5); u <= x + half + 0.5; u++) {
        const d = u + 0.5 - x;
        /* 不到一个点宽的，按盖住几成淡下去，才收得成一个尖 */
        let t = cover * Math.min(1, half + 0.5 - Math.abs(d), half * 2);
        if (t <= 0) continue;
        if (soft) t *= Math.min(1, Math.max(0, 0.5 - (soft * d) / (2 * half)) * 1.35);
        const i = (row + (((u % n) + n) % n)) * 4 + on;
        px[i] += (ink - px[i]) * t + (ink > px[i] ? 0.5 : 0);
      }
    }
  }
  /** 画一个凸的小块，后画的盖在先画的上面 */
  dab({ on, x, y, reach, sides, value, cover = 1, fade }: Dab) {
    const { size: n, px } = this,
      ink = 128 + value * 127,
      far = Math.ceil(reach * n) + 1,
      [cx, cy] = [x * n, y * n],
      many = sides.length,
      [gx, gy] = fade ? [fade[0] / n, fade[1] / n] : [0, 0];
    for (let v = Math.floor(cy - far); v <= cy + far; v++) {
      const dy = v + 0.5 - cy;
      /* 这一行从哪到哪碰得着，从哪到哪是整个盖住的（边上那一两个点才要算盖住几成） */
      let from = -far,
        to = far,
        solid = -far,
        end = far;
      for (let k = 0; k < many; k++) {
        const [a, b, d] = sides[k],
          left = d * n - b * dy;
        if (a > 1e-6) {
          to = Math.min(to, (left + 0.5) / a);
          end = Math.min(end, (left - 0.5) / a);
        } else if (a < -1e-6) {
          from = Math.max(from, (left + 0.5) / a);
          solid = Math.max(solid, (left - 0.5) / a);
        } else if (left < -0.5) to = -Infinity;
        else if (left < 0.5) end = -Infinity;
      }
      const row = (((v % n) + n) % n) * n,
        last = cx + to - 0.5;
      for (let u = Math.ceil(cx + from - 0.5); u <= last; u++) {
        const dx = u + 0.5 - cx;
        let t = cover;
        if (dx < solid || dx > end) {
          let edge = 1;
          for (let k = 0; k < many; k++) {
            const q = sides[k],
              l = q[2] * n + 0.5 - q[0] * dx - q[1] * dy;
            if (l < edge) edge = l;
          }
          if (edge <= 0) continue;
          t *= edge;
        }
        if (fade) {
          const f = 0.5 + gx * dx + gy * dy;
          if (f <= 0) continue;
          if (f < 1) t *= f;
        }
        const i = (row + (((u % n) + n) % n)) * 4 + on;
        px[i] += (ink - px[i]) * t + (ink > px[i] ? 0.5 : 0);
      }
    }
  }
}

/* ---------- 几种小块 ---------- */
/** 随手切出来的一小片：几条直边，长短不一 */
const chunk = (r: Dice, size: number, many: number, long = 1, turn = r() * 6.283): Side[] =>
  Array.from({ length: many }, (_, k) => {
    const a = ((k + (r() - 0.5) * 0.6) / many) * 6.283,
      [x, y] = [Math.cos(a), Math.sin(a) * long],
      l = Math.hypot(x, y),
      [c, s] = [Math.cos(turn), Math.sin(turn)];
    return [(x * c - y * s) / l, (x * s + y * c) / l, (size / l) * r.of(0.6, 1.05)];
  });

/**
 * 石头。红：一个大面里深浅不同的小片，边一头利一头虚。绿：棱上的浅色往面里漫到哪停，一小片一小片的，所以边是碎的。
 * 蓝：铅笔排线。透明：缺口和短裂纹，一半暗一半亮，看着才是凹进去的。
 * 红、透明按 PIECES 米铺一张，绿、蓝按 LINES 米铺一张，见 stoneSkin
 */
export const PIECES = 1.3,
  LINES = 0.62;
function* stone(s: Sheet): Generator<void, void> {
  const r = dice(20261224),
    spot = () => [r(), r()] as const;
  /* 小片：先大后小。有的利边上带一道细细的亮，像真的折过去一点 */
  for (const [many, small, big, most] of [
    [120, 0.075, 0.14, 0.85],
    [150, 0.035, 0.075, 1],
  ])
    for (let i = 0; i < many; i++) {
      const [x, y] = spot(),
        size = r.of(small, big) / PIECES,
        way = r() * 6.283,
        [wx, wy] = [Math.cos(way), Math.sin(way)],
        soft = r.of(0.5, 0.9) / size,
        sides = chunk(r, size, 5 + Math.floor(r() * 2), r.of(0.7, 1.4)),
        one = { on: 0 as const, x, y, reach: size * 1.5 };
      s.dab({
        ...one,
        sides,
        value: (r() < 0.5 ? -1 : 1) * r.of(0.3, 1) * most,
        fade: [wx * soft, wy * soft],
      });
      const [a, b, d] = sides.reduce((m, q) => (q[0] * wx + q[1] * wy > m[0] * wx + m[1] * wy ? q : m)),
        thin = r.of(0.0025, 0.005) / PIECES,
        turn = (r() < 0.5 ? -1 : 1) * r.of(0.5, 1) * (1 / size);
      if (r() < 0.55)
        s.dab({
          ...one,
          sides: [...sides, [-a, -b, thin - d]],
          value: 1,
          cover: r.of(0.4, 0.8),
          fade: [-b * turn, a * turn],
        });
      yield;
    }
  /* 碎边：越小的画在越上面 */
  for (const [many, small, big, cover] of [
    [330, 0.03, 0.065, 1],
    [500, 0.008, 0.02, 0.6],
  ])
    for (let i = 0; i < many; i++) {
      const [x, y] = spot(),
        size = r.of(small, big) / LINES;
      const way = r() * 6.283,
        soft = r.of(0.5, 1.2) / size;
      s.dab({
        on: 1,
        x,
        y,
        reach: size * 1.4,
        sides: chunk(r, size, 5 + Math.floor(r() * 3), r.of(1, 1.5)),
        value: r() * 2 - 1,
        cover,
        fade: [Math.cos(way) * soft, Math.sin(way) * soft],
      });
      if (i % 16 === 0) yield;
    }
  /* 排线：粗的隔几米看得见，细的凑近看 */
  for (const [many, long, wide, cover] of [
    [900, 0.045, 0.0026, 0.6],
    [4200, 0.022, 0.0011, 0.75],
  ])
    for (let i = 0; i < many; i++) {
      const [x, y] = spot(),
        l = (long * r.of(0.5, 1.2)) / LINES,
        w = (wide * r.of(0.7, 1.4)) / LINES,
        turn = r.of(-0.13, 0.13) + 0.16 * Math.sin((x + y) * 6.283),
        [c, d] = [Math.cos(turn), Math.sin(turn)],
        /* 两头尖、中间鼓的一笔 */
        tip = (w / l) * 1.5;
      s.dab({
        on: 2,
        x,
        y,
        reach: l * 0.7,
        sides: [-1, 1].flatMap((q) =>
          [-tip, 0, tip].map((k): Side => {
            const m = Math.hypot(1, k);
            return [(-d * q + c * k) / m, (c * q + d * k) / m, (k ? w * 1.25 : w) / m];
          }),
        ),
        value: r() * 2 - 1,
        cover,
      });
      if (i % 16 === 0) yield;
    }
  /* 缺口、裂纹：最里头暗，往下慢慢浅回来，底下的沿接住一点光，看着才是凹进去的 */
  for (const [many, small, big, long, stretch] of [
    [240, 0.008, 0.022, 1, 1.6],
    [110, 0.016, 0.04, 5, 9],
  ])
    for (let i = 0; i < many; i++) {
      const [x, y] = spot(),
        size = r.of(small, big) / PIECES,
        turn = r.of(-0.8, 0.8),
        [ux, uy] = [-Math.sin(turn), Math.cos(turn)],
        long2 = r.of(long, stretch),
        sides = chunk(r, size, 5, long2, turn),
        deep = r.of(0.35, 1),
        /* 从上沿往下淡：半宽是 size / long2 */
        down = (0.6 * long2) / size;
      s.dab({ on: 3, x, y, reach: size * 1.4, sides, value: -deep, fade: [ux * down, uy * down] });
      s.dab({
        on: 3,
        x: x - (ux * size * 0.75) / long2,
        y: y - (uy * size * 0.75) / long2,
        reach: size,
        sides: chunk(r, size * 0.8, 4, long2 * 3.5, turn),
        value: deep * 0.7,
        cover: 0.8,
      });
      if (i % 4 === 0) yield;
    }
}
/**
 * 木头。横着铺 ACROSS 米、顺着纹理铺 ALONG 米。
 * 红：宽宽淡淡的色带，一边利一边虚，顺着纹理弯，遇到节疤绕过去。绿：细长的深线，两头收尖；越深的越早露出来。
 * 蓝：树皮的裂纹和翘起来的薄片。透明：极细的笔触，凑得很近才看得见；绳子的毛丝也查它。
 */
export const ACROSS = 0.6,
  ALONG = 1.8;
/** 节疤：横着、竖着在哪（占几成），多大（米） */
const KNOTS = [
  [0.13, 0.21, 0.0062],
  [0.47, 0.72, 0.0048],
  [0.8, 0.42, 0.0072],
  [0.66, 0.05, 0.004],
];
/** 横着差多少，首尾相接地算，-0.5 到 0.5 */
const gap = (a: number, b: number) => a - b - Math.round(a - b);
/** 本来在横着 x 处的一条纹理，走到竖着 v 的地方歪到了哪 */
const flow = (x: number, v: number) => {
  const a = x * 6.2832,
    b = v * 6.2832;
  let off =
    0.011 * Math.sin(b + 1.3 * Math.sin(a) + 0.8) +
    0.005 * Math.sin(b * 3 + 1.7 * Math.sin(a + 2) + a) +
    0.0016 * Math.sin(b * 8 + a * 3);
  for (const [kx, kv, r] of KNOTS) {
    const d = gap(x, kx) * ACROSS,
      up = (gap(v, kv) * ALONG) / (r * 6);
    if (Math.abs(up) < 3) off += Math.sign(d || 1) * r * 1.5 * Math.exp(-up * up - Math.abs(d) / (r * 3.2));
  }
  return x + off / ACROSS;
};
function* wood(s: Sheet): Generator<void, void> {
  const r = dice(20261226),
    /* 两头尖、中间鼓；skew 是鼓在前头还是后头 */
    spindle = (w: number, skew: number, p: number) => (t: number) =>
      w * Math.sin(Math.PI * Math.min(1, Math.max(0, t)) ** skew) ** p;
  /* 色带：先宽后窄。一条带子的利边常常跟着一根细线 */
  for (const [many, thin, fat, short, most] of [
    [34, 0.014, 0.036, 0.4, 0.95],
    [26, 0.005, 0.012, 0.22, 0.9],
  ])
    for (let i = 0; i < many; i++) {
      const x = r(),
        from = r(),
        long = r.of(short, short * 2),
        w = r.of(thin, fat) / 2 / ACROSS,
        drift = r.of(-0.012, 0.012) / ACROSS,
        shape = spindle(w, r.of(0.7, 1.4), 0.55),
        at = (v: number) => flow(x, v) + drift * Math.sin((v - from) * 5),
        soft = r() < 0.5 ? -1 : 1,
        value = (r() < 0.58 ? -1 : 1) * r.of(0.35, 1) * most;
      s.strand({ on: 0, from, long, at, wide: shape, value, cover: 0.85, soft });
      if (r() < 0.24)
        s.strand({
          on: 1,
          from: from + long * r.of(0.05, 0.3),
          long: long * r.of(0.4, 0.65),
          at: (v) => at(v) - soft * shape((v - from) / long) * 0.96,
          wide: spindle(r.of(0.0007, 0.0012) / ACROSS, 1, 0.8),
          value: -r.of(0.3, 0.75),
        });
      yield;
    }
  /* 细长的深线：一边深，另一边挨着一丝亮，看着是裂开的缝，不是画上去的线。一块板上两三根就够，多了像刮痕 */
  for (let i = 0; i < 120; i++) {
    const x = r(),
      from = r(),
      long = r.of(0.3, 1) ** 1.6 * 0.46,
      deep = 0.22 + 0.78 * r() ** 1.5,
      w = (0.0007 + 0.0014 * deep * r.of(0.6, 1)) / ACROSS,
      drift = r.of(-0.006, 0.006) / ACROSS,
      at = (v: number) => flow(x, v) + drift * Math.sin((v - from) * 9 + i),
      wide = spindle(w, r.of(0.6, 1.6), 0.75);
    s.strand({ on: 1, from, long, at: (v) => at(v) + 0.0011 / ACROSS, wide, value: deep * 0.55 });
    s.strand({ on: 1, from, long, at, wide, value: -deep });
    if (i % 4 === 0) yield;
  }
  /* 节疤：竖着的一只小眼睛，中间深，边上一圈淡淡的线 */
  for (const [x, v, big] of KNOTS) {
    const eye = (on: 0 | 1, k: number, value: number, cover: number, soft?: -1 | 1) =>
      s.strand({
        on,
        from: v - (big * 2.6 * k) / ALONG,
        long: (big * 5.2 * k) / ALONG,
        at: (y) => x + ((0.0012 * Math.sin((y - v) * 200)) / ACROSS) * k,
        wide: (t) => ((big * k) / ACROSS) * Math.sin(Math.PI * t) ** 0.8,
        value,
        cover,
        soft,
      });
    eye(1, 1, -0.5, 1);
    eye(1, 0.8, 0, 1);
    eye(0, 1, -0.55, 1);
    eye(0, 0.62, -1, 1, 1);
    yield;
  }
  /* 树皮：长裂纹接着长裂纹，歪歪扭扭；裂纹一侧的皮翘起来，接住一点光 */
  for (let i = 0; i < 105; i++) {
    const x = r(),
      from = r(),
      long = r.of(0.05, 0.24),
      deep = r.of(0.35, 1),
      w = r.of(0.0012, 0.0034) / ACROSS,
      wave = r.of(0.002, 0.006) / ACROSS,
      beat = r.of(20, 46),
      at = (v: number) => flow(x, v) + wave * Math.sin(v * beat + i),
      wide = spindle(w, r.of(0.6, 1.5), 0.6),
      side = r() < 0.7 ? 1 : -1,
      lip = r.of(0.004, 0.011) / ACROSS;
    s.strand({
      on: 2,
      from: from - 0.01,
      long: long * r.of(0.7, 1),
      at: (v) => at(v) + side * lip * 0.9,
      wide: spindle(lip, 1, 0.5),
      value: deep * r.of(0.35, 0.8),
      soft: side as 1 | -1,
    });
    s.strand({ on: 2, from, long, at, wide, value: -deep });
    if (i % 3 === 0) yield;
  }
  /* 极细的笔触 */
  for (let i = 0; i < 5200; i++) {
    const x = r(),
      from = r();
    s.strand({
      on: 3,
      from,
      long: r.of(0.008, 0.035),
      at: (v) => x + (flow(x, from) - x) + (v - from) * 0.02,
      wide: spindle(r.of(0.0005, 0.0011) / ACROSS, 1, 0.6),
      value: r() * 2 - 1,
      cover: 0.8,
    });
    if (i % 40 === 0) yield;
  }
}
const RECIPES: Recipe[] = [
  { size: 1024, into: shared.uPatinaStone, paint: stone },
  { size: 768, tall: 1024, into: shared.uPatinaWood, paint: wood },
];

/** 一段一段画，画完一张换上一张。返回画好的那几张 */
export function* painted(): Generator<void, Sheet[]> {
  const all: Sheet[] = [];
  for (const { size, tall = size, into, paint } of RECIPES) {
    const s = new Sheet(size, tall),
      t = new T.DataTexture(s.px, size, tall);
    yield* paint(s);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    into.value = t;
    all.push(s);
  }
  return all;
}
/** 每次歇之前最多画多少毫秒；画好以后多久淡进来 */
const EACH = 4,
  FADE = 350;
let steps: Generator<void, Sheet[]> | undefined,
  done = false;
/** 开始画。只画一次，全场共用。redraw 在每次该重画一帧时叫；now 是一口气画完，拍照用 */
export const paintPatina = (redraw: () => void, now = false) => {
  if (done || (steps && !now)) return;
  const { uPatinaOn } = shared,
    first = !steps,
    todo = (steps ??= painted()),
    fade = (from: number) => () => {
      uPatinaOn.value = Math.min(1, (performance.now() - from) / FADE);
      redraw();
      if (uPatinaOn.value < 1) requestAnimationFrame(fade(from));
    },
    work = () => {
      if (done) return;
      const until = now ? Infinity : performance.now() + EACH;
      while (performance.now() < until) if ((done = !!todo.next().done)) break;
      if (!done) return void setTimeout(work, 8);
      /* 一口气画完的不用淡进来 */
      fade(now ? -FADE : performance.now())();
    };
  if (first || now) work();
};
