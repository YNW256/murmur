import * as T from "three";
import { blend, dice, ink, place, smooth, type Solid } from "../../engine/kit/clay";
import type { StoneInk } from "../../engine/kit/stone";
import {
  num,
  on,
  str,
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Values,
} from "../../engine/things/types";
import { climb } from "./lean";
import { colour, count, house, LOWER, metres, roams, type Build } from "./common";
import { hemBox } from "./hem";
import { drum, turned, vec } from "./slab";
import { block, stoneInk } from "./wall";

/** 一根柱子：方座、圆墩、带浅槽的柱身、柱头。broken 是断在几成高 */
const column = (
  into: Solid,
  o: {
    x: number;
    z: number;
    y: number;
    r: number;
    tall: number;
    broken?: number;
    stone: StoneInk;
    seed: number;
    detail: Detail;
  },
) => {
  const { x, z, y, r, detail, stone, seed } = o,
    far = detail === 2,
    d = dice(seed * 5 + 1),
    whole = o.broken === undefined,
    H = o.tall * (o.broken ?? 1),
    base = ink(stone.base),
    pale = blend(base, ink(stone.light), 0.65),
    shade = blend(base, ink(stone.shade), 0.6),
    flutes = 10,
    around = far ? 8 : detail ? 20 : flutes * 4,
    cut = d.of(0, 6.283),
    low = 0.13,
    top = whole ? H - 0.1 : H,
    /* 柱身中间微微鼓，往上收 */
    radius = (t: number) => r * (1 - 0.16 * t + 0.03 * Math.sin(t * Math.PI));
  block(into, place([x, y + 0.03, z], d.of(-0.02, 0.02)), [r * 2.7, 0.075, r * 2.7], stone, seed + 1, {
    detail: far ? 2 : 1,
    chop: 0.014,
  });
  turned(
    into,
    [
      [r * 1.22, y + 0.06],
      [r * 1.3, y + 0.085],
      [r * 1.22, y + 0.11],
      [r * 1.04, y + 0.13],
    ],
    far ? 8 : 18,
    { stuff: "stone", crisp: true, m: place([x, 0, z]), seed, ink: (_, n) => (n.y > 0.3 ? pale : base) },
  );
  /* 柱身：一圈点里外起伏就是浅槽；断口是斜的，高低不齐 */
  into.cut();
  const rows = far ? 1 : 4,
    lip = (a: number) =>
      whole ? 0 : (0.5 + 0.5 * Math.cos(a - cut)) * r * 0.9 + Math.sin(a * 3 + cut) * r * 0.16,
    ids = Array.from({ length: rows + 1 }, (_, j) =>
      Array.from({ length: around + 1 }, (_, i) => {
        const a = (i / around) * Math.PI * 2,
          t = j / rows,
          h = low + (top - lip(a) - low) * t,
          R = radius(h / o.tall) * (far ? 0.98 : 1 - 0.055 * (0.5 - 0.5 * Math.cos(a * flutes))),
          groove = far ? 1 : 0.5 + 0.5 * Math.cos(a * flutes),
          s = Math.sin(a),
          c = Math.cos(a),
          tilt = far ? 0 : Math.sin(a * flutes) * 0.42;
        return into.put(
          {
            p: [x + s * R, y + h, z + c * R],
            n: [s * Math.cos(tilt) - c * Math.sin(tilt) * -1, 0.02, c * Math.cos(tilt) - s * Math.sin(tilt)],
            ink: blend(shade, pale, 0.25 + 0.6 * groove),
            skin: [a * R, h],
            open: 0.72 + 0.28 * smooth(0, 0.2, h),
          },
          "stone",
          seed,
        );
      }),
    );
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < around; i++) into.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]);
  if (!whole) {
    /* 断口的面 */
    into.cut();
    const put = (p: T.Vector3) =>
        into.put(
          { p: [p.x, p.y, p.z], n: [0, 1, 0], ink: blend(pale, ink("#fff3df"), 0.25), skin: [p.x, p.z] },
          "stone",
          seed + 3,
        ),
      rim = Array.from({ length: around }, (_, i) => {
        const a = (i / around) * Math.PI * 2,
          h = top - lip(a),
          R = radius(h / o.tall) * 0.99;
        return put(vec(x + Math.sin(a) * R, y + h, z + Math.cos(a) * R));
      }),
      hub = put(vec(x, y + top - r * 0.5, z));
    for (let i = 0; i < around; i++) into.tri(hub, rim[i], rim[(i + 1) % around]);
    return;
  }
  turned(
    into,
    [
      [r * 0.86, y + H - 0.11],
      [r * 0.94, y + H - 0.1],
      [r * 1.22, y + H - 0.055],
      [r * 1.24, y + H - 0.04],
    ],
    far ? 8 : 18,
    { stuff: "stone", m: place([x, 0, z]), seed: seed + 2, ink: (t) => blend(base, pale, t) },
  );
  block(into, place([x, y + H - 0.018, z], d.of(-0.02, 0.02)), [r * 2.6, 0.062, r * 2.6], stone, seed + 4, {
    detail: far ? 2 : 1,
    chop: 0.012,
  });
};
/** 倒在地上的一截柱子 */
const fallen = (
  into: Solid,
  m: T.Matrix4,
  r: number,
  long: number,
  stone: StoneInk,
  seed: number,
  detail: Detail,
) => {
  const base = ink(stone.base),
    pale = blend(base, ink(stone.light), 0.6),
    n = detail === 2 ? 8 : 20;
  turned(
    into,
    [
      [0, -long / 2 + 0.004],
      [r * 0.94, -long / 2],
      [r, -long / 2 + 0.012],
      [r * 0.95, long / 2 - 0.012],
      [r * 0.88, long / 2],
      [0, long / 2 + 0.004],
    ],
    n,
    {
      stuff: "stone",
      crisp: true,
      m: m.clone().multiply(new T.Matrix4().makeRotationZ(Math.PI / 2)),
      seed,
      ink: (_, q) => blend(base, pale, 0.3 + 0.5 * Math.max(0, q.y)),
    },
  );
};
/** 神殿遗迹：几级石台上立着一圈柱子，有的整根、有的断了；还架着一截横梁，后面留着半堵墙，藤爬了上来 */
const build = (v: Values, look: number): Build => {
  const plan = str(v, "plan"),
    R0 = dice(look * 73 + 17),
    W = num(v, "wide"),
    D = plan === "round" ? W : num(v, "deep"),
    H = num(v, "tall"),
    r = num(v, "thick") / 2,
    steps = Math.round(num(v, "steps")),
    rise = 0.09,
    floor = steps * rise,
    stone = stoneInk(str(v, "stone")),
    ruin = num(v, "ruin"),
    round = plan === "round",
    inset = r * 1.7,
    /* 柱位：长方的绕着三面排，后面是墙；圆的绕一圈 */
    spots: { x: number; z: number; a: number }[] = [];
  if (round) {
    const n = Math.max(5, Math.round((Math.PI * (W - inset * 2)) / (r * 5.6)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / n;
      spots.push({ x: Math.sin(a) * (W / 2 - inset), z: Math.cos(a) * (W / 2 - inset), a });
    }
  } else {
    const nx = Math.max(3, Math.round((W - inset * 2) / (r * 5.4)) + 1),
      nz = Math.max(2, Math.round((D - inset * 2) / (r * 5.8)) + 1),
      X = (i: number) => -W / 2 + inset + ((W - inset * 2) * i) / (nx - 1),
      Z = (j: number) => D / 2 - inset - ((D - inset * 2) * j) / (nz - 1);
    for (let i = 0; i < nx; i++) spots.push({ x: X(i), z: Z(0), a: 0 });
    for (let j = 1; j < nz; j++)
      for (const s of [0, nx - 1]) spots.push({ x: X(s), z: Z(j), a: s ? 1.57 : -1.57 });
  }
  const way = look % 2 ? -1 : 1,
    /* 从一头往另一头坏下去：完好的挨在一起，上面才架得住横梁 */
    state = spots.map((p, i) => {
      const worn =
        0.5 +
        (way * p.x) / W +
        (round ? 0.25 * Math.cos(p.a) : -0.12 * (p.z / D)) +
        (R0.at(i + 20) - 0.5) * 0.32;
      if (worn > 1 - ruin * 0.42) return R0.at(i + 40) < 0.35 ? -1 : 0.12 + R0.at(i + 60) * 0.34;
      return worn > 1 - ruin * 0.86 ? 0.42 + R0.at(i + 60) * 0.36 : 1;
    }),
    whole = (i: number) => state[i] === 1,
    near = (a: number, b: number) => Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z) < r * 8.4,
    /* 横梁搭在挨着的两根整柱子上 */
    pairs: [number, number][] = [];
  if (round)
    spots.forEach(
      (_, i) => whole(i) && whole((i + 1) % spots.length) && pairs.push([i, (i + 1) % spots.length]),
    );
  else
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++)
        if (
          whole(i) &&
          whole(j) &&
          near(i, j) &&
          (Math.abs(spots[i].z - spots[j].z) < 0.02 || Math.abs(spots[i].x - spots[j].x) < 0.02)
        )
          pairs.push([i, j]);
  const beams = on(v, "beam") ? pairs : [],
    wall = !round && on(v, "wall"),
    lying = { x: -way * W * -0.34, z: D / 2 + 0.24 + steps * 0.06, yaw: 0.5 * way },
    drop = num(v, "ruin") > 0.25;
  const base = (k: number) => 0.09 * (steps - k);
  return {
    parts: [],
    feet: [
      {
        x: 0,
        z: 0,
        rx: W / 2 + base(0),
        rz: D / 2 + base(0),
        bare: 0.12,
        lush: LOWER,
        dark: 0.45,
        hull: round ? "round" : "box",
      },
      ...(round
        ? []
        : [-1, 1].flatMap((a) =>
            [-1, 1].map((b): Foot => ({
              x: a * W * 0.32,
              z: b * D * 0.32,
              rx: W * 0.2 + base(0),
              rz: D * 0.2 + base(0),
              bare: 0.12,
              lush: LOWER,
              dark: 0.45,
            })),
          )),
      {
        x: 0,
        z: D / 2 + base(0) + 0.12,
        rx: W * 0.24,
        rz: 0.16,
        bare: 0.08,
        lush: LOWER,
        dark: 0,
        door: true,
      },
      ...(drop
        ? [
            {
              x: lying.x,
              z: lying.z,
              rx: 0.22,
              rz: r * 1.1,
              yaw: lying.yaw,
              bare: 0.08,
              lush: LOWER,
              dark: 0.4,
            },
          ]
        : []),
    ],
    blocks: [
      { t: "slab", x: 0, z: 0, rx: W / 2, rz: D / 2, yaw: 0, top: floor },
      ...spots.flatMap((p, i): Block[] =>
        state[i] > 0 ? [{ t: "post", x: p.x, z: p.z, r: r * 1.15, top: floor + H * state[i] }] : [],
      ),
    ],
    hem: [hemBox(W + base(0) * 2 + 0.03, D + base(0) * 2 + 0.03, [{ x: 0, z: D / 2 + 0.05, r: W * 0.2 }])],
    lamps: [],
    *body(into, detail, leafy) {
      const far = detail === 2,
        l = { solid: into, leafy },
        lay = dice(look * 13 + 5),
        put = (
          p: [number, number, number],
          yaw: number,
          size: [number, number, number],
          k: number,
          chop = 0.022,
        ) => block(into, place(p, yaw), size, stone, look * 11 + k, { detail: far ? 2 : 1, chop });
      into.zone = "base";
      /* 石台：一级比一级小，每级几块大石板拼的 */
      for (let k = 0; k < steps; k++) {
        const w = W + base(k) * 2 - 0.0,
          d = D + base(k) * 2,
          y = rise * (k + 0.5);
        if (round) {
          const n = far ? 8 : 14,
            R = w / 2;
          for (let i = 0; i < n; i++) {
            const a = ((i + 0.5 * (k % 2)) / n) * Math.PI * 2;
            put(
              [Math.sin(a) * (R - 0.16), y - 0.02, Math.cos(a) * (R - 0.16)],
              a,
              [((Math.PI * 2 * R) / n) * 0.99, rise + 0.035, 0.33],
              k * 30 + i,
            );
          }
          turned(
            into,
            [
              [R - 0.2, y - 0.05],
              [R - 0.2, rise * (k + 1) - 0.012],
              [0, rise * (k + 1) - 0.012],
            ],
            far ? 10 : 24,
            {
              stuff: "stone",
              crisp: true,
              ink: (_, q) => blend(ink(stone.base), ink(stone.light), q.y > 0.5 ? 0.45 : 0),
            },
          );
        } else {
          for (const s of [-1, 1]) {
            const n = far ? 1 : Math.max(2, Math.round(w / 0.46));
            for (let i = 0; i < n; i++)
              put(
                [-w / 2 + (w * (i + 0.5)) / n, y - 0.02, s * (d / 2 - 0.13)],
                0,
                [(w / n) * 0.992, rise + 0.035, 0.26 * lay.of(0.97, 1.03)],
                k * 40 + i + (s > 0 ? 0 : 15),
              );
            const m = far ? 1 : Math.max(1, Math.round((d - 0.5) / 0.46));
            for (let i = 0; i < m; i++)
              put(
                [s * (w / 2 - 0.13), y - 0.02, -(d - 0.52) / 2 + ((d - 0.52) * (i + 0.5)) / m],
                0,
                [0.26, rise + 0.035, ((d - 0.52) / m) * 0.992],
                k * 40 + i + (s > 0 ? 25 : 32),
              );
          }
          if (k === steps - 1) {
            /* 台面：几排石板，有一两块没了，露着底下的土 */
            const nx = far ? 1 : Math.max(2, Math.round((w - 0.5) / 0.4)),
              nz = far ? 1 : Math.max(1, Math.round((d - 0.5) / 0.4));
            block(into, place([0, y - 0.05, 0]), [w - 0.4, rise, d - 0.4], stoneInk("#a58d74"), 3, {
              detail: 2,
              chop: 0.004,
            });
            for (let i = 0; i < nx; i++)
              for (let j = 0; j < nz; j++) {
                if (!far && lay.at(i * 7 + j + 90) < ruin * 0.24) continue;
                put(
                  [
                    -(w - 0.52) / 2 + ((w - 0.52) * (i + 0.5)) / nx,
                    y - 0.024,
                    -(d - 0.52) / 2 + ((d - 0.52) * (j + 0.5)) / nz,
                  ],
                  0,
                  [((w - 0.52) / nx) * 0.985, rise + 0.028, ((d - 0.52) / nz) * 0.985],
                  k * 40 + 60 + i * 5 + j,
                  0.016,
                );
              }
          }
        }
        yield;
      }
      into.zone = "wall";
      for (const [i, p] of spots.entries()) {
        if (state[i] < 0) {
          put([p.x, floor + 0.03, p.z], 0.1, [r * 2.7, 0.075, r * 2.7], 300 + i, 0.02);
          continue;
        }
        column(into, {
          x: p.x,
          z: p.z,
          y: floor,
          r,
          tall: H,
          broken: whole(i) ? undefined : state[i],
          stone,
          seed: look * 7 + i,
          detail,
        });
        yield;
      }
      /* 横梁：两层，下面一层厚，上面一层挑出来一点 */
      const top = floor + H;
      for (const [k, [a, b]] of beams.entries()) {
        const p = spots[a],
          q = spots[b],
          long = Math.hypot(q.x - p.x, q.z - p.z),
          yaw = Math.atan2(-(q.z - p.z), q.x - p.x),
          mid: [number, number, number] = [(p.x + q.x) / 2, top + 0.075, (p.z + q.z) / 2];
        put(mid, yaw, [long + 0.0, 0.13, r * 1.9], 400 + k, 0.018);
        put(
          [mid[0], mid[1] + 0.098, mid[2]],
          yaw,
          [long + (round ? 0.03 : 0.02), 0.07, r * 2.5],
          430 + k,
          0.016,
        );
      }
      /* 正面的梁上还留着一角山花 */
      const front = beams.filter(
        ([a, b]) => !round && Math.abs(spots[a].z - spots[b].z) < 0.02 && spots[a].z > 0,
      );
      if (front.length && on(v, "gable") && !far) {
        const xs = front.flatMap(([a, b]) => [spots[a].x, spots[b].x]),
          x0 = Math.min(...xs) - r,
          x1 = Math.max(...xs) + r,
          z = spots[front[0][0]].z,
          rows = 3,
          h = 0.095,
          slope = 0.34;
        for (let j = 0; j < rows; j++) {
          /* 中间高、朝没塌的那头斜下去；塌的那头参差着 */
          const a = way > 0 ? x0 + (j * h) / slope : x0 + j * 0.05,
            b = way > 0 ? x1 - j * 0.05 : x1 - (j * h) / slope;
          if (b - a < 0.2) break;
          const n = Math.max(1, Math.round((b - a) / 0.3));
          for (let i = 0; i < n; i++)
            put(
              [a + ((b - a) * (i + 0.5)) / n, top + 0.21 + h * (j + 0.5), z],
              0,
              [((b - a) / n) * 0.985, h - 0.004, r * 1.7],
              460 + j * 9 + i,
              0.02,
            );
        }
      }
      yield;
      /* 后面半堵墙：往塌的那头一级级矮下去 */
      if (wall) {
        const z = -D / 2 + inset,
          from = -W / 2 + inset + r * 1.5,
          to = W / 2 - inset - r * 1.5,
          h = 0.15,
          rows = Math.round((H * 0.62) / h);
        for (let j = 0; j < rows; j++) {
          const t = 1 - (j / rows) ** 0.8 * (0.35 + 0.6 * ruin),
            a = way > 0 ? from : to - (to - from) * t,
            b = way > 0 ? from + (to - from) * t : to,
            n = far ? 1 : Math.max(1, Math.round((b - a) / 0.32)),
            shift = j % 2 ? 0.5 / n : 0;
          for (let i = 0; i < n + (shift ? 1 : 0); i++) {
            const p = Math.max(0, (i - (shift ? 0.5 : 0)) / n),
              q = Math.min(1, (i + 1 - (shift ? 0.5 : 0)) / n);
            put(
              [a + (b - a) * ((p + q) / 2), floor + h * (j + 0.5), z],
              lay.of(-0.02, 0.02),
              [(b - a) * (q - p) * 0.985, h - 0.005, r * 1.7],
              500 + j * 9 + i,
              0.024,
            );
          }
        }
      }
      yield;
      if (drop) {
        fallen(into, place([lying.x, r * 0.86, lying.z], lying.yaw), r * 0.95, 0.42, stone, look + 9, detail);
        if (!far) {
          put([-lying.x * 0.8, 0.05, D / 2 + base(0) + 0.16], 0.7, [0.2, 0.15, 0.17], 610, 0.045);
          put([way * (W / 2 + base(0) + 0.17), 0.04, -D * 0.12], 0.3, [0.17, 0.13, 0.2], 611, 0.045);
        }
      }
      /* 藤：缠着一两根柱子往上爬 */
      const green = Math.round(num(v, "ivy")),
        tall = spots.map((_, i) => i).filter((i) => state[i] > 0.5);
      for (let k = 0; k < Math.min(green, tall.length); k++) {
        const i = tall[(k * 2 + look) % tall.length],
          p = spots[i],
          turn = drum(() => r * 1.02, 0.5 + k);
        yield;
        climb(
          l,
          (x, y) => {
            const f = turn(x, y);
            f.o.add(vec(p.x, floor + 0.1, p.z));
            return f;
          },
          { x: 0, wide: r * 3, tall: H * state[i] * 0.74, seed: look * 3 + k, detail, leaf: 0.085, most: 3 },
        );
      }
    },
  };
};
export const temple = house({
  id: "temple",
  name: "神殿遗迹",
  staging: { as: ["hero", "far", "mid"], mood: ["ruin", "garden", "valley", "coast"], wide: 1.25 },
  rock: { wear: 1, flake: 1.1 },
  knobs: [
    {
      t: "sel",
      key: "plan",
      name: "台子的样子",
      zone: "whole",
      at: "long",
      options: [
        ["long", "长方"],
        ["round", "圆的"],
      ],
      roam: ["long", "long", "round"],
    },
    roams(metres("wide", "多宽", 1.2, 2.6, 1.8), [1.5, 2.1]),
    {
      ...metres("deep", "多深", 0.8, 2, 1.26, 0.02),
      needs: { key: "plan", is: ["long"] },
      roam: [1.04, 1.5],
    } as Knob,
    roams(metres("tall", "柱子多高", 0.6, 1.6, 1.04, 0.02), [0.86, 1.28]),
    { ...metres("thick", "柱子多粗", 0.12, 0.3, 0.19, 0.01), roam: [0.16, 0.22] } as Knob,
    { ...count("steps", "几级台阶", 1, 4, 2), roam: [1, 3] } as Knob,
    { t: "num", key: "ruin", name: "塌了多少", min: 0, max: 1, step: 0.05, at: 0.6, d: 2, roam: [0.35, 0.9] },
    { t: "tog", key: "beam", name: "顶上的横梁", zone: "trim", at: true, roam: 0.85 },
    { t: "tog", key: "gable", name: "残着的山花", zone: "trim", at: true, roam: 0.6 },
    { t: "tog", key: "wall", name: "后面半堵墙", zone: "wall", at: true, roam: 0.65 },
    { ...count("ivy", "几根柱子爬了藤", 0, 4, 2), zone: "flower", roam: [0, 3] } as Knob,
    roams(colour("stone", "石头", "#d3c4ae"), [
      "#d3c4ae",
      "#d3c4ae",
      "#c3b8ad",
      "#dcc7a4",
      "#c9b6a8",
      "#bdb7b0",
    ]),
  ],
  dyes: { stone: null },
  build,
});

export default temple;
