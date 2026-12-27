import type { Lump } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { StoneInk } from "../../engine/kit/stone";
import { str, type Detail, type Knob, type Values } from "../../engine/things/types";
import { BLOOMS, planter } from "./bits";
import { liftOf, rocky, type Hole, type Wall } from "./clad";
import { GLASS } from "./common";
import { glassKnobs, glassOf, PLAIN, type GlassLook } from "./glass";
import { DOORS, paneHole, paneSize, windowAt, WINDOWS, type DoorKind, type WindowKind } from "./openings";
import { drum, type Wrap } from "./slab";
import { woodInk } from "./wall";

/** 门窗也是换着来的：门的样子、窗的样子、门窗套、窗板、窗台花箱，每座房子用同一套旋钮 */
export type FitSpec = {
  /** 门本来的样子。没有门的不写 */ door?: DoorKind;
  /** 窗本来的样子。mix 是这座房子自己的搭配，跟着种子换 */ pane?: WindowKind | "mix";
  /** 本来有没有窗板、花箱。不写就是装不下，不列出来；mix 是有的有 */ shutter?: boolean;
  box?: boolean | "mix";
  /** 几成是有花箱的，平常 0.45。一箱花六七百个面，面数紧的房子写小一点 */ boxed?: number;
  /** 换种子时门、窗从哪几种里抽。不写就是本来那种多占几份，合得来的几种各一份；写空的就是不换 */ doors?: DoorKind[];
  panes?: (WindowKind | "mix")[];
};
const pairs = (l: Record<string, string>) => Object.entries(l) as [string, string][];
export const fitKnobs = (o: FitSpec): Knob[] => [
  ...(o.door
    ? [
        {
          t: "sel",
          key: "door-kind",
          name: "门的样子",
          zone: "open",
          at: o.door,
          options: pairs(DOORS),
          looks: "door",
          roam: o.doors ?? [o.door, o.door, "arch", "flat", "dutch", "glass", "round"],
        } as Knob,
        {
          t: "tog",
          key: "door-paint",
          name: "门刷了漆",
          zone: "open",
          more: true,
          at: false,
          roam: 0.45,
        } as Knob,
      ]
    : []),
  ...(o.pane
    ? [
        {
          t: "sel",
          key: "pane",
          name: "窗的样子",
          zone: "open",
          at: o.pane,
          options: [...(o.pane === "mix" ? [["mix", "混着"] as [string, string]] : []), ...pairs(WINDOWS)],
          looks: "window",
          roam: o.panes ?? [o.pane, o.pane, "arch", "square", "wide", "lattice", "round"],
        } as Knob,
      ]
    : []),
  {
    t: "sel",
    key: "surround",
    name: "门窗套",
    zone: "open",
    more: true,
    at: "auto",
    options: [
      ["auto", "跟着墙"],
      ["stone", "石头"],
      ["wood", "木头"],
    ],
  },
  ...(o.shutter === undefined
    ? o.door
      ? [{ t: "col", key: "shutters", name: "门的漆", zone: "open", more: true, at: "#98ac9d" } as const]
      : []
    : [
        { t: "tog", key: "shutter", name: "窗板", zone: "open", at: o.shutter, roam: 0.5 } as const,
        { t: "col", key: "shutters", name: "窗板颜色", zone: "open", more: true, at: "#98ac9d" } as const,
      ]),
  ...(o.box === undefined
    ? []
    : o.box === "mix"
      ? [
          {
            t: "sel",
            key: "box",
            name: "窗台花箱",
            zone: "open",
            at: "mix",
            options: [
              ["mix", "有的有"],
              ["yes", "都有"],
              ["no", "不要"],
            ],
            roam: ["mix", "yes", "no"],
          } as Knob,
        ]
      : [
          { t: "tog", key: "box", name: "窗台花箱", zone: "open", at: o.box, roam: o.boxed ?? 0.45 } as const,
        ]),
  ...(o.pane ? glassKnobs(PLAIN) : []),
];
export type Fit = {
  door: DoorKind;
  /** 挑定的窗。空着就是照房子自己的搭配 */ pane?: WindowKind;
  /** 门、窗各配不配石套 */ stone?: StoneInk;
  sill?: StoneInk;
  shutter?: WoodInk;
  /** 门刷了漆，和窗板一个颜色 */ paint?: WoodInk;
  /** 门窗离底墙多远，后面垫多厚 */ lift: number;
  deep?: number;
  /** 玻璃多透、多反光、屋里东西多少 */ look: GlassLook;
};
/** 门窗怎么装，看人挑了什么，也看墙是什么料：木墙配木框，石墙连窗也配石套 */
export const fitOf = (v: Values, w: Wall, /** 墙中间鼓出来多少 */ bulge = 0): Fit => {
  const woody = w.kind === "board" || w.kind === "lap" || w.kind === "log",
    flat = w.kind === "plaster" || w.kind === "timber",
    trim = v.surround,
    pane = v.pane as WindowKind | "mix" | undefined;
  return {
    door: (v["door-kind"] as DoorKind | undefined) ?? "arch",
    pane: pane === "mix" ? undefined : pane,
    stone: trim === "stone" || (trim !== "wood" && !woody) ? w.stone : undefined,
    sill: trim === "stone" || (trim !== "wood" && rocky(w)) ? w.stone : undefined,
    shutter: v.shutter ? woodInk(str(v, "shutters")) : undefined,
    paint: v["door-paint"] ? woodInk(str(v, "shutters")) : undefined,
    lift: liftOf(w) + bulge,
    deep: flat ? undefined : liftOf(w) + bulge,
    look: glassOf(v),
  };
};

