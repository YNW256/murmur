/** 一天的光：正午一样都不加；夜里真的蓝，黄昏金橙、紫只在暗部，清晨清冷；从头到尾没有一处突然跳。不开浏览器 */
import { bundle } from "./node.mjs";

const { airAt, isMoon, shadesAt, dawnAt, sunUp, moonUp, afterAt, archAt } = await bundle(
  `export * from "ROOT/src/engine/sky/day"; export { dawnAt } from "ROOT/src/engine/sky/dawn";
  export * from "ROOT/src/engine/sky/setting";`,
);
let passed = 0;
const failed = [];
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  console.log(ok ? "  过  " : "没过  ", name, detail);
};
const hsl = (c) => {
    const o = c
      .clone()
      .multiplyScalar(1 / Math.max(1, c.r, c.g, c.b))
      .getHSL({}, "srgb");
    return [o.h * 360, o.s, o.l];
  },
  at = (h) => airAt(h, 50),
  hours = (a, b, step = 0.1) =>
    Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => a + i * step),
  /** 这几个钟头里，这种颜色的色相都在 from 到 to 之间，鲜艳都过 sat */
  tint = (name, list, pick, from, to, sat) => {
    const bad = list
      .map((h) => [h, ...hsl(pick(at(h)))])
      .filter(([, hue, s]) => hue < from || hue > to || s < sat)
      .map(([h, hue, s]) => `${h.toFixed(1)} 点 色相 ${hue.toFixed(0)} 鲜艳 ${s.toFixed(2)}`);
    check(name, !bad.length, bad.slice(0, 3).join("，"));
  };

/* 默认光：哪个钟点都是同一套，不染、不暗、不起雾 */
{
  const [a, ...rest] = [12, 0, 6.3, 9.5, 17.8, 21].map((h) => airAt(h, 50, { who: "plain" }));
  check(
    "默认光和钟点无关，什么都不加",
    rest.every((b) => JSON.stringify([a, a.dir]) === JSON.stringify([b, b.dir])) &&
      !(a.dye || a.root || a.thick || a.shine || a.night || a.dawn || a.noon || a.high) &&
      a.sun === 1 &&
      a.melt === 1,
  );
  const half = airAt(21, 50, { who: "plain", plain: 0.5 });
  check("开关默认光，中间是两套光各半", half.night > 0 && half.night < 1 && half.amb > at(21).amb);
}
/* 真的中午 */
{
  const el = (h, o) => (Math.asin(airAt(h, 50, o).dir.y) * 180) / Math.PI,
    way = (h) => (Math.atan2(at(h).dir.z, at(h).dir.x) * 180) / Math.PI,
    day = hours(9.5, 15),
    top = day.reduce((m, h) => (el(h) > el(m) ? h : m));
  check(
    "太阳在十二点前后最高",
    top > 11.6 && top < 13 && el(top) > 62 && el(top) < 73,
    `${top.toFixed(1)} 点 ${el(top).toFixed(0)} 度`,
  );
  check(
    "“正午太阳高度”是多少，正午就升到多少",
    [45, 60, 80].every((p) => Math.abs(el(12.3, { peak: p }) - p) < 1.5),
  );
  const turned = ((((way(10) - way(14)) % 360) + 540) % 360) - 180;
  check("上午和下午，影子朝着不同的方向", Math.abs(turned) > 25, `差 ${Math.abs(turned).toFixed(0)} 度`);
  const same = (h, o) => {
    const [a, b] = [airAt(h, 50, o), airAt(h, 50)];
    return JSON.stringify([a, a.dir]) === JSON.stringify([b, b.dir]);
  };
  check(
    "9.5 点以前、15 点以后，正午那几根滑块一点不管",
    [...hours(0, 9.5), ...hours(15, 23.9)].every(
      (h) => same(h, { peak: 80, punch: 1.5 }) && at(h).high === 0,
    ),
  );
  check("正午的影子不比黄昏浓", at(12).shadow < at(17.8).shadow && at(12).high > 0.9);
}
check(
  "太阳越低，暗部染得越多",
  [15, 15.4, 17.2, 18.1].every((h, i, l) => !i || at(h).dye > at(l[i - 1]).dye) &&
    [9.5, 8.6, 6.3].every((h, i, l) => !i || at(h).dye > at(l[i - 1]).dye) &&
    at(12).dye < at(8.6).dye,
);

const night = [...hours(20.6, 23.9), ...hours(0, 2.6)];
tint("夜空是深蓝", night, (a) => a.top, 215, 240, 0.75);
tint("夜里天边也是蓝的，不发灰", night, (a) => a.low, 205, 235, 0.5);
tint(
  "月光一直是蓝的，刚升起来也不带橙",
  [...hours(18.95, 23.9), ...hours(0, 4.9)],
  (a) => a.sunC,
  205,
  235,
  0.4,
);
check(
  "夜空从头顶到天边越来越亮",
  night.every((h) => {
    const [a, b, c] = ["top", "mid", "low"].map((k) => hsl(at(h)[k])[2]);
    return a < b && b < c;
  }),
);
const dusk = hours(17.2, 18.4);
tint("黄昏的天边是金橙", dusk, (a) => a.low, 25, 45, 0.9);
tint("黄昏的太阳是金橙", dusk, (a) => a.sunC, 15, 45, 0.5);
/* 定好的：黄昏的影子要柔、要暖，不能是墨蓝 */
tint("黄昏的暗部是玫瑰色，不是墨蓝", hours(17.2, 18.4), (a) => a.shade, 295, 345, 0.2);
check(
  "黄昏的影子不浓，天光给得足",
  hours(17, 18.5).every((h) => at(h).shadow < 1.3 && at(h).amb > 0.78),
);
const dawn = hours(6, 7.4);
tint("清晨头顶是清的蓝", dawn, (a) => a.top, 190, 215, 0.4);
tint("清晨的暗部偏蓝，和黄昏分得开", dawn, (a) => a.shade, 205, 230, 0.4);

