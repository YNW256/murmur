import * as T from "three";
import { blend, dice, ink, lump, smooth, type Solid } from "../../engine/kit/clay";
import type { StoneInk } from "../../engine/kit/stone";
import { num, on, str, type Detail, type Knob, type Piece, type Values } from "../../engine/things/types";
import { bracket, finial, flag, stoop } from "./bits";
import {
  backing,
  footing,
  plinthed,
  plinthKnob,
  PLASTERY,
  ringed,
  ROUND_WALLS,
  wallKnobs,
  wallOf,
  type WallSpec,
} from "./clad";
import {
  BARE,
  type Build,
  colour,
  count,
  DOOR,
  house,
  lampAt,
  LOOKS,
  metres,
  PLASTER,
  rad,
  ringPlot,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, spireAt, type CoverSpec } from "./cover";
import { battlement, gallery, overhang } from "./crowns";
import { fitKnobs, fitOf, glaze, holeOf, onRing, type Pane } from "./fit";
import { hemRing } from "./hem";
import { around, climb, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { door, doorHole, doorSize } from "./openings";
import { dome, TILE_KINDS } from "./roof";
import { drum, flat, hoop, loft, slab, timber, turned, vec, wooden, type XY } from "./slab";
import { courses, doorInk, ringBed, rubbling, wallShade, woodInk } from "./wall";

type Shell = {
  /** 脚下、檐下的半径 */ low: number;
  high: number;
  tall: number;
  pitch: number;
  over: number;
  /** 顶有多鼓，见 Dome.round */ round?: number;
  /** 檐口从哪一圈往外量：上面挑出一圈小屋时，比塔身粗 */ brim?: number;
};
/** 圆房子共用的一副骨架：往上收的筒，扣一顶尖锥 */
const shell = (s: Shell) => {
  const radius = (y: number) => {
      const t = Math.min(1, Math.max(0, y / s.tall));
      return s.low + (s.high - s.low) * t ** 0.9 + 0.03 * Math.exp(-Math.max(0, y) / 0.14);
    },
    wide = (s.brim ?? s.high) + s.over,
    /* 檐口就在墙高的地方，墙自己继续往上长到碰着屋顶，檐下的木托才露得出来 */
    skin = dome({
      eave: s.tall + 0.02,
      wide,
      deep: wide,
      square: 2,
      rise: wide * Math.tan(s.pitch),
      round: s.round ?? -0.13,
    }),
    under = (r: number) => skin.under(r, 0) - 0.03;
  return { radius, skin, wide, under, crest: under(s.brim ?? s.high) + 0.01, top: skin.at(0, 0.999).y };
};
const barrel = (
  into: Solid,
  radius: (y: number) => number,
  tall: number,
  detail: Detail,
  o: Parameters<typeof loft>[2],
) =>
  loft(
    into,
    (detail === 2 ? [-0.2, 0, tall] : [-0.2, 0, 0.12, 0.3, 0.6, 1].map((t) => (t <= 0 ? t : t * tall))).map(
      (y) => hoop(radius(y), y, detail === 2 ? 16 : 26),
    ),
    o,
  );
/** 圆房子的石墙脚，门口空出来。石头墙一直砌到地里，用不着；别的料才要 */
const drumPlinth = (
  into: Solid,
  o: {
    radius(y: number): number;
    low: number;
    foot: number;
    stone: StoneInk;
    door: { wide: number; tall: number };
    seed: number;
    detail: Detail;
  },
) => {
  const { radius, low, foot, stone, detail } = o;
  if (foot <= 0.04) return;
  if (detail === 2)
    return loft(
      into,
      [0, foot].map((y) => hoop(radius(y) + 0.02, y, 16)),
      { stuff: "stone", ink: () => ink(stone.base) },
    );
  const wrap = drum(radius, Math.PI, low);
  ringBed(into, wrap, { low, foot, door: o.door.wide, stone, detail });
  courses(into, {
    wrap,
    x0: -Math.PI * low,
    x1: Math.PI * low,
    y0: -0.04,
    y1: foot,
    size: 0.145,
    colours: stone,
    seed: o.seed,
    detail,
    lift: 0.026,
    skip: (x, y) => Math.PI * low - Math.abs(x) < o.door.wide / 2 + 0.05 && y < o.door.tall,
    open: (_, y) => 0.6 + 0.4 * smooth(0, 0.16, y),
  });
};
/** 檐下一圈木托 */
const corbels = (
  into: Solid,
  n: number,
  r: number,
  under: (r: number) => number,
  out: number,
  wood: ReturnType<typeof woodInk>,
  seed: number,
) => {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    bracket(
      into,
      [Math.sin(a) * r, under(r + out) - 0.03, Math.cos(a) * r],
      a,
      [0.075, 0.1, out],
      wood,
      seed + i,
    );
  }
};

