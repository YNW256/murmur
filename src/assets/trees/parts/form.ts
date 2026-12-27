import * as T from "three";
import { dice } from "../../../engine/kit/clay";
import type { Lump } from "../../../engine/kit/clay";
import type { WoodInk } from "../../../engine/kit/limb";
import type { Detail, Knob } from "../../../engine/things/types";
import { Bark, flat } from "./bark";
import { scatter, type Crown, type dome } from "./crown";
import { branch, trunk } from "./trunk";

/**
 * 树形：几根干、几团叶子、怎么搭在一起。圆冠的树、花树、果树、秋树、橡树、柠檬树都从这里来。
 * 先摆叶团，再让树干各自伸到自己那一团里，别的团由枝杈托着
 */
export const FORMS: [string, string][] = [
  ["one", "独干"],
  ["lean", "歪脖子"],
  ["twin", "双干"],
  ["clump", "丛生"],
];
export const SHAPES: [string, string][] = [
  ["one", "一团"],
  ["two", "两团"],
  ["three", "三团"],
  ["stack", "上下两团"],
  ["side", "偏一边"],
  ["gap", "缺一角"],
];
export const formKnob = (roam: string[], only = FORMS.map((f) => f[0])): Knob => ({
  t: "sel",
  key: "form",
  name: "树干样子",
  at: "one",
  options: FORMS.filter(([k]) => only.includes(k)),
  zone: "trunk",
  roam,
});
export const shapeKnob = (roam: string[], only = SHAPES.map((f) => f[0])): Knob => ({
  t: "sel",
  key: "shape",
  name: "树冠样子",
  at: "one",
  options: SHAPES.filter(([k]) => only.includes(k)),
  zone: "crown",
  roam,
});

export type Blob = { at: T.Vector3; R: number; squash: number };
/** p 在哪一团里多深：1 正好在表面 */
export const deepIn = (p: T.Vector3, b: Blob) =>
  Math.hypot(p.x - b.at.x, (p.y - b.at.y) / b.squash, p.z - b.at.z) / b.R;
