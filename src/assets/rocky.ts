import { dice, type Lump } from "../engine/kit/clay";
import { wearing, wearOn, type Aged, type Wear } from "../engine/kit/wear";
import { tucked } from "../engine/kit/tuck";
import { drain } from "../engine/motion/slices";
import { num, type Asset, type Detail, type Knob, type Piece, type Values } from "../engine/things/types";

/** 石面磨成什么样，平常的数。照着参考图并排调的 */
const WEAR: Wear = { wear: 0.9, flake: 1, nick: 0.5, hatch: 0.5, glint: 0.2, mud: 1 };
/** 房子、城墙是凿平了砌起来的，一面墙上几十块：磨得轻一点，不然整栋都花 */
const BUILT: Partial<Wear> = { wear: 0.6, flake: 1.2 };
/** 路上陷在土里的石板：沿口磨白一道，顶上几大片色块，排线几乎没有；沙一处一处地拱上来。见 paths/slab.ts */
const LAID: Partial<Wear> = { wear: 0.8, nick: 0.5, hatch: 0.05, glint: 0.2, mud: 0.35 };
/** 站在水里、水边的，被水冲干净了 */
const WET: Partial<Wear> = { mud: 0 };
/**
 * 石头看得出来的那些东西，参数卡上有“石面”这一组；和平常不一样的数写在后面。
 * 没列在这里的（门脚下一小块石头）也照平常的数磨，只是不单给一组参数。
 * false 是不磨：石子只有两三厘米，磨不出碎面
 */
