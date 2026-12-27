import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, type Lump } from "../../engine/kit/clay";
import { stone } from "../../engine/kit/stone";
import { leaf, lightSprays, OUTLINES, rosette, type Spray } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { disc, drum, flat, hoop, loft, slab, timber, vec, type XY } from "../houses/slab";
import { rockPaint, stoneInk, woodInk } from "../houses/wall";
import { colour, count, metres } from "../houses/common";
import { blossom, bouquet } from "../props/greens";
import { berry, cropInk } from "./crops";
import { LOOKS, looks, pole, stand } from "./common";
import { bird, BLUEBIRD, choice, donut, roam, suit } from "./trinkets";

const SPAN = 0.45;

type P3 = ReturnType<typeof vec>;
/** 郁金香：几片宽瓣合抱成一只杯子 */
const cup = (l: Lump, at: P3, dir: P3, size: number, colour_: string, seed: number, detail: Detail) => {
  const r = dice(seed),
    c = ink(colour_),
    pale = blend(c, ink("#fff6e8"), 0.38),
    q = new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), dir),
    n = detail === 2 ? 3 : 6;
  for (let k = 0; k < n; k++) {
    const inner = k >= 3,
      a = (k / 3) * 6.283 + (inner ? 1.05 : 0) + r() * 0.2;
    leaf(
      l.leafy,
      {
        outline: OUTLINES.oval,
        length: 1,
        half: 0.4,
        rise: 0.12,
        curl: -0.38,
        sweep: 0,
        rows: [5, 3, 2][detail],
        cup: 0.5,
      },
      { root: blend(c, ink("#8c4a58"), 0.12), tip: inner ? c : pale },
      new T.Matrix4().compose(
        at.clone().addScaledVector(dir, -size * 0.25),
        q.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0, a, 1.12, "YXZ"))),
        vec(size * 1.25, size * 1.25, size * 1.25),
      ),
      {
        hub: at,
        puff: dir
          .clone()
          .add(vec(0, 0.5, 0))
          .normalize(),
        own: 0.35,
        sway: 0.4,
        bloom: true,
      },
    );
  }
};
/** 一穗小花：一颗颗小圆苞贴着秆往上，越往上越小 */
const spire = (l: Lump, foot: P3, dir: P3, tall: number, colour_: string, seed: number, detail: Detail) => {
  const r = dice(seed),
    up_ = dir
      .clone()
      .add(vec(0, 1.6, 0))
      .normalize(),
    n = detail === 2 ? 5 : 10,
    pale = "#" + blend(ink(colour_), ink("#fff6ea"), 0.4).getHexString();
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1),
      a = k * 2.4 + r() * 0.4,
      far = tall * 0.13 * (1 - t * 0.85),
      p = foot
        .clone()
        .addScaledVector(up_, tall * (0.12 + t * 0.95))
        .add(vec(Math.sin(a) * far, 0, Math.cos(a) * far)),
      s = tall * (detail === 2 ? 0.17 : 0.128) * (1.1 - t * 0.6);
    berry(l.solid, {
      at: [p.x, p.y, p.z],
      r: s,
      colour: t > 0.7 ? pale : k % 3 ? colour_ : pale,
      seed: seed + k,
      detail: 2,
      squash: 1.05,
    });
  }
};

