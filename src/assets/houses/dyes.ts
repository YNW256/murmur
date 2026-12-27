import { blend, ink } from "../../engine/kit/clay";
import type { Knob } from "../../engine/things/types";

/**
 * 几套搭好的颜色。换种子时屋顶、墙、木头、窗板用同一个骰子（tie），整套一起换，不会各抽各的。
 * 搭的时候想着：屋顶和墙一冷一暖，都偏灰，亮度差得开；窗板跟着屋顶走，或者正好在它对面。
 * 空着的就是房子自己写的那个颜色。
 */
export type Dye =
  | "roof"
  | "shake"
  | "slate"
  | "straw"
  | "turf"
  | "plaster"
  | "stone"
  | "brick"
  | "boards"
  | "paint"
  | "logs"
  | "wood"
  | "shutters";
/** 木头不写死：各座房子的木头有深有浅，这里只说往哪个颜色靠、靠几成 */
type Scheme = Partial<Record<Exclude<Dye, "wood">, string>> & { wood?: [to: string, by: number] };
const PLAIN: Scheme = {},
  /** 砖红屋顶、奶白墙、深胡桃木、灰蓝窗板 */
  RED: Scheme = {
    roof: "#c97663",
    shake: "#a27f6b",
    slate: "#8e989f",
    straw: "#d9aa66",
    turf: "#7fae5c",
    plaster: "#fdf1e2",
    stone: "#b8aaa0",
    brick: "#c98b78",
    boards: "#e0c7a4",
    paint: "#f7f0e4",
    logs: "#a77b5a",
    wood: ["#7d5341", 0.42],
    shutters: "#8fa7b5",
  },
  /** 赭黄屋顶、淡青灰的墙、青绿窗板 */
  OCHRE: Scheme = {
    roof: "#dcae69",
    shake: "#c0a07f",
    slate: "#a5a79e",
    straw: "#e8c07a",
    turf: "#95ba5a",
    plaster: "#edeee0",
    stone: "#bfb09a",
    brick: "#c99c82",
    boards: "#a6bab1",
    paint: "#cddad4",
    logs: "#c29c6e",
    wood: ["#9a7352", 0.3],
    shutters: "#7f9f98",
  },
  /** 青灰屋顶、蜜桃色的墙、砖红窗板 */
  BLUE: Scheme = {
    roof: "#8ea3b4",
    shake: "#9c948e",
    slate: "#8494a3",
    straw: "#d8b680",
    turf: "#7ba872",
    plaster: "#fce0c8",
    stone: "#b3aaa6",
    brick: "#cf9f86",
    boards: "#c68c76",
    paint: "#f4e6d2",
    logs: "#b28a68",
    wood: ["#a9765a", 0.3],
    shutters: "#c98b76",
  },
  /** 苔绿屋顶、奶黄的墙、浅木 */
  MOSS: Scheme = {
    roof: "#9bab7c",
    shake: "#a69a80",
    slate: "#949f94",
    straw: "#dcb468",
    turf: "#8ab65f",
    plaster: "#fbebc8",
    stone: "#b9ab98",
    brick: "#cb9c80",
    boards: "#cda274",
    paint: "#f3e2b8",
    logs: "#b9936a",
    wood: ["#8d6248", 0.34],
    shutters: "#a9805f",
  },
  /** 灰紫屋顶、藕色的墙、雾蓝窗板 */
  MAUVE: Scheme = {
    roof: "#ab92a6",
    shake: "#a59490",
    slate: "#96929f",
    straw: "#dfba82",
    turf: "#86b06a",
    plaster: "#f8e6de",
    stone: "#b5a8a6",
    brick: "#c89a90",
    boards: "#b8a79c",
    paint: "#eddcd6",
    logs: "#ad8a74",
    wood: ["#8f6c62", 0.4],
    shutters: "#98a3ba",
  },
  /** 茅草金的浅瓦、鼠尾草绿的墙 */
  GOLD: Scheme = {
    roof: "#e2ba80",
    shake: "#bfa486",
    slate: "#a4a4a4",
    straw: "#ebca86",
    turf: "#8dbb5c",
    plaster: "#dfe6cf",
    stone: "#beae9e",
    brick: "#cd9e84",
    boards: "#b2bfa2",
    paint: "#d3dcc2",
    logs: "#c49f74",
    wood: ["#8a6047", 0.36],
    shutters: "#c99a62",
  },
  /** 褐瓦、雾蓝的墙 */
  UMBER: Scheme = {
    roof: "#b98a72",
    shake: "#93796a",
    slate: "#8b9094",
    straw: "#cfa468",
    turf: "#79a65a",
    plaster: "#dde6e6",
    stone: "#b0a69c",
    brick: "#bf8a76",
    boards: "#a8b9c0",
    paint: "#c9d6db",
    logs: "#9f7a5e",
    wood: ["#7c5a49", 0.4],
    shutters: "#dcbd84",
  };
/** 平常那套占两份，别的各一份 */
const SCHEMES = [PLAIN, RED, OCHRE, BLUE, PLAIN, MOSS, MAUVE, GOLD, UMBER];
const hex = (to: string, from: string, by: number) => "#" + blend(ink(from), ink(to), by).getHexString();
/** 旋钮的键多半就是颜色的名字。wall 在灰泥房子上是灰泥，在木屋上是木板，由房子自己说 */
const KEYS: Record<string, Dye> = {
  roof: "roof",
  shake: "shake",
  slate: "slate",
  straw: "straw",
  turf: "turf",
  plaster: "plaster",
  stone: "stone",
  brick: "brick",
  boards: "boards",
  paint: "paint",
  logs: "logs",
  shutters: "shutters",
  wood: "wood",
  wall: "plaster",
};
/** 给一座房子的颜色旋钮都写上“还会是哪几种”。own 是键名对不上的那几个，写 null 就是不换 */
export const dyed = (knobs: Knob[], own: Record<string, Dye | null> = {}): Knob[] =>
  knobs.map((k) => {
    const slot = own[k.key] === undefined ? KEYS[k.key] : own[k.key];
    if (k.t !== "col" || !slot || k.roam) return k;
    return {
      ...k,
      tie: "dye",
      roam: SCHEMES.map((s) => {
        if (slot === "wood") return s.wood ? hex(s.wood[0], k.at, s.wood[1]) : k.at;
        return s[slot] ?? k.at;
      }),
    };
  });
