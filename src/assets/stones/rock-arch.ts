import * as T from "three";
import { dice, lump, place } from "../../engine/kit/clay";
import type { Cut } from "../../engine/kit/stone";
import { num, str, type Asset, type Block } from "../../engine/things/types";
import { bore } from "./bore";
import { MOSS } from "./herbs";
import { clump } from "../water/bridgework";
import { moss, topAt } from "./moss";
import { hew, hull, moved, rockInkOf, rockInks, rockLook } from "./rock";
import { pals } from "./settle";
import { growOn } from "./traits";

const KINDS = 8,
  /** 一条腿多粗，米 */ LEG = 0.46;
/** 第几个样子的门洞往哪边偏、大石头往哪边斜。摆的时候要知道腿在哪，所以单独算 */
const shapeOf = (i: number) => {
  const r = dice(i * 223 + 57);
  return { side: r.of(0.09, 0.15) * (i % 2 ? 1 : -1), lean: r.of(-0.12, 0.12), wide: r.of(0.95, 1.06) };
};
/**
 * 门洞：上面圆、下面直，一直挖到土里。前后各挖一次，朝外越来越大，合起来中间最窄。
 * flare 是往外撇多少，正负是朝哪一头
 */
const door = (x: number, half: number, top: number, flare: number, seed: number): Cut[] => {
  const r = dice(seed),
    n = 7,
    y0 = top * 0.36;
  return [
    ...Array.from({ length: n }, (_, k) => {
      /* 从右边绕过顶到左边 */
      const a = -0.06 + (k / (n - 1)) * (Math.PI + 0.12) + (r() - 0.5) * 0.16,
        [c, s] = [Math.cos(a), Math.sin(a)],
        far = Math.hypot(half * c, (top - y0) * Math.max(0, s)) * r.of(0.96, 1.05),
        n3 = new T.Vector3(c, s, -flare * r.of(0.6, 1.4));
      return { n: n3.clone().normalize(), d: (c * x + s * y0 + far) / n3.length() };
    }),
    { n: new T.Vector3(0, -1, 0), d: 0.5 },
  ];
};

