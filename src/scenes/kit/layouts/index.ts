/** 全部布局。随机场景从这里抽：moods 是适合哪些气氛，size 是只适合小块（plot）还是草坡（meadow） */
import type { Cast } from "../parts";
import type { Plan } from "../plan";
import { avenue, fields, homestead, lane, market, orchard, plots } from "./rows";
import { beach, brook, harbour, lakeside, valley } from "./water";
import { camp, crossing, glade, hilltop, ruin } from "./wilds";
import { court, square, walled, yard } from "./yards";

export * from "./rows";
export * from "./water";
export * from "./wilds";
export * from "./yards";
export type Layout = {
  run(s: Plan, c?: Cast): void;
  moods: string[];
  size?: "plot" | "meadow";
  /** 抽到的份量 */ luck?: number;
};
export const LAYOUTS: Record<string, Layout> = {
  yard: { run: yard, moods: ["village", "farm", "garden", "winter", "town"], luck: 2 },
  square: { run: square, moods: ["town", "garden", "village", "festival"] },
  walled: { run: walled, moods: ["east", "garden"] },
  court: { run: court, moods: ["village", "east", "garden"], size: "meadow" },
  lakeside: { run: lakeside, moods: ["valley", "east", "coast", "camp"] },
  brook: { run: brook, moods: ["valley", "village", "east", "farm"] },
  valley: { run: valley, moods: ["valley", "ruin", "wild", "camp"] },
  harbour: { run: harbour, moods: ["coast"], size: "meadow" },
  beach: { run: beach, moods: ["coast"], size: "meadow" },
  lane: { run: lane, moods: ["town", "village", "winter"], size: "meadow" },
  market: { run: market, moods: ["festival", "town"], size: "meadow" },
  orchard: { run: orchard, moods: ["farm"], size: "meadow" },
  plots: { run: plots, moods: ["farm"] },
  fields: { run: fields, moods: ["farm"], size: "meadow" },
  homestead: { run: homestead, moods: ["farm", "village"], size: "plot" },
  avenue: { run: avenue, moods: ["garden", "east", "winter", "wild"] },
  glade: { run: glade, moods: ["wild", "ruin", "camp", "east"] },
  hilltop: { run: hilltop, moods: ["ruin", "farm", "coast", "winter"], size: "meadow" },
  ruin: { run: ruin, moods: ["ruin"], luck: 2 },
  camp: { run: camp, moods: ["camp"], luck: 2 },
  crossing: { run: crossing, moods: ["village", "farm", "wild", "town"] },
};