/* 清晨另有一套，见 sky/dawn.ts */
const plain = (a) => JSON.stringify([a, a.dir.toArray()]);
check(
  "10 点到第二天 4 点，清晨那一套一点不掺",
  [...hours(10, 23.9), ...hours(0, 4)].every(
    (h) =>
      dawnAt(h) === 0 &&
      airAt(h, 50).melt === 1 &&
      plain(airAt(h, 50, { dawn: 1 })) === plain(airAt(h, 50, { dawn: 0 })),
  ),
);
check(
  "太阳越低影子越淡越软：清晨不比上午浓，边更化",
  [5.2, 5.8, 6.6].every((h) => at(h).shadow <= at(9.9).shadow && at(h).melt > 2) && at(9.9).melt === 1,
);
{
  const warm = (h) => at(h).sunC.r / at(h).sunC.b,
    [am, pm] = [hours(5.8, 7.4), hours(17.2, 18.4)].map((l) => l.map(warm));
  check(
    "清晨的光淡，黄昏的光浓：最暖的清晨也不如最淡的黄昏",
    Math.max(...am) < Math.min(...pm),
    `${Math.max(...am).toFixed(2)} 对 ${Math.min(...pm).toFixed(2)}`,
  );
}

/* 日落日出，见 sky/setting.ts */
check(
  "太阳六点半落到地平线下，月亮等它落了才上来；清晨倒过来",
  sunUp(18.3, 0) > 0 &&
    sunUp(18.65, 0) < -0.4 &&
    moonUp(19.3) < 0 &&
    moonUp(20.2) > 1.5 &&
    moonUp(4.9) < 0 &&
    sunUp(4.9, 0) < 0 &&
    sunUp(5.5, 0) > 1,
);
check(
  "余晖七点最亮，八点还有，九点散完；白天和深夜一点没有",
  afterAt(19).k > 0.9 &&
    afterAt(20).k > 0.3 &&
    [...hours(6, 18), ...hours(20.7, 23.9), ...hours(0, 4)].every((h) => afterAt(h).k < 1e-6),
);

check(
  "天色只在早晚围着太阳聚拢，拱随着太阳沉下去越来越矮",
  [...hours(7.5, 17.2), ...hours(20.9, 23.9), ...hours(0, 4.1)].every((h) => archAt(h).w < 1e-6) &&
    archAt(18.4).w > 0.95 &&
    [17.8, 18.4, 19, 19.6].every((h, i, l) => !i || archAt(h).high < archAt(l[i - 1]).high),
);

/* 一路走过去：每两分钟看一次，每个数都只变一点点。换班那一下方向会换，那时太阳是全暗的，不算 */
const flat = (a) => [
  a.sun / 3,
  ...["amb", "shadow", "expo", "sat", "dye", "root", "shine", "fly", "night"].map((k) => a[k]),
  a.thick * 10,
  a.dawn,
  a.noon,
  a.high,
  a.melt / 2,
  a.dir.x,
  a.dir.y,
  a.dir.z,
  ...["sunC", "skyC", "bounce", "top", "mid", "low", "shade", "air", "glow"].flatMap((k) => {
    const c = a[k],
      m = Math.max(1, c.r, c.g, c.b);
    return [c.r / m, c.g / m, c.b / m];
  }),
  ...a.dark,
  ...a.bright,
];
let most = [0, 0];
for (let i = 1; i <= 720; i++) {
  const [p, q] = [(i - 1) / 30, i / 30];
  if (isMoon(p) !== isMoon(q % 24)) continue;
  const [a, b] = [p, q].map((h) => flat(at(h))),
    d = Math.max(...a.map((v, k) => Math.abs(v - b[k])));
  if (d > most[0]) most = [d, p];
}
check("一整天没有一处突然跳", most[0] < 0.16, `最大一步 ${most[0].toFixed(3)}，在 ${most[1].toFixed(2)} 点`);
const seam = flat(at(23.999)).map((v, k) => Math.abs(v - flat(at(0))[k]));
check("过了半夜接得上", Math.max(...seam) < 1e-3);
check(
  "摆件的暗部过了半夜也接得上",
  shadesAt(24)
    .flat()
    .every((v, k) => Math.abs(v - shadesAt(0).flat()[k]) < 1e-6),
);

{
  const { origin } = await bundle(`export { origin } from "ROOT/src/app/doc";`);
  check("平时按时辰走，默认光是关着的", !origin.day.plain && origin.day.time > 6 && origin.day.time < 17);
}

console.log(`一天的光：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
