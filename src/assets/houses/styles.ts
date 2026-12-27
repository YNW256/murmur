import type { Asset } from "../../engine/things/types";

/**
 * 每座房子几套现成的搭配，界面在参数卡最上面排成一排。只写和默认不一样的数。
 * 搭的时候想着三样：墙和屋顶一冷一暖、一深一浅；门窗跟着墙的脾气；一套里最多两种花样。
 */
type Styles = NonNullable<Asset["styles"]>;
const SKY = "#8fa7b5",
  /** 仓房那种旧红漆 */ BARN_RED = "#b3664f";
export const STYLES: Record<string, Styles> = {
  cottage: [
    { name: "石头小屋", values: { skin: "rubble", cover: "slate", pane: "arch", stack: true } },
    {
      name: "刷白木屋",
      values: { skin: "lap", cover: "shake", pane: "square", shutters: SKY, box: true, "door-kind": "glass" },
    },
    {
      name: "砖房",
      values: { skin: "brick", cover: "slate", pane: "wide", shutter: false, box: true, "door-kind": "flat" },
    },
    { name: "圆木屋", values: { skin: "log", cover: "shake", pane: "square", shutter: false, plinth: 0.16 } },
    { name: "草顶圆门", values: { cover: "turf", "door-kind": "round", pane: "round", plinth: 0.2 } },
  ],
  hut: [
    { name: "圆木草顶", values: { skin: "log", cover: "turf" } },
    { name: "茅草砖屋", values: { skin: "brick", cover: "straw", pane: "lattice" } },
    {
      name: "白板小屋",
      values: { skin: "lap", cover: "slate", pane: "arch", shutter: true, plinth: 0.14, wood: "#c79a74" },
    },
    { name: "石头矮屋", values: { skin: "rubble", cover: "shake", "door-kind": "round" } },
  ],
  "timbered-house": [
    { name: "砖木楼", values: { skin: "brick", cover: "slate" } },
    { name: "白板楼", values: { skin: "lap", cover: "shake", shutter: true, wood: "#a9805f" } },
    { name: "圆木楼", values: { skin: "log", cover: "shake", box: false } },
    { name: "石脚草顶", values: { skin: "rubble", cover: "straw", pane: "lattice" } },
  ],
  "thatched-cottage": [
    { name: "毛石屋", values: { skin: "rubble", pane: "arch" } },
    { name: "木架草屋", values: { skin: "timber", pane: "lattice", box: "yes" } },
    { name: "草皮屋", values: { skin: "log", cover: "turf", "door-kind": "round" } },
    { name: "白板瓦顶", values: { skin: "lap", cover: "tile", pane: "square", shutter: true } },
  ],
  "mushroom-house": [
    { name: "红伞", values: { "door-kind": "round", vary: false } },
    { name: "金伞", values: { vary: false, cap: "#dfa856", pane: "lattice", box: true } },
    { name: "蓝伞", values: { vary: false, cap: "#7f9fc0", pane: "arch", "door-kind": "glass" } },
  ],
  barn: [
    { name: "红板仓", values: { skin: "lap", paint: BARN_RED, cover: "shake", shake: "#a98a72" } },
    { name: "圆木仓", values: { skin: "log", cover: "turf", wood: "#d9b48f" } },
    { name: "石头仓", values: { skin: "rubble", cover: "slate" } },
    { name: "砖仓", values: { skin: "brick", cover: "tile", roof: "#8f979c", pane: "wide" } },
  ],
  coop: [
    { name: "白鸡舍", values: { skin: "lap", cover: "slate", wood: "#c0906c" } },
    { name: "圆木舍", values: { skin: "log", cover: "turf" } },
    { name: "草顶舍", values: { cover: "straw", pane: "arch" } },
  ],
  mill: [
    { name: "石磨坊", values: { skin: "rubble", cover: "shake" } },
    { name: "白板磨坊", values: { skin: "lap", cover: "slate" } },
    { name: "砖磨坊", values: { skin: "brick", cover: "shake" } },
    { name: "草顶磨坊", values: { cover: "straw", pane: "round" } },
  ],
  tower: [
    { name: "红砖塔", values: { skin: "brick", cover: "slate" } },
    { name: "白塔", values: { skin: "plaster", cover: "tile", box: true } },
    { name: "草顶塔", values: { skin: "block", cover: "turf", "door-kind": "round" } },
    { name: "木塔", values: { skin: "board", cover: "shake", pane: "square" } },
  ],
  lighthouse: [
    { name: "红砖灯塔", values: { skin: "brick", cover: "slate" } },
    { name: "白板灯塔", values: { skin: "lap" } },
    { name: "石头灯塔", values: { skin: "rubble", cover: "shake" } },
    { name: "红白条", values: { skin: "paint", vary: false, stripes: 3 } },
    {
      name: "蓝白条",
      values: { skin: "paint", vary: false, stripe: "#7f9fb6", stripes: 3, roof: "#8aa2b0" },
    },
  ],
  treehouse: [
    { name: "白板树屋", values: { skin: "lap", cover: "shake", shutter: true, pane: "square" } },
    { name: "圆木树屋", values: { skin: "log", cover: "turf" } },
    { name: "草顶树屋", values: { cover: "straw", pane: "arch", box: true } },
  ],
  "tea-house": [
    { name: "茅草茶亭", values: { cover: "straw" } },
    { name: "筒瓦茶亭", values: { cover: "pan" } },
    { name: "木瓦茶亭", values: { cover: "shake", shake: "#a08470" } },
  ],
  pavilion: [
    { name: "茅草亭", values: { cover: "straw" } },
    { name: "草顶亭", values: { cover: "turf" } },
    { name: "石片亭", values: { cover: "slate", wood: "#a97f62" } },
    { name: "木瓦亭", values: { cover: "shake" } },
  ],
  arcade: [
    { name: "石拱草顶", values: { kind: "stone", cover: "turf" } },
    { name: "石拱筒瓦", values: { kind: "stone", cover: "pan" } },
    { name: "木瓦廊", values: { kind: "wood", cover: "shake" } },
    { name: "茅草廊", values: { kind: "wood", cover: "straw" } },
  ],
  gatehouse: [
    { name: "草顶门楼", values: { cover: "turf" } },
    { name: "木瓦门楼", values: { cover: "shake" } },
    { name: "石片门楼", values: { cover: "slate" } },
  ],
  well: [
    { name: "砖井", values: { skin: "brick", cover: "shake" } },
    { name: "草顶井", values: { skin: "rubble", cover: "turf" } },
    { name: "茅草井", values: { cover: "straw" } },
  ],
  chapel: [
    { name: "石头教堂", values: { skin: "rubble", cover: "slate", pane: "gothic" } },
    { name: "红砖教堂", values: { skin: "brick", cover: "slate", pane: "arch" } },
    { name: "白板教堂", values: { skin: "lap", cover: "shake", pane: "gothic", "door-kind": "double" } },
    { name: "草顶教堂", values: { skin: "board", cover: "turf", boards: "#a87a5e", pane: "lattice" } },
  ],
  "bell-tower": [
    { name: "红砖钟塔", values: { skin: "brick", cover: "slate" } },
    { name: "毛石钟塔", values: { skin: "rubble", cover: "shake" } },
    { name: "白墙钟塔", values: { skin: "plaster", cover: "tile" } },
    { name: "草顶钟塔", values: { cover: "turf", pitch: 32 }, wild: 0.6 },
  ],
  "city-wall": [
    { name: "红砖城", values: { skin: "brick", cover: "slate" } },
    { name: "毛石城", values: { skin: "rubble", cover: "shake" } },
    { name: "圆塔城", values: { kind: "round", top: "tiled", cover: "pan" } },
    { name: "草顶城", values: { skin: "rubble", top: "tiled", cover: "turf" } },
  ],
  "city-gate": [
    { name: "红砖城", values: { skin: "brick", cover: "slate" } },
    { name: "毛石城", values: { skin: "rubble", cover: "shake" } },
    { name: "圆塔城", values: { kind: "round", top: "tiled", cover: "pan" } },
    {
      name: "草顶城",
      values: { skin: "rubble", top: "tiled", cover: "turf", pitch: 34, cloth: "#e6b65c" },
      wild: 0.6,
    },
  ],
  castle: [
    { name: "红砖堡", values: { skin: "brick", cover: "slate" } },
    { name: "毛石堡", values: { skin: "rubble", cover: "shake" } },
    { name: "青顶堡", values: { cover: "slate", cloth: "#7f9fb6" } },
    { name: "四塔堡", values: { plan: "quad", crown: "roof", teeth: "point" } },
  ],
  "long-house": [
    { name: "石头长屋", values: { skin: "rubble", cover: "slate" } },
    { name: "白板长屋", values: { skin: "lap", cover: "shake", pane: "square" } },
    { name: "砖长屋", values: { skin: "brick", cover: "slate", pane: "wide" } },
    { name: "圆木长屋", values: { skin: "log", cover: "turf", pane: "square" } },
    { name: "木架草顶", values: { skin: "timber", cover: "straw", pane: "lattice" } },
  ],
  /* 下面八座的差别不在墙和瓦上，是形状和颜色一起换。种子自己已经换得够开，不再从这里抽 */
  greenhouse: [
    { name: "原木花房", values: { timber: "wood", pitch: 30, wide: 1.6, plinth: 0.32 }, wild: 0 },
    {
      name: "尖顶花房",
      values: { timber: "white", pitch: 52, wide: 1.1, deep: 1.7, cell: 0.38, plinth: 0.1 },
      wild: 0,
    },
    { name: "粉框花房", values: { timber: "white", frame: "#e8b9b0", tall: 0.96, cell: 0.44 }, wild: 0 },
    {
      name: "青框长房",
      values: { timber: "white", frame: "#a9c4b8", deep: 2.2, tall: 0.68, pitch: 34 },
      wild: 0,
    },
  ],
  pergola: [
    { name: "紫藤拱廊", values: { bloom: "wisteria", arch: 0.36, hang: 1.3 }, wild: 0 },
    { name: "蔷薇石廊", values: { bloom: "rose", post: "stone", wide: 1.04 }, wild: 0 },
    {
      name: "白木花廊",
      values: { bloom: "rose", rose: "#f6cdb4", wood: "#efe0cb", arch: 0.2, bars: 6 },
      wild: 0,
    },
    { name: "青藤架", values: { bloom: "none", vine: 1.5, thick: 0.11, bars: 3 }, wild: 0 },
  ],
  "market-stall": [
    {
      name: "果子推车",
      values: { wheels: true, wide: 1, tent: "lean", vary: false, cloth: "#7fae9f" },
      wild: 0,
    },
    {
      name: "节日长摊",
      values: { wide: 1.9, bunting: true, vary: false, cloth: "#e0b060", goods: 6 },
      wild: 0,
    },
    {
      name: "高脚蓝棚",
      values: { rise: 0.44, tall: 1.12, over: 0.28, vary: false, cloth: "#8fa8c9", stripes: 5 },
      wild: 0,
    },
    {
      name: "紫布矮摊",
      values: { tent: "lean", tall: 0.8, wide: 1.44, vary: false, cloth: "#b98aa6", clutter: true },
      wild: 0,
    },
    {
      name: "红伞小摊",
      values: { tent: "umbrella", wide: 1.1, vary: false, cloth: "#e07f69", goods: 4 },
      wild: 0,
    },
  ],
  yurt: [
    { name: "大小两座", values: { camp: "twin", top: "pipe", vary: false, trim: "#6f9bb0" }, wild: 0 },
    {
      name: "木台毡房",
      values: { deck: 0.2, hood: "gable", vary: false, trim: "#7fa274", dyed: true },
      wild: 0,
    },
    {
      name: "花顶毡房",
      values: { dyed: true, rise: 0.74, round: 0.1, lace: 0.2, vary: false, trim: "#d9a14e" },
      wild: 0,
    },
    {
      name: "矮圆毡房",
      values: { wide: 1.76, tall: 0.48, rise: 0.34, round: 0.9, hood: "cloth", felt: "#e6d6c2" },
      wild: 0,
    },
  ],
  "boot-house": [
    {
      name: "高筒靴",
      values: { tall: 1.68, wide: 0.72, toe: 0.5, laces: 6, leather: "#9c7a62", roof: "#c4816c" },
      wild: 0,
    },
    {
      name: "蓝矮靴",
      values: { tall: 0.96, wide: 0.92, foot: 0.58, toe: 0.78, leather: "#8fa3ae", "cuff-tall": 0.3 },
      wild: 0,
    },
    {
      name: "红雨靴",
      values: { leather: "#c98672", "cuff-tall": 0.08, laces: 2, patch: false, pitch: 34 },
      wild: 0,
    },
    { name: "草顶靴", values: { cover: "straw", leather: "#a3a878", stack: false, pitch: 42 }, wild: 0 },
  ],
  cafe: [
    {
      name: "蓝白小亭",
      values: { cloth: "#8fa7c0", wall: "#f0e0c6", rise: 0.5, bulge: 0.8, wide: 0.92 },
      wild: 0,
    },
    {
      name: "巧克力亭",
      values: { cloth: "#a97f62", wall: "#f3e9da", cup: 1.5, wide: 1.24, stools: 3 },
      wild: 0,
    },
    {
      name: "黄顶凉亭",
      values: { cloth: "#dcae62", wall: "#b7c6cc", sign: "ball", bulge: -0.3, rise: 0.6, over: 0.36 },
      wild: 0,
    },
    {
      name: "青绿矮亭",
      values: { cloth: "#7f9f98", wall: "#efdccf", sign: "ball", tall: 0.8, rise: 0.2, gap: 1.3, stools: 4 },
      wild: 0,
    },
  ],
  "pumpkin-house": [
    { name: "白南瓜", values: { skin: "#efdcb8", tall: 1.34, wide: 1.2, ribs: 9 }, wild: 0 },
    { name: "青南瓜", values: { skin: "#9db59a", wide: 1.76, tall: 0.92, ribs: 15, stack: false }, wild: 0 },
    { name: "红南瓜", values: { skin: "#d98566", deep: 0.24, ribs: 7, stem: 0.44, kid: false }, wild: 0 },
    {
      name: "金南瓜",
      values: { skin: "#e8bd6c", wide: 1.62, tall: 1.2, "door-kind": "round", leaves: true },
      wild: 0,
    },
  ],
  temple: [
    { name: "圆神殿", values: { plan: "round", ruin: 0.4, tall: 1.2 }, wild: 0 },
    { name: "完整神殿", values: { plan: "long", ruin: 0.1, ivy: 0, steps: 3, stone: "#dcc7a4" }, wild: 0 },
    {
      name: "断柱残垣",
      values: { plan: "long", ruin: 0.95, beam: false, gable: false, ivy: 4, stone: "#bdb7b0" },
      wild: 0,
    },
    {
      name: "灰石高殿",
      values: { plan: "long", tall: 1.5, thick: 0.24, wide: 1.5, ruin: 0.35, stone: "#c3b8ad" },
      wild: 0,
    },
  ],
};
/* 草皮顶、圆木墙面数大，树屋自己的叶子已经不少，少抽一点 */
STYLES.treehouse[1].wild = 0.5;
/* 换种子也会抽到这些，各占一份；房子本来的样子占两份（common.ts 的 plain） */
for (const s of Object.values(STYLES).flat()) s.wild ??= 1;
