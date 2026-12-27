import * as T from "three";
import { blend, ink, smooth, type Lump, type Solid } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import {
  num,
  str,
  type Detail,
  type Knob,
  type Need,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { barge, lid, ribs, ridgeEnds } from "./bits";
import { LOOKS } from "./common";
import { capOver, deck, gable, tileOver, tilePieces, type Gable, type Skin, type TileForm } from "./roof";
import { timber, vec } from "./slab";
import { braid, strawInk, thatching } from "./thatch";
import { turfing } from "./turf";

/**
 * 屋顶的料。房子给一张坡面（双坡、圆锥、圆角方顶），这里照着铺：
 * 陶瓦、木瓦、石片瓦、筒瓦一片片摆，茅草一绺绺梳，草皮整片铺上去再长草。
 */
export type CoverKind = "tile" | "pan" | "shake" | "slate" | "straw" | "turf";
export const COVERS: Record<CoverKind, string> = {
  tile: "陶瓦",
  pan: "筒瓦",
  shake: "木瓦",
  slate: "石片瓦",
  straw: "茅草",
  turf: "草皮",
};
export const ALL_COVERS = Object.keys(COVERS) as CoverKind[];
const FORM: Partial<Record<CoverKind, TileForm>> = {
  tile: "clay",
  pan: "pan",
  shake: "shake",
  slate: "slate",
};
/** 同样写着“瓦片 27 厘米”，木瓦窄、石片大 */
const SCALE: Record<CoverKind, number> = { tile: 1, pan: 0.56, shake: 0.62, slate: 0.92, straw: 1, turf: 1 };
export type Cover = {
  kind: CoverKind;
  /** 一片片铺的才有 */ form?: TileForm;
  size: number;
  /** 旋钮上写的那么大，不管是哪种瓦：垂脊、脊条照它配粗细 */ unit: number;
  colour: string;
  cool: boolean;
  messy: number;
  /** 草皮长得稀几倍，见 Turf.sparse */ sparse?: number;
  /** 茅草、草皮多厚 */ thick: number;
  tall: number;
  bloom: number;
  /** 铺好以后比坡面高出多少：烟囱、塔尖跟着抬高 */ rise: number;
};
type Tint = "roof" | "shake" | "slate" | "straw" | "turf";
const TINTS: Record<Tint, { is: CoverKind[]; name: string; at: string }> = {
  roof: { is: ["tile", "pan"], name: "瓦", at: "#df9173" },
  shake: { is: ["shake"], name: "木瓦颜色", at: "#b19480" },
  slate: { is: ["slate"], name: "石片颜色", at: "#9aa0a3" },
  straw: { is: ["straw"], name: "茅草", at: "#e2af62" },
  turf: { is: ["turf"], name: "草皮颜色", at: "#86bb56" },
};
export type CoverSpec = {
  at: string;
  also?: [string, string][];
  mixed?: Record<string, CoverKind[]>;
  kinds?: CoverKind[];
  /** 房子自己已经写了旋钮的键，这里不再列 */ own?: string[];
  /** 陶瓦默认多大、多厚的草，草厚用哪个键 */ size?: number;
  thick?: number;
  deep?: string;
  /** 青瓦那一路，棱不带陶土的红 */ cool?: boolean;
  /** 颜色的默认值跟别人不一样 */ dye?: Partial<Record<Tint, string>>;
  /** 瓦片大小的键和范围 */ range?: [number, number];
  tile?: string;
  /** “混着”的，这个种子是哪一种料，见 Knob.meant */ meant?(seed: number): string;
  /** 顶上不盖屋顶的那几种（垛口），这些数都用不着 */ when?: Need;
};
export const coverKnobs = (spec: CoverSpec): Knob[] => {
  const kinds = spec.kinds ?? ALL_COVERS,
    mine = (k: Knob) => !spec.own?.includes(k.key),
    needs = (is: CoverKind[]) => {
      const mine = {
        key: "cover",
        is: [
          ...is.filter((k) => kinds.includes(k)),
          ...Object.entries(spec.mixed ?? {})
            .filter(([, l]) => l.some((k) => is.includes(k)))
            .map(([k]) => k),
        ],
      };
      return spec.when ? [spec.when, mine] : mine;
    },
    used = (is: CoverKind[]) => is.some((k) => kinds.includes(k)),
    n = (key: string, name: string, is: CoverKind[], q: [number, number, number], more = false): Knob => ({
      t: "num",
      key,
      name,
      min: q[0],
      max: q[1],
      step: q[1] <= 1 && key !== "messy" && key !== "bloom" ? 0.01 : 0.05,
      at: q[2],
      ...(key === "messy" || key === "bloom" ? { d: 2 } : { u: "厘米", k: 100, d: 0 }),
      zone: "roof",
      more,
      needs: needs(is),
    }),
    tiled: CoverKind[] = ["tile", "pan", "shake", "slate"],
    [lo, hi] = spec.range ?? [0.16, 0.36];
  return [
    {
      t: "sel",
      key: "cover",
      name: "屋顶的料",
      zone: "roof",
      at: spec.at,
      options: [...(spec.also ?? []), ...kinds.map((k): [string, string] => [k, COVERS[k]])],
      looks: "roof",
      ...(spec.meant && { meant: spec.meant }),
      ...(spec.when && { needs: spec.when }),
    } as Knob,
    n(spec.tile ?? "tile", "瓦片大小", tiled, [lo, hi, spec.size ?? 0.27]),
    ...(used(["shake", "slate"]) ? [n("messy", "瓦片参差", tiled, [0, 2, 1], true)] : []),
    ...(used(["straw", "turf"])
      ? [n(spec.deep ?? "pelt", "草顶厚度", ["straw", "turf"], [0.05, 0.2, spec.thick ?? 0.11])]
      : []),
    ...(used(["turf"])
      ? [n("sod", "顶上草高", ["turf"], [0, 0.24, 0.12]), n("bloom", "顶上小花", ["turf"], [0, 1, 0.35])]
      : []),
    ...Object.entries(TINTS).flatMap(([key, c]): Knob[] =>
      used(c.is)
        ? [
            {
              t: "col",
              key,
              name: c.name,
              at: spec.dye?.[key as Tint] ?? c.at,
              zone: "roof",
              needs: needs(c.is),
            },
          ]
        : [],
    ),
  ].filter(mine);
};
/**
 * 照旋钮算出屋顶用什么料。w、d 是屋顶在地上的投影：很大的屋顶上小瓦会铺出几百片，又碎又费，
 * 自动放大到一百七十片以内。不写就照旋钮，不放大
 */
export const coverOf = (
  v: Values,
  spec: CoverSpec,
  o: { kind?: string; w?: number; d?: number; pitch?: number; size?: number } = {},
): Cover => {
  const kind = (o.kind ?? str(v, "cover")) as CoverKind,
    form = FORM[kind],
    least = o.w ? Math.sqrt((o.w * o.d!) / Math.cos(o.pitch ?? 0.7) / (170 * 0.78)) : 0,
    want = Math.max(o.size ?? num(v, spec.tile ?? "tile"), least),
    size = Math.round(want * SCALE[kind] * 200) / 200,
    tint = Object.entries(TINTS).find(([, c]) => c.is.includes(kind))![0],
    thick = (v[spec.deep ?? "pelt"] as number | undefined) ?? spec.thick ?? 0.11;
  return {
    kind,
    form,
    size,
    unit: Math.round(want * 200) / 200,
    colour: str(v, tint),
    cool: !!spec.cool || kind === "slate",
    messy: (v.messy as number | undefined) ?? 1,
    thick,
    tall: (v.sod as number | undefined) ?? 0.12,
    bloom: (v.bloom as number | undefined) ?? 0.35,
    rise: kind === "straw" ? thick * 0.72 + 0.05 : kind === "turf" ? thick * 1.2 : 0,
  };
};
/** 要用到的瓦。茅草、草皮长在房子的网格里，这里照样占着号，后面的零件才不用重新数 */
export const coverPieces = (c: Cover, pitch: number, tapers?: number[]): Piece[] =>
  tilePieces({ size: c.size, colour: c.colour, cool: c.cool, form: c.form }, pitch, tapers);

const hex = (k: T.Color) => "#" + k.getHexString(),
  /** 草顶底下的木板 */ BARE = "#8a6b4c";
/** 草卷、草辫的颜色 */
export const ropeInk = (straw: string): WoodInk => {
  const c = strawInk(straw);
  return { base: hex(c.base.clone().lerp(c.light, 0.25)), light: hex(c.light), shade: hex(c.dark) };
};
const deckOf = (c: Cover, detail: Detail) => ({
  /* 草顶下面远处也只要木板，不要一级级的瓦 */
  detail: c.form || detail < 2 ? detail : (1 as Detail),
  colour: c.form ? c.colour : BARE,
  size: c.size,
  cool: c.cool,
  form: c.form,
  bare: !c.form,
});

/* ---------- 双坡 ---------- */
export type Gabled = {
  g: Gable;
  seed: number;
  /** 瓦从第几号零件开始 */ base?: number;
  /** 左坡的种子错开多少 */ left?: number;
  /** 底板多厚 */ board?: number;
  /** 屋脊附近的坡很平时，脊瓦跟着放平 */ lean?: number;
  wood: WoodInk;
  /** 底板近、中、远各分几格 */ nu: [number, number, number];
  nt: [number, number, number];
  /** 山墙上的檐板。不要就不写 */ barge?: {
    face: number;
    out: number;
    drop: number;
    wide: number;
    tall: number;
    bends: [number, number];
    seed: number;
  };
  /** 脊木两头缩进多少 */ tuck?: number;
};
/** 双坡屋顶：两面坡、屋脊、檐板。屋脊沿着 z */
export const gabled = (c: Cover, o: Gabled) => {
  const { g, seed } = o,
    right = gable(g, 1),
    left = gable(g, -1),
    ridge = right.y(0),
    base = o.base ?? LOOKS,
    lean = o.lean ?? g.pitch,
    line = [vec(0, right.y(0, g.front), g.front), vec(0, ridge, 0), vec(0, right.y(0, g.back), g.back)],
    on = { size: c.size, base, form: c.form, messy: c.messy };
  return {
    right,
    left,
    ridge,
    puts: (c.form
      ? [
          ...tileOver(right, { ...on, seed: seed + 1 }),
          ...tileOver(left, { ...on, seed: seed + (o.left ?? 31) }),
          ...capOver(line, { size: c.size, seed: seed + 3, base, pitch: lean, form: c.form }),
        ]
      : []) as Put[],
    *body(l: Lump, detail: Detail): Generator<void, void> {
      const into = l.solid,
        far = detail === 2;
      yield* into.within("roof", function* () {
        for (const s of [right, left])
          deck(into, s, {
            ...deckOf(c, detail),
            thick: o.board ?? 0.035,
            wood: o.wood,
            nu: o.nu[detail],
            nt: o.nt[detail],
          });
        const tuck = o.tuck ?? 0.01;
        /* 筒瓦拱得高，脊瓦底下一道道空当，垫一条灰泥色的料堵上 */
        if (c.form === "pan" && !far)
          timber(
            into,
            [
              vec(0, right.y(0, g.back) + c.size * 0.16, g.back + 0.02),
              vec(0, ridge + c.size * 0.16, 0),
              vec(0, right.y(0, g.front) + c.size * 0.16, g.front - 0.02),
            ],
            {
              wide: c.size * 1.25,
              tall: c.size * 0.42,
              bevel: c.size * 0.12,
              colours: { base: c.colour, light: c.colour, shade: c.colour },
              seed: 3,
              open: () => 0.6,
            },
          );
        if (c.form)
          ridgeEnds(into, {
            y: ridge + g.sag,
            front: g.front - tuck,
            back: g.back + tuck,
            pitch: lean,
            tile: c.colour,
            size: c.size,
            wood: o.wood,
            seed: seed + 90,
            detail,
            form: c.form,
          });
        else {
          yield* grown(l, c, [right, left], g, o, detail);
          /* 草底下露头的脊木，堵住檐板碰头那里的空当 */
          timber(into, [vec(0, ridge - 0.045, g.back - 0.006), vec(0, ridge - 0.045, g.front + 0.006)], {
            wide: 0.085,
            tall: 0.1,
            bevel: far ? 0 : undefined,
            colours: o.wood,
            seed: seed + 91,
          });
        }
        if (o.barge && !far) {
          const b = o.barge;
          barge(into, {
            sides: [right, left],
            face: b.face,
            out: b.out,
            drop: b.drop,
            wide: b.wide,
            tall: b.tall,
            wood: o.wood,
            seed: b.seed,
            bends: b.bends[detail ? 1 : 0],
          });
        }
      });
    },
  };
};
/** 两面坡上的草：茅草要草辫压脊、草卷包边；草皮在脊上合拢 */
function* grown(
  l: Lump,
  c: Cover,
  sides: [Skin, Skin],
  g: Gable,
  o: Gabled,
  detail: Detail,
): Generator<void, void> {
  const far = detail === 2,
    into = l.solid,
    ridge = sides[0].at(0.5, 1).y,
    long = g.front - g.back;
  if (c.kind === "turf") {
    for (const [k, skin] of sides.entries()) {
      yield* turfing(l, { ...c, skin, seed: o.seed * 2 + k, detail });
      yield;
    }
    return;
  }
  /* 屋脊两头翘、中间塌的，草顶也跟着 */
  yield;
  const { thick } = c;
  for (const [k, skin] of sides.entries()) {
    const raised: Skin = {
        closed: false,
        at: (u, t) => {
          const p = skin.at(u, t);
          p.y += (thick * 0.9) / Math.cos(g.pitch);
          return p;
        },
      },
      /* 很大的草顶，一绺也跟着宽一点，不然光草就上万个面 */
      locks = Math.min(36, Math.max(3, Math.round(long * (far ? 6 : detail ? 13 : 22)))),
      layer = {
        ragged: 0.006 + 0.01 * c.messy,
        tooth: 0.005,
        colour: c.colour,
        locks,
        detail,
        rows: far ? 2 : detail ? 4 : 5,
      };
    yield* thatching(into, {
      ...layer,
      skin,
      from: 0,
      to: 0.8,
      thick,
      thin: 0.72,
      seed: o.seed + 11 + k * 7,
      under: true,
    });
    yield;
    yield* thatching(into, {
      ...layer,
      skin: raised,
      from: 0.44,
      to: 1,
      thick: thick * 0.62,
      thin: 0.6,
      seed: o.seed + 23 + k * 7,
    });
    yield;
    /* 侧边：一圈厚厚的草卷，顺着坡包住剪口。靠近屋脊的一截再厚一点，够得着上面那一层，中间才不露一道黑缝 */
    for (const e of [0.012, 0.988])
      limb(
        {
          path: Array.from({ length: far ? 4 : 8 }, (_, i) => {
            const p = skin.at(e, 1 - (i / (far ? 3 : 7)) * 1.02);
            return p.add(vec(0, thick * 0.6, 0));
          }),
          radius: (t) =>
            thick *
            (0.66 + 0.12 * Math.sin(t * Math.PI) + 0.2 * smooth(0.5, 0.12, t)) *
            Math.sqrt(1 - 0.85 * smooth(0.88, 1, t) ** 2),
          around: [10, 7, 5][detail],
          rows: [20, 10, 3][detail],
          cap: true,
          colours: ropeInk(c.colour),
          stuff: "straw",
          seed: o.seed + 9 + k,
        },
        into,
      );
  }
  const y = thick * 0.72 + 0.042,
    end = (z: number, down: number) => vec(0, sides[0].at(z > 0 ? 0 : 1, 1).y + y - down, z);
  braid(
    into,
    [
      end(g.back - 0.045, 0.02),
      end(g.back * 0.6, 0),
      vec(0, ridge + y, 0),
      end(g.front * 0.6, 0),
      end(g.front + 0.045, 0.02),
    ],
    { thick: 0.075, colour: c.colour, seed: o.seed + 5, detail, twists: Math.max(4, Math.round(long * 6.5)) },
  );
}

/* ---------- 一圈都有檐的顶 ---------- */
export type Domed = {
  skin: Skin;
  seed: number;
  base?: number;
  board?: number;
  wood: WoodInk;
  nu: [number, number, number];
  nt: [number, number, number];
  /** 顶上那条短屋脊的半长；圆锥、尖顶没有 */ ridge?: number;
  /** 圆顶收口扣一只陶盖 */ hat?: boolean;
  /** 方尖顶的四条垂脊：从坡面哪里开始 */ ribs?: { from: number; curl?: number; thick?: number };
};
/** 圆锥、方锥、蘑菇顶 */
export const domed = (c: Cover, o: Domed) => {
  const { skin, seed } = o,
    base = o.base ?? LOOKS,
    crest = skin.at(0, 0.999).y;
  return {
    /** 铺好以后最高到哪 */ top: crest + c.rise,
    puts: (c.form
      ? tileOver(skin, { size: c.size, seed, base, lid: o.hat, form: c.form, messy: c.messy })
      : []) as Put[],
    *body(l: Lump, detail: Detail): Generator<void, void> {
      const into = l.solid,
        far = detail === 2;
      yield* into.within("roof", function* () {
        deck(into, skin, {
          ...deckOf(c, detail),
          thick: o.board ?? 0.03,
          wood: o.wood,
          nu: o.nu[detail],
          nt: o.nt[detail],
        });
        if (c.form) {
          if (o.hat) lid(into, skin, { size: c.size, colour: c.colour, wood: o.wood, detail, form: c.form });
          if (o.ribs)
            ribs(into, skin, {
              from: o.ribs.from,
              thick: o.ribs.thick ?? c.unit * (c.form === "pan" ? 0.24 : 0.17),
              colour: c.colour,
              cool: c.cool,
              curl: o.ribs.curl,
              detail,
            });
          return;
        }
        yield;
        if (c.kind === "turf") {
          yield* turfing(l, { ...c, skin, seed, detail });
          return;
        }
        const { thick } = c,
          around = Array.from({ length: 24 }, (_, i) => skin.at(i / 24, 0)).reduce(
            (s, p, i, all) => s + p.distanceTo(all[(i + 1) % all.length]),
            0,
          ),
          locks = Math.max(8, Math.round(around * (far ? 4 : detail ? 9 : 17))),
          layer = {
            ragged: 0.008 + 0.01 * c.messy,
            colour: c.colour,
            locks,
            detail,
            rows: far ? 3 : detail ? 5 : 6,
          };
        yield* thatching(into, {
          ...layer,
          skin,
          from: 0,
          to: 0.8,
          thick,
          thin: 0.6,
          seed: seed + 11,
          under: true,
        });
        yield;
        yield* thatching(into, {
          ...layer,
          skin: lifted(skin, thick),
          from: 0.38,
          to: 0.995,
          thick: thick * 0.52,
          thin: 0.6,
          seed: seed + 23,
          ragged: layer.ragged * 1.8,
        });
        yield;
        if (o.ridge && o.ridge > 0.08) {
          const y = crest + thick * 0.72 + 0.05,
            e = o.ridge + 0.05;
          braid(
            into,
            [
              vec(-e, y - 0.045, 0),
              vec(-o.ridge * 0.6, y, 0),
              vec(0, y - 0.006, 0),
              vec(o.ridge * 0.6, y, 0),
              vec(e, y - 0.045, 0),
            ],
            {
              thick: 0.075,
              colour: c.colour,
              seed: seed + 5,
              detail,
              twists: Math.max(4, Math.round(e * 13)),
            },
          );
        } else
          /* 尖顶：草梢扎成一束，箍一道草绳 */
          limb(
            {
              path: [
                vec(0, crest - 0.02, 0),
                vec(0, crest + thick * 0.55, 0),
                vec(0, crest + thick * 0.95 + 0.03, 0),
              ],
              radius: (t) => thick * (0.95 - 0.5 * smooth(0, 0.55, t) + 0.12 * smooth(0.6, 1, t)),
              around: far ? 6 : 12,
              rows: far ? 3 : 7,
              cap: true,
              colours: ropeInk(c.colour),
              stuff: "straw",
              seed: seed + 7,
            },
            into,
          );
      });
    },
  };
};
/** 坡面整个抬高一层，越到顶上越薄 */
const lifted = (skin: Skin, thick: number): Skin => ({
  closed: true,
  at: (u, t) => {
    const p = skin.at(u, t),
      e = 0.004,
      U = skin.at(u + e, Math.min(0.985, t)).sub(skin.at(u - e, Math.min(0.985, t))),
      V = skin.at(u, Math.min(0.999, t + e)).sub(skin.at(u, Math.max(0, t - e)));
    return p.addScaledVector(U.cross(V).normalize(), thick * 0.6 * smooth(1, 0.8, t) + thick * 0.4);
  },
});
/** 塔尖、宝顶往上抬多少，才立在铺好的顶上 */
export const spireAt = (c: Cover, y: number) =>
  y + (c.form ? 0 : c.kind === "straw" ? c.thick * 0.9 : c.thick * 0.8);
/** 短屋脊：不是正方的尖顶，顶上一条瓦色的料 */
export const crown = (into: Solid, c: Cover, half: number, y: number, seed: number) =>
  timber(into, [vec(-half, y, 0), vec(half, y, 0)], {
    wide: c.size * 0.36,
    tall: c.size * 0.4,
    bevel: c.size * 0.1,
    colours: { base: c.colour, light: hex(blend(ink(c.colour), ink("#fff2e0"), 0.32)), shade: c.colour },
    seed,
  });
