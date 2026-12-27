import * as T from "three";
import { dice, type Lump } from "../../../engine/kit/clay";
import type { WoodInk } from "../../../engine/kit/limb";
import type { Detail, Knob } from "../../../engine/things/types";
import { Bark, flat } from "./bark";
import type { Crown, InkOf, LeafForm } from "./crown";
import { choose } from "./stand";
import { branch, trunk } from "./trunk";

/** 一团一团的树共用的两样选项：几根干、几团怎么摆 */
export const cloudKnobs = (): Knob[] => [
  choose(
    "form",
    "树干样子",
    [
      ["one", "独干"],
      ["lean", "歪脖子"],
      ["twin", "双干"],
    ],
    ["one", "lean", "twin"],
    { zone: "trunk" },
  ),
  choose(
    "shape",
    "树冠样子",
    [
      ["round", "一蓬"],
      ["flat", "平平铺开"],
      ["tall", "往上叠"],
      ["side", "偏一边"],
    ],
    ["round", "flat", "tall", "side"],
    { zone: "crown" },
  ),
];
export type Cloud = { at: T.Vector3; R: number };
/** 正中一团、下面一圈、上面一圈，这是平常那样；另外几种在它上面挪 */
export const reshape = (
  c: Cloud,
  shape: string,
  o: {
    /** 第几团，一共几团，是不是下面那圈 */ k: number;
    n: number;
    under: boolean;
    /** 树干头在哪，树冠从多高起、一团多高、伸多远 */ head: T.Vector3;
    low: number;
    unit: number;
    wide: number;
    /** 往哪边偏 */ side: number;
    turn: number;
    luck: number;
  },
): Cloud => {
  const { at } = c,
    { k, head, low } = o;
  if (shape === "flat") {
    /* 平平铺开：上面几团压低，正中也不冒尖 */
    at.y = low + (at.y - low) * (k ? (o.under ? 0.94 : 0.74) : 0.7);
    if (k && !o.under) {
      at.x += (at.x - head.x) * 0.5;
      at.z += (at.z - head.z) * 0.5;
    }
    c.R *= k ? 0.96 : 0.9;
  } else if (shape === "tall") {
    /* 往上叠：一团比一团高、比一团小，绕着往上走 */
    const t = k / Math.max(1, o.n - 1),
      a = o.turn + k * 2.4,
      q = o.wide * 0.44 * (1 - t * 0.8);
    at.set(head.x + Math.cos(a) * q, low + o.unit * (0.75 + 2.7 * t ** 0.9), head.z + Math.sin(a) * q);
    c.R *= (1.12 - 0.42 * t) * (0.96 + 0.08 * o.luck);
  } else if (shape === "side") {
    /* 偏一边：那边伸得远、压得低，这边只剩一小团 */
    const S = flat(o.side),
      d = at.clone().sub(head).dot(S);
    at.addScaledVector(S, d > 0 ? d * 0.32 + o.wide * 0.08 : -d * 0.35);
    at.y -= Math.max(0, d) * 0.22;
    c.R *= d > 0 ? 1.04 : 0.84;
  }
  return c;
};
/** 一根干、歪脖子、双干。返回主干的皮，和“朝那边的枝从哪根干上、多高的地方分出来” */
export const cloudStems = (
  l: Lump,
  o: {
    form: string;
    /** 树干头在哪：独干的梢头就到这里 */ lean: T.Vector3;
    side: number;
    high: number;
    /** 梢头伸进树冠多高 */ top: number;
    wide: number;
    thick: number;
    taper: number;
    toes: number;
    turn: number;
    /** 干的下半截往回让多少，占梢头歪出去的几成 */ dip?: number;
    colours: WoodInk;
    shade: number;
    seed: number;
  },
  detail: Detail,
) => {
  const { form, lean, side, high: H, wide, thick, colours, shade, seed } = o,
    at = (k: number, y: number) => new T.Vector3(lean.x * k, y, lean.z * k),
    path =
      form === "lean"
        ? [
            at(0, -0.05),
            flat(side, -0.07 * H, H * 0.18),
            flat(side + 0.4, 0.06 * H, H * 0.46),
            flat(side, 0.27 * H, H * 0.8),
            at(1, o.top - (o.top - H) * 0.12),
          ]
        : [at(0, -0.05), at(-(o.dip ?? 0.6), H * 0.4), at(0.4, H * 0.85), at(1, o.top)],
    first = l.solid.idx.length;
  if (form === "twin") {
    /* 两根干从脚下分开，往两边弯出去再直起来 */
    const two = [1, -1].map((s) => {
      const path = [
          flat(side, s * thick * 0.35, -0.05),
          flat(side, s * (thick * 0.5 + wide * 0.1), H * 0.24),
          flat(side + 0.1, s * wide * 0.3, H * 0.66),
          flat(side, s * wide * 0.38, H + (o.top - H) * (s > 0 ? 0.65 : 0.42)),
        ],
        from = l.solid.idx.length;
      trunk(
        l.solid,
        {
          path,
          thick: thick * (s > 0 ? 0.86 : 0.7),
          slim: true,
          cap: true,
          taper: 0.36,
          toes: 4,
          turn: o.turn + s,
          colours,
          shade,
          seed: seed + 1 + s,
        },
        detail,
      );
      return new Bark(l.solid, path, colours, from, detail);
    });
    return {
      bark: two[0],
      from: (y: number, to: T.Vector3) => root(two[to.dot(flat(side)) > 0 ? 0 : 1], y, to),
    };
  }
  trunk(
    l.solid,
    { path, thick, taper: o.taper, toes: o.toes, turn: o.turn, colours, shade, seed: seed + 1 },
    detail,
  );
  const bark = new Bark(l.solid, path, colours, first, detail);
  return {
    bark,
    from: (y: number, to: T.Vector3): Root => (form === "lean" ? root(bark, y, to) : { at: at(0.4, y) }),
  };
};
/** 枝从哪儿长出来，那里的干有多粗（独干的不写，照老样子） */
type Root = { at: T.Vector3; stem?: number };
const root = (bark: Bark, y: number, to: T.Vector3): Root => {
  const at = bark.core(y);
  return { at, stem: (bark.on(y, Math.atan2(to.z - at.z, to.x - at.x))?.far ?? bark.thick) * 0.94 };
};

