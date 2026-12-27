import * as T from "three";
import { blend, dice, ink, type Solid } from "../../engine/kit/clay";
import {
  defaults,
  num,
  str,
  type Asset,
  type Detail,
  type Lamp,
  type Values,
} from "../../engine/things/types";
import { lampKnobs, paper } from "../props/lanterns";
import { firTips, firTree, growFir } from "../trees/fir-tree";
import { FACE } from "../trees/parts/bark";
import { choose, count, slider, stage, swatch, tree } from "../trees/parts/stand";
import { ball } from "../trees/parts/ball";
import type { Crown } from "../trees/parts/crown";
import { limb } from "../../engine/kit/limb";
import { Curve } from "../../engine/kit/curve";
import { bow, star, vec } from "./festive";
import { gift, type Gift } from "./gifts";

const GREEN = "#5f9a68";
/** 没露出来的那些数照杉树的默认值，胖一点；深浅两种绿跟着叶子的颜色配 */
const asFir = (v: Values): Values => {
  /* 挂霜：叶尖发白，里层还是绿的 */
  const frost = num(v, "frost"),
    leaf = blend(ink(str(v, "leaf")), ink("#d3e2d8"), frost * 0.42);
  return {
    ...defaults(firTree),
    trunk: 0.44,
    thick: 1.15,
    fans: 10,
    flick: 0.22,
    ...v,
    main: "#" + leaf.getHexString(),
    light:
      "#" +
      blend(blend(leaf, ink("#d3e08c"), 0.48 * (1 - frost)), ink("#fafdf8"), frost * 0.92).getHexString(),
    deep: "#" + blend(leaf, ink("#2f6a5c"), 0.5).getHexString(),
  };
};
type Bulb = { at: T.Vector3; out: T.Vector3 };
/** 一圈灯串：挂在第几层的叶尖底下。y 是那层叶尖多高，far 是离轴多远；eave 是头顶有没有那一圈叶尖罩着 */
type Hoop = { y: number; far: number; eave: boolean; turn: number; swags: number; seed: number };
/**
 * 灯串一圈圈各归一层，不从一层爬到另一层：爬的时候总有一截钻到上面那层叶子底下。
 * 最底下一层的叶尖底下是空的，从第二层挂起
 */
const hoops = (v: Values, i: number): Hoop[] => {
  const tips = firTips(asFir(v)).slice(0, -1),
    loops = count(v, "loops"),
    r = dice(i * 53 + 7),
    many = Math.max(1, tips.length - 1);
  return Array.from({ length: loops }, (_, j) => {
    const at = Math.max(0, (((j + 0.5) / loops) * many - 0.5) * 0.85),
      /* 圈比层多的时候，多出来的搭在叶子半腰上 */
      k = Math.min(tips.length - 1, 1 + (loops > many ? Math.floor(at) : Math.round(at))),
      part = loops > many ? at % 1 : 0,
      eave = part < 0.2,
      a = tips[k],
      b = tips[Math.min(tips.length - 1, k + 1)],
      far = a.far + (eave ? 0 : (b.far - a.far) * part);
    return {
      y: a.y + (eave ? 0 : (b.y - a.y) * part),
      far,
      eave,
      turn: r() * 6.28,
      swags: Math.max(4, Math.round((far * 6.2832) / r.of(0.46, 0.6))),
      seed: i * 31 + j,
    };
  });
};
/**
 * 一圈灯串真的走在哪：两处钩在上面那层叶尖的底下，中间松松地坠下来，贴着下面那层的叶面。
 * 离轴多远去问叶子（shell），再抹匀，所以整圈都看得见，也不会悬空。
 * 钩住的地方往里收：绕到侧面时，头顶的叶尖正好把转到后面去的那一截盖住，不会像线头断在半空
 */