/** 花坛：砖或石块围一圈，里面满满一丛大花 */
export const flowerBed: Asset = {
  id: "flower-bed",
  name: "花坛",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "rim",
      "围边用什么",
      "brick",
      [
        ["brick", "砖"],
        ["rock", "大块石头"],
        ["stake", "一圈木桩"],
        ["wicker", "编的矮篱"],
      ],
      ["brick", "rock", "stake", "wicker"],
    ),
    choice(
      "kind",
      "种着什么",
      "five",
      [
        ["five", "五瓣的小花"],
        ["tulip", "郁金香"],
        ["spike", "一穗穗的花"],
        ["mix", "混着种"],
      ],
      ["five", "tulip", "spike", "mix", "tulip", "spike", "mix", "five"],
    ),
    choice(
      "mid",
      "正中间",
      "none",
      [
        ["none", "都是花"],
        ["ball", "一棵修圆的小树"],
        ["bird", "立着一只小鸟窝"],
      ],
      ["none", "ball", "bird", "none"],
    ),
    roam(metres("wide", "多大", 0.36, 1.6, 0.76, 0.02), [0.6, 0.94]),
    roam(metres("high", "围边多高", 0.06, 0.36, 0.17, 0.01), [0.1, 0.24]),
    roam(count("courses", "几层砖", 1, 5, 2), [1, 3]),
    roam(count("blooms", "几朵花", 0, 30, 10), [7, 16]),
    {
      t: "num",
      key: "size",
      name: "花多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: 0.2,
    },
    {
      t: "num",
      key: "dome",
      name: "中间鼓多高",
      min: 0.2,
      max: 1.6,
      step: 0.05,
      at: 0.8,
      u: "倍",
      d: 2,
      roam: 0.4,
    },
    {
      t: "num",
      key: "leaf",
      name: "叶子多大",
      min: 0.5,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: 0.15,
    },
    roam(colour("edge", "砖", "#cf8d6c"), [
      "#cf8d6c",
      "#cf8d6c",
      "#d9a98a",
      "#b7785f",
      "#c7a08e",
      "#cf8d6c",
      "#cf8d6c",
      "#d9a98a",
      "#b7785f",
      "#c7a08e",
    ]),
    ...suit(
      "bloom:0:2",
      [
        ["#ec8f86", "#fff3e2", "#f5c66e"],
        ["#ec8f86", "#fff3e2", "#f5c66e"],
        ["#b18ed0", "#f6e9f2", "#f0a9b6"],
        ["#f3b84f", "#fff3d2", "#ef8f5e"],
        ["#8ea9dc", "#fff4ea", "#c79ad6"],
        ["#e4707e", "#ffd9d4", "#fff1e4"],
      ],
      colour("a", "第一种花", "#ec8f86"),
      colour("b", "第二种花", "#fff3e2"),
      colour("c", "第三种花", "#f5c66e"),
    ),
    colour("green", "叶子", "#79b356"),
  ],
  pieces: (v) =>
    looks("flower-bed", v, function* (l, i, detail) {
      const into = l.solid,
        r = dice(i * 97 + 61),
        plain = detail === 2,
        R = num(v, "wide") / 2,
        H = num(v, "high"),
        n = num(v, "courses"),
        clay = stoneInk(str(v, "edge")),
        lay = blend(ink(clay.shade), ink("#e6cdb4"), 0.35),
        deep = 0.075,
        green = cropInk(str(v, "green"));
      /* 里外两层灰浆，砖嵌在外面 */
      loft(
        into,
        [-0.08, H * 0.5, H - 0.006].map((y) =>
          hoop(R - (str(v, "rim") === "brick" ? 0.012 : 0.05), y, plain ? 12 : 24),
        ),
        {
          stuff: "plaster",
          ink: () => (str(v, "rim") !== "brick" ? ink("#8d6852") : plain ? ink(clay.base) : lay),
          open: (p) => 0.7 + 0.3 * smooth(0, 0.08, p.y),
        },
      );
      const each = H / n,
        edging = str(v, "rim");
      if (edging === "rock") {
        /* 一圈圆墩墩的石头，挨着排，大小差一点 */
        const m = Math.max(7, Math.round((6.283 * R) / 0.19));
        for (let k = 0; k < m; k++) {
          const a = ((k + r.of(-0.12, 0.12)) / m) * 6.283,
            w = ((6.283 * R) / m) * 0.56,
            h = H * r.of(0.95, 1.2);
          into.add(
            stone({
              size: [w * r.of(0.95, 1.1), h, 0.075 * r.of(0.92, 1.12)],
              cuts: plain ? 7 : 11,
              uneven: 0.35,
              seed: i * 40 + k,
              sunk: 0.28,
              flatTop: 0.16,
            }),
            place([Math.sin(a) * (R - 0.03), -0.03, Math.cos(a) * (R - 0.03)], a + r.of(-0.12, 0.12)),
          );
        }
      } else if (edging === "stake") {
        /* 一根根短木桩，高高低低 */
        const wood = woodInk("#b98a64"),
          m = Math.max(12, Math.round((6.283 * R) / (plain ? 0.15 : 0.1)));
        for (let k = 0; k < m; k++) {
          const a = (k / m) * 6.283,
            w = ((3.1416 * R) / m) * 1.03;
          pole(
            into,
            vec(Math.sin(a) * (R - 0.02), -0.06, Math.cos(a) * (R - 0.02)),
            vec(Math.sin(a) * (R - 0.018), H * r.of(0.94, 1.22), Math.cos(a) * (R - 0.018)),
            {
              from: w,
              to: w * 0.96,
              colours: wood,
              seed: i * 50 + k,
              detail: detail === 0 ? 1 : detail,
              sides: 6,
              years: 0,
            },
          );
        }
      } else if (edging === "wicker") {
        /* 编的矮篱：几根桩，枝条一上一下穿过去 */
        const m = Math.max(8, Math.round((6.283 * R) / 0.24)),
          rows = Math.max(3, Math.round(H / 0.036)),
          inks = [ink("#c99a66"), ink("#dcb27c"), ink("#b5835a")];
        for (let q = 0; q < (plain ? 2 : rows); q++) {
          const y = (H * (q + 0.5)) / (plain ? 2 : rows),
            c = inks[q % 3];
          donut(into, place([0, y, 0]), {
            R: R - 0.018,
            r: (H / (plain ? 2 : rows)) * 0.56,
            bits: plain ? m : m * 2,
            around: 4,
            wave: plain ? undefined : (a) => 0.014 * Math.cos((a * m) / 2 + q * Math.PI),
            ink: (_a, nn) =>
              blend(
                blend(c, ink("#7d5748"), smooth(0.2, -0.9, nn.y) * 0.4),
                ink("#f6dcae"),
                smooth(0.1, 1, nn.y) * 0.45,
              ),
            seed: q,
          });
        }
        for (let k = 0; k < m; k++) {
          const a = ((k + 0.5) / m) * 6.283;
          pole(
            into,
            vec(Math.sin(a) * (R - 0.018), -0.08, Math.cos(a) * (R - 0.018)),
            vec(Math.sin(a) * (R - 0.016), H + 0.035, Math.cos(a) * (R - 0.016)),
            {
              from: 0.0165,
              colours: woodInk("#a9774f"),
              seed: k,
              detail: plain ? 2 : 1,
              sides: 5,
              years: 0,
            },
          );
        }
      }
      if (edging !== "brick") {
        /* 里头垫一圈土色，缝里看不穿 */
      } else if (!plain)
        for (let k = 0; k < n; k++) {
          const top = k === n - 1,
            round = Math.PI * 2 * R,
            m = Math.max(7, Math.round(round / Math.max(0.12, each * 1.95))),
            turnBy = (k % 2) * 0.5 + r.of(-0.06, 0.06);
          for (let j = 0; j < m; j++) {
            const a = (round * (j + turnBy + r.of(-0.03, 0.03))) / m + 0.004,
              b = (round * (j + turnBy + 1 + r.of(-0.03, 0.03))) / m - 0.004,
              y0 = each * k - (k ? 0 : 0.05) + 0.003,
              y1 = each * (k + 1) - 0.003 + (top ? r.of(-0.004, 0.006) : 0),
              c = rockPaint(clay, r(), top ? 0.2 : 0),
              mid = (a + b) / 2,
              rim: XY[] = [
                [a, y0],
                [mid, y0],
                [b, y0],
                [b, y1],
                [mid, y1],
                [a, y1],
              ];
            /* 砖是用陶土烧的，笔触比石头轻 */
            slab(
              into,
              drum(() => R, 0),
              {
                ...c,
                stuff: "plaster",
                rim,
                from: -0.02,
                thick: 0.034 + r() * 0.007,
                bevel: 0.006,
                soft: 0.14,
                seed: k * 40 + j,
                open: (_, y) => 0.7 + 0.3 * smooth(0, 0.07, y),
              },
            );
            if (!top) continue;
            /* 压在最上面的一圈，看得见砖面 */
            const at = (x: number, far: number) => vec(Math.sin(x / R) * far, 0, Math.cos(x / R) * far),
              P = [
                at(a, R + 0.014),
                at(mid, R + 0.016),
                at(b, R + 0.014),
                at(b, R - deep),
                at(mid, R - deep),
                at(a, R - deep),
              ],
              hub = P.reduce((s, p) => s.add(p), vec(0, 0, 0)).multiplyScalar(1 / 6),
              face = blend(c.face, ink(clay.light), 0.45),
              put = (p: { x: number; z: number }, k2: number, y: number, col: typeof face, edge: number) =>
                into.put(
                  {
                    p: [hub.x + (p.x - hub.x) * k2, y, hub.z + (p.z - hub.z) * k2],
                    n: [0, 1, 0],
                    ink: col,
                    skin: [p.x, p.z],
                    edge,
                  },
                  "plaster",
                  j,
                ),
              inner = P.map((p) => put(p, 0.9, y1 + 0.006, face, 0)),
              mids = P.map((p) => put(p, 0.9, y1 + 0.006, c.edge, 1)),
              outer = P.map((p) => put(p, 1, y1, c.edge, 1));
            for (let q = 1; q + 1 < 6; q++) into.tri(inner[0], inner[q], inner[q + 1]);
            for (let q = 0; q < 6; q++) into.quad(outer[q], outer[(q + 1) % 6], mids[(q + 1) % 6], mids[q]);
          }
        }
      else
        loft(into, [hoop(R + 0.01, H, 12), hoop(R - deep, H + 0.002, 12)], {
          stuff: "plaster",
          ink: () => blend(ink(clay.base), ink(clay.light), 0.5),
        });
      yield;
      /* 里面的土 */
      const inside = R - deep + 0.012,
        soil = ink("#8d6852");
      loft(into, [hoop(inside, H - 0.022, plain ? 10 : 16), hoop(inside * 0.6, H - 0.006, plain ? 10 : 16)], {
        stuff: "plaster",
        ink: () => soil,
        lid: true,
        open: () => 0.75,
      });
      /* 叶子：一圈圈的宽叶簇，中间高四周矮，边上的搭到砖上 */
      const size = 0.135 * num(v, "leaf"),
        up = 0.2 * num(v, "dome"),
        /* 种着一穗穗的，叶子少一点，花穗才露得出来 */
        count = Math.min(
          plain ? 16 : str(v, "kind") === "spike" ? 24 : 34,
          Math.max(6, Math.round(((inside * inside) / (size * size)) * 4.4)),
        ),
        round = Math.min(count - 3, Math.max(5, Math.round((6.283 * inside * 0.84) / (size * 1.02)))),
        list: Spray[] = Array.from({ length: count }, (_, k) => {
          /* 先沿着砖边匀匀摆一圈，不留空，再往里填 */
          const ring = k < round,
            q = ring ? 0.84 : Math.sqrt((k - round + 0.4) / (count - round)) * 0.72,
            a = ring ? (k / round) * 6.283 + r.of(-0.1, 0.1) + i : k * 2.399963 + r.of(-0.25, 0.25) + i,
            far = inside * q * 0.94,
            high = up * (1 - q * q) + 0.012;
          return {
            at: vec(Math.sin(a) * far, H + high * r.of(0.8, 1.1), Math.cos(a) * far),
            dir: vec(Math.sin(a) * q * 0.95, 0.75, Math.cos(a) * q * 0.95).normalize(),
            lit: 1,
            size: size * r.of(0.88, 1.15),
            seed: i * 100 + k,
          };
        });
      lightSprays(list, { strength: 0.55, reach: 1.15 });
      for (const s of list)
        rosette(l.leafy, s, {
          shape: {
            outline: OUTLINES.spoon,
            length: 1,
            half: 0.3,
            rise: -0.06,
            curl: 0.12,
            sweep: 0,
            rows: [4, 3, 2][detail],
          },
          leaves: plain ? 4 : 5,
          open: 0.58,
          ink: green,
          puff: s.dir
            .clone()
            .add(vec(0, 0.5, 0))
            .normalize(),
          sway: 0.4,
        });
      yield;
      /* 正中间立着的 */
      const middle = str(v, "mid");
      if (middle !== "none") {
        const tall = H + up + (middle === "ball" ? 0.24 : 0.3);
        pole(into, vec(0, H - 0.03, 0), vec(0.006, tall, 0), {
          from: 0.024,
          to: 0.02,
          colours: woodInk("#a97c5c"),
          seed: i,
          detail,
          sides: 7,
        });
        if (middle === "ball")
          bouquet(
            {
              at: vec(0, tall + 0.055, 0),
              size: [0.135, 0.125, 0.135],
              leaf: 0.1,
              count: [18, 14, 9][detail],
              blooms: i % 2 ? 0 : 4,
              bloom: str(v, "b"),
              seed: i * 9 + 4,
              detail: detail === 0 ? 1 : detail,
              ink: green,
            },
            l,
          );
        else {
          /* 小鸟窝：木头小屋，斜顶，一个圆洞 */
          const box_ = woodInk("#d3a274"),
            y0 = tall - 0.01;
          timber(into, [vec(0, y0, 0), vec(0, y0 + 0.13, 0)], {
            wide: 0.12,
            tall: 0.11,
            colours: box_,
            seed: i + 3,
            bevel: plain ? 0.002 : 0.007,
          });
          for (const s of [1, -1])
            timber(into, [vec(s * 0.05, y0 + 0.148, -0.085), vec(s * 0.05, y0 + 0.148, 0.095)], {
              wide: 0.118,
              tall: 0.02,
              up: vec(s * 0.62, 0.78, 0),
              colours: woodInk(str(v, "a")),
              seed: i + s + 5,
              bevel: plain ? 0.001 : 0.005,
            });
          donut(into, place([0, y0 + 0.075, 0.056], 0, 1, Math.PI / 2), {
            R: 0.021,
            r: 0.007,
            bits: plain ? 6 : 11,
            around: 4,
            ink: () => ink("#efcf9f"),
          });
          slab(into, flat([0, y0 + 0.075, 0.0555], 0), {
            stuff: "plaster",
            face: ink("#5c4640"),
            rim: disc(0.02, 9),
            thick: 0.001,
            bevel: 0,
            thin: true,
          });
          if (!plain) bird(into, place([0.045, y0 + 0.19, 0.03], 0.6), 0.1, { ...BLUEBIRD, detail: 1 });
        }
      }
      yield;
      /* 花：大朵的，高出叶子，三种颜色错开 */
      const inks = ["a", "b", "c"].map((k) => str(v, k)),
        blooms = num(v, "blooms");
      for (let k = 0; k < blooms; k++) {
        const q =
            str(v, "mid") === "none"
              ? Math.sqrt((k + 0.5) / blooms)
              : 0.42 + 0.58 * Math.sqrt((k + 0.5) / blooms),
          a = k * 2.399963 + 0.9 + i * 2 + r.of(-0.2, 0.2),
          far = inside * q * 0.9,
          foot = vec(Math.sin(a) * far * 0.85, H + 0.01, Math.cos(a) * far * 0.85),
          at = vec(Math.sin(a) * far, H + up * (1 - q * q) + size * r.of(1.08, 1.3), Math.cos(a) * far),
          dir = vec(Math.sin(a) * (0.2 + q * 0.75), 0.85, Math.cos(a) * (0.2 + q * 0.75)).normalize();
        if (!plain)
          limb(
            {
              path: [
                foot,
                foot
                  .clone()
                  .lerp(at, 0.55)
                  .add(vec(0, 0.02, 0)),
                at,
              ],
              radius: () => 0.0055,
              around: 4,
              rows: 3,
              colours: { base: green.main, light: green.light, shade: green.deep },
              stuff: "plaster",
            },
            l.solid,
          );
        const kinds = str(v, "kind"),
          kind = kinds === "mix" ? ["five", "tulip", "spike"][k % 3] : kinds,
          tint = inks[(k + i) % 3],
          big = num(v, "size") * r.of(0.85, 1.15);
        if (kind === "tulip") cup(l, at, dir, 0.082 * big, tint, i * 50 + k, detail);
        else if (kind === "spike")
          spire(l, at.clone().addScaledVector(dir, -0.05), dir, 0.17 * big, tint, i * 50 + k, detail);
        else
          blossom(
            {
              at,
              dir,
              size: 0.088 * big,
              colour: tint,
              seed: i * 50 + k,
              detail,
            },
            l,
          );
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 17 + 51),
      R = num(v, "wide") / 2;
    return stand(site, SPAN, {
      puts: [
        { piece: site.seed % LOOKS, m: place([0, 0, 0], r() * 6.28), lie: true, tint: r.of(0.97, 1.03) },
      ],
      feet: [{ x: 0, z: 0, rx: R, rz: R, bare: 0.1, dark: 0.5 }],
      blocks: [{ t: "post", x: 0, z: 0, r: R + 0.01, top: num(v, "high") + 0.08 }],
    });
  },
};

flowerBed.staging = {
  as: ["near", "mid", "flower"],
  mood: ["garden", "town", "village"],
  wide: 0.45,
  most: 2,
};
export default rooted(flowerBed);
