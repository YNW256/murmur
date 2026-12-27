import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, str, when, type Asset, type Detail, type Values } from "../../engine/things/types";
import { creep, vine } from "../fences/vine";
import { disc, flat, slab, turned, type XY } from "../houses/slab";
import { LOOKS, looks, stand, vec } from "../scenes/common";
import { dial, hue, metres, pick } from "./dials";
import { mossy } from "./extras";
import { along, paintOf, PAINTS, timber, woodKnobs, woodOf } from "./parts";
import { rooted } from "./rooted";
import { turn } from "./turn";

/** 一面钟：圆盘、外圈、十二道刻度、两根针。圆心在 m 的原点，正面朝 +z。hour 是几点 */
const dialFace = (
  into: Solid,
  m: T.Matrix4,
  R: number,
  o: { face: string; rim: string; hour: number; detail: Detail },
) => {
  const plain = o.detail === 2,
    c = ink(o.face),
    rim = paintOf(o.rim),
    dark = ink("#5b4a50"),
    one = new Solid(),
    n = plain ? 9 : 20,
    ring = new Solid();
  /* 外圈：一道鼓起来的边 */
  turn(
    {
      steps: [
        { r: R * 1.12, y: 0 },
        { r: R * 1.17, y: R * 0.1, edge: 0 },
        { r: R * 1.1, y: R * 0.19, edge: 0 },
        { r: R * 0.99, y: R * 0.17, edge: 0 },
        { r: R * 0.97, y: R * 0.08 },
      ],
      sides: n,
      rib: 0,
      wobble: 0.004,
      face: (q) =>
        blend(
          blend(ink(rim.base), ink(rim.light), smooth(-0.1, 0.9, q.y * 0.5 - q.z * 0.7 + 0.2)),
          ink(rim.shade),
          smooth(0.2, 1, q.z) * 0.4,
        ),
      edge: () => ink(rim.light),
      stuff: "plaster",
      round: 0.8,
      seed: 2,
      detail: o.detail,
    },
    ring,
  );
  one.add(ring, new T.Matrix4().makeRotationX(Math.PI / 2));
  slab(one, flat([0, 0, 0], 0), {
    stuff: "plaster",
    face: c,
    rim: disc(R * 1.0, n),
    from: 0,
    thick: R * 0.1,
    bevel: 0,
    thin: true,
    soft: 0,
  });
  const z = R * 0.1 + 0.0012,
    line = (a: number, r0: number, r1: number, w0: number, w1: number, col: T.Color, up = 0) => {
      const d = vec(Math.sin(a), Math.cos(a), 0),
        s = vec(d.y, -d.x, 0),
        q = [
          [r0, -w0],
          [r0, w0],
          [r1, w1],
          [r1, -w1],
        ].map(([r, w]) => {
          const p = d.clone().multiplyScalar(r).addScaledVector(s, w);
          return one.put({ p: [p.x, p.y, z + up], n: [0, 0, 1], ink: col, skin: [0, 0] }, "plaster", 3);
        });
      one.quad(q[0], q[1], q[2], q[3]);
    };
  if (!plain)
    for (let k = 0; k < 12; k++)
      line(
        (k / 12) * 6.2832,
        R * (k % 3 ? 0.82 : 0.72),
        R * 0.9,
        R * (k % 3 ? 0.018 : 0.034),
        R * (k % 3 ? 0.018 : 0.034),
        k % 3 ? blend(dark, c, 0.35) : dark,
      );
  /* 时针短胖、分针细长 */
  const h = ((o.hour % 12) / 12) * 6.2832,
    mm = (o.hour % 1) * 6.2832;
  line(h, -R * 0.1, R * 0.5, R * 0.05, R * 0.026, dark, 0.0012);
  line(mm, -R * 0.14, R * 0.76, R * 0.036, R * 0.016, dark, 0.0022);
  slab(one, flat([0, 0, 0], 0), {
    stuff: "plaster",
    face: ink("#d3695a"),
    rim: disc(R * 0.07, plain ? 5 : 8),
    from: z + 0.002,
    thick: 0.002,
    bevel: 0,
    thin: true,
  });
  into.add(one, m);
};
/** 一层层的线脚：一块方板，上下收一点 */
const plinth = (
  into: Solid,
  w: number,
  d: number,
  y0: number,
  y1: number,
  c: ReturnType<typeof woodOf>,
  seed: number,
  detail: Detail,
) =>
  timber(
    { size: [d, w, y1 - y0], seed, bevel: 0.006, wonky: 0.3, colours: c, detail },
    along([-w / 2, (y0 + y1) / 2, 0], [w / 2, (y0 + y1) / 2, 0], [0, 1, 0]),
    into,
  );

