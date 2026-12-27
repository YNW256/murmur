import * as T from "three";
import { blend, dice, ink, place, Solid } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { flat, slab, type XY } from "../houses/slab";
import { LOOKS, looks, potted, stand, vec } from "../scenes/common";
import { count, dial, hue, metres, pick } from "./dials";
import { garland } from "./extras";
import { along, paintOf, PAINTS, timber, woodKnobs, woodOf } from "./parts";
import { rooted } from "./rooted";

/** 贴纸的颜色：奶白多一点，夹几张粉的、黄的、青的 */
const PAPERS = ["#fff6e4", "#f6d98f", "#f3b9ab", "#fff6e4", "#b5d3c6", "#c3cfe2", "#fff6e4", "#e9d3b4"];
/** 一张纸：四角歪一点，下边翘起来，上头一颗图钉。画着几道线、一颗心或者一片叶。原点在图钉上，正面朝 +z */
const note = (
  into: Solid,
  m: T.Matrix4,
  o: { w: number; h: number; colour: string; pin: string; what: number; seed: number; detail: Detail },
) => {
  const { w, h, detail } = o,
    c = ink(o.colour),
    one = new Solid(),
    put = (x: number, y: number, z: number, col: T.Color, n = vec(0, 0.12, 1)) => {
      const q = n.clone().normalize();
      return one.put({ p: [x, y, z], n: [q.x, q.y, q.z], ink: col, skin: [x, y] }, "plaster", o.seed % 97);
    },
    /* 纸往外拱一点，下边离开板子 */
    bow = (y: number) => 0.003 + 0.016 * Math.max(0, (-y - h * 0.4) / h) ** 1.3,
    rows = detail === 2 ? 1 : 3,
    ids = Array.from({ length: rows + 1 }, (_, k) => {
      const y = h * 0.1 - (h * k) / rows;
      return [
        put(-w / 2, y, bow(y), k === rows ? blend(c, ink("#ffffff"), 0.3) : c),
        put(w / 2, y, bow(y), k === rows ? blend(c, ink("#ffffff"), 0.3) : c),
      ];
    });
  for (let k = 0; k < rows; k++) one.quad(ids[k][0], ids[k + 1][0], ids[k + 1][1], ids[k][1]);
  if (detail < 2) {
    const dark = blend(c, ink("#6d5660"), 0.5),
      red = ink("#d9705f"),
      line = (x0: number, x1: number, y: number, t = 0.0035) => {
        const z = bow(y) + 0.0012,
          q = [
            put(x0, y - t, z, dark),
            put(x1, y - t, z, dark),
            put(x1, y + t, z, dark),
            put(x0, y + t, z, dark),
          ];
        one.quad(q[0], q[1], q[2], q[3]);
      },
      shape = (pts: XY[], cy: number, col: T.Color) => {
        const q = pts.map(([x, y]) => put(x, cy + y, bow(cy + y) + 0.0014, col)),
          mid = put(0, cy, bow(cy) + 0.0014, col);
        q.forEach((a, k) => one.tri(mid, a, q[(k + 1) % q.length]));
      };
    if (o.what === 1) {
      /* 一颗心，底下一道线 */
      const k = Math.min(w, h) * 0.24;
      shape(
        Array.from({ length: 14 }, (_, j): XY => {
          const a = (j / 14) * Math.PI * 2;
          return [
            (-k * 16 * Math.sin(a) ** 3) / 16,
            (k * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))) / 16,
          ];
        }),
        -h * 0.32,
        red,
      );
      line(-w * 0.28, w * 0.28, -h * 0.72);
    } else if (o.what === 2) {
      /* 一片叶子、一座小山似的画 */
      const k = Math.min(w, h) * 0.3;
      shape(
        [
          [0, k * 1.2],
          [-k * 0.6, k * 0.3],
          [-k * 0.5, -k * 0.6],
          [0, -k],
          [k * 0.5, -k * 0.6],
          [k * 0.6, k * 0.3],
        ],
        -h * 0.36,
        ink("#86ab72"),
      );
    } else
      for (const [y, e] of [
        [0.2, 0.34],
        [0.38, 0.34],
        [0.56, 0.18],
      ])
        line(-w * 0.34, w * e, -h * y);
    /* 图钉 */
    const pin = ink(o.pin),
      hub = put(0, 0, 0.014, blend(pin, ink("#fff3e2"), 0.5)),
      rim = Array.from({ length: 6 }, (_, k) =>
        put(
          Math.cos(k * 1.047) * 0.0085,
          Math.sin(k * 1.047) * 0.0085,
          0.006,
          pin,
          vec(Math.cos(k * 1.047), Math.sin(k * 1.047), 0.6),
        ),
      );
    for (let k = 0; k < 6; k++) one.tri(hub, rim[k], rim[(k + 1) % 6]);
  }
  into.add(one, m);
};