/* ---------- 一座房子的窗 ---------- */
export type Pane = {
  /** 贴着哪面墙（底墙），方房子再写是第几面：前、右、后、左 */ on: Wrap;
  side?: number;
  /** 圆墙：半径、转到几度。往外垫的时候半径跟着变大，窗才和墙一样弯 */ ring?: [
    radius: (y: number) => number,
    turn: number,
  ];
  x: number;
  y: number;
  kind: WindowKind;
  size: number;
  seed: number;
  /** 旁边够宽，装得下窗板 */ roomy?: boolean;
  /** 要不要花箱，写第几只：花的颜色跟着换。wide 是多宽、low 是离窗子正中多低，不写跟着窗走 */ box?: number;
  wide?: number;
  low?: number;
  /** 灰泥墙上离墙多远 */ lift?: number;
  /** 不管墙是什么料，自己配石套 */ stone?: StoneInk;
  /** 就照 lift 贴，后面不垫：木屋的窗本来就直接钉在板面上 */ bare?: boolean;
};
/** 圆墙上的一扇窗贴在哪 */
export const onRing = (radius: (y: number) => number, turn: number): Pick<Pane, "on" | "ring"> => ({
  on: drum(radius, turn),
  ring: [radius, turn],
});
/** 房子自己的四面墙上，哪些地方让门窗占了 */
export const holesOf = (f: Fit, panes: Pane[], door?: Hole): Hole[][] =>
  [0, 1, 2, 3].map((k) => [
    ...(k === 0 && door ? [door] : []),
    ...panes.filter((p) => p.side === k).map((p) => holeOf(f, p)),
  ]);
export const holeOf = (f: Fit, p: Pane): Hole => {
  const h = paneHole(p.x, p.y, p.kind, p.size);
  return p.roomy && f.shutter && p.kind !== "round" ? { ...h, wide: h.half * 2.04 + 0.03 } : h;
};
/** 往外垫一层再贴 */
export const proud =
  (wrap: Wrap, by: number): Wrap =>
  (x, y) => {
    const q = wrap(x, y);
    return { ...q, o: q.o.addScaledVector(q.N, by) };
  };
/** 把一排窗装上去，连窗板和花箱 */
export const glaze = (
  l: Lump,
  f: Fit,
  panes: Pane[],
  o: { wood: WoodInk; detail: Detail; glass?: string; seed?: number },
) => {
  /* 一座房子窗多的时候，方窗用中间那一级：直边直角，近看也一样 */
  const plain = panes.length > 6 && o.detail === 0,
    boxes = panes.filter((p) => p.box !== undefined).length;
  for (const p of panes) {
    const deep = p.bare ? undefined : f.deep,
      out = deep ? f.lift : (p.lift ?? 0.011);
    windowAt(l.solid, {
      wrap: p.ring ? drum((y) => p.ring![0](y) + out, p.ring[1]) : proud(p.on, out),
      x: p.x,
      y: p.y,
      kind: p.kind,
      size: p.size,
      wood: o.wood,
      stone: p.stone ?? f.sill,
      glass: o.glass ?? GLASS,
      look: f.look,
      shutter: p.roomy ? f.shutter : undefined,
      deep,
      seed: p.seed,
      detail: plain && ["square", "wide", "lattice"].includes(p.kind) ? 1 : o.detail,
    });
    if (p.box === undefined) continue;
    const { w, h } = paneSize(p.kind, p.size),
      q = p.on(p.x, p.y - (p.low ?? h / 2 + 0.045));
    q.o.addScaledVector(q.N, out);
    planter(l, {
      at: [q.o.x, q.o.y, q.o.z],
      yaw: Math.atan2(q.N.x, q.N.z),
      wide: p.wide ?? Math.max(0.2, w * 1.42),
      wood: o.wood,
      bloom: BLOOMS[((((o.seed ?? 0) + p.box) % BLOOMS.length) + BLOOMS.length) % BLOOMS.length],
      seed: (o.seed ?? 0) * 9 + p.box,
      sparse: boxes > 2 ? 0.62 : 1,
      detail: o.detail,
    });
  }
};