const ROCKY: Record<string, Partial<Wear> | false> = {
  "mosaic-path": false,
  gravel: LAID,
  "brick-path": { ...LAID, wear: 0.6, flake: 1.3, nick: 0.6, mud: 0.25 },
  /* 陷在土里的扁石 */ flagstones: LAID,
  "stepping-stones": LAID,
  "curb-stones": LAID,
  "lawn-slabs": LAID,
  boulder: {},
  "standing-stone": {},
  "flat-stone": {},
  "stacked-stone": {},
  "broken-stone": {},
  "mossy-stone": {},
  "stone-pile": {},
  "rock-arch": {},
  "stone-columns": {},
  "stone-ring": {},
  "blooming-stone": {},
  "stone-wall": {},
  "stone-arch": {},
  "stone-steps": {},
  pillar: {},
  "stone-lantern": {},
  stream: WET,
  pond: WET,
  cascade: WET,
  "ford-stones": WET,
  "stone-bridge": WET,
  campfire: {},
  waterwheel: WET,
  shrine: {},
  stele: {},
  birdbath: {},
  fountain: {},
  /* 石座、石槽 */ "hand-pump": { mud: 0.6 },
  sundial: {},
  "stone-table": {},
  "long-house": BUILT,
  cottage: BUILT,
  hut: BUILT,
  "timbered-house": BUILT,
  "thatched-cottage": BUILT,
  "mushroom-house": BUILT,
  barn: BUILT,
  mill: BUILT,
  tower: BUILT,
  lighthouse: BUILT,
  greenhouse: BUILT,
  "tea-house": BUILT,
  arcade: BUILT,
  pergola: BUILT,
  gatehouse: BUILT,
  well: BUILT,
  chapel: BUILT,
  "bell-tower": BUILT,
  "city-wall": BUILT,
  "city-gate": BUILT,
  castle: BUILT,
  "street-lamp": {},
  "path-lamp": {},
};
/** 木头面，平常是 1 */
const AGED: Aged = { grainy: 1, rubbed: 1 };
/** 看得出是木头的那些，参数卡上有“木纹”“磨旧”。树只有树皮那一个，不用写在这里。竹子没有木纹，不算 */
const WOODY = new Set(
  `rail-fence picket-fence lattice-screen gate wattle-fence stake-fence torii-gate grape-arbor rope-fence flower-arch
  board-path rail-track log-path
  stump woodpile signpost bench cart birdhouse guitar standing-clock log rocking-horse treasure-chest crate barrel
  tool-rack wind-chimes bread-rack potters-wheel notice-board sleigh beehive garden-rest book-crate birdcage ski-rack
  rowboat canoe slide sailboat seesaw ladder doghouse swing wood-deck raft fish-rack clothesline tea-stump spyglass
  weathervane gramophone compost-bin cold-frame kite sandbox little-stage lifeguard-chair mailbox easel net-rack
  parasol hammock carousel grill
  standing-lantern hanging-lamp string-lights path-lamp torch street-lamp paper-lantern campfire
  plank-bridge arch-bridge float-walk dock waterwheel rope-bridge covered-bridge beaver-dam log-bridge
  stable watchtower treehouse stilt-house pergola coop pavilion barn hut arcade silo tea-house station
  thatched-cottage greenhouse market-stall cafe timbered-house gatehouse long-house octagon-pavilion onsen well
  watermill workshop lighthouse bakery cottage boot-house mill chapel turret-house observatory pumpkin-house tower
  topiary`.split(/\s+/),
);
const woodKnobsOf = (a: Asset): Knob[] => {
  const knob = (key: keyof Aged, name: string): Knob => ({
    t: "num",
    key,
    name,
    min: 0,
    max: 2,
    step: 0.2,
    at: AGED[key],
    u: "倍",
    d: 1,
    zone: a.group === "tree" ? "trunk" : "trim",
  });
  if (a.group === "tree" && a.id !== "bamboo-tree") return [knob("grainy", "树皮纹路")];
  if (!WOODY.has(a.id)) return [];
  return [knob("grainy", "木纹"), knob("rubbed", "磨旧")];
};
const amount = (key: keyof Wear, name: string, min: number, max: number, at: number, rest = {}): Knob => ({
  t: "num",
  key,
  name,
  min,
  max,
  step: 0.05,
  at,
  d: 2,
  zone: "surface",
  ...rest,
});
const knobsOf = (at: Wear): Knob[] => [
  amount("wear", "磨损", 0, 1.5, at.wear, { tip: "0 是平整的新石头" }),
  amount("flake", "碎面大小", 0.5, 2, at.flake, { u: "倍" }),
  amount("nick", "崩口", 0, 2, at.nick, { more: true }),
  amount("hatch", "排线", 0, 1, at.hatch, { more: true }),
  amount("glint", "棱线", 0, 1, at.glint, { more: true }),
  amount("mud", "沾土", 0, 2, at.mud, { tip: "泥土顺着石脚爬上来多高" }),
];
/** 后来才磨的这两种路：它们的六个旋钮不占别人的骰子，见 Knob.late */
const LATE = new Set(["brick-path", "gravel"]);
const seedOf = (key: string) => {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) | 0;
  return (h >>> 0) % 99991;
};
/** 造好的网格再磨一遍，和滑块无关。石头的种子只看是第几号零件，不看参数：拖别的滑块，缺口还在原处 */
const worn = (p: Piece, still = false): Piece => {
  /* 路上陷在土里的石板自己写好了哪里磨白，颜料没有厚度：都不用再磨 */
  if (p.flat || p.paint) return p;
  const seed = seedOf(p.key.split("|", 2).join("|")),
    craft = function* (d: Detail): Generator<void, Lump> {
      const { solid, leafy } = p.craft ? yield* p.craft(d) : p.make(d);
      const stone = still ? solid : yield* wearing(solid, d, seed, p.crowd);
      /* 木头和木头相接的地方压一圈暗，只有凑近看的那一级 */
      return { solid: d ? stone : yield* tucked(stone), leafy };
    };
  return {
    ...p,
    key: p.key + "|~",
    make: (d) => drain(craft(d)),
    craft,
  };
};
/** 所有摆件出门前都过这一道：里头有石料的，磨一遍；石头和木头的滑块都跟着每一块走，拖动时网格不变 */
export const rocky = (a: Asset): Asset => {
  const said = a.rock ?? ROCKY[a.id],
    wood = woodKnobsOf(a);
  if (said === false && !wood.length) return a;
  const mine = said || undefined,
    /* 有木头，可石子太小不磨的（小铁轨） */ dressed = (p: Piece) => worn(p, said === false),
    at = { ...WEAR, ...mine },
    aged = (v: Values): Aged =>
      wood.length ? { grainy: num(v, "grainy"), rubbed: wood.length > 1 ? num(v, "rubbed") : 1 } : AGED,
    of = (v: Values): Wear =>
      mine
        ? {
            wear: num(v, "wear"),
            flake: num(v, "flake"),
            nick: num(v, "nick"),
            hatch: num(v, "hatch"),
            glint: num(v, "glint"),
            mud: num(v, "mud"),
          }
        : at,
    /**
     * 石面的滑块不给它看：零件的名字里常常写着全部参数，看见了就会当成新的去重造。
     * 没有石面那一组的不用滤：树洞老树自己有个数也叫 wear，滤掉了怎么选都没反应
     */
    rest = (v: Values): Values =>
      mine || wood.length
        ? Object.fromEntries(
            Object.entries(v).filter(([k]) => !(mine && k in WEAR) && !(wood.length && k in AGED)),
          )
        : v;
  return {
    ...a,
    knobs: [
      ...a.knobs,
      ...(mine ? knobsOf(at) : []).map((k) => (LATE.has(a.id) ? { ...k, late: true } : k)),
      ...wood,
    ],
    pieces: (v) => a.pieces(rest(v)).map(dressed),
    lay(site, v, world) {
      const l = a.lay(site, rest(v), world),
        r = dice(site.seed * 97 + 11),
        o = of(v),
        /* 水边一颗颗的小圆石（会让位的那种）：色块、磨白都在，排线和亮棱收掉，一溜摆开才不会花 */
        tame = { ...o, wear: o.wear * 0.85, nick: o.nick * 0.7, hatch: o.hatch * 0.25, glint: o.glint * 0.4 },
        w = aged(v);
      /* 只看种子和第几块：挪动、转、放大、换颜色，花纹都不变 */
      l.puts.forEach(
        (p, i) => (p.skin = wearOn(r.at(p.as === undefined ? i : seedOf(p.as)), p.shy ? tame : o, w)),
      );
      if (a.group === "stone") for (const p of l.puts) p.sinks = true;
      return l.own ? { ...l, own: l.own.map(dressed) } : l;
    },
  };
};