const garland = (
  h: Hoop,
  shell: ReturnType<Crown["shell"]>,
  axis: (y: number) => T.Vector3,
  bulb: number,
) => {
  const r = dice(h.seed + 5),
    n = Math.max(24, Math.round((h.far * 6.2832) / 0.085)),
    dips = Array.from({ length: h.swags }, () => r.of(0.045, 0.075)),
    ys: number[] = [],
    raw = Array.from({ length: n }, (_, j) => {
      const u = (j / n) * h.swags,
        sag = Math.sin(Math.PI * (u % 1)) ** 0.8,
        y = h.y - (h.eave ? 0.042 : 0) - dips[Math.floor(u) % h.swags] * sag;
      ys.push(y);
      return (
        Math.max(shell(h.turn + (j / n) * 6.2832, y, 0.05, 0.034), h.far * 0.7) -
        (h.eave ? 0.018 * (1 - sag) : 0)
      );
    }),
    ring = (l: number[], f: (w: number[]) => number) =>
      l.map((_, j) => f([-1, 0, 1].map((k) => l[(j + k + n) % n]))),
    fars = ring(
      ring(raw, (w) => Math.max(...w)),
      (w) => w.reduce((s, x) => s + x, 0) / w.length,
    ),
    line = fars.map((far, j) => {
      const a = h.turn + (j / n) * 6.2832;
      return axis(ys[j])
        .add(vec(Math.cos(a), 0, Math.sin(a)).multiplyScalar(far + 0.008))
        .setY(ys[j]);
    }),
    /* 灯隔得一样远，挂在线外面 */
    long = h.far * 6.2832,
    many = Math.max(6, Math.round(long / 0.2)),
    bulbs = Array.from({ length: many }, (_, k): Bulb => {
      const u = (k / many) * n,
        j = Math.floor(u),
        p = line[j].clone().lerp(line[(j + 1) % n], u - j),
        out = p.clone().sub(axis(p.y)).setY(0).normalize();
      return { at: p.addScaledVector(out, bulb * 0.4), out };
    });
  return { line: [...line, line[0].clone()], bulbs };
};
/** 一盏小灯：圆圆的一颗，夜里自己亮 */
const bulb = (into: Solid, b: Bulb, R: number, c: { mid: T.Color; rim: T.Color }, detail: Detail) => {
  const n = [7, 5, 4][detail],
    ring = [[0.24, 0.5, 0.76], [0.32, 0.68], [0.5]][detail],
    put = (d: T.Vector3) => {
      const p = b.at.clone().addScaledVector(d, R);
      return into.put(
        {
          p: [p.x, p.y, p.z],
          n: [d.x, d.y, d.z],
          ink: blend(c.rim, c.mid, 0.5 + 0.5 * d.y),
          skin: [0, 0],
        },
        "glow",
      );
    },
    top = put(vec(0, 1, 0)),
    low = put(vec(0, -1, 0)),
    rows = ring.map((t) =>
      Array.from({ length: n }, (_, j) => {
        const a = (j / n) * 6.2832;
        return put(
          vec(
            Math.cos(a) * Math.sin(t * Math.PI),
            Math.cos(t * Math.PI),
            Math.sin(a) * Math.sin(t * Math.PI),
          ),
        );
      }),
    );
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    into.tri(top, rows[0][k], rows[0][j]);
    for (let i = 0; i + 1 < rows.length; i++)
      into.quad(rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]);
    into.tri(low, rows.at(-1)![j], rows.at(-1)![k]);
  }
};
/** 细细的灯线，截面是三角 */
const wire = (into: Solid, line: T.Vector3[], colour: string) => {
  const c = ink(colour),
    pale = blend(c, ink("#fff0c9"), 0.4);
  let last: number[] = [];
  line.forEach((p, i) => {
    const out = vec(p.x, 0, p.z).normalize(),
      ids = [0, 1, 2].map((j) => {
        const a = (j / 3) * 6.2832 + 0.5,
          n = out.clone().multiplyScalar(Math.cos(a)).setY(Math.sin(a)),
          q = p.clone().addScaledVector(n, 0.0065);
        return into.put(
          { p: [q.x, q.y, q.z], n: [n.x, n.y, n.z], ink: n.y > 0 ? pale : c, skin: [0, i * 0.1] },
          "plaster",
        );
      });
    if (i) for (let j = 0; j < 3; j++) into.quad(last[j], last[(j + 1) % 3], ids[(j + 1) % 3], ids[j]);
    last = ids;
  });
};
/** 一根红白相间的糖拐杖，弯头朝上挂着 */
const cane = (into: Solid, at: T.Vector3, out: T.Vector3, R: number, colour: string, detail: Detail) => {
  const side = vec(-out.z, 0, out.x),
    on = (x: number, y: number) =>
      at
        .clone()
        .addScaledVector(side, x * R)
        .add(vec(0, y * R, 0)),
    curve = new Curve([
      on(-0.6, 0.7),
      on(-0.52, 1.05),
      on(-0.1, 1.24),
      on(0.3, 1),
      on(0.34, 0.4),
      on(0.34, -1.5),
    ]),
    n = detail === 2 ? 3 : 9,
    around = [5, 4, 3][detail],
    white = ink("#fff6ea"),
    red = ink(colour);
  /* 一截红一截白，各是各的，颜色在接头处断开 */
  let last: number[] | undefined;
  for (let k = 0; k <= n; k++)
    for (const half of [0, 1]) {
      const p = curve.getPointAt(k / n),
        d = curve.getTangentAt(k / n),
        z = new T.Vector3().crossVectors(d, out).normalize(),
        ring = Array.from({ length: around }, (_, j) => {
          const a = (j / around) * 6.2832,
            m = out.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)),
            q = p.clone().addScaledVector(m, R * 0.17 * (k && k < n ? 1 : 0.7));
          return into.put(
            {
              p: [q.x, q.y, q.z],
              n: [m.x, m.y, m.z],
              ink: (k + half) % 2 ? red : white,
              skin: [a * 0.01, k * 0.02],
            },
            "plaster",
            3,
          );
        });
      if (last && !half)
        for (let j = 0; j < around; j++)
          into.quad(last[j], last[(j + 1) % around], ring[(j + 1) % around], ring[j]);
      last = ring;
    }
};
/** 种在木桶里：一圈桶板，两道箍，面上是土 */
const tub = (into: Solid, detail: Detail) => {
  const R = 0.215,
    H = 0.3,
    n = [16, 10, 7][detail],
    wood = [ink("#b98f66"), ink("#a87d58"), ink("#c69d72")],
    dark = ink("#7d5c48"),
    put = (a: number, r: number, y: number, c: T.Color, up = 0) =>
      into.put(
        {
          p: [Math.cos(a) * r, y, Math.sin(a) * r],
          n: [Math.cos(a) * (1 - up), up, Math.sin(a) * (1 - up)],
          ink: c,
          skin: [a * r, y],
        },
        "wood",
        5,
      );
  for (let j = 0; j < n; j++) {
    const [a, b] = [(j / n) * 6.2832, ((j + 1) / n) * 6.2832],
      c = wood[(j * 7) % 3],
      low = blend(c, dark, 0.35);
    into.quad(put(a, R * 0.86, -0.05, low), put(a, R, H, c), put(b, R, H, c), put(b, R * 0.86, -0.05, low));
    const rim = blend(c, ink("#f3d8ad"), 0.5);
    into.quad(
      put(a, R, H, rim, 1),
      put(a, R * 0.88, H, rim, 1),
      put(b, R * 0.88, H, rim, 1),
      put(b, R, H, rim, 1),
    );
    const soil = ink("#8a6a55");
    into.tri(
      put(0, 0, H - 0.02, soil, 1),
      put(b, R * 0.89, H - 0.03, soil, 1),
      put(a, R * 0.89, H - 0.03, soil, 1),
    );
  }
  for (const y of [0.07, 0.235])
    limb(
      {
        path: Array.from({ length: 13 }, (_, k) => {
          const a = ((k % 12) / 12) * 6.2832,
            q = R * (0.86 + (0.14 * (y + 0.05)) / (H + 0.05)) + 0.002;
          return vec(Math.cos(a) * q, y, Math.sin(a) * q);
        }),
        radius: () => 0.011,
        around: [5, 4, 3][detail],
        rows: [18, 12, 8][detail],
        colours: { base: "#7f8286", light: "#b4b6b4", shade: "#5b5c66" },
        stuff: "plaster",
        seed: 2,
      },
      into,
    );
};
const starSize = (v: Values) => 0.172 * num(v, "star") * Math.min(1.25, num(v, "tall") / 2);

