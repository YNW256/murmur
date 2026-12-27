import * as T from "three";
import { BLOOM, blend, dice, ink as dye, smooth, type V3 } from "../../engine/kit/clay";
import { num, str, type PoolLook } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { spread, straw } from "./fields";
import { blade, facing, SHAPES } from "./blade";
import { inkKnobs, inkOf } from "./common";
import { banks } from "../water/shore";
import { RIM } from "../../engine/water/basin";

/** 田里的水：浅浅一层，清、静，主要是映天 */
const water = (shallow: string, deep: string): PoolLook => ({
  shallow,
  deep,
  line: "#dcefe8",
  clear: 0.4,
  ripple: 0.3,
  foam: 0.2,
  mirror: 0.45,
  blur: 0.5,
  layer: 0.5,
  ice: 1,
  crack: 0.4,
});
/** 稻田：浅水里一行行稻子，刚插的秧一小撮一小撮，长大了连成一片，熟了穗子沉甸甸地垂下来 */
const base = spread({
  id: "rice-field",
  name: "稻田",
  mood: ["farm", "east", "valley", "village"],
  each: 1,
  rowed: true,
  level: true,
  plain: 3,
  styles: [
    { name: "刚插的秧", values: { high: 0.2, dense: 0.5, ripe: 0, pitch: 1.15 }, wild: 2 },
    { name: "熟了的", values: { ripe: 1, high: 0.46 }, wild: 2.5 },
  ],
  habit: {
    give: 1.6,
    hz: 2,
    hush: 0.1,
    rustle: 0.9,
    soft: true,
    crop: true,
    stem: { most: 0.6, arc: 0.6, head: 0.5 },
  },
  rows: { pitch: 0.2, hop: 0.19, fat: 0.36 },
  knobs: [
    slider("high", "多高", 0.12, 0.8, 0.38, { step: 0.02, u: "米", roam: [0.32, 0.46] }),
    slider("dense", "多密", 0.3, 1.8, 1, { step: 0.1, u: "倍", d: 1, roam: [0.8, 1.1] }),
    slider("open", "张得多开", 0, 1, 0.45, { roam: [0.3, 0.65] }),
    slider("ripe", "熟了几成", 0, 1, 0.3, { roam: [0, 0.6] }),
    slider("ear", "稻穗多大", 0.5, 1.7, 1, { u: "倍", roam: [0.85, 1.2] }),
    slider("wet", "水深", 0.04, 0.2, 0.08, { step: 0.01, u: "米" }),
    { t: "col", key: "gold", name: "熟的稻穗", at: "#f2cb66", roam: ["#f2cb66", "#ecbb5c", "#f7da86"] },
    { t: "col", zone: "water", key: "shallow", name: "浅处", at: "#b6d9cd" },
    { t: "col", zone: "water", key: "blue", name: "深处", at: "#7fb4a8" },
    ...inkKnobs({ deep: "#4d934f", main: "#84bd55", light: "#c6e077" }, [
      { deep: "#468f5c", main: "#74b566", light: "#b4d986" },
      { deep: "#639a4c", main: "#a0c656", light: "#dbe97e" },
    ]),
  ],
  plant(into, v, at, detail, seed) {
    const r = dice(seed * 31 + 13),
      far = detail === 2,
      ripe = num(v, "ripe"),
      gold = dye(str(v, "gold")),
      green = inkOf(v),
      k0 = smooth(0.35, 1, ripe) * 0.72,
      [deep, main, light] = [green.deep, green.main, green.light].map((c) =>
        blend(dye(c), blend(gold, dye("#cfae58"), 0.4), k0),
      ),
      H = num(v, "high") * r.of(0.86, 1.08),
      open = num(v, "open"),
      n = far ? 3 : 4,
      a0 = r() * 6.28,
      luck = r(),
      /* 一撮从一点出来：几株往中间收，脚下挤在一起 */
      foot = at.clone().multiplyScalar(0.6).setY(-0.01);
    for (let k = 0; k < n; k++) {
      const a = a0 + k * 2.39996,
        out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        lean = open * (0.12 + 0.6 * Math.sqrt(k / n)) + r.of(-0.05, 0.05),
        along = out.clone().multiplyScalar(Math.sin(lean)).setY(Math.cos(lean)),
        lit = r.of(0.25, 0.85);
      blade(
        into,
        {
          outline: SHAPES.ribbon,
          length: 1,
          half: [0.075, 0.08, 0.1][detail] * (0.38 / Math.max(0.2, H)) ** 0.5,
          rise: -0.42 * open - 0.16,
          curl: 0.03,
          cup: 0.1,
          rows: detail ? 0 : 4,
          crowd: 2.4,
          fold: 0.03,
        },
        { root: blend(deep, main, 0.3), tip: blend(main, light, lit) },
        facing(
          foot,
          along,
          out.clone().multiplyScalar(-Math.cos(lean)).setY(Math.sin(lean)),
          H * r.of(0.82, 1.1),
        ),
        {
          hub: foot,
          puff: new T.Vector3(out.x * 0.4, 0.95, out.z * 0.4).normalize(),
          own: 0.18,
          soft: true,
          sway: 1.1,
          luck,
        },
      );
    }
    /* 稻穗：一根弯弯的线，挂着一串谷粒，越熟垂得越低 */
    if (ripe < 0.25) return;
    const ears = far || detail ? 1 : 2,
      L = 0.13 * num(v, "ear");
    for (let k = 0; k < ears; k++) {
      const a = a0 + 0.8 + k * 2.8,
        out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        neck = foot
          .clone()
          .addScaledVector(out, H * 0.2 * open)
          .setY(H * r.of(0.9, 1.04)),
        bend = 0.5 + 1.5 * ripe,
        spot = (t: number) => {
          const b = bend * t;
          return neck
            .clone()
            .addScaledVector(out, (L * (1 - Math.cos(b))) / bend + L * 0.24 * t)
            .add(new T.Vector3(0, (L * Math.sin(b)) / bend - L * 0.24 * ripe * t * t, 0));
        },
        hub: V3 = [neck.x, neck.y, neck.z],
        colour = blend(dye("#b9d06a"), gold, smooth(0.25, 0.85, ripe)),
        pale = blend(colour, dye("#fff2bd"), 0.45),
        shade = blend(colour, dye("#c08a3e"), 0.4),
        side = new T.Vector3(-out.z, 0, out.x),
        put = (p: T.Vector3, c: T.Color) =>
          into.put(
            { p: [p.x, p.y, p.z], n: [out.x * 0.3, 0.95, out.z * 0.3], ink: c, side: BLOOM },
            hub,
            1.2,
            0.5,
            luck,
          );
      /* 秆子到穗颈：脚钉在泥里 */
      straw(into, {
        from: foot,
        to: neck,
        fat: 0.0045,
        low: deep,
        high: main,
        luck,
        sway: 1.2,
      });
      const grains = far ? 2 : detail ? 5 : 4;
      for (let j = 0; j < grains; j++) {
        const t = (j + 0.3) / grains,
          p = spot(t),
          go = spot(Math.min(1, t + 0.1))
            .sub(spot(Math.max(0, t - 0.02)))
            .normalize(),
          s = (j % 2 ? 1 : -1) * (far ? 0.4 : 1),
          G = L * (far ? 0.62 : detail ? 0.34 : 0.26),
          W = G * (far ? 0.2 : detail ? 0.27 : 0.32),
          d = go
            .clone()
            .addScaledVector(side, 0.42 * s)
            .normalize(),
          x = new T.Vector3()
            .crossVectors(d, new T.Vector3(0, 1, 0))
            .normalize()
            .multiplyScalar(W),
          up = new T.Vector3().crossVectors(x, d).normalize(),
          root = p.clone().addScaledVector(side, W * 0.5 * s),
          mid = root.clone().addScaledVector(d, G * 0.45),
          ridge = put(mid.clone().addScaledVector(up, W * 0.8), pale),
          q = [
            put(root, shade),
            put(mid.clone().add(x), colour),
            put(root.clone().addScaledVector(d, G), blend(colour, pale, 0.5)),
            put(mid.clone().sub(x), colour),
          ];
        for (let h = 0; h < 4; h++) into.tri(ridge, q[h], q[(h + 1) % 4]);
      }
    }
  },
  /* 底下灌一层浅水。秧脚的地方在水里，四周露一圈田埂的湿土 */
  after(laid, v, seed, world, lot) {
    /* 地块外沿那一圈没有水：压着边画的，水和稻子都往里收。铺满的那块地本来就收过了 */
    const edge = lot ? undefined : world.edge,
      room = (x: number, z: number) => (edge ? edge(x, z) - RIM - 0.05 : 9),
      wet = laid.feet.flatMap((f) => {
        const r = Math.min(f.rx, room(f.x, f.z));
        return r > 0.06 ? [{ x: f.x, z: f.z, r }] : [];
      }),
      beads = wet.length ? wet : laid.feet.slice(0, 1).map((f) => ({ x: f.x, z: f.z, r: 0.08 })),
      /* 水收进去了，水外面的稻子也不要 */
      puts = laid.puts.filter(
        ({ m: { elements: e } }) =>
          lot || beads.some((b) => Math.hypot(b.x - e[12], b.z - e[14]) < b.r - 0.02),
      );
    const feet = beads.map(({ x, z, r }) => ({
      x,
      z,
      rx: r + 0.015,
      rz: r + 0.015,
      bare: 0.04,
      low: 0.6,
      firm: true,
      dark: 0,
    }));
    return {
      ...laid,
      puts: puts.length ? puts : laid.puts.slice(0, 1),
      feet,
      pools: [
        {
          beads,
          ...(lot
            ? { shore: lot.rims(0.02, 0.05).map((l) => l.at.map((p): [number, number] => [p.x, p.z])) }
            : {}),
          flow: 0,
          deep: num(v, "wet"),
          low: 0.018,
          ragged: 0.03,
          look: water(str(v, "shallow"), str(v, "blue")),
          seed,
        },
      ],
    };
  },
});
export const riceField: typeof base = { ...base, sown: { ...banks, many: 0.6 } };

export default riceField;