/** 留言板：两根柱子撑着一块板，顶上一片小屋檐，贴满了纸条。也有立在路边的黑板 */
const noticeBoard: Asset = {
  id: "notice-board",
  name: "留言板",
  group: "prop",
  place: "point",
  span: 0.45,
  deal: 5,
  sways: true,
  habit: { give: 0.22, hz: 3.4, hush: 0.14, rustle: 0.3, stiff: true },
  staging: { as: ["hero", "near"], mood: ["village", "town", "festival", "camp", "garden"], wide: 0.45 },
  knobs: [
    pick("kind", "哪种板", { roof: "带屋檐的", plain: "两根柱子", easel: "人字黑板" }, [
      "roof",
      "roof",
      "plain",
      "easel",
    ]),
    metres("wide", "板多宽", [0.3, 1.1], 0.66, [0.52, 0.82]),
    metres("high", "板多高", [0.2, 0.7], 0.42, [0.34, 0.5]),
    metres("up", "板离地多高", [0.1, 0.7], 0.32, [0.24, 0.42]),
    count("notes", "贴着几张", [0, 10], 6, [3, 9]),
    pick("ground", "板面", { cork: "软木", wood: "木板", chalk: "黑板" }, ["cork", "cork", "wood", "chalk"]),
    dial("tilt", "柱子歪多少", [0, 1], 0.3, [0, 0.8]),
    pick("extra", "旁边有", { none: "什么都没有", garland: "挂着花环", pot: "脚下一盆花" }),
    ...woodKnobs(undefined, ["sage", "cream"]),
    hue("roof", "屋檐", ["#c8755f", PAINTS.sage[0], "#8a6f60", PAINTS.blue[0], "#d8b167"]),
    when("extra", ["garland", "pot"], hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0"])),
  ],
  pieces: (v) =>
    looks("notice-board", v, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        r = dice(i * 47 + 11),
        W = num(v, "wide"),
        B = num(v, "high"),
        easel = str(v, "kind") === "easel",
        up = easel ? 0.1 : num(v, "up"),
        wood = woodOf(v),
        P = 0.062,
        side = i % 2 ? 1 : -1,
        ground = easel ? "chalk" : str(v, "ground"),
        lean = easel ? -0.2 : 0,
        body = new Solid();
      let n = i * 20;
      const bar = (
        to: Solid,
        w: number,
        d: number,
        a: [number, number, number],
        b: [number, number, number],
        f: [number, number, number],
        c = wood,
        wonky = 1.1,
      ) =>
        timber(
          {
            size: [w, vec(...a).distanceTo(vec(...b)), d],
            seed: ++n,
            bevel: 0.0055,
            wonky,
            colours: c,
            detail,
          },
          along(a, b, f),
          to,
        );
      /* 板面：软木、几块横木板、或者一整块黑板 */
      const face = ground === "cork" ? "#d8ab78" : ground === "chalk" ? "#5f7a70" : "",
        D = 0.026;
      if (face) {
        const c = ink(face);
        slab(body, flat([0, 0, 0], 0), {
          stuff: "plaster",
          face: c,
          edge: blend(c, ink("#fff3dc"), 0.3),
          side: blend(c, ink("#5d4a50"), 0.3),
          rim: [
            [-W / 2, 0],
            [W / 2, 0],
            [W / 2, B],
            [-W / 2, B],
          ],
          from: -D / 2,
          thick: D,
          bevel: 0,
          back: true,
        });
      } else
        for (let k = 0; k < 4; k++)
          bar(
            body,
            B / 4 - 0.004,
            D,
            [-W / 2, ((k + 0.5) * B) / 4, 0],
            [W / 2, ((k + 0.5) * B) / 4, 0],
            [0, 0, 1],
            { base: "#d3b183", light: "#ecd3a8", shade: "#a68463" },
            0.6,
          );
      /* 边框 */
      const F = 0.042;
      for (const y of [0.0, B])
        bar(body, F, 0.044, [-W / 2 - F / 2, y, 0.002], [W / 2 + F / 2, y, 0.002], [0, 0, 1]);
      for (const s of [1, -1])
        bar(body, F, 0.04, [(s * W) / 2, F / 2, 0.001], [(s * W) / 2, B - F / 2, 0.001], [0, 0, 1]);
      /* 贴的纸条：排成松松的两行，彼此压着一点 */
      const many = Math.min(num(v, "notes"), Math.max(1, Math.floor((W * B) / 0.022))),
        rows = B > 0.34 && many > 3 ? 2 : 1,
        cols = Math.ceil(many / rows);
      if (ground !== "chalk")
        for (let k = 0; k < many; k++) {
          const row = k % rows,
            col = Math.floor(k / rows),
            cell = W / cols,
            w = Math.min(0.135, cell * r.of(0.66, 0.9)),
            h = Math.min(0.17, (B / rows) * r.of(0.58, 0.76)) * (k % 3 === 1 ? 0.8 : 1);
          note(
            body,
            place(
              [
                -W / 2 + (col + 0.5) * cell + r.of(-0.012, 0.012),
                B - 0.04 - row * (B / rows) - 0.02 + r.of(-0.012, 0.012),
                D / 2,
              ],
              0,
              1,
              0,
              r.of(-0.14, 0.14),
            ),
            {
              w,
              h,
              colour: PAPERS[(k * 3 + i) % PAPERS.length],
              pin: ["#d9705f", "#5f8fae", "#e4b153"][k % 3],
              what: (k + i) % 3,
              seed: k,
              detail,
            },
          );
        }
      else if (!plain) {
        /* 黑板上的粉笔画：一朵花、几道字一样的线、一个箭头 */
        const chalk = ink("#f6efdc"),
          warm = ink("#f0c07c"),
          pink = ink("#efa99f"),
          z = D / 2 + 0.0015,
          stroke = (a: XY, b: XY, t: number, c: T.Color) => {
            const d = vec(b[0] - a[0], b[1] - a[1], 0).normalize(),
              s = vec(-d.y, d.x, 0).multiplyScalar(t),
              q = [a, b].flatMap(([x, y]) =>
                [1, -1].map((e) =>
                  body.put(
                    { p: [x + s.x * e, y + s.y * e, z], n: [0, 0, 1], ink: c, skin: [x, y] },
                    "plaster",
                    4,
                  ),
                ),
              );
            body.quad(q[1], q[3], q[2], q[0]);
          },
          at = (x: number, y: number): XY => [x * W, y * B],
          k = Math.min(W, B);
        for (let e = 0; e < 5; e++) {
          const a = e * 1.2566 + 0.3,
            [cx, cy] = at(0, 0.7);
          stroke(
            [cx + Math.cos(a) * k * 0.035, cy + Math.sin(a) * k * 0.035],
            [cx + Math.cos(a) * k * 0.105, cy + Math.sin(a) * k * 0.105],
            k * 0.03,
            e % 2 ? pink : warm,
          );
        }
        stroke([0, B * 0.7 - k * 0.11], [0.006, B * 0.42], 0.004, chalk);
        for (const [y, a, b] of [
          [0.32, -0.32, 0.3],
          [0.22, -0.3, 0.12],
        ])
          stroke(at(a, y), at(b, y + 0.012), 0.0055, chalk);
        stroke(at(-0.2, 0.1), at(0.2, 0.1), 0.0055, warm);
        stroke(at(0.12, 0.14), at(0.2, 0.1), 0.0055, warm);
        stroke(at(0.12, 0.06), at(0.2, 0.1), 0.0055, warm);
      }
      if (easel) {
        /* 人字撑：前后两片，顶上合在一起 */
        const top = up + B + 0.05,
          front = place([0, up - 0.01, 0.13], 0, 1, lean);
        for (const s of [1, -1]) {
          bar(
            body,
            0.046,
            0.034,
            [(s * W) / 2, -up - 0.06, -0.002],
            [(s * W) / 2, B + 0.035, -0.002],
            [0, 0, 1],
          );
          bar(into, 0.042, 0.03, [s * W * 0.44, -0.05, -0.2], [s * W * 0.44, top - 0.03, 0.025], [0, 0, 1]);
        }
        bar(into, 0.036, 0.022, [-W * 0.44, 0.14, -0.142], [W * 0.44, 0.14, -0.142], [0, 0, 1]);
        into.add(body, front);
      } else {
        const tilt = num(v, "tilt") * 0.05,
          high = up + B + (str(v, "kind") === "roof" ? 0.1 : 0.06);
        into.add(body, place([0, up, P / 2 + 0.012], 0, 1, 0, r.of(-1, 1) * tilt * 0.4));
        for (const s of [1, -1])
          bar(
            into,
            P,
            P,
            [s * (W / 2 - 0.03) + r.of(-1, 1) * tilt * 0.6, -0.08, 0],
            [s * (W / 2 - 0.03), high, 0],
            [0, 0, 1],
            wood,
            1.4,
          );
        if (str(v, "kind") === "roof") {
          /* 两坡的小屋檐：每边几块板 */
          const c = paintOf(str(v, "roof")),
            m = plain ? 1 : 2,
            run = 0.17,
            slope = 0.52,
            long = W + 0.16;
          for (const s of [1, -1])
            for (let k = 0; k < m; k++) {
              const a = (k / m) * run,
                b = ((k + 1) / m) * run + 0.012,
                y = (q: number) => high + 0.052 - q * slope + (k ? -0.004 : 0.004),
                mid = (a + b) / 2;
              bar(
                into,
                (b - a) / Math.cos(Math.atan(slope)),
                0.02,
                [-long / 2 + r.of(-0.008, 0.008), y(mid), s * mid + P * 0.1],
                [long / 2 + r.of(-0.008, 0.008), y(mid), s * mid + P * 0.1],
                [0, 1, s * slope],
                c,
              );
            }
          bar(
            into,
            0.04,
            0.022,
            [-long / 2 - 0.01, high + 0.062, P * 0.1],
            [long / 2 + 0.01, high + 0.062, P * 0.1],
            [0, 1, 0],
            c,
          );
          for (const s of [1, -1])
            bar(
              into,
              0.036,
              0.036,
              [s * (W / 2 - 0.03), high - 0.02, -0.12],
              [s * (W / 2 - 0.03), high - 0.02, 0.13],
              [0, 1, 0],
            );
        }
      }
      const extra = str(v, "extra");
      if (extra === "garland")
        garland(
          l,
          place(
            [side * W * 0.4, (easel ? up + B * 0.92 : up + B) - 0.05, easel ? 0.1 : P / 2 + 0.055],
            0,
            1,
            easel ? lean : -0.04,
          ),
          { R: 0.075, bloom: str(v, "bloom"), seed: i + 3, detail },
        );
      else if (extra === "pot")
        potted(l, vec(side * (W / 2 + 0.05), -0.003, 0.13), 1.25, str(v, "bloom"), i * 5 + 2, detail);
    }),
  lay(site, v) {
    const r = dice(site.seed * 71 + 3),
      W = num(v, "wide"),
      easel = str(v, "kind") === "easel",
      top = (easel ? 0.1 : num(v, "up")) + num(v, "high"),
      feet: Foot[] = [],
      blocks: Block[] = [];
    for (const s of [1, -1]) {
      const x = s * (W / 2 - (easel ? 0 : 0.03));
      if (easel)
        feet.push(
          { x, z: 0.15, rx: 0.035, rz: 0.03, bare: 0.07, dark: 0.45 },
          { x: s * W * 0.44, z: -0.18, rx: 0.03, rz: 0.03, bare: 0.06, dark: 0.4 },
        );
      else feet.push({ x, z: 0, rx: 0.046, rz: 0.046, bare: 0.09, dark: 0.5 });
    }
    for (const t of [-0.4, 0, 0.4]) blocks.push({ t: "post", x: t * W, z: 0, r: easel ? 0.12 : 0.06, top });
    return stand(site, 0.45, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0], r.of(-0.08, 0.08)), tint: r.of(0.97, 1.03) }],
      feet,
      blocks,
    });
  },
};

export default rooted(noticeBoard, { at: 1.3, bare: 0.11 });