/** 圣诞树：杉树上绕几圈小灯，叶尖挂彩球，顶上一颗圆角的星 */
const grown = tree({
  id: "christmas-tree",
  name: "圣诞树",
  knobs: [
    choose(
      "hang",
      "挂些什么",
      [
        ["balls", "彩球"],
        ["bows", "蝴蝶结"],
        ["canes", "糖拐杖"],
      ],
      ["balls", "bows", "canes"],
      { zone: "crown" },
    ),
    choose(
      "topper",
      "树尖上",
      [
        ["star", "星星"],
        ["bow", "蝴蝶结"],
      ],
      ["star", "star", "bow"],
      { zone: "crown" },
    ),
    choose(
      "under",
      "树底下",
      [
        ["none", "空着"],
        ["gifts", "礼物"],
        ["tub", "种在木桶里"],
      ],
      ["none", "gifts", "tub"],
      { zone: "whole" },
    ),
    slider("tall", "多高", 0.9, 3.2, 1.9, { u: "米", roam: [1.4, 2.5] }),
    slider("wide", "底下多宽", 0.4, 1.3, 0.82, { step: 0.02, u: "米", roam: [0.62, 0.96] }),
    slider("tiers", "几层", 3, 9, 5, { step: 1, u: "层", d: 0, roam: [4, 7] }),
    slider("frost", "挂霜几成", 0, 1, 0, { roam: [0, 0] }),
    slider("balls", "挂几颗彩球", 0, 40, 15, { step: 1, u: "颗", d: 0, roam: [10, 16] }),
    slider("ball", "彩球多大", 0.5, 1.8, 1, { u: "倍", roam: [0.85, 1.35] }),
    slider("loops", "绕几圈小灯", 0, 6, 3, { step: 1, u: "圈", d: 0, roam: [2, 3] }),
    slider("star", "星星多大", 0, 2, 1, { u: "倍", roam: [0.85, 1.3] }),
    ...lampKnobs(0.3, 0.7),
    swatch("red", "彩球", "#d9604f"),
    swatch("gold", "第二种彩球", "#eebf5e"),
    swatch("third", "第三种彩球", "#6c9fc4"),
    { t: "col", key: "leaf", name: "叶子", at: GREEN },
  ],
  cast: [
    { hang: "balls", topper: "star", under: "none", tall: 1.9, wide: 0.82, tiers: 5 },
    /* 蓝和银，挂一层薄霜 */
    {
      ...{ hang: "balls", topper: "star", under: "none", tall: 2.5, wide: 0.78, tiers: 7, frost: 0.4 },
      ...{ red: "#7fa9d2", gold: "#eef0ee", third: "#5a7fb8", leaf: "#6f9f94" },
    },
    /* 小的一棵，种在木桶里，挂糖拐杖 */
    {
      ...{
        hang: "canes",
        topper: "star",
        under: "tub",
        tall: 1.55,
        wide: 0.6,
        tiers: 5,
        balls: 12,
        loops: 2,
      },
      ...{ red: "#d0584c", gold: "#f3e6d2", third: "#e2b25a" },
    },
    /* 粉和金 */
    {
      ...{
        hang: "bows",
        topper: "bow",
        under: "gifts",
        tall: 2.0,
        wide: 0.86,
        tiers: 6,
        balls: 13,
        loops: 2,
      },
      ...{ red: "#e59aac", gold: "#f1d08a", third: "#f7ebdf", leaf: "#7bab85" },
    },
    /* 满树的霜，红球和白球 */
    {
      ...{ hang: "balls", topper: "star", under: "none", tall: 2.2, wide: 0.9, tiers: 5, frost: 0.95 },
      ...{ red: "#cf5a50", gold: "#fbf3e6", third: "#cf5a50", leaf: "#7fa694" },
    },
    /* 矮矮胖胖，脚边一堆礼物 */
    { hang: "bows", topper: "star", under: "gifts", tall: 1.5, wide: 0.92, tiers: 4, balls: 12, loops: 3 },
  ],
  turns: false,
  staging: stage("winter festival village town", 0.75, { as: ["hero", "mid", "tree"], most: 1, k: 1.25 }),
  foot: (v) => (v.under === "tub" ? 0.23 : 0.115 * 1.95 * Math.min(1, num(v, "tall") / 1.4)),
  top: 1,
  grow(l, v, i, detail) {
    const fir = asFir(v),
      { crown, axis } = growFir(l, fir, i, detail, 1),
      shell = crown.shell(axis),
      tips = firTips(fir),
      tall = num(v, "tall"),
      size = 0.076 * num(v, "ball") * Math.min(1.25, Math.max(0.7, tall / 2)),
      many = count(v, "balls"),
      r = dice(i * 91 + 5),
      turn = r() * 6.28,
      hues = [str(v, "red"), str(v, "gold"), str(v, "third")],
      hang = str(v, "hang"),
      c = paper(v),
      /* 白天也看得出是一串灯：比窗纸再浅、再黄一点 */
      glow = { mid: blend(ink(c.mid), ink("#fff3a8"), 0.85), rim: blend(ink(c.rim), ink("#ffd653"), 0.85) };
    const rings = hoops(v, i),
      R0 = [0.025, 0.026, 0.034][detail],
      strings = rings.map((h) => garland(h, shell, axis, R0)),
      taken: { at: T.Vector3; R: number }[] = [];
    /* 彩球挂在叶尖底下，一圈圈错开。底下的层长，挂得多；顶上那层留给星星 */
    for (let k = 0; k < many; k++) {
      const t = ((k + 0.5) / many) ** 1.35,
        tier = tips[Math.min(tips.length - 3, Math.floor(t * (tips.length - 2)))] ?? tips[0],
        a = turn + k * 2.399963 + r.of(-0.2, 0.2),
        out = vec(Math.cos(a), 0, Math.sin(a)),
        R = size * r.of(0.88, 1.12),
        y = tier.y - R * 0.95 + r.of(-0.02, 0.02),
        /* 整颗在叶子外面、灯线前面：线从它背后过去，不会在球身上冒出半截 */
        at = axis(y)
          .addScaledVector(
            out,
            Math.max(shell(a, y, R * 0.8, R), shell(a, tier.y + 0.02, 0.05, 0.05)) + R * 0.62,
          )
          .setY(y);
      taken.push({ at, R });
      /* 隔几颗换一样别的 */
      if (hang !== "balls" && k % (hang === "bows" ? 4 : 3) === 1) {
        if (hang === "bows")
          bow(
            l.solid,
            new T.Matrix4()
              .makeTranslation(at.x, at.y + R * 0.4, at.z)
              .multiply(new T.Matrix4().makeRotationY(Math.PI / 2 - a)),
            { size: R * 1.5, colour: hues[0], detail: detail === 0 ? 1 : 2, seed: i + k, hang: true },
          );
        else cane(l.solid, at.clone().addScaledVector(out, R * 0.1), out, R * 1.25, hues[0], detail);
        continue;
      }
      ball(l.leafy, {
        at,
        size: R,
        /* 红和金轮着来，偶尔一颗蓝的 */
        colour: hues[k % 5 === 3 ? 2 : k % 2],
        belt: k % 7 === 2 ? "#fff0d8" : undefined,
        cap: true,
        shine: out
          .clone()
          .add(vec(0.25, 0.75, 0.35))
          .normalize(),
        detail,
        hub: vec(at.x, tier.y, at.z),
        sway: 0.6,
        seed: i * 40 + k,
      });
    }
    for (const { line, bulbs } of strings) {
      if (detail < 2) wire(l.solid, line, "#c9a45c");
      bulbs.forEach((b, k) => {
        /* 和彩球挤在一处的灯不要，免得从球里露出半颗 */
        if ((detail < 2 || k % 2 === 0) && taken.every((o) => o.at.distanceTo(b.at) > o.R + R0 * 0.8))
          bulb(l.solid, b, R0, glow, detail);
      });
    }
    const S = starSize(v);
    if (S > 0.02 && v.topper === "bow")
      bow(
        l.solid,
        new T.Matrix4()
          .makeTranslation(0, tall + S * 0.1, 0)
          .multiply(new T.Matrix4().makeRotationY(Math.PI / 2 - FACE)),
        {
          size: S * 1.25,
          colour: hues[0],
          detail,
          seed: i + 3,
          hang: true,
        },
      );
    else if (S > 0.02)
      star(
        l.solid,
        new T.Matrix4().makeTranslation(0, tall + S * 0.52, 0).multiply(new T.Matrix4().makeRotationZ(0.05)),
        { size: S, thick: S * 0.3, colour: "#f9d163", stuff: "glow", detail, seed: i + 1 },
      );
    if (v.under === "tub") tub(l.solid, detail);
    crown.bake();
  },
  room: (v, i) =>
    v.under === "gifts" ? presents(v, i).map(({ x, z, size }) => ({ x, z, r: size[0] * 0.62 })) : [],
  yard(l, c, v, i) {
    if (v.under !== "gifts") return;
    for (const g of presents(v, i)) gift(l.solid, g, { strap: 1, bow: 1, detail: c.detail === 0 ? 1 : 2 });
  },
});
/** 树底下的几个礼物：从正脸这边绕着摆，大的在边上，露出树冠底下 */
const presents = (v: Values, i: number): Gift[] => {
  const papers = [
      [str(v, "gold"), str(v, "red")],
      [str(v, "red"), str(v, "gold")],
      [str(v, "third"), "#f6ead6"],
    ],
    r = dice(i * 61 + 3),
    R = num(v, "wide");
  return papers.map(([paper, ribbon], k) => {
    const a = FACE + [-0.85, -0.05, 0.75][k] + r.of(-0.1, 0.1),
      far = R * [0.82, 1.02, 0.86][k],
      w = [0.27, 0.23, 0.2][k] * r.of(0.92, 1.1);
    return {
      x: Math.cos(a) * far,
      y: 0,
      z: Math.sin(a) * far,
      yaw: r.of(-0.6, 0.6),
      size: [w, w * [0.78, 0.66, 1.05][k], w * r.of(0.85, 1.05)],
      round: k === 2,
      paper,
      ribbon,
      seed: i + k,
    };
  });
};
export const christmasTree: Asset = {
  ...grown,
  lay(site, v, world) {
    const laid = grown.lay(site, v, world),
      { m } = laid.puts[0],
      s = m.getMaxScaleOnAxis(),
      kind = laid.puts[0].piece,
      rings = hoops(v, kind),
      lamps: Lamp[] = [],
      add = (p: T.Vector3, power: number, body: number) => {
        const q = p.clone().applyMatrix4(m);
        lamps.push({
          x: q.x,
          y: q.y,
          z: q.z,
          r: num(v, "reach") * s,
          colour: str(v, "glow"),
          power: num(v, "power") * power,
          body: body * s,
        });
      };
    /* 小灯自己会亮；真的照亮四周的只要匀匀地挑几盏，亮度也分到这几盏上 */
    const few = rings.length ? 5 : 0;
    for (let k = 0; k < few; k++) {
      const h = rings[Math.floor(((k + 0.5) / few) * rings.length)],
        a = h.turn + k * 2.399963;
      add(vec(Math.cos(a) * (h.far + 0.12), h.y, Math.sin(a) * (h.far + 0.12)), 1, 0.02);
    }
    const S = starSize(v);
    if (S > 0.02 && v.topper !== "bow") add(vec(0, num(v, "tall") + S * 0.5, 0), 1.3, S * 0.4);
    return { ...laid, lamps };
  },
};

export default christmasTree;
