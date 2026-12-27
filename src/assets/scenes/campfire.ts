import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { chisel, STONE, stoneBlock, stoneLook } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Foot,
  type Block,
  type Put,
} from "../../engine/things/types";
import { stoneInk, woodInk } from "../houses/wall";
import { colour, count, metres } from "../houses/common";
import { lampKnobs, lampOf } from "../props/lanterns";
import { cord, looks, pole, stand, vec, wraps } from "./common";
import { may } from "../fences/dress";
import { turn } from "../props/turn";

const SPAN = 0.55,
  /** 坐的圆木多长，米 */ SEAT = 0.44,
  /** 同一副样子里几个小差别 */ LOOKS = 3;

/**
 * 一片火苗：胖胖的水滴，底宽尖短，尖微微弯。橙色的外皮，里面套的那片浅黄由着色器画，
 * 正对着眼睛的地方才有，所以从哪边看都是外橙里黄
 */
export const drop = (
  into: Solid,
  o: {
    at: T.Vector3;
    /** 尖往哪边收：水平的方向，长度是占高度的几成 */ lean: T.Vector3;
    tall: number;
    wide: number;
    low: T.Color;
    high: T.Color;
    detail: Detail;
    seed: number;
  },
) => {
  const rows = [7, 5, 4][o.detail],
    around = [8, 6, 5][o.detail],
    belly = 0.3,
    ids: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      s = Math.max(0, (t - belly) / (1 - belly)),
      fat = t < belly ? 0.5 + 0.5 * Math.sin((t / belly) * 1.5708) : (1 - s ** 1.75) * (1 - 0.12 * s),
      mid = o.at
        .clone()
        .addScaledVector(o.lean, o.tall * t ** 1.7)
        .add(vec(0, o.tall * t, 0));
    ids.push(
      Array.from({ length: around + 1 }, (_, j) => {
        const a = (j / around) * Math.PI * 2,
          n = vec(Math.sin(a), 0.3, Math.cos(a)).normalize(),
          p = mid.clone().add(vec(Math.sin(a) * o.wide * 0.5 * fat, 0, Math.cos(a) * o.wide * 0.5 * fat));
        return into.put(
          {
            p: [p.x, p.y, p.z],
            n: [n.x, n.y, n.z],
            ink: blend(o.low, o.high, smooth(0.15, 0.9, t)),
            skin: [0, Math.max(0, p.y)],
            /* 走到几成高：里面那片黄按它收尖 */ open: t,
          },
          "flame",
          o.seed,
        );
      }),
    );
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) {
      into.tri(ids[i][j], ids[i][j + 1], ids[i + 1][j]);
      if (i < rows - 1) into.tri(ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
    }
};

const each = (id: string, v: Parameters<typeof looks>[1], build: Parameters<typeof looks>[2]) =>
  looks(id, v, build, LOOKS);
