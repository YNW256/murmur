import * as T from "three";
import { dice, lump, place, type Dice } from "../../engine/kit/clay";
import { carve, type Cut } from "../../engine/kit/stone";
import { num, on, type Asset, type Block, type Foot, type Put, type Values } from "../../engine/things/types";
import { MOSS } from "./herbs";
import { moss } from "./moss";
import { askew, hew, hull, moved, ring, rockInkOf, rockInks, rockLook, shave, slabBlock } from "./rock";

const LONE = 9,
  GATES = 4,
  FALLEN = 3,
  UP = new T.Vector3(0, 1, 0);
/** 一块立着的扁石头：宽面朝着圈里，上面收一点。flat 是顶上削平，好架横梁 */
const slabOf = (v: Values, h: number, r: Dice, chips: number, seed: number, flat = false) =>
  hull({
    size: [
      0.155 * num(v, "thick") * r.of(0.88, 1.14),
      flat ? h * 1.09 : h,
      0.1 * num(v, "thick") * r.of(0.9, 1.12),
    ],
    profile: (t) => Math.max(0, 1 - Math.max(0, t) ** (flat ? 6 : 4.4)) ** 0.5 * (1 - 0.1 * Math.max(0, t)),
    cuts: 24,
    uneven: 0.5,
    chips,
    chip: 0.8,
    deep: 0.12,
    seed,
  });
/** 顶上再削一刀：架横梁的削平，别的斜着断开 */
const topped = (b: ReturnType<typeof hull>, high: number, tip: number, turn: number) => {
  const n = askew(UP, tip, turn),
    cuts: Cut[] = b.faces.map((f) => ({ n: f.n, d: f.n.dot(b.points[f.ring[0]]) }));
  cuts.push({ n, d: high * n.y });
  return carve([1, 3, 1], cuts);
};
/** 圈上每一处站的是什么：一块、和下一处合起来架一道横梁、倒了的。只看种子 */
const planOf = (seed: number, v: Values) => {
  const r = dice(seed * 79 + 3),
    n = num(v, "count"),
    /* 正前方留一个宽一点的口子，好走进去 */
    door = 0.5,
    step = 6.283 / (n + door),
    at = Array.from({ length: n }, (_, k) => Math.PI / 2 + step * (k + (1 + door) / 2)),
    kind: ("lone" | "gate" | "end" | "down")[] = at.map(() => "lone"),
    /* 横梁先架在正后面，再往两边排，隔一处架一道 */
    back = Math.floor((n - 1) / 2) - (r() < 0.45 ? 1 : 0);
  for (let k = 0, left = num(v, "beams"); k < n && left > 0; k++) {
    const i = back + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2;
    if (i < 0 || i + 1 >= n || kind[i] !== "lone" || kind[i + 1] !== "lone") continue;
    kind[i] = "gate";
    kind[i + 1] = "end";
    left--;
  }
  const free = at.map((_, i) => i).filter((i) => kind[i] === "lone");
  for (let k = 0; k < num(v, "down") && free.length; k++)
    kind[free.splice(Math.floor(r() * free.length), 1)[0]] = "down";
  return { at, kind, step };
};

