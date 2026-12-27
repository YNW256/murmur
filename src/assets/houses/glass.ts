import * as T from "three";
import { dice, ink, Solid, type V3 } from "../../engine/kit/clay";
import { HEARTS, type Form, type PaneNote } from "../../engine/kit/glazing";
import { num, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { middle, type Wrap, type XY } from "./slab";

/**
 * 玻璃的形状。画法全在 engine/material/glass.ts：窗里的帘子、花瓶，外面滑来滑去的反光，都是着色器顺着视线算的，
 * 这里只交代每一块玻璃贴在哪、多大、什么样的窗洞。
 *   windowGlass  房子的窗：看进去是一间屋子
 *   clearGlass   真的透：温室、灯罩、灯室
 */
export type GlassLook = {
  /** 通透，0 到 1 */ clear: number;
  /** 反光，0 到 2 */ shine: number;
  /** 屋里的东西多少，0 到 1 */ inside: number;
};
export const PLAIN: GlassLook = { clear: 0.6, shine: 1, inside: 0.8 };
/** “门窗”那一页里管玻璃的三个数。inside 不写就是没有屋里可看 */
export const glassKnobs = (at: Partial<GlassLook> = PLAIN): Knob[] => {
  const one = (key: string, name: string, max: number, at: number, u?: string): Knob => ({
    t: "num",
    key,
    name,
    zone: "open",
    more: true,
    min: 0,
    max,
    step: 0.05,
    at,
    d: 2,
    ...(u ? { u } : {}),
  });
  return [
    one("glass-clear", "玻璃多透", 1, at.clear ?? PLAIN.clear),
    one("glass-shine", "玻璃反光", 2, at.shine ?? PLAIN.shine, "倍"),
    ...(at.inside === undefined ? [] : [one("glass-inside", "屋里的东西", 1, at.inside)]),
  ];
};
export const glassOf = (v: Values): GlassLook => {
  const of = (k: string, or: number) => (typeof v[k] === "number" ? num(v, k) : or);
  return {
    clear: of("glass-clear", PLAIN.clear),
    shine: of("glass-shine", PLAIN.shine),
    inside: of("glass-inside", PLAIN.inside),
  };
};
/**
 * 有几扇窗夜里没人点灯，五扇里大约一扇。从窗口照出去的那盏灯拿掉，窗自己看看旁边的灯是不是被拿掉了：
 * 灯和窗对得上，哪座房子都不用另外写。返回留下的灯，和拿掉的几盏在哪
 */
export const bedtime = (lamps: Lamp[], look: number): { lamps: Lamp[]; asleep: V3[] } => {
  const panes = lamps.filter((l) => l.face !== undefined),
    r = dice(look * 37 + 11),
    off = new Set(panes.filter((_, i) => i !== look % panes.length && r.at(i) < 0.22));
  return {
    lamps: lamps.filter((l) => !off.has(l)),
    asleep: [...off].map((l) => [l.x, l.y, l.z]),
  };
};
const ASIDE = 0.14;

/** 一片：rim 是凸的、逆时针。at 是玻璃的正中 */
const sheet = (
  into: Solid,
  wrap: Wrap,
  rim: XY[],
  o: { at: XY; out: number; ink: T.Color; note: PaneNote; heart?: V3 },
) => {
  if (rim.length < 3) return;
  const put = ([x, y]: XY) => {
      const f = wrap(x, y),
        p = f.o.addScaledVector(f.N, o.out);
      return into.glaze(
        [p.x, p.y, p.z],
        [f.N.x, f.N.y, f.N.z],
        o.ink,
        [x - o.at[0], y - o.at[1]],
        o.note,
        o.heart,
      );
    },
    hub = put(middle(rim)),
    ids = rim.map(put);
  ids.forEach((a, i) => into.tri(hub, a, ids[(i + 1) % ids.length]));
};
export const windowGlass = (
  into: Solid,
  o: {
    wrap: Wrap;
    /** 可以分几片贴（圆塔上的门） */ rims: XY[][];
    at: XY;
    /** 看得见的那一块半宽、半高：窗框压住的不算 */ half: XY;
    form: Form;
    /** 屋里灯的颜色 */ light: string;
    /** 远处那一级：窗棂不造网格，照这个木头的颜色画在玻璃上 */ bars?: string;
    look?: GlassLook;
    seed: number;
    /** 离墙多远 */ out: number;
  },
) => {
  into.cut();
  const k = o.look ?? PLAIN,
    here = into.asleep && o.wrap(o.at[0], o.at[1]).o,
    dark = here && into.asleep!.some(([x, y, z]) => Math.hypot(here.x - x, here.y - y, here.z - z) < ASIDE),
    note: PaneNote = {
      kind: "room",
      ...k,
      form: o.form,
      half: o.half,
      lit: !dark,
      bars: !!o.bars,
      seed: o.seed,
    },
    light = ink(o.bars ?? o.light);
  for (const rim of o.rims) sheet(into, o.wrap, rim, { at: o.at, out: o.out, ink: light, note });
};
export const clearGlass = (
  into: Solid,
  o: {
    wrap: Wrap;
    rim: XY[];
    /** 玻璃自己的颜色 */ ink: T.Color;
    look: Pick<GlassLook, "clear" | "shine">;
    seed: number;
    out?: number;
    /** 屋里吊着的灯在哪：夜里玻璃上蒙一层暖光，越靠近它越亮 */ bulb?: V3;
  },
) => {
  if (o.rim.length < 3) return;
  into.cut();
  const xs = o.rim.map((p) => p[0]),
    ys = o.rim.map((p) => p[1]),
    [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  sheet(into, o.wrap, o.rim, {
    at: [(x0 + x1) / 2, (y0 + y1) / 2],
    out: o.out ?? 0,
    ink: o.ink,
    heart: o.bulb,
    note: {
      kind: "clear",
      ...o.look,
      inside: (o.bulb ? HEARTS.room : HEARTS.none) / 31,
      half: [(x1 - x0) / 2, (y1 - y0) / 2],
      seed: o.seed,
    },
  });
};
/** 灯罩、灯室顶上的内面：玻璃透了以后，从底下看得见盖子里头，要封上。朝下的一圈 */
export const ceiling = (into: Solid, y: number, r: number, sides: number, spin: number, colour: string) => {
  const c = ink(colour),
    put = (x: number, z: number) =>
      into.put({ p: [x, y, z], n: [0, -1, 0], ink: c, skin: [x, z], open: 0.8 }, "plaster", 5),
    hub = put(0, 0),
    ids = Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2 + spin;
      return put(Math.cos(a) * r, Math.sin(a) * r);
    });
  ids.forEach((a, i) => into.tri(hub, a, ids[(i + 1) % sides]));
};
/** 灯罩上的一块玻璃。corners 是一圈角，heart 是灯芯在哪 */
export const lampGlass = (
  into: Solid,
  corners: T.Vector3[],
  o: {
    heart: T.Vector3;
    /** 罩着什么灯，见 HEARTS */ kind: keyof typeof HEARTS;
    ink: T.Color;
    look?: Pick<GlassLook, "clear" | "shine">;
    /** 灯芯多大：罩子的半宽，米 */ size: number;
    seed: number;
  },
): void => {
  const mid = corners.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / corners.length),
    n = new T.Vector3()
      .crossVectors(corners[1].clone().sub(corners[0]), corners[2].clone().sub(corners[0]))
      .normalize();
  /* 朝着灯芯的，反过来 */
  if (n.dot(mid.clone().sub(o.heart)) < 0) return void lampGlass(into, corners.toReversed(), o);
  const up = new T.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(),
    side = new T.Vector3().crossVectors(up, n),
    at = corners.map((p): XY => {
      const q = p.clone().sub(mid);
      return [q.dot(side), q.dot(up)];
    }),
    high = Math.max(...at.map((p) => Math.abs(p[1]))),
    note: PaneNote = {
      kind: "clear",
      clear: o.look?.clear ?? 0.8,
      shine: o.look?.shine ?? 1,
      inside: HEARTS[o.kind] / 31,
      half: [o.size, high],
      seed: o.seed,
    },
    ids = corners.map((p, i) =>
      into.glaze([p.x, p.y, p.z], [n.x, n.y, n.z], o.ink, at[i], note, [o.heart.x, o.heart.y, o.heart.z]),
    );
  for (let i = 1; i + 1 < ids.length; i++) into.tri(ids[0], ids[i], ids[i + 1]);
};
/** 转出来的玻璃：油灯的罩子。profile 是 [半径, 高]，从下到上 */
export const glassTube = (
  into: Solid,
  profile: XY[],
  around: number,
  o: Omit<Parameters<typeof lampGlass>[2], "size"> & { size?: number; m?: T.Matrix4 },
): void => {
  if (o.m) {
    const one = new Solid();
    glassTube(one, profile, around, { ...o, m: undefined });
    into.add(one, o.m);
    return;
  }
  const low = profile[0][1],
    high = profile[profile.length - 1][1],
    fat = Math.max(...profile.map((p) => p[0])),
    note: PaneNote = {
      kind: "clear",
      clear: o.look?.clear ?? 0.85,
      shine: o.look?.shine ?? 1,
      inside: HEARTS[o.kind] / 31,
      half: [o.size ?? fat, (high - low) / 2],
      seed: o.seed,
    },
    rows = profile.map(([r, y], i) => {
      const a = profile[Math.max(0, i - 1)],
        b = profile[Math.min(profile.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return Array.from({ length: around + 1 }, (_, j) => {
        const q = (j / around) * Math.PI * 2,
          n = new T.Vector3(
            ((b[1] - a[1]) / l) * Math.sin(q),
            -(b[0] - a[0]) / l,
            ((b[1] - a[1]) / l) * Math.cos(q),
          );
        return into.glaze(
          [Math.sin(q) * r, y, Math.cos(q) * r],
          [n.x, n.y, n.z],
          o.ink,
          /* 正对着镜头的那一条算正中，横着的位置由朝向带出来 */ [0, y - (low + high) / 2],
          note,
          [o.heart.x, o.heart.y, o.heart.z],
        );
      });
    });
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j < around; j++)
      into.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
};
