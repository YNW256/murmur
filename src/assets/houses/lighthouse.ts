import * as T from "three";
import { blend, dice, ink, place, smooth, type Solid } from "../../engine/kit/clay";
import { num, on, str, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { bracket, finial, stoop } from "./bits";
import {
  backing,
  footing,
  plinthed,
  plinthKnob,
  ringed,
  wallKnobs,
  wallOf,
  type WallKind,
  type WallSpec,
} from "./clad";
import {
  BARE,
  type Build,
  colour,
  count,
  fence,
  house,
  lampAt,
  LOOKS,
  metres,
  PLASTER,
  plot,
  rad,
  ringPlot,
  roams,
  steep,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, spireAt, type CoverSpec } from "./cover";
import { cabin } from "./crowns";
import { fitKnobs, fitOf, glaze, holeOf, onRing, type Pane } from "./fit";
import { ceiling, glassOf, lampGlass } from "./glass";
import { hemBox, hemRing } from "./hem";
import {
  around as beside,
  CLUTTER,
  leanBlocks,
  leanFeet,
  leanGaps,
  leanOn,
  lifebuoy,
  type Lean,
} from "./lean";
import { door, doorHole, doorSize } from "./openings";
import { dome } from "./roof";
import { drum, hoop, loft, timber, turned, vec, wooden } from "./slab";
import { courses, doorInk, mortar, ringBed, rubbling, wallShade, woodInk } from "./wall";

/** 条纹是刷在灰泥上的；别的料就是它自己的样子 */
const PAINTED = { key: "skin", is: ["mix", "paint"] },
  SKIN: WallSpec = {
    at: "mix",
    name: "塔身的料",
    also: [
      ["mix", "混着"],
      ["paint", "刷条纹"],
    ],
    mixed: { mix: ["rubble"] },
    meant: (seed) => (seed % LOOKS === 3 ? "rubble" : "paint"),
    kinds: ["rubble", "block", "brick", "lap"],
    size: { rock: { at: 0.2 } },
  },
  COVER: CoverSpec = { at: "tile", size: 0.2, thick: 0.075, range: [0.14, 0.34] };
/** 条纹的颜色：空着的用人挑的那个，另外几种跟着种子换 */
const DYES = ["", "#7f9fb6", "#dfae62", "", ""];
/** 平放的一圈木料：扶手、台子的边 */
const ringBeam = (
  into: Solid,
  r: number,
  y: number,
  o: { wide: number; tall: number; wood: ReturnType<typeof woodInk>; seed: number; bits: number },
) => {
  const n = 4;
  for (let k = 0; k < n; k++)
    timber(
      into,
      Array.from({ length: o.bits + 1 }, (_, i) => {
        const a = ((k + i / o.bits) / n) * Math.PI * 2 + 0.4;
        return vec(Math.sin(a) * r, y, Math.cos(a) * r);
      }),
      { wide: o.wide, tall: o.tall, colours: o.wood, seed: o.seed + k },
    );
};
/** 灯塔：往上收的白墙刷着红条，顶上一圈栏杆，中间是玻璃灯室，扣一顶小瓦帽 */
const build = (v: Values, look: number): Build => {
  const r = dice(look * 83 + 29),
    H = num(v, "tall"),
    low = num(v, "wide") / 2,
    high = low * (1 - num(v, "narrow")),
    foot = footing(v, H * 0.4, 0.6),
    kind = str(v, "skin"),
    /* 多数刷着红白条，有一座是素石头砌的 */
    striped = kind === "paint" || (kind === "mix" && look !== 3),
    wall = wallOf(v, SKIN, striped ? "plaster" : kind === "mix" ? "rubble" : (kind as WallKind)),
    fit = fitOf(v, wall),
    { stone, wood } = wall,
    /** 素石头的：没有石墙脚，门窗垫得厚一点 */
    bare = wall.kind === "rubble",
    /* 石头塔的墙一直砌到地里 */
    plinthy = foot > 0.04 && plinthed(wall),
    radius = (y: number) => {
      const t = Math.min(1, Math.max(0, y / H));
      return low + (high - low) * t ** 0.86 + 0.035 * Math.exp(-Math.max(0, y) / 0.14);
    },
    /* 台子、灯室 */
    floor = H + 0.03,
    ledge = high + num(v, "ledge"),
    room = Math.min(high * 0.76, ledge - 0.1),
    roomH = num(v, "room"),
    cap = room + 0.085,
    cover = coverOf(v, COVER),
    skin = dome({
      eave: floor + roomH + 0.03,
      wide: cap,
      deep: cap,
      square: 2,
      rise: cap * Math.tan(rad(v, "pitch")),
      round: str(v, "cap") === "dome" ? 0.95 : str(v, "cap") === "mix" && look % 2 ? 0.45 : -0.1,
    }),
    { wide: doorW, tall: doorH } = doorSize(
      fit.door,
      Math.min(0.33, low * 0.66),
      Math.min(0.58, H * 0.4),
      low * 0.84,
    ),
    roof = domed(cover, { skin, seed: look + 2, board: 0.028, wood, nu: [26, 16, 12], nt: [4, 4, 3] }),
    n = num(v, "windows"),
    windows = Array.from({ length: n }, (_, i) => ({
      a: i * 2.3 + r.of(-0.12, 0.12) + (look % 2 ? 0.15 : -0.1),
      y: doorH + 0.26 + (H - doorH - 0.5) * (n > 1 ? 0.1 + (0.86 * i) / (n - 1) : 0.45),
    })),
    /* 塔身两侧：墙上挂一只救生圈，底下靠着船桨、水桶 */
    ring = {
      a: look % 2 ? -1.35 : 1.45,
      y: foot + (H - foot) * 0.36,
    },
    props: Lean[] =
      on(v, "clutter") && !on(v, "home")
        ? [
            {
              ...beside(radius(0.05) + 0.04, look % 2 ? 1.9 : -1.8),
              kind: "oars",
              tall: Math.min(1, H * 0.5),
              slack: radius(0.05) - radius(Math.min(1, H * 0.5)),
            },
            {
              ...beside(radius(0.05) + 0.04, look % 2 ? -2.5 : 2.6),
              kind: (["barrel", "wood", "barrel", "sacks", "barrel"] as const)[look],
              wide: low * 0.8,
            },
          ]
        : [],
    /* 守塔人的小屋：接在塔脚的一侧，山墙朝外 */
    home = on(v, "home")
      ? {
          side: look % 2 ? 1 : -1,
          w: Math.min(0.86, low * 1.45),
          d: 0.86,
          tall: 0.5,
          x: (look % 2 ? 1 : -1) * (low * 0.5 + 0.43),
          z: -low * 0.22,
        }
      : undefined,
    beam = num(v, "bright"),
    panes: Pane[] = windows.map((w, i) => ({
      ...onRing(radius, w.a),
      x: 0,
      y: w.y,
      kind: fit.pane ?? "arch",
      size: 0.13,
      seed: look * 4 + i,
      stone,
      lift: bare ? 0.03 : 0.006,
      box: on(v, "box") ? i : undefined,
    })),
    lamps: Lamp[] = windows.map((w) => {
      const d = radius(w.y) + 0.08;
      return { ...lampAt(Math.sin(w.a) * d, w.y, Math.cos(w.a) * d), power: 0.8 };
    });
  /* 灯室的光朝四面照出去：灯贴着玻璃放在台子上面，再往里就被自己的塔身挡住了 */
  if (beam > 0)
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.5,
        d = Math.max(room + 0.05, ledge - 0.13);
      lamps.push({
        x: Math.sin(a) * d,
        y: floor + roomH * 0.55,
        z: Math.cos(a) * d,
        r: num(v, "reach"),
        colour: "#ffd48a",
        power: beam,
      });
    }
  return {
    parts: roof.puts,
    feet: [
      ...ringPlot(radius(0) + 0.02, BARE, { z: radius(0) + 0.18, r: doorW * 0.65 }),
      ...leanFeet(props),
      ...(home ? plot(home.d, home.w, 0.1).map((f) => ({ ...f, x: f.x + home.x, z: f.z + home.z })) : []),
    ],
    blocks: [
      { t: "post", x: 0, z: 0, r: radius(0.1), top: H },
      ...leanBlocks(props),
      ...(home
        ? fence(home.d, home.w, home.tall).map((b) => ({ ...b, x: b.x + home.x, z: b.z + home.z }))
        : []),
    ],
    hem: [
      hemRing(radius(0) + 0.03, [
        { x: 0, z: radius(0), r: doorW / 2 + 0.11 },
        ...leanGaps(props),
        ...(home ? [{ x: home.side * radius(0), z: home.z, r: home.w * 0.52 }] : []),
      ]),
      ...(home ? [hemBox(home.d + 0.05, home.w + 0.05, [], [home.x, home.z])] : []),
    ],
    lamps: home
      ? [...lamps, lampAt(home.x + (home.side * home.d) / 2 + home.side * 0.06, home.tall * 0.6, home.z)]
      : lamps,
    *body(into, detail, leafy) {
      into.zone = "wall";
      const far = detail === 2,
        l = { solid: into, leafy },
        around = far ? 14 : 28,
        shade = wallShade(H, 0.62),
        white = ink(str(v, "wall")),
        red = ink(on(v, "vary") && DYES[look] ? DYES[look] : str(v, "stripe")),
        /* 有一座条纹多一道，细一点 */
        stripes = num(v, "stripes") + (look === 4 && num(v, "stripes") ? 1 : 0),
        /* 红白条：从石墙脚往上分成一样宽的几段，最底下和最顶上都是白的 */
        parts = stripes * 2 + 1,
        ys: { y: number; red: boolean }[] = [
          { y: -0.2, red: false },
          { y: foot * 0.5, red: false },
        ];
      for (let i = 0; i < parts; i++) {
        const a = foot + ((H - foot) * i) / parts,
          b = foot + ((H - foot) * (i + 1)) / parts,
          m = far ? [a, b] : [a, (a + b) / 2, b];
        /* 交界处上下各放一圈点，颜色才分得干净 */
        m.forEach((y, k) =>
          ys.push({ y: y + (k ? (k === m.length - 1 ? -0.0015 : 0) : 0.0015), red: i % 2 === 1 }),
        );
      }
      if (bare) {
        const joint = far ? ink(stone.base) : mortar(stone);
        loft(
          into,
          [-0.2, 0, H * 0.3, H * 0.65, H].map((y) => hoop(radius(y), y, around)),
          { stuff: far ? "stone" : "mortar", ink: () => joint, open: (p) => shade(p.y), lid: true },
        );
        if (!far)
          yield* rubbling(into, {
            wrap: drum(radius, 0, low),
            x0: 0,
            x1: Math.PI * 2 * low,
            y0: -0.04,
            y1: H,
            size: Math.max(wall.size, Math.sqrt((Math.PI * 2 * low * H) / 150)),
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
      } else if (!striped) {
        const from = plinthy ? foot - 0.004 : -0.04;
        /* 塔脚撑开得快，底下多几圈，底墙才不会鼓到外皮外面 */
        loft(
          into,
          [-0.2, 0, 0.08, 0.18, 0.32, H * 0.45, H * 0.7, H].map((y) => hoop(radius(y), y, around)),
          { ...backing(wall, H, detail), open: (p) => shade(p.y), lid: true },
        );
        yield* ringed(into, wall, {
          radius,
          even: low,
          y0: from,
          top: H,
          holes: [
            { a: 0, hole: doorHole(0, { wide: doorW, tall: doorH }, fit.door, !!fit.stone) },
            ...panes.map((p, i) => ({ a: windows[i].a, hole: holeOf(fit, p) })),
          ],
          seed: look + 11,
          detail,
          open: (y) => shade(y),
        });
      } else {
        if (str(v, "bands") === "spiral" && stripes) {
          /* 斜着往上绕的彩条：一条一块面，条和条之间颜色分得干净 */
          const n = stripes * 2,
            cols = far ? 2 : Math.max(3, Math.round(30 / n)),
            rows = far ? 6 : 18,
            twist = 2.6,
            y0 = -0.2;
          for (let b = 0; b < n; b++) {
            into.cut();
            const c = b % 2 ? red : white,
              ids = Array.from({ length: rows + 1 }, (_, i) => {
                const y = y0 + ((H - y0) * i) / rows;
                return Array.from({ length: cols + 1 }, (_, j) => {
                  const a = ((b + j / cols) / n) * Math.PI * 2 + (twist * y) / H,
                    r0 = radius(y),
                    k = (radius(y + 0.01) - radius(y - 0.01)) / 0.02,
                    N = vec(Math.sin(a), -k, Math.cos(a)).normalize();
                  return into.put(
                    {
                      p: [Math.sin(a) * r0, y, Math.cos(a) * r0],
                      n: [N.x, N.y, N.z],
                      ink: blend(c, ink("#c99a7c"), 0.14 * (1 - smooth(foot, foot + 0.3, y))),
                      skin: [a * r0, y],
                      open: shade(y),
                    },
                    "plaster",
                    3,
                  );
                });
              });
            for (let i = 0; i < rows; i++)
              for (let j = 0; j < cols; j++)
                into.quad(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
          }
        }
        const rings =
            str(v, "bands") === "spiral" && stripes ? [] : ys.map(({ y }) => hoop(radius(y), y, around)),
          tone = new Map(rings.flatMap((l, i) => l.map((p) => [p, ys[i].red] as const)));
        if (rings.length)
          loft(into, rings, {
            stuff: "plaster",
            ink: (p) => {
              const c = tone.get(p) ? red : white;
              return blend(c, ink("#c99a7c"), 0.14 * (1 - smooth(foot, foot + 0.3, p.y)));
            },
            open: (p) => shade(p.y),
            lid: true,
          });
      }
      if (plinthy) {
        if (far)
          loft(
            into,
            [0, foot].map((y) => hoop(radius(y) + 0.02, y, around)),
            { stuff: "stone", ink: () => ink(stone.base) },
          );
        else {
          const wrap = drum(radius, Math.PI, low);
          ringBed(into, wrap, { low, foot, door: doorW, stone, detail });
          courses(into, {
            wrap,
            x0: -Math.PI * low,
            x1: Math.PI * low,
            y0: -0.04,
            y1: foot,
            size: 0.145,
            colours: stone,
            seed: look + 12,
            detail,
            lift: 0.028,
            curl: 0.12,
            skip: (x, y) => Math.PI * low - Math.abs(x) < doorW / 2 + 0.05 && y < doorH,
            open: (_, y) => 0.6 + 0.4 * smooth(0, 0.16, y),
          });
        }
      }
      yield;
      door(into, {
        wrap: drum((y) => radius(y) + 0.03, 0),
        kind: fit.door,
        wide: doorW,
        tall: doorH,
        wood: fit.paint ?? doorInk(wood.base),
        stone: v.surround === "wood" ? undefined : stone,
        frame: wood,
        deep: striped || bare ? undefined : 0.03,
        seed: look + 35,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      stoop(into, 0, radius(0) + 0.02, doorW, stone, look, detail);
      into.zone = "trim";
      if (home) {
        const light = striped ? wall : wallOf(v, SKIN, wall.kind),
          brick = cover.colour;
        yield* cabin(
          l,
          place([home.x, 0, home.z], (home.side * Math.PI) / 2),
          {
            w: home.w,
            d: home.d,
            tall: home.tall,
            pitch: 0.72,
            skin: light,
            cover: { ...cover, colour: brick },
            fit,
            wood,
            foot: plinthed(light) ? 0.14 : 0,
            front: 1,
            side: 1,
            seed: look + 90,
          },
          detail,
        );
      }
      leanOn(l, props, look, detail);
      yield;
      if (on(v, "clutter")) {
        const f = drum(radius, ring.a)(0, ring.y),
          R = Math.min(0.13, low * 0.3);
        lifebuoy(
          into,
          new T.Matrix4()
            .makeBasis(f.X, f.Y, f.N)
            .setPosition(f.o.addScaledVector(f.N, R * 0.27 + (striped ? 0.004 : 0.03))),
          R,
          detail,
        );
      }
      glaze(l, bare ? { ...fit, deep: undefined } : fit, panes, { wood, detail, seed: look });
      /* 台子：一圈木托撑着一块圆木板 */
      const c = wooden(wood, 0.4),
        top = blend(c.face, ink(wood.light), 0.4);
      turned(
        into,
        [
          [high * 0.9, H - 0.045],
          [ledge - 0.012, H - 0.045],
          [ledge, H - 0.03],
          [ledge, floor - 0.012],
          [ledge - 0.012, floor],
          [0, floor],
        ],
        far ? 12 : 28,
        {
          stuff: "wood",
          crisp: true,
          ink: (_, m) => (m.y > 0.9 ? top : m.y < -0.9 ? c.side : Math.abs(m.y) > 0.3 ? c.edge : c.face),
        },
      );
      if (!far) {
        const m = Math.max(6, Math.round((high * 6.28) / 0.32));
        for (let i = 0; i < m; i++) {
          const a = ((i + 0.5) / m) * Math.PI * 2;
          bracket(
            into,
            [Math.sin(a) * high, H - 0.075, Math.cos(a) * high],
            a,
            [0.06, 0.09, (ledge - high) * 0.86],
            wood,
            look + i,
          );
        }
      }
      if (on(v, "rail")) {
        const R = ledge - 0.03,
          posts = far ? 0 : Math.max(8, Math.round((R * 6.28) / 0.2)),
          h = 0.17;
        for (let i = 0; i < posts; i++) {
          const a = (i / posts) * Math.PI * 2 + 0.2;
          timber(
            into,
            [
              vec(Math.sin(a) * R, floor - 0.01, Math.cos(a) * R),
              vec(Math.sin(a) * R, floor + h, Math.cos(a) * R),
            ],
            {
              wide: 0.032,
              tall: 0.032,
              colours: wood,
              seed: look * 3 + i,
            },
          );
        }
        ringBeam(into, R, floor + h, { wide: 0.045, tall: 0.036, wood, seed: look + 50, bits: far ? 3 : 8 });
      }
      yield;
      /* 灯室：一圈玻璃，几根竖框。玻璃到了夜里自己会亮 */
      const bars = far ? 4 : 8,
        y0 = floor,
        y1 = floor + roomH + 0.03;
      turned(
        into,
        [
          [room + 0.02, y0],
          [room + 0.02, y0 + 0.045],
          [room + 0.004, y0 + 0.056],
        ],
        far ? 10 : 24,
        { stuff: "wood", crisp: true, ink: (_, m) => (m.y > 0.4 ? c.edge : c.face) },
      );
      /* 每两根竖框之间一块平玻璃，正中立着一只大透镜 */
      ceiling(into, y1, room, bars * 2, 0, "#d8b890");
      const size = Math.min(room, (y1 - y0) / 2) * 0.94,
        lens = y0 + 0.03 + size * 0.9;
      turned(
        into,
        [
          [size * 0.62, y0],
          [size * 0.5, y0 + 0.012],
          [size * 0.34, y0 + 0.02],
          [size * 0.5, y0 + 0.05],
          [0, y0 + 0.052],
        ],
        far ? 6 : 14,
        { stuff: "plaster", ink: (t) => blend(ink("#a87650"), ink("#e6bd7c"), t * 0.8) },
      );
      for (let i = 0; i < bars; i++) {
        const [a, b] = [i - 0.5, i + 0.5].map((k) => (k / bars) * Math.PI * 2),
          at = (q: number, y: number) => vec(Math.sin(q) * room, y, Math.cos(q) * room);
        lampGlass(into, [at(a, y0), at(b, y0), at(b, y1), at(a, y1)], {
          heart: vec(0, lens, 0),
          kind: "lens",
          ink: ink("#ffe3a6"),
          look: glassOf(v),
          size,
          seed: look * 9 + i,
        });
      }
      for (let i = 0; i < bars; i++) {
        const a = ((i + 0.5) / bars) * Math.PI * 2,
          p = (y: number) => vec(Math.sin(a) * room, y, Math.cos(a) * room);
        timber(into, [p(y0), p(y1)], {
          wide: 0.032,
          tall: 0.03,
          up: vec(Math.sin(a), 0, Math.cos(a)),
          colours: wood,
          seed: look + i,
        });
      }
      yield* roof.body(l, detail);
      finial(
        into,
        [0, spireAt(cover, skin.at(0, 0.999).y - 0.018), 0],
        0.065,
        "ball",
        woodInk(cover.colour),
        detail,
      );
      if (!far && look % 5 === 4) {
        /* 有一座在栏杆上晾着一只救生圈 */
        const g = new T.TorusGeometry(0.062, 0.021, 7, 16),
          a = 0.55,
          R = ledge + 0.01,
          m = place([Math.sin(a) * R, floor + 0.085, Math.cos(a) * R], a),
          P = g.attributes.position,
          N = g.attributes.normal,
          N3 = new T.Matrix3().getNormalMatrix(m),
          ids = Array.from({ length: P.count }, (_, i) => {
            const p = new T.Vector3().fromBufferAttribute(P as T.BufferAttribute, i),
              q = new T.Vector3().fromBufferAttribute(N as T.BufferAttribute, i).applyMatrix3(N3),
              turn = Math.floor(((Math.atan2(p.y, p.x) / (Math.PI * 2) + 1.0625) * 8) % 8);
            p.applyMatrix4(m);
            return into.put(
              { p: [p.x, p.y, p.z], n: [q.x, q.y, q.z], ink: turn % 2 ? white : red, skin: [p.x, p.y] },
              "plaster",
            );
          }),
          ix = g.index!;
        for (let i = 0; i < ix.count; i += 3)
          into.tri(ids[ix.getX(i)], ids[ix.getX(i + 1)], ids[ix.getX(i + 2)]);
        g.dispose();
      }
    },
  };
};
export const lighthouse = house({
  id: "lighthouse",
  name: "灯塔",
  staging: { as: ["hero"], mood: ["coast"], wide: 1.15 },
  knobs: [
    roams(metres("tall", "塔身多高", 0.9, 3, 1.62, 0.02), [1.2, 2.3]),
    roams(metres("wide", "多粗", 0.7, 1.8, 1.14, 0.02), [0.92, 1.4]),
    {
      t: "num",
      key: "narrow",
      name: "往上收多少",
      min: 0,
      max: 0.5,
      step: 0.01,
      at: 0.36,
      d: 2,
      roam: [0.14, 0.48],
    },
    ...wallKnobs(SKIN),
    { ...count("stripes", "几道条纹", 0, 5, 2), needs: PAINTED, roam: [1, 4] } as Knob,
    {
      t: "sel",
      key: "bands",
      name: "条纹怎么走",
      zone: "wall",
      at: "rings",
      needs: PAINTED,
      options: [
        ["rings", "一圈圈"],
        ["spiral", "绕着上"],
      ],
      roam: ["rings", "spiral"],
    },
    { t: "tog", key: "vary", name: "条纹颜色换着来", at: true, needs: PAINTED },
    { ...colour("wall", "墙", PLASTER), needs: PAINTED },
    { ...colour("stripe", "条纹", "#df8068"), needs: PAINTED },
    plinthKnob(0.6, 0.25),
    roams(metres("ledge", "台子伸多远", 0.08, 0.3, 0.17, 0.01), [0.11, 0.25]),
    { t: "tog", key: "rail", name: "栏杆", at: true },
    roams(metres("room", "灯室多高", 0.14, 0.5, 0.31, 0.01), [0.24, 0.42]),
    ...coverKnobs(COVER),
    roams(steep(40, 20, 60), [28, 56]),
    {
      t: "sel",
      key: "cap",
      name: "灯室的帽子",
      zone: "roof",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["cone", "尖帽"],
        ["dome", "圆帽"],
      ],
      roam: ["mix", "cone", "dome"],
    },
    { t: "tog", key: "home", name: "旁边的小屋", zone: "whole", at: false, roam: 0.5 },
    { t: "num", key: "bright", name: "灯多亮", min: 0, max: 3, step: 0.1, at: 0.6, d: 1 },
    metres("reach", "照多远", 0.5, 4, 2, 0.1),
    roams(count("windows", "几扇窗", 0, 4, 2), [1, 3]),
    ...fitKnobs({ door: "arch", pane: "arch", box: false }),
    CLUTTER,
    colour("wood", "木头", WOOD),
  ],
  build,
  parts: (v) => coverPieces(coverOf(v, COVER), 0.6),
});

export default lighthouse;
