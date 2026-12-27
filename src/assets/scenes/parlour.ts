import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import {
  defaults,
  num,
  on,
  str,
  when,
  type Asset,
  type Detail,
  type Knob,
  type Piece,
} from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { glassTube } from "../houses/glass";
import { flat, slab, timber, vec, wooden, type XY } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { may } from "../fences/dress";
import { glassLamp, GLOWS, hoop, lampKnobs, lampOf, paper } from "../props/lanterns";
import { candle } from "../props/candle";
import { cushion, fallen } from "../props/extras";
import { METAL, woodLook } from "../props/parts";
import { fruit } from "../props/round";
import { stump } from "../props/stump";
import { turn } from "../props/turn";
import { leaf, OUTLINES } from "../../engine/kit/leaves";
import { berry } from "./crops";
import { LOOKS, looks, pole, potted, stand } from "./common";

/* 搬到草地上来的：留声机、树桩上的下午茶、一摞书和小油灯 */

/** 车出来的瓷器、铜器：圆滑，一个颜色，朝上的亮 */
const pottery = (
  into: Solid,
  line: XY[],
  base: string,
  o: {
    m?: T.Matrix4;
    detail: Detail;
    sides?: number;
    stripe?: [from: number, to: number, colour: string];
    seed?: number;
    glow?: boolean;
  },
) => {
  const c = ink(base),
    light = blend(c, ink("#ffffff"), 0.4),
    dim = blend(c, ink("#8b7490"), 0.3),
    one = new Solid();
  turn(
    {
      steps: line.map(([r, y]) => ({ r: Math.max(0.0008, r), y, edge: 0 })),
      sides: o.detail === 2 ? 6 : (o.sides ?? 12),
      rib: 0,
      wobble: 0.006,
      face: (n, p) => {
        const own = o.stripe && p.y > o.stripe[0] && p.y < o.stripe[1] ? ink(o.stripe[2]) : c;
        return blend(blend(own, light, smooth(0, 1, n.y) * 0.5), dim, smooth(0, -1, n.y) * 0.7);
      },
      edge: () => light,
      stuff: o.glow ? "glow" : "plaster",
      round: 0.8,
      seed: o.seed ?? 2,
      detail: o.detail === 2 ? 2 : 1,
    },
    one,
  );
  into.add(one, o.m);
};
/** 一根弯的：壶嘴、把手 */
const curl = (into: Solid, path: T.Vector3[], from: number, to: number, c: WoodInk, detail: Detail) =>
  limb(
    {
      path,
      radius: (t) => from + (to - from) * t,
      around: detail === 2 ? 4 : 6,
      rows: detail === 2 ? 4 : 10,
      colours: c,
      stuff: "plaster",
      cap: true,
    },
    into,
  );

