import { num, type Asset, type Knob, type Values, type Zone } from "../engine/things/types";

/*
 * 会动的东西，每件多两三个数：晃动幅度、回弹时长；长着秆子、枝干的再多一个软硬。收在“更多”里。
 * 它们只管碰到以后怎么动，不管样子，所以不交给 pieces 和 lay：拖着它的时候，一块网格都不用重造。
 */
const times = { t: "num", step: 0.05, at: 1, u: "倍", d: 2, more: true } as const,
  knobsOf = (zone: Zone): Knob[] => [
    {
      ...times,
      key: "give",
      name: "晃动幅度",
      min: 0.2,
      max: 2,
      zone,
    },
    { ...times, key: "linger", name: "回弹时长", min: 0.3, max: 3, zone },
  ],
  FIRM: Knob = {
    t: "num",
    key: "firm",
    name: "软硬",
    min: 0,
    max: 1,
    step: 0.05,
    at: 0.5,
    d: 2,
    zone: "trunk",
    more: true,
  },
  /** 树、灌木、花草都会晃；别的一样样列出来 */
  KIN = new Set(["tree", "shrub", "plant"]),
  MORE = new Set(
    (
      "hammock tent campfire mushrooms balloon kite little-stage market-stall seesaw swing well parasol bicycle gramophone " +
      "weathervane clothesline raft rowboat lily lotus reeds barrel crate gift-pile pumpkins pot pots cart sleigh ladder easel " +
      "spyglass book-stack beehive woodpile stone-lantern hanging-lamp path-lamp paper-lantern street-lamp signpost birdhouse " +
      "mailbox picnic veg-plot scarecrow string-lights grape-arbor flower-bed flower-arch"
    ).split(" "),
  ),
  bare = (v: Values) => {
    const { give: _, linger: __, firm: ___, ...rest } = v;
    return rest;
  };

/** 会动的，添上那两个数 */
export const withFeel = (a: Asset): Asset =>
  (a.sways ?? (KIN.has(a.group) || MORE.has(a.id)))
    ? {
        ...a,
        knobs: [...a.knobs, ...(KIN.has(a.group) ? [FIRM, ...knobsOf("trunk")] : knobsOf("whole"))],
        aim: a.aim && ((site, v, world) => a.aim!(site, bare(v), world)),
        pieces: (v) => a.pieces(bare(v)),
        lay: (site, v, world) => ({
          ...a.lay(site, bare(v), world),
          feel: {
            give: num(v, "give"),
            linger: num(v, "linger"),
            firm: (v.firm as number | undefined) ?? 0.5,
          },
        }),
      }
    : a;
