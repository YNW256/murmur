import * as T from "three";
import { ink, dice, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { type Knob, num, on, str, type Lamp, type Values } from "../../engine/things/types";
import { Crown, dome as ball } from "../trees/parts/crown";
import { branch, trunk } from "../trees/parts/trunk";
import { LEAF_GREEN, ROUND_LEAF } from "../trees/round-tree";
import { flag, lantern, railing } from "./bits";
import { housed, wallKnobs, wallOf, type WallSpec } from "./clad";
import { BARE, type Build, colour, house, lampAt, LOWER, metres, rad, roams, steep, WOOD } from "./common";
import { coverKnobs, coverOf, coverPieces, type CoverSpec } from "./cover";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { hemRing } from "./hem";
import { lodge } from "./lodge";
import { door, doorHole, doorSize } from "./openings";
import { flat, timber, turned, vec, wooden } from "./slab";
import { boards, doorInk, SIDES, woodInk } from "./wall";

/** 树上的小屋要轻：石头、砖不列 */
const SKIN: WallSpec = {
    at: "board",
    kinds: ["board", "lap", "log", "plaster", "timber"],
    tint: { board: "wall" },
    size: { board: { at: 0.115 }, log: { at: 0.1 }, plank: { at: 0.085 }, frame: { at: 0.046 } },
  },
  COVER: CoverSpec = { at: "tile", size: 0.22, thick: 0.085 };
/**
 * 树屋：一棵矮胖的大树，树干在半人高的地方分成几股，托着一块木台，台上一间小木屋。
 * 树冠分成几团，左右两团低，后面一团高高地罩在屋顶上。
 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 91 + 37),
    way = look % 2 ? 1 : -1,
    floor = num(v, "floor"),
    W = num(v, "wide"),
    D = W * 0.86,
    H = num(v, "tall"),
    fat = num(v, "trunk"),
    R = num(v, "crown"),
    /* 木台：比屋子宽一圈，前面多伸出一截 */
    lip = 0.17,
    porch = 0.3,
    X = W / 2 + lip,
    Z1 = D / 2 + porch,
    Z0 = -D / 2 - 0.05,
    skin = wallOf(v, SKIN),
    cover = coverOf(v, COVER),
    fit = fitOf(v, skin),
    boardy = skin.kind === "board",
    { wood } = skin,
    wall = woodInk(str(v, "wall")),
    bark = woodInk(str(v, "bark")),
    hut = lodge({
      w: W,
      d: D,
      tall: floor + H,
      from: floor,
      pitch: rad(v, "pitch"),
      over: 0.12,
      front: 0.12,
      flare: 0.14,
      sag: 0.02,
      cover,
      wood,
      seed: look,
    }),
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.28, W * 0.42),
      Math.min(0.44, H - 0.04),
      W * 0.44,
    ),
    doorX = -way * (W / 2 - doorW / 2 - 0.1) * 0.8,
    winX = way * W * 0.24,
    winY = floor + H * 0.56,
    room = W / 2 - 0.06 - (doorX * way + doorW / 2 + 0.05),
    pane = Math.min(0.15, room * 0.9),
    /* 梯子靠在哪 */
    ladX = doorX,
    /** 陡陡的梯子，还是带扶手的楼梯 */ stairs = str(v, "climb") === "stairs",
    ladder = stairs ? floor * 0.86 : 0.12 + floor * 0.3,
    lamps: Lamp[] = [
      ...(pane > 0.08 ? [lampAt(winX, winY, D / 2 + 0.06)] : []),
      ...[-1, 1].map((s) => lampAt(s * (W / 2 + 0.06), winY, 0)),
    ],
    hang = on(v, "lamp"),
    lampAtX = way * (X - 0.07),
    crest = hut.ridge,
    walls = SIDES(W, D).map((s) => s.wrap),
    kind = fit.pane ?? "round",
    base = { y: winY, kind, bare: boardy, lift: boardy ? 0.02 : 0.009 },
    panes: Pane[] = [
      ...(pane > 0.08
        ? [
            {
              ...base,
              on: walls[0],
              side: 0,
              x: winX,
              size: pane * (kind === "round" ? 1 : 0.86),
              seed: look,
            },
          ]
        : []),
      ...[-1, 1].map((s) => ({
        ...base,
        on: walls[s > 0 ? 1 : 3],
        side: s > 0 ? 1 : 3,
        x: 0,
        size: kind === "round" ? 0.17 : 0.15,
        seed: look + s + 3,
        roomy: true,
        box: on(v, "box") ? s + 1 : undefined,
      })),
    ];
  if (hang) lamps.push({ x: lampAtX, y: floor + 0.45, z: Z1 - 0.05, r: 0.9, colour: "#ffc873", power: 1.2 });
  const foot = fat * 1.7;
  return {
    parts: hut.tiles,
    feet: [
      { x: 0, z: 0, rx: foot, rz: foot * 0.94, bare: BARE * 1.15, lush: LOWER, dark: 0.55, hull: "round" },
      { x: ladX, z: Z1 + ladder * 0.7, rx: 0.24, rz: 0.2, bare: 0.1, lush: LOWER, dark: 0.1, door: true },
    ],
    blocks: [
      { t: "post", x: 0, z: 0, r: fat * 1.3, top: floor },
      { t: "post", x: ladX, z: Z1 + ladder * 0.8, r: 0.12, top: 0.2 },
    ],
    hem: [hemRing(foot * 0.94, [{ x: ladX, z: Z1 + ladder * 0.6, r: 0.24 }])],
    lamps,
    *body(into, detail, leafy) {
      const far = detail === 2;
      /* 树干：到木台底下就分叉 */
      trunk(
        into,
        {
          path: [
            vec(0, -0.05, 0),
            vec(0.02 * way, floor * 0.4, 0.01),
            vec(0, floor * 0.8, -0.02),
            vec(0, floor - 0.02, -0.04),
          ],
          thick: fat,
          taper: 1.02,
          flare: 0.85,
          toes: 5,
          turn: r() * 6,
          colours: bark,
          shade: 9,
          seed: look + 1,
        },
        detail,
      );
      /* 几股粗枝，绕开屋子往外、往上弯 */
      const top = floor + H,
        arms: { path: T.Vector3[]; thick: number }[] = [
          ...[-1, 1].map((s) => ({
            path: [
              vec(s * fat * 0.45, floor * 0.42, -0.08),
              vec(s * (X * 0.8), floor * 0.76, -0.1),
              vec(s * (X + 0.18), floor + H * (s === way ? 0.35 : 0.2), -0.12),
              vec(s * (X + 0.2), top + (s === way ? 0.1 : -0.12), -0.18),
            ],
            thick: fat * 0.44,
          })),
          {
            path: [
              vec(0, floor * 0.5, -fat * 0.5),
              vec(-way * 0.05, floor * 0.95, Z0 - 0.12),
              vec(-way * 0.06, top, Z0 - 0.2),
              vec(-way * 0.05, crest + 0.1, Z0 - 0.12),
            ],
            thick: fat * 0.5,
          },
        ];
      arms.forEach((a, k) =>
        limb(
          {
            path: a.path,
            radius: (t) => a.thick * (1 - 0.42 * t),
            around: [10, 7, 5][detail],
            rows: [12, 7, 3][detail],
            colours: bark,
            stuff: "bark",
            seed: look * 5 + k,
            open: (p) => 1 - 0.4 * smooth(top - 0.1, top + 0.3, p.y),
          },
          into,
        ),
      );
      /* 树冠：左右各一团，后面一团最大。左右一高一低 */
      const green = {
        light: str(v, "light"),
        main: str(v, "leaf"),
        deep: str(v, "deep"),
      };
      yield;
      const leaves = new Crown(leafy, detail, green, 0.62),
        lumps = [
          { at: vec(-way * 0.04, crest + R * 0.42, Z0 - 0.1), R, shell: 98, stars: 9, low: -0.4 },
          { at: vec(way * (X + 0.24), top + R * 0.28, -0.16), R: R * 0.66, shell: 50, stars: 5, low: -0.62 },
          { at: vec(-way * (X + 0.26), top - R * 0.02, -0.12), R: R * 0.58, shell: 46, stars: 5, low: -0.62 },
          { at: vec(way * R * 0.72, crest + R * 0.2, Z0), R: R * 0.66, shell: 46, stars: 5, low: -0.5 },
          { at: vec(-way * R * 0.82, crest + R * 0.02, Z0), R: R * 0.62, shell: 44, stars: 4, low: -0.5 },
        ],
        form = { ...ROUND_LEAF, grain: 2 as const };
      for (const [k, b] of lumps.entries()) {
        yield;
        ball(leaves, {
          at: b.at,
          R: b.R,
          squash: 0.82,
          form,
          shellForm: form,
          /* 几团都不大：叶子用大的，和别的树一样大，才盖得住里头垫的那团 */
          leaf: Math.max(0.2 * Math.sqrt(R / 0.6), 0.41 * b.R),
          shell: b.shell,
          stars: b.stars,
          seed: look * 13 + k * 7 + 1,
          hem: 8,
          pith: 0.66,
          under: 4,
          low: b.low,
          lift: 1.1,
          rear: [0, 0.7],
        });
      }
      yield;
      leaves.bake();
      yield;
      /* 木台 */
      const beam = { colours: wood, seed: look },
        y = floor - 0.045;
      if (far) {
        timber(into, [vec(-X, floor - 0.035, (Z0 + Z1) / 2), vec(X, floor - 0.035, (Z0 + Z1) / 2)], {
          ...beam,
          wide: Z1 - Z0,
          tall: 0.07,
          bevel: 0.004,
        });
      } else {
        boards(
          into,
          (x, q) => ({ o: vec(x, floor - 0.018, -q), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) }),
          {
            x0: -X + 0.02,
            x1: X - 0.02,
            y0: -Z1 + 0.02,
            top: () => -Z0 - 0.02,
            wide: 0.12,
            colours: wood,
            seed: look + 4,
            detail,
          },
        );
        /* 台子底下也看得见 */
        timber(
          into,
          [vec(-X + 0.03, floor - 0.032, (Z0 + Z1) / 2), vec(X - 0.03, floor - 0.032, (Z0 + Z1) / 2)],
          {
            colours: { ...wood, base: wood.shade, light: wood.shade },
            seed: 3,
            wide: Z1 - Z0 - 0.06,
            tall: 0.02,
            bevel: 0.002,
          },
        );
        for (const [k, z] of [Z0 + 0.02, Z1 - 0.02].entries())
          timber(into, [vec(-X - 0.02, y, z), vec(X + 0.02, y, z)], {
            wide: 0.06,
            tall: 0.085,
            colours: wood,
            seed: look + k + 8,
          });
        for (const s of [-1, 1])
          timber(into, [vec(s * (X - 0.01), y, Z0 + 0.03), vec(s * (X - 0.01), y, Z1 - 0.03)], {
            wide: 0.055,
            tall: 0.08,
            colours: wood,
            seed: look + s + 12,
          });
        /* 两根大梁架在树干上，斜撑顶着台子的前沿 */
        for (const s of [-1, 1]) {
          timber(
            into,
            [vec(s * fat * 0.72, floor - 0.1, Z0 + 0.05), vec(s * fat * 0.72, floor - 0.1, Z1 - 0.06)],
            {
              wide: 0.07,
              tall: 0.08,
              colours: wood,
              seed: look + s + 16,
            },
          );
          timber(
            into,
            [vec(s * fat * 0.5, floor * 0.26, fat * 0.95), vec(s * fat * 0.72, floor - 0.11, Z1 - 0.1)],
            {
              wide: 0.055,
              tall: 0.06,
              colours: wood,
              seed: look + s + 20,
            },
          );
        }
      }
      /* 小木屋 */
      const l = { solid: into, leafy };
      into.zone = "wall";
      yield* housed(into, skin, {
        w: W,
        d: D,
        from: floor,
        top: (x) => hut.under(x) + 0.008,
        eave: floor + H,
        holes: holesOf(fit, panes, {
          ...doorHole(doorX, { wide: doorW, tall: floor + doorH }, fit.door, !!fit.stone),
        }),
        thick: 0.066,
        seed: look + 2,
        detail,
      });
      yield* hut.roof(l, detail);
      into.zone = "trim";
      door(into, {
        wrap: flat([doorX, floor, D / 2 + (boardy ? 0.018 : (fit.deep ?? 0.008))], 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(str(v, "wall")),
        stone: fit.stone,
        frame: wood,
        deep: boardy ? undefined : fit.deep,
        seed: look + 5,
        detail,
      });
      glaze(l, fit, panes, { wood, detail, seed: look });
      /* 栏杆：前面留出上梯子的口 */
      const rail = { low: floor + 0.05, high: floor + 0.21, wood, detail },
        zf = Z1 - 0.035,
        gap = 0.15,
        stand = (x: number, z: number, k: number) =>
          timber(into, [vec(x, floor - 0.02, z), vec(x, floor + 0.235, z)], {
            wide: 0.045,
            tall: 0.045,
            colours: wood,
            seed: look + k + 30,
          }),
        fence = (a: T.Vector3, b: T.Vector3, k: number) => {
          const long = a.distanceTo(b);
          if (long < 0.12) return;
          if (far)
            timber(into, [a.setY(rail.high), b.setY(rail.high)], {
              wide: 0.04,
              tall: 0.05,
              colours: wood,
              seed: k,
            });
          else
            railing(into, a, b, { ...rail, posts: Math.max(1, Math.round(long / 0.15)), seed: look * 3 + k });
        };
      if (on(v, "rail")) {
        for (const s of [-1, 1]) {
          const x = s * (X - 0.035),
            near = ladX + s * gap;
          stand(x, zf, s);
          if (Math.abs(x - near) > 0.1) stand(near, zf, s + 4);
          fence(vec(x, 0, zf), vec(near, 0, zf), s + 5);
          fence(vec(x, 0, zf), vec(x, 0, Z0 + 0.1), s + 9);
        }
      }
      yield;
      /* 木梯：两根长杆，几根横档 */
      const zb = Z1 + ladder,
        n = Math.max(3, Math.round(floor / 0.135));
      if (stairs) {
        const m = Math.max(3, Math.round(floor / 0.1));
        for (const s of [-1, 1]) {
          const x = ladX + s * 0.15;
          timber(into, [vec(x, -0.03, zb + 0.02), vec(x, floor - 0.05, Z1 - 0.01)], {
            wide: 0.04,
            tall: 0.1,
            colours: wood,
            seed: look + s + 40,
            bevel: far ? 0 : undefined,
          });
          if (far) continue;
          for (const t of [0.04, 0.96])
            timber(
              into,
              [vec(x, floor * t - 0.02, zb - ladder * t), vec(x, floor * t + 0.25, zb - ladder * t)],
              {
                wide: 0.036,
                tall: 0.036,
                colours: wood,
                seed: look + s + 42,
              },
            );
          timber(into, [vec(x, 0.27, zb + 0.02), vec(x, floor + 0.23, Z1 - 0.01)], {
            wide: 0.044,
            tall: 0.036,
            colours: wood,
            seed: look + s + 43,
          });
        }
        for (let i = 0; i < (far ? 3 : m); i++) {
          const t = (i + 0.8) / ((far ? 3 : m) + 0.2),
            z = zb - ladder * t;
          timber(into, [vec(ladX - 0.17, floor * t, z), vec(ladX + 0.17, floor * t, z)], {
            wide: 0.12,
            tall: 0.03,
            colours: wall,
            seed: look + i + 44,
          });
        }
      }
      for (const s of stairs ? [] : [-1, 1])
        timber(
          into,
          [vec(ladX + s * 0.1, -0.05, zb + 0.03), vec(ladX + s * 0.088, floor + 0.07, Z1 - 0.005)],
          {
            wide: 0.042,
            tall: 0.05,
            colours: wood,
            seed: look + s + 40,
          },
        );
      for (let i = 0; i < (stairs ? 0 : far ? 3 : n); i++) {
        const t = (i + 0.75) / ((far ? 3 : n) + 0.35),
          yy = t * (floor + 0.05),
          z = zb + (Z1 - zb) * t;
        timber(into, [vec(ladX - 0.125, yy, z), vec(ladX + 0.125, yy, z)], {
          wide: 0.05,
          tall: 0.032,
          colours: wall,
          seed: look + i + 44,
        });
      }
      if (on(v, "nest")) {
        /* 树冠顶上再支一座小瞭望台：一根桅杆，一圈栏杆，一顶尖帽 */
        const nx = -way * 0.04,
          nz = Z0 - 0.06,
          y1 = crest + R * 1.26,
          q = 0.2,
          hat = y1 + 0.42;
        timber(into, [vec(nx, crest - 0.1, nz), vec(nx, y1, nz)], {
          wide: 0.075,
          tall: 0.075,
          colours: bark,
          seed: look + 80,
        });
        const plank = wooden(wood, 0.7, 0.4);
        turned(
          into,
          [
            [0.05, y1 - 0.05],
            [q + 0.02, y1 - 0.03],
            [q + 0.03, y1],
            [0, y1 + 0.002],
          ],
          far ? 8 : 14,
          {
            stuff: "wood",
            m: place([nx, 0, nz]),
            crisp: true,
            ink: (_, m) => (m.y > 0.6 ? plank.face : (plank.side ?? plank.face)),
          },
        );
        for (let k = 0; k < 6; k++) {
          const p = (a: number, y: number) => vec(nx + Math.sin(a) * q, y, nz + Math.cos(a) * q),
            a = ((k + 0.5) / 6) * Math.PI * 2,
            b = ((k + 1.5) / 6) * Math.PI * 2;
          if (k % 2 === 0 || !far)
            timber(into, [p(a, y1 - 0.02), p(a, k % 2 ? y1 + 0.17 : hat + 0.02)], {
              wide: 0.028,
              tall: 0.028,
              colours: wood,
              seed: look + k + 82,
            });
          timber(into, [p(a, y1 + 0.17), p(b, y1 + 0.17)], {
            wide: 0.03,
            tall: 0.026,
            colours: wood,
            seed: look + k + 90,
            bevel: far ? 0 : undefined,
          });
        }
        const tone = ink(cover.colour);
        turned(
          into,
          [
            [q - 0.02, hat - 0.012],
            [q + 0.085, hat - 0.022],
            [q + 0.085, hat],
            [q * 0.62, hat + 0.1],
            [0.03, hat + 0.25],
            [0, hat + 0.27],
          ],
          far ? 8 : 16,
          {
            stuff: "tile",
            m: place([nx, 0, nz]),
            ink: (t, m) => tone.clone().multiplyScalar(m.y < -0.3 ? 0.62 : 0.84 + 0.2 * t),
          },
        );
        flag(into, [nx, hat + 0.24, nz], {
          tall: 0.3,
          wide: 0.2,
          cloth: ["#e08a72", "#7f9fb6", "#e6b65c", "#8fae7c", "#b08ab0"][look],
          wood,
          seed: look,
          detail,
        });
      }
      yield;
      /* 秋千：挂在高的那根枝上 */
      const swing = on(v, "swing") && look % 5 !== 2 && look % 5 !== 0;
      if (swing) {
        /* 一根横着伸出去的枝，秋千板朝前 */
        const sx = way * (X + 0.36),
          zz = 0.1,
          bough = top - 0.05,
          low = 0.24,
          rope = { base: "#d3a57a", light: "#f3d3a8", shade: "#96764c" };
        branch(
          into,
          {
            from: vec(way * (X + 0.12), floor + H * 0.45, -0.14),
            to: vec(way * (X + 0.6), bough + 0.05, zz + 0.02),
            thick: fat * 0.26,
            stem: fat * 0.5,
            sag: -0.08,
            tip: 0.5,
            colours: bark,
            shade: 9,
            seed: look + 60,
          },
          detail,
        );
        for (const s of [-1, 1])
          timber(into, [vec(sx + s * 0.095, bough + 0.02, zz), vec(sx + s * 0.11, low, zz + 0.01)], {
            wide: 0.014,
            tall: 0.014,
            colours: rope,
            seed: 7,
          });
        timber(into, [vec(sx - 0.145, low, zz + 0.01), vec(sx + 0.145, low, zz + 0.01)], {
          wide: 0.1,
          tall: 0.028,
          colours: wood,
          seed: look + 61,
        });
      }
      if (hang) {
        /* 台角立一根杆，挑着一盏灯 */
        const z = Z1 - 0.05;
        timber(into, [vec(lampAtX, floor - 0.02, z), vec(lampAtX, floor + 0.6, z)], {
          wide: 0.036,
          tall: 0.036,
          colours: wood,
          seed: look + 70,
        });
        const l = new Solid();
        lantern(l, [0, 0, 0], { wood, seed: look, detail, back: 0.09, yaw: way * 0.9 });
        into.add(l, place([lampAtX + Math.sin(way * 0.9) * 0.09, floor + 0.46, z + Math.cos(0.9) * 0.09]));
      }
    },
  };
};
/** 树冠的几套绿：和圆冠树那几套一样 */
const LEAVES = [
    LEAF_GREEN,
    LEAF_GREEN,
    { light: "#d3dc7c", main: "#acc05c", deep: "#739a5e" },
    { light: "#a9d08a", main: "#7db07a", deep: "#4f8a70" },
  ],
  leafy = (k: "light" | "main" | "deep") => LEAVES.map((c) => c[k]);
