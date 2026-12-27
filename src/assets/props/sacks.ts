import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { flat, slab, type XY } from "../houses/slab";
import { cord, LOOKS, looks, stand, vec, wraps } from "../scenes/common";
import { bouquet } from "./greens";
import { hue, metres, pick } from "./dials";
import { runner } from "./extras";
import { baguette, heap, potato } from "./goods";
import { rooted } from "./rooted";
import { round } from "./round";

/** 粗麻布的明暗：鼓的地方亮，褶子里暗 */
const burlap = (base: string) => {
  const c = ink(base),
    light = blend(c, ink("#fff0cf"), 0.42),
    deep = blend(c, ink("#6d4f4a"), 0.4);
  return (n: T.Vector3, fold = 0) =>
    blend(
      blend(c, light, smooth(0, 1, n.y * 0.7 + n.x * 0.4) * 0.7),
      deep,
      smooth(0.1, -0.9, n.y) * 0.45 + fold * 0.4,
    );
};
type Sack = {
  R: number;
  H: number;
  base: string;
  tie: string;
  seed: number;
  detail: Detail;
  stripe?: string;
};
/** 袋身往一边塌着：越往上歪得越多。补丁、条纹也照它走，才贴得住 */
const slump = (seed: number, H: number) => {
  const [a, k] = [seed * 2.4, 0.075 * H];
  return (p: T.Vector3) => {
    const t = Math.max(0, p.y / H) ** 1.6;
    p.x += Math.cos(a) * k * t;
    p.z += Math.sin(a) * k * t * 0.6;
  };
};
/** 印在正面的条纹：当中一道宽的、两边各一道细的，顺着袋身往上 */
const stripes = (
  into: Solid,
  line: [r: number, y: number][],
  colour: string,
  wide: number,
  bend: (p: T.Vector3) => void,
) => {
  const path = line.map(([r, y]) => {
    const p = vec(0, y, r);
    bend(p);
    return p;
  });
  for (const [x, w] of [
    [0, 1],
    [-0.95, 0.28],
    [0.95, 0.28],
  ])
    runner(
      into,
      path.map((p) => vec(p.x + x * wide, p.y, p.z - Math.abs(x) * wide * 0.32)),
      vec(1, 0, 0),
      { wide: wide * w, colour, stripe: colour, detail: 2, thick: 0.0035 },
    );
};
/** 扎着口的一袋：底下胖、往上收，脖子上勒一道绳，上头炸开一朵布花。站在原点 */
const tied = (into: Solid, o: Sack) => {
  const { R, H, detail, seed } = o,
    look = burlap(o.base),
    bend = slump(seed, H),
    [w1, w2] = [seed * 1.7, seed * 2.9],
    /* 袋身：最胖的在底下四分之一处，再往上一路收到脖子 */
    girth = (k: number) =>
      R * (k < 0.24 ? 0.9 + 0.16 * Math.sin((k / 0.24) * 1.57) : 1.06 - 0.8 * ((k - 0.24) / 0.76) ** 1.75),
    line = (t: number): [number, number] => {
      if (t < 0.1) return [R * 0.9 * (t / 0.1) ** 0.6, 0];
      if (t < 0.68) {
        const k = (t - 0.1) / 0.58;
        return [girth(k), H * 0.76 * k];
      }
      if (t < 0.92) {
        /* 布花：从脖子往外翻开 */
        const k = (t - 0.68) / 0.24;
        return [R * (0.26 + 0.44 * k ** 1.1), H * (0.76 + 0.22 * k ** 0.8)];
      }
      const k = (t - 0.92) / 0.08;
      return [Math.max(0, R * 0.7 * (1 - k)), H * (0.98 - 0.16 * k)];
    },
    pleat = (t: number) => smooth(0.36, 0.68, t);
  round(
    {
      line,
      around: [22, 14, 8][detail],
      rows: [15, 10, 7][detail],
      fat: (a, t) =>
        1 +
        (0.07 * Math.sin(a * 2 + w1) + 0.045 * Math.sin(a * 3 + w2)) * (1 - pleat(t)) +
        (detail === 2 ? 0 : 0.12 * pleat(t) * Math.cos(a * 7)) +
        (t > 0.76 ? 0.2 * Math.cos(a * 2 + w2) * smooth(0.76, 0.92, t) : 0),
      bend: (p) => {
        /* 布花的边高高低低 */
        if (p.y > H * 0.85) p.y += (p.y - H * 0.85) * 0.5 * Math.cos(Math.atan2(p.x, p.z) * 3 + w1);
        bend(p);
      },
      ink: (n, p, t) =>
        look(
          n,
          t > 0.94 ? 0.9 : detail === 2 ? 0.2 : pleat(t) * (0.55 - 0.55 * Math.cos(Math.atan2(p.x, p.z) * 7)),
        ),
      open: (p) => 0.7 + 0.3 * smooth(0, 0.07, p.y),
      seed: seed % 97,
    },
    into,
  );
  const neck = vec(0, H * 0.76, 0);
  bend(neck);
  wraps(into, {
    m: place([neck.x, neck.y, neck.z]),
    r: R * 0.27,
    thick: R * 0.14,
    count: detail === 2 ? 1 : 2,
    colour: o.tie,
    seed,
    detail,
  });
  if (detail < 2)
    /* 绳头垂下来两截 */
    for (const s of [1, -1])
      cord(
        into,
        [
          neck.clone().add(vec(s * R * 0.05, 0, R * 0.3)),
          neck.clone().add(vec(s * R * 0.16, -H * 0.02, R * 0.46)),
          neck.clone().add(vec(s * R * 0.24, -H * 0.13, R * 0.52)),
        ],
        { r: R * 0.034, colour: o.tie, detail, rows: 4 },
      );
  if (o.stripe && detail < 2)
    stripes(
      into,
      [0.02, 0.12, 0.25, 0.42, 0.58, 0.72, 0.84].map((k) => [
        girth(k) * (1 + 0.07 * Math.sin(w1) + 0.045 * Math.sin(w2)) + 0.003,
        H * 0.76 * k,
      ]),
      o.stripe,
      R * 0.24,
      bend,
    );
};
/** 敞着口的一袋：布口翻下来一圈，像挽起来的袖口，里头冒出装的东西。返回口有多宽、多高 */
const gaping = (into: Solid, o: Sack) => {
  const { R, H, detail, seed } = o,
    look = burlap(o.base),
    bend = slump(seed, H * 1.5),
    [w1, w2] = [seed * 1.3, seed * 3.1],
    wob = (a: number) => 0.06 * Math.sin(a * 2 + w1) + 0.035 * Math.sin(a * 3 + w2),
    walk = (pts: [number, number][], t: number): [number, number] => {
      const n = pts.length - 1,
        k = Math.min(n - 1e-6, t * n),
        i = Math.floor(k),
        [a, b] = [pts[i], pts[i + 1]];
      return [a[0] + (b[0] - a[0]) * (k - i), a[1] + (b[1] - a[1]) * (k - i)];
    },
    body: [number, number][] = [
      [0, 0],
      [R * 0.9, 0],
      [R * 1.07, H * 0.16],
      [R * 1.05, H * 0.36],
      [R * 0.98, H * 0.56],
      [R * 0.93, H * 0.78],
    ],
    cuff: [number, number][] = [
      [R * 1.02, H * 0.63],
      [R * 1.1, H * 0.625],
      [R * 1.1, H * 0.76],
      [R * 1.06, H * 0.86],
      [R * 0.96, H * 0.92],
      [R * 0.87, H * 0.88],
      [R * 0.83, H * 0.76],
    ];
  round(
    {
      line: (t) => walk(body, t),
      around: [20, 13, 8][detail],
      rows: detail === 2 ? 3 : 10,
      fat: (a) => 1 + wob(a),
      bend,
      ink: (m, p) => look(m, smooth(H * 0.5, H * 0.72, p.y) * 0.8),
      open: (p) => 0.7 + 0.3 * smooth(0, 0.07, p.y),
      seed: seed % 97,
    },
    into,
  );
  round(
    {
      line: (t) => walk(cuff, t),
      around: [24, 14, 8][detail],
      rows: detail ? 6 : 10,
      /* 袖口的下沿不齐，一鼓一鼓的 */
      fat: (a, t) => 1 + wob(a) + 0.035 * Math.sin(a * 6 + w2) * (1 - t),
      bend: (p) => {
        const a = Math.atan2(p.x, p.z);
        p.y += H * 0.035 * Math.sin(a * 3 + w1) + (p.y < H * 0.7 ? H * 0.03 * Math.sin(a * 5 + w2) : 0);
        bend(p);
      },
      ink: (m, p, t) =>
        blend(look(m, t > 0.85 ? 0.9 : 0), ink("#fff3d6"), t < 0.8 ? 0.16 : 0).multiplyScalar(
          p.y < H * 0.66 ? 0.92 : 1,
        ),
      seed: seed % 97,
    },
    into,
  );
  if (o.stripe && detail < 2)
    stripes(
      into,
      body
        .slice(1)
        .map(([r, y]) => [r * (1 + wob(0)) + 0.003, y + 0.004] as [number, number])
        .filter(([, y]) => y < H * 0.62),
      o.stripe,
      R * 0.24,
      bend,
    );
  return { r: R * 0.84, y: H * 0.84 };
};
/** 袋口里堆着的：一座颗粒的小山，或者从 goods 里拿 */
const filled = (
  l: Lump,
  kind: string,
  m: T.Matrix4,
  mouth: { r: number; y: number },
  seed: number,
  detail: Detail,
  bloom: string,
) => {
  const one = lump(),
    { r, y } = mouth;
  if (kind === "potato" || kind === "fruit")
    heap(one, kind, { L: r * 1.62, W: r * 1.62, y: y + 0.012 }, { seed, detail });
  else if (kind === "bread")
    for (let k = 0; k < 4; k++)
      baguette(
        one.solid,
        place(
          [Math.cos(k * 1.7) * r * 0.4, y - 0.13, Math.sin(k * 1.7) * r * 0.4],
          k,
          1,
          Math.sin(k * 1.7) * 0.22,
          -Math.cos(k * 1.7) * 0.22,
        ),
        { long: 0.3, r: 0.03, seed: seed + k, detail },
      );
  else if (kind === "flowers")
    bouquet(
      {
        at: vec(0, y, 0),
        size: [r * 1.15, r * 0.9, r * 1.15],
        leaf: r * 0.66,
        count: detail === 2 ? 10 : 16,
        blooms: 7,
        bloom,
        seed,
        detail,
      },
      one,
    );
  /* 米、豆子、面粉：一座小山，插一只小木勺 */
  const mound: Record<string, string> = { grain: "#ecca7e", flour: "#fbf1df", bean: "#8a5a48" },
    c = ink(mound[kind] ?? "#8d6b55"),
    light = blend(c, ink("#fff8e2"), 0.45),
    deep = blend(c, ink("#7a5648"), 0.3),
    lift = mound[kind] ? 0.62 : 0.1;
  round(
    {
      line: (t) => [t >= 1 ? 0 : r * 1.02 * (1 - t), y - 0.03 + r * lift * (1 - (1 - t) ** 2)],
      around: [16, 11, 7][detail],
      rows: [5, 4, 2][detail],
      fat: (a) => 1 + 0.03 * Math.sin(a * 3 + seed),
      ink: (n, p) =>
        blend(
          blend(c, light, smooth(0.5, 1, n.y + n.x * 0.3)),
          deep,
          smooth(r * 0.75, r, Math.hypot(p.x, p.z)) * 0.7 +
            (kind === "bean" ? 0.25 * Math.abs(Math.sin(p.x * 260) * Math.sin(p.z * 260)) : 0),
        ),
      seed: 5,
    },
    one.solid,
  );
  if (kind === "bean" && detail < 2) {
    /* 面上撒一层看得清的豆子，不然像一只空袋子 */
    const q = dice(seed + 40);
    for (let k = 0; k < (detail ? 12 : 26); k++) {
      const a = k * 2.399963,
        far = r * 0.86 * Math.sqrt((k + 0.4) / 26),
        t = 1 - far / (r * 1.02);
      potato(
        one.solid,
        place(
          [Math.sin(a) * far, y - 0.026 + r * lift * (1 - (1 - t) ** 2), Math.cos(a) * far],
          q() * 6,
          1,
          q.of(-0.4, 0.4),
          Math.PI / 2 + q.of(-0.5, 0.5),
        ),
        r * 0.13,
        k,
        2,
        ["#a9705a", "#8f5b49", "#c08a6e"][k % 3],
      );
    }
  }
  l.solid.add(one.solid, m);
  l.leafy.add(one.leafy, m);
};
/** 正面缝的一块补丁，或者印的一个圆标 */
const badge = (into: Solid, R: number, H: number, colour: string, seed: number, stamp: boolean) => {
  const q = R * 0.34,
    c = ink(colour),
    rim: XY[] = stamp
      ? Array.from({ length: 12 }, (_, j) => [Math.cos(j * 0.5236) * q, Math.sin(j * 0.5236) * q])
      : [
          [-q, -q * 0.9],
          [q * 0.92, -q],
          [q, q * 0.92],
          [-q * 0.94, q],
        ],
    one = new Solid();
  slab(one, flat([0, 0, 0], 0), {
    stuff: "plaster",
    face: c,
    edge: blend(c, ink("#fff4e0"), 0.5),
    side: blend(c, ink("#7a5350"), 0.3),
    rim,
    from: -0.02,
    thick: 0.026,
    bevel: 0.002,
    puff: 0.004,
    seed,
  });
  if (stamp) {
    const star: XY[] = [
      [0, q * 0.6],
      [-q * 0.42, 0],
      [0, -q * 0.6],
      [q * 0.42, 0],
    ];
    slab(one, flat([0, 0, 0.006], 0), {
      stuff: "plaster",
      face: ink("#fbefd6"),
      rim: star,
      from: 0,
      thick: 0.0035,
      bevel: 0,
      thin: true,
    });
  }
  into.add(one, place([R * 0.08, H * 0.36, R * 1.045], 0.06, 1, -0.08, 0.1 * (seed % 3) - 0.1));
};

