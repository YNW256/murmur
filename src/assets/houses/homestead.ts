import * as T from "three";
import { lump, smooth, type Lump } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { stoop } from "./bits";
import { backing, bedded, boxed, plinthed, type Wall } from "./clad";
import type { Build } from "./common";
import type { Cover } from "./cover";
import { glaze, holesOf, type Fit, type Pane } from "./fit";
import { lodge } from "./lodge";
import { door, doorHole, SURROUND, type DoorKind } from "./openings";
import { flat } from "./slab";
import type { Hole } from "./clad";
import { doorInk, plinth, SIDES, wallShade } from "./wall";

/** 一扇门开在第几面墙（前、右、后、左）、正中在哪、多大 */
export type Gate = { side: number; x: number; wide: number; tall: number; kind: DoorKind };
type Home = {
  w: number;
  d: number;
  tall: number;
  pitch: number;
  over?: number;
  front?: number;
  flare?: number;
  sag?: number;
  skin: Wall;
  cover: Cover;
  fit: Fit;
  wood: WoodInk;
  foot: number;
  seed: number;
  /** 瓦在零件表里从第几号开始 */ base?: number;
  gate?: Gate;
  panes: Pane[];
  /** 墙上别的洞（大门洞、橱窗）：那里不砌 */ holes?: Hole[][];
};
/**
 * 一座双坡房子的全套：底墙、墙皮、石墙脚、屋顶、一扇门、一圈窗。山墙朝前（+z）。
 * 门脸在长边的（店铺、马厩），照样这么盖，门窗开在右边那面，最后用 quarter 转过来
 */
export const homestead = (o: Home) => {
  const { w: W, d: D, tall: H, skin, fit, wood, foot, seed, gate } = o,
    hall = lodge({
      w: W,
      d: D,
      tall: H,
      pitch: o.pitch,
      over: o.over,
      front: o.front,
      flare: o.flare ?? 0.12,
      sag: o.sag,
      cover: o.cover,
      wood,
      seed,
      base: o.base,
    }),
    walls = SIDES(W, D),
    depth = [D, W, D, W];
  return {
    ...hall,
    walls: walls.map((s) => s.wrap),
    /** 坡面（连瓦）在离屋脊 x 远的地方多高 */ slope: (x: number) => hall.right.y(x) + o.cover.rise,
    *body(l: Lump, detail: Detail): Generator<void, void> {
      const into = l.solid,
        shade = wallShade(H),
        belly = (y: number) => 0.011 * Math.sin(Math.PI * Math.min(1, Math.max(0, y / H))),
        holes = holesOf(fit, o.panes);
      o.holes?.forEach((h, k) => holes[k].push(...h));
      if (gate) holes[gate.side].push(doorHole(gate.x, gate, gate.kind, !!fit.stone));
      into.zone = "wall";
      hall.walls(into, detail, backing(skin, H, detail));
      yield* boxed(into, skin, {
        w: W,
        d: D,
        y0: foot > 0.04 ? foot - 0.004 : -0.04,
        foot: Math.max(0, foot - 0.02),
        top: hall.under,
        eave: H,
        holes,
        seed,
        detail,
        open: (y) => shade(y),
        bulge: belly,
      });
      if (plinthed(skin))
        plinth(into, {
          w: W,
          d: D,
          top: foot,
          side: gate?.side,
          gap: gate && [gate.x - gate.wide / 2 - 0.04, gate.x + gate.wide / 2 + 0.04],
          colours: skin.stone,
          bed: bedded(skin),
          seed,
          detail,
        });
      yield;
      yield* hall.roof(l, detail);
      yield;
      if (gate) {
        const yaw = (gate.side * Math.PI) / 2,
          at = depth[gate.side] / 2,
          c = Math.cos(yaw),
          s = Math.sin(yaw),
          put = (out: number) => [s * out + c * gate.x, 0, c * out - s * gate.x] as [number, number, number];
        door(into, {
          wrap: flat(put(at + (fit.deep ?? 0.008)), yaw),
          kind: gate.kind,
          wide: gate.wide,
          tall: gate.tall,
          wood: fit.paint ?? doorInk(wood.base),
          stone: fit.stone,
          frame: wood,
          deep: fit.deep,
          seed: seed + 5,
          detail,
          open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
        });
        const one = lump();
        stoop(one.solid, gate.x, 0, gate.wide, skin.stone, seed, detail);
        into.add(one.solid, new T.Matrix4().makeRotationY(yaw).setPosition(s * at, 0, c * at));
      }
      glaze(l, fit, o.panes, { wood, detail, seed });
    },
  };
};
/** 门洞占的那一段，墙脚小草让开 */
export const gateGap = (g: Gate, w: number, d: number) => {
  const yaw = (g.side * Math.PI) / 2,
    at = [d, w, d, w][g.side] / 2;
  return {
    x: Math.sin(yaw) * at + Math.cos(yaw) * g.x,
    z: Math.cos(yaw) * at - Math.sin(yaw) * g.x,
    r: g.wide / 2 + SURROUND + 0.03,
  };
};

const TURN = new T.Matrix4().makeRotationY(-Math.PI / 2);
/** 整座转四分之一圈：右边那面墙（+x）变成门脸（+z） */
export const quarter = (b: Build): Build => {
  /* 绕竖轴转 -90°：(x, z) → (-z, x) */
  const at = <P extends { x: number; z: number }>(p: P): P => ({ ...p, x: -p.z, z: p.x }),
    yaw = -Math.PI / 2;
  return {
    ...b,
    parts: b.parts.map((p) => ({ ...p, m: TURN.clone().multiply(p.m) })),
    feet: b.feet.map((f) => ({ ...at(f), yaw: (f.yaw ?? 0) + yaw })),
    blocks: b.blocks.map((k) => (k.t === "slab" ? { ...at(k), yaw: k.yaw + yaw } : at(k))),
    lamps: b.lamps.map((l) => ({ ...at(l), ...(l.face === undefined ? {} : { face: l.face + yaw }) })),
    vents: b.vents?.map(at),
    hem: b.hem?.map((h) => ({
      line: h.line.map(([x, z]) => [-z, x] as [number, number]),
      gaps: h.gaps?.map(at),
    })),
    *body(into, detail, leafy) {
      const one = lump();
      const steps = b.body(one.solid, detail, one.leafy);
      if (steps) yield* steps;
      into.add(one.solid, TURN);
      leafy.add(one.leafy, TURN);
    },
  };
};
