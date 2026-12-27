/** 触摸：手划过、球滚过，草让开、留印子、站起来；球在坡上、撞灌木 */
import {
  ballAt,
  check,
  differ,
  hushed,
  leave,
  open,
  pixels,
  resting,
  roll,
  settle,
  spot,
  stroke,
  suite,
} from "./kit.mjs";

const camera = [
    [1.2, 1.55, 2.5],
    [0, 0, 0.1],
  ],
  path = [
    [-0.6, 0.3],
    [0.6, 0.4],
  ],
  set = (p, k, v) => p.evaluate(([k, v]) => demo.set(k, v), [k, v]);

await suite(
  { title: "触摸", together: 2 },
  /* 留印子的模式 */
  async () => {
    const p = await open({ calm: true, bare: true, camera });
    await set(p, "touch.recover", 3);
    await p.waitForTimeout(600);
    const before = await pixels(p);
    check("没碰时停着不动", await resting(p));
    await stroke(p, path, 1.5);
    check("手划过，草倒下", differ(before, await pixels(p)) > 3000);
    await leave(p);
    await p.waitForTimeout(7000);
    check("站起来以后不再空转", (await resting(p)) && !(await p.evaluate(() => demo.touch.on)));
    check("站起来以后和没碰过一样", differ(before, await pixels(p), 0) === 0);

    await set(p, "touch.recover", 60);
    await stroke(p, path, 1.5);
    await leave(p);
    await p.waitForTimeout(5000);
    check("一直留着：停下来不空转", await resting(p));
    check("一直留着：印子还在", differ(before, await pixels(p)) > 3000);
    await p.evaluate(() => demo.toy.smooth());
    await p.waitForTimeout(200);
    check("抚平以后和没碰过一样", differ(before, await pixels(p), 0) === 0);
    await set(p, "touch.hand", false);
    await p.waitForTimeout(150);
    await stroke(p, path, 1.5);
    check("关掉以后摸不动", differ(before, await pixels(p), 0) === 0);
  },
  /* 马上弹回的模式 */
  async () => {
    const p = await open({ calm: true, bare: true, camera });
    await set(p, "touch.mode", "live");
    await p.waitForTimeout(700);
    const before = await pixels(p);
    await stroke(p, [path[0], [0.15, 0.3]], 1.3);
    await p.waitForTimeout(2600);
    const held = differ(before, await pixels(p));
    check("手停着，草一直让着", held > 500);
    check("手停着，不空转", await resting(p));
    await leave(p);
    await p.waitForTimeout(500);
    const soon = differ(before, await pixels(p));
    check("手一移开就弹回，半秒回来一半以上", soon < held / 2, `${held} → ${soon}`);
    await p.waitForTimeout(3200);
    await hushed(p);
    check("弹回以后和没碰过一样", differ(before, await pixels(p), 0) === 0 && (await resting(p)));
  },
  /* 球压着草 */
  async () => {
    const p = await open({ calm: true, bare: true, camera });
    await set(p, "touch.recover", 2);
    const before = await pixels(p);
    await set(p, "scene.ball", true);
    await p.waitForTimeout(6000);
    await hushed(p);
    check("球停稳后不空转", await resting(p));
    check("球压着草", differ(before, await pixels(p)) > 2000);
    await set(p, "scene.ball", false);
    await p.waitForTimeout(6500);
    check("收走球，草站好", differ(before, await pixels(p), 0) === 0 && (await resting(p)));
  },
  /* 球：甩、掉、滚、撞 */
  async () => {
    const p = await open({ width: 900, height: 600, bare: true, camera });
    await p.waitForTimeout(1200);
    const [bx, by, bz] = await ballAt(p);
    await p.mouse.move(...(await spot(p, bx, by, bz)));
    await p.mouse.down();
    await stroke(
      p,
      [
        [bx, bz],
        [0.4, 0.5],
        [1.3, 0.55],
      ],
      3.4,
      by,
    );
    await p.mouse.up();
    let low = 9;
    for (let i = 0; i < 26; i++) {
      low = Math.min(low, (await ballAt(p))[1]);
      await p.waitForTimeout(90);
    }
    check("甩出边会掉下去", low < -0.2, low.toFixed(2));
    await p.waitForTimeout(2600);
    const back = await ballAt(p);
    check("又从上面落回来", Math.abs(back[1] - by) < 0.01 && Math.abs(back[0] - 0.1) < 0.2);

    await roll(p, 2.45, 0.2, 0, 0);
    let out = 0;
    for (let i = 0; i < 12; i++) {
      await p.waitForTimeout(100);
      out = Math.max(out, (await ballAt(p))[0]);
    }
    check("放在坡上会自己往外滚", out > 2.6, out.toFixed(2));
    await p.waitForTimeout(2600);
    await roll(p, 0, 0.4, 1.2, 0);
    let gap = 0;
    for (let i = 0; i < 10; i++) {
      await p.waitForTimeout(60);
      gap = Math.max(
        gap,
        await p.evaluate(() => Math.abs(demo.toy.p.y - demo.toy.restAt(demo.toy.p.x, demo.toy.p.z))),
      );
    }
    check("平地上滚，贴着地", gap < 0.01, gap.toFixed(3));
    await roll(p, 0.6, -0.55, 1.6, 0);
    let near = 9;
    for (let i = 0; i < 12; i++) {
      await p.waitForTimeout(70);
      const [x, , z] = await ballAt(p);
      near = Math.min(near, Math.hypot(x - 1.1, z + 0.55));
    }
    check("撞到灌木主干会绕开", near > 0.15, near.toFixed(2));
    await settle(p);
  },
);