/** 天然石拱：一整块大石头，中间让风雨掏空了，人和路从底下穿过去 */
export const rockArch: Asset = {
  id: "rock-arch",
  name: "石拱",
  group: "stone",
  place: "point",
  span: 0.72,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.7,
      max: 1.8,
      step: 0.05,
      at: 1.1,
      u: "米",
      d: 2,
      roam: [0.92, 1.4],
    },
    {
      t: "num",
      key: "wide",
      name: "洞多宽",
      min: 0.3,
      max: 1,
      step: 0.02,
      at: 0.66,
      u: "米",
      d: 2,
      roam: [0.52, 0.86],
    },
    {
      t: "num",
      key: "crown",
      name: "拱顶多厚",
      min: 0.15,
      max: 0.6,
      step: 0.01,
      at: 0.32,
      d: 2,
      roam: [0.24, 0.42],
    },
    {
      t: "num",
      key: "leg",
      name: "腿多粗",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.35],
    },
    {
      t: "num",
      key: "deep",
      name: "多深",
      min: 0.3,
      max: 1,
      step: 0.02,
      at: 0.56,
      u: "米",
      d: 2,
      roam: [0.46, 0.72],
    },
    {
      t: "num",
      key: "cover",
      name: "苔盖住多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.35,
      d: 2,
      roam: [-0.1, 0.75],
    },
    { t: "num", key: "pals", name: "旁边几块小的", min: 0, max: 5, step: 1, at: 2, d: 0, roam: [0.6, 4.4] },
    {
      t: "sel",
      key: "grow",
      name: "上面长什么",
      at: "none",
      options: [
        ["none", "没有"],
        ["ivy", "垂下来的藤"],
        ["fern", "蕨"],
        ["sprout", "小树苗"],
      ],
      roam: ["none", "none", "ivy", "ivy", "fern", "sprout"],
    },
    ...rockInks(),
  ],
  staging: { as: ["hero", "far"], mood: ["valley", "wild", "ruin", "coast"], wide: 0.8, most: 1 },
  sown: { many: 1.1, tall: 1.2 },
  pieces: (v) => [
    /* 前八个是石拱，后六个是脚边的小石头；再后面是叶子 */
    ...Array.from({ length: KINDS + 6 }, (_, i) => ({
      key: `rock-arch|${i}|${JSON.stringify(v)}`,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 157 + 71),
          arch = i < KINDS,
          chips = detail === 2 ? 0 : arch ? 16 : 6;
        if (!arch) {
          const h = 0.36 * r.of(0.85, 1.15);
          hew(
            hull({
              size: [0.3, h, 0.26],
              profile: (t) => Math.max(0, 1 - Math.max(0, t) ** 2.4) ** 0.55,
              cuts: 20,
              uneven: 0.5,
              chips,
              seed: i * 61 + 5,
            }),
            rockLook(rockInkOf(v), { height: h, seed: i }),
            l.solid,
          );
          return l;
        }
        const s = shapeOf(i),
          H = num(v, "tall"),
          hole = num(v, "wide") / 2,
          half = (hole + LEG * num(v, "leg")) * s.wide,
          top = H * (1 - num(v, "crown")),
          whole = moved(
            hull({
              size: [half, H, num(v, "deep") / 2 / 0.92],
              profile: (t) => Math.max(0, 1 - Math.max(0, t) ** 3.1) ** 0.5,
              cuts: 38,
              uneven: 0.55,
              chips,
              seed: i * 97 + 31,
            }),
            new T.Matrix4().makeShear(0, 0, s.lean, 0, 0, 0),
          ),
          x = s.side + s.lean * top * 0.4,
          look = rockLook(rockInkOf(v), {
            height: H,
            seed: i,

            round: 0.1,
          });
        hew(
          bore(
            whole,
            detail === 2
              ? [door(x, hole, top, 0, i)]
              : [door(x, hole, top, 0.34, i), door(x, hole, top, -0.34, i + 40)],
          ),
          look,
          l.solid,
        );
        /* 粗的那条腿外面再靠着一块，轮廓才不是左右对称的一道门 */
        const h = H * r.of(0.4, 0.58);
        hew(
          moved(
            hull({
              size: [0.24 * num(v, "leg") * r.of(0.9, 1.15), h, (num(v, "deep") / 2) * r.of(0.8, 1.05)],
              profile: (t) => Math.max(0, 1 - Math.max(0, t) ** 2.8) ** 0.52,
              cuts: 24,
              uneven: 0.5,
              chips: chips * 0.5,
              seed: i * 53 + 17,
            }),
            place([-Math.sign(s.side) * half * r.of(0.86, 0.96), 0, r.of(-0.1, 0.12)], r.of(-0.3, 0.3)),
          ),
          rockLook(rockInkOf(v), { height: h * 1.3, seed: i + 9 }),
          l.solid,
        );
        const grow = str(v, "grow");
        if (grow === "ivy")
          /* 从拱顶前沿垂下来几串，中间的长两边的短，不挡着洞 */
          for (let n = 0; n < 4; n++) {
            const own = dice(i * 19 + n),
              x0 = x + (n / 3 - 0.5) * hole * 1.9 + own.of(-0.05, 0.05),
              front = 0.6 * (num(v, "deep") / 2),
              long = 2 + Math.floor(own() * 3);
            for (let k = 0; k < long; k++) {
              const size = (1.15 - k * 0.2) * own.of(0.85, 1.1),
                y = topAt(whole, x0, front * 0.6) - k * 0.085 - 0.02;
              clump(
                l,
                new T.Vector3(x0 + own.of(-0.02, 0.02), y, front * (k ? 1.42 : 1.1)),
                [0.085 * size, 0.06 * size, 0.05 * size],
                0.085 * size,
                k === 1 ? 1 : 0,
                "#fff3e4",
                i * 31 + n * 7 + k,
                detail === 0 ? 1 : detail,
              );
            }
          }
        else growOn(l, grow, whole, { seed: i, detail, k: 1.35, off: 0.2 });
        /* 苔从拱顶中间往外铺，别铺到洞口外面去悬着 */
        if (num(v, "cover") > 0)
          moss(
            whole,
            {
              cover: num(v, "cover") * 0.8,
              drip: 0.35,
              scallop: 1,
              thick: 0.008,
              specks: Math.round(num(v, "cover") * 8),
              height: H,
              heart: [x - s.side * 1.6 + s.lean * H * 0.3, top + (H - top) * 0.3, 0],
              seed: i + 3,
              detail,
            },
            MOSS,
            l.solid,
          );
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 67 + 5),
      [x, z] = site.points[0],
      i = site.seed % KINDS,
      s = site.r / 0.72,
      shape = shapeOf(i),
      hole = num(v, "wide") / 2,
      half = (hole + LEG * num(v, "leg")) * shape.wide,
      deep = num(v, "deep") / 2,
      /* 两条腿各从哪到哪 */
      legs = [-1, 1].map((q): [number, number, number, number] => {
        const inn = shape.side + q * hole,
          out = q * half * 0.95;
        /* 粗的那条外面还靠着一块 */
        const more = q === -Math.sign(shape.side) ? out * 1.2 : out;
        return [((inn + more) / 2) * s, 0, (Math.abs(more - inn) / 2) * s, deep * 0.82 * s];
      }),
      out = pals(site, num(v, "pals"), 6, [half * s, deep * s], s, {
        from: KINDS,
        small: [0.3, 0.6],
        bodies: legs,
        /* 小石头挨着两条腿，不堵在洞口 */
        toward: (i, luck) => (i % 2 ? Math.PI : 0) + (luck - 0.5) * 1.5 + (i > 1 ? 0.35 : 0),
      });
    out.puts.unshift({ piece: i, m: place([x, 0, z], site.yaw, s), tint: r.of(0.97, 1.04) });
    const [c, q] = [Math.cos(site.yaw), Math.sin(site.yaw)],
      at = (a: number) => ({ x: x + a * c, z: z - a * q });
    return {
      ...out,
      /* 洞底下的草踩矮了，走得过去 */
      feet: [
        ...out.feet,
        { ...at(shape.side * s), rx: hole * s, rz: deep * 1.5 * s, yaw: site.yaw, clear: 0, trim: 0.55 },
      ],
      blocks: [
        ...legs.flatMap(([a, , w]): Block[] =>
          [-0.5, 0.5].map((k) => ({
            t: "post",
            ...at(a + k * w),
            r: Math.min(w * 0.75, deep * s),
            top: num(v, "tall") * s,
          })),
        ),
        ...out.blocks,
      ],
    };
  },
};

export default rockArch;
