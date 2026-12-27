/** 画笔：拿起放下、画、撤销、反悔、挪镜头、重来、撒花种灌木、草坡上画、手机上画 */
import { check, differ, open, pixels, resting, settle, spot, stroke, suite } from "./kit.mjs";

const camera = [
    [1.2, 2.3, 2.6],
    [0, 0, 0.1],
  ],
  path = [
    [-0.9, 0.5],
    [0.1, 0.1],
    [0.9, 0.6],
  ],
  strokes = (p) => p.evaluate(() => demo.doc.paint.strokes),
  pose = (p) => p.evaluate(() => demo.stage.camera.position.toArray()),
  far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  /** 点第几格。名字见下面这一串 */
  TOOLS = ["grass", "soil", "height", "shade", "flower", "foliage", "herb", "shrub", "eraser"],
  tool = (p, name) => p.click(`#palette .slots button:nth-of-type(${TOOLS.indexOf(name) + 1})`),
  /** 拿起画笔，镜头摆好 */
  take = async (p, at = camera) => {
    await p.evaluate(() => demo.enterMode("brush"));
    await p.waitForTimeout(900);
    /* 风停的时候草停在当时的姿势，对齐了才好比画面 */
    await p.evaluate(([a, b]) => {
      demo.lens.look(a, b, true);
      demo.uniforms.uWindWent.value = 0;
    }, at);
    await p.waitForTimeout(300);
    await settle(p);
    for (let i = 0; i < 6 && !(await resting(p)); i++);
  },
  draw = async (p, points, speed = 1.6) => {
    await p.mouse.move(...(await spot(p, points[0][0], 0, points[0][1])));
    await p.mouse.down();
    await stroke(p, points, speed, 0);
    await p.mouse.up();
  },
  /** 光标挪开，等都长完 */
  done = async (p) => {
    await p.mouse.move(700, 5);
    await settle(p);
    await p.waitForTimeout(450);
    for (let i = 0; i < 6 && !(await resting(p)); i++);
  },
  count = (p, kind) => p.evaluate((k) => demo.garden.plants.layout.filter((q) => q.kind === k).length, kind),
  /** 笔画里种着哪几丛灌木，写成名字 */
  bushes = async (p) => (await strokes(p)).match(/(?<=@)(dense|round|flower)-bush/g) ?? [];