/** 石圈：一圈立着的老石头，后面有两块顶着横梁，中间的草踩得矮矮的 */
export const stoneRing: Asset = {
  id: "stone-ring",
  name: "石圈",
  group: "stone",
  place: "point",
  span: 1.05,
  knobs: [
    { t: "num", key: "count", name: "一圈几块", min: 5, max: 16, step: 1, at: 9, d: 0, roam: [6.6, 10.4] },
    {
      t: "num",
      key: "wide",
      name: "圈多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 0.95,
      u: "米",
      d: 2,
      roam: [0.8, 1.15],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.3,
      max: 1.2,
      step: 0.02,
      at: 0.66,
      u: "米",
      d: 2,
      roam: [0.46, 0.86],
    },
    {
      t: "num",
      key: "thick",
      name: "多粗",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1.1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    { t: "num", key: "beams", name: "架几道横梁", min: 0, max: 5, step: 1, at: 2, d: 0, roam: [-0.4, 3.4] },
    { t: "num", key: "down", name: "倒下几块", min: 0, max: 4, step: 1, at: 1, d: 0, roam: [-0.4, 2.6] },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.35, d: 2, roam: [0.1, 0.8] },
    { t: "tog", key: "heart", name: "中间的平石", at: true, roam: 0.6 },
    ...rockInks(),
  ],
  looks: 7,
  staging: { as: ["hero"], mood: ["ruin", "valley", "wild"], wide: 1.15, most: 1 },
  sown: { many: 0.7, tall: 1.1 },
  pieces: (v) => {
    const key = JSON.stringify(v),
      look = (seed: number, height: number) => rockLook(rockInkOf(v), { height, seed, round: 0.16 });
    return [
      /* 单独站着的 */
      ...Array.from({ length: LONE }, (_, i) => ({
        key: `ring-lone|${i}|${key}`,
        make(detail: 0 | 1 | 2) {
          const l = lump(),
            r = dice(i * 199 + 23),
            h = num(v, "tall") * (i % 4 === 3 ? r.of(0.6, 0.7) : r.of(0.84, 1.08));
          hew(
            topped(
              slabOf(v, h, r, detail === 2 ? 0 : 10, i * 43 + 9),
              h * r.of(0.86, 0.95),
              r.of(0.08, 0.42),
              r() * 6.283,
            ),
            look(i, h),
            l.solid,
          );
          return l;
        },
      })),
      /* 两块立石架一道横梁：做成一整件，坡上横梁才搁得稳 */
      ...Array.from({ length: GATES }, (_, i) => ({
        key: `ring-gate|${i}|${key}`,
        make(detail: 0 | 1 | 2) {
          const l = lump(),
            r = dice(i * 229 + 61),
            { step } = planOf(0, v),
            apart = 2 * num(v, "wide") * Math.sin(step / 2),
            h = num(v, "tall") * 1.02,
            chips = detail === 2 ? 0 : 10,
            wide = 0.155 * num(v, "thick"),
            low = h * 0.96;
          for (const q of [-1, 1])
            hew(
              moved(
                topped(slabOf(v, h, r, chips, i * 37 + q * 5 + 70, true), low, 0.012, r() * 6.283),
                place([(q * apart) / 2, 0, 0], r.of(-0.16, 0.16)),
              ),
              look(i * 7 + q + 30, h),
              l.solid,
            );
          /* 横梁：长长一块，两头各探出去一点，底下是平的 */
          const half: [number, number, number] = [
              apart / 2 + wide * r.of(0.9, 1.15),
              h * 0.115,
              0.1 * num(v, "thick") * 1.12,
            ],
            cuts: Cut[] = [
              { n: new T.Vector3(1, r.of(0.04, 0.2), r.of(-0.2, 0.2)).normalize(), d: 0.97 },
              { n: new T.Vector3(-1, r.of(0.04, 0.2), r.of(-0.2, 0.2)).normalize(), d: 0.97 },
              { n: new T.Vector3(r.of(-0.03, 0.03), 1, r.of(-0.12, 0.12)).normalize(), d: 0.95 },
              { n: new T.Vector3(0, r.of(0.05, 0.16), 1).normalize(), d: 0.96 },
              { n: new T.Vector3(0, r.of(0.05, 0.16), -1).normalize(), d: 0.96 },
            ],
            beam = shave(carve([1, 1, 1], cuts), cuts, [1, 1, 1], chips * 0.9, 0.09, i + 3),
            under = look(i + 60, h * 0.3);
          const laid = moved(
            beam,
            place([r.of(-0.02, 0.02), low + half[1] - 0.004, 0], r.of(-0.05, 0.05), half),
          );
          moss(
            laid,
            {
              cover: 0.27,
              drip: 0.5,
              scallop: 0.9,
              thick: 0.006,
              specks: 0,
              height: low + half[1] * 2,
              heart: [apart * r.of(-0.3, 0.3), low + half[1] * 0.3, 0],
              seed: i + 11,
              detail,
            },
            MOSS,
            l.solid,
          );
          hew(
            laid,
            {
              ...under,
              hideBelow: undefined,
              face: (n, p, luck) => under.face(n, p.clone().setY(p.y - low + 0.05), luck),
              open: () => 1,
            },
            l.solid,
          );
          return l;
        },
      })),
      /* 倒下的：先放平了再上色，朝天的那一面才是亮的 */
      ...Array.from({ length: FALLEN }, (_, i) => ({
        key: `ring-down|${i}|${key}`,
        make(detail: 0 | 1 | 2) {
          const l = lump(),
            r = dice(i * 277 + 13),
            h = num(v, "tall"),
            deep = 0.1 * num(v, "thick"),
            b = topped(
              slabOf(v, h, r, detail === 2 ? 0 : 10, i * 47 + 19),
              h * 0.94,
              r.of(0.2, 0.42),
              r() * 6.283,
            );
          hew(
            moved(b, place([0, deep * 0.42, -h / 2], 0, 1, Math.PI / 2 + r.of(-0.02, 0.03), 0)),
            look(i + 80, deep * 1.6),
            l.solid,
          );
          return l;
        },
      })),
      /* 中间那块平石 */
      {
        key: `ring-heart|${key}`,
        make(detail: 0 | 1 | 2) {
          const l = lump(),
            r = dice(17);
          hew(
            slabBlock({
              outline: ring(8, 0.27, 0.2, 0.14, r),
              height: 0.13,
              slope: 0.2,
              facets: detail === 2 ? 0 : 4,
              worn: detail === 2 ? 0 : 0.008,
              chips: detail === 2 ? 0 : 4,
              deep: 0.06,
              seed: 5,
            }),
            look(5, 0.14),
            l.solid,
          );
          return l;
        },
      },
    ];
  },
  lay(site, v) {
    const r = dice(site.seed * 89 + 7),
      [x, z] = site.points[0],
      s = site.r / 1.05,
      R = num(v, "wide") * s,
      { at, kind, step } = planOf(site.seed, v),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      a = 0.155 * num(v, "thick") * s,
      b = 0.1 * num(v, "thick") * s,
      tall = num(v, "tall") * s,
      lean = num(v, "lean"),
      /* 圈上 t 这个角度、离中心 far 远的地方。角度从自己的 x 往 z 转 */
      spot = (t: number, far: number) => {
        const [px, pz] = [Math.cos(t) * far, Math.sin(t) * far],
          [c, q] = [Math.cos(site.yaw), Math.sin(site.yaw)];
        return { x: x + px * c + pz * q, z: z - px * q + pz * c };
      },
      /* 宽面朝着圆心 */
      facing = (t: number) => site.yaw - t + Math.PI / 2,
      stand = (p: { x: number; z: number }, yaw: number, k = 1) => {
        feet.push({ ...p, rx: a * 0.96 * k, rz: b * 1.02 * k, yaw, bare: 0.085, trim: 0.6, dark: 0.5 });
        blocks.push({ t: "post", ...p, r: Math.max(a, b) * 0.85 * k, top: tall });
      };
    at.forEach((t, k) => {
      const own = dice(site.seed * 131 + k * 29 + 1),
        tint = own.of(0.94, 1.06);
      if (kind[k] === "end") return;
      if (kind[k] === "gate") {
        const p = spot(t + step / 2, R * Math.cos(step / 2)),
          yaw = facing(t + step / 2);
        puts.push({ piece: LONE + Math.floor(own() * GATES), m: place([p.x, 0, p.z], yaw, s), tint });
        for (const q of [0, 1]) stand(spot(t + step * q, R), yaw);
        return;
      }
      const p = spot(t + own.of(-0.05, 0.05), R * own.of(0.96, 1.05)),
        yaw = facing(t) + own.of(-0.2, 0.2),
        piece = Math.floor(own() * LONE);
      if (kind[k] === "down") {
        /* 朝外倒下去的：躺着，小半个陷在土里 */
        const flat = yaw + own.of(-0.3, 0.3),
          mid = spot(t, R + tall * 0.42);
        puts.push({
          piece: LONE + GATES + Math.floor(own() * FALLEN),
          m: place([mid.x, 0, mid.z], flat, s, 0, own.of(-0.1, 0.1)),
          tint,
          lie: true,
        });
        feet.push({ ...mid, rx: a * 0.95, rz: tall * 0.45, yaw: flat, bare: 0.075, trim: 0.6, dark: 0.5 });
        blocks.push({ t: "slab", ...mid, rx: a, rz: tall * 0.46, yaw: flat, top: b * 1.5 });
        return;
      }
      puts.push({
        piece,
        m: place(
          [p.x, 0, p.z],
          yaw,
          s * own.of(0.94, 1.06),
          own.of(-0.24, 0.2) * lean,
          own.of(-0.26, 0.26) * lean,
        ),
        tint,
      });
      stand(p, yaw);
    });
    if (on(v, "heart")) {
      const yaw = site.yaw + r.of(-0.4, 0.4);
      puts.push({
        piece: LONE + GATES + FALLEN,
        m: place([x, 0, z], yaw, s),
        lie: true,
        tint: r.of(0.97, 1.04),
      });
      feet.push({ x, z, rx: 0.25 * s, rz: 0.185 * s, yaw, bare: 0.07, trim: 0.5, dark: 0.4 });
      blocks.push({ t: "slab", x, z, rx: 0.26 * s, rz: 0.19 * s, yaw, top: 0.13 * s });
    }
    /* 圈里的草常有人踩，矮一截 */
    feet.push({ x, z, rx: R * 0.86, rz: R * 0.86, clear: 0, trim: 0.5 });
    return { puts, feet, blocks };
  },
};

export default stoneRing;
