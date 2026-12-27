import { dice, ink } from "../../engine/kit/clay";
import { num, on, type Block, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { lantern } from "./bits";
import { plinthed, wallKnobs, wallOf, type Hole, type WallSpec } from "./clad";
import {
  BARE,
  type Build,
  BUILT,
  colour,
  count,
  fence,
  house,
  lampAt,
  LOWER,
  metres,
  plot,
  rad,
  roams,
  steep,
  STONE,
} from "./common";
import { coverKnobs, coverOf, coverPieces, type CoverSpec } from "./cover";
import { cupola } from "./extras";
import { fitKnobs, fitOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { homestead, quarter } from "./homestead";
import { leanBlocks, leanFeet, leanOn, type Lean } from "./lean";
import { hangingSign } from "./signs";
import { box, flat, slab, timber, vec, wooden, type XY } from "./slab";
import { plankInk, SIDES, woodInk } from "./wall";

const SKIN: WallSpec = {
    at: "board",
    tint: { board: "wall", stone: "stone" },
    size: { board: { at: 0.14 } },
  },
  COVER: CoverSpec = { at: "shake", size: 0.3, thick: 0.1 };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "deep") + 0.4, d: num(v, "wide") + 0.26, pitch: rad(v, "pitch") });
/** 马厩：长长一排，前面的檐伸出来遮着，底下几扇半截门，上半截敞着，看得见里头垫的草 */
const build = (v: Values, look: number): Build => {
  const W = num(v, "deep"),
    n = Math.round(num(v, "stalls")),
    D = num(v, "wide"),
    H = num(v, "tall"),
    skin = wallOf(v, SKIN),
    cover = roofOf(v),
    fit = fitOf(v, skin),
    { wood } = skin,
    boardy = skin.kind === "board",
    wall = woodInk(on(v, "door-paint") ? (v.shutters as string) : (v.wood as string)),
    foot = plinthed(skin) ? 0.12 : 0,
    bay = (D - 0.14) / n,
    doorW = Math.min(0.42, bay * 0.7),
    doorH = Math.min(0.66, H - 0.07),
    half = doorH * 0.52,
    face = W / 2,
    lift = boardy ? 0.018 : fit.lift,
    /* 从屋里往外数第几间。门脸的横坐标是 -z */
    bays = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * bay),
    walls = SIDES(W, D).map((s) => s.wrap),
    holes: Hole[][] = [
      [],
      bays.map((x) => ({ x, half: doorW / 2 + 0.03, y0: -1, y1: doorH + 0.03 })),
      [],
      [],
    ],
    panes: Pane[] = [0, 2].map((side) => ({
      on: walls[side],
      side,
      x: 0,
      y: foot + (H - foot) * 0.62,
      kind: fit.pane ?? "square",
      size: 0.17,
      seed: look + side,
      lift: boardy ? 0.02 : 0.011,
      bare: boardy,
    })),
    home = homestead({
      w: W,
      d: D,
      tall: H,
      pitch: rad(v, "pitch"),
      over: 0.13,
      skin,
      cover,
      fit,
      wood,
      foot,
      seed: look,
      panes,
      holes,
    }),
    lit = on(v, "lamp"),
    lampZ = bays.length > 1 ? (bays[0] + bays[1]) / 2 : bay * 0.42,
    way = look % 2 ? -1 : 1,
    props: Lean[] = on(v, "clutter")
      ? [
          {
            kind: look % 2 ? "bales" : "sacks",
            x: 0,
            z: way * (D / 2 + 0.03),
            yaw: way > 0 ? 0 : Math.PI,
            wide: W * 0.6,
          },
          { kind: "bales", x: -W / 2 - 0.03, z: -way * D * 0.18, yaw: -Math.PI / 2, wide: 0.56 },
        ]
      : [],
    lamps: Lamp[] = [
      ...panes.map((p, k) => ({ ...lampAt(0, p.y, (k ? -1 : 1) * (D / 2 + 0.07)), face: k ? Math.PI : 0 })),
      ...bays.map((x): Lamp => ({
        x: face + 0.05,
        y: half + 0.14,
        z: -x,
        r: 0.45,
        colour: "#ffc873",
        power: 0.6,
        face: Math.PI / 2,
      })),
      ...(lit ? [{ x: face + 0.12, y: H - 0.12, z: -lampZ, r: 0.7, colour: "#ffc873", power: 1 }] : []),
    ];
  return quarter({
    parts: home.tiles,
    feet: [
      ...plot(W + 0.04, D + 0.04, BARE),
      ...bays.map((x) => ({
        x: face + 0.2,
        z: -x,
        rx: doorW * 0.55,
        rz: 0.17,
        yaw: Math.PI / 2,
        bare: 0.09,
        lush: LOWER,
        dark: 0.1,
        door: true,
      })),
      ...leanFeet(props),
    ],
    blocks: [...fence(W, D, H), ...(leanBlocks(props) as Block[])],
    hem: [
      hemBox(
        W + 0.06,
        D + 0.06,
        bays.map((x) => ({ x: face, z: -x, r: doorW / 2 + 0.06 })),
      ),
    ],
    lamps,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        bevel = far ? 0 : undefined,
        front = flat([face + lift, 0, 0], Math.PI / 2),
        r = dice(look * 17 + 4),
        pale = woodInk("#e9cfa6"),
        dark = ink("#6b5146");
      yield* home.body(l, detail);
      yield;
      into.zone = "open";
      bays.forEach((x, k) =>
        into.one("open", () => {
          const a = x - doorW / 2,
            b = x + doorW / 2,
            open = !(k === (look + 1) % n && n > 2);
          /* 上半截：黑洞洞的，或者关着 */
          slab(into, front, {
            stuff: "wood",
            face: dark,
            rim: box(a, b, 0, doorH),
            from: 0.001,
            thick: 0.008,
            bevel: 0,
            thin: true,
            open: (_, y) => 0.42 + 0.25 * (1 - y / doorH),
          });
          /* 里头垫的草，从门板上沿冒出来一点 */
          if (open && !far)
            slab(into, front, {
              stuff: "plaster",
              face: ink("#dcb469"),
              edge: ink("#f0d48f"),
              rim: Array.from({ length: 9 }, (_, i): XY => {
                const t = i / 8;
                return [b - (b - a) * t, half + 0.02 + 0.055 * Math.sin(t * Math.PI) + 0.012 * r()];
              }).concat([
                [a, half - 0.05],
                [b, half - 0.05],
              ]),
              from: 0.004,
              thick: 0.012,
              bevel: 0,
              open: () => 0.75,
            });
          const leaf = (y0: number, y1: number, seed: number) => {
            const m = far ? 1 : Math.max(3, Math.round(doorW / 0.085));
            for (let i = 0; i < m; i++)
              slab(into, front, {
                ...plankInk(wall, r()),
                rim: box(a + (doorW * i) / m + 0.0015, a + (doorW * (i + 1)) / m - 0.0015, y0, y1),
                from: 0.008,
                thick: 0.016,
                bevel: far ? 0 : 0.003,
                seed: seed + i,
              });
            if (far) return;
            const bar = (p: XY, q: XY, w: number, up = 0) => {
              const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
                nx = (-(q[1] - p[1]) / len) * w,
                ny = ((q[0] - p[0]) / len) * w;
              slab(into, front, {
                ...wooden(pale, r(), 0.3),
                rim: [
                  [p[0] - nx, p[1] - ny],
                  [q[0] - nx, q[1] - ny],
                  [q[0] + nx, q[1] + ny],
                  [p[0] + nx, p[1] + ny],
                ],
                level: true,
                from: 0.02 + up,
                thick: 0.014,
                bevel: 0.003,
                seed: seed + 30,
              });
            };
            bar([a + 0.02, y0 + 0.05], [b - 0.02, y1 - 0.05], 0.016);
            if (y1 - y0 > 0.2) bar([b - 0.02, y0 + 0.05], [a + 0.02, y1 - 0.05], 0.016, 0.002);
            bar([a, y0 + 0.028], [b, y0 + 0.028], 0.02, 0.003);
            bar([a, y1 - 0.024], [b, y1 - 0.024], 0.022, 0.003);
          };
          leaf(0.02, half, look * 7 + k);
          if (!open) leaf(half + 0.012, doorH - 0.004, look * 7 + k + 50);
          /* 门框 */
          const frame = { ...wooden(pale, 0.5, 0.35), from: -0.01, thick: 0.045, bevel: far ? 0 : 0.006 };
          slab(into, front, { ...frame, rim: box(a - 0.045, a, 0, doorH), seed: 1 });
          slab(into, front, { ...frame, rim: box(b, b + 0.045, 0, doorH), seed: 2 });
          slab(into, front, {
            ...frame,
            rim: box(a - 0.07, b + 0.07, doorH, doorH + 0.05),
            level: true,
            thick: 0.052,
            seed: 3,
          });
        }),
      );
      yield;
      into.zone = "trim";
      /* 门前的拴马桩：两根短柱一根横木 */
      if (on(v, "rail")) {
        const z = way * D * 0.2,
          x = face + 0.62;
        for (const s of [-1, 1])
          timber(into, [vec(x, -0.06, z + s * 0.28), vec(x, 0.34, z + s * 0.28)], {
            wide: 0.055,
            tall: 0.055,
            colours: wood,
            seed: look + s + 9,
            bevel,
          });
        timber(into, [vec(x, 0.3, z - 0.36), vec(x, 0.3, z + 0.36)], {
          wide: 0.05,
          tall: 0.05,
          colours: wood,
          seed: look + 12,
          bevel,
        });
      }
      if (lit)
        lantern(into, [face + 0.13, H - 0.13, -lampZ], {
          wood,
          seed: look,
          detail,
          back: 0.12,
          yaw: Math.PI / 2,
        });
      hangingSign(into, [0, H + 0.12, way * (D / 2 + 0.02)], way > 0 ? 0 : Math.PI, {
        kind: "horseshoe",
        board: "#d8b68a",
        wood,
        seed: look,
        detail,
      });
      if (on(v, "cupola"))
        cupola(l, {
          y: home.ridge + cover.rise + 0.03,
          z: 0,
          size: 0.22,
          cover,
          wood: pale,
          wall,
          vane: true,
          seed: look + 60,
          detail,
        });
      leanOn(l, props, look, detail);
    },
  });
};
export const stable = house({
  id: "stable",
  name: "马厩",
  staging: { as: ["hero", "far"], mood: ["farm", "village", "valley"], wide: 1.4 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多宽", 1.2, 3, 1.96), [1.6, 2.4]),
    roams(metres("deep", "多深", 0.7, 1.6, 0.98, 0.02), [0.88, 1.24]),
    roams(metres("tall", "墙多高", 0.6, 1.2, 0.76, 0.02), [0.7, 0.96]),
    { ...count("stalls", "几间", 1, 5, 3), roam: [2, 4] } as Knob,
    ...wallKnobs(SKIN),
    ...coverKnobs(COVER),
    roams(steep(36), [28, 48]),
    { t: "tog", key: "cupola", name: "屋脊上的小气楼", zone: "roof", at: true, roam: 0.6 },
    ...fitKnobs({ pane: "square" }),
    { t: "tog", key: "door-paint", name: "门刷了漆", zone: "open", at: false, roam: 0.45 },
    colour("shutters", "门的漆", "#98ac9d"),
    { t: "tog", key: "rail", name: "拴马的横杆", zone: "trim", at: true, roam: 0.7 },
    { t: "tog", key: "lamp", name: "挂一盏灯", at: true, roam: 0.7 },
    { t: "tog", key: "clutter", name: "靠墙的东西", at: true },
    { ...colour("wall", "墙板", "#b98465"), needs: { key: "skin", is: ["board"] } },
    colour("stone", "石头", STONE),
    colour("wood", "柱子和门板", "#c4906a"),
  ],
  dyes: { wall: "boards" },
  styles: [
    { name: "红板马厩", values: { skin: "lap", paint: "#b3664f", cover: "slate" }, wild: 1 },
    { name: "石头马厩", values: { skin: "rubble", cover: "tile" }, wild: 1 },
    { name: "圆木马厩", values: { skin: "log", cover: "straw" }, wild: 1 },
    { name: "灰泥马厩", values: { skin: "plaster", cover: "tile" }, wild: 1 },
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), rad(v, "pitch")),
});

export default stable;
