/**
 * 大小对不对：照“一个人有多高”量门、椅面、桌面、灯。
 * 不开浏览器，几秒跑完。大小的总表在 src/assets/scale.ts
 */
import { bundle } from "./node.mjs";
const { assetOf, kitDefaults, SCALE, PERSON, decode, placeAll, T } = await bundle(`
export { assetOf, kitDefaults } from "ROOT/src/assets";
export { SCALE, PERSON } from "ROOT/src/assets/scale";
export { decode } from "ROOT/src/engine/paint/strokes";
export { placeAll } from "ROOT/src/engine/things/placing";
export * as T from "three";`);
const world = { height: () => 0, inside: () => true },
  kit = kitDefaults();
let bad = 0,
  n = 0;
const check = (name, ok, more = "") => {
  n++;
  if (!ok) bad++;
  if (!ok) console.log("没过  ", name, more);
};
/** 摆出来的每一块：在哪、哪个部位、多大一个方块 */
const boxes = (strokes, zone) => {
  const out = [],
    v = new T.Vector3();
  for (const p of placeAll(decode(strokes), kit, world, "尺"))
    for (const q of p.laid.puts) {
      const piece = p.pieces[q.piece],
        l = piece.make(1);
      for (const { pos, cuts, zones } of [l.solid, l.leafy])
        for (let i = 0; i < (zone ? Math.max(1, cuts.length) : 1); i++) {
          if (zone && (piece.zone ?? zones[i]) !== zone && q.joint !== "door") continue;
          const b = new T.Box3();
          for (let k = zone ? (cuts[i] ?? 0) : 0; k < ((zone && cuts[i + 1]) || pos.length / 3); k++)
            b.expandByPoint(v.set(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]).applyMatrix4(q.m));
          if (!b.isEmpty()) out.push(Object.assign(b, { asset: p.asset, door: q.joint === "door" }));
        }
    }
  return out;
};
const all = (l) => l.reduce((a, b) => a.union(b), new T.Box3()),
  cm = (v) => Math.round(v * 100),
  /* 平常那一副，不掺每件自己的高矮 */ one = (id, r) => `@${id}~0~1~${r}~vary=0 0,0`,
  usual = (id) => cm(assetOf(id).span),
  tall = (id) => all(boxes(one(id, usual(id)))).max.y;

/* ---------- 尺子 ---------- */
for (const id of SCALE.keys()) check(`总表里写着的“${id}”还在`, !!assetOf(id));
/* 门板：离地近、最高的那一块，门框比它高半掌 */
for (const id of "cottage hut thatched-cottage mushroom-house mill chapel turret-house bakery watermill".split(
  " ",
)) {
  const doors = boxes(one(id, usual(id)), "open").filter((b) => b.min.y < 0.15 && b.max.y - b.min.y > 0.3),
    high = Math.max(...doors.map((b) => b.max.y));
  check(
    `${assetOf(id).name}的门，人走得进去，也不大得像城门`,
    high > PERSON * 1.05 && high < PERSON * 1.4,
    `${cm(high)} 厘米`,
  );
}
const at = (id, key) => (kit[`${id}:${key}`] * assetOf(id).span) / (assetOf(id).full ?? assetOf(id).span),
  part = (name, id, key, lo, hi) => {
    const v = at(id, key) / PERSON;
    check(`${name}：人高的 ${lo} 到 ${hi} 倍`, v >= lo && v <= hi, v.toFixed(2));
  };
part("长椅的椅面", "bench", "seat", 0.24, 0.42);
part("长椅多长", "bench", "long", 0.8, 1.3);
part("石桌的桌面", "stone-table", "tall", 0.4, 0.62);
for (const [id, lo, hi] of [
  ["barrel", 0.4, 0.8],
  ["crate", 0.3, 0.75],
  ["bicycle", 0.55, 0.95],
  ["mailbox", 0.8, 1.3],
  ["picket-fence", 0.6, 1],
  ["hanging-lamp", 1.3, 2.2],
  ["street-lamp", 1.7, 2.8],
  ["iron-lamp", 1.9, 3.2],
  ["stone-lantern", 0.9, 1.5],
])
  if (assetOf(id)?.place === "point") {
    const v = tall(id) / PERSON;
    check(`${assetOf(id).name}多高：人高的 ${lo} 到 ${hi} 倍`, v >= lo && v <= hi, v.toFixed(2));
  }
const house = tall("cottage");
check("小屋有人的三倍多高", house > PERSON * 3 && house < PERSON * 4.4, cm(house));
for (const id of "round-tree cherry-tree fir-tree oak-tree".split(" "))
  check(
    `${assetOf(id).name}和小屋差不多高，或者更高`,
    tall(id) > house * 0.8,
    `${cm(tall(id))} 对 ${cm(house)}`,
  );

console.log(`大小：查了 ${n} 条，${bad ? bad + " 条没过" : "都好"}`);
if (bad) process.exitCode = 1;