/** 一团团叶子托在枝头上的树：银杏、枫树。团和团之间看得见枝，树形是打开的 */
export type CloudTree = {
  /** 树干多高、多粗，米 */ high: number;
  thick: number;
  /** 最外面伸到多远 */ wide: number;
  /** 几团、每团多大、多扁 */ clouds: number;
  size: number;
  squash: number;
  /** 整个树形往上拔多少：1 差不多圆，小了就是张开的伞 */ rise: number;
  form: LeafForm;
  leaf: number;
  /** 每团几片叶子 */ shell: number;
  /** 第 k 团是什么颜色 */ inkOf?(k: number, height: number): InkOf;
  lit?: number;
  colours: WoodInk;
  seed: number;
  /** 几根干、几团怎么摆，见 cloudKnobs */ stems?: string;
  shape?: string;
};
const UP = new T.Vector3(0, 1, 0);
/**
 * 一团大叶子：不一簇簇地撒，一片一片正面朝外贴着，叶尖往下搭，像瓦片。
 * 叶形有角有缺口的树要这样排，每一片才认得出来。里面一层暗的，外面一层亮的
 */
export const cluster = (
  c: Crown,
  o: {
    at: T.Vector3;
    R: number;
    squash: number;
    form: LeafForm;
    leaf: number;
    count: number;
    seed: number;
    lit: number;
    inkOf?: InkOf;
  },
) => {
  const r = dice(o.seed * 3 + 5),
    far = c.detail === 2,
    phase = r() * 6.28,
    lid = c.lid(o.at.clone().addScaledVector(UP, o.R * o.squash * 0.5), UP, o.R);
  /* 垫的那团缩得小，只堵住正中的空，不能从叶缝里鼓出来 */
  c.pith(o.at, o.R * 0.42, o.R * o.squash * 0.42, o.seed);
  for (const outer of [0, 1]) {
    const n = Math.round(o.count * (outer ? 0.62 : 0.38) * (far ? 0.52 : 1));
    for (let i = 0; i < n; i++) {
      const y = 0.96 - ((i + 0.5) / n) * (outer ? 1.42 : 1.6),
        q = Math.sqrt(Math.max(0, 1 - y * y)),
        a = i * 2.399963 + phase + outer * 1.1 + r.of(-0.2, 0.2),
        dir = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q),
        flat = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        /* 顺着球面往下；顶上那几片往外倒 */
        down = flat
          .clone()
          .multiplyScalar(Math.max(0.3, y))
          .addScaledVector(UP, -Math.max(0.25, q))
          .normalize(),
        tilt = r.of(0.12, 0.5),
        norm = dir.clone().addScaledVector(down, -dir.dot(down)).normalize(),
        along = down.multiplyScalar(Math.cos(tilt)).addScaledVector(norm, Math.sin(tilt)).normalize(),
        length = o.leaf * r.of(0.86, 1.14) * (far ? 1.36 : 1) * (outer ? 1 : 1.08),
        k = outer ? r.of(0.86, 1) : r.of(0.56, 0.68);
      c.add({
        form: o.form,
        at: new T.Vector3(
          o.at.x + dir.x * o.R * k,
          o.at.y + dir.y * o.R * o.squash * k,
          o.at.z + dir.z * o.R * k,
        ).addScaledVector(along, -length * 0.42),
        along,
        face: norm
          .addScaledVector(along, -norm.dot(along))
          .normalize()
          .applyAxisAngle(along, r.of(-0.42, 0.42)),
        length,
        lit: o.lit + (outer ? 0.46 : 0.14) + 0.24 * y + r.of(-0.11, 0.11),
        puff: new T.Vector3(dir.x, dir.y + 0.3, dir.z).normalize(),
        hub: o.at,
        lid,
        ink: o.inkOf?.(dir, r()),
      });
    }
  }
};
export const growClouds = (l: Lump, crown: Crown, o: CloudTree, detail: Detail) => {
  const r = dice(o.seed * 61 + 17),
    { high: H, size: R, clouds: n } = o,
    a0 = r() * 6.28,
    far = detail === 2,
    /* 歪的、偏的，都往左右歪，正脸看得出来 */
    side = (o.seed % 2 ? 0 : Math.PI) + (r.at(80) - 0.5) * 0.7,
    lean =
      o.stems === "lean" ? flat(side, 0.34 * H) : new T.Vector3(Math.cos(a0) * 0.06, 0, Math.sin(a0) * 0.06),
    shade = H * 1.6,
    { bark, from } = cloudStems(
      l,
      {
        form: o.stems ?? "one",
        lean,
        side,
        high: H,
        top: H + R * 1.5 * o.rise,
        wide: o.wide,
        thick: o.thick,
        taper: 0.42,
        toes: 4 + (o.seed % 2),
        dip: 0.7,
        turn: r() * 6,
        colours: o.colours,
        shade,
        seed: o.seed,
      },
      detail,
    );
  /* 正中一团最高；其余分两圈，下面一圈伸得远，上面一圈收进来，两圈错开 */
  const low = Math.ceil((n - 1) * 0.62),
    mids: { at: T.Vector3; R: number }[] = [];
  for (let k = 0; k < n; k++) {
    const r = dice(o.seed * 61 + k * 7 + 170),
      under = k > 0 && k <= low,
      count = under ? low : n - 1 - low,
      a = a0 + (((under ? k : k + 0.5) + r.of(-0.12, 0.12)) / Math.max(1, count)) * 6.2832,
      out = k ? (o.wide - R * 0.8) * (under ? r.of(0.94, 1.08) : r.of(0.5, 0.6)) : 0,
      size = R * (k ? (under ? r.of(0.9, 1.06) : r.of(0.82, 0.96)) : 1.06),
      y = H + R * o.rise * (k ? (under ? r.of(0.5, 0.95) : r.of(1.45, 1.75)) : 2.3) - (under ? 0 : R * 0.1);
    mids.push(
      reshape(
        { at: new T.Vector3(lean.x + Math.cos(a) * out, y, lean.z + Math.sin(a) * out), R: size },
        o.shape ?? "round",
        { k, n, under, head: lean, low: H, unit: R * o.rise, wide: o.wide, side, turn: a0, luck: r() },
      ),
    );
  }
  mids.forEach(({ at, R: size }, k) => {
    const r = dice(o.seed * 7 + k * 3 + 90),
      base = from(H * (k <= low ? r.of(0.52, 0.7) : r.of(0.85, 1)), at);
    /* 远处平常那种一蓬把枝全遮住了，不画；摊开的、偏一边的不画枝，叶团就悬在半空 */
    if (k && (!far || (o.shape ?? "round") !== "round" || (o.stems ?? "one") !== "one"))
      branch(
        l.solid,
        {
          from: base.at,
          stem: base.stem,
          to: at.clone().add(new T.Vector3(0, -size * o.squash * 0.3, 0)),
          thick: o.thick * (k <= low ? r.of(0.46, 0.58) : r.of(0.36, 0.44)),
          sag: 0.05,
          colours: o.colours,
          shade,
          seed: o.seed * 7 + k,
        },
        detail,
      );
    cluster(crown, {
      at,
      R: size,
      squash: o.squash,
      form: o.form,
      leaf: o.leaf,
      count: o.shell,
      seed: o.seed * 60 + k,
      lit: (o.lit ?? 0.05) + (at.y - H) * 0.1,
      inkOf: o.inkOf?.(k, at.y),
    });
  });
  return { mids, bark, side };
};
