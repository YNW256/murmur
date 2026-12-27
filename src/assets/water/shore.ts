import { dice, place } from "../../engine/kit/clay";
import { chisel, STONE, stoneBlock, stoneLook } from "../../engine/kit/stone";
import { lump } from "../../engine/kit/clay";
import type {
  Foot,
  Knob,
  Piece,
  Pool,
  PoolLook,
  Put,
  Sown,
  Spill,
  Values,
  World,
} from "../../engine/things/types";
import { num, str } from "../../engine/things/types";
import { RIM } from "../../engine/water/basin";
import { mix, type XZ } from "../../engine/water/reach";

/* 溪水、水塘、瀑布共用的：顺一顺笔迹、让草退开、水里岸边的石头、调颜色的滑块 */

/** 岸上的小草：绕着水、也绕着岸边的石头长，低一点，不挡水 */
export const banks: Sown = {
  many: 0.95,
  tall: 1.05,
  wide: 0.14,
  around: (_site, _v, laid) => laid.feet.filter((f) => f.clear !== 0),
};
/** 让草退开：一串圆，里面一根草都不长，外面露一圈湿土 */
export const poolFeet = (
  beads: Pool["beads"],
  bare: number,
  ragged: number,
  world: World,
  spill = false,
): Foot[] =>
  beads.map(({ x, z, r }) => {
    /* 地块外沿那一圈没有水，草也就不用让；从边上流下去的那种除外 */
    const R = Math.min(r + ragged * 0.5, spill ? 9 : Math.max(0.01, (world.edge?.(x, z) ?? 9) - RIM + 0.02));
    return { x, z, rx: R, rz: R, bare, low: 0.74, firm: true, dark: 0 };
  });

/**
 * 水塘压着地块的边：整个往里推，推到四周都有岸。推了还装不下的，再缩小一点。
 * 只把水裁掉的话，岸会是笔直的一刀，草也会从水里长出来。
 * 返回往哪推、缩成几成；(cx, cz) 是缩的时候不动的那一点
 */
export const tuckIn = (beads: Pool["beads"], cx: number, cz: number, world: World) => {
  const out = { dx: 0, dz: 0, k: 1 };
  if (!world.hang || !world.edge) return out;
  const { edge } = world,
    keep = RIM + 0.07,
    e = 0.01;
  for (let n = 0; n < 60; n++) {
    let most = 0.004,
      push: XZ | undefined;
    for (const b of beads) {
      const x = cx + (b.x - cx) * out.k + out.dx,
        z = cz + (b.z - cz) * out.k + out.dz,
        short = keep + b.r * out.k - edge(x, z);
      if (short <= most) continue;
      const gx = edge(x + e, z) - edge(x - e, z),
        gz = edge(x, z + e) - edge(x, z - e),
        l = Math.hypot(gx, gz) || 1;
      most = short;
      push = [(gx / l) * short, (gz / l) * short];
    }
    if (!push) break;
    out.dx += push[0];
    out.dz += push[1];
    /* 推来推去停不下来：太大了 */
    if (n > 12) out.k *= 0.97;
  }
  return out;
};

/** 水从哪流出边沿：沿着沿口取一排点，水帘挂在上面 */
export const spillAt = (
  beads: Pool["beads"],
  world: World,
  look: PoolLook,
  seed: number,
): Spill | undefined => {
  const edge = (x: number, z: number) => world.edge?.(x, z) ?? 9,
    out = (x: number, z: number) => {
      const e = 0.01,
        gx = edge(x - e, z) - edge(x + e, z),
        gz = edge(x, z - e) - edge(x, z + e),
        l = Math.hypot(gx, gz) || 1;
      return { nx: gx / l, nz: gz / l };
    },
    i = beads.findIndex((b) => edge(b.x, b.z) <= 0);
  if (i < 1 || !world.hang) return undefined;
  const [a, b] = [beads[i - 1], beads[i]],
    [p, q] = [edge(a.x, a.z), edge(b.x, b.z)],
    t = p / (p - q || 1),
    [x, z, half] = [mix(a.x, b.x, t), mix(a.z, b.z, t), mix(a.r, b.r, t) * 0.97],
    n = out(x, z),
    rim = Array.from({ length: 13 }, (_, k) => {
      const u = ((k / 12) * 2 - 1) * half;
      let [px, pz] = [x - n.nz * u, z + n.nx * u];
      /* 沿口在四角是弯的：挪几次，落到沿口上 */
      for (let m = 0; m < 4; m++) {
        const d = edge(px, pz),
          o = out(px, pz);
        px += o.nx * d;
        pz += o.nz * d;
      }
      const o = out(px, pz);
      return { x: px, y: world.height(px - o.nx * 0.001, pz - o.nz * 0.001), z: pz, ...o };
    }),
    mid = rim[6],
    steep = (world.height(mid.x - mid.nx * 0.03, mid.z - mid.nz * 0.03) - mid.y) / 0.03;
  return { x: mid.x, z: mid.z, rim, half, long: world.hang * (0.85 + 0.3 * dice(seed)()), steep, look, seed };
};

