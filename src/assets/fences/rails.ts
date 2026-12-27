import * as T from "three";
import { lump, place, Solid, type V3 } from "../../engine/kit/clay";
import { plank, type WoodInk } from "../../engine/kit/limb";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Put,
  type Values,
} from "../../engine/things/types";
import { BARE } from "./edging";
import { postsAlong } from "./posts";
import { board, nick } from "./hew";
import { climbOf, garlands, paintKnob, paintOf, RARE, tones, windBar, windPost, woodPair } from "./dress";
import { luckOf, within } from "./run";
import { HEADS } from "./stakes";
import { vineKnobs } from "./wall-kit";
import { beam, log, turned, type Head } from "./wood";

const R = 0.077,
  TALL = 0.6,
  LONG = 0.85,
  LOGS = 8,
  RAILS = 7;
const wood = (v: Values) => paintOf(v) ?? tones(str(v, "wood"), str(v, "cut"));
/** 躺着的圆木：削成八面的一根，两头看得见锯口 */
const round = (r: number, seed: number, detail: Detail, c: WoodInk, into: Solid) => {
  const one = log({ r, h: LONG, seed, detail: detail === 0 ? 1 : 2, colours: c, sunk: 0, taper: 0.02 });
  into.add(one, new T.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-LONG / 2, 0, 0));
  /* 另一头也封上 */
  turned(
    {
      profile: [
        [r * 0.98, 0],
        [0, 0.001],
      ],
      around: detail ? 6 : 9,
      stuff: "wood",
      base: c.light,
      light: c.light,
      m: new T.Matrix4().makeRotationZ(Math.PI / 2).setPosition(-LONG / 2 + 0.002, 0, 0),
    },
    into,
  );
};
/** 劈开的木头：截面是三角的，劈面浅，背上还带着皮 */
const split = (seed: number, detail: Detail, c: WoodInk, into: Solid) => {
  board(
    {
      half: [0.052, LONG / 2, 0.046],
      planes: [
        { n: new T.Vector3(0.72, 0, 0.7).normalize(), d: 0.03 },
        { n: new T.Vector3(-0.85, 0, 0.52).normalize(), d: 0.032 },
      ],
      knocks: detail === 0 ? 4 : 0,
      depth: 0.012,
      weigh: nick,
      seed,
    },
    c,
    { bevel: detail === 2 ? 0 : 0.007, foot: 0 },
    into,
  );
};
/** 横杆栅栏：粗立柱，两道斧子砍出来的横木，一头高一头低 */
export const rails: Asset = {
  id: "rail-fence",
  name: "横杆栅栏",
  group: "fence",
  place: "line",
  span: 0.2,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.35,
      max: 1.1,
      step: 0.01,
      at: TALL,
      u: "米",
      d: 2,
      roam: [0.44, 0.76],
    },
    {
      t: "sel",
      key: "head",
      name: "桩头",
      at: "flat",
      options: HEADS,
      roam: ["point", "round", "flat", "flat", "slant"],
    },
    {
      t: "sel",
      key: "bar",
      name: "横木",
      at: "beam",
      options: [
        ["beam", "方木"],
        ["log", "圆木"],
        ["split", "劈开的"],
        ["board", "宽板"],
      ],
      roam: ["beam", "beam", "log", "split", "board"],
    },
    {
      t: "sel",
      key: "way",
      name: "怎么搭",
      at: "flat",
      options: [
        ["flat", "平着"],
        ["cross", "交叉"],
        ["brace", "加一根斜撑"],
      ],
      roam: ["flat", "flat", "flat", "cross", "brace"],
    },
    {
      t: "num",
      key: "gap",
      name: "立柱隔多远",
      min: 0.45,
      max: 1.6,
      step: 0.05,
      at: 0.9,
      u: "米",
      d: 2,
      roam: [0.68, 1.12],
    },
    { t: "num", key: "bars", name: "几道横木", min: 1, max: 4, step: 1, at: 2, d: 0, roam: [1.4, 3.6] },
    {
      t: "num",
      key: "thick",
      name: "立柱多粗",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.3],
    },
    { t: "num", key: "beam", name: "横木多粗", min: 0.6, max: 1.6, step: 0.05, at: 1, u: "倍", d: 2 },
    {
      t: "sel",
      key: "post",
      name: "立柱",
      at: "log",
      options: [
        ["log", "圆木"],
        ["square", "方柱小帽"],
      ],
      roam: ["log", "log", "square"],
    },
    paintKnob(["none", "none", "none", "white"]),
    { t: "num", key: "loose", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.45, d: 2, roam: [0.2, 0.8] },
    { t: "num", key: "old", name: "陈旧", min: 0, max: 1, step: 0.05, at: 0, d: 2, roam: [-0.7, 0.9] },
    { t: "num", key: "uneven", name: "立柱高低", min: 0, max: 1, step: 0.05, at: 0.35, d: 2 },
    ...vineKnobs(0, 0.5, RARE),
    ...woodPair("cut", "锯口和朝上的面"),
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["fence"], mood: ["farm", "village", "valley", "camp", "wild"], wide: 0.12 },
  pieces: (v) => [
    ...Array.from({ length: LOGS }, (_, i) => ({
      key: `rails|post|${i}|${str(v, "post")}|${str(v, "head")}|${str(v, "paint")}|${str(v, "wood")}|${str(v, "cut")}`,
      make(detail: 0 | 1 | 2) {
        const l = lump();
        if (str(v, "post") === "square") {
          /* 方柱：顶上压一块小方板 */
          const c = wood(v),
            cut = { bevel: detail === 2 ? 0 : 0.0055, foot: 0.3 },
            w = R * 0.84;
          l.solid.add(
            board(
              {
                half: [w, (TALL + 0.1) / 2, w],
                knocks: [3, 1, 0][detail],
                depth: 0.009,
                weigh: nick,
                seed: i * 13 + 4,
              },
              c,
              cut,
            ),
            place([0, TALL / 2 - 0.05, 0]),
          );
          l.solid.add(
            board({ half: [w * 1.34, 0.013, w * 1.34], knocks: 0, depth: 0, seed: i + 5 }, c, {
              ...cut,
              foot: 0,
            }),
            place([0, TALL + 0.011, 0], (i % 3) * 0.03 - 0.03),
          );
          return l;
        }
        log(
          {
            r: R,
            h: TALL,
            seed: i * 29 + 8,
            detail,
            colours: wood(v),
            sunk: 0.1,
            taper: 0.03,
            head: str(v, "head") as Head,
          },
          l.solid,
        );
        return l;
      },
    })),
    ...Array.from({ length: RAILS }, (_, i) => ({
      key: `rails|bar|${i}|${str(v, "bar")}|${str(v, "paint")}|${str(v, "wood")}|${str(v, "cut")}`,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          bar = str(v, "bar"),
          size: V3 = bar === "board" ? [LONG, 0.125, 0.034] : [LONG, 0.094, 0.064];
        if (bar === "log") {
          round(0.043, i * 13 + 2, detail, wood(v), l.solid);
          return l;
        }
        if (bar === "split") {
          const one = new Solid();
          split(i * 13 + 2, detail, wood(v), one);
          l.solid.add(one, new T.Matrix4().makeRotationZ(-Math.PI / 2));
          return l;
        }
        if (detail === 2) {
          l.solid.add(beam(size, i * 13 + 2, wood(v)));
          return l;
        }
        plank({ size, bevel: 0.011, wonky: 0.2, seed: i * 13 + 2, colours: wood(v) }, l.solid);
        return l;
      },
    })),
    ...garlands(v),
  ],
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.7),
      thick = num(v, "thick") * s,
      /* 架在水上的那一小段：从这岸直接搭到那岸，中间不立柱子，两头的柱子岸上已经有了 */
      { over = false } = site,
      gap = over ? 9 : num(v, "gap") * s,
      loose = num(v, "loose"),
      { stands, bays } = postsAlong(site, world, {
        gap,
        off: over ? 9 : 0.035,
        least: over ? 0 : gap * 0.95,
        apart: R * thick * 3.4,
        short: over ? 0 : gap * 1.2,
        tight: R * thick * 3,
      }),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      tall = num(v, "tall") * s,
      bars = num(v, "bars"),
      posts = stands.map((p, i) => {
        const r = luckOf(site.seed + 9, i),
          h = tall * (1 + (r() - 0.4) * 0.3 * num(v, "uneven")) + p.lift,
          k = thick * r.of(0.93, 1.09),
          tint = r.of(0.93, 1.06);
        if (over) return { ...p, k };
        puts.push({
          piece: Math.floor(r() * LOGS),
          m: place(
            [p.x, 0, p.z],
            /* 圆木随便转，方柱对着栅栏走的方向 */
            str(v, "post") === "square" ? p.yaw + (r() - 0.5) * 0.12 : r() * 6.28,
            [k, h / TALL, k],
            (r() - 0.5) * 0.09 * loose,
            (r() - 0.5) * 0.09 * loose,
          ),
          tint,
        });
        feet.push({ x: p.x, z: p.z, rx: R * k * 1.05, rz: R * k * 1.05, ...BARE, dark: 0.55 });
        blocks.push({ t: "post", x: p.x, z: p.z, r: R * k, top: h });
        return { ...p, k };
      });
    const climb = climbOf(v),
      VINES = LOGS + RAILS;
    if (climb > 0 && !over)
      posts.forEach((p, i) =>
        puts.push(
          ...windPost(VINES, { seed: site.seed, i, amount: climb, x: p.x, z: p.z, r: R * p.k, h: tall }),
        ),
      );
    /* 小草只围着柱子长，横木底下那条窄土空着 */
    const around = [...feet];
    for (const [nth, { a, b }] of bays.entries()) {
      const r = luckOf(site.seed + 61, nth),
        [A, B] = [posts[a], posts[b]],
        dx = B.x - A.x,
        dz = B.z - A.z,
        flat = Math.hypot(dx, dz),
        x = (A.x + B.x) / 2,
        z = (A.z + B.z) / 2,
        ya = world.height(A.x, A.z) + A.lift,
        yb = world.height(B.x, B.z) + B.lift;
      /* 横木底下一条窄窄的土，草矮一点，下面那道横木才不会被淹掉。用一串小圆拼，细长的椭圆会从两头漏出去 */
      const spots = over ? 0 : Math.max(1, Math.round(flat / 0.1));
      for (let i = 1; i < spots; i++)
        feet.push({
          x: A.x + (dx * i) / spots,
          z: A.z + (dz * i) / spots,
          rx: 0.045,
          rz: 0.045,
          bare: 0.04,
          lush: -0.45,
          dark: 0.12,
        });
      /* 旧栅栏：有的一头掉到地上，有的干脆没了。架在水上的那一档总是好的 */
      const hurt = luckOf(site.seed + 67, nth),
        old = over ? 0 : num(v, "old"),
        bad = hurt() < old * 0.75 ? Math.floor(hurt() * bars) : -1,
        gone = bars > 1 && hurt() < 0.4,
        which = hurt() < 0.5,
        way = over ? "flat" : str(v, "way"),
        /** 从 (f0, f1) 两头的高度搭一根。aside 往前后挪多少 */
        lay = (
          f0: number,
          f1: number,
          aside: number,
          piece: number,
          k: number,
          roll: number,
          tint: number,
        ) => {
          const y0 = ya + f0 * tall,
            y1 = yb + f1 * tall;
          puts.push({
            piece,
            m: place(
              [x + (dz / flat) * aside, (y0 + y1) / 2 - world.height(x, z), z - (dx / flat) * aside],
              -Math.atan2(dz, dx),
              [Math.hypot(flat, y1 - y0) / LONG, k, k],
              roll,
              Math.atan2(y1 - y0, flat),
            ),
            tint,
          });
        };
      /* 斜着的：交叉是两根，斜撑是一根，方向一档一换 */
      if (way !== "flat") {
        const q = luckOf(site.seed + 71, nth),
          k = num(v, "beam") * s * 0.86,
          turns = way === "cross" ? [1, -1] : [nth % 2 ? 1 : -1];
        for (const t of turns)
          lay(
            t > 0 ? 0.26 : 0.8,
            t > 0 ? 0.8 : 0.26,
            way === "cross" ? t * 0.03 * s : 0.04 * s,
            LOGS + Math.floor(q() * RAILS),
            k,
            (q() - 0.5) * 0.2 * loose,
            q.of(0.93, 1.03),
          );
      }
      for (let i = way === "cross" ? bars - 1 : 0; i < bars; i++) {
        /* 最下面一道要高过草尖，最上面一道离柱头留一点 */
        const f = way === "cross" ? 0.86 : bars === 1 ? 0.72 : 0.42 + (0.4 * i) / (bars - 1),
          off = () => (r() - 0.5) * 0.09 * loose * tall,
          fall = i === bad && !gone,
          y0 = fall && which ? ya + 0.045 : ya + f * tall + off(),
          y1 = fall && !which ? yb + 0.045 : yb + f * tall + off(),
          k = num(v, "beam") * s * r.of(0.92, 1.08);
        if (i === bad && gone) {
          r();
          r();
          r();
          continue;
        }
        if (i === bars - 1 && !fall)
          puts.push(
            ...windBar(VINES, {
              ...{ seed: site.seed, i: nth, amount: climb * 0.95, ground: world.height, k: 1.35 * s },
              a: [A.x, y0, A.z],
              b: [B.x, y1, B.z],
            }),
          );
        puts.push({
          piece: LOGS + Math.floor(r() * RAILS),
          m: place(
            [x, (y0 + y1) / 2 - world.height(x, z), z],
            -Math.atan2(dz, dx),
            [Math.hypot(flat, y1 - y0) / LONG, k, k],
            (r() - 0.5) * 0.2 * loose,
            Math.atan2(y1 - y0, flat),
          ),
          tint: r.of(0.95, 1.08),
        });
      }
      /* 球从横木底下也钻不过去 */
      const n = Math.floor(flat / 0.09);
      for (let i = 1; i < n; i++)
        blocks.push({
          t: "post",
          x: A.x + (dx * i) / n,
          z: A.z + (dz * i) / n,
          r: 0.028 * s,
          top: tall * 0.85,
        });
    }
    return { puts, feet, blocks, skirt: { around, posts: stands } };
  },
};

export default rails;
