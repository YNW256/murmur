/** 摆件活起来：撞树会晃、会掉花瓣，灯会荡，门自己开，球过得了桥；炊烟、蝴蝶、鱼影；没动静时停下来 */
import { hushed, ballAt, check, fieldAt, leave, open, resting, roll, settle, spot, suite } from "./kit.mjs";

const camera = [
    [0.4, 1.5, 4.4],
    [0, 0.6, 0],
  ],
  /** 换成这些摆件。change 是另外要改的数 */
  put = async (p, strokes, change = {}) => {
    await p.evaluate(
      ([strokes, change]) => {
        const d = structuredClone(demo.origin);
        d.paint.strokes = strokes;
        d.area.shrubs = 0;
        d.scene.water = false;
        d.touch.glide = 0.8;
        /* 默认什么都不自己动，要看哪样再打开哪样 */
        Object.assign(d.life, { smoke: 0, bugs: 0, fish: 0 });
        for (const [k, v] of Object.entries(change)) {
          const [a, b] = k.split(".");
          d[a][b] = v;
        }
        demo.load(d);
      },
      [strokes, change],
    );
    await settle(p);
    await p.waitForTimeout(900);
  },
  /** 某一类里歪得最厉害的那件歪了多少，门开了多少 */
  sway = (p, kind = "root") =>
    p.evaluate(
      (kind) =>
        [...demo.life.sway.units.values()]
          .filter((u) => u.kind === kind)
          .reduce((m, u) => Math.max(m, Math.hypot(u.dx, u.dz), Math.abs(u.turn)), 0),
      kind,
    ),
  /** 接下来一阵里最大的那一下 */
  most = async (p, ms, kind) => {
    let m = 0;
    for (const end = Date.now() + ms; Date.now() < end; await p.waitForTimeout(25))
      m = Math.max(m, await sway(p, kind));
    return m;
  },
  flying = (p) => p.evaluate(() => demo.life.litter.count),
  seen = (p, name) => p.evaluate((n) => demo.stage.scene.getObjectByName(n).visible, name);