/* ---------- 留声机 ---------- */
export const gramophone: Asset = {
  id: "gramophone",
  name: "留声机",
  group: "yard",
  place: "point",
  span: 0.4,
  deal: 17,
  staging: { as: ["hero", "near"], mood: ["garden", "camp", "festival", "town", "village"], wide: 0.3 },
  knobs: [
    { ...metres("horn", "喇叭多大", 0.1, 0.36, 0.2, 0.01), roam: [0.16, 0.26] } as Knob,
    {
      t: "num",
      key: "aim",
      name: "喇叭抬多高",
      min: 0,
      max: 75,
      step: 1,
      at: 34,
      u: "度",
      d: 0,
      roam: [20, 52],
    },
    { ...count("petals", "喇叭几瓣", 5, 14, 9), roam: [6, 12] } as Knob,
    { ...metres("box", "匣子多大", 0.16, 0.4, 0.25, 0.01), roam: [0.21, 0.29] } as Knob,
    {
      t: "sel",
      key: "shape",
      name: "匣子的样子",
      at: "square",
      options: [
        ["square", "方的"],
        ["round", "圆的"],
      ],
      roam: ["square", "round"],
    },
    {
      t: "sel",
      key: "stand",
      name: "放在什么上",
      at: "crate",
      options: [
        ["crate", "木箱"],
        ["table", "三脚小桌"],
        ["stump", "木墩"],
      ],
      roam: ["crate", "table", "stump"],
    },
    { ...metres("crate", "底下的木箱多高", 0, 0.5, 0.2, 0.01), roam: [0.16, 0.32] } as Knob,
    {
      t: "num",
      key: "flare",
      name: "喇叭口多翻",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.55,
      d: 2,
      roam: [0.25, 0.95],
    },
    { t: "tog", key: "disc", name: "放着唱片", at: true },
    {
      t: "sel",
      key: "extra",
      name: "旁边有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["records", "几张唱片"],
        ["flowers", "一盆花"],
      ],
      roam: ["none", "records", "flowers"],
    },
    {
      t: "col",
      key: "brass",
      name: "喇叭",
      at: "#e8bd68",
      roam: ["#e8bd68", "#e8bd68", "#cf8c7a", "#8fb3a4", "#93a9c2", "#ecdfc6"],
      tie: "horn",
    },
    {
      t: "col",
      key: "inner",
      name: "喇叭里面",
      at: "#d99a4e",
      roam: ["#d99a4e", "#d99a4e", "#ecc79c", "#e9d3a0", "#e6d5b4", "#d08b68"],
      tie: "horn",
    },
    {
      t: "col",
      key: "wood",
      name: "匣子",
      at: "#a8704f",
      roam: ["#a8704f", "#a8704f", "#8c6650", "#c2926a", "#9aa98c"],
    },
    {
      t: "col",
      key: "crateInk",
      name: "木箱",
      at: "#c2926a",
      roam: ["#c2926a", "#c2926a", "#a98a6e", "#b7a48e"],
    },
  ],
  pieces: (v) => [
    ...looks("gramophone", v, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 73 + 29),
        plain = detail === 2,
        B = num(v, "box") / 2,
        C = num(v, "crate"),
        R = num(v, "horn"),
        wood = woodInk(str(v, "wood")),
        crate = woodInk(str(v, "crateInk")),
        bevel = plain ? 0.002 : 0.007;
      const W = B + 0.055,
        stand = str(v, "stand");
      if (stand === "table" && C > 0.04) {
        /* 三脚小圆桌：一块圆面，三条腿往外撇 */
        pottery(
          into,
          [
            [W * 1.08, C - 0.03],
            [W * 1.16, C - 0.026],
            [W * 1.16, C - 0.004],
            [W * 1.1, C],
            [0.001, C],
          ],
          str(v, "crateInk"),
          { detail, sides: 14 },
        );
        for (let k = 0; k < 3; k++) {
          const a = k * 2.094 + 0.4;
          timber(
            into,
            [
              vec(Math.cos(a) * W * 0.55, C - 0.02, Math.sin(a) * W * 0.55),
              vec(Math.cos(a) * W * 1.12, -0.05, Math.sin(a) * W * 1.12),
            ],
            {
              wide: 0.036,
              tall: 0.036,
              colours: crate,
              seed: i * 9 + k,
              bevel,
            },
          );
        }
        pottery(
          into,
          [
            [W * 0.62, C * 0.42],
            [W * 0.66, C * 0.42 + 0.004],
            [W * 0.66, C * 0.42 + 0.014],
            [0.001, C * 0.42 + 0.016],
          ],
          str(v, "crateInk"),
          { detail, sides: 12 },
        );
      } else if (stand === "stump" && C > 0.04)
        pole(into, vec(0, -0.05, 0), vec(0, C, 0), {
          from: W * 1.22,
          to: W * 1.14,
          colours: { base: "#a98a6e", light: "#c9ab88", shade: "#7f6858" },
          pale: "#efcda0",
          seed: i + 3,
          detail,
          sides: 12,
        });
      /* 木箱：四根立柱、上下横条，中间斜着一根 */ else if (C > 0.04) {
        const t = 0.036,
          one = (a: T.Vector3, b: T.Vector3, w: number, h: number, up: T.Vector3, seed: number) =>
            timber(into, [a, b], { wide: w, tall: h, up, colours: crate, seed: i * 9 + seed, bevel });
        for (let k = 0; k < 4; k++) {
          const q = (k * Math.PI) / 2,
            X = vec(Math.cos(q), 0, -Math.sin(q)),
            N = vec(Math.sin(q), 0, Math.cos(q)),
            at = (x: number, y: number, z: number) =>
              X.clone().multiplyScalar(x).addScaledVector(N, z).setY(y);
          slab(into, flat([N.x * (W - t * 0.9), 0, N.z * (W - t * 0.9)], q), {
            ...wooden(crate, 0.1),
            rim: [
              [-W + 0.01, -0.03],
              [W - 0.01, -0.03],
              [W - 0.01, C - 0.01],
              [-W + 0.01, C - 0.01],
            ],
            from: 0,
            thick: 0.004,
            bevel: 0,
            thin: true,
            level: true,
            seed: k,
            open: () => 0.72,
          });
          one(at(-W + t / 2, -0.04, W - t / 2), at(-W + t / 2, C, W - t / 2), t, t, N, k);
          one(
            at(-W, 0.028, W - t / 2 - 0.002),
            at(W, 0.028, W - t / 2 - 0.002),
            t * 0.85,
            t,
            vec(0, 1, 0),
            k + 4,
          );
          one(
            at(-W, C - 0.022, W - t / 2 - 0.002),
            at(W, C - 0.022, W - t / 2 - 0.002),
            t * 0.85,
            t,
            vec(0, 1, 0),
            k + 8,
          );
          if (!plain)
            one(
              at((k % 2 ? 1 : -1) * (W - t), 0.05, W - t * 0.72),
              at((k % 2 ? -1 : 1) * (W - t), C - 0.045, W - t * 0.72),
              t * 0.5,
              t * 0.8,
              vec(0, 1, 0),
              k + 12,
            );
        }
        slab(
          into,
          (x, y) => ({ o: vec(x, C - 0.012, -y), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) }),
          {
            ...wooden(crate, 0.4),
            rim: [
              [-W, -W],
              [W, -W],
              [W, W],
              [-W, W],
            ],
            thick: 0.014,
            bevel,
            seed: 5,
          },
        );
      }
      /* 匣子：底下一圈厚边，上面一块台面 */
      const y0 = C,
        tall = B * 0.85,
        box = (k: number, a: number, b: number, seed: number) =>
          timber(into, [vec(-B * k, (a + b) / 2, 0), vec(B * k, (a + b) / 2, 0)], {
            wide: B * 2 * k,
            tall: b - a,
            colours: wood,
            seed: i * 5 + seed,
            bevel: bevel * 1.1,
          });
      if (str(v, "shape") === "round") {
        /* 圆匣子：一圈木条拼的，上下各一道宽边 */
        const look = woodLook(wood, 0.003, i + 1),
          k = B * 1.1;
        turn(
          {
            steps: [
              { r: k * 1.08, y: y0 },
              { r: k * 1.12, y: y0 + 0.006 },
              { r: k * 1.12, y: y0 + 0.028 },
              { r: k, y: y0 + 0.032, edge: 0 },
              { r: k, y: y0 + tall - 0.004, edge: 0 },
              { r: k * 1.08, y: y0 + tall },
              { r: k * 1.08, y: y0 + tall + 0.018 },
              { r: k * 1.0, y: y0 + tall + 0.022, rib: 0 },
              { r: 0.001, y: y0 + tall + 0.022 },
            ],
            sides: plain ? 9 : 14,
            rib: 0.0028,
            wobble: 0.008,
            face: (n, p, luck) => look.face(n, p, 0.5).multiplyScalar(0.95 + luck * 0.09),
            edge: look.edge,
            stuff: "wood",
            round: 0.5,
            seed: i + 2,
            detail,
          },
          into,
        );
      } else {
        box(1.12, y0, y0 + 0.03, 1);
        box(1, y0 + 0.028, y0 + tall, 2);
        box(1.08, y0 + tall - 0.004, y0 + tall + 0.022, 3);
      }
      const top = y0 + tall + 0.022;
      /* 摇把 */
      const brass = woodInk(str(v, "brass"));
      if (!plain) {
        const x = B * 1.0,
          y = y0 + tall * 0.5;
        curl(
          into,
          [
            vec(x, y, 0.01),
            vec(x + 0.055, y, 0.01),
            vec(x + 0.062, y - 0.035, 0.01),
            vec(x + 0.066, y - 0.055, 0.01),
          ],
          0.0085,
          0.0085,
          brass,
          detail,
        );
        timber(into, [vec(x + 0.066, y - 0.056, 0.01), vec(x + 0.115, y - 0.056, 0.01)], {
          wide: 0.026,
          tall: 0.026,
          colours: wood,
          seed: i,
          bevel: 0.007,
        });
      }
      /* 喇叭：从匣子后角的铜管弯上来，越走越粗，最后翻成一朵花 */
      const aim = (num(v, "aim") * Math.PI) / 180,
        way = 0.38 * (i % 2 ? -1 : 1) + r.of(-0.12, 0.12),
        dir = vec(Math.sin(way) * Math.cos(aim), Math.sin(aim), Math.cos(way) * Math.cos(aim)),
        root = vec(-B * 0.62 * (i % 2 ? -1 : 1), top, -B * 0.7),
        elbow = root.clone().add(vec(0, 0.13 + R * 0.35, -0.02)),
        mouth = elbow.clone().addScaledVector(dir, R * 1.75),
        path = new T.CatmullRomCurve3(
          [
            root.clone().add(vec(0, -0.02, 0)),
            root.clone().add(vec(0, 0.07, -0.012)),
            elbow
              .clone()
              .addScaledVector(dir, 0.02)
              .add(vec(0, -0.012, 0)),
            elbow.clone().addScaledVector(dir, R * 0.7),
            mouth,
          ],
          false,
          "centripetal",
        ),
        rows = [16, 11, 7][detail],
        lobes = num(v, "petals"),
        cols = plain ? lobes * 2 : lobes * 4,
        frames = path.computeFrenetFrames(rows, false),
        outer = ink(brass.base),
        light = ink(brass.light),
        shade = ink(brass.shade),
        inner = ink(str(v, "inner")),
        flare = num(v, "flare"),
        cells: number[][][] = [[], []];
      const at = (k: number, j: number) => {
        const t = k / rows,
          a = (j / cols) * Math.PI * 2,
          open = smooth(0.5, 1, t),
          far = 0.019 + (R - 0.019) * Math.max(0, (t - 0.34) / 0.66) ** (2.6 - flare),
          /* 口上一瓣一瓣：瓣尖外翻，瓣缝收进去 */
          petal = Math.abs(Math.cos((a * lobes) / 2)) ** 0.7,
          w = far * (1 + open * 0.12 * (petal - 0.5)),
          /* 花口往外翻，再往后卷一点 */
          back = -(open ** 3) * R * 0.16 * flare * petal;
        return path
          .getPointAt(t)
          .addScaledVector(frames.normals[k], Math.cos(a) * w)
          .addScaledVector(frames.binormals[k], Math.sin(a) * w)
          .addScaledVector(frames.tangents[k], back);
      };
      for (const side of [0, 1])
        for (let k = side ? Math.floor(rows * 0.3) : 0; k <= rows; k++)
          cells[side].push(
            Array.from({ length: cols + 1 }, (_, j) => {
              const p = at(k, j),
                du = at(k, j + 1).sub(at(k, j - 1)),
                dv = at(Math.min(rows, k + 1), j).sub(at(Math.max(0, k - 1), j)),
                n = du.cross(dv).normalize(),
                rib = Math.abs(Math.cos(((j / cols) * Math.PI * 2 * lobes) / 2)) ** 0.7,
                t = k / rows;
              if (n.dot(p.clone().sub(path.getPointAt(t))) < 0) n.negate();
              if (side) n.negate();
              const base = side
                ? blend(
                    blend(inner, ink("#7a4a3e"), smooth(0.85, 0.5, t) * 0.7),
                    light,
                    smooth(0.8, 1, t) * 0.55,
                  )
                : blend(blend(outer, light, smooth(0, 1, n.y) * 0.6), shade, smooth(0, -1, n.y) * 0.4);
              base.multiplyScalar(0.94 + 0.08 * rib);
              return into.put(
                {
                  p: [p.x, p.y, p.z],
                  n: [n.x, n.y, n.z],
                  ink: base,
                  skin: [j * 0.01, t],
                  open: side ? 0.55 + 0.45 * smooth(0.5, 0.95, t) : 1,
                },
                "plaster",
                4,
              );
            }),
          );
      /* 里外两层，朝向自己试一个三角形就知道 */
      cells.forEach((g) => {
        const P = (k: number) => vec(into.pos[k * 3], into.pos[k * 3 + 1], into.pos[k * 3 + 2]),
          N = (k: number) => vec(into.nor[k * 3], into.nor[k * 3 + 1], into.nor[k * 3 + 2]),
          m = g.length - 2,
          flip =
            P(g[m][1])
              .sub(P(g[m][0]))
              .cross(P(g[m + 1][0]).sub(P(g[m][0])))
              .dot(N(g[m][0])) < 0;
        for (let k = 0; k + 1 < g.length; k++)
          for (let j = 0; j < cols; j++) {
            const q = [g[k][j], g[k][j + 1], g[k + 1][j + 1], g[k + 1][j]];
            if (flip) q.reverse();
            into.quad(q[0], q[1], q[2], q[3]);
          }
      });
      /* 喇叭喉咙里面是黑的：封一片深色，不然从正面能望穿 */
      const throat = path.getPointAt(Math.floor(rows * 0.3) / rows),
        away = path.getTangentAt(Math.floor(rows * 0.3) / rows),
        black = ink("#5a3a36"),
        plug = Array.from({ length: 8 }, (_, k) => {
          const q = throat
            .clone()
            .addScaledVector(frames.normals[Math.floor(rows * 0.3)], Math.cos(k * 0.785) * 0.0185)
            .addScaledVector(frames.binormals[Math.floor(rows * 0.3)], Math.sin(k * 0.785) * 0.0185);
          return into.put(
            { p: [q.x, q.y, q.z], n: [away.x, away.y, away.z], ink: black, skin: [0, 0], open: 0.4 },
            "plaster",
          );
        });
      for (let k = 1; k + 1 < 8; k++) {
        into.tri(plug[0], plug[k], plug[k + 1]);
        into.tri(plug[0], plug[k + 1], plug[k]);
      }
      if (!plain)
        curl(
          into,
          [vec(root.x, top - 0.002, root.z), vec(root.x, top + 0.028, root.z)],
          0.034,
          0.028,
          brass,
          detail,
        );
      if (!plain) {
        /* 唱臂：从铜管搭到唱片上 */
        const a = root.clone().add(vec(0, 0.05, 0)),
          b = vec(B * 0.32, top + 0.03, B * 0.2);
        curl(
          into,
          [
            a,
            a
              .clone()
              .lerp(b, 0.5)
              .add(vec(0, 0.022, 0)),
            b,
            b.clone().add(vec(0, -0.014, 0.008)),
          ],
          0.0095,
          0.009,
          brass,
          detail,
        );
      }
      /* 旁边的 */
      const extra = str(v, "extra"),
        side = i % 2 ? 1 : -1;
      if (extra === "records")
        /* 两三张唱片靠着，露出半张黑的 */
        for (let k = 0; k < (plain ? 1 : 3); k++) {
          const sleeve = ["#d98b76", "#8fb0a6", "#e8d3a4", "#93a9c2"][(i + k) % 4],
            q = 0.098,
            m = place(
              [side * (W + 0.05) + k * 0.016 * side, q * 0.94, W * 0.42 + 0.028 * k],
              side * 0.42 + k * 0.08,
              1,
              -0.3,
              k * 0.05 - 0.04,
            ),
            one = new Solid();
          if (!plain) {
            const disc = new Solid();
            pottery(
              disc,
              [
                [q * 0.9, 0],
                [q * 0.92, 0.002],
                [q * 0.9, 0.004],
                [0.001, 0.004],
              ],
              "#4a434b",
              { detail: 1, sides: 16 },
            );
            one.add(disc, place([0.012, q * 0.5, -0.003], 0, 1, Math.PI / 2));
          }
          slab(one, flat([0, 0, 0], 0), {
            stuff: "plaster",
            face: ink(sleeve),
            edge: blend(ink(sleeve), ink("#fff6e6"), 0.5),
            side: blend(ink(sleeve), ink("#6b4a52"), 0.25),
            rim: [
              [-q, -q],
              [q, -q],
              [q, q],
              [-q, q],
            ],
            from: -0.006,
            thick: 0.012,
            bevel: plain ? 0 : 0.002,
            back: true,
          });
          if (!plain)
            slab(one, flat([0, 0, 0.0065], 0), {
              stuff: "plaster",
              face: blend(ink(sleeve), ink("#fff3dc"), 0.62),
              rim: Array.from({ length: 10 }, (_, j): XY => [
                Math.cos(j * 0.628) * q * 0.52,
                Math.sin(j * 0.628) * q * 0.52,
              ]),
              thick: 0.0008,
              bevel: 0,
              thin: true,
            });
          into.add(one, m);
        }
      else if (extra === "flowers")
        potted(
          l,
          vec(side * (W + 0.1), -0.002, W * 0.62),
          1.12,
          ["#f3b0ba", "#f3cf7a", "#c9a7dc", "#fff1e0"][i],
          i * 7 + 2,
          detail,
        );
    }),
    /* 唱片单独一块，一拨就转 */
    ...looks(
      "gramophone-disc",
      { box: v.box },
      (l, _i, detail) => {
        const into = l.solid,
          plain = detail === 2,
          D = (num(v, "box") / 2) * 0.86;
        /* 唱片：黑的一片，中间一块红标 */
        pottery(
          into,
          [
            [D * 0.96, 0],
            [D, 0.004],
            [D * 0.96, 0.0085],
            [0.001, 0.0085],
          ],
          "#4a434b",
          { detail, sides: 20 },
        );
        if (!plain)
          for (const k of [0.82, 0.62])
            pottery(
              into,
              [
                [D * k, 0.009],
                [D * k - 0.004, 0.0093],
                [D * k - 0.009, 0.009],
              ],
              "#6d646c",
              { detail, sides: 20 },
            );
        pottery(
          into,
          [
            [D * 0.36, 0.0088],
            [D * 0.34, 0.0105],
            [0.001, 0.0105],
          ],
          "#d8705e",
          { detail, sides: 12 },
        );
        pottery(
          into,
          [
            [0.006, 0.01],
            [0.006, 0.022],
            [0.001, 0.025],
          ],
          "#e6c078",
          { detail, sides: 6 },
        );
        /* 红标上印着一道浅的，转起来才看得出在转 */
        if (!plain) {
          const one = [
            [0.12, 0.035],
            [0.26, 0.035],
            [0.26, -0.035],
            [0.12, -0.035],
          ].map(([x, z]) =>
            into.put(
              { p: [D * x, 0.0109, D * z], n: [0, 1, 0], ink: ink("#ffe9c9"), skin: [x, z] },
              "plaster",
            ),
          );
          into.quad(one[0], one[3], one[2], one[1]);
        }
      },
      1,
    ),
  ],
  lay(site, v) {
    const r = dice(site.seed * 39 + 7),
      W = num(v, "box") / 2 + 0.055,
      H = num(v, "crate") + num(v, "box") * 0.42,
      tint = r.of(0.97, 1.03);
    return stand(site, 0.4, {
      puts: [
        { piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint },
        ...(on(v, "disc")
          ? [
              {
                piece: LOOKS,
                m: place([0.012, num(v, "crate") + num(v, "box") * 0.425 + 0.022, 0.02]),
                lie: true,
                tint,
                part: true,
                split: true,
                joint: "disc" as const,
              },
            ]
          : []),
      ],
      feet: [
        { x: 0, z: 0, rx: W * 1.12, rz: W * 0.8, bare: 0.1, dark: 0.55 },
        { x: 0, z: 0, rx: W * 0.8, rz: W * 1.12, bare: 0.1, dark: 0.55 },
      ],
      blocks: [{ t: "post", x: 0, z: 0, r: W * 1.15, top: H + num(v, "horn") }],
    });
  },
};

