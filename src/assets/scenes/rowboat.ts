import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import {
  num,
  on,
  str,
  when,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Site,
  type Values,
} from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { flat, slab, timber, vec, wooden, type Frame, type Wrap, type XY } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { cord, LOOKS, looks, pole, stand } from "./common";
import { ageKnob, choice, coil, cushion, fill, keg, lifebuoy, roam, suit, woods } from "./trinkets";

const SPAN = 0.8,
  /** 船底埋下去多少：搁在岸上陷进土里一点，浮着的时候正好吃水 */ DRAFT = 0.055;

/** 船的样子。x 从船尾（负）到船头（正） */
const hull = (v: Values) => {
  const L = num(v, "long"),
    B = num(v, "wide") / 2,
    H = num(v, "deep"),
    up = num(v, "bow"),
    /* 走到几成长时，半宽是几成：船尾平平一块，中间最宽，船头收成尖 */
    form = str(v, "form"),
    beam = (s: number) =>
      form === "double"
        ? /* 两头都尖，像一片叶子 */
          Math.max(s < 0.5 ? 0.1 : 0, 1 - Math.abs((s - 0.5) / 0.5) ** 2.2)
        : form === "punt"
          ? /* 平底方头：两头都是一块平板 */
            s < 0.42
            ? 0.8 + 0.2 * smooth(-0.1, 0.42, s)
            : 1 - 0.42 * smooth(0.5, 1.05, s)
          : s < 0.42
            ? 0.74 + 0.26 * smooth(-0.1, 0.42, s)
            : Math.max(0, 1 - ((s - 0.42) / 0.58) ** 2.3),
    /* 船舷往两头翘 */
    sheer = (s: number) =>
      H *
      (1 +
        up *
          ((form === "double" ? 1.24 * Math.max(0, 0.55 - s) ** 1.6 : 0.12 * Math.max(0, 0.35 - s)) +
            (form === "punt" ? 0.3 : 0.62) * Math.max(0, s - 0.45) ** 1.6 * 2)),
    /* 船底：中间平，船头往上收 */
    keel = (s: number) =>
      form === "punt"
        ? H * 0.9 * Math.max(0, s - 0.66) ** 1.2 * 1.9
        : H *
          0.42 *
          (Math.max(0, s - 0.62) ** 1.5 + (form === "double" ? Math.max(0, 0.38 - s) ** 1.5 : 0)) *
          2.2;
  return {
    L,
    B,
    H,
    beam,
    sheer,
    keel,
    /** 船舷上的一点：s 走到几成长，h 从船底到舷顶几成 */
    side(s: number, h: number, z: 1 | -1, off = 0) {
      const wide = B * beam(s) * (0.66 + 0.34 * h ** 0.8) + off * Math.min(1, beam(s) * 4);
      return vec(
        (s - 0.5) * L + 0.05 * L * h * smooth(0.6, 1, s),
        keel(s) + (sheer(s) - keel(s)) * h,
        z * wide,
      );
    },
  };
};
/** 平放着的一块：x、y 是船的长和宽，朝上 */
const level =
  (y: number): Wrap =>
  (a, b): Frame => ({ o: vec(a, y, -b), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) });

/** 一支桨：y=0 是桨叶尖，往上是长柄，顶上一个圆把 */
const oar = (into: Solid, m: T.Matrix4, long: number, base: string, seed: number, detail: Detail) => {
  const one = new Solid(),
    wood = woodInk(base),
    c = wooden(wood, 0.5),
    blade = long * 0.33,
    w = long * 0.105,
    rim: XY[] = [
      [-w * 0.8, 0.012],
      [-w * 0.55, 0],
      [w * 0.55, 0],
      [w * 0.8, 0.012],
      [w, blade * 0.42],
      [w * 0.72, blade * 0.8],
      [0.02, blade * 1.08],
      [-0.02, blade * 1.08],
      [-w * 0.72, blade * 0.8],
      [-w, blade * 0.42],
    ];
  slab(one, flat([0, 0, 0], 0), {
    ...c,
    rim,
    from: -0.013,
    thick: 0.026,
    bevel: detail === 2 ? 0 : 0.006,
    puff: 0.004,
    back: true,
    seed,
  });
  pole(one, vec(0, blade * 0.55, 0), vec(0, long * 0.93, 0), {
    from: 0.0195,
    to: 0.018,
    colours: wood,
    seed,
    detail,
    sides: 7,
  });
  pole(one, vec(0, long * 0.9, 0), vec(0, long, 0), {
    from: 0.031,
    to: 0.027,
    colours: wood,
    seed: seed + 1,
    detail,
    sides: 7,
  });
  into.add(one, m);
};

