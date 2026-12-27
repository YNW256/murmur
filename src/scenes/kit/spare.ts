/**
 * 兜底：摆件自己没写 staging 的，照这张表来。自己写了的，这里就不管用了。
 * 每行一样：编号 | 能当什么 | 合哪些气氛 | 当主角时几倍大 | 一处最多几个（后两样能省）
 * 表里写着、文件却删掉了的，靠它找得到同类来顶替
 */
import type { Staging } from "../../engine/things/types";

const TABLE = `
cottage | hero | village winter garden | .86
hut | hero | village valley winter camp coast | .84
timbered-house | hero | village town winter festival | .76
thatched-cottage | hero | village farm coast | .82
mushroom-house | hero | village wild | .84
long-house | hero | village farm town | .94
barn | hero | farm | .78
coop | hero | farm | .95
mill | hero | farm valley | .8
tower | hero | ruin wild | .7
castle | hero | ruin festival | .62
lighthouse | hero | coast | .72
greenhouse | hero | farm garden | .8
treehouse | hero | village camp wild | .8
tea-house | hero | valley east | .74
pavilion | hero | valley garden east | .74
arcade | hero | garden town | .95
pergola | hero | garden | 1
chapel | hero | ruin town winter village | .74
bell-tower | hero | ruin town | .72
yurt | hero | camp winter | .84
well | near | village town winter farm
market-stall | hero near | town festival | .95 | 6
gatehouse | fence | village east

bicycle | near | village farm town coast
hammock | near | village valley camp coast
tea-stump | near | village valley garden
barrel | near | village farm town winter coast festival | | 3
crate | near | village farm town winter coast camp festival | | 3
bench | near | village valley garden town winter coast east festival | | 3
pot | near pair | village garden town | | 4
pots | near | village garden town | | 2
woodpile | near | village farm camp winter wild
cart | near | village farm town festival
clothesline | near | village coast farm
mailbox | near | village town
ladder | near | village farm
swing | near | village garden
kite | near far | valley garden coast
log | near far | valley camp wild ruin | | 2
stone-table | near mid | valley garden town east
rowboat | water | valley coast | | 2
raft | water | coast valley
veg-plot | near | farm village | | 6
beehive | near | farm garden | | 3
pumpkins | near far | farm festival | | 6
scarecrow | near | farm
seesaw | near | farm garden
parasol | near | garden coast town | | 3
gramophone | near | garden town
easel | near | garden camp
picnic | near | garden camp coast
birdbath | near mid | garden
sundial | near mid | garden ruin
flower-bed | near far mid | garden town village | | 3
stele | near far | ruin valley east | | 2
stump | near far | camp ruin village wild | | 3
book-stack | near | camp garden
spyglass | near | camp coast
campfire | near mid | camp winter wild
gift-pile | near | winter | | 3
sleigh | near | winter
christmas-tree | hero near mid | winter | .95
little-stage | hero near | garden town festival | .95
fountain | hero mid | garden town | 1.1
balloon | hero near | camp festival garden | .9 | 2
tent | hero near | camp coast festival | 1 | 3
waterwheel | hero | valley farm | 1
grape-arbor | hero near | garden farm | .95
birdhouse | far near | village garden town | | 2
weathervane | far | village farm
signpost | far | farm camp town village
mushrooms | far | ruin camp wild valley | | 9

boulder | far | village valley farm camp winter coast wild east | | 6
mossy-stone | far near | valley ruin camp winter wild east | | 6
stacked-stone | far | valley ruin winter east coast | | 3
standing-stone | far | ruin wild | | 5
broken-stone | near far | ruin | | 4
blooming-stone | far near | valley ruin garden wild | | 2
stone-pile | far | farm ruin | | 2
flat-stone | far | valley coast | | 3
stone-columns | near far | ruin coast | | 3
stone-ring | hero | ruin wild | .8
rock-arch | hero | ruin wild coast | 1.02
stone-arch | hero | ruin garden | 1.25
flower-arch | hero | garden village | 1.15
shrine | hero near | ruin east wild | 1.2
cascade | hero | ruin valley east | .95
pillar | near pair far | ruin garden town | | 8

round-tree | tree | village farm garden valley ruin camp town coast wild | | 40
tiered-tree | tree | valley ruin wild | | 40
column-tree | tree | farm garden town | | 40
fir-tree | tree | valley ruin camp winter wild | | 40
flower-tree | tree | village garden town festival | | 40
willow-tree | tree | valley east | | 6
fruit-tree | tree | village farm | | 40
autumn-tree | tree | ruin village | | 40
cherry-tree | tree | village garden east | | 40
sapling-tree | tree | farm garden | | 40
bamboo-tree | tree | valley east | | 60
ginkgo-tree | tree | village town east | | 40
maple-tree | tree | village east ruin | | 40
cloud-pine | tree | valley ruin camp winter east coast | | 12
palm-tree | tree | coast | | 12
plum-tree | tree | garden winter east | | 12
bare-tree | tree | winter wild | | 6

dense-bush | far | village garden camp wild | | 6
round-bush | far pair | village farm garden town camp | | 6
flower-bush | far | village garden | | 6
tall-bush | far | village valley wild | | 4
spread-bush | far | valley wild | | 4
spire-bush | far pair | garden winter town | | 8
trefoil-bush | far | garden wild | | 4
low-bush | far | village valley camp coast | | 6
rose-bush | flower | village garden town | | 12
holly-bush | flower far | winter | | 6

fern | flower far | valley ruin camp winter wild | | 30
broad-tuft | flower | valley wild coast | | 30
clover | flower | camp ruin wild | | 30
daisy | flower | village valley farm garden camp ruin coast festival | | 30
dandelion | flower | farm camp wild | | 30
tulip | flower | village garden town festival | | 60
lavender | flower | farm garden town | | 60
hydrangea | flower | village valley garden town east | | 20
sunflower | flower far | farm village | | 60
hosta | flower | valley ruin east wild | | 20
reed | flower | valley coast | | 20
agave | flower | coast | | 6
poppy | flower | village farm | | 40
iris | flower | valley east | | 30
lily-of-the-valley | flower | garden wild | | 20
cactus | flower | coast | | 8
succulent | flower | coast | | 8

flagstones | path | village valley garden ruin town winter
brick-path | path | village garden town festival
stepping-stones | path | village valley ruin camp winter east
gravel | path | farm camp east village coast
board-path | path | valley farm winter coast
log-path | path | camp wild
mosaic-path | path | garden festival
lawn-slabs | path | garden east

picket-fence | fence | village farm town winter coast
rail-fence | fence | farm valley camp winter
stake-fence | fence | farm valley camp wild coast
stone-wall | fence | village ruin winter farm
hedge | fence | garden village
brick-wall | fence | town garden

stone-lantern | lamp pair near | village garden ruin winter east | | 4
path-lamp | lamp | village valley farm garden camp | | 4
hanging-lamp | lamp | village farm camp town winter coast | | 3
paper-lantern | lamp | valley ruin camp east festival | | 6
string-lights | lamp | camp town festival | | 4
street-lamp | lamp | winter town festival | | 4

lily | water | valley garden east | | 8
lotus | water | east garden | | 6
reeds | water | valley coast east farm | | 8
plank-bridge | bridge | valley farm
arch-bridge | bridge | garden east
stone-bridge | bridge | valley ruin
covered-bridge | bridge | valley east
`;
export const SPARE = new Map<string, Staging>(
  TABLE.split("\n").flatMap((row): [string, Staging][] => {
    const [id, as, mood, k, most] = row.split("|").map((q) => q.trim());
    if (!as) return [];
    return [
      [
        id,
        {
          as: as.split(" ") as Staging["as"],
          mood: mood.split(" "),
          wide: 0,
          ...(k ? { k: +k } : {}),
          ...(most ? { most: +most } : {}),
        },
      ],
    ];
  }),
);
/** 摆件自己写了、但照着抽出来不合适的，在这里收一收。只影响随机抽，配方里点名照用 */
const WINTER = { mood: ["winter"] };
export const TUNED: Record<string, Partial<Staging>> = {
  /* 过冬的东西只在冬天 */
  "christmas-tree": WINTER,
  "gift-pile": WINTER,
  sleigh: WINTER,
  snowman: WINTER,
  "gingerbread-house": WINTER,
  /* 水晶发着光，院子里、雪地里突然冒一簇很怪 */
  crystal: { mood: ["valley", "wild", "ruin"] },
  /* 铁轨不是给人走的 */
  "rail-track": { mood: [] },
  /* 门和台阶得通到哪儿去：孤零零立在草地上，像是谁落下的。点了名、放在路口的照用 */
  gate: { mood: [] },
  "stone-steps": { mood: [] },
  "stone-arch": { as: ["hero"] },
  "flower-arch": { as: ["hero"] },
  "moon-gate": { as: ["hero"] },
};