/* ---------- 树桩上的下午茶 ---------- */
/** 不是树桩的桌子：三条腿的小圆桌，或者两片圆板夹一截粗轴的大线轴。站在原点 */
const roundTable = (kind: string, R: number, H: number, colour: string, seed: number, detail: Detail) => {
  const into = new Solid(),
    c = woodInk(colour),
    look = woodLook(c, 0.003, seed + 1),
    plain = detail === 2,
    slab = Math.min(0.03, H * 0.16),
    disc = (r: number, y0: number, y1: number) =>
      turn(
        {
          steps: [
            { r: r * 0.95, y: y0 },
            { r, y: y0 + 0.004 },
            { r, y: y1 - 0.004 },
            { r: r * 0.96, y: y1, rib: 0 },
            { r: 0, y: y1 },
          ],
          sides: plain ? 9 : 16,
          rib: 0.002,
          wobble: 0.01,
          face: (n, q, luck) => (n.y > 0.8 ? blend(ink(c.base), ink(c.light), 0.62) : look.face(n, q, luck)),
          edge: look.edge,
          stuff: "wood",
          round: 0.5,
          seed,
          detail,
        },
        into,
      );
  if (kind === "spool") {
    disc(R * 1.02, H - slab, H);
    disc(R * 1.02, -0.01, slab);
    turn(
      {
        steps: [
          { r: R * 0.5, y: slab },
          { r: R * 0.5, y: H - slab },
        ],
        sides: plain ? 7 : 11,
        rib: 0.004,
        groove: 0.006,
        seam: blend(ink(c.shade), ink("#6b4230"), 0.4),
        wobble: 0.01,
        face: (n, q, luck) => look.face(n, q, 0.5).multiplyScalar(0.84 + luck * 0.18),
        edge: look.edge,
        stuff: "wood",
        stave: true,
        round: 0.4,
        seed: seed + 2,
        detail,
      },
      into,
    );
    return into;
  }
  disc(R * 1.04, H - slab, H);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.5 + seed;
    timber(
      into,
      [
        vec(Math.cos(a) * R * 0.5, H - slab, Math.sin(a) * R * 0.5),
        vec(Math.cos(a) * R * 0.98, -0.05, Math.sin(a) * R * 0.98),
      ],
      {
        wide: R * 0.16 + 0.008,
        tall: R * 0.16 + 0.008,
        colours: c,
        seed: seed * 3 + k,
        bevel: plain ? 0 : 0.006,
      },
    );
  }
  return into;
};
/** 几套瓷器：奶白配砖红、配灰蓝，豆青配奶白，鹅黄配棕，灰蓝配奶白 */
const CHINA: [china: string, stripe: string][] = [
  ["#fff3e2", "#e08a78"],
  ["#fff3e2", "#7f9fbd"],
  ["#b5cfbe", "#fff3e2"],
  ["#f6dc9c", "#b98566"],
  ["#fff3e2", "#8fb08a"],
  ["#a9bfd2", "#fff3e2"],
  ["#f0c3b8", "#fff3e2"],
];
export const teaStump: Asset = {
  id: "tea-stump",
  name: "下午茶",
  group: "yard",
  place: "point",
  span: 0.45,
  deal: 8,
  staging: { as: ["hero", "near"], mood: ["garden", "village", "valley", "camp", "festival"], wide: 0.5 },
  knobs: [
    { ...metres("tall", "树桩多高", 0.14, 0.6, 0.27, 0.01), roam: [0.22, 0.34] } as Knob,
    { ...metres("fat", "树桩多粗", 0.14, 0.4, 0.23, 0.01), roam: [0.2, 0.27] } as Knob,
    {
      t: "sel",
      key: "table",
      name: "桌子",
      at: "stump",
      options: [
        ["stump", "树桩"],
        ["round", "小圆桌"],
        ["spool", "大线轴"],
      ],
      roam: ["stump", "stump", "round", "spool"],
    },
    {
      t: "sel",
      key: "stool",
      name: "坐什么",
      at: "stump",
      options: [
        ["stump", "小木墩"],
        ["stool", "圆凳加软垫"],
        ["cushion", "地上的软垫"],
      ],
      roam: ["stump", "stool", "cushion"],
    },
    {
      t: "sel",
      key: "cloth",
      name: "桌布",
      at: "none",
      options: [
        ["none", "不铺"],
        ["round", "铺一块"],
      ],
      roam: ["none", "round"],
    },
    {
      t: "num",
      key: "pot",
      name: "茶壶多大",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.2],
    },
    {
      t: "sel",
      key: "make",
      name: "茶壶的样子",
      at: "round",
      options: [
        ["round", "圆肚子"],
        ["tall", "高瘦的"],
        ["flat", "扁扁的"],
      ],
      roam: ["round", "tall", "flat"],
    },
    { ...count("cups", "几只杯子", 0, 5, 2), roam: [1, 3.4] } as Knob,
    { t: "tog", key: "cake", name: "有一块蛋糕", at: true },
    {
      t: "sel",
      key: "treat",
      name: "点心",
      at: "cake",
      options: [
        ["cake", "三角蛋糕"],
        ["cookies", "一碟饼干"],
        ["macaron", "一摞小圆饼"],
        ["fruit", "一碟浆果"],
      ],
      roam: ["cake", "cookies", "macaron", "fruit"],
    },
    { ...count("seats", "几个小木墩", 0, 5, 2), roam: [0.6, 4.4] } as Knob,
    {
      t: "num",
      key: "spread",
      name: "根撑多开",
      min: 0,
      max: 2,
      step: 0.05,
      at: 0.8,
      u: "倍",
      d: 2,
      roam: [0.4, 1.1],
    },
    { t: "col", key: "china", name: "瓷器", at: "#fff3e2", roam: CHINA.map((c) => c[0]), tie: "china" },
    {
      t: "col",
      key: "stripe",
      name: "瓷器上的花边",
      at: "#e08a78",
      roam: CHINA.map((c) => c[1]),
      tie: "china",
    },
    { t: "col", key: "tea", name: "茶", at: "#c97f4a", roam: ["#c97f4a", "#c97f4a", "#b9c06a", "#d98a72"] },
    when(
      "stool",
      ["stool", "cushion"],
      {
        t: "col",
        key: "linen",
        name: "桌布的颜色",
        at: "#e8a090",
        roam: ["#e8a090", "#9fbfae", "#e9c17a", "#a9bdd0"],
      },
      { key: "cloth", is: ["round"] },
    ),
    {
      t: "col",
      key: "wood",
      name: "树桩",
      at: "#a98a6e",
      roam: ["#a98a6e", "#a98a6e", "#91704f", "#a69c8d", "#b98d68"],
    },
  ],
  pieces: (v) => {
    const base = {
        ...defaults(stump),
        tall: num(v, "tall"),
        fat: num(v, "fat"),
        spread: num(v, "spread"),
        roots: 6,
        wood: str(v, "wood"),
      },
      seat = { ...defaults(stump), tall: 0.17, fat: 0.1, spread: 0.35, rings: 2, wood: str(v, "wood") };
    return [
      ...stump
        .pieces(base)
        .slice(0, LOOKS)
        .map((p, i): Piece => ({
          key: `tea-stump|${i}|${JSON.stringify({ ...v, seats: 0 })}`,
          make(detail) {
            const l = lump(),
              r = dice(i * 77 + 37),
              plain = detail === 2,
              table = str(v, "table"),
              own =
                table === "stump"
                  ? p.make(detail).solid
                  : roundTable(table, num(v, "fat"), num(v, "tall"), str(v, "wood"), i, detail),
              R = num(v, "fat");
            l.solid.add(own);
            /* 树桩顶是斜的：找到正中间那一点和它的朝向，东西都顺着它摆 */
            let hub = 0,
              best = Infinity;
            for (let k = 0; k < own.pos.length / 3; k++) {
              const far =
                Math.hypot(own.pos[k * 3], own.pos[k * 3 + 2]) + (own.nor[k * 3 + 1] > 0.95 ? 0 : 9);
              if (far < best) [best, hub] = [far, k];
            }
            const n = vec(own.nor[hub * 3], own.nor[hub * 3 + 1], own.nor[hub * 3 + 2]),
              c = vec(own.pos[hub * 3], own.pos[hub * 3 + 1], own.pos[hub * 3 + 2]),
              seatAt = (x: number, z: number, yaw = 0) =>
                new T.Matrix4().compose(
                  vec(x, c.y - (n.x * (x - c.x) + n.z * (z - c.z)) / n.y + 0.001, z),
                  new T.Quaternion()
                    .setFromUnitVectors(vec(0, 1, 0), n)
                    .multiply(new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), yaw)),
                  vec(1, 1, 1),
                ),
              china = str(v, "china"),
              clay = woodInk(china),
              into = l.solid,
              stripe = str(v, "stripe"),
              put = (one: Solid, x: number, z: number, yaw = 0) => into.add(one, seatAt(x, z, yaw));
            if (str(v, "cloth") === "round") {
              /* 桌布：平平地铺着，过了边垂下一圈波浪，配一道奶白的边 */
              const linen = ink(str(v, "linen")),
                pale = blend(linen, ink("#fffaf0"), 0.4),
                deep = blend(linen, ink("#7a4e62"), 0.28),
                hem = ink("#fff6e6"),
                m = plain ? 16 : 36,
                one = new Solid(),
                rows: [number, number, number][] = [
                  [0.0001, 0.003, 0],
                  [1.06, 0.004, 0],
                  [1.13, -0.008, 0.25],
                  [1.16, -0.05, 1],
                  [1.17, -0.05, 1],
                  [1.18, -0.066, 1],
                ],
                at = (k: number, j: number) => {
                  const a = (j / m) * Math.PI * 2,
                    [far, y, loose] = rows[k],
                    wave = Math.cos(a * 9) * loose;
                  return vec(
                    Math.sin(a) * R * (far + 0.035 * wave),
                    y - 0.012 * wave * loose,
                    Math.cos(a) * R * (far + 0.035 * wave),
                  );
                };
              for (let k = 0; k + 1 < rows.length; k++) {
                if (k === 3) continue;
                for (let j = 0; j < m; j++) {
                  const q = [at(k, j), at(k + 1, j), at(k + 1, j + 1), at(k, j + 1)],
                    n = q[3].clone().sub(q[1]).cross(q[2].clone().sub(q[0])).normalize();
                  if (n.y < 0 && k < 2) n.negate();
                  if (k >= 2 && n.x * q[0].x + n.z * q[0].z < 0) n.negate();
                  const lit =
                      k < 2
                        ? pale
                        : k === 4
                          ? hem
                          : blend(
                              blend(
                                linen,
                                pale,
                                smooth(-0.2, 0.8, Math.cos((j + 0.5) * 9 * ((Math.PI * 2) / m))),
                              ),
                              deep,
                              smooth(0.2, -1, Math.cos((j + 0.5) * 9 * ((Math.PI * 2) / m))) * 0.6,
                            ),
                    ids = q.map((p) =>
                      one.put(
                        { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: lit, skin: [p.x, p.z] },
                        "plaster",
                        5,
                      ),
                    );
                  one.quad(ids[0], ids[1], ids[2], ids[3]);
                }
              }
              put(one, 0, 0);
            }
            /* 茶壶 */
            const K = num(v, "pot") * (R / 0.23) ** 0.6,
              pot = new Solid(),
              make = str(v, "make"),
              q = 0.098 * K * (make === "tall" ? 0.86 : make === "flat" ? 1.06 : 1);
            pottery(
              pot,
              [
                [q * 0.62, 0],
                [q * 0.94, q * 0.35],
                [q * 1.0, q * 0.56],
                [q * 1.02, q * 0.78],
                [q * 0.96, q * 1.06],
                [q * 0.62, q * 1.42],
                [q * 0.46, q * 1.5],
              ],
              china,
              { detail, sides: 12, stripe: [q * 0.56, q * 0.78, stripe] },
            );
            pottery(
              pot,
              [
                [q * 0.52, q * 1.47],
                [q * 0.5, q * 1.54],
                [q * 0.24, q * 1.7],
                [q * 0.08, q * 1.74],
              ],
              china,
              { detail, sides: 10 },
            );
            pottery(
              pot,
              [
                [q * 0.07, q * 1.72],
                [q * 0.16, q * 1.84],
                [q * 0.12, q * 1.98],
                [0.001, q * 2.02],
              ],
              stripe,
              { detail, sides: 7 },
            );
            curl(
              pot,
              [
                vec(q * 0.88, q * 0.6, 0),
                vec(q * 1.35, q * 0.78, 0),
                vec(q * 1.5, q * 1.2, 0),
                vec(q * 1.75, q * 1.42, 0),
              ],
              q * 0.2,
              q * 0.1,
              clay,
              detail,
            );
            curl(
              pot,
              [
                vec(-q * 0.72, q * 1.24, 0),
                vec(-q * 1.36, q * 1.3, 0),
                vec(-q * 1.52, q * 0.82, 0),
                vec(-q * 0.95, q * 0.5, 0),
              ],
              q * 0.095,
              q * 0.085,
              clay,
              detail,
            );
            const lift = make === "tall" ? 1.36 : make === "flat" ? 0.72 : 1;
            if (lift !== 1) for (let e = 1; e < pot.pos.length; e += 3) pot.pos[e] *= lift;
            put(pot, -R * 0.08, -R * 0.34, r.of(-0.4, 0.4));
            /* 杯子和碟子，杯里有茶 */
            const m = num(v, "cups"),
              g = 0.044 * (R / 0.23) ** 0.6;
            for (let k = 0; k < m; k++) {
              const cup = new Solid(),
                a = m < 3 ? [0.92, -0.98][k] : 0.9 - (k * 3.9) / (m - 1);
              pottery(
                cup,
                [
                  [g * 0.7, 0],
                  [g * 1.6, g * 0.16],
                  [g * 1.66, g * 0.27],
                  [g * 0.8, g * 0.2],
                  [0.001, g * 0.2],
                ],
                china,
                { detail, sides: 11 },
              );
              pottery(
                cup,
                [
                  [g * 0.56, g * 0.2],
                  [g * 0.92, g * 0.66],
                  [g * 1.05, g * 1.3],
                  [g * 0.94, g * 1.3],
                  [g * 0.84, g * 1.04],
                ],
                china,
                { detail, sides: 10 },
              );
              pottery(
                cup,
                [
                  [g * 0.92, g * 1.06],
                  [0.001, g * 1.07],
                ],
                str(v, "tea"),
                { detail, sides: 10 },
              );
              if (!plain)
                curl(
                  cup,
                  [
                    vec(g * 0.96, g * 1.1, 0),
                    vec(g * 1.48, g * 1.08, 0),
                    vec(g * 1.44, g * 0.66, 0),
                    vec(g * 0.86, g * 0.56, 0),
                  ],
                  g * 0.12,
                  g * 0.1,
                  clay,
                  1,
                );
              put(cup, Math.sin(a) * R * 0.6, Math.cos(a) * R * 0.44 + R * 0.02, r() * 6.28);
            }
            /* 一块三角蛋糕：两层坯子夹奶油，顶上一颗草莓 */
            const treat = str(v, "treat"),
              dish = (one: Solid, k = 1) =>
                pottery(
                  one,
                  [
                    [g * 0.9 * k, 0],
                    [g * 1.9 * k, g * 0.16],
                    [g * 1.96 * k, g * 0.26],
                    [g * 1.2 * k, g * 0.2],
                    [0.001, g * 0.2],
                  ],
                  china,
                  { detail, sides: 12 },
                );
            if (on(v, "cake") && treat !== "cake") {
              const one = new Solid();
              dish(one);
              if (treat === "cookies")
                /* 几片圆饼干，斜着叠成一圈 */
                for (let k = 0; k < (plain ? 3 : 5); k++) {
                  const a = k * 1.26 + 0.4,
                    c = new Solid(),
                    s = g * 0.62;
                  pottery(
                    c,
                    [
                      [s * 0.94, 0],
                      [s, s * 0.14],
                      [s * 0.9, s * 0.26],
                      [0.001, s * 0.3],
                    ],
                    k % 2 ? "#dba765" : "#c98f55",
                    { detail: detail === 0 ? 1 : detail, sides: 9 },
                  );
                  if (!plain)
                    for (const [x, z] of [
                      [0.3, 0.2],
                      [-0.35, 0.1],
                      [0.05, -0.4],
                    ])
                      berry(c, {
                        at: [x * s, s * 0.27, z * s],
                        r: s * 0.11,
                        colour: "#7a4b3e",
                        seed: k,
                        detail: 2,
                      });
                  one.add(c, place([Math.sin(a) * g * 0.72, g * 0.24, Math.cos(a) * g * 0.72], a, 1, 0.42));
                }
              else if (treat === "macaron")
                /* 小圆饼摞成塔：粉的、绿的、黄的，中间一道奶白 */
                [
                  [-0.62, 0.36, 0],
                  [0.62, 0.36, 0],
                  [0, -0.68, 0],
                  [0, 0.05, 1],
                ].forEach(([x, z, up], k) => {
                  const s = g * 0.6,
                    c = ["#efa9a4", "#a9c99a", "#f0cd80", "#c4aeda"][(k + i) % 4],
                    y = g * 0.24 + up * s * 0.98;
                  for (const [h, w, col] of [
                    [0, 1, c],
                    [0.38, 0.92, "#fff4e2"],
                    [0.52, 1, c],
                  ] as const)
                    pottery(
                      one,
                      [
                        [s * w * 0.8, 0],
                        [s * w, s * 0.12],
                        [s * w * 0.94, s * 0.34],
                        [0.001, s * 0.42],
                      ],
                      col,
                      { m: place([x * g, y + h * s, z * g]), detail: detail === 0 ? 1 : detail, sides: 9 },
                    );
                });
              /* 堆一小堆红的蓝的浆果 */ else
                for (let k = 0; k < (plain ? 5 : 11); k++) {
                  const ring = k < 7 ? k : k - 7,
                    a = ring * (k < 7 ? 0.898 : 1.57) + 0.3,
                    far = g * (k < 7 ? 0.92 : 0.45);
                  berry(one, {
                    at: [Math.sin(a) * far, g * (k < 7 ? 0.42 : 0.84), Math.cos(a) * far],
                    r: g * r.of(0.3, 0.38),
                    colour: ["#dc6455", "#6f82a8", "#dc6455", "#8c6a94"][k % 4],
                    seed: k,
                    detail: detail === 0 ? 1 : 2,
                  });
                }
              into.add(one, seatAt(R * 0.05, R * 0.56, 0.5 + r.of(-0.4, 0.4)));
            }
            if (on(v, "cake") && treat === "cake") {
              const cake = new Solid(),
                w = g * 1.15,
                long = g * 2.3,
                rim: XY[] = [
                  [-w, -long * 0.42],
                  [w, -long * 0.42],
                  [0, long * 0.58],
                ],
                up = (y: number) => (x: number, z: number) => ({
                  o: vec(x, y, -z),
                  X: vec(1, 0, 0),
                  Y: vec(0, 0, -1),
                  N: vec(0, 1, 0),
                });
              pottery(
                cake,
                [
                  [g * 0.9, 0],
                  [g * 1.9, g * 0.16],
                  [g * 1.96, g * 0.26],
                  [g * 1.2, g * 0.2],
                  [0.001, g * 0.2],
                ],
                china,
                { detail, sides: 12 },
              );
              const layers: [number, number, string][] = [
                [0.2, 0.42, "#eec07e"],
                [0.62, 0.14, "#fff4e4"],
                [0.76, 0.4, "#eec07e"],
                [1.16, 0.2, "#fff4e4"],
              ];
              for (const [y, h, col] of plain ? [layers[0], layers[3]] : layers)
                slab(cake, up(g * y), {
                  stuff: "plaster",
                  face: ink(col),
                  edge: blend(ink(col), ink("#ffffff"), 0.4),
                  side: blend(ink(col), ink("#b0705a"), 0.12),
                  rim,
                  thick: g * (plain ? h + 0.35 : h),
                  bevel: plain ? 0 : 0.0015,
                  seed: 3,
                });
              berry(cake, {
                at: [0, g * 1.58, long * 0.12],
                r: g * 0.36,
                colour: "#e0604f",
                seed: i,
                detail,
                squash: 1.15,
              });
              const one = lump();
              if (!plain)
                for (let k = 0; k < 4; k++)
                  leaf(
                    one.leafy,
                    {
                      outline: OUTLINES.oval,
                      length: 1,
                      half: 0.3,
                      rise: -0.2,
                      curl: 0.1,
                      sweep: 0,
                      rows: 2,
                    },
                    { root: ink("#5f9e52"), tip: ink("#9ccb66") },
                    place([0, g * 1.96, long * 0.12], k * 1.57, g * 0.42),
                    { hub: vec(0, g * 1.9, long * 0.12), puff: vec(0, 1, 0), sway: 0 },
                  );
              const where = seatAt(R * 0.05, R * 0.56, 0.5 + r.of(-0.4, 0.4));
              into.add(cake, where);
              l.leafy.add(one.leafy, where);
            }
            /* 有的桌上落着一片叶子 */
            if (i === 2) fallen(l, seatAt(R * 0.68, -R * 0.32, 0.8), 0.07, 2, detail);
            return l;
          },
        })),
      ...(str(v, "stool") === "stump"
        ? stump.pieces(seat).slice(0, LOOKS)
        : looks("tea-seat", { stool: v.stool, wood: v.wood, linen: v.linen }, (l, i, detail) => {
            const soft = { colour: str(v, "linen"), stripe: i % 2 ? "#fbefda" : undefined, detail, seed: i };
            if (str(v, "stool") === "cushion")
              return cushion(l.solid, place([0, 0, 0]), { w: 0.25, d: 0.25, h: 0.1, ...soft });
            l.solid.add(roundTable("round", 0.092, 0.16, str(v, "wood"), i, detail));
            cushion(l.solid, place([0, 0.157, 0]), { w: 0.18, d: 0.18, h: 0.055, ...soft });
          })),
    ];
  },
  lay(site, v) {
    const r = dice(site.seed * 87 + 3),
      R = num(v, "fat"),
      stumpy = str(v, "table") === "stump",
      foot = R * (stumpy ? 1 + 0.5 * num(v, "spread") : 0.95),
      n = num(v, "seats"),
      feet = [{ x: 0, z: 0, rx: foot, rz: foot, bare: 0.1, dark: 0.5 }],
      puts = [{ piece: site.seed % LOOKS, m: place([0, -0.005, 0]), tint: r.of(0.98, 1.03) }],
      blocks: NonNullable<ReturnType<Asset["lay"]>["blocks"]> = [
        { t: "post", x: 0, z: 0, r: R * 1.1, top: num(v, "tall") },
        { t: "slab", x: 0, z: 0, rx: R, rz: R, yaw: 0, top: num(v, "tall") },
      ];
    for (let k = 0; k < n; k++) {
      const a = (n < 3 ? [1.35, -1.55][k] : 1.3 - (k * 5) / n) + r.of(-0.15, 0.15),
        far = foot + (stumpy ? 0.24 : 0.27),
        [x, z] = [Math.sin(a) * far, Math.cos(a) * far * 0.9];
      puts.push({
        piece: LOOKS + ((site.seed + k) % LOOKS),
        m: place([x, -0.005, z], r() * 6.28),
        tint: r.of(0.94, 1.06),
      });
      feet.push({ x, z, rx: 0.115, rz: 0.115, bare: 0.08, dark: 0.5 });
      blocks.push({ t: "post", x, z, r: 0.11, top: 0.17 });
    }
    return stand(site, 0.45, { puts, feet, blocks });
  },
};