/** 小船：一条条木板拼的，两块坐板，搭着两支桨 */
export const rowboat: Asset = {
  id: "rowboat",
  name: "小船",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "form",
      "什么船",
      "skiff",
      [
        ["skiff", "尖头平尾"],
        ["double", "两头尖"],
        ["punt", "平底方头"],
      ],
      ["skiff", "double", "punt", "skiff"],
    ),
    roam(metres("long", "多长", 0.7, 2.4, 1.2, 0.02), [1.02, 1.44]),
    roam(metres("wide", "多宽", 0.3, 1.1, 0.62, 0.02), [0.52, 0.72]),
    roam(metres("deep", "船舷多高", 0.14, 0.5, 0.31, 0.01), [0.25, 0.36]),
    { t: "num", key: "bow", name: "船头翘多高", min: 0, max: 2, step: 0.05, at: 1, u: "倍", d: 2, roam: 0.7 },
    roam(count("planks", "船舷几条木板", 2, 6, 3), [3, 4]),
    roam(count("seats", "几块坐板", 0, 4, 2), [1, 3]),
    {
      t: "sel",
      key: "oars",
      name: "船桨",
      at: "lean",
      options: [
        ["lean", "靠在一边"],
        ["both", "两边架着"],
        ["in", "收在船里"],
        ["none", "没有"],
      ],
      roam: ["lean", "both", "in", "none", "lean"],
    },
    choice(
      "load",
      "船里装着",
      "none",
      [
        ["none", "空着"],
        ["fish", "一网鱼"],
        ["flowers", "种着花"],
        ["pumpkins", "南瓜"],
        ["cushion", "软垫和毯子"],
        ["coil", "缆绳和木桶"],
        ["buoy", "救生圈"],
      ],
      ["fish", "flowers", "pumpkins", "cushion", "coil", "buoy", "none"],
    ),
    {
      t: "num",
      key: "tilt",
      name: "歪多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.35,
      d: 2,
      roam: 0.3,
    },
    { t: "tog", key: "stripe", name: "船舷刷一道漆", at: true },
    choice(
      "coat",
      "漆刷多少",
      "one",
      [
        ["one", "只刷上面一条"],
        ["whole", "整条船"],
        ["two", "两种颜色"],
      ],
      ["one", "whole", "one", "two"],
    ),
    ...suit(
      "paint:0:2",
      [
        ["#8fb7ae", "#fff0da"],
        ["#e08a74", "#fff0da"],
        ["#7f9fc0", "#f6efdf"],
        ["#e6bb62", "#8b9fae"],
        ["#f4e6cc", "#d9806c"],
        ["#a5b97c", "#fff0da"],
      ],
      colour("paint", "漆", "#8fb7ae"),
      when("coat", ["whole", "two"], colour("second", "第二种漆", "#fff0da")),
    ),
    ageKnob(["new", "worn", "old", "new"]),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 0, 0)),
    colour("oar", "船桨的木头", "#e2b98a"),
  ],
  pieces: (v) =>
    looks("rowboat", { ...v, tilt: 0 }, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        h = hull(v),
        wood = woodInk(str(v, "wood")),
        n = num(v, "planks"),
        stations = [13, 8, 5][detail],
        thick = 0.024,
        r = dice(i * 47 + 3),
        S = Array.from({ length: stations + 1 }, (_, k) => 1 - (1 - k / stations) ** 1.25);
      /* 里面：一层暗的衬，木板缝里和船舱才不透 */
      const inner = ink(wood.shade).multiplyScalar(0.9),
        skin = blend(ink(wood.base), ink(wood.light), 0.3),
        paint = woodInk(str(v, "paint")),
        varnish = blend(ink(paint.base), ink(paint.light), 0.25),
        second = woodInk(str(v, "second")),
        coat = str(v, "coat"),
        age = str(v, "age"),
        side = i % 2 ? 1 : -1,
        /* 第几条板刷什么：k = n-1 是最上面一条 */
        strake = (k: number, z: number) => {
          if (age !== "new" && k === i % Math.max(1, n - 1) && z === side) return woodInk("#d9b283");
          if (k === n - 1) return on(v, "stripe") ? paint : coat === "one" ? wood : second;
          return coat === "whole"
            ? on(v, "stripe")
              ? second
              : paint
            : coat === "two" && k === n - 2
              ? second
              : wood;
        };
      for (const z of [1, -1] as const)
        for (const inside of plain ? [false, true] : [true]) {
          /* 远处不一条条搭木板，刷漆的那条直接画在船壳上：分界处上下各一排点，颜色才不会糊开 */
          const line = 1 - 1 / n,
            marks: [number, boolean][] =
              inside || !on(v, "stripe")
                ? [
                    [0, false],
                    [0.5, false],
                    [0.97, false],
                  ]
                : [
                    [0, false],
                    [line, false],
                    [line, true],
                    [0.97, true],
                  ],
            rows = marks.map(([q, painted]) =>
              S.map((s) => {
                const p = h.side(s, q, z, inside ? -0.004 : thick * 0.6),
                  a = h.side(Math.min(1, s + 0.02), q, z),
                  b = h.side(Math.max(0, s - 0.02), q, z),
                  nn = a
                    .sub(b)
                    .cross(vec(0, 1, 0))
                    .multiplyScalar(z)
                    .setY(0)
                    .normalize();
                if (nn.z * z < 0) nn.set(-nn.x, nn.y, -nn.z);
                if (inside)
                  nn.negate()
                    .add(vec(0, 0.4, 0))
                    .normalize();
                return into.put(
                  {
                    p: [p.x, p.y, p.z],
                    n: [nn.x, nn.y, nn.z],
                    ink: inside
                      ? blend(inner, skin, q * 0.75)
                      : painted
                        ? varnish
                        : coat === "whole"
                          ? ink(on(v, "stripe") ? second.base : paint.base)
                          : skin,
                    skin: [q * 0.2, s * h.L],
                    open: inside ? 0.5 + 0.5 * q : 1,
                  },
                  "wood",
                  7,
                );
              }),
            );
          for (let q = 0; q + 1 < rows.length; q++)
            for (let k = 0; k < stations; k++) {
              const f = [rows[q][k], rows[q][k + 1], rows[q + 1][k + 1], rows[q + 1][k]];
              if (z > 0 === inside) f.reverse();
              into.quad(f[0], f[1], f[2], f[3]);
            }
        }
      /* 船舷：下面的板压在上面的板里头，一级一级往外搭 */
      if (!plain)
        for (const z of [1, -1] as const)
          for (let k = 0; k < n; k++) {
            const q0 = k / n,
              q1 = (k + 1) / n,
              path = S.map((s) => h.side(s, (q0 + q1) / 2, z, thick * 0.62 + 0.004 * k)),
              tall = (h.H / n) * 1.12;
            timber(into, path, {
              wide: thick,
              tall,
              colours: strake(k, z),
              seed: i * 9 + k * 2 + (z > 0 ? 1 : 0),
              bevel: 0.0055,
              open: (p) => 0.62 + 0.38 * smooth(-0.02, 0.1, p.y),
            });
          }
      /* 舷顶压一圈厚边 */
      const rail = woodInk("#" + blend(ink(str(v, "wood")), ink("#ffdfb6"), 0.22).getHexString());
      for (const z of [1, -1] as const)
        timber(
          into,
          S.map((s) => h.side(s, 1, z, thick * 0.5).add(vec(0, 0.012, 0))),
          {
            wide: 0.054,
            tall: 0.032,
            colours: rail,
            seed: i * 5 + z + 40,
            bevel: plain ? 0.002 : 0.006,
          },
        );
      /* 船头一根立木，船尾一块厚板 */
      const tip = h.side(1, 1, 1),
        toe = h.side(1, 0, 1);
      if (str(v, "form") === "punt") {
        const w = tip.z,
          low = h.side(1, 0, 1);
        /* 船头这块板往外斜，跟着船舷的斜度 */
        const run = (tip.x - low.x) / (tip.y - low.y),
          k = Math.hypot(1, run),
          slope: Wrap = (a, y) => ({
            o: vec(low.x + (y - low.y) * run, y, -a),
            X: vec(0, 0, -1),
            Y: vec(run / k, 1 / k, 0),
            N: vec(1 / k, -run / k, 0),
          });
        slab(into, slope, {
          ...wooden(coat === "whole" ? paint : wood, 0.4),
          rim: [
            [-low.z - 0.026, low.y - 0.012],
            [low.z + 0.026, low.y - 0.012],
            [w + 0.026, tip.y],
            [-w - 0.026, tip.y],
          ],
          from: -0.014,
          thick: 0.046,
          bevel: plain ? 0 : 0.007,
          level: true,
          back: true,
          seed: i + 4,
        });
        timber(
          into,
          [vec(tip.x + 0.004, tip.y + 0.014, -w - 0.03), vec(tip.x + 0.004, tip.y + 0.014, w + 0.03)],
          {
            wide: 0.066,
            tall: 0.034,
            colours: rail,
            seed: i + 45,
            bevel: 0.007,
          },
        );
      } else
        timber(
          into,
          [
            toe.clone().add(vec(-0.03, -0.006, 0)),
            toe
              .clone()
              .lerp(tip, 0.55)
              .add(vec(0.012, 0, 0)),
            tip.clone().add(vec(0.014, 0.045, 0)),
          ],
          {
            wide: 0.058,
            tall: 0.06,
            up: vec(1, 0, 0),
            colours: rail,
            seed: i + 50,
            bevel: 0.01,
          },
        );
      const aft: XY[] = [];
      for (const q of [0, 0.5, 1]) aft.push([h.side(0, q, 1).z + 0.01, h.side(0, q, 1).y - (q ? 0 : 0.01)]);
      const back = [...aft, ...aft.map(([a, b]): XY => [-a, b]).reverse()];
      back[2][1] += 0.004;
      slab(into, flat([-h.L / 2 - 0.012, 0, 0], -Math.PI / 2), {
        ...wooden(wood, 0.4),
        rim: back,
        from: -0.03,
        thick: 0.042,
        bevel: plain ? 0 : 0.007,
        level: true,
        back: true,
        seed: i + 3,
      });
      timber(
        into,
        [
          vec(-h.L / 2 - 0.006, h.sheer(0) + 0.014, -aft[2][0] - 0.018),
          vec(-h.L / 2 - 0.006, h.sheer(0) + 0.014, aft[2][0] + 0.018),
        ],
        {
          wide: 0.05,
          tall: 0.03,
          colours: rail,
          seed: i + 44,
          bevel: 0.006,
        },
      );
      if (str(v, "form") === "double")
        timber(
          into,
          [
            vec(-h.L / 2 + 0.02, h.keel(0) - 0.006, 0),
            vec(-h.L / 2 - 0.03, h.sheer(0) * 0.6, 0),
            vec(-h.L / 2 - 0.034, h.sheer(0) + 0.05, 0),
          ],
          { wide: 0.07, tall: 0.06, up: vec(1, 0, 0), colours: rail, seed: i + 51, bevel: 0.01 },
        );
      /* 船底：三条长板拼的，中间一道龙骨 */
      const floor = DRAFT + 0.022,
        edge = (s: number) => {
          const q = Math.min(1, Math.max(0, (floor - h.keel(s)) / (h.sheer(s) - h.keel(s))));
          return Math.max(0, h.side(s, q, 1).z - 0.004);
        },
        ends = S.filter((s) => h.keel(s) < floor),
        line = (k0: number, k1: number): XY[] => {
          const low = ends.map((s): XY => [(s - 0.5) * h.L, edge(s) * k0]),
            high = ends.map((s): XY => [(s - 0.5) * h.L, edge(s) * k1]);
          return [...low, ...high.reverse()];
        };
      for (const [k0, k1] of plain
        ? [[-1, 1]]
        : [
            [-1, -0.34],
            [-0.33, 0.33],
            [0.34, 1],
          ]) {
        const c = wooden(wood, r());
        slab(into, level(floor - 0.01), {
          ...c,
          face: blend(c.face, ink(wood.shade), 0.3),
          rim: line(k0, k1),
          thick: 0.012,
          bevel: plain ? 0 : 0.004,
          level: true,
          thin: true,
          seed: i + 7,
          open: () => 0.72,
        });
      }
      /* 坐板 */
      const seats = num(v, "seats");
      for (let k = 0; k < seats; k++) {
        const s = seats === 1 ? 0.42 : 0.2 + (0.5 * k) / (seats - 1),
          q = 0.66,
          a = h.side(s, q, 1);
        timber(into, [vec(a.x, a.y, -a.z + 0.004), vec(a.x + r.of(-0.008, 0.008), a.y, a.z - 0.004)], {
          wide: Math.min(0.15, h.L * 0.105),
          tall: 0.026,
          colours: rail,
          seed: i * 3 + k + 60,
          bevel: plain ? 0.002 : 0.006,
        });
      }
      /* 船里装的：一堆东西窝在坐板前面那一截 */
      const load = str(v, "load"),
        bx = h.L * 0.1,
        by = floor,
        bw = h.B * 0.62;
      if (load === "fish") fill(l, "fish", vec(bx, h.H * 0.78, 0), Math.min(0.2, h.B * 0.6), i + 2, detail);
      else if (load === "flowers" || load === "pumpkins")
        for (const k of load === "flowers" ? [-0.75, 0.65] : [-0.7, 0.7])
          fill(
            l,
            load,
            vec(
              bx + (load === "flowers" ? k * h.L * 0.2 : k * 0.14),
              load === "flowers" ? h.H * 0.8 : by + 0.13,
              0,
            ),
            Math.min(0.24, h.B * (load === "flowers" ? 0.72 : 0.55)) *
              (load === "flowers" && k > 0 ? 0.85 : 1),
            i + k + 3,
            detail === 0 ? 1 : detail,
          );
      else if (load === "cushion") {
        cushion(
          into,
          place([-h.L * 0.12, by + 0.05, 0], 0.1),
          [h.L * 0.34, 0.085, h.B * 1.15],
          str(v, "paint"),
          detail,
          "#fff1dc",
        );
        cushion(
          into,
          place([-h.L * 0.3, h.H * 0.66, 0.02], 0.2, 1, 0, 1.0),
          [0.2, 0.08, 0.24],
          "#f0c26e",
          detail,
          "#fff1dc",
        );
      } else if (load === "coil") {
        coil(into, [bx + 0.02, by, bw * 0.2], Math.min(0.12, h.B * 0.4), detail, i);
        keg(into, place([-h.L * 0.33, by, 0]), Math.min(0.088, h.B * 0.32), "#a9704f", i + 2, detail);
      } else if (load === "buoy")
        lifebuoy(
          into,
          place([bx + 0.02, h.H * 0.55, -side * h.B * 0.12], 0, 1, 0, -0.95),
          0.14,
          "#e2705c",
          detail,
        );
      if (age === "old" && !plain) {
        /* 舷边搭着一截湿缆绳 */
        const p = h.side(0.66, 1, side as 1 | -1);
        cord(
          into,
          [
            vec(p.x - 0.1, by + 0.03, p.z * 0.4),
            p.clone().add(vec(0, 0.04, 0)),
            vec(p.x + 0.05, DRAFT + 0.05, p.z + side * 0.05),
            vec(p.x + 0.2, DRAFT + 0.012, p.z + side * 0.13),
          ],
          { r: 0.012, detail },
        );
      }
      /* 桨 */
      const how = str(v, "oars"),
        long = Math.min(1.4, 0.36 + h.L * 0.26 + h.B * 0.4),
        wood2 = str(v, "oar"),
        aim = (tipAt: T.Vector3, over: T.Vector3, twist: number) => {
          const y = over.clone().sub(tipAt).normalize(),
            x = new T.Vector3().crossVectors(y, vec(0, 1, 0)).normalize(),
            z = new T.Vector3().crossVectors(x, y);
          return new T.Matrix4()
            .makeBasis(x, y, z)
            .setPosition(tipAt)
            .multiply(new T.Matrix4().makeRotationY(twist));
        };
      if (how === "lean")
        for (const k of [0, 1]) {
          /* 桨叶撑在地上，柄搭在船舷上，两支差一点角度 */
          const s = 0.4 + k * 0.13,
            over = h.side(s, 1, 1).add(vec(0, 0.045, 0)),
            foot = vec(over.x + 0.1 + k * 0.1, DRAFT + 0.004, over.z + 0.21 + k * 0.03);
          oar(into, aim(foot, over, r.of(-0.12, 0.12)), long * (k ? 0.97 : 1), wood2, i * 4 + k, detail);
        }
      else if (how === "both")
        for (const z of [1, -1] as const) {
          const over = h.side(0.46, 1, z).add(vec(0, 0.04, 0)),
            out = Math.min(0.42, long * 0.42),
            foot = vec(over.x - 0.16, DRAFT - 0.01, over.z + z * out);
          oar(into, aim(foot, over, 0), long, wood2, i * 4 + z + 2, detail);
        }
      else if (how === "in")
        for (const k of [0, 1]) {
          const y = h.H * 0.72;
          oar(
            into,
            aim(
              vec(h.L * 0.3, y + 0.012, (k ? -1 : 1) * h.B * 0.2),
              vec(-h.L * 0.3, y + 0.03 + k * 0.02, (k ? 1 : -1) * h.B * 0.32),
              Math.PI / 2 - 1.4,
            ),
            Math.min(long, h.L * 0.8),
            wood2,
            i * 4 + k,
            detail,
          );
        }
    }),
  lay(site, v) {
    const r = dice(site.seed * 71 + 19),
      h = hull(v),
      side = site.seed % 2 ? 1 : -1,
      roll = num(v, "tilt") * 0.3 * r.of(0.75, 1),
      blocks: Block[] = [-0.6, -0.2, 0.2, 0.55].map((t) => ({
        t: "post" as const,
        x: (t * h.L) / 2,
        z: 0,
        r: h.B * (t > 0.4 ? 0.7 : 1),
        top: h.H * 0.9,
      }));
    /* 往靠着桨的那边歪，桨才撑得住 */
    return stand(site, SPAN, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place(
            [0, -DRAFT, 0],
            0,
            1,
            Math.abs(roll) * (str(v, "oars") === "lean" ? 1 : side),
            r.of(-0.02, 0.03),
          ),
          lie: true,
          tint: r.of(0.96, 1.04),
          wet: "float",
        },
      ],
      feet: [
        { x: -h.L * 0.1, z: 0, rx: h.L * 0.37, rz: h.B * 0.76, bare: 0.09, dark: 0.55 },
        { x: h.L * 0.2, z: 0, rx: h.L * 0.25, rz: h.B * 0.5, bare: 0.09, dark: 0.5 },
        { x: -h.L * 0.38, z: 0, rx: h.L * 0.11, rz: h.B * 0.66, bare: 0.08, dark: 0.5 },
        /* 桨叶撑着的地方也让出来，不然草把它埋了 */
        ...(str(v, "oars") === "lean"
          ? [{ x: h.L * 0.12, z: h.B + 0.14, rx: 0.2, rz: 0.1, bare: 0.07, dark: 0.2 }]
          : []),
      ],
      blocks,
    });
  },
};
/** 脚边的叶子绕着整条船长一圈，别长到船里去 */
export const shore = (site: Site, v: Values): Foot[] => {
  const h = hull(v),
    s = site.r / SPAN,
    [x, z] = site.points[0];
  /* 船尾是方的，一个椭圆盖不住两个角，再补一个 */
  return [
    { x, z, rx: h.L * 0.53 * s, rz: h.B * 1.02 * s, yaw: site.yaw },
    {
      x: x - Math.cos(site.yaw) * h.L * 0.36 * s,
      z: z + Math.sin(site.yaw) * h.L * 0.36 * s,
      rx: h.L * 0.21 * s,
      rz: h.B * 1.06 * s,
      yaw: site.yaw,
    },
  ];
};

rowboat.staging = { as: ["water", "near"], mood: ["coast", "valley", "camp", "village"], wide: 0.75 };
export default rooted(rowboat, { around: (site, v) => shore(site, v) });