await suite(
  { title: "画笔", together: 3 },
  /* 拿起、放下 */
  async () => {
    const p = await open();
    await p.evaluate(() => demo.set("scene.ball", true));
    await p.keyboard.press("v");
    await p.waitForTimeout(700);
    await p.click("[data-part=paint]");
    await p.waitForTimeout(1100);
    const state = () =>
      p.evaluate(() => ({
        on: demo.easel.on,
        level: document.querySelector("#bench").dataset.level,
        folded: document.body.classList.contains("folded"),
        ball: demo.toy.ball.visible,
      }));
    const a = await state();
    check("拿起画笔，托盘换上来", a.on && a.level === "paint");
    check("球让开", !a.ball);
    check("铺满时先给泥土", (await p.evaluate(() => demo.easel.slot)) === "soil");
    await p.click("[data-part=hand]");
    await p.waitForTimeout(700);
    const b = await state();
    check("点“选择”，放下画笔", !b.on && b.level === "hand");
    await p.keyboard.press("b");
    await p.waitForTimeout(300);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(100);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(900);
    const c = await state();
    check("按两下 Esc 回到预览，球也回来", !c.on && c.level === "start" && c.ball);
    await p.keyboard.press("b");
    await p.waitForTimeout(900);
    for (const [key, slot] of [
      ["9", "eraser"],
      ["2", "soil"],
      ["1", "grass"],
    ]) {
      await p.keyboard.press(key);
      check("快捷键 " + key, (await p.evaluate(() => demo.easel.slot)) === slot);
    }
    const size = () => p.evaluate(() => demo.easel.size),
      s0 = await size();
    await p.keyboard.press("]");
    check("] 变粗", (await size()) > s0);
    await p.keyboard.press("[");
    check("[ 变细", Math.abs((await size()) - s0) < 1e-6);
  },
  /* 画一条路 */
  async () => {
    const p = await open({ calm: true });
    await take(p);
    const before = await pixels(p);
    await draw(p, path);
    await done(p);
    const text = await strokes(p),
      drawn = await pixels(p);
    check("画出一条路", text.startsWith("s") && differ(before, drawn) > 3000, differ(before, drawn));
    check("画完就停下，不空转", await resting(p));
    await p.keyboard.press("Meta+z");
    await done(p);
    check(
      "撤销，一笔都收回",
      (await strokes(p)) === "" && differ(before, await pixels(p)) < 120,
      differ(before, await pixels(p)),
    );
    await p.keyboard.press("Meta+Shift+z");
    await done(p);
    check(
      "重做，又画上了",
      (await strokes(p)) === text && differ(drawn, await pixels(p)) < 120,
      differ(drawn, await pixels(p)),
    );
    /* 反悔 */
    await p.mouse.move(...(await spot(p, -0.7, 0, -0.5)));
    await p.mouse.down();
    await stroke(
      p,
      [
        [-0.7, -0.5],
        [0.6, -0.5],
      ],
      1.8,
      0,
    );
    await p.keyboard.press("Escape");
    await p.mouse.up();
    await done(p);
    check(
      "画到一半按 Esc，这一笔不算",
      (await strokes(p)) === text && (await p.evaluate(() => demo.easel.on)),
    );
    check("画过的地方变回去", differ(drawn, await pixels(p)) < 200, differ(drawn, await pixels(p)));
    /* 挪镜头 */
    await tool(p, "grass");
    const a = await pose(p);
    await p.keyboard.down("Space");
    await p.mouse.move(400, 300);
    await p.mouse.down();
    await p.mouse.move(500, 330, { steps: 8 });
    await p.mouse.up();
    await p.keyboard.up("Space");
    await p.waitForTimeout(700);
    const b = await pose(p);
    check(
      "刚点完工具，按着空格拖也是平移",
      far(a, b) > 0.1 && Math.abs(a[1] - b[1]) < 0.02 && (await strokes(p)) === text,
    );
    await p.mouse.move(400, 300);
    await p.mouse.down({ button: "right" });
    await p.mouse.move(480, 300, { steps: 8 });
    await p.mouse.up({ button: "right" });
    await p.waitForTimeout(700);
    check("右键拖是旋转", far(b, await pose(p)) > 0.1 && (await strokes(p)) === text);
    /* 关掉再打开 */
    await p.evaluate(([a, b]) => demo.lens.look(a, b, true), camera);
    await p.reload();
    await p.waitForTimeout(3000);
    await take(p);
    await done(p);
    check(
      "关掉再打开，画还在",
      (await strokes(p)) === text && differ(drawn, await pixels(p)) < 200,
      differ(drawn, await pixels(p)),
    );
  },
  /* 重来、撒花、种灌木、橡皮、高矮、深浅 */
  async () => {
    const p = await open({ calm: true });
    await take(p);
    await p.click("#palette .again");
    await p.waitForTimeout(400);
    await p.click("[data-base=bare]");
    await done(p);
    check(
      "从空地开始",
      (await p.evaluate(() => demo.doc.paint.base)) === "bare" &&
        (await p.evaluate(() => demo.easel.slot)) === "grass",
    );
    const bare = await pixels(p),
      blades = () => p.evaluate(() => demo.garden.grass.batches.reduce((n, b) => n + b.mesh.count, 0));
    check("空地上一片草都没有", (await blades()) === 0, await blades());
    await p.evaluate(() => {
      document.querySelector(".wedge input").value = "0.8";
      document.querySelector(".wedge input").dispatchEvent(new Event("input"));
    });
    await draw(p, path);
    await done(p);
    check("刷到哪，草长到哪", (await blades()) > 700 && differ(bare, await pixels(p)) > 6000, await blades());
    await tool(p, "flower");
    await p.waitForTimeout(500);
    await p.click("[data-tool=yellow]");
    await draw(p, [
      [-0.7, 0.45],
      [0.3, 0.2],
    ]);
    await done(p);
    const y = await count(p, "yellow");
    check("撒黄花", y > 1 && (await count(p, "pink")) === 0, y);
    await tool(p, "shrub");
    await draw(p, [
      [0.7, 0.4],
      [0.72, 0.4],
    ]);
    await done(p);
    check("点一下种一丛灌木", String(await bushes(p)) === "dense-bush", await strokes(p));
    for (const [n, t, name] of [
      ["height", "tall", "长高"],
      ["height", "short", "割短"],
      ["shade", "light", "画浅"],
      ["shade", "deep", "画深"],
    ]) {
      const a = await pixels(p);
      await tool(p, n);
      await p.waitForTimeout(500);
      await p.click(`[data-tool=${t}]`);
      await draw(p, [
        [-0.7, 0.4],
        [0.1, 0.1],
      ]);
      await done(p);
      const d = differ(a, await pixels(p), 6);
      check(name, d > 500, d);
    }
    const n = await blades();
    await tool(p, "eraser");
    await p.keyboard.press("BracketRight");
    await p.keyboard.press("Shift+BracketRight");
    await p.keyboard.press("Shift+BracketRight");
    await draw(p, path);
    await done(p);
    check(
      "橡皮收走花和灌木，草留着",
      (await count(p, "yellow")) <= y * 0.2 && !(await bushes(p)).length && (await blades()) >= n * 0.95,
      `花 ${y} 变成 ${await count(p, "yellow")}，灌木 ${await bushes(p)}，草 ${n} 变成 ${await blades()}`,
    );
    /* 边画边长出来的，和照着笔画重摆的，应该一样 */
    const live = await pixels(p);
    await p.reload();
    await p.waitForTimeout(3000);
    await take(p);
    await done(p);
    check("和整片重摆出来的一样", differ(live, await pixels(p)) < 200, differ(live, await pixels(p)));
  },
  /* 种灌木：一丛丛都是摆件，种完能点中、能单独挪 */
  async () => {
    const p = await open({ calm: true }),
      view = [
        [0, 3.4, 4.6],
        [0, 0, 0.2],
      ],
      row = [
        [-1.9, 0.5],
        [1.3, 0.8],
      ];
    await take(p, view);
    await p.evaluate(() => (demo.easel.size = 0.35));
    await tool(p, "shrub");
    await p.waitForTimeout(500);
    check(
      "能挑种哪种，默认密叶",
      (await p.evaluate(() =>
        [...document.querySelectorAll("#bench .bubble.on button")]
          .map((b) => b.textContent + b.ariaPressed)
          .join(),
      )) === "密叶true,圆球false,花灌木false,混着false",
    );
    const steps = await p.evaluate(() => demo.depth());
    await draw(p, row);
    await done(p);
    const many = (await bushes(p)).length,
      text = await strokes(p),
      sizes = new Set(text.split(";").map((s) => s.split("~")[3].split(" ")[0]));
    check("拖着走种一排，有大有小", many >= 4 && sizes.size > 2, text);
    check("一排算一步撤销", (await p.evaluate(() => demo.depth())) === steps + 1);
    await draw(p, row);
    await done(p);
    check("沿着原路再走一遍，不会叠着种", (await bushes(p)).length === many);
    /* 流量小，隔得开 */
    await p.keyboard.press("Meta+z");
    await done(p);
    check("撤销一整排", (await strokes(p)) === "");
    await p.keyboard.press("Shift+Digit2");
    await draw(p, row);
    await done(p);
    check("流量小就种得稀", (await bushes(p)).length < many && (await bushes(p)).length > 0);
    await p.keyboard.press("Meta+z");
    await done(p);
    await p.keyboard.press("Shift+Digit0");
    await p.click("[data-tool=bushes]");
    await draw(p, row);
    await done(p);
    check("混着种，不止一样", new Set(await bushes(p)).size > 1, (await bushes(p)).join());
    /* 画到一半反悔 */
    const before = await strokes(p);
    await p.mouse.move(...(await spot(p, -1.8, 0, -0.9)));
    await p.mouse.down();
    await stroke(
      p,
      [
        [-1.8, -0.9],
        [0.2, -1],
      ],
      1.6,
      0,
    );
    const growing = await p.evaluate(() => demo.things.standing.length);
    await p.keyboard.press("Escape");
    await p.mouse.up();
    await done(p);
    check(
      "种到一半按 Esc，全缩回去",
      (await strokes(p)) === before && (await p.evaluate(() => demo.things.standing.length)) < growing,
    );
    /* 回到造景：点中一丛，拖着挪 */
    await p.evaluate(() => demo.enterMode("build"));
    await p.waitForTimeout(900);
    await p.evaluate(([a, b]) => demo.lens.look(a, b, true), view);
    await done(p);
    const [x, z] = await p.evaluate(() => {
      const [q] = demo.things.list.filter((q) => !q.id.startsWith("wild-")).slice(-1);
      return [q.laid.feet[0].x, q.laid.feet[0].z];
    });
    await p.mouse.click(...(await spot(p, x, 0.3, z)));
    await p.waitForTimeout(500);
    const main = await p.evaluate(() => demo.chosen.main ?? "");
    check("种下的每一丛都点得中", /^(dense|round|flower)-bush~/.test(main), main);
    const [a, b] = await spot(p, x, 0.3, z);
    await p.mouse.move(a, b);
    await p.mouse.down();
    await p.mouse.move(a, b + 60, { steps: 8 });
    await p.waitForTimeout(80);
    await p.mouse.up();
    await done(p);
    const moved = (await strokes(p)).split(";").filter((s, i) => s !== before.split(";")[i]);
    check("只挪它一丛", moved.length === 1, moved.join());
  },
  /* 小草 */
  async () => {
    const p = await open({ calm: true });
    await take(p);
    const before = await pixels(p),
      herbs = () => p.evaluate(() => demo.herbs.list.length),
      blades = () => p.evaluate(() => demo.garden.grass.batches.reduce((n, b) => n + b.mesh.count, 0)),
      grass = await blades();
    await p.keyboard.press("7");
    await p.waitForTimeout(500);
    check("数字 7 是小草", (await p.evaluate(() => demo.easel.slot)) === "herb");
    await p.click("[data-tool=broad]");
    await draw(p, path);
    await done(p);
    const n = await herbs(),
      text = await strokes(p),
      one = await pixels(p);
    check(
      "刷到哪，小草长到哪",
      n > 15 && /^v\d/.test(text) && differ(before, one) > 1500,
      `${n} 丛 ${text.slice(0, 20)}`,
    );
    check("草让开", (await blades()) < grass - 80, `${grass} → ${await blades()}`);
    check("画完就停下，不空转", await resting(p));
    await p.keyboard.press("Meta+z");
    await done(p);
    check(
      "撤销，和没画过一样",
      (await herbs()) === 0 && differ(before, await pixels(p)) < 200,
      differ(before, await pixels(p)),
    );
    await p.keyboard.press("Meta+Shift+z");
    await done(p);
    check(
      "重做，和画的时候一样",
      (await herbs()) === n && differ(one, await pixels(p)) < 200,
      differ(one, await pixels(p)),
    );
    await tool(p, "eraser");
    await p.keyboard.press("BracketRight");
    await p.keyboard.press("Shift+BracketRight");
    await p.keyboard.press("Shift+BracketRight");
    await draw(p, path);
    await done(p);
    check("橡皮收走小草", (await herbs()) < n * 0.25, `${n} → ${await herbs()}`);
    const live = await pixels(p);
    await p.evaluate(() => {
      window.S = demo.doc.paint.strokes;
      demo.set("paint.strokes", "");
    });
    await done(p);
    await p.evaluate(() => demo.set("paint.strokes", S));
    await done(p);
    check("和整片重摆出来的一样", differ(live, await pixels(p)) < 200, differ(live, await pixels(p)));
    /* 先画过一小片，再长出很多：显卡上也得跟着多画，不能还停在头一次的数 */
    await p.evaluate(() => demo.set("paint.strokes", "v60/100/100 -80,0 160,0"));
    await done(p);
    const [most, short] = await p.evaluate(() => {
      const all = demo.herbs.batches.flat().map((b) => b.mesh.geometry);
      return [
        Math.max(...all.map((g) => g.instanceCount)),
        all.filter((g) => g._maxInstanceCount < g.instanceCount).length,
      ];
    });
    check(
      "一下子长出很多，一丛不少地画出来",
      most > 64 && !short,
      `最多一批 ${most} 丛，画不全的 ${short} 批`,
    );
  },
  /* 硬度和流量 */
  async () => {
    const p = await open({ calm: true });
    await take(p);
    const turn = (k, v) =>
        p.evaluate(
          ([k, v]) => {
            const r = document.querySelectorAll(".wedge input")[k];
            r.value = v;
            r.dispatchEvent(new Event("input"));
          },
          [k, v],
        ),
      blades = () => p.evaluate(() => demo.garden.grass.batches.reduce((n, b) => n + b.mesh.count, 0)),
      label = (k) => p.evaluate((k) => document.querySelectorAll(".len")[k].textContent, k),
      fresh = async () => {
        await p.evaluate(() => {
          const d = structuredClone(demo.doc);
          Object.assign(d.paint, { base: "bare", strokes: "", cap: 1 });
          demo.load(d);
        });
        await done(p);
      };
    await fresh();
    await tool(p, "grass");
    await turn(0, 0.7);
    await turn(1, 0.4);
    await turn(2, 0.3);
    const some = [];
    for (let i = 0; i < 4; i++) {
      await draw(p, path);
      await done(p);
      some.push(await blades());
    }
    check(
      "一遍一遍刷，越来越密",
      some.every((n, i) => !i || n > some[i - 1]) && some[3] > some[0] * 1.6,
      some.join(" "),
    );
    const a = await pixels(p),
      text = await strokes(p);
    check("存下来的笔画带着硬度和流量", /^g\d+\/\d+\/30 /.test(text), text.slice(0, 16));
    await p.evaluate((s) => demo.set("paint.strokes", s), "");
    await done(p);
    await p.evaluate((s) => demo.set("paint.strokes", s), text);
    await done(p);
    check(
      "和整片重摆出来的一样",
      (await blades()) === some[3] && differ(a, await pixels(p)) < 200,
      differ(a, await pixels(p)),
    );

    /* 一笔里来回刷 */
    await fresh();
    await draw(p, [
      [-0.6, 0.2],
      [0.6, 0.2],
    ]);
    await done(p);
    const once = await blades();
    await fresh();
    await draw(
      p,
      [
        [-0.6, 0.2],
        [0.6, 0.2],
        [-0.6, 0.2],
        [0.6, 0.2],
      ],
      2.4,
    );
    await done(p);
    check("不抬手来回刷，也会变密", (await blades()) > once * 1.3, `${once} 变成 ${await blades()}`);

    /* 最多刷到几成 */
    await fresh();
    await p.evaluate(() => demo.set("paint.cap", 0.3));
    for (let i = 0; i < 2; i++) await draw(p, path);
    await turn(2, 1);
    for (let i = 0; i < 2; i++) await draw(p, path);
    await done(p);
    const held = await blades();
    await p.evaluate(() => demo.set("paint.cap", 1));
    await draw(p, path);
    await done(p);
    check("“最多刷到几成”压得住", held < (await blades()) * 0.7, `${held} 对 ${await blades()}`);

    /* 软的笔散得开 */
    const wide = async (hard) => {
      await fresh();
      await turn(1, hard);
      await draw(p, [
        [-0.6, 0.2],
        [0.6, 0.2],
      ]);
      await done(p);
      return p.evaluate(() => {
        const z = demo.garden.grass.batches.flatMap((b) =>
          Array.from({ length: b.mesh.count }, (_, k) =>
            Math.abs(b.mesh.instanceMatrix.array[k * 16 + 14] - 0.2),
          ),
        );
        z.sort((a, b) => a - b);
        return [z[Math.floor(z.length * 0.5)], z[Math.floor(z.length * 0.98)]];
      });
    };
    const [hardMid, hardFar] = await wide(1),
      [softMid, softFar] = await wide(0);
    check(
      "软的笔中间密、往外疏",
      softMid / softFar < hardMid / hardFar - 0.04,
      [softMid / softFar, hardMid / hardFar].map((v) => v.toFixed(2)).join(" 对 "),
    );
    check("又硬又满时，边缘还是齐整的那种", /^g\d+ /.test(await (async () => (await wide(1), strokes(p)))()));

    /* 刚重来就下笔，地面还在翻新 */
    await p.evaluate(() => {
      const d = structuredClone(demo.doc);
      d.paint.strokes = "";
      demo.load(d);
    });
    await draw(p, path);
    await done(p);
    const early = await pixels(p),
      line = await strokes(p);
    await p.evaluate(() => demo.set("paint.strokes", ""));
    await done(p);
    await p.evaluate((s) => demo.set("paint.strokes", s), line);
    await done(p);
    const off = differ(early, await pixels(p));
    check("刚重来就下笔，也画得上", line.split(";").length === 1 && off < 200, off);

    /* 每样工具各记各的，快捷键 */
    await turn(1, 0.5);
    await tool(p, "soil");
    check("每样工具各记各的硬度", (await label(1)).includes("70%"), await label(1));
    await p.keyboard.press("Shift+BracketLeft");
    check("Shift + [ 变软", (await label(1)).includes("60%"), await label(1));
    await p.keyboard.press("Shift+Digit4");
    check("Shift + 4 是四成流量", (await label(2)).includes("40%"), await label(2));
    await tool(p, "grass");
    check("换回来还是原来那么硬", (await label(1)).includes("50%"), await label(1));
    await tool(p, "shrub");
    check(
      "灌木用不上硬度",
      await p.evaluate(
        () => document.querySelectorAll(".sizer")[1].inert && !document.querySelectorAll(".sizer")[2].inert,
      ),
    );
  },
  /* 草坡 */
  async () => {
    const p = await open({ calm: true });
    await p.evaluate(() => {
      demo.set("area.size", "meadow");
      demo.easel.hard = { soil: 0.3 };
      demo.easel.flow = { soil: 0.6 };
    });
    await p.waitForTimeout(3000);
    const at = [
        [9, 6.5, 14],
        [5, 0, 4],
      ],
      y = (x, z) => p.evaluate(([x, z]) => demo.land.height(x, z), [x, z]);
    await take(p, at);
    const before = await pixels(p),
      from = await spot(p, 3, await y(3, 5), 5),
      to = await spot(p, 7, await y(7, 4), 4);
    await p.mouse.move(...from);
    await p.mouse.down();
    await p.mouse.move(...to, { steps: 24 });
    await p.mouse.up();
    await done(p);
    const drawn = await pixels(p),
      text = await strokes(p);
    check("草坡外围也能画", text.length > 0 && differ(before, drawn) > 800, differ(before, drawn));
    await p.keyboard.press("Meta+z");
    await done(p);
    check("草坡上也能撤销", differ(before, await pixels(p)) < 300, differ(before, await pixels(p)));
    await p.keyboard.press("Meta+Shift+z");
    await done(p);
    check(
      "草坡上软软擦的，和重摆的一样",
      differ(drawn, await pixels(p)) < 300,
      differ(drawn, await pixels(p)),
    );
  },
  /* 面板里的参数、相册 */
  async () => {
    const p = await open({ calm: true });
    await p.evaluate(() => {
      demo.set("paint.strokes", "s20 -90,50 60,-30 90,40");
      demo.openBook("album");
    });
    await settle(p);
    const text = await strokes(p);
    await p.locator(".card", { hasText: "黄昏的草地" }).locator("button").first().click();
    await p.waitForTimeout(1500);
    check("换自带的照片，画过的留着", (await strokes(p)) === text);
    check(
      "那张照片亮着",
      await p.evaluate(() =>
        [...document.querySelectorAll(".card")]
          .find((c) => c.textContent.includes("黄昏的草地"))
          .classList.contains("on"),
      ),
    );
    await p.locator(".card", { hasText: "默认" }).locator("button").first().click();
    await p.waitForTimeout(1500);
    check("“默认”全部重置", (await strokes(p)) === "");
    await p.evaluate(() => demo.openBook("env", "ground/画笔"));
    await p.waitForTimeout(700);
    await p.waitForTimeout(600);
    const tag = p.locator(".gate", { hasText: "先用画笔" }).first();
    await tag.evaluate((e) => e.click());
    await p.waitForTimeout(700);
    check("“要先画几笔”直接拿起那支笔", await p.evaluate(() => demo.easel.on && demo.easel.slot === "soil"));
  },
  /* 橡皮不擦泥土：说一声，给个按钮换成草 */
  async () => {
    const p = await open({ width: 1200, height: 760, calm: true });
    await take(p);
    const pass = async () => {
      const [a, b] = [await spot(p, -0.4, 0, 0.3), await spot(p, 0.5, 0, 0.3)];
      await p.mouse.move(...a);
      await p.mouse.down();
      await p.mouse.move(...b, { steps: 10 });
      await p.mouse.up();
      await p.waitForTimeout(250);
    };
    await p.keyboard.press("2");
    await pass();
    const was = await strokes(p);
    await p.keyboard.press("9");
    await pass();
    check(
      "橡皮擦在泥土上：没有变，提示用草覆盖",
      (await strokes(p)) === was && /用草覆盖/.test(await p.textContent("#toast.on")),
    );
    await p.click("#toast button");
    check("点提示里的按钮，换成草", await p.evaluate(() => demo.easel.slot === "grass"));
  },
  /* 手机：一根手指画，两根手指挪 */
  async () => {
    const p = await open({ width: 390, height: 800, hasTouch: true, calm: true });
    await take(p);
    const cdp = await p.context().newCDPSession(p),
      send = (type, ...pts) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    await send("touchStart", [120, 260, 1]);
    for (let i = 1; i < 14; i++) {
      await send("touchMove", [120 + i * 10, 260 + i * 3, 1]);
      await p.waitForTimeout(16);
    }
    await send("touchEnd");
    await done(p);
    const text = await strokes(p),
      a = await pose(p);
    check("一根手指能画", text.length > 0);
    await send("touchStart", [120, 330, 1]);
    await send("touchMove", [135, 332, 1]);
    await send("touchStart", [135, 332, 1], [260, 330, 2]);
    for (let i = 1; i < 14; i++) {
      await send("touchMove", [135 - i * 3, 332, 1], [260 + i * 6, 330, 2]);
      await p.waitForTimeout(16);
    }
    await send("touchEnd");
    await p.waitForTimeout(900);
    check(
      "放上第二根手指，就变成挪镜头",
      (await strokes(p)) === text && far(a, await pose(p)) > 0.1,
      far(a, await pose(p)),
    );
  },
);