/* ---------- 一摞书和小油灯 ---------- */
/** 书皮的几套颜色，三本一起换 */
const COVERS = [
  ["#6b9a86", "#c4695b", "#8c7f86"],
  ["#7b93b8", "#e2b565", "#a3675e"],
  ["#c98a6a", "#7c8f6c", "#e0d2b4"],
  ["#9a7fa6", "#6f9aa3", "#d79a8c"],
  ["#5f7f8c", "#d8c49a", "#b0604f"],
];
export const bookStack: Asset = {
  id: "book-stack",
  name: "油灯和书",
  group: "lamp",
  place: "point",
  span: 0.3,
  knobs: [
    may(count("books", "几本书", 1, 8, 3), [1.8, 5.2]),
    may(metres("long", "书多大", 0.14, 0.6, 0.36, 0.01), [0.3, 0.41]),
    may(metres("thick", "一本多厚", 0.03, 0.14, 0.076, 0.002), [0.056, 0.094]),
    {
      t: "num",
      key: "mess",
      name: "摞得多随意",
      min: 0,
      max: 2,
      step: 0.05,
      at: 0.8,
      d: 2,
      roam: [0.3, 1.5],
    },
    { t: "tog", key: "lamp", name: "上面放油灯", at: true },
    {
      t: "sel",
      key: "light",
      name: "什么灯",
      at: "oil",
      options: [
        ["oil", "油灯"],
        ["candle", "三支蜡烛"],
        ["box", "玻璃提灯"],
      ],
      roam: ["oil", "candle", "box", "oil"],
    },
    {
      t: "num",
      key: "size",
      name: "油灯多大",
      min: 0.5,
      max: 2,
      step: 0.05,
      at: 1.3,
      u: "倍",
      d: 2,
      roam: [1.1, 1.5],
    },
    {
      t: "sel",
      key: "aside",
      name: "旁边",
      at: "none",
      options: [
        ["none", "没有"],
        ["open", "摊开一本"],
        ["cup", "一杯茶"],
        ["apple", "一颗苹果"],
      ],
      roam: ["none", "open", "cup", "apple"],
    },
    ...lampKnobs(0.45, 1, GLOWS),
    ...(["a", "b", "c"] as const).map((k, i) =>
      may(
        colour(k, `第${"一二三"[i]}本`, COVERS[0][i]),
        COVERS.map((c) => c[i]),
        "cover",
      ),
    ),
  ],
  staging: { as: ["near", "lamp"], mood: ["garden", "village", "camp", "town"], wide: 0.25 },
  pieces: (v) =>
    looks("book-stack", { ...v, power: 0, reach: 0 }, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 51 + 45),
        plain = detail === 2,
        n = num(v, "books"),
        L = num(v, "long"),
        TK = num(v, "thick"),
        mess = num(v, "mess"),
        page = ink("#f8e9cf"),
        gold = ink("#e4b86a");
      const off = vec(0, 0, 0);
      let y = 0.004;
      for (let k = 0; k < n; k++) {
        const w = L * r.of(0.92, 1.05) * (1 - 0.05 * Math.min(4, k)),
          d = w * 0.72,
          h = TK * r.of(0.85, 1.2),
          c = ink(str(v, ["a", "b", "c"][k % 3])),
          pale = blend(c, ink("#fff0dc"), 0.42),
          dim = blend(c, ink("#4d3c4c"), 0.35),
          t = Math.min(0.012, h * 0.18),
          one = new Solid(),
          up = (yy: number) => (x: number, z: number) => ({
            o: vec(x, yy, -z),
            X: vec(1, 0, 0),
            Y: vec(0, 0, -1),
            N: vec(0, 1, 0),
          }),
          rim = (kx: number, kz: number, sx = 0): XY[] => [
            [(-w / 2) * kx + sx, (-d / 2) * kz],
            [(w / 2) * kx + sx, (-d / 2) * kz],
            [(w / 2) * kx + sx, (d / 2) * kz],
            [(-w / 2) * kx + sx, (d / 2) * kz],
          ],
          skin = { stuff: "plaster" as const, face: blend(c, pale, 0.12), edge: pale, side: c };
        /* 下封面、书页、上封面 */
        slab(one, up(0), { ...skin, rim: rim(1, 1), thick: t, bevel: plain ? 0 : 0.003, seed: k });
        slab(one, up(t * 0.9), {
          stuff: "plaster",
          face: page,
          side: blend(page, ink("#c9a27e"), 0.22),
          rim: rim(0.94, 0.93, -w * 0.012),
          thick: h - t * 1.8,
          bevel: 0,
          seed: k + 9,
        });
        slab(one, up(h - t), { ...skin, rim: rim(1, 1), thick: t, bevel: plain ? 0 : 0.003, seed: k + 3 });
        /* 书脊：圆圆地鼓出来，烫两道金 */
        const m = plain ? 2 : 6,
          spine = (x0: number, x1: number, more: number, col: T.Color, edge: T.Color) => {
            const P = Array.from({ length: m + 1 }, (_, q) => {
              const a = (q / m) * Math.PI;
              return {
                z: d / 2 - 0.004 + Math.sin(a) * h * 0.26 + more,
                y: h / 2 - Math.cos(a) * (h / 2 + more * 0.5),
                n: vec(0, -Math.cos(a), Math.sin(a) + 0.2).normalize(),
              };
            });
            for (let q = 0; q < m; q++) {
              const ids = [
                [x0, q],
                [x1, q],
                [x1, q + 1],
                [x0, q + 1],
              ].map(([x, e]) =>
                one.put(
                  {
                    p: [x, P[e].y, P[e].z],
                    n: P[e].n.toArray(),
                    ink: blend(col, edge, smooth(0.1, 1, P[e].n.y) * 0.6),
                    skin: [x, P[e].y],
                  },
                  "plaster",
                  6,
                ),
              );
              one.quad(ids[0], ids[1], ids[2], ids[3]);
            }
            for (const [x, s] of [
              [x0, -1],
              [x1, 1],
            ]) {
              const ids = P.map((e) =>
                one.put({ p: [x, e.y, e.z], n: [s, 0, 0], ink: dim, skin: [e.y, e.z] }, "plaster", 7),
              );
              for (let q = 1; q < m; q++)
                if (s > 0) one.tri(ids[0], ids[q + 1], ids[q]);
                else one.tri(ids[0], ids[q], ids[q + 1]);
            }
          };
        spine(-w / 2, w / 2, 0, c, pale);
        if (!plain)
          for (const x of [-0.3, 0.3]) spine(x * w - 0.009, x * w + 0.009, 0.002, gold, ink("#fff0c4"));
        const turnBy = r.of(-0.22, 0.22) * mess + (k % 2 ? 0.12 : -0.06) * mess;
        off.add(vec(r.of(-0.012, 0.012) * mess, 0, r.of(-0.012, 0.012) * mess));
        into.add(one, place([off.x, y, off.z], turnBy));
        y += h + 0.001;
      }
      const beside = str(v, "aside"),
        spot = place([L * 0.66, 0.004, L * 0.12], 0.5);
      if (beside === "open") {
        /* 摊开的一本：两边的书页各鼓起一道弧，中间压下去 */
        const w = L * 0.36,
          d = L * 0.5,
          c = ink(str(v, "b")),
          m = place([L * 0.72, 0.003, L * 0.26], -0.5 + (i % 3) * 0.3),
          one = new Solid(),
          n = plain ? 3 : 6;
        slab(
          one,
          (x: number, z: number) => ({
            o: vec(x, 0, -z),
            X: vec(1, 0, 0),
            Y: vec(0, 0, -1),
            N: vec(0, 1, 0),
          }),
          {
            stuff: "plaster",
            face: c,
            edge: blend(c, ink("#fff0dc"), 0.42),
            side: c,
            rim: [
              [-w * 1.05, -d * 0.53],
              [w * 1.05, -d * 0.53],
              [w * 1.05, d * 0.53],
              [-w * 1.05, d * 0.53],
            ],
            thick: 0.01,
            bevel: plain ? 0 : 0.002,
            seed: 4,
          },
        );
        for (const s of [-1, 1]) {
          const row = Array.from({ length: n + 1 }, (_, k) => {
            const t = k / n,
              up = 0.012 + 0.032 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.1)) ** 0.8;
            return [-1, 1].map((z) =>
              one.put(
                {
                  p: [s * w * t, up, z * d * 0.49],
                  n: vec(s * (t - 0.42) * 0.9, 1, 0)
                    .normalize()
                    .toArray(),
                  ink: blend(page, ink("#d8b48c"), t < 0.1 ? 0.5 : 0.04 * k),
                  skin: [t, z],
                },
                "plaster",
                8,
              ),
            );
          });
          for (let k = 0; k < n; k++) {
            const q = [row[k][0], row[k][1], row[k + 1][1], row[k + 1][0]];
            if (s < 0) q.reverse();
            one.quad(q[0], q[1], q[2], q[3]);
            /* 前后两头看得见书页的厚 */
            for (const z of [0, 1]) {
              const [a, b] = [row[k][z], row[k + 1][z]].map((id) => [
                  one.pos[id * 3],
                  one.pos[id * 3 + 1],
                  one.pos[id * 3 + 2],
                ]),
                N: [number, number, number] = [0, 0, z ? 1 : -1],
                e = [[a[0], 0.009, a[2]], [b[0], 0.009, b[2]], b, a].map((p) =>
                  one.put(
                    {
                      p: p as [number, number, number],
                      n: N,
                      ink: blend(page, ink("#c9a27e"), 0.25),
                      skin: [0, 0],
                    },
                    "plaster",
                    9,
                  ),
                );
              if (s > 0 === z > 0) one.quad(e[0], e[1], e[2], e[3]);
              else one.quad(e[3], e[2], e[1], e[0]);
            }
          }
        }
        into.add(one, m);
      }
      if (beside === "cup") {
        const china = "#f3ead8",
          g = 0.046;
        pottery(
          into,
          [
            [g * 0.9, 0],
            [g * 1.9, g * 0.16],
            [g * 1.96, g * 0.26],
            [g * 1.2, g * 0.2],
            [0.001, g * 0.2],
          ],
          china,
          { m: spot, detail, sides: 12 },
        );
        pottery(
          into,
          [
            [g * 0.62, g * 0.2],
            [g * 0.94, g * 0.7],
            [g * 1.06, g * 1.36],
            [g * 0.94, g * 1.36],
            [g * 0.86, g * 1.0],
          ],
          china,
          { m: spot, detail, sides: 12, stripe: [g * 0.9, g * 1.1, str(v, "a")] },
        );
        pottery(
          into,
          [
            [g * 0.9, g * 1.06],
            [0.001, g * 1.08],
          ],
          "#b9805a",
          { m: spot, detail, sides: 10 },
        );
        const ear = new Solid();
        curl(
          ear,
          [
            vec(g * 0.92, g * 1.1, 0),
            vec(g * 1.48, g * 1.08, 0),
            vec(g * 1.44, g * 0.66, 0),
            vec(g * 0.86, g * 0.56, 0),
          ],
          g * 0.12,
          g * 0.1,
          woodInk(china),
          detail,
        );
        into.add(ear, spot);
      }
      if (beside === "apple") {
        const at = vec(0, 0, 0).applyMatrix4(spot);
        fruit(
          { at: [at.x, 0, at.z], r: 0.052, colour: i % 2 ? "#e0705a" : "#b9c56a", seed: i + 3, detail },
          into,
        );
      }
      const light = str(v, "light");
      if (on(v, "lamp") && light === "candle") {
        /* 三支高矮不一的蜡烛，立在一只浅碟里 */
        const k = num(v, "size") * 0.92,
          m = place([off.x - 0.01, y, off.z - 0.005], 0.4 + i, k);
        pottery(
          into,
          [
            [0.05, 0],
            [0.078, 0.008],
            [0.084, 0.022],
            [0.074, 0.02],
            [0.001, 0.012],
          ],
          "#a9785a",
          { m, detail, sides: 12 },
        );
        for (const [q, tall] of [0.105, 0.075, 0.05].entries()) {
          const a = q * 2.1 + 0.4,
            far = 0.034;
          candle(into, m.clone().multiply(place([Math.cos(a) * far, 0.012, Math.sin(a) * far])), {
            r: 0.0185,
            h: tall,
            wax: "#f6e6c8",
            glow: str(v, "glow"),
            seed: i * 3 + q,
            detail,
          });
        }
      }
      if (on(v, "lamp") && light === "box") {
        const k = num(v, "size") * 0.92,
          tall = 0.17 * k,
          m = place([off.x - 0.01, y, off.z - 0.005], 0.5 + r.of(-0.3, 0.3));
        into.add(
          glassLamp({ ...v, metal: "#7f7672" }, { w: 0.115 * k, h: tall, seed: i + 2, detail, kind: "box" }),
          m,
        );
        into.add(
          hoop(0.026 * k, 0.0045 * k, { ...METAL, base: "#7f7672" }, i, detail),
          m.clone().multiply(place([0, tall + 0.021 * k, 0])),
        );
      }
      if (on(v, "lamp") && light === "oil") {
        /* 油灯：铜座子、玻璃罩、里面一朵小火 */
        const k = num(v, "size") * 1,
          brass = "#a87650",
          m = place([off.x - 0.01, y, off.z - 0.005], 0.4, k);
        pottery(
          into,
          [
            [0.058, 0],
            [0.062, 0.008],
            [0.05, 0.018],
            [0.036, 0.026],
            [0.052, 0.048],
            [0.05, 0.062],
            [0.034, 0.072],
            [0.034, 0.082],
            [0.001, 0.083],
          ],
          brass,
          { m, detail, sides: 11 },
        );
        const ring = new Solid();
        curl(
          ring,
          [
            vec(-0.044, 0.052, 0),
            vec(-0.082, 0.062, 0),
            vec(-0.092, 0.036, 0),
            vec(-0.07, 0.018, 0),
            vec(-0.044, 0.024, 0),
          ],
          0.0065,
          0.006,
          woodInk(brass),
          detail,
        );
        into.add(ring, m);
        const glass = new Solid();
        glassTube(
          glass,
          [
            [0.034, 0.08],
            [0.053, 0.102],
            [0.057, 0.126],
            [0.045, 0.152],
            [0.029, 0.172],
            [0.027, 0.205],
          ],
          plain ? 8 : 16,
          { heart: vec(0, 0.118, 0), kind: "flame", ink: ink(paper(v).mid), size: 0.05, seed: i + 2 },
        );
        into.add(glass, m);
        pottery(
          into,
          [
            [0.029, 0.206],
            [0.031, 0.21],
            [0.026, 0.214],
            [0.02, 0.21],
          ],
          "#d9b98c",
          { m, detail, sides: 9 },
        );
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 93 + 1),
      L = num(v, "long"),
      H = num(v, "books") * num(v, "thick");
    return stand(site, 0.3, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.98, 1.03) }],
      feet: [
        { x: 0, z: 0, rx: L * 0.5, rz: L * 0.3, bare: 0.09, dark: 0.55 },
        { x: 0, z: 0, rx: L * 0.42, rz: L * 0.4, bare: 0.09, dark: 0.55 },
        ...(str(v, "aside") === "none"
          ? []
          : [
              {
                x: L * 0.68,
                z: L * 0.18,
                rx: str(v, "aside") === "open" ? L * 0.36 : 0.08,
                rz: str(v, "aside") === "open" ? L * 0.3 : 0.08,
                bare: 0.06,
                dark: 0.35,
              },
            ]),
      ],
      blocks: [{ t: "post", x: 0, z: 0, r: L * 0.46, top: H }],
      lamps: on(v, "lamp") ? [lampOf(v, 0, H + 0.12 * num(v, "size"), 0.05, 1)] : [],
    });
  },
};

export default [
  rooted(gramophone),
  rooted(teaStump, { at: 0.8 }),
  rooted(bookStack, { at: 0.7, tall: 0.62 }),
];
