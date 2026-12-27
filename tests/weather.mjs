/** 天气：拉起来有，拉回 0 会慢慢停，停稳以后页面不再重画，画面和没下过一模一样 */
import { check, differ, open, pixels, resting, suite } from "./kit.mjs";

const set = (p, path, v) => p.evaluate(([path, v]) => demo.set(path, v), [path, v]),
  still = (p) => p.evaluate(() => demo.still()),
  /** 现在下多大、半空里还有没有、彩虹在不在 */
  now = (p) =>
    p.evaluate(() => {
      const seen = (n) => demo.stage.scene.children.some((o) => o.name === "weather-" + n && o.visible);
      return {
        ...demo.weather.level,
        drops: seen("rain"),
        flakes: seen("snow"),
        beads: seen("bead"),
        bow: seen("bow"),
        wet: demo.uniforms.uWet.value.x,
      };
    }),
  /** 等到停稳，最多等 most 秒。返回等了几秒 */
  rest = async (p, most) => {
    const from = Date.now();
    while (Date.now() - from < most * 1000) if (await resting(p)) return (Date.now() - from) / 1000;
    return Infinity;
  },
  /* 风、球、雾都停着，动的就只有天气 */
  quiet = {
    width: 720,
    height: 460,
    calm: true,
    camera: [
      [2.2, 1.5, 3.8],
      [0, 0.4, 0],
    ],
  };

const rain = async () => {
  const p = await open(quiet);
  check("没下雨时页面是停着的", await resting(p));
  const dry = await still(p);
  check("没下雨时画两遍一样", dry === (await still(p)));
  await set(p, "weather.rain", 0.8);
  await p.waitForTimeout(700);
  const soon = await now(p);
  check("雨慢慢下起来", soon.drops && soon.rain > 0.05 && soon.rain < 0.7, soon.rain.toFixed(2));
  await p.waitForTimeout(3300);
  const a = await pixels(p),
    full = await now(p);
  await p.waitForTimeout(120);
  const b = await pixels(p);
  check("下到滑块说的那么大", full.rain === 0.8 && full.wet > 0.4, full.wet.toFixed(2));
  check("雨丝在动", differ(a, b, 10) > 300, differ(a, b, 10));
  await set(p, "weather.rain", 0);
  await p.waitForTimeout(500);
  const ebb = await now(p);
  check("雨是慢慢停的", ebb.rain > 0.3 && ebb.drops, ebb.rain.toFixed(2));
  await p.waitForTimeout(5200);
  const after = await now(p);
  check("雨停了，最后几滴也落完了", after.rain === 0 && !after.drops);
  check("雨后有彩虹，草尖有水珠，地还没干", after.bow && after.beads && after.wet > 0.05);
  const s = await rest(p, 34);
  check("最后停得下来", s < 34, s.toFixed(0) + " 秒");
  check("停稳后和没下过一模一样", dry === (await still(p)));
  await p.close();
};
const snow = async () => {
  const p = await open(quiet),
    dry = await still(p);
  await set(p, "weather.snow", 0.7);
  await p.waitForTimeout(3600);
  const full = await now(p),
    a = await pixels(p);
  await p.waitForTimeout(250);
  const b = await pixels(p);
  check("雪飘起来", full.flakes && full.snow === 0.7 && !full.drops);
  check("雪在动", differ(a, b, 10) > 150, differ(a, b, 10));
  check("积雪那一条没有自己动", (await p.evaluate(() => demo.doc.look.snow)) === 0);
  await set(p, "weather.snow", 0);
  await p.waitForTimeout(4200);
  const ebb = await now(p);
  check("停了以后，半空里的还在落", ebb.snow === 0 && ebb.flakes);
  const s = await rest(p, 20);
  check("雪停了也停得下来", s < 20 && !(await now(p)).bow, s.toFixed(0) + " 秒");
  check("停稳后和没飘过一模一样", dry === (await still(p)));
  await p.close();
};
/** 减少动态效果：不下，只变天色和湿度，而且马上到位、马上停住 */
const calm = async () => {
  const p = await open({ ...quiet, reducedMotion: "reduce" }),
    dry = await still(p);
  for (const [name, key] of [
    ["雨", "rain"],
    ["雪", "snow"],
  ]) {
    await set(p, "weather." + key, 0.8);
    await p.waitForTimeout(300);
    const n = await now(p);
    check(`少动时不${name === "雨" ? "下雨" : "飘雪"}`, !n.drops && !n.flakes && !n.beads);
    check("天色变了：" + name, dry !== (await still(p)) && (await resting(p)));
    await set(p, "weather." + key, 0);
    await p.waitForTimeout(300);
    check("拉回去马上还原：" + name, dry === (await still(p)) && (await resting(p)));
  }
  await p.close();
};
/** 夜里的雨停了没有彩虹；按“同时积雪”，积雪那一条才动 */
const night = async () => {
  const p = await open(quiet);
  await set(p, "day.plain", false);
  await set(p, "day.time", 21.5);
  await p.waitForTimeout(2600);
  await set(p, "weather.rain", 0.7);
  await p.waitForTimeout(3600);
  check("夜里也下雨", (await now(p)).drops);
  await set(p, "weather.rain", 0);
  await p.waitForTimeout(5000);
  check("夜里没有彩虹", !(await now(p)).bow);
  /* 白天下着雨，直接换到雪地 */
  await set(p, "day.time", 12);
  await set(p, "day.plain", true);
  await set(p, "weather.rain", 0.7);
  await p.waitForTimeout(5000);
  await set(p, "look.snow", 0.8);
  await set(p, "weather.rain", 0);
  await p.waitForTimeout(5000);
  check("雪地上没有彩虹", !(await now(p)).bow);
  await p.close();
};
await suite({ title: "天气", together: 2 }, rain, snow, night, calm);