/** 相对正中：往旁边、往上、往前几个半径，自己多大，比别的扁多少 */
type Spot = [side: number, up: number, front: number, big: number, flat?: number];
const SPOTS: Record<string, Spot[]> = {
  one: [[0, 0, 0, 1]],
  two: [
    [-0.36, 0.04, 0, 0.84],
    [0.7, -0.26, 0.1, 0.6],
  ],
  three: [
    [0.02, 0.36, -0.06, 0.74],
    [-0.7, -0.16, 0.06, 0.6],
    [0.64, -0.1, 0.2, 0.56],
  ],
  stack: [
    [-0.04, -0.12, 0, 0.88],
    [0.12, 0.84, 0, 0.56],
  ],
  side: [
    [0.34, 0.02, 0, 0.86],
    [-0.58, -0.34, 0.12, 0.4],
  ],
  gap: [
    [0.02, -0.16, 0, 0.92, 0.84],
    [0.42, 0.46, 0, 0.54],
  ],
};
export type Frame = {
  stems: { path: T.Vector3[]; thick: number }[];
  blobs: Blob[];
  /** 哪一侧是“看头”：歪过去、伸出去的那边 */ side: number;
};
/** 不是独干一团的，才走这里：独干一团的写法在 round-tree.ts，一点没动 */
export const frame = (o: {
  i: number;
  /** 树干多高、叶团多大 */ H: number;
  R: number;
  squash: number;
  thick: number;
  form: string;
  shape: string;
}): Frame => {
  const { i, H, R, squash, form, shape, thick } = o,
    r = dice(i * 101 + 57),
    /* 左右错开的方向：种下去时正脸朝前，左右才看得出来 */
    side = (i % 2 ? Math.PI : 0) + r.of(-0.45, 0.45),
    S = flat(side),
    F = flat(side + 1.57),
    lean = form === "lean" ? 0.3 * H + 0.06 : 0,
    /* 歪脖子：树冠跟着歪过去；脚还在原地 */
    mid = S.clone()
      .multiplyScalar(lean)
      .setY(H + R * squash * 0.76),
    blobs = (SPOTS[shape] ?? SPOTS.one).map(([a, up, f, big, thin]): Blob => {
      const k = big * r.of(0.96, 1.04);
      return {
        at: mid
          .clone()
          .addScaledVector(S, a * R)
          .addScaledVector(F, f * R)
          .setY(mid.y + up * R * squash),
        R: R * k,
        squash: squash * (thin ?? 1),
      };
    }),
    into = (b: Blob, k = 0.3) => b.at.clone().setY(b.at.y + b.R * b.squash * k),
    way = (a: number, y: number, f = 0) => S.clone().multiplyScalar(a).addScaledVector(F, f).setY(y);
  if (form === "twin") {
    /* 从脚下分成两根，各托一团；只有一团就都伸进去 */
    const wide = blobs.length > 1 ? 0 : R * 0.36,
      two = [blobs[0], blobs[1] ?? blobs[0]].map((b, k) => {
        const s = k ? 1 : -1,
          top = into(b, 0.1).addScaledVector(S, s * wide),
          dx = top.dot(S);
        return {
          /* 先往外张，再直起来：两根合起来像一只酒杯，不是一个直直的“V” */
          path: [
            way(s * thick * 0.35, -0.05),
            way(s * thick * 0.5 + dx * 0.28, H * 0.2, s * 0.015),
            way(dx * 0.72 + s * thick * 0.25, H * 0.56, r.of(-0.05, 0.05)),
            way(dx * 0.92, H * 0.98, top.dot(F) * 0.6 + r.of(-0.04, 0.04)),
            top,
          ],
          thick: thick * (k ? 0.7 : 0.88),
        };
      });
    /* 两根要是伸向同一边，就分不开了 */
    return { stems: two, blobs, side };
  }
  if (form === "clump") {
    const n = 3 + (i % 2),
      stems = Array.from({ length: n }, (_, k) => {
        const b = blobs[k % blobs.length],
          a = side + (k / n) * 6.2832 + r.of(-0.2, 0.2),
          own = blobs.length > 1 && k < blobs.length ? 0.12 : 0.42,
          top = into(b, 0).add(flat(a, b.R * own));
        return {
          path: [
            flat(a, thick * 0.6, -0.05),
            flat(a, thick * 0.9, H * 0.22).lerp(top.clone().setY(H * 0.22), 0.26),
            flat(a + r.of(-0.5, 0.5), thick * 1.3, H * 0.6).lerp(top.clone().setY(H * 0.6), 0.66),
            flat(a + r.of(-0.5, 0.5), thick * 1.1, H * 1.0).lerp(top.clone().setY(H * 1.0), 0.88),
            top,
          ],
          thick: thick * r.of(0.5, 0.66),
        };
      });
    return { stems, blobs, side };
  }
  const head = into(blobs[0], 0.2),
    bow = r.of(0.02, 0.05),
    path =
      form === "lean"
        ? [
            way(0, -0.05),
            way(-0.05 * H, H * 0.16, bow),
            way(0.02 * H, H * 0.4),
            way(lean * 0.72, H * 0.7, -bow),
            way(lean * 0.98, H * 0.98),
            head,
          ]
        : [
            way(0, -0.05),
            way(-bow * 0.5, H * 0.35, bow * 0.5),
            way(bow, H * 0.8, -bow * 0.5),
            head
              .clone()
              .setY(Math.min(head.y, H * 1.3))
              .lerp(way(0, H * 1.3), 0.4),
            head,
          ];
  return { stems: [{ path, thick }], blobs, side };
};
/** 照着 frame 把树干和枝杈做出来，返回第一根干的皮，好往上加东西 */
export const erect = (
  l: Lump,
  f: Frame,
  o: { i: number; H: number; colours: WoodInk; shade: number; flare?: number; detail: Detail },
) => {
  const { H, colours, shade, detail, i } = o,
    r = dice(i * 101 + 311),
    barks = f.stems.map((s, k) => {
      const from = l.solid.idx.length;
      trunk(
        l.solid,
        {
          path: s.path,
          thick: s.thick,
          slim: f.stems.length > 1,
          taper: 0.52,
          flare: o.flare ?? 1.3,
          toes: 4 + ((i + k) % 2),
          turn: r() * 6,
          colours,
          shade,
          seed: i + 1 + k * 3,
        },
        detail,
      );
      return new Bark(l.solid, s.path, colours, from, detail);
    });
  /* 没有自己那根干的叶团：从最近的干上分一根枝过去 */
  f.blobs.forEach((b, k) => {
    if (f.stems.length > k && (k || f.stems.length > 1)) return;
    if (!k) return;
    const stem = f.stems
        .map((s, n) => ({ s, n, far: Math.hypot(s.path.at(-1)!.x - b.at.x, s.path.at(-1)!.z - b.at.z) }))
        .sort((a, c) => a.far - c.far)[0],
      low = b.at.y - b.R * b.squash,
      y = Math.min(H * r.of(0.7, 0.86), Math.max(H * 0.45, low - b.R * 0.1)),
      from = barks[stem.n].core(y);
    branch(
      l.solid,
      {
        from,
        to: b.at.clone().setY(b.at.y - b.R * b.squash * 0.25),
        thick: stem.s.thick * 0.56,
        stem: stem.s.thick * 0.92,
        sag: 0.1,
        colours,
        shade,
        seed: i * 9 + k,
      },
      detail,
    );
  });
  return barks;
};

/** 树冠外面匀匀地挑 n 处，给花、果子用：从哪一团的正中、往哪边 */
export const perches = (
  domes: (ReturnType<typeof dome> & Blob)[],
  n: number,
  top: number,
  low: number,
  seed: number,
): { from: T.Vector3; out: T.Vector3 }[] => {
  if (domes.length === 1) {
    const [d] = domes;
    return scatter(n, top, low, seed).map((dir) => ({
      from: d.at,
      out: d.spot(dir, 1).sub(d.at).normalize(),
    }));
  }
  const all = domes.reduce((s, d) => s + d.R * d.R, 0),
    out: { from: T.Vector3; out: T.Vector3 }[] = [];
  domes.forEach((d, k) => {
    /* 有一些会落在别的团里头，不要；所以多撒几处 */
    const want = Math.round((n * d.R * d.R) / all),
      got = scatter(Math.ceil(want * 1.35), top, low, seed + k * 17)
        .map((dir) => ({ from: d.at, out: d.spot(dir, 1).sub(d.at).normalize(), p: d.spot(dir, 1.02) }))
        .filter(({ p }) => domes.every((q) => q === d || deepIn(p, q) > 1.02));
    out.push(...got.slice(0, want));
  });
  return out;
};
export type { Crown };