/** 麻袋：扎着口的、敞着口的，一两只挨着 */
const sacks: Asset = {
  id: "sacks",
  name: "麻袋",
  group: "prop",
  place: "point",
  span: 0.4,
  deal: 19,
  sways: true,
  habit: { give: 0.4, hz: 4.6, hush: 0.34, rustle: 0, stiff: true },
  staging: { as: ["near", "far"], mood: ["farm", "village", "town", "camp", "coast"], wide: 0.32, most: 2 },
  knobs: [
    metres("fat", "袋子多胖", [0.1, 0.26], 0.155, [0.13, 0.18]),
    metres("tall", "袋子多高", [0.18, 0.5], 0.33, [0.28, 0.4]),
    pick("set", "怎么放", { pair: "一敞一扎", one: "一只敞着", three: "三只挨着", stack: "摞成一堆" }, [
      "pair",
      "one",
      "three",
      "stack",
    ]),
    pick("load", "敞着的装着", {
      potato: "土豆",
      grain: "麦粒",
      flour: "面粉",
      bean: "豆子",
      fruit: "果子",
      bread: "面包",
      flowers: "花",
    }),
    pick("mark", "袋子上", { stripe: "印着条纹", none: "没有", patch: "补丁", stamp: "印着圆标" }, [
      "stripe",
      "stripe",
      "patch",
      "stamp",
      "none",
    ]),
    hue("cloth", "麻布", ["#cfad7e", "#cfad7e", "#bda084", "#dfc79c", "#c4a08c"]),
    hue("tie", "扎口的绳", ["#d2745f", "#f1dfba", "#7f9fae", "#8aa87f"]),
    hue("badge", "条纹和补丁", ["#7f9fae", "#cf7a66", "#8aa87f", "#7f9fae", "#d9a24e"]),
    when("load", ["flowers"], hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc"])),
  ],
  pieces: (v) =>
    looks("sacks", v, (l, i, detail) => {
      const r = dice(i * 31 + 5),
        R = num(v, "fat"),
        H = num(v, "tall"),
        base = {
          base: str(v, "cloth"),
          tie: str(v, "tie"),
          detail,
          stripe: str(v, "mark") === "stripe" ? str(v, "badge") : undefined,
        },
        set = str(v, "set"),
        mark = str(v, "mark"),
        shut = (m: T.Matrix4, k: number, seed: number, mine = false) => {
          const one = new Solid();
          tied(one, { ...base, R: R * k, H: H * k * 1.06, seed });
          if (mine && (mark === "patch" || mark === "stamp") && detail < 2)
            badge(one, R * k, H * k, str(v, "badge"), seed, mark === "stamp");
          l.solid.add(one, m);
        },
        wide = (m: T.Matrix4, k: number, seed: number) => {
          const one = new Solid(),
            mouth = gaping(one, { ...base, R: R * k, H: H * k * 0.94, seed });
          if ((mark === "patch" || mark === "stamp") && detail < 2)
            badge(one, R * k, H * k, str(v, "badge"), seed, mark === "stamp");
          l.solid.add(one, m);
          filled(l, str(v, "load"), m, mouth, seed, detail, str(v, "bloom"));
        },
        side = i % 2 ? 1 : -1;
      if (set === "one") wide(place([0, 0, 0], r.of(-0.2, 0.2)), 1.12, i + 1);
      else if (set === "stack") {
        /* 两只躺着打底，一只压在上头 */
        const lie = (x: number, y: number, z: number, turn: number, seed: number) =>
          shut(
            place([x, y, z], turn, 1, 0, 0)
              .multiply(new T.Matrix4().makeRotationZ(Math.PI / 2))
              .multiply(new T.Matrix4().makeScale(0.68, 1, 1.12)),
            1,
            seed,
          );
        lie(H * 0.46, R * 0.7, -R * 0.98, 0.08, i + 1);
        lie(H * 0.42, R * 0.7, R * 1.04, -0.1, i + 2);
        lie(H * 0.5, R * 1.86, 0.02, 0.16 * side, i + 3);
      } else {
        wide(place([side * R * 0.72, 0, R * 0.42], r.of(-0.2, 0.2)), 0.98, i + 1);
        shut(
          place([-side * R * 0.86, 0, -R * 0.5], r.of(-0.4, 0.4), 1, -0.05, side * 0.07),
          1.08,
          i + 2,
          true,
        );
        if (set === "three")
          /* 第三只歪倒在边上 */
          shut(
            place([side * R * 0.5 + H * 0.36, R * 0.62, -R * 1.12], -0.25)
              .multiply(new T.Matrix4().makeRotationZ(Math.PI / 2 - 0.1))
              .multiply(new T.Matrix4().makeScale(0.8, 1, 1)),
            0.86,
            i + 3,
          );
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 41 + 3),
      R = num(v, "fat"),
      H = num(v, "tall"),
      set = str(v, "set"),
      side = (site.seed % LOOKS) % 2 ? 1 : -1,
      feet: Foot[] = [],
      blocks: Block[] = [],
      spot = (x: number, z: number, k: number, top = H) => {
        feet.push({ x, z, rx: R * k * 0.95, rz: R * k * 0.95, bare: 0.08, dark: 0.5 });
        blocks.push({ t: "post", x, z, r: R * k, top });
      };
    if (set === "one") spot(0, 0, 1.12);
    else if (set === "stack") {
      feet.push({ x: 0, z: 0, rx: H * 0.52, rz: R * 1.9, bare: 0.08, dark: 0.55 });
      blocks.push(
        { t: "post", x: 0, z: 0, r: R * 1.8, top: R * 1.5 },
        { t: "ball", x: 0, y: R * 2, z: 0, r: R },
      );
    } else {
      spot(side * R * 0.72, R * 0.42, 0.98);
      spot(-side * R * 0.86, -R * 0.5, 1.08);
      if (set === "three") spot(side * R * 0.5 + H * 0.1, -R * 1.12, 0.95, R);
    }
    return stand(site, 0.4, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.96, 1.05) }],
      feet,
      blocks,
    });
  },
};

export default rooted(sacks);