/** 篝火：一圈石头，几根斜搭的木头，一团火；旁边几截坐的圆木 */
export const campfire: Asset = {
  id: "campfire",
  name: "篝火",
  group: "lamp",
  place: "point",
  span: SPAN,
  knobs: [
    may(metres("wide", "火圈多大", 0.14, 0.5, 0.25, 0.01), [0.2, 0.31]),
    may(count("stones", "几块石头", 5, 16, 9), [6.6, 13]),
    {
      t: "sel",
      key: "stack",
      name: "柴怎么搭",
      at: "cone",
      options: [
        ["cone", "搭成尖堆"],
        ["cabin", "井字"],
        ["star", "摊成一圈"],
      ],
      roam: ["cone", "cone", "cabin", "star"],
    },
    may(count("sticks", "几根柴", 0, 9, 5), [3.6, 7.4]),
    {
      t: "sel",
      key: "over",
      name: "火上",
      at: "none",
      options: [
        ["none", "空着"],
        ["pot", "三脚架吊着锅"],
        ["spit", "架着烤鱼"],
      ],
      roam: ["spit", "none", "pot", "none"],
    },
    may(metres("flame", "火多高", 0, 1, 0.46, 0.02), [0.34, 0.56]),
    may(count("tongues", "几片火苗", 1, 12, 6), [4.6, 8.4]),
    may(count("seats", "旁边几截圆木", 0, 5, 2), [0.6, 4]),
    {
      t: "sel",
      key: "seat",
      name: "坐什么",
      at: "log",
      options: [
        ["log", "圆木"],
        ["stump", "木墩"],
        ["slab", "扁石头"],
      ],
      roam: ["log", "log", "stump", "slab"],
    },
    ...lampKnobs(0.5, 2),
    { t: "col", key: "fire", name: "火苗", at: "#f98f42" },
    {
      t: "col",
      key: "stone",
      name: "石头",
      at: STONE.base,
      roam: [STONE.base, STONE.base, "#c8b596", "#a7aaae", "#9d948f"],
    },
    may(colour("wood", "木头", "#c3906a"), ["#c3906a", "#c3906a", "#a3765a", "#cda97e", "#a4978a"]),
  ],
  staging: { as: ["near", "hero", "lamp"], mood: ["camp", "wild", "valley", "winter", "coast"], wide: 0.65 },
  pieces: (v) => [
    ...each(
      "campfire",
      { ...v, seats: 0, power: 0, reach: 0, seat: 0, glow: 0, tongues: 0 },
      (l, i, detail) => {
        const into = l.solid,
          r = dice(i * 71 + 5),
          R = num(v, "wide"),
          n = num(v, "stones"),
          stone = stoneInk(str(v, "stone")),
          wood = woodInk(str(v, "wood")),
          plain = detail === 2;
        /* 火圈里的灰：一片暗的，火才像是从里面烧出来的 */
        const ash = ink("#6f5c55"),
          hub = into.put({ p: [0, 0.03, 0], n: [0, 1, 0], ink: ash, skin: [0, 0], open: 0.8 }, "plaster"),
          edge = Array.from({ length: 12 }, (_, k) => {
            const a = (k / 12) * Math.PI * 2;
            return into.put(
              {
                p: [Math.sin(a) * R, 0.012, Math.cos(a) * R],
                n: [0, 1, 0],
                ink: blend(ash, ink("#a58a76"), 0.4),
                skin: [Math.sin(a) * R, Math.cos(a) * R],
                open: 0.8,
              },
              "plaster",
            );
          });
        for (let k = 0; k < 12; k++) into.tri(hub, edge[k], edge[(k + 1) % 12]);
        /* 石头一块挨一块，大小差一点，有的歪着 */
        const wide = (Math.PI * 2 * R) / n / 2;
        for (let k = 0; k < n; k++) {
          const a = ((k + r.of(-0.12, 0.12)) / n) * Math.PI * 2,
            size = r.of(0.9, 1.14),
            w = Math.min(0.17, wide * 1.12) * size,
            tall = Math.min(0.17, 0.06 + wide) * r.of(0.88, 1.14),
            seed = i * 40 + k,
            b = stoneBlock({
              size: [w, tall, Math.min(w * 0.95, 0.088)],
              cuts: [12, 10, 7][detail],
              uneven: 0.35,
              seed,
              sunk: 0.22,
            });
          into.add(
            chisel(b, { ...stoneLook(stone, tall, plain ? 0 : 0.0042, seed), round: 0.3 }),
            place([Math.sin(a) * R, -0.012, Math.cos(a) * R], a, 1, 0, r.of(-0.09, 0.09)),
          );
        }
        /* 柴：脚踩在石头里侧，头凑到一起，交叉着搭。有火的时候搭得矮，头藏在火苗肚子里，火从柴上面烧起来 */
        const tall = num(v, "flame"),
          lit = tall >= 0.04,
          up = 0.05 + Math.min(0.09, tall * 0.18),
          sticks = num(v, "sticks"),
          high = lit ? Math.min(R * 1.15, up + 0.03) : Math.max(0.2, R * 1.15),
          stack = str(v, "stack"),
          fat = 0.03 + R * 0.02;
        if (stack === "cabin")
          /* 井字：两根两根地横竖交替摞上去 */
          for (let k = 0; k < sticks; k++) {
            const row = k >> 1,
              side = k % 2 ? 1 : -1,
              long = R * 0.68 * (1 - row * 0.09),
              off = R * 0.4 * (1 - row * 0.12) * side,
              y = 0.02 + fat + row * fat * 1.62,
              a = row % 2 ? vec(off, y, -long) : vec(-long, y, off),
              b = row % 2 ? vec(off, y, long) : vec(long, y, off);
            pole(into, a, b.add(vec(r.of(-0.01, 0.01), r.of(-0.006, 0.006), r.of(-0.01, 0.01))), {
              ...{ from: fat, to: fat * 0.94, colours: wood, seed: i * 20 + k + 3, detail, sides: 6 },
              ends: "both",
            });
          }
        for (let k = 0; k < (stack === "cabin" ? 0 : sticks); k++) {
          if (stack === "star") {
            /* 摊成一圈：头朝着火心，尾巴搭在石头外头 */
            const a = ((k + r.of(-0.12, 0.12)) / sticks) * Math.PI * 2 + 0.4,
              out = R * r.of(1.16, 1.4);
            pole(
              into,
              vec(Math.sin(a) * R * 0.22, 0.045, Math.cos(a) * R * 0.22),
              vec(Math.sin(a) * out, 0.06 + Math.min(0.09, R * 0.3), Math.cos(a) * out),
              { from: fat * 0.92, to: fat, colours: wood, seed: i * 20 + k + 3, detail, sides: 6 },
            );
            continue;
          }
          const a = ((k + r.of(-0.15, 0.15)) / sticks) * Math.PI * 2 + 0.4,
            foot = R * 0.72,
            past = r.of(0.02, 0.05) * (lit ? 0.5 : 1);
          pole(
            into,
            vec(Math.sin(a) * foot, 0.012, Math.cos(a) * foot),
            vec(-Math.sin(a + 0.3) * past, high * r.of(0.92, 1.12), -Math.cos(a + 0.3) * past),
            {
              from: 0.036 * r.of(0.92, 1.12) + R * 0.02,
              to: (0.03 + R * 0.015) * (lit ? 0.8 : 1),
              colours: wood,
              seed: i * 20 + k + 3,
              detail,
              sides: 6,
            },
          );
        }
        const over = str(v, "over");
        if (over !== "none") {
          const H = Math.max(0.6, up + tall * 0.7 + 0.42),
            iron = ink("#6f6a6b"),
            sheen = blend(iron, ink("#d8d0c6"), 0.42),
            dark = blend(iron, ink("#3b3440"), 0.4);
          if (over === "pot") {
            /* 三脚架：三根木棍在顶上绑一道绳，垂一根绳吊着小铁锅 */
            for (let k = 0; k < 3; k++) {
              const a = (k / 3) * Math.PI * 2 + 0.9 + i,
                far = R + 0.13;
              pole(
                into,
                vec(Math.sin(a) * far, -0.04, Math.cos(a) * far),
                vec(-Math.sin(a) * 0.055, H, -Math.cos(a) * 0.055),
                { from: 0.019, to: 0.016, colours: wood, seed: i * 9 + k + 70, detail, sides: 6 },
              );
            }
            wraps(into, {
              m: place([0, H - 0.075, 0]),
              r: 0.034,
              thick: 0.02,
              count: 2,
              seed: i + 5,
              detail,
            });
            const y = up + tall * 0.52 + 0.06,
              k = Math.min(0.125, R * 0.52);
            cord(into, [vec(0, H - 0.08, 0), vec(0, y + k * 1.55, 0)], {
              r: 0.006,
              colour: "#7d6a5e",
              detail,
            });
            turn(
              {
                steps: [
                  [0.001, 0],
                  [k * 0.6, k * 0.04],
                  [k * 0.95, k * 0.36],
                  [k, k * 0.72],
                  [k * 0.86, k * 1.02],
                  [k * 0.96, k * 1.08],
                  [k * 0.93, k * 1.16],
                  [k * 0.76, k * 1.12],
                  [k * 0.8, k * 0.9],
                ].map(([a, b]) => ({ r: a, y: y + b, edge: 0 })),
                sides: [13, 9, 6][detail],
                rib: 0,
                wobble: 0.004,
                face: (n) =>
                  blend(blend(iron, sheen, smooth(0, 1, n.y) * 0.8), dark, smooth(0.1, -0.9, n.y) * 0.8),
                edge: () => sheen,
                stuff: "plaster",
                round: 0.85,
                seed: i,
                detail,
              },
              into,
            );
            /* 锅里的汤，和一道弯提梁 */
            const soup = Array.from({ length: 9 }, (_, q) => {
                const a = (q / 9) * Math.PI * 2;
                return into.put(
                  {
                    p: [Math.sin(a) * k * 0.8, y + k * 0.98, Math.cos(a) * k * 0.8],
                    n: [0, 1, 0],
                    ink: ink("#dda765"),
                    skin: [0, 0],
                  },
                  "plaster",
                );
              }),
              mid = into.put(
                { p: [0, y + k * 0.99, 0], n: [0, 1, 0], ink: ink("#efc384"), skin: [0, 0] },
                "plaster",
              );
            soup.forEach((q, j) => into.tri(mid, q, soup[(j + 1) % 9]));
            cord(
              into,
              Array.from({ length: 7 }, (_, q) => {
                const a = (q / 6) * Math.PI;
                return vec(Math.cos(a) * k * 0.95, y + k * 1.05 + Math.sin(a) * k * 0.62, 0);
              }),
              { r: 0.0062, colour: "#8a8583", detail, rows: 9, plain: true },
            );
          } else {
            /* 两根丫杈架着一根横棍，串着两条鱼 */
            const y = up + tall * 0.72 + 0.1,
              far = R + 0.12,
              turnBy = place([0, 0, 0], i * 0.9 + 0.3),
              at = (x: number, h: number, z = 0) => vec(x, h, z).applyMatrix4(turnBy);
            for (const s of [-1, 1]) {
              pole(into, at(s * far, -0.05), at(s * far, y + 0.01), {
                from: 0.021,
                to: 0.018,
                colours: wood,
                seed: i + s + 80,
                detail,
                sides: 6,
              });
              for (const q of [-1, 1])
                pole(into, at(s * far, y - 0.03), at(s * far, y + 0.05, q * 0.05), {
                  from: 0.014,
                  to: 0.012,
                  colours: wood,
                  seed: i + s * 3 + q + 84,
                  detail,
                  sides: 5,
                });
            }
            pole(into, at(-far - 0.07, y + 0.012), at(far + 0.07, y + 0.012), {
              from: 0.013,
              to: 0.012,
              colours: wood,
              seed: i + 90,
              detail,
              sides: 6,
              ends: "both",
            });
            for (const s of [-1, 1]) {
              const m = place(
                  at(s * (R * 0.34 + 0.055), y - 0.005).toArray(),
                  i * 0.9 + 0.3 + (s > 0 ? 0 : Math.PI),
                  [1, 1, 1],
                  0,
                  Math.PI / 2 + 0.12 * s,
                ),
                k = 0.115,
                skin = ink("#d9a06a"),
                pale = ink("#f4d3a0"),
                burnt = ink("#a86a48"),
                one = new Solid();
              turn(
                {
                  steps: [
                    [0.001, -k * 0.95],
                    [k * 0.2, -k * 0.7],
                    [k * 0.34, -k * 0.2],
                    [k * 0.3, k * 0.3],
                    [k * 0.12, k * 0.75],
                    [k * 0.1, k * 0.82],
                    [k * 0.36, k * 1.12],
                    [0.001, k * 1.02],
                  ].map(([a, b]) => ({ r: a, y: b, edge: 0 })),
                  sides: detail === 2 ? 5 : 8,
                  rib: 0,
                  wobble: 0,
                  bend: (p) => {
                    p.z *= 0.52;
                  },
                  face: (n, p) =>
                    blend(
                      blend(skin, pale, smooth(-0.2, 1, -n.x) * 0.7),
                      burnt,
                      Math.abs(Math.sin(p.y * 90)) > 0.86 ? 0.6 : smooth(0, 1, n.x) * 0.4,
                    ),
                  edge: () => pale,
                  stuff: "plaster",
                  round: 0.7,
                  seed: s + 2,
                  detail,
                },
                one,
              );
              into.add(one, m);
            }
          }
        }
      },
    ),
    ...each(
      "campfire-seat",
      { seat: v.seat, wood: v.wood, ...(v.seat === "slab" && { stone: v.stone }) },
      (l, i, detail) => {
        const seat = str(v, "seat");
        if (seat === "stump")
          return pole(l.solid, vec(0, -0.05, 0), vec(0, 0.17 + 0.014 * i, 0), {
            ...{ from: 0.112, to: 0.1, seed: i * 7 + 60, detail, sides: 10 },
            colours: woodInk(str(v, "wood")),
          });
        if (seat === "slab") {
          const size: [number, number, number] = [0.2, 0.15, 0.13];
          l.solid.add(
            chisel(
              stoneBlock({
                size,
                cuts: [13, 10, 7][detail],
                uneven: 0.4,
                seed: i * 17 + 5,
                flatTop: 0.34,
                sunk: 0.25,
              }),
              stoneLook(stoneInk(str(v, "stone")), size[1], 0, i * 17 + 5),
            ),
          );
          return;
        }
        const r = dice(i * 31 + 2),
          half = (SEAT / 2) * r.of(0.94, 1.06),
          R = 0.078 * r.of(0.94, 1.08);
        pole(l.solid, vec(-half, R * 0.88, 0), vec(half, R * 0.88, r.of(-0.012, 0.012)), {
          from: R,
          to: R * 0.95,
          colours: woodInk(str(v, "wood")),
          seed: i * 7 + 60,
          detail,
          sides: 8,
          ends: "both",
        });
      },
    ),
    /* 火苗单独一块：手一靠近就让，球带起的风一扫就倒 */
    ...each(
      "campfire-flame",
      { ...v, seats: 0, power: 0, reach: 0, stone: 0, wood: 0, seat: 0, stack: 0, over: 0, glow: 0 },
      (l, i, detail) => {
        const into = l.solid,
          r = dice(i * 71 + 5),
          R = num(v, "wide"),
          tall = num(v, "flame"),
          up = 0.05 + Math.min(0.09, tall * 0.18);
        /* 石头和柴各用掉四个随机数，接着它们往下数，火苗的样子才和从前一样 */
        for (let k = (num(v, "stones") + num(v, "sticks")) * 4; k > 0; k--) r();
        const deep = ink(str(v, "fire")),
          gold = blend(deep, ink("#ffb648"), 0.6),
          pale = blend(deep, ink("#ffe59a"), 0.9),
          many = num(v, "tongues"),
          /* 正中一片最高，挨着它一圈次高的，外面再一圈矮的 */
          near = Math.min(3, many - 1),
          far = Math.max(0, many - 1 - near),
          spin = i * 1.3 + 0.5,
          flick = i % 2 ? 1 : -1,
          one = (
            a: number,
            out: number,
            up: number,
            h: number,
            w: number,
            inward: number,
            small: boolean,
            seed: number,
          ) =>
            drop(into, {
              at: vec(Math.sin(a) * out, up, Math.cos(a) * out),
              /* 都往中间收，再一齐往一个方向拧一点 */
              lean: vec(
                -Math.sin(a) * inward + Math.cos(a) * 0.1 * flick,
                0,
                -Math.cos(a) * inward - Math.sin(a) * 0.1 * flick,
              ),
              tall: h,
              wide: h * w,
              low: small ? pale : gold,
              high: small ? blend(pale, gold, 0.35) : deep,
              detail,
              seed,
            });
        one(spin, R * 0.06, up, tall - up + 0.03, 0.56, 0, false, 0);
        for (let k = 0; k < near; k++)
          one(
            spin + ((k + r.of(0.4, 0.6)) / near) * 6.283,
            R * 0.36,
            up * 0.8,
            tall * [0.74, 0.6, 0.67][k] * r.of(0.95, 1.05),
            0.58,
            0.1,
            false,
            k + 1,
          );
        for (let k = 0; k < far; k++)
          one(
            spin + ((k + r.of(0.9, 1.1)) / far) * 6.283,
            R * 0.52,
            up * 0.7,
            tall * r.of(0.4, 0.5),
            0.6,
            0.12,
            false,
            k + 5,
          );
        /* 最里头几片小的浅黄火苗，从柴缝里钻出来 */
        if (many > 3)
          for (let k = 0; k < 3; k++)
            one(
              spin + ((k + 0.75) / 3) * 6.283,
              R * 0.5,
              0.035,
              Math.min(0.2, tall * r.of(0.36, 0.46)),
              0.56,
              0.08,
              true,
              k + 20,
            );
      },
    ),
  ],
  lay(site, v) {
    const r = dice(site.seed * 37 + 11),
      R = num(v, "wide"),
      puts: Put[] = [{ piece: site.seed % LOOKS, m: new T.Matrix4(), lie: true, tint: r.of(0.97, 1.03) }],
      feet: Foot[] = [{ x: 0, z: 0, rx: R + 0.05, rz: R + 0.05, bare: 0.12, dark: 0.45 }],
      /* 一圈石头不高，冲得够快就翻得过去，从火里滚过，见 life/cushion.ts */
      blocks: Block[] = [{ t: "slab", x: 0, z: 0, rx: R + 0.05, rz: R + 0.05, yaw: 0, top: 0.1 }],
      seats = num(v, "seats"),
      half = SEAT / 2,
      /* 坐的地方离火一小步。圆木多了就围成一圈，留一个口子 */
      far = R + 0.3;
    for (let k = 0; k < seats; k++) {
      const a = (seats < 3 ? (k ? 1.9 : 0) : (k / (seats + 0.6)) * Math.PI * 2) + 2.6 + r.of(-0.16, 0.16),
        x = Math.sin(a) * far,
        z = Math.cos(a) * far,
        yaw = a + r.of(-0.14, 0.14);
      puts.push({
        piece: LOOKS + ((site.seed + k) % LOOKS),
        m: place([x, 0, z], yaw),
        lie: true,
        tint: r.of(0.93, 1.06),
      });
      if (str(v, "seat") !== "log") {
        const wide = str(v, "seat") === "slab" ? 0.18 : 0.11;
        feet.push({
          x,
          z,
          rx: wide,
          rz: str(v, "seat") === "slab" ? 0.12 : 0.11,
          yaw,
          bare: 0.06,
          dark: 0.5,
        });
        blocks.push({ t: "slab", x, z, rx: wide, rz: 0.12, yaw, top: 0.16 });
        continue;
      }
      feet.push({ x, z, rx: half * 0.97, rz: 0.065, yaw, bare: 0.06, dark: 0.5 });
      for (const t of [-0.66, 0, 0.66])
        blocks.push({
          t: "ball",
          x: x + Math.cos(yaw) * half * t,
          y: 0.07,
          z: z - Math.sin(yaw) * half * t,
          r: 0.085,
        });
    }
    const tall = num(v, "flame");
    if (tall >= 0.04)
      puts.push({
        ...puts[0],
        piece: LOOKS * 2 + (site.seed % LOOKS),
        part: true,
        joint: "flame",
        room: tall,
      });
    return stand(site, SPAN, {
      puts,
      feet,
      blocks,
      lamps: tall < 0.04 ? [] : [{ ...lampOf(v, 0, Math.max(0.12, tall * 0.55), 0, 1), flame: true }],
    });
  },
};

export default rooted(campfire);