await suite(
  { title: "活起来", together: 2 },
  /* 树、灯 */
  async () => {
    const p = await open({ calm: true, bare: true, camera });
    await put(p, "@cherry-tree~20~1~80 0,-20", { "scene.ball": true });
    await p.waitForTimeout(2500);
    await roll(p, -1.3, -0.2, 3, 0);
    check("球撞树，树晃", (await most(p, 900)) > 0.05);
    check("樱树掉花瓣", (await flying(p)) > 6, await flying(p));
    /* 机器忙的时候动画会慢下来，多等一会儿 */
    let left = 1;
    for (let i = 0; i < 12 && left > 0.006; i++) {
      await p.waitForTimeout(700);
      left = await sway(p);
    }
    check("晃一会儿就站直", left <= 0.006, left.toFixed(4));
    let quiet = false;
    for (let i = 0; i < 16 && !quiet; i++) {
      await p.waitForTimeout(700);
      quiet = (await flying(p)) === 0 && (await resting(p));
    }
    check("花瓣落完，页面停下来", quiet);

    await p.evaluate(() => demo.set("scene.ball", false));
    await p.waitForTimeout(700);
    const sweep = async (steps, wait) => {
      const [x0, y0] = await spot(p, -0.8, 1.25, -0.2),
        [x1, y1] = await spot(p, 0.8, 1.25, -0.2);
      for (let i = 0; i <= steps; i++) {
        await p.mouse.move(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
        await p.waitForTimeout(wait);
      }
    };
    await sweep(8, 12);
    const fast = await most(p, 500);
    await leave(p);
    await p.waitForTimeout(4500);
    await sweep(40, 60);
    const slow = await sway(p);
    await leave(p);
    check(
      "手快速划过树冠，树晃；慢慢划，不理",
      fast > 0.02 && slow < fast / 3,
      `${fast.toFixed(3)} ${slow.toFixed(3)}`,
    );

    await put(p, "@hanging-lamp~0~3~40 0,0", { "scene.ball": true });
    await p.waitForTimeout(2500);
    await roll(p, -1.2, 0, 2.6, 0);
    check("撞到灯杆，挂着的灯荡起来", (await most(p, 1200, "hang")) > 0.06);
  },
  /* 门、桥、台阶、软的 */
  async () => {
    const p = await open({ calm: true, bare: true, camera });
    await put(p, "@gate~0~3~36 0,0", { "scene.ball": true });
    await p.waitForTimeout(2500);
    await roll(p, 0.04, 1.1, 0, -2);
    const open_ = await most(p, 1500, "door"),
      [, , z] = await ballAt(p);
    check("球来了门自己开，球过得去", open_ > 1 && z < -0.4, `${open_.toFixed(2)} ${z.toFixed(2)}`);
    await p.waitForTimeout(4000);
    check("球走了门合上", (await sway(p, "door")) < 0.02, (await sway(p, "door")).toFixed(3));

    const over = async (name, strokes, from, v, axis, goal) => {
      await put(p, strokes, { "scene.ball": true });
      await p.waitForTimeout(1600);
      await roll(p, ...from, ...v);
      let far = 99,
        jump = 0,
        high = 0,
        last = (await ballAt(p))[1];
      for (let i = 0; i < 90; i++) {
        await p.waitForTimeout(25);
        const at = await ballAt(p);
        far = Math.min(far, Math.abs(at[axis] - goal));
        jump = Math.max(jump, Math.abs(at[1] - last));
        high = Math.max(high, at[1]);
        last = at[1];
      }
      check(
        name,
        far < 0.15 && jump < 0.16,
        `离终点 ${far.toFixed(2)}，最高 ${high.toFixed(2)}，一下最多跳 ${jump.toFixed(3)}`,
      );
    };
    const stream = "@stream~0~5~26 0,-160 0,80 0,80 0,80 0,80;";
    await over("球滚过石拱桥", stream + "@stone-bridge~0~5~34 -75,0 75,0 75,0", [-1.6, 0], [2.7, 0], 0, 1.2);
    await over(
      "球滚过木板小桥",
      stream + "@plank-bridge~0~5~34 -60,0 60,0 60,0",
      [-1.5, 0],
      [2.4, 0],
      0,
      1.1,
    );
    await over("球滚上石台阶", "@stone-steps~0~5~42 0,0", [0, 1.3], [0, -3.2], 2, -0.1);

    await put(p, "@tulip~0~5~30 0,0", { "scene.ball": true });
    await p.waitForTimeout(1500);
    await roll(p, -0.9, 0, 1.6, 0);
    let lean = 0;
    for (let i = 0; i < 30; i++) {
      await p.waitForTimeout(30);
      lean = Math.max(lean, await fieldAt(p, 0, 0));
    }
    check("球滚过花丛，花照着触摸的场让开", lean > 0.2, lean.toFixed(2));
  },
  /* 空气里的 */
  async () => {
    const p = await open({ bare: true, camera });
    await put(p, "@cherry-tree~20~1~80 0,-20", { "scene.ball": false, "life.fall": 1 });
    let n = 0;
    for (let i = 0; i < 40 && !n; i++) {
      await p.waitForTimeout(200);
      n = await flying(p);
    }
    check("有风时，樱树平时也飘几片", n > 0, n);
    const quiet = { "scene.ball": false, "scene.wind": false };
    await put(p, "@cottage~20~5~90 -60,0;@tulip~20~5~30 80,40;@daisy~20~5~30 110,20", {
      ...quiet,
      "life.smoke": 0.6,
      "life.bugs": 0.6,
    });
    await p.waitForTimeout(600);
    check("烟囱冒烟", await seen(p, "life-smoke"));
    check("白天花上有蝴蝶", await seen(p, "life-butterflies"));
    await p.evaluate(() => (demo.set("day.plain", false), demo.set("day.time", 21)));
    await p.waitForTimeout(3500);
    check("天黑蝴蝶回去", !(await seen(p, "life-butterflies")));
    await p.evaluate(() => {
      demo.set("life.smoke", 0);
      demo.set("day.time", 12);
      demo.set("day.plain", true);
      demo.set("life.bugs", 0);
    });
    await p.waitForTimeout(2500);
    let still = false;
    for (let i = 0; i < 8 && !still; i++) still = await resting(p);
    check("都关掉，页面停下来", still);
    await put(p, "@pond~0~5~90 0,0", { ...quiet, "scene.water": true, "life.fish": 1, "life.bugs": 1 });
    let fish = false,
      dart = false;
    for (let i = 0; i < 30 && !(fish && dart); i++) {
      await p.waitForTimeout(200);
      fish ||= await seen(p, "life-fish");
      dart ||= await seen(p, "life-dragonflies");
    }
    check("水里有鱼影，水边有蜻蜓", fish && dart, `${fish} ${dart}`);
    await p.evaluate(() => demo.set("paint.strokes", ""));
    await settle(p);
    await p.waitForTimeout(2500);
    check(
      "全拿走以后什么都不剩",
      await p.evaluate(
        () =>
          !demo.life.sway.units.size &&
          !demo.stage.scene.children.some((o) => /^life-/.test(o.name) && o.visible),
      ),
    );
  },
  /* 减少动态效果 */
  async () => {
    const p = await open({ bare: true, camera, reducedMotion: "reduce" });
    await put(p, "@cherry-tree~20~1~80 0,-20;@cottage~20~5~90 -120,-20;@tulip~20~5~30 80,40", {
      "scene.ball": false,
      "scene.wind": false,
      "life.smoke": 1,
      "life.bugs": 1,
    });
    await hushed(p);
    check(
      "选了减少动态效果：都不动，页面停着",
      (await p.evaluate(() => !demo.life.sway.units.size)) &&
        !(await seen(p, "life-smoke")) &&
        (await resting(p)),
    );
  },
);
