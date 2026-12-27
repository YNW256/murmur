import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, Solid, type Lump } from "../../engine/kit/clay";
import { OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { STONE, stoneLook, type StoneInk } from "../../engine/kit/stone";
import { num, str, when, type Asset, type Detail, type Values } from "../../engine/things/types";
import { ceiling, lampGlass } from "../houses/glass";
import { GLOWS, lampKnobs, lampOf, milkBall, paper, rod } from "../props/lanterns";
import { along, METAL, metalLook, timber, woodKnobs, woodOf } from "../props/parts";
import { bouquet } from "../props/greens";
import { turn, type Step } from "../props/turn";
import { looks, stand } from "../scenes/common";
import { Crown, type LeafForm } from "../trees/parts/crown";
import { ball } from "../trees/parts/ball";
import { bow, vec } from "./festive";

const SPAN = 0.4,
  LOOKS = 3;
/** 比别处的木头暖一点，配得上红绿 */
const WARM = { base: "#b98a62", light: "#d8b088", shade: "#8a6450" };
const LEAF: LeafForm = {
  outline: OUTLINES.spoon,
  half: 0.4,
  rise: -0.18,
  curl: 0.14,
  cup: 0.14,
  ragged: 0.03,
  fade: 0.4,
  grain: 1,
};
/**
 * 花环：一圈短胖的叶子，里外三层，都顺着一个方向斜着；底下一个大蝴蝶结。
 * 圈在 m 的 xy 平面里，正面朝 z
 */
export const wreath = (
  l: Lump,
  m: T.Matrix4,
  o: { size: number; leaf: string; bow: string; berry: string; detail: Detail; seed: number },
) => {
  const r = dice(o.seed * 7 + 2),
    far = o.detail === 2,
    leaf = ink(o.leaf),
    colours: LeafInk = {
      deep: "#" + blend(leaf, ink("#2d6656"), 0.5).getHexString(),
      main: o.leaf,
      light: "#" + blend(leaf, ink("#cfe08a"), 0.45).getHexString(),
    },
    c = new Crown(l.leafy, o.detail, colours, 0),
    R = o.size,
    turn3 = new T.Matrix3().getNormalMatrix(m),
    dir = (v: T.Vector3) => v.applyMatrix3(turn3).normalize(),
    n = far ? 9 : 15;
  /* 从后往前：外圈暗，里圈次之，正面一圈最亮 */
  for (const [layer, far2, tilt, lit, size] of [
    [0, 1.12, 0.7, 0.22, 0.98],
    [1, 0.98, -0.85, 0.3, 0.66],
    [2, 1.02, 0.02, 0.62, 1.04],
  ])
    for (let j = 0; j < n; j++) {
      const a = ((j + layer * 0.37 + r.of(-0.12, 0.12)) / n) * Math.PI * 2,
        out = vec(Math.cos(a), Math.sin(a), 0),
        side = vec(-Math.sin(a), Math.cos(a), 0),
        along = side
          .clone()
          .multiplyScalar(0.8)
          .addScaledVector(out, tilt + r.of(-0.14, 0.14))
          .add(vec(0, 0, layer === 2 ? 0.34 : 0.12)),
        face = vec(0, 0, 1)
          .addScaledVector(out, 0.35 * Math.sign(tilt))
          .addScaledVector(side, -0.3);
      c.add({
        form: LEAF,
        at: out
          .clone()
          .multiplyScalar(R * far2 * 0.92)
          .setZ(layer === 2 ? R * 0.26 : R * 0.04)
          .applyMatrix4(m),
        along: dir(along),
        face: dir(face),
        length: R * 0.62 * size * (far ? 1.4 : 1) * r.of(0.92, 1.1),
        /* 上半圈迎光 */
        lit: lit + 0.12 * Math.sin(a) + r.of(-0.08, 0.08),
        /* 朝天的只有上半圈，下雪时才不会整圈都白 */
        puff: dir(vec(out.x * 0.5, out.y * 0.55 + 0.32, 0.75)),
        sway: 0,
      });
    }
  c.bake();
  /* 几颗小红果，三三两两 */
  if (!far)
    for (let j = 0; j < 7; j++) {
      const a = Math.PI * (0.02 + 0.32 * Math.floor(j / 2)) + (j % 2) * 0.24,
        at = vec(Math.cos(a) * R * 0.96, Math.sin(a) * R * 0.96, R * (0.5 + 0.05 * (j % 2))).applyMatrix4(m);
      ball(l.leafy, {
        at,
        size: R * 0.115,
        colour: o.berry,
        shine: dir(vec(-0.3, 0.7, 0.6)),
        detail: 2,
        hub: at,
        sway: 0,
        seed: j,
      });
    }
  bow(
    l.solid,
    m
      .clone()
      .multiply(
        new T.Matrix4().makeTranslation(0, -R * 0.98, R * 0.42).multiply(new T.Matrix4().makeRotationX(0.42)),
      ),
    { size: R * 0.92, colour: o.bow, detail: o.detail, seed: o.seed, hang: true },
  );
};

/** 尺寸都从这几个数来，摆灯光时也用它 */
const shape = (v: Values) => {
  const H = num(v, "tall"),
    k = num(v, "size"),
    lamp = 0.21 * k,
    roof = 0.2 * k;
  return { H, k, lamp, roof, post: H - lamp - roof - 0.05 * k, half: 0.06 * (0.7 + 0.3 * k) };
};
/** 四方的一截石头：柱脚、托盘、灯顶都是它 */
const slab = (
  into: Solid,
  steps: Step[],
  c: StoneInk,
  tall: number,
  seed: number,
  detail: Detail,
  sides = 4,
) => {
  const look = stoneLook(c, tall, 0.005, seed);
  turn(
    {
      steps: steps.map((s) => ({ ...s, r: s.r * (sides === 4 ? Math.SQRT2 : 1.12) })),
      sides,
      rib: 0.005,
      spin: sides === 4 ? Math.PI / 4 : Math.PI / 6,
      wobble: 0.01,
      face: look.face,
      edge: look.edge!,
      stuff: "stone",
      round: 0.1,
      seed,
      detail,
    },
    into,
  );
};
/** 花环路灯：石头柱脚、方木杆、四面玻璃的灯，顶是厚石帽，下雪时正好积一层；杆上挂一只花环 */
export const streetLamp: Asset = {
  id: "street-lamp",
  name: "花环路灯",
  group: "lamp",
  place: "point",
  span: SPAN,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.9,
      max: 2.6,
      step: 0.05,
      at: 1.5,
      u: "米",
      d: 2,
      roam: [1.22, 1.66],
    },
    {
      t: "sel",
      key: "head",
      name: "灯罩",
      at: "box",
      options: [
        ["box", "四面玻璃"],
        ["globe", "圆玻璃球"],
        ["six", "六面玻璃"],
      ],
      roam: ["six", "globe", "box", "box"],
    },
    {
      t: "sel",
      key: "post",
      name: "灯杆",
      at: "wood",
      options: [
        ["wood", "方木"],
        ["stone", "石柱"],
        ["iron", "铁杆"],
      ],
      roam: ["stone", "wood", "iron", "wood"],
    },
    {
      t: "sel",
      key: "hang",
      name: "杆上挂着",
      at: "wreath",
      options: [
        ["wreath", "花环"],
        ["swirl", "绕着的松枝"],
        ["basket", "两只花篮"],
        ["candy", "红白条"],
      ],
      roam: ["swirl", "basket", "wreath", "wreath", "wreath", "candy"],
    },
    {
      t: "num",
      key: "size",
      name: "灯多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.86, 1.12],
    },
    {
      t: "num",
      key: "roof",
      name: "顶多宽",
      min: 0.8,
      max: 1.5,
      step: 0.02,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.86, 1.1],
    },
    {
      t: "num",
      key: "ring",
      name: "花环多大",
      min: 0,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    ...lampKnobs(1, 1.5, GLOWS),
    {
      t: "col",
      key: "leaf",
      name: "花环的叶子",
      at: "#6ca75c",
      roam: ["#6ca75c", "#5f9a78", "#6ca75c", "#8cb264"],
    },
    {
      t: "col",
      key: "bow",
      name: "蝴蝶结",
      at: "#d65c50",
      roam: ["#d65c50", "#e3b257", "#7f9fc4", "#d65c50", "#f1e6d2"],
    },
    {
      t: "col",
      key: "stone",
      name: "石头",
      at: STONE.shade,
      roam: [STONE.shade, STONE.shade, "#b9a88f", "#8f979c"],
    },
    when(
      "post",
      ["iron"],
      { t: "col", key: "iron", name: "铁杆", at: "#5f7269", roam: ["#5f7269", "#62666f", "#8a6a55"] },
      { key: "hang", is: ["basket"] },
    ),
    ...woodKnobs(WARM),
  ],
  staging: {
    as: ["lamp", "pair", "hero"],
    mood: ["winter", "festival", "town", "village"],
    wide: 0.24,
    most: 2,
  },
  pieces: (v) =>
    looks(
      "street-lamp",
      v,
      (l, i, detail) => {
        const g = shape(v),
          { k, half, post } = g,
          wood = woodOf(v),
          base = ink(str(v, "stone")),
          stone: StoneInk = {
            base: str(v, "stone"),
            light: "#" + blend(base, ink("#fff0dc"), 0.34).getHexString(),
            shade: "#" + blend(base, ink("#5b5468"), 0.35).getHexString(),
            edge: STONE.edge,
          },
          into = l.solid;
        /* 柱脚两层 */
        slab(
          into,
          [
            { r: half * 1.9, y: -0.05 },
            { r: half * 1.86, y: 0.1 },
            { r: half * 1.4, y: 0.135 },
            { r: half * 1.3, y: 0.16 },
            { r: 0, y: 0.161 },
          ],
          stone,
          0.4,
          i * 5 + 1,
          detail,
        );
        const kind = str(v, "post"),
          iron = {
            ...METAL,
            base: str(v, "iron"),
            light: "#" + blend(ink(str(v, "iron")), ink("#fff3de"), 0.35).getHexString(),
          },
          metal = metalLook(post, 0.003, i + 3, iron);
        if (kind === "stone")
          /* 石柱：一整根，往上收一点，中间一道箍 */
          slab(
            into,
            [
              { r: half * 1.12, y: 0.12 },
              { r: half * 1.02, y: post * 0.52 },
              { r: half * 1.24, y: post * 0.525 },
              { r: half * 1.24, y: post * 0.56 },
              { r: half * 1.0, y: post * 0.565 },
              { r: half * 0.94, y: post },
            ],
            stone,
            post,
            i * 5 + 9,
            detail,
          );
        else if (kind === "iron")
          /* 铁杆：细细的圆杆，脚上、腰上、顶上各鼓一道 */
          turn(
            {
              steps: [
                { r: half * 1.1, y: 0.14 },
                { r: half * 1.05, y: 0.2 },
                { r: half * 0.62, y: 0.26 },
                { r: half * 0.52, y: post * 0.5 },
                { r: half * 0.82, y: post * 0.52 },
                { r: half * 0.82, y: post * 0.545 },
                { r: half * 0.48, y: post * 0.565 },
                { r: half * 0.44, y: post * 0.93 },
                { r: half * 0.9, y: post },
              ],
              sides: detail === 2 ? 6 : 11,
              rib: 0,
              wobble: 0.004,
              face: metal.face,
              edge: metal.edge!,
              stuff: "plaster",
              round: 0.85,
              seed: i + 2,
              detail,
            },
            into,
          );
        else
          timber(
            { size: [half * 2, post - 0.1, half * 2], seed: i * 9 + 4, bevel: 0.007, colours: wood, detail },
            place([0, 0.1 + (post - 0.1) / 2, 0]),
            into,
          );
        /* 灯座：杆顶上往外撑开的一块 */
        slab(
          into,
          [
            { r: half * 1.05, y: post - 0.03 * k },
            { r: 0.114 * k, y: post + 0.012 * k },
            { r: 0.122 * k, y: post + 0.048 * k },
            { r: 0, y: post + 0.05 * k },
          ],
          stone,
          0.1,
          i * 5 + 2,
          detail,
        );
        /* 灯室下窄上宽，四根角柱夹着玻璃 */
        const y0 = post + 0.05 * k,
          y1 = y0 + g.lamp,
          q0 = 0.094 * k,
          q1 = 0.13 * k,
          t = 0.027 * k,
          head = str(v, "head"),
          many = head === "six" ? 6 : 4,
          /* 六面的：角在一圈上，四面的：角在对角线上 */
          corners =
            many === 6
              ? Array.from({ length: 6 }, (_, j) => {
                  const a = (j / 6) * Math.PI * 2 + Math.PI / 6;
                  return [Math.cos(a) * 1.22, Math.sin(a) * 1.22];
                })
              : [
                  [1, 1],
                  [-1, 1],
                  [-1, -1],
                  [1, -1],
                ];
        if (head === "globe") {
          /* 圆玻璃球：下面一只浅托，上面一顶小帽 */
          const R = g.lamp * 0.62;
          milkBall(into, { at: [0, y0 + g.lamp * 0.52, 0], R, seed: i + 1, detail }, paper(v));
        } else {
          corners.forEach(([x, z], j) =>
            timber(
              {
                size: [t, new T.Vector3(q1 - q0, g.lamp, q1 - q0).length(), t],
                seed: i * 9 + 20 + j,
                bevel: 0.0035,
                colours: wood,
                detail,
              },
              along([x * q0, y0, z * q0], [x * q1, y1, z * q1], [0, 0, 1]),
              into,
            ),
          );
          const c = paper(v),
            at = ([x, z]: number[], q: number, y: number) => vec(x * q * 0.97, y, z * q * 0.97);
          corners.forEach((a, j) => {
            const b = corners[(j + many - 1) % many];
            lampGlass(into, [at(a, q0, y0), at(b, q0, y0), at(b, q1, y1), at(a, q1, y1)], {
              heart: vec(0, y0 + q0 * 0.95, 0),
              kind: "flame",
              ink: ink(c.mid),
              size: q0,
              seed: j + i * many + 1,
            });
          });
          ceiling(
            into,
            y1,
            q1 * (many === 6 ? 1.18 : 1.35),
            many,
            many === 6 ? Math.PI / 6 : Math.PI / 4,
            "#d8b890",
          );
          /* 上沿一圈横木，压住玻璃 */
          for (let j = 0; j < many; j++) {
            const [a, b] = [corners[j], corners[(j + 1) % many]];
            timber(
              {
                size: [t * 1.1, (many === 6 ? q1 * 1.22 : q1 * 2) + t * 1.12, t * 1.1],
                /* 两头不磕角：角上两根要正好对严 */
                wonky: 0,
                seed: i * 9 + 30 + j,
                bevel: 0.003,
                colours: wood,
                detail,
              },
              along([a[0] * q1, y1 - t * 0.2, a[1] * q1], [b[0] * q1, y1 - t * 0.2, b[1] * q1], [0, 1, 0]),
              into,
            );
          }
        }
        /* 灯顶：厚厚的四面坡，檐边是一道立面 */
        const R = 0.205 * k * num(v, "roof") * (head === "globe" ? 0.86 : 1);
        slab(
          into,
          [
            { r: q1 * 0.9, y: y1 },
            { r: R * 0.97, y: y1 + 0.004 * k },
            { r: R, y: y1 + 0.036 * k },
            { r: R * 0.5, y: y1 + 0.108 * k },
            { r: R * 0.27, y: y1 + 0.13 * k },
            { r: 0, y: y1 + 0.131 * k },
          ],
          stone,
          0.2,
          i * 5 + 3,
          detail,
          head === "box" ? 4 : head === "six" ? 6 : detail === 2 ? 7 : 12,
        );
        /* 顶珠 */
        const crest = stoneLook(stone, 0.1, 0.003, i + 9),
          foot = y1 + 0.122 * k;
        turn(
          {
            steps: [
              { r: 0.026 * k, y: foot },
              { r: 0.045 * k, y: foot + 0.02 * k },
              { r: 0.049 * k, y: foot + 0.04 * k },
              { r: 0.035 * k, y: foot + 0.064 * k },
              { r: 0.013 * k, y: foot + 0.075 * k },
              { r: 0, y: foot + 0.076 * k },
            ],
            sides: detail === 2 ? 5 : 9,
            rib: 0,
            wobble: 0.01,
            face: crest.face,
            edge: crest.face,
            stuff: "stone",
            round: 0.9,
            seed: i,
            detail,
          },
          into,
        );
        const ring = num(v, "ring"),
          hang = str(v, "hang"),
          thick = kind === "iron" ? half * 0.6 : half * (kind === "stone" ? 1.06 : 1);
        if (hang === "candy")
          /* 红白条：两股彩带斜着绕上去 */
          for (const [n, hue] of [
            ink(str(v, "bow")).getHSL({ h: 0, s: 0, l: 0 }).l > 0.7 ? "#d65c50" : str(v, "bow"),
            "#fbf3e4",
          ].entries()) {
            const turns = Math.max(3, Math.round(post / 0.24)),
              m = turns * [12, 8, 5][detail],
              c1 = ink(hue),
              wide = (post * 0.74) / turns / 2,
              row = Array.from({ length: m + 1 }, (_, e) => {
                const f = e / m,
                  a = f * turns * Math.PI * 2 + n * Math.PI,
                  square =
                    kind === "iron" || kind === "stone"
                      ? 1.05
                      : 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
                  R1 = thick * Math.min(1.42, square) * (kind === "stone" ? 1.36 : 1) + 0.005,
                  y = 0.2 + (post * 0.74 - wide) * f,
                  nn = vec(Math.cos(a), 0, Math.sin(a));
                return [0, 1].map((q) =>
                  into.put(
                    {
                      p: [nn.x * R1, y + q * wide, nn.z * R1],
                      n: [nn.x, 0.1, nn.z],
                      ink: blend(c1, ink("#fff4e2"), 0.12 * q),
                      skin: [f, q],
                    },
                    "plaster",
                    n + 4,
                  ),
                );
              });
            for (let e = 0; e < m; e++) into.quad(row[e][0], row[e][1], row[e + 1][1], row[e + 1][0]);
          }
        if (hang === "swirl") {
          /* 松枝：一圈圈绕上去，枝上几颗果子，顶上一个蝴蝶结 */
          const turns = Math.max(2.4, post / 0.36),
            leaf = ink(str(v, "leaf")),
            c1 = new Crown(
              l.leafy,
              detail,
              {
                deep: "#" + blend(leaf, ink("#2d6656"), 0.5).getHexString(),
                main: str(v, "leaf"),
                light: "#" + blend(leaf, ink("#cfe08a"), 0.45).getHexString(),
              },
              0,
            ),
            m = Math.round(turns * [15, 11, 7][detail]),
            lr = dice(i * 17 + 5);
          for (let e = 0; e < m; e++) {
            const f = e / m,
              a = f * turns * Math.PI * 2 + 1.2,
              out = vec(Math.cos(a), 0, Math.sin(a)),
              side = vec(-Math.sin(a), (post * 0.8) / (turns * 6.28 * thick * 1.6), Math.cos(a)).normalize(),
              far = thick * 1.28,
              y = 0.22 + (post * 0.8 - 0.1) * f;
            for (const s of [0.55, -0.55, 0.1])
              c1.add({
                form: LEAF,
                at: out
                  .clone()
                  .multiplyScalar(far)
                  .setY(y + s * 0.02),
                along: side
                  .clone()
                  .multiplyScalar(0.75)
                  .add(vec(0, s, 0))
                  .addScaledVector(out, 0.3)
                  .normalize(),
                face: out
                  .clone()
                  .add(vec(0, 0.35, 0))
                  .normalize(),
                length: 0.075 * ring * lr.of(0.88, 1.12),
                lit: 0.42 + s * 0.4 + lr.of(-0.1, 0.1),
                puff: out
                  .clone()
                  .add(vec(0, 0.4, 0))
                  .normalize(),
                sway: 0,
              });
            if (detail < 2 && e % 5 === 2) {
              const at = out
                .clone()
                .multiplyScalar(far + 0.022)
                .setY(y);
              ball(l.leafy, {
                at,
                size: 0.0125,
                colour: str(v, "bow"),
                shine: vec(-0.3, 0.7, 0.6),
                detail: 2,
                hub: at,
                sway: 0,
                seed: e,
              });
            }
          }
          c1.bake();
          bow(into, place([0, post * 0.86, thick * 1.3 + 0.012], 0, 1, 0.35), {
            size: 0.1 * ring,
            colour: str(v, "bow"),
            detail,
            seed: i,
            hang: true,
          });
        }
        if (hang === "basket" && ring > 0.05)
          /* 两只花篮：一道弯铁横过杆子，两头各挂一只 */
          for (const s of [-1, 1]) {
            const far = 0.2 * (0.7 + 0.3 * ring),
              y = post * 0.8,
              R1 = 0.068 * ring,
              weave = new Solid();
            rod(
              [
                [s * thick * 0.8, y - 0.02, 0],
                [s * far * 0.6, y + 0.03, 0],
                [s * far, y, 0],
              ],
              0.0085,
              iron,
              { detail, seed: i + s, rows: 8 },
              into,
            );
            rod(
              [
                [s * far, y, 0],
                [s * far, y - 0.06, 0],
              ],
              0.0045,
              iron,
              { detail, seed: i + s, rows: 2 },
              into,
            );
            turn(
              {
                steps: [
                  { r: R1 * 0.4, y: y - 0.06 - R1 * 1.5 },
                  { r: R1 * 0.86, y: y - 0.06 - R1 * 1.05 },
                  { r: R1, y: y - 0.06 - R1 * 0.5 },
                  { r: R1 * 1.06, y: y - 0.06 - R1 * 0.42 },
                  { r: R1 * 0.7, y: y - 0.06 - R1 * 0.42 },
                ],
                sides: detail === 2 ? 6 : 10,
                rib: 0,
                wobble: 0.02,
                face: (_n, _p, luck) => blend(ink("#b98a62"), ink("#e0bd8a"), luck * 0.6),
                edge: () => ink("#e6c797"),
                stuff: "wood",
                round: 0.7,
                seed: i + 5,
                detail,
              },
              weave,
            );
            into.add(weave, place([s * far, 0, 0]));
            bouquet(
              {
                at: vec(s * far, y - 0.06 - R1 * 0.12, 0),
                size: [R1 * 1.35, R1 * 0.85, R1 * 1.35],
                leaf: R1 * 1.05,
                count: detail === 2 ? 7 : 12,
                blooms: detail === 2 ? 3 : 6,
                bloom: str(v, "bow"),
                seed: i * 5 + s + 2,
                detail,
              },
              l,
            );
          }
        if (hang === "wreath" && ring > 0.05) {
          const R = 0.135 * ring;
          wreath(l, place([0, Math.max(R * 1.9 + 0.2, post - R * 1.75), thick + R * 0.1], 0), {
            size: R,
            leaf: str(v, "leaf"),
            bow: str(v, "bow"),
            berry: str(v, "bow"),
            detail,
            seed: i + 1,
          });
        }
      },
      LOOKS,
    ),
  lay(site, v) {
    const g = shape(v),
      r = dice(site.seed * 31 + 5),
      k = 1.9 * g.half;
    return stand(site, SPAN, {
      puts: [
        {
          piece: ((site.seed % LOOKS) + LOOKS) % LOOKS,
          m: place([0, 0, 0], 0, 1, r.of(-0.012, 0.012), r.of(-0.012, 0.012)),
          tint: r.of(0.97, 1.03),
        },
      ],
      feet: [{ x: 0, z: 0, rx: k, rz: k, bare: 0.08, dark: 0.5 }],
      blocks: [{ t: "post", x: 0, z: 0, r: k * 1.1, top: g.H }],
      lamps: [lampOf(v, 0, g.post + (0.05 + 0.12) * g.k, 0, 1, 0.21 * g.k)],
    });
  },
};

export default rooted(streetLamp);