/** 圆石有几种 */
export const COBBLES = 12;
/** 水里、岸边用的圆石，十二种，各处都用它们。后四种顶是平的：立在水里只露个头，尖顶看着像冰锥 */
export const cobbles = (id: string, tint = STONE): Piece[] =>
  Array.from({ length: COBBLES }, (_, i) => ({
    key: `${id}-cobble|${i}${tint === STONE ? "" : "|" + JSON.stringify(tint)}`,
    make(detail) {
      const l = lump(),
        r = dice(i * 53 + 9);
      /* 摆出来只有拳头到西瓜那么大：按小石头上色，面也少切几刀，不会一颗颗亮晶晶的 */
      chisel(
        stoneBlock({
          size: [0.3 * r.of(0.95, 1.15), 0.33 * r.of(0.85, 1.1), 0.25 * r.of(0.95, 1.1)],
          cuts: detail === 2 ? 14 : 22,
          uneven: 0.36,
          seed: i * 41 + 23,
          sunk: 0.3,
          flatTop: i < 8 ? undefined : 0.24,
          taper: i < 8 ? 0.35 : 0.12,
        }),
        { ...stoneLook(tint, 0.14, 0, i * 41 + 23), hideBelow: 0.06 },
        l.solid,
      );
      return l;
    },
  }));
/**
 * 放一块圆石。size 是半宽，米；foot 是它在水里顶开的一圈。
 * sunk 是脚踩在地面以下多深：立在水里的要够得着河床，又得露出头来
 */
export const cobble = (
  x: number,
  z: number,
  size: number,
  seed: number,
  sunk = 0,
  /** 立在水中间的用平顶的 */ flat = sunk > 0,
): { put: Put; foot: Foot } => {
  const r = dice(seed),
    s = size / 0.3,
    yaw = r() * Math.PI * 2,
    tall = s * r.of(0.85, 1.08),
    /* 岸上的圆石最多埋掉小半截，不然小的就没影了 */
    dug = flat ? sunk : Math.min(sunk, tall * 0.33 * 0.32);
  return {
    put: {
      piece: flat ? 8 + Math.floor(r() * 4) : Math.floor(r() * 8),
      m: place([x, -dug - 0.012, z], yaw, [s, flat ? tall * 0.42 + sunk / 0.3 : tall * 1.08, s]),
      tint: r.of(0.94, 1.08),
      wet: sunk ? "span" : undefined,
      shy: true,
    },
    foot: { x, z, rx: size * 0.95, rz: size * 0.8, yaw, clear: 0, dark: 0.3, shy: true },
  };
};

export const lookOf = (v: Values): PoolLook => ({
  shallow: str(v, "shallow"),
  deep: str(v, "blue"),
  line: str(v, "line"),
  clear: num(v, "clear"),
  ripple: num(v, "ripple"),
  foam: num(v, "foam"),
  mirror: num(v, "mirror"),
  blur: num(v, "blur"),
  layer: num(v, "layer"),
  ice: num(v, "ice"),
  crack: num(v, "crack"),
});
const pct = { zone: "water", t: "num", min: 0, max: 1, step: 0.05, u: "%", k: 100, d: 0 } as const;
/** 水的样子。ice 是天冷时多容易冻上：静水先冻，流着的慢 */
export const lookKnobs = (ice = 1): Knob[] => [
  { ...pct, key: "clear", name: "清澈", at: 0.55 },
  { ...pct, key: "layer", name: "分层", at: 0.8 },
  { ...pct, key: "mirror", name: "倒影", at: 0.6 },
  {
    ...pct,
    key: "ripple",
    name: "水纹",
    at: 0.55,
  },
  { ...pct, key: "foam", name: "白边", at: 0.4, more: true },
  { t: "col", zone: "water", key: "shallow", name: "浅处", at: "#a3d1ca" },
  { t: "col", zone: "water", key: "blue", name: "深处", at: "#62a3a2" },
  { ...pct, key: "blur", name: "倒影柔和", at: 0.5, more: true },
  { ...pct, key: "ice", name: "结冰", at: ice },
  { ...pct, key: "crack", name: "裂纹", at: 0.5, more: true },
  { t: "col", zone: "water", more: true, key: "line", name: "水纹颜色", at: "#cce9e4" },
];
export const bedKnobs = (deep: number, low: number): Knob[] => [
  {
    t: "num",
    zone: "water",
    key: "deep",
    name: "水深",
    min: 0.05,
    max: 0.3,
    step: 0.01,
    at: deep,
    u: "厘米",
    k: 100,
    d: 0,
  },
  {
    t: "num",
    zone: "water",
    more: true,
    key: "low",
    name: "水位",
    min: 0.01,
    max: 0.07,
    step: 0.005,
    at: low,
    u: "厘米",
    k: 100,
    d: 1,
  },
  {
    t: "num",
    zone: "water",
    more: true,
    key: "bare",
    name: "岸边露土",
    min: 0,
    max: 0.2,
    step: 0.01,
    at: 0.02,
    u: "厘米",
    k: 100,
    d: 0,
  },
  {
    t: "num",
    zone: "water",
    more: true,
    key: "ragged",
    name: "岸线起伏",
    min: 0,
    max: 0.06,
    step: 0.005,
    at: 0.02,
    u: "厘米",
    k: 100,
    d: 1,
  },
];