export const treehouse = house({
  id: "treehouse",
  name: "树屋",
  staging: { as: ["hero"], mood: ["wild", "camp", "garden"], wide: 1.1 },
  knobs: [
    roams(metres("floor", "木台多高", 0.35, 1.1, 0.6, 0.02), [0.46, 0.94]),
    roams(metres("trunk", "树干多粗", 0.16, 0.45, 0.32, 0.01), [0.25, 0.38]),
    roams(metres("crown", "树冠多大", 0.36, 0.85, 0.6, 0.02), [0.5, 0.72]),
    roams(metres("wide", "屋子多宽", 0.5, 0.95, 0.68, 0.02), [0.58, 0.88]),
    roams(metres("tall", "墙多高", 0.42, 0.8, 0.5, 0.02), [0.46, 0.66]),
    roams(steep(40), [28, 55]),
    {
      t: "sel",
      key: "climb",
      name: "怎么上去",
      zone: "whole",
      at: "ladder",
      options: [
        ["ladder", "梯子"],
        ["stairs", "楼梯"],
      ],
      roam: ["ladder", "stairs"],
    },
    ...wallKnobs(SKIN),
    ...coverKnobs(COVER),
    ...fitKnobs({ door: "arch", pane: "round", shutter: false, box: false, boxed: 0.2 }),
    { t: "tog", key: "rail", name: "栏杆", at: true, roam: 0.85 },
    { t: "tog", key: "swing", name: "秋千", at: true },
    { t: "tog", key: "lamp", name: "挂一盏灯", at: true, roam: 0.7 },
    colour("wall", "墙板", "#b98465"),
    colour("wood", "木台和栏杆", WOOD),
    roams(colour("bark", "树干", "#a98767"), ["#a98767", "#97806a", "#b08d62"]),
    { ...colour("light", "外层嫩叶", LEAF_GREEN.light), tie: "leaf", roam: leafy("light") } as Knob,
    { ...colour("leaf", "叶子", LEAF_GREEN.main), tie: "leaf", roam: leafy("main") } as Knob,
    { ...colour("deep", "里层", LEAF_GREEN.deep), tie: "leaf", roam: leafy("deep") } as Knob,
    { t: "tog", key: "nest", name: "顶上的望台", zone: "whole", at: false, roam: 0.45 },
  ],
  dyes: { wall: "boards" },
  build,
  parts: (v) => coverPieces(coverOf(v, COVER), rad(v, "pitch")),
});

export default treehouse;
