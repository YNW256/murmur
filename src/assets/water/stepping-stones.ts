import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Solid } from "../../engine/kit/clay";
import type { StoneInk } from "../../engine/kit/stone";
import { log } from "../fences/wood";
import { slice, TREES } from "../paths/logs";
import { hew, moved, ring, rockInkOf, rockInks, rockLook, slabBlock, soften } from "../stones/rock";
import { num, str, type Asset, type Block, type Foot, type Piece, type Put } from "../../engine/things/types";
import { trail } from "../../engine/water/reach";

/** 从石头顶到埋着的底有多高：够得着河床 */
const TALL = 0.22;
/** 石头照真的大小凿，半径这么多米，摆的时候再放大缩小一点：石面的碎块才不会缩成一团麻点 */
export const DISC = 0.17;
/**
 * 一块圆圆的扁石：顶是一整个平面，肩膀斜下来，再直直插到地里。一圈一圈直接织出来
 */
const disc = (into: Solid, i: number, sides: number, c: StoneInk) => {
  const r = dice(i * 67 + 19),
    [base, light, shade] = [c.base, c.light, c.shade].map((h) => ink(h)),
    turn = r() * 6,
    tilt = [r.of(-0.02, 0.02), r.of(-0.02, 0.02)],
    corners = Array.from({ length: sides }, (_, k) => {
      const a = turn - ((k + (r() - 0.5) * 0.45) / sides) * Math.PI * 2,
        far = r.of(0.93, 1.03);
      return {
        x: Math.cos(a) * far,
        z: Math.sin(a) * far * 0.9,
        slope: r.of(0.03, 0.07),
        drop: r.of(0.012, 0.024),
      };
    }),
    /* 第 k 个角在第几圈的位置：顶面、肩膀下沿、埋着的底 */
    at = (k: number, row: number): T.Vector3 => {
      const q = corners[((k % sides) + sides) % sides],
        inn = [1 - q.slope, 1, 0.97][row],
        y = [0, -q.drop, -TALL][row];
      return new T.Vector3(
        q.x * inn * DISC,
        y + (row < 2 ? q.x * tilt[0] + q.z * tilt[1] : 0),
        q.z * inn * DISC,
      );
    },
    up = new T.Vector3(0, 1, 0),
    put = (p: T.Vector3, n: T.Vector3, colour: T.Color, seed: number, skin: [number, number]) =>
      into.put(
        {
          p: [p.x, p.y, p.z],
          n: [n.x, n.y, n.z],
          ink: colour,
          skin,
          open: 0.6 + 0.4 * smooth(-0.09, -0.02, p.y),
        },
        "stone",
        seed,
      ),
    face = (q: T.Vector3[], colour: T.Color, seed: number) => {
      const n = new T.Vector3().crossVectors(q[1].clone().sub(q[0]), q[2].clone().sub(q[0])).normalize(),
        side = new T.Vector3().crossVectors(up, n).normalize(),
        ids = q.map((p) => put(p, n, colour, seed, [p.dot(side), p.y]));
      into.quad(ids[0], ids[1], ids[2], ids[3]);
    };
  /* 顶面 */
  const topInk = blend(base, light, 0.4).multiplyScalar(0.97),
    mid = put(new T.Vector3(0, 0, 0), up, topInk, i + 1, [0, 0]),
    ring = corners.map((_, k) => {
      const p = at(k, 0);
      return put(p, up, topInk, i + 1, [p.x, p.z]);
    });
  for (let k = 0; k < sides; k++) into.tri(mid, ring[k], ring[(k + 1) % sides]);
  for (let k = 0; k < sides; k++) {
    const luck = r.of(0.94, 1.05),
      band = (row: number, colour: T.Color, seed: number) =>
        face(
          [at(k, row), at(k, row + 1), at(k + 1, row + 1), at(k + 1, row)],
          colour.multiplyScalar(luck),
          seed,
        );
    band(0, blend(base, light, 0.32), k * 3 + i + 5);
    band(1, blend(base, shade, 0.28), k * 3 + i + 40);
  }
  return into;
};
/** 扁石，七种 */
export const discs = (id: string, sides: number, c: StoneInk): Piece[] =>
  Array.from({ length: 7 }, (_, i) => ({
    key: `${id}-disc|${i}|${JSON.stringify([sides, c])}`,
    make(detail) {
      const l = lump();
      disc(l.solid, i, Math.round(sides * (detail === 2 ? 0.65 : 1)), c);
      return l;
    },
  }));