/** 摆的挂点：离地多高。落地钟的摆在中间那格窗子里 */
const pivot = (v: Values) => num(v, "tall") * 0.66;
/** 立钟：老式的落地大钟、街角的灯柱钟、木桩上的小屋钟。几点钟，每一座都不一样 */
const clock: Asset = {
  id: "standing-clock",
  name: "立钟",
  group: "prop",
  place: "point",
  span: 0.4,
  deal: 4,
  sways: true,
  habit: { give: 0.24, hz: 3.4, hush: 0.14, rustle: 0, stiff: true },
  staging: { as: ["hero", "near", "mid"], mood: ["town", "garden", "ruin", "festival"], wide: 0.28 },
  knobs: [
    pick("kind", "哪种钟", { long: "落地大钟", post: "街角的柱钟", hut: "小屋钟" }),
    metres("tall", "立钟多高", [0.7, 1.8], 1.12, [0.98, 1.3]),
    metres("face", "钟面多大", [0.06, 0.2], 0.105, [0.094, 0.125], 0.005),
    dial("hour", "几点钟", [0, 12], 10.15, [1, 11.8]),
    pick("crown", "钟顶", { peak: "尖顶", arch: "圆拱", scroll: "两只小球" }),
    pick("extra", "上面有", { none: "什么都没有", ivy: "爬着藤", moss: "青苔" }),
    dial("lean", "钟歪多少", [0, 1], 0.25, [0, 0.9]),
    ...woodKnobs({ base: "#a8755a", light: "#c99a76", shade: "#75504a" }, ["sage", "blue", "cream"]),
    hue("dial", "钟面", ["#fdf3df", "#fdf3df", "#f2e0b8", "#e3ecea"]),
    hue("rim", "钟圈和摆", ["#d9ad5c", "#d9ad5c", "#b98f6a", "#8f8a88"]),
    when("kind", ["post"], hue("iron", "铁柱", ["#6f8a80", "#6b6870", "#7f6a60", PAINTS.blue[1]])),
  ],
  /* 前四种是钟身，后四种是落地钟里的那只摆：原点在挂点上 */
  pieces: (v) => [
    ...looks("standing-clock", { ...v, lean: 0 }, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        kind = str(v, "kind"),
        H = num(v, "tall"),
        R = num(v, "face"),
        wood = woodOf(v),
        crown = str(v, "crown"),
        extra = str(v, "extra"),
        o = { face: str(v, "dial"), rim: str(v, "rim"), hour: num(v, "hour") + i * 1.37, detail },
        side = i % 2 ? 1 : -1;
      let n = i * 21;
      const board = (
          w: number,
          d: number,
          a: [number, number, number],
          b: [number, number, number],
          f: [number, number, number],
          c = wood,
          wonky = 0.5,
        ) =>
          timber(
            {
              size: [w, vec(...a).distanceTo(vec(...b)), d],
              seed: ++n,
              bevel: 0.005,
              wonky,
              colours: c,
              detail,
            },
            along(a, b, f),
            into,
          ),
        topOf = (y: number, w: number, d: number, c = wood) => {
          /* 钟顶：尖顶是两片斜板，圆拱是一片弧，两只小球站在平顶上 */
          if (crown === "peak") {
            const run = w / 2 + 0.03,
              up = run * 0.72;
            slab(into, flat([0, y, 0], 0), {
              stuff: "wood",
              face: ink(c.base),
              edge: ink(c.light),
              side: ink(c.shade),
              rim: [
                [-w / 2, 0],
                [w / 2, 0],
                [0, (up * w) / 2 / run],
              ],
              from: -d / 2 + 0.006,
              thick: d - 0.012,
              bevel: 0,
              back: true,
            });
            for (const s of [1, -1])
              board(
                d + 0.05,
                0.022,
                [s > 0 ? -0.008 : 0.004, y + up + 0.008, 0],
                [s * run, y - 0.002, 0],
                [0, 1, 0],
                c,
                0.8,
              );
            return;
          }
          if (crown === "arch") {
            const m = plain ? 6 : 14,
              rim: XY[] = [];
            for (let k = 0; k <= m; k++)
              rim.push([
                Math.cos((k / m) * Math.PI) * (w / 2 + 0.012),
                Math.sin((k / m) * Math.PI) * w * 0.36,
              ]);
            slab(into, flat([0, y, 0], 0), {
              stuff: "wood",
              face: blend(ink(c.base), ink(c.light), 0.2),
              edge: ink(c.light),
              side: ink(c.base),
              rim,
              from: -d / 2 - 0.008,
              thick: d + 0.016,
              bevel: plain ? 0 : 0.006,
              back: true,
            });
            return;
          }
          plinth(into, w + 0.05, d + 0.04, y - 0.004, y + 0.026, c, ++n, detail);
          for (const x of plain ? [] : [-1, 1])
            turned(
              into,
              [
                [0.012, y + 0.024],
                [0.01, y + 0.036],
                [0.022, y + 0.052],
                [0.018, y + 0.07],
                [0.005, y + 0.08],
                [0, y + 0.092],
              ],
              8,
              {
                stuff: "plaster",
                m: place([x * (w / 2 - 0.012), 0, 0]),
                ink: (_t, q) =>
                  blend(
                    ink(paintOf(str(v, "rim")).base),
                    ink(paintOf(str(v, "rim")).light),
                    smooth(-0.2, 1, q.y + q.x * 0.4),
                  ),
              },
            );
        };
      if (kind === "long") {
        const w = R * 2.75,
          d = w * 0.62,
          waist = w * 0.74,
          head = H - R * 2.9 - 0.06,
          foot = H * 0.2;
        /* 底座、腰身、钟头三截，截和截之间一道线脚 */
        plinth(into, w * 1.06, d * 1.06, -0.03, 0.036, wood, ++n, detail);
        board(w * 0.94, d * 0.9, [0, 0.03, 0], [0, foot, 0], [0, 0, 1]);
        plinth(into, w * 1.0, d * 0.98, foot, foot + 0.024, wood, ++n, detail);
        /* 腰身：背板、两边立板、正面一个框，框里空着，看得见摆 */
        const y0 = foot + 0.022,
          y1 = head;
        board(waist, 0.02, [0, y0, -d * 0.36], [0, y1, -d * 0.36], [0, 0, 1], {
          base: wood.shade,
          light: wood.base,
          shade: "#" + blend(ink(wood.shade), ink("#3f3238"), 0.4).getHexString(),
        });
        for (const s of [1, -1])
          board(
            d * 0.78,
            0.022,
            [s * (waist / 2 - 0.011), y0, 0],
            [s * (waist / 2 - 0.011), y1, 0],
            [s, 0, 0],
          );
        for (const s of [1, -1])
          board(
            waist * 0.2,
            0.02,
            [s * waist * 0.4, y0, d * 0.38],
            [s * waist * 0.4, y1, d * 0.38],
            [0, 0, 1],
          );
        for (const y of [y0 + waist * 0.12, y1 - waist * 0.12])
          board(waist * 0.24, 0.018, [-waist * 0.32, y, d * 0.38], [waist * 0.32, y, d * 0.38], [0, 0, 1]);
        plinth(into, w * 1.02, d * 1.0, y1 - 0.002, y1 + 0.024, wood, ++n, detail);
        const top = y1 + 0.02 + R * 2.7;
        board(w * 0.94, d * 0.9, [0, y1 + 0.02, 0], [0, top, 0], [0, 0, 1]);
        dialFace(into, place([0, y1 + 0.02 + R * 1.36, d * 0.45]), R, o);
        topOf(top, w * 0.98, d * 0.94);
        if (extra === "moss")
          mossy(into, {
            at: [-side * w * 0.2, foot + 0.025, d * 0.42],
            front: d * 0.49,
            size: [w * 0.26, 0.05],
            seed: i + 5,
            detail,
          });
      } else if (kind === "post") {
        /* 铁柱：底座、柱身、两道箍、钟头前后两面 */
        const c = paintOf(str(v, "iron")),
          y = H - R * 1.32;
        turn(
          {
            steps: [
              { r: 0.086, y: -0.04 },
              { r: 0.086, y: 0.03 },
              { r: 0.066, y: 0.05 },
              { r: 0.058, y: H * 0.18, edge: 0 },
              { r: 0.04, y: H * 0.2 },
              { r: 0.028, y: H * 0.23 },
              { r: 0.024, y: H * 0.5, edge: 0 },
              { r: 0.036, y: H * 0.51 },
              { r: 0.036, y: H * 0.535 },
              { r: 0.022, y: H * 0.545 },
              { r: 0.022, y: y - R * 1.24, edge: 0 },
              { r: 0.042, y: y - R * 1.16 },
              { r: 0, y: y - R * 1.14 },
            ],
            sides: plain ? 6 : 10,
            rib: 0,
            wobble: 0.006,
            face: (q) =>
              blend(
                blend(ink(c.base), ink(c.light), smooth(0, 1, q.x * 0.6 + q.y * 0.6) * 0.6),
                ink(c.shade),
                smooth(0, -1, q.x * 0.6 + q.y * 0.5) * 0.6,
              ),
            edge: () => ink(c.light),
            stuff: "plaster",
            round: 0.6,
            seed: i,
            detail,
          },
          into,
        );
        /* 钟头：一只圆鼓 */
        const drum = new Solid();
        turn(
          {
            steps: [
              { r: R * 1.08, y: -R * 0.42 },
              { r: R * 1.2, y: -R * 0.32, edge: 0 },
              { r: R * 1.2, y: R * 0.32, edge: 0 },
              { r: R * 1.08, y: R * 0.42 },
            ],
            sides: plain ? 9 : 20,
            rib: 0,
            wobble: 0.003,
            face: (q) =>
              blend(
                blend(ink(c.base), ink(c.light), smooth(0.1, 1, -q.z) * 0.6),
                ink(c.shade),
                smooth(0.1, 1, q.z) * 0.6,
              ),
            edge: () => ink(c.light),
            stuff: "plaster",
            round: 0.8,
            seed: 3,
            detail,
          },
          drum,
        );
        into.add(drum, place([0, y, 0]).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)));
        for (const s of [1, -1]) dialFace(into, place([0, y, s * R * 0.36], s > 0 ? 0 : Math.PI), R, o);
        /* 顶上一只小尖帽 */
        turned(
          into,
          [
            [R * 0.42, y + R * 1.13],
            [R * 0.4, y + R * 1.22],
            [R * 0.16, y + R * 1.34],
            [R * 0.1, y + R * 1.5],
            [R * 0.17, y + R * 1.62],
            [0, y + R * 1.8],
          ],
          plain ? 6 : 10,
          {
            stuff: "plaster",
            ink: (_t, q) =>
              blend(
                ink(paintOf(o.rim).base),
                ink(paintOf(o.rim).light),
                smooth(-0.2, 1, q.y * 0.6 + q.x * 0.5),
              ),
          },
        );
        if (!plain)
          /* 两边各一道卷草 */
          for (const s of [1, -1])
            limb(
              {
                path: [
                  vec(s * 0.02, y - R * 1.7, 0),
                  vec(s * R * 0.62, y - R * 1.62, 0),
                  vec(s * R * 0.92, y - R * 1.16, 0),
                  vec(s * R * 0.66, y - R * 1.06, 0),
                  vec(s * R * 0.6, y - R * 1.28, 0),
                ],
                radius: (t) => 0.0085 * (1 - 0.35 * t),
                around: 5,
                rows: detail ? 7 : 14,
                colours: c,
                stuff: "plaster",
                cap: true,
              },
              into,
            );
        if (extra === "ivy") climbUp(l, 0.03, H * 0.5, i, detail);
      } else {
        /* 小屋钟：木桩顶着一间小屋，屋里嵌着钟，底下吊两只松果坠子 */
        const w = R * 2.7,
          d = w * 0.6,
          y = H - R * 3.6;
        board(0.075, 0.07, [0, -0.08, 0], [0, y, 0], [0, 0, 1], wood, 1.3);
        plinth(into, w * 1.14, d * 1.24, y - 0.002, y + 0.024, wood, ++n, detail);
        const cream = paintOf("#f1dfbf");
        board(w * 0.94, d, [0, y + 0.022, 0], [0, y + 0.022 + R * 2.55, 0], [0, 0, 1], cream);
        for (const s of [1, -1])
          board(
            0.026,
            0.02,
            [s * w * 0.455, y + 0.022, d * 0.5],
            [s * w * 0.455, y + 0.022 + R * 2.55, d * 0.5],
            [0, 0, 1],
          );
        dialFace(into, place([0, y + 0.022 + R * 1.3, d * 0.5]), R, o);
        topOf(y + 0.02 + R * 2.55, w * 1.02, d + 0.05);
        if (!plain)
          for (const s of [1, -1]) {
            const x = s * w * 0.2,
              low = y - 0.075 - (s > 0 ? 0.05 : 0);
            limb(
              {
                path: [vec(x, y, d * 0.44), vec(x, low, d * 0.44)],
                radius: () => 0.0035,
                around: 4,
                rows: 1,
                colours: { base: "#d9ad5c", light: "#f3d793", shade: "#96703f" },
                stuff: "plaster",
              },
              into,
            );
            turned(
              into,
              [
                [0, low - 0.062],
                [0.013, low - 0.046],
                [0.018, low - 0.028],
                [0.014, low - 0.008],
                [0, low],
              ],
              8,
              {
                stuff: "wood",
                m: place([x, 0, d * 0.44]),
                ink: (t) => ink(Math.round(t * 4) % 2 ? "#a8755a" : "#7d5546"),
              },
            );
          }
        if (extra === "ivy") climbUp(l, 0.045, y * 0.8, i, detail);
      }
      if (extra === "ivy" && kind === "long") {
        const w = R * 2.75;
        for (const [x, up] of [
          [-side * 0.42, 0.62],
          [-side * 0.24, 0.36],
        ])
          vine(
            l,
            {
              grips: creep(
                (a, q) =>
                  q > H * up
                    ? undefined
                    : {
                        p: vec(x * w + a, q, w * 0.31 * (q < H * 0.2 ? 0.95 : 0.8) + 0.004),
                        n: vec(0, 0, 1),
                      },
                { u: 0, v: 0.01, heading: 1.57, length: H * up, wander: 0.24, seed: i + Math.round(up * 10) },
              ),
              dense: 0.9,
              shoots: 0.6,
              thick: 0.006,
              seed: i + 4,
              detail,
            },
            {
              leaf: 0.062,
              ink: { deep: "#55905a", main: "#86b75c", light: "#b9d87a" },
              bark: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
              bloom: 0.3,
              petal: "#f3a9b8",
            },
          );
      } else if (extra === "moss" && kind !== "long")
        mossy(into, {
          at: [0.02 * side, kind === "post" ? 0.032 : H - R * 3.6 + 0.024, kind === "post" ? 0.045 : R * 0.7],
          front: kind === "post" ? 0.08 : R * 1.0,
          size: [0.05, 0.035],
          seed: i + 5,
          detail,
        });
    }),
    ...looks(
      "standing-clock-bob",
      { rim: v.rim, tall: v.tall, face: v.face },
      (l, _i, detail) => {
        const c = paintOf(str(v, "rim")),
          R = num(v, "face") * 0.44,
          H = num(v, "tall"),
          /* 摆长：从挂点一直垂到框子底下一点 */
          long = pivot(v) - H * 0.2 - R * 1.9;
        timber(
          { size: [0.011, long, 0.007], seed: 3, bevel: 0.002, wonky: 0, colours: c, detail },
          place([0, -long / 2, 0]),
          l.solid,
        );
        slab(l.solid, flat([0, -long, 0], 0), {
          stuff: "plaster",
          face: blend(ink(c.base), ink(c.light), 0.35),
          edge: ink("#fff1c9"),
          side: ink(c.base),
          rim: disc(R, detail === 2 ? 8 : 18),
          from: -0.006,
          thick: 0.014,
          bevel: detail === 2 ? 0 : 0.004,
          puff: 0.004,
          back: true,
        });
      },
      1,
    ),
  ],
  lay(site, v) {
    const r = dice(site.seed * 109 + 3),
      i = site.seed % LOOKS,
      long = str(v, "kind") === "long",
      R = num(v, "face"),
      lean = num(v, "lean") * 0.05,
      m = place([0, 0, 0], r.of(-0.12, 0.12), 1, r.of(-lean, lean) * 0.5, r.of(-lean, lean)),
      tint = r.of(0.97, 1.03);
    return stand(site, 0.4, {
      puts: [
        { piece: i, m, tint },
        ...(long
          ? [
              {
                piece: LOOKS,
                m: m.clone().multiply(place([0, pivot(v), R * 0.36])),
                tint,
                part: true,
                split: true,
                joint: "hang" as const,
              },
            ]
          : []),
      ],
      feet: [
        long
          ? { x: 0, z: 0, rx: R * 1.42, rz: R * 0.95, bare: 0.08, dark: 0.55 }
          : {
              x: 0,
              z: 0,
              rx: str(v, "kind") === "post" ? 0.078 : 0.046,
              rz: str(v, "kind") === "post" ? 0.078 : 0.046,
              bare: 0.1,
              dark: 0.5,
            },
      ],
      blocks: [{ t: "post", x: 0, z: 0, r: long ? R * 1.3 : 0.07, top: num(v, "tall") }],
    });
  },
};
/** 绕着柱子往上爬的两根藤 */
const climbUp = (l: Parameters<typeof vine>[0], r: number, high: number, i: number, detail: Detail) => {
  for (const [u, up, seed] of [
    [0, 1, 3],
    [r * 1.8, 0.62, 8],
  ])
    vine(
      l,
      {
        grips: creep(
          (a, q) => {
            const e = 0.5 + a / (r * 1.1);
            return q > high * up
              ? undefined
              : { p: vec(Math.sin(e) * r, q, Math.cos(e) * r), n: vec(Math.sin(e), 0, Math.cos(e)) };
          },
          { u, v: 0.02, heading: 1.15, length: high * up, wander: 0.2, seed: i * 7 + seed },
        ),
        dense: 0.85,
        shoots: 0,
        thick: 0.006,
        seed: i + seed,
        detail,
      },
      {
        leaf: 0.06,
        ink: { deep: "#55905a", main: "#86b75c", light: "#b9d87a" },
        bark: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
        bloom: 0.35,
        petal: "#f3a9b8",
      },
    );
};

export default rooted(clock, { at: 1.2 });
