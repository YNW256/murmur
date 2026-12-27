import type { Asset, Foot, Laid } from "../engine/things/types";

/**
 * 大小的总表：每样东西默认放多大。
 * 各样是分开做的，自己看都合适，摆到一起就不对：长椅比房门还宽。这里定一把尺，全部照它收。
 *
 * 一个人站在这里是六十二厘米高，三棵草那么高。照着它：门刚好走得进去，椅子坐得下，桌子到腰，
 * 桶到腿，灯柱比人高，树和房子差不多高。是玩具比例：小东西比真的大一点（太小会埋在草里），
 * 房子比真的小一点；蘑菇、南瓜、花由着它们大。
 */
export const PERSON = 0.62;

/** 乘几倍 | 哪几样。没写的就是一倍，照各自文件里的大小 */
const TABLE = `
1.15 | cottage hut timbered-house thatched-cottage mushroom-house bakery boot-house turret-house pumpkin-house stilt-house
1.15 | barn castle chapel mill watermill workshop yurt observatory onsen long-house silo stable temple tea-house station
1.15 | city-wall city-gate carousel waterwheel balloon
1.1  | lighthouse tower bell-tower cafe greenhouse pavilion octagon-pavilion gatehouse torii-gate igloo
1.1  | oak-tree banyan-tree baobab-tree cedar-tree
1.05 | watchtower moon-gate
.95  | tent coop stele wind-chimes kiln swing sandbox standing-lantern wood-deck
.92  | sunflower hollyhock pampas foxglove lupine hydrangea agave corn-field
.92  | clothesline ladder flower-bed notice-board parasol fish-rack net-rack weathervane shrine pillar hammock
.9   | lattice-screen street-lamp cairn veg-plot cold-frame log stone-steps firefly-jar stone-basin snowman
.88  | iron-fence stone-wall brick-wall slide seesaw picnic bamboo-spout torch
.85  | picket-fence rail-fence stake-fence rope-fence wattle-fence bamboo-fence gate balustrade path-lamp well
.85  | stump signpost doghouse ski-rack easel birdbath sundial mailbox birdhouse pumpkins
.82  | hanging-lamp iron-lamp tea-stump bread-rack tool-rack potters-wheel scarecrow grill hand-pump compost-bin sleigh
.8   | stone-lantern stone-table paper-lantern candles tin-stove campfire birdcage treasure-chest clay-jars sacks millstone
.8   | spyglass garden-rest hanging-chair guitar hay-bale beehive sandcastle lifeguard-chair watering-can basket
.75  | bench crate cart pot pots woodpile gift-pile book-crate rocking-horse message-bottle
.72  | barrel milk-can standing-clock toy-blocks bicycle
.65  | gramophone book-stack
`;
export const SCALE = new Map<string, number>(
  TABLE.split("\n").flatMap((row) => {
    const [k, ids] = row.split("|");
    return ids
      ? ids
          .trim()
          .split(/\s+/)
          .map((id): [string, number] => [id, +k])
      : [];
  }),
);

/**
 * 缩小以后矮了，跟前的高草会把它埋住：脚边那一圈草跟着踩矮。只看这一件实际摆成多大，
 * 画得和原来一样大的，脚边一根草都不变
 */
const cleared = (laid: Laid, s: number): Laid => {
  const k = Math.min(1, Math.max(0, (0.97 - s) / 0.2));
  if (!k) return laid;
  const wide = 0.14 * k;
  return {
    ...laid,
    feet: laid.feet.flatMap((f): Foot[] =>
      f.clear === 0 || f.firm || f.over || f.leafy
        ? [f]
        : [
            { ...f, lush: Math.min(f.lush ?? 0, -0.45 * k), trim: Math.max(f.trim ?? 0, 0.5 * k) },
            { x: f.x, z: f.z, yaw: f.yaw, rx: f.rx + wide, rz: f.rz + wide, clear: 0, trim: 0.6 * k },
          ],
    ),
  };
};

/**
 * 照总表乘进去。乘在“笔多大算原大小”上：span 变小，新摆的就按小的来；每样东西自己怎么摆、占多大地、
 * 灯多高、球撞到哪，本来就都照笔的大小算，一样都不用另外改，木纹、石头的笔触按米画，也不会跟着变细。
 * 每一件记的是笔有多大，不是几倍，所以改了总表，摆好的不会忽大忽小。
 * 造的时候要知道原来的 span，记在 full 里
 */
export const sized = (a: Asset): Asset => {
  const k = SCALE.get(a.id) ?? 1;
  if (k === 1) return a;
  const small = k < 1 && a.place === "point" && a.group !== "plant" && a.group !== "stone";
  return {
    ...a,
    span: Math.round(a.span * k * 1000) / 1000,
    full: a.span,
    staging: a.staging && { ...a.staging, wide: a.staging.wide * k },
    ...(small && { lay: (site, v, world) => cleared(a.lay(site, v, world), site.r / a.span) }),
  };
};