/** 不是圆的那几种：歪歪扭扭的天然石、方方的石板、锯平的老木桩 */
const block = (i: number, shape: string, c: StoneInk): Piece => ({
  key: `ford-${shape}|${i}|${JSON.stringify(c)}`,
  make(detail) {
    const l = lump(),
      r = dice(i * 131 + 17);
    if (shape === "wood") {
      const [pale, line, bark] = TREES[0],
        one = lump();
      /* 一截圆木做成半径一分米，放大一点；底下再接一段够到河床 */
      slice(one.solid, { thick: 0.06, rings: 3, crack: 0.5, pale, line, bark }, i, detail, false);
      l.solid.add(one.solid, place([0, -0.06, 0], 0, [DISC * 9, 1, DISC * 8.4]));
      log(
        {
          r: DISC * 0.86,
          h: TALL - 0.045,
          sunk: 0,
          seed: i + 5,
          detail: detail ? 2 : 1,
          colours: { base: "#9c7d64", light: "#b3957a", shade: "#76604f" },
        },
        l.solid,
      );
      for (let k = 1; k < l.solid.pos.length; k += 3) if (k >= one.solid.pos.length) l.solid.pos[k] -= TALL;
      return l;
    }
    const j = () => r.of(-0.014, 0.014),
      [a, b] = [DISC * 0.96, DISC * 0.82],
      slab = moved(
        slabBlock({
          outline:
            shape === "square"
              ? soften(
                  [
                    [-a + j(), -b + j()],
                    [a + j(), -b + j()],
                    [a + j(), b + j()],
                    [-a + j(), b + j()],
                  ],
                  0.2,
                  r,
                )
              : ring(7 + (i % 3), DISC * 1.12, DISC * 0.84, 0.24, r),
          height: 0.07,
          slope: shape === "square" ? 0.05 : 0.3,
          facets: detail === 2 ? 0 : 4,
          facet: shape === "square" ? 0.03 : 0.07,
          worn: detail === 2 ? 0 : 0.008,
          chips: detail === 2 ? 0 : 3,
          deep: TALL - 0.07,
          seed: i + 30,
        }),
        new T.Matrix4().makeTranslation(0, -0.07, 0),
      );
    hew(
      slab,
      {
        ...rockLook(c, { height: 0.12, seed: i, round: 0.14 }),
        hideBelow: undefined,
        open: (p) => 0.6 + 0.4 * smooth(-0.09, -0.02, p.y),
      },
      l.solid,
    );
    return l;
  },
});
/** 踏脚石：一串露出水面的扁石头，一步一块，大大小小左一下右一下 */
export const steppingStones: Asset = {
  id: "ford-stones",
  name: "汀步",
  group: "water",
  place: "line",
  span: 0.19,
  knobs: [
    {
      t: "sel",
      key: "shape",
      name: "什么石头",
      at: "round",
      options: [
        ["round", "圆石墩"],
        ["natural", "天然石"],
        ["square", "方石板"],
        ["wood", "木桩"],
      ],
      roam: ["round", "round", "natural", "natural", "square", "square", "wood"],
    },
    {
      t: "num",
      key: "step",
      name: "隔多远一块",
      min: 1.9,
      max: 5,
      step: 0.1,
      at: 2.5,
      u: "倍半径",
      d: 1,
      roam: [2.2, 3.1],
    },
    {
      t: "num",
      key: "up",
      name: "露出多高",
      min: 0,
      max: 0.12,
      step: 0.005,
      at: 0.035,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.02, 0.06],
    },
    {
      t: "num",
      key: "vary",
      name: "大小差多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.4,
      d: 2,
      roam: [0.15, 0.7],
    },
    {
      t: "num",
      key: "stray",
      name: "左右错开",
      min: 0,
      max: 1.5,
      step: 0.05,
      at: 0.35,
      u: "倍半径",
      d: 2,
      roam: [0.1, 0.7],
    },
    { t: "num", key: "sides", name: "边上几个面", min: 6, max: 13, step: 1, at: 11, d: 0, roam: [8, 13] },
    ...rockInks(),
  ],
  staging: { as: ["bridge", "water"], mood: ["valley", "wild", "garden", "east"], wide: 0.5 },
  pieces(v) {
    const c = rockInkOf(v),
      shape = str(v, "shape");
    return shape === "round"
      ? discs("ford-stones", num(v, "sides"), c)
      : Array.from({ length: 7 }, (_, i) => block(i, shape, c));
  },
  lay(site, v) {
    const r = dice(site.seed * 43 + 7),
      line = trail(site.points, site.r * num(v, "step")),
      up = num(v, "up"),
      gap = site.r * num(v, "step"),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      squared = str(v, "shape") === "square";
    /* 收笔的地方离前一块太近，就不放了，免得两块叠在一起 */
    if (line.length > 2) {
      const [a, b] = line.slice(-2);
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < gap * 0.85) line.pop();
    }
    line.forEach(([x0, z0], i) => {
      const [ax, az] = line[Math.max(0, i - 1)],
        [bx, bz] = line[Math.min(line.length - 1, i + 1)],
        l = Math.hypot(bx - ax, bz - az) || 1,
        off = (i % 2 ? 1 : -1) * num(v, "stray") * site.r * r.of(0.4, 1.1) * (line.length > 1 ? 1 : 0),
        x = x0 - ((bz - az) / l) * off,
        z = z0 + ((bx - ax) / l) * off,
        along = Math.atan2(-(bz - az), bx - ax) + Math.PI / 2,
        s = site.r * (1 + num(v, "vary") * (r() - 0.55) * 0.9),
        yaw = r() * Math.PI * 2;
      puts.push({
        piece: (site.seed + i * 3 + Math.floor(r() * 3)) % 7,
        m: place(
          [x, up + (r() - 0.5) * 0.008, z],
          squared ? along + r.of(-0.14, 0.14) : yaw,
          [s / DISC, 1, s / DISC],
          (r() - 0.5) * 0.04,
          (r() - 0.5) * 0.04,
        ),
        tint: r.of(0.94, 1.07),
        wet: "span",
      });
      feet.push({ x, z, rx: s * 0.98, rz: s * 0.88, yaw, bare: 0.04, lush: 0.05, dark: 0.4 });
      blocks.push({ t: "slab", x, z, rx: s * 0.95, rz: s * 0.85, yaw, top: up });
    });
    return { puts, feet, blocks };
  },
};

export default steppingStones;
