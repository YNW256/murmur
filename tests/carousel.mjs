/** 轮着用的小图：不管一帧里改几回、改哪几行、显卡什么时候才来拿，台上那张传上去以后都得和手里的数一模一样 */
import { bundle } from "./node.mjs";
const { Carousel } = await bundle(`export { Carousel } from "ROOT/src/engine/material/carousel";`);
const W = 8,
  H = 6,
  data = new Float32Array(W * H * 4),
  slot = { value: null },
  c = new Carousel(slot, data, W, H),
  /** 显卡那边每张图存着什么 */ held = new Map(),
  seen = new Set();
/** 照 three 的规矩传：写明了哪几段就只传那几段 */
const upload = (map) => {
  let mine = held.get(map);
  if (!mine) held.set(map, (mine = { v: 0, px: new Float32Array(data.length).fill(-1) }));
  if (mine.v === map.version) return;
  mine.v = map.version;
  const parts = map.updateRanges.length ? map.updateRanges : [{ start: 0, count: data.length }];
  for (const { start, count } of parts) mine.px.set(map.image.data.subarray(start, start + count), start);
  map.clearUpdateRanges();
  map.onUpdate(map);
};
let bad = 0,
  twice = 0,
  last = [];
for (let f = 0; f < 400; f++) {
  const times = f % 7 === 0 ? 0 : 1 + (f % 3 === 0);
  for (let k = 0; k < times; k++) {
    const rows = new Set();
    for (let n = 0; n < 1 + (f % 4); n++) {
      const y = (f * 5 + n * 3 + k) % H;
      rows.add(y);
      for (let x = 0; x < W * 4; x++) data[y * W * 4 + x] = f + x / 100 + k;
    }
    if (f % 11 === 0) c.send();
    else c.send(rows);
  }
  /* 有几帧什么都没画，显卡没来拿 */
  if (f % 5 === 4) continue;
  upload(slot.value);
  seen.add(slot.value);
  if (held.get(slot.value).px.some((v, i) => v !== data[i])) bad++;
  /* 改过的那一帧，用的不能是刚过去两帧里用过的 */
  if (times && last.slice(-2).includes(slot.value) && f % 5) twice++;
  last.push(slot.value);
}
const ok = !bad && seen.size === 4 && !twice;
if (bad) console.log(`没过   有 ${bad} 帧传上去的和手里的不一样`);
if (seen.size !== 4) console.log(`没过   四张只轮到 ${seen.size} 张`);
if (twice) console.log(`没过   有 ${twice} 次改了显卡还没放下的`);
console.log("轮着用的小图：" + (ok ? "都对" : "有错"));
process.exit(ok ? 0 : 1);
