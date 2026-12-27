/** 天上的云：慢慢飘、慢慢变形，不抖不闪；时辰、滑块、天气怎么变，云都是连着变过去的，没有哪一片一下子换掉 */
import { check, open, suite } from "./kit.mjs";
import { freeze, jump } from "./clock.mjs";

const small = { width: 720, height: 450, bare: true };
/** 站在草坡上，平平地朝日落那边看，半个画面是天 */
const stand = async (p, hour) => {
  await freeze(p);
  await p.evaluate(async (hour) => {
    for (const [k, v] of Object.entries({
      "area.size": "meadow",
      "day.time": hour,
      "day.flies": 0,
      "day.stars": 0,
      "day.mist": 0,
      "area.woods": 0,
      "scene.ball": false,
      "scene.wind": false,
    }))
      demo.set(k, v);
    demo.stage.warmed = true;
    await tick.settle();
    demo.pose([2.2, 0.6, 1.8], [0, 1, 0], true);
    await tick.pass(300);
  }, hour);
};

/** 飘着的时候，每一帧都只挪一点点，挪得一样快 */
const sail = async () => {
  const p = await open(small);
  await stand(p, 15);
  const d = await p.evaluate(() => tick.film([], 300)),
    j = jump(d),
    mean = d.reduce((a, b) => a + b) / d.length;
  check(
    "云一直在飘，哪一帧都不停、不跳",
    Math.min(...d) > 0 && j.over < mean * 0.6,
    `平常 ${mean.toFixed(3)} 级，最多多出 ${j.over.toFixed(3)}`,
  );
  /* 拉滑块、下起雨来 */
  for (const [name, path, to, frames, most] of [
    ["云一朵一朵化掉", "day.puffs", 0, 90, 1],
    ["云再冒出来", "day.puffs", 1, 90, 1],
    ["云变大", "day.puffSize", 1.8, 90, 1],
    ["下起雨来", "weather.rain", 0.7, 300, 1],
  ]) {
    const acts = await p.evaluate(
      ([path, to]) => {
        const [a, b] = path.split("."),
          from = demo.doc[a][b];
        return Array.from({ length: 40 }, (_, i) => [
          2 + i,
          `demo.set("${path}", ${from + ((i + 1) / 40) * (to - from)}, false)`,
        ]);
      },
      [path, to],
    );
    const k = jump(
      await p.evaluate(([a, n]) => tick.film(a, n), [path[0] === "w" ? acts.slice(-1) : acts, frames]),
    );
    check(`${name}，没有一帧突然跳`, k.over < most, `比前后多 ${k.over.toFixed(2)} 级`);
  }
  await p.close();
};

/** 天分成一小格一小格，每三分钟看一眼：有云的时候，哪一格都不比没有云的时候变得猛多少 */
const hours = async () => {
  const p = await open(small);
  await stand(p, 4);
  for (const [name, from, to] of [
    ["4 点到 8 点", 4, 8],
    ["16 点到 21 点", 16, 21],
  ]) {
    const [clear, cloudy] = await p.evaluate(
      async ([from, to]) => {
        const x = new OffscreenCanvas(48, 30).getContext("2d", { willReadFrequently: true }),
          out = [];
        /* 要真的把一格里的像素平均起来。只挑几个像素，云边挪一个像素就差几十级 */
        x.imageSmoothingQuality = "high";
        for (const puffs of [0, 0.5]) {
          demo.set("day.puffs", puffs);
          demo.set("day.time", from);
          await tick.pass(3000);
          let was,
            most = 0,
            at = from;
          for (let h = from; h <= to; h += 0.05) {
            demo.set("day.time", h, false);
            for (let k = 0; k < 8; k++) await tick.step();
            demo.stage.render();
            x.drawImage(demo.stage.canvas, 0, 0, 48, 30);
            const is = x.getImageData(0, 0, 48, 13).data;
            if (was)
              for (let i = 0; i < is.length; i++)
                if (Math.abs(is[i] - was[i]) > most) [most, at] = [Math.abs(is[i] - was[i]), h];
            was = is;
          }
          out.push([most, at]);
        }
        return out;
      },
      [from, to],
    );
    check(
      `${name}，天上哪一块都是慢慢变的`,
      cloudy[0] < clear[0] + 14,
      `三分钟最多变 ${cloudy[0]} 级，在 ${cloudy[1].toFixed(2)} 点；没有云的时候 ${clear[0]} 级，在 ${clear[1].toFixed(2)} 点`,
    );
  }
  await p.close();
};

await suite({ title: "云", together: 1 }, sail, hours);