/** 尖锥顶：大屋顶上瓦自动放大一点 */
const coneTop = (v: Values, spec: CoverSpec, over: number, brim = 0) => {
  const w = num(v, "wide") * (1 - num(v, "narrow")) + (over + brim) * 2;
  return coverOf(v, spec, { w, d: w * 0.8, pitch: rad(v, "pitch") });
};
/** 塔上的窗：a 是转到几度 */
type Eye = { a: number; pane: Pane };
/* ---------- 圆石塔 ---------- */
const TOWER: WallSpec = {
    at: "rubble",
    kinds: ROUND_WALLS,
    tint: { stone: "wall" },
    size: { rock: { min: 0.15, max: 0.36, at: 0.21 } },
  },
  /** 盖着屋顶的那几种塔 */ ROOFED = { key: "top", is: ["cone", "dome", "room"] },
  TOWER_TOP: CoverSpec = { at: "tile", size: 0.27, thick: 0.1, when: ROOFED };
/** 塔顶那圈小屋挑出来多远 */
const ATTIC = 0.12;
const buildTower = (v: Values, look: number): Build => {
  const r = dice(look * 37 + 9),
    H = num(v, "tall"),
    low = num(v, "wide") / 2,
    high = low * (1 - num(v, "narrow")),
    over = num(v, "over"),
    /** 塔顶：尖顶、圆盔、一圈垛口、挑出来的一圈小屋 */ crowned = str(v, "top"),
    attic = crowned === "room",
    teeth = crowned === "teeth",
    /* 挑出来的那圈小屋多高、多粗 */
    loftH = attic ? Math.min(0.4, H * 0.26) : 0,
    brim = attic ? high + ATTIC : high,
    cover = coneTop(v, TOWER_TOP, over, attic ? ATTIC : 0),
    {
      radius,
      skin,
      under,
      crest: tip,
      top,
    } = shell({
      low,
      high,
      tall: H,
      pitch: rad(v, "pitch"),
      over,
      brim,
      round: crowned === "dome" ? 0.82 : undefined,
    }),
    /* 塔身自己砌到哪 */
    crest = teeth ? H : attic ? H - loftH : tip,
    wall = wallOf(v, TOWER),
    fit = fitOf(v, wall),
    { stone, wood } = wall,
    rubbly = wall.kind === "rubble",
    foot = plinthed(wall) ? footing(v, H * 0.5, 0.6) : 0,
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.32, low * 0.72),
      Math.min(0.6, H * 0.6),
      low * 0.84,
    ),
    lift = rubbly ? 0.03 : fit.lift,
    roof = domed(cover, { skin, seed: look + 2, wood, nu: [26, 16, 12], nt: [4, 4, 3] }),
    face = (turn: number) => drum((y) => radius(y) + lift, turn),
    /* 窗户绕着塔往上转，正面那扇总在门的上方 */
    n = num(v, "windows"),
    windows = Array.from({ length: n }, (_, i) => {
      const from = doorH + 0.3,
        to = H - 0.27 - loftH,
        /* 塔太矮，门上面放不下窗，就让到两边去 */
        aside = from > to ? 1.1 : 0;
      return {
        a:
          aside +
          (i || aside ? i * (aside ? 4.1 / Math.max(1, n - 1) : 2.2) + r.of(-0.15, 0.15) : r.of(-0.12, 0.12)),
        y: from > to ? to : i ? from + (to - from) * ((i * 0.62 + 0.2) % 1) : from + (to - from) * 0.62,
      };
    });
  /* 背后：爬山虎，或者靠着柴、木桶 */
  const ivy = on(v, "clutter") && look % 2 === 0,
    turned = look % 2 ? 2.7 : -2.6,
    props: Lean[] = on(v, "clutter")
      ? [
          {
            ...around(radius(0.05) + 0.03, ivy ? 1.75 : turned),
            kind: (["barrel", "wood", "sacks", "ladder", "barrel"] as const)[look],
            wide: low * 0.95,
            tall: H * 0.62,
            slack: radius(0.05) - radius(H * 0.62),
          },
        ]
      : [],
    eyes: Eye[] = windows.map((w, i) => ({
      a: w.a,
      pane: {
        ...onRing(radius, w.a),
        x: 0,
        y: w.y,
        kind: fit.pane ?? "arch",
        size: 0.14,
        seed: look * 4 + i,
        stone: rubbly ? stone : undefined,
        lift: rubbly ? lift : 0.006,
        roomy: high > 0.36,
        box: on(v, "box") ? i : undefined,
      },
    }));
  /* 楼上那圈小屋的窗，朝四面开 */
  const upper = attic
    ? Array.from({ length: Math.max(4, Math.round((brim * 6.28) / 0.62)) }, (_, i) => ({
        a: (i / Math.max(4, Math.round((brim * 6.28) / 0.62))) * Math.PI * 2 + (look % 2 ? 0.2 : -0.15),
        y: H - loftH * 0.46,
      }))
    : [];
  return {
    parts: teeth ? [] : roof.puts,
    feet: [...ringPlot(radius(0) + 0.02, BARE, { z: radius(0) + 0.18, r: doorW * 0.65 }), ...leanFeet(props)],
    blocks: [{ t: "post", x: 0, z: 0, r: radius(0.1), top: H }, ...leanBlocks(props)],
    hem: [hemRing(radius(0) + 0.03, [{ x: 0, z: radius(0), r: doorW / 2 + 0.11 }, ...leanGaps(props)])],
    lamps: [
      ...windows.map((w) => ({ ...w, d: radius(w.y) + 0.08 })),
      ...upper.map((e) => ({ ...e, d: brim + 0.08 })),
    ].map((w) => lampAt(Math.sin(w.a) * w.d, w.y, Math.cos(w.a) * w.d)),
    *body(into, detail, leafy) {
      const l = { solid: into, leafy };
      leanOn(l, props, look, detail);
      yield;
      if (ivy)
        climb(
          l,
          drum((y) => radius(y) + 0.035, turned),
          {
            x: 0,
            wide: low * 1.5,
            tall: H * 0.78,
            seed: look + 2,
            detail,
            avoid: (x, y) =>
              windows.some((w) => {
                const d = Math.atan2(Math.sin(w.a - turned), Math.cos(w.a - turned)) * radius(w.y);
                return Math.abs(x - d) < 0.14 && Math.abs(y - w.y) < 0.17;
              }),
          },
        );
      yield;
      const shade = wallShade(H, 0.6),
        open = (y: number) => shade(y);
      into.zone = "wall";
      barrel(into, radius, crest, detail, {
        ...backing(wall, H, detail),
        open: (p) => shade(p.y),
        lid: true,
      });
      if (!rubbly) {
        yield* ringed(into, wall, {
          radius,
          even: low,
          y0: foot > 0.04 ? foot - 0.004 : -0.04,
          top: crest - 0.01,
          holes: [
            { a: 0, hole: doorHole(0, { wide: doorW, tall: doorH }, fit.door, !!fit.stone) },
            ...eyes.map(({ a, pane }) => ({ a, hole: holeOf(fit, pane) })),
          ],
          seed: look + 11,
          detail,
          open,
        });
        drumPlinth(into, {
          radius,
          low,
          foot,
          stone,
          door: { wide: doorW, tall: doorH },
          seed: look + 12,
          detail,
        });
      } else if (detail < 2) {
        yield* rubbling(into, {
          wrap: drum(radius, 0, low),
          x0: 0,
          x1: Math.PI * 2 * low,
          y0: -0.04,
          y1: crest - 0.01,
          /* 塔很大时石块也跟着大，不然几百块又碎又费 */
          size: Math.max(num(v, "rock"), Math.sqrt((Math.PI * 2 * low * H) / 140)),
          colours: stone,
          joint: wall.joint,
          seed: look + 11,
          detail,
          closed: true,
          skip: (x, y) => {
            const q = x > Math.PI * low ? x - Math.PI * 2 * low : x;
            return Math.abs(q) < doorW / 2 + 0.05 && y < doorH + 0.05;
          },
          open: (_, y) => shade(y),
        });
      }
      if (attic) {
        /* 楼上改用轻的料：石头、砖的塔配木架灰泥，别的照旧 */
        const light = ["rubble", "block", "brick"].includes(wall.kind) ? wallOf(v, TOWER, "timber") : wall,
          fitUp = fitOf(v, light),
          eyesUp: Eye[] = upper.map((e, k) => ({
            a: e.a,
            pane: {
              ...onRing(() => brim, e.a),
              x: 0,
              y: e.y,
              kind: fit.pane ?? "square",
              size: 0.13,
              seed: look + k,
              lift: 0.006,
            },
          })),
          y0 = H - loftH;
        into.zone = "wall";
        loft(
          into,
          [y0, H - loftH * 0.5, tip].map((y) => hoop(brim, y, detail === 2 ? 16 : 28)),
          {
            ...backing(light, H, detail),
            open: (p) => 0.78 + 0.22 * smooth(tip, tip - 0.16, p.y),
            lid: true,
          },
        );
        yield* ringed(into, light, {
          radius: () => brim,
          even: brim,
          y0: y0 + 0.05,
          top: tip - 0.01,
          holes: eyesUp.map(({ a, pane }) => ({ a, hole: holeOf(fitUp, pane) })),
          seed: look + 21,
          detail,
          open: (y) => 0.78 + 0.22 * smooth(tip, tip - 0.16, y),
        });
        overhang(into, { r: high, R: brim, y: y0, wood, seed: look + 60, detail });
        glaze(
          l,
          fitUp,
          eyesUp.map((e) => e.pane),
          { wood, detail: detail === 2 ? 2 : 1, seed: look },
        );
        yield;
      }
      if (teeth) {
        battlement(into, { r: high, y: H, stone, seed: look + 60, detail });
        flag(into, [0, H + 0.08, 0], {
          tall: 0.62,
          wide: 0.34,
          cloth: str(v, "flag"),
          wood,
          seed: look,
          detail,
        });
      } else yield* roof.body(l, detail);
      into.zone = "trim";
      if (detail < 2 && !teeth) {
        corbels(
          into,
          Math.max(6, Math.round((brim * 6.28) / 0.34)),
          brim,
          under,
          Math.min(0.17, over * 0.82),
          wood,
          look + 40,
        );
      }
      yield;
      door(into, {
        wrap: face(0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? woodInk(str(v, "door")),
        stone: fit.stone,
        frame: wood,
        deep: rubbly ? undefined : fit.deep,
        seed: look + 25,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      stoop(into, 0, radius(0) + 0.02, doorW, stone, look, detail);
      glaze(
        l,
        rubbly ? { ...fit, deep: undefined } : fit,
        eyes.map((e) => e.pane),
        { wood, detail, seed: look },
      );
      yield;
      if (!teeth) finial(into, [0, spireAt(cover, top - 0.02), 0], 0.075, "drop", wood, detail);
    },
  };
};
export const tower = house({
  id: "tower",
  name: "圆石塔",
  staging: { as: ["hero", "far"], mood: ["ruin", "wild", "valley"], wide: 0.85 },
  knobs: [
    roams(metres("wide", "多粗", 0.7, 1.8, 1.02, 0.02), [0.86, 1.36]),
    roams(metres("tall", "墙多高", 0.9, 3, 1.5), [1.15, 2.2]),
    {
      t: "num",
      key: "narrow",
      name: "往上收多少",
      min: 0,
      max: 0.4,
      step: 0.01,
      at: 0.16,
      d: 2,
      roam: [0.04, 0.26],
    },
    { ...steep(48, 25, 65), roam: [36, 62], needs: ROOFED } as Knob,
    {
      t: "sel",
      key: "top",
      name: "塔顶",
      at: "cone",
      options: [
        ["cone", "尖顶"],
        ["dome", "圆盔"],
        ["teeth", "垛口"],
        ["room", "挑出小屋"],
      ],
      roam: ["cone", "room", "teeth", "dome", "room", "cone"],
    },
    ...wallKnobs(TOWER),
    plinthKnob(0.6, 0.22),
    ...coverKnobs(TOWER_TOP),
    { ...metres("over", "屋檐伸多远", 0.08, 0.35, 0.2, 0.01), roam: [0.13, 0.28], needs: ROOFED } as Knob,
    roams(count("windows", "几扇窗", 0, 6, 3), [2, 4]),
    ...fitKnobs({ door: "arch", pane: "arch", shutter: false, box: false }),
    CLUTTER,
    colour("wall", "石头", STONE),
    colour("wood", "木头", WOOD),
    colour("door", "门", DOOR),
    {
      ...colour("flag", "旗子", "#d98a6e"),
      needs: { key: "top", is: ["teeth"] },
      roam: ["#d98a6e", "#8fa9b8", "#dcb163"],
    } as Knob,
  ],
  dyes: { wall: "stone", door: "wood" },
  build: buildTower,
  parts: (v) => coverPieces(coneTop(v, TOWER_TOP, num(v, "over"), str(v, "top") === "room" ? ATTIC : 0), 0.6),
});

/* ---------- 风车磨坊 ---------- */
/** 四片帆：木框绷着帆布，每片略微拧一点，转起来才像真的被风推着 */
const wheel = (v: Values, blade: number): Piece => {
  const key = `mill-wheel|${blade}|${["sail", "wood", "spin", "sails", "blades"].map((k) => v[k]).join("|")}`;
  return {
    key,
    /* 风停它就停：转角只跟着风走过的路 */
    spin: -num(v, "spin"),
    make(detail) {
      const l = lump(),
        L = blade,
        wood = woodInk(str(v, "wood")),
        cloth = ink(str(v, "sail")),
        r = dice(5),
        n = Math.round(num(v, "blades")),
        kind = str(v, "sails"),
        /* 片数多了，每片就窄一点，不会叠在一起 */
        slim = Math.min(1, 4.6 / n) * (kind === "plank" ? 0.72 : 1);
      for (let k = 0; k < n; k++) {
        const arm = lump().solid,
          a0 = L * 0.24,
          w0 = L * 0.135 * slim,
          w1 = L * 0.235 * slim,
          sheet = {
            stuff: "plaster" as const,
            face: cloth.clone().multiplyScalar(0.97 + r() * 0.05),
            edge: cloth,
            side: blend(cloth, ink("#b99a78"), 0.5),
            back: true,
            bevel: 0,
            puff: 0.012,
            soft: 0.12,
          },
          at = (y: number) => w0 + ((w1 - w0) * (y - a0)) / (L - a0),
          wrap = flat([0, 0, 0], 0);
        if (detail === 2) {
          slab(arm, wrap, {
            ...sheet,
            rim: [
              [-w0, a0],
              [w0, a0],
              [w1, L],
              [-w1, L],
            ],
            from: -0.01,
            thick: 0.02,
          });
          timber(arm, [vec(0, 0, 0.012), vec(0, L, 0.012)], {
            wide: 0.045,
            tall: 0.03,
            up: vec(0, 0, 1),
            colours: wood,
            seed: k,
          });
        } else {
          /* 帆布分三格，一格一格鼓着 */
          const cut = [a0, a0 + (L - a0) * 0.35, a0 + (L - a0) * 0.68, L];
          if (kind === "plank") {
            /* 实木的帆：三条长板并着 */
            for (let i = 0; i < 3; i++) {
              const q = (t: number, y: number) => -at(y) + 2 * at(y) * t,
                [t0, t1] = [i / 3 + 0.012, (i + 1) / 3 - 0.012];
              slab(arm, wrap, {
                ...wooden(woodInk(str(v, "sail")), r(), 0.4),
                rim: [
                  [q(t0, a0), a0],
                  [q(t1, a0), a0],
                  [q(t1, L), L - (i === 1 ? 0 : 0.012)],
                  [q(t0, L), L - (i === 1 ? 0 : 0.012)],
                ],
                from: -0.007,
                thick: 0.014,
                bevel: 0.003,
                back: true,
                seed: k * 7 + i,
              });
            }
          }
          for (let i = 0; i < (kind === "plank" ? 0 : 3); i++)
            /* 半边帆：只有一侧绷着布，另一侧露着木格 */
            for (const s of kind === "half" ? [1] : [-1, 1]) {
              const [y0, y1] = [cut[i], cut[i + 1]],
                rim: XY[] = [
                  [0, y0],
                  [at(y0), y0],
                  [at(y1), y1],
                  [0, y1],
                ];
              slab(arm, wrap, {
                ...sheet,
                rim: s > 0 ? rim : rim.map(([x, y]): XY => [-x, y]).reverse(),
                from: -0.007,
                thick: 0.012,
                seed: k * 7 + i,
              });
            }
          const bar = (a: XY, b: XY, wide: number, z: number, seed: number) =>
            timber(arm, [vec(a[0], a[1], z), vec(b[0], b[1], z)], {
              wide,
              tall: 0.026,
              up: vec(0, 0, 1),
              colours: wood,
              seed,
            });
          bar([0, 0], [0, L + 0.012], 0.042, 0.014, k * 9 + 1);
          bar([-w0, a0 - 0.01], [-w1, L + 0.01], 0.036, 0.006, k * 9 + 2);
          bar([w0, a0 - 0.01], [w1, L + 0.01], 0.036, 0.006, k * 9 + 3);
          bar([-w0 - 0.017, a0], [w0 + 0.017, a0], 0.036, 0.01, k * 9 + 4);
          bar([-w1 - 0.017, L], [w1 + 0.017, L], 0.038, 0.01, k * 9 + 5);
          for (const y of kind === "half"
            ? [0.15, 0.32, 0.49, 0.66, 0.83].map((t) => a0 + (L - a0) * t)
            : [cut[1], cut[2]])
            bar([-at(y), y], [at(y), y], kind === "plank" ? 0.03 : 0.018, 0.004, k * 9 + 6);
        }
        l.solid.add(
          arm,
          new T.Matrix4()
            .makeRotationZ((k / n) * Math.PI * 2 + Math.PI / 4)
            .multiply(new T.Matrix4().makeRotationY(0.16)),
        );
      }
      /* 轮毂：一大一小两层圆木 */
      const w = wooden(wood, 0.8, 0.4),
        face = blend(w.face, w.edge, 0.3);
      turned(
        l.solid,
        [
          [0.094, -0.07],
          [0.094, 0.036],
          [0.083, 0.048],
          [0.06, 0.05],
          [0.06, 0.07],
          [0.05, 0.08],
          [0, 0.082],
        ],
        detail === 2 ? 6 : 14,
        {
          stuff: "wood",
          crisp: true,
          m: new T.Matrix4().makeRotationX(Math.PI / 2),
          ink: (t) => (t > 0.3 && t < 0.4 ? w.edge : t > 0.45 ? face : w.face),
        },
      );
      return l;
    },
  };
};
const MILL: WallSpec = { at: "plaster", kinds: ROUND_WALLS, tint: { plaster: "wall", stone: "stone" } },
  MILL_TOP: CoverSpec = { at: "tile", size: 0.24, thick: 0.09 };
/** 回廊挑出来多远 */
const STAGE = 0.2;
const buildMill = (v: Values, look: number): Build & { blade: number } => {
  const H = num(v, "tall"),
    low = num(v, "wide") / 2,
    high = low * (1 - num(v, "narrow")),
    over = 0.13,
    cover = coneTop(v, MILL_TOP, over),
    { radius, skin, wide, under, crest, top } = shell({
      low,
      high,
      tall: H,
      pitch: rad(v, "pitch"),
      over,
      round: str(v, "cap") === "dome" ? 0.85 : undefined,
    }),
    wall = wallOf(v, MILL),
    fit = fitOf(v, wall),
    { stone, wood } = wall,
    foot = plinthed(wall) ? footing(v, H * 0.5, 0.6) : 0,
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.32, low * 0.68),
      Math.min(0.56, H * 0.62),
      low * 0.84,
    ),
    roof = domed(cover, { skin, seed: look + 4, wood, nu: [24, 16, 12], nt: [4, 4, 3] }),
    winY = Math.min(H - 0.2, doorH + (on(v, "stage") ? 0.36 : 0.27)),
    /* 腰上的回廊，正好在门头上面 */
    stage = on(v, "stage") ? Math.min(doorH + 0.2, H - 0.34) : 0,
    hub = H + Math.min(0.2, (top - H) * 0.42),
    /* 帆尖离地至少一拃，草才打不着 */
    blade = Math.min(num(v, "blade"), hub - 0.24),
    /* 帆要让开屋檐，也要让开底下越来越粗的墙和门套 */
    z = Math.max(
      wide + 0.09,
      radius(Math.max(0, hub - blade)) + 0.13,
      stage && hub - blade < stage + 0.24 ? radius(stage) + STAGE + 0.07 : 0,
    ),
    aside = doorH + 0.27 > H - 0.2,
    r = dice(look + 90),
    n = num(v, "windows"),
    windows = Array.from({ length: n }, (_, i) =>
      aside
        ? 1.1 + (i * 4.1) / Math.max(1, n - 1)
        : i
          ? (i * Math.PI * 2) / Math.max(2, n) + r.of(-0.2, 0.2)
          : 0,
    ),
    /* 磨坊背后堆着粮袋，旁边再靠一样 */
    turned = look % 2 ? 2.55 : -2.6,
    props: Lean[] = on(v, "clutter")
      ? [
          { ...around(radius(0.05) + 0.035, turned), kind: "sacks", wide: low * 0.8 },
          {
            ...around(radius(0.05) + 0.035, -turned * 0.72),
            kind: (["barrel", "ladder", "wood", "bales", "ladder"] as const)[look],
            wide: low * 0.9,
            tall: H * 0.66,
            slack: radius(0.05) - radius(H * 0.66),
          },
        ]
      : [],
    lit = (a: number) => {
      const d = radius(winY) + 0.06;
      return lampAt(Math.sin(a) * d, winY, Math.cos(a) * d);
    },
    eyes = windows.map((a, i): Eye & { pane: Pane } => ({
      a,
      pane: {
        ...onRing(radius, a),
        x: 0,
        y: winY,
        kind: fit.pane ?? "arch",
        size: 0.13,
        seed: look * 4 + i,
        lift: 0.004,
        roomy: high > 0.36,
        box: on(v, "box") ? i : undefined,
      },
    }));
  return {
    blade,
    parts: [
      ...roof.puts,
      {
        piece: LOOKS + TILE_KINDS,
        m: new T.Matrix4().makeTranslation(0, hub, z).multiply(new T.Matrix4().makeRotationZ(look * 0.31)),
      },
    ],
    feet: [...ringPlot(radius(0) + 0.02, BARE, { z: radius(0) + 0.18, r: doorW * 0.65 }), ...leanFeet(props)],
    blocks: [{ t: "post", x: 0, z: 0, r: radius(0.1), top: H }, ...leanBlocks(props)],
    hem: [hemRing(radius(0) + 0.03, [{ x: 0, z: radius(0), r: doorW / 2 + 0.11 }, ...leanGaps(props)])],
    lamps: windows.map(lit),
    *body(into, detail, leafy) {
      const l = { solid: into, leafy };
      leanOn(l, props, look, detail);
      const shade = wallShade(H, 0.62);
      into.zone = "wall";
      barrel(into, radius, crest, detail, {
        ...backing(wall, H, detail),
        open: (p) => shade(p.y),
        lid: true,
      });
      yield* ringed(into, wall, {
        radius,
        even: low,
        y0: foot > 0.04 ? foot - 0.004 : -0.04,
        top: crest - 0.01,
        holes: [
          { a: 0, hole: doorHole(0, { wide: doorW, tall: doorH }, fit.door, !!fit.stone) },
          ...eyes.map(({ a, pane }) => ({ a, hole: holeOf(fit, pane) })),
        ],
        seed: look + 11,
        detail,
        open: (y) => shade(y),
      });
      yield;
      drumPlinth(into, {
        radius,
        low,
        foot,
        stone,
        door: { wide: doorW, tall: doorH },
        seed: look + 12,
        detail,
      });
      yield* roof.body(l, detail);
      into.zone = "trim";
      door(into, {
        wrap: drum((y) => radius(y) + 0.03, 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(wood.base),
        stone: fit.stone,
        frame: wood,
        deep: fit.deep && 0.03,
        seed: look + 35,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      stoop(into, 0, radius(0) + 0.02, doorW, stone, look, detail);
      glaze(
        l,
        fit,
        eyes.map((e) => (detail === 2 ? { ...e.pane, lift: 0.018 } : e.pane)),
        { wood, detail, seed: look },
      );
      yield;
      /* 轮轴：从屋顶里伸出来，底下一块托木 */
      timber(into, [vec(0, hub, high * 0.4), vec(0, hub, z - 0.03)], {
        wide: 0.085,
        tall: 0.085,
        bevel: 0.022,
        colours: wood,
        seed: 9,
      });
      if (detail < 2)
        corbels(
          into,
          Math.max(6, Math.round((high * 6.28) / 0.3)),
          high,
          under,
          over * 0.85,
          wood,
          look + 40,
        );
      if (stage) gallery(into, { r: radius(stage), out: STAGE, y: stage, wood, seed: look + 70, detail });
      finial(into, [0, spireAt(cover, top - 0.02), 0], 0.055, "ball", wood, detail);
    },
  };
};
export const mill = house({
  id: "mill",
  name: "风车磨坊",
  staging: { as: ["hero", "far"], mood: ["farm", "valley"], wide: 1.1 },
  knobs: [
    roams(metres("wide", "多粗", 0.8, 1.8, 1.06, 0.02), [0.94, 1.36]),
    roams(metres("tall", "墙多高", 0.8, 2, 1.12, 0.02), [1, 1.7]),
    {
      t: "num",
      key: "narrow",
      name: "往上收多少",
      min: 0,
      max: 0.5,
      step: 0.01,
      at: 0.32,
      d: 2,
      roam: [0.14, 0.42],
    },
    ...wallKnobs(MILL),
    plinthKnob(0.6, 0.3),
    ...coverKnobs(MILL_TOP),
    roams(steep(42), [32, 56]),
    {
      t: "sel",
      key: "cap",
      name: "帽子",
      zone: "roof",
      at: "cone",
      options: [
        ["cone", "尖帽"],
        ["dome", "圆帽"],
      ],
      roam: ["cone", "dome"],
    },
    { t: "tog", key: "stage", name: "腰上的回廊", zone: "trim", at: false, roam: 0.45 },
    roams(metres("blade", "帆多长", 0.4, 1.1, 0.74, 0.02), [0.62, 0.98]),
    { ...count("blades", "几片帆", 3, 8, 4), zone: "trim", roam: [4, 6] } as Knob,
    {
      t: "sel",
      key: "sails",
      name: "帆的样子",
      zone: "trim",
      at: "cloth",
      options: [
        ["cloth", "整片帆布"],
        ["half", "半边帆布"],
        ["plank", "木板"],
      ],
      roam: ["cloth", "half", "plank", "cloth", "half"],
    },
    {
      t: "num",
      key: "spin",
      name: "转得多快",
      min: 0,
      max: 4,
      step: 0.1,
      at: 1.6,
      u: "倍",
      d: 1,
    },
    roams(count("windows", "几扇窗", 0, 5, 3), [2, 4]),
    ...fitKnobs({ door: "arch", pane: "arch", shutter: false, box: false }),
    CLUTTER,
    { ...colour("wall", "墙", PLASTER), needs: PLASTERY },
    {
      ...colour("sail", "帆布", "#fff0d9"),
      tie: "dye",
      roam: [
        "#fff0d9",
        "#f6e3cf",
        "#f4e6bf",
        "#f3d9c9",
        "#fff0d9",
        "#efe3b6",
        "#e9dfe6",
        "#f0cfa8",
        "#d9e2e2",
      ],
    } as Knob,
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  build: buildMill,
  parts: (v) => [...coverPieces(coneTop(v, MILL_TOP, 0.13), 0.6), wheel(v, buildMill(v, 0).blade)],
});

export default [mill, tower];
