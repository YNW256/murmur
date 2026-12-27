/** 造景里的选中：多选、复制粘贴、样式、直接拖的圆钮、划过预览、草地里原来的灌木 */
import {
  ballAt,
  check,
  differ,
  drawer,
  fingers,
  open,
  pixels,
  resting,
  roll,
  settle,
  spot,
  suite,
  hushed,
} from "./kit.mjs";

const camera = [
    [1.6, 2.6, 4.2],
    [0, 0.3, 0],
  ],
  text = (p) => p.evaluate(() => demo.doc.paint.strokes),
  things = (p) => p.evaluate(() => demo.things.standing.filter((id) => !/^wild-(nook|bush)/.test(id))),
  take = async (p, group) => {
    await p.evaluate(() => {
      demo.enterMode("build");
      demo.things.force = 0;
    });
    await p.waitForTimeout(900);
    await p.evaluate(([a, b]) => {
      demo.lens.look(a, b, true);
      demo.uniforms.uWindWent.value = 0;
    }, camera);
    if (group) await slot(p, group);
    await p.waitForTimeout(250);
  },
  slot = async (p, group) => {
    await drawer(p, group);
    await p.waitForTimeout(150);
  },
  put = async (p, x, z) => {
    const [a, b] = await spot(p, x, 0, z);
    await p.mouse.move(a, b);
    await p.waitForTimeout(80);
    await p.mouse.down();
    await p.mouse.up();
  },
  /** 选中东西时镜头会让一让，比画面之前先回到原来的机位 */
  back = (p, view = camera) => p.evaluate(([a, b]) => demo.lens.look(a, b, true), view),
  done = async (p) => {
    await p.mouse.move(640, 4);
    await p.waitForTimeout(250);
    await settle(p);
    await p.waitForTimeout(500);
    /* 机器忙的时候收得慢，等到真的一帧都不画了再比 */
    await hushed(p);
  };

await suite(
  { title: "选中", together: 2 },
  /* 多选、复制、粘贴、样式、按着 ⌥ 拖 */
  async () => {
    const p = await open({ width: 1300, height: 760, calm: true }),
      run = (f, a) => p.evaluate(f, a),
      list = async () => (await text(p)).split(";").filter((s) => s[0] === "@"),
      picked = () => run(() => [demo.chosen.main, ...demo.chosen.also].filter(Boolean).length),
      click = async (x, z, y = 0.12) => {
        const [a, b] = await spot(p, x, y, z);
        await p.mouse.click(a, b);
        await p.waitForTimeout(350);
      };
    await take(p, "hand");
    await run(() =>
      demo.set(
        "paint.strokes",
        "@boulder~0~5~40 -120,40~;@boulder~0~6~40 -30,40;@barrel~0~3~40 60,40".replace("~;", ";"),
      ),
    );
    await done(p);
    /* 指着的那件整个亮起来，移开就暗回去，也不留下圈 */
    const lit = () => run(() => demo.things.list.filter((q) => demo.things.litOf(q.id) > 0.99).length);
    await p.mouse.move(...(await spot(p, 0.6, 0.12, 0.4)));
    await p.waitForTimeout(420);
    check("指着的那一件整个亮起来", (await lit()) === 1);
    await p.mouse.move(...(await spot(p, -1.2, 0, -1.2)));
    await p.waitForTimeout(520);
    check(
      "移开就暗回去",
      (await run(() => demo.things.list.every((q) => !demo.things.litOf(q.id)))) === true,
    );
    await click(-1.2, 0.4);
    await p.keyboard.down("Shift");
    await click(-0.3, 0.4);
    await p.keyboard.up("Shift");
    check("按 ⇧ 再点，选中两件", (await picked()) === 2);
    /* 几件同款一起选中，参数一起改 */
    await run(() => demo.set("own." + [demo.chosen.main, ...demo.chosen.also].join("+") + "|tall", 1.4));
    await done(p);
    const tall = (await list()).filter((s) => s.includes("tall=1.4")).length;
    check("同款的一起改", tall === 2, await text(p));
    const [a, b] = await spot(p, -0.3, 0.12, 0.4);
    await p.mouse.move(a, b);
    await p.mouse.down();
    await p.mouse.move(a, b + 70, { steps: 8 });
    await p.mouse.up();
    await done(p);
    const z = (await list()).map((s) => +s.split(" ")[1].split(",")[1]);
    check("拖一件，选中的一起走", z[0] > 45 && z[0] === z[1] && z[2] === 40, z.join());
    await p.keyboard.press("Meta+c");
    await p.waitForTimeout(150);
    const [c, d] = await spot(p, 0.3, 0, -0.7);
    await p.mouse.move(c, d);
    await p.keyboard.press("Meta+v");
    await done(p);
    check("复制、粘贴两件", (await list()).length === 5 && (await picked()) === 2, await text(p));
    const at = (await list()).slice(3).map((s) => s.split(" ")[1].split(",").map(Number));
    check("粘在光标那儿", Math.hypot((at[0][0] + at[1][0]) / 2 - 30, at[0][1] + 70) < 12, at.join("|"));
    const look = async (i) => (await list())[i].split(" ")[0].split("~").slice(3).join("~");
    check(
      "粘出来的和原来一样",
      (await look(0)) === (await look(3)) && (await look(1)) === (await look(4)),
      await text(p),
    );
    await p.keyboard.press("Meta+z");
    await done(p);
    check("粘贴算一步", (await list()).length === 3);
    /* 按着 ⌥ 拖：原来的留下，拖走的是复制品 */
    await click(0.6, 0.4, 0.2);
    const [e, f] = await spot(p, 0.6, 0.2, 0.4);
    await p.mouse.move(e, f);
    await p.keyboard.down("Alt");
    await p.mouse.down();
    await p.mouse.move(e + 90, f - 60, { steps: 8 });
    await p.mouse.up();
    await p.keyboard.up("Alt");
    await done(p);
    const barrels = (await list()).filter((s) => s.startsWith("@barrel"));
    check("按着 ⌥ 拖出一件新的", barrels.length === 2 && barrels[0].endsWith(" 60,40"), barrels.join(";"));
    await p.keyboard.press("Meta+d");
    await done(p);
    check("⌘D 再来一件", (await list()).filter((s) => s.startsWith("@barrel")).length === 3);
    /* 样式：大小、朝向留着，别的都带过去 */
    await run(() =>
      demo.set("paint.strokes", "@boulder~20~5~40~stone=%23aa8866,tall=1.3 -90,40;@boulder~80~6~60 60,40"),
    );
    await done(p);
    await click(-0.9, 0.4);
    await p.keyboard.press("Alt+Meta+KeyC");
    await click(0.6, 0.4);
    await p.keyboard.press("Alt+Meta+KeyV");
    await done(p);
    const [, two] = await list();
    check("粘贴样式", two.startsWith("@boulder~80~6~60~") && two.includes("tall=1.3"), two);
    /* 存成自己的样式：参数卡里能换，托盘里能直接摆 */
    await p.click("#tabs [data-id=whole]");
    await p.waitForTimeout(400);
    await p.click(".styles .add");
    await p.waitForTimeout(500);
    check(
      "存为样式，并且标成正穿着的",
      (await p.locator('.styles .own [aria-pressed="true"]').count()) === 1,
    );
    await p.click(".styles .row > button:first-child");
    await done(p);
    check("点“默认”换回去", !(await list())[1].includes("="), (await list())[1]);
    await slot(p, "stone");
    await p.waitForTimeout(400);
    await p.click('#bench .bubble.on [data-id="boulder@样式 1"]');
    await p.waitForTimeout(500);
    await put(p, 0, -0.6);
    await done(p);
    const last = (await list()).at(-1);
    check("托盘里直接摆出存过的样式", last.startsWith("@boulder~") && last.includes("tall=1.3"), last);
    await slot(p, "hand");
    await put(p, 0.6, 0.4);
    await p.waitForTimeout(300);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(300);
    check(
      "按 Esc 取消选中，参数卡收起",
      (await picked()) === 0 && (await run(() => document.body.classList.contains("folded"))),
    );
  },
  /* 草地里本来就有的灌木：点到就换成摆件，看不出换过，也不多占一步撤销 */
  async () => {
    const p = await open({ calm: true });
    await take(p, "hand");
    const view = [
      [2.4, 1.6, 1.8],
      [1, 0.25, -0.4],
    ];
    await back(p, view);
    await done(p);
    const before = await pixels(p),
      steps = await p.evaluate(() => demo.depth());
    await p.mouse.click(...(await spot(p, 1.1, 0.32, -0.5)));
    await p.waitForTimeout(500);
    const main = await p.evaluate(() => demo.chosen.main ?? "");
    check("点野生的灌木，换成密叶灌木", main.startsWith("dense-bush~"), main);
    check("不多占一步撤销", (await p.evaluate(() => demo.depth())) === steps);
    await p.keyboard.press("Escape");
    await back(p, view);
    await done(p);
    check("样子没变", differ(before, await pixels(p)) < 2000, differ(before, await pixels(p)));
  },
  /* 直接在它身上拖：转、放大、调高、接着画；预设划过就先看看 */
  async () => {
    const p = await open({ width: 1200, height: 760, calm: true }),
      run = (f, a) => p.evaluate(f, a),
      list = async () => (await text(p)).split(";"),
      grip = (k) =>
        run((k) => {
          const e = document.querySelector(".grip." + k),
            r = e.getBoundingClientRect();
          return e.hidden ? undefined : [r.left + r.width / 2, r.top + r.height / 2];
        }, k),
      pull = async (k, dx, dy) => {
        const [x, y] = await grip(k);
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x + dx, y + dy, { steps: 10 });
        await p.waitForTimeout(80);
        await p.mouse.up();
        await done(p);
      },
      part = async (n, i) => +(await list())[n].split(" ")[0].split("~")[i];
    await take(p, "hand");
    await run(() => demo.set("paint.strokes", "@cottage~0~5~60 -50,-30;@stone-wall~0~5~14 60,90 40,0 40,0"));
    await done(p);
    await run(() => demo.select("cottage~5"));
    await p.waitForTimeout(500);
    check(
      "房子有转、大小、高三个圆钮，没有延长",
      !!(await grip("turn")) && !!(await grip("size")) && !!(await grip("high")) && !(await grip("more")),
    );
    const steps = await run(() => demo.depth());
    await pull("turn", -70, 40);
    check("拖着转", (await part(0, 1)) !== 0, (await list())[0]);
    check("拖一次算一步", (await run(() => demo.depth())) === steps + 1);
    await pull("size", -40, 30);
    check("往外拖就放大", (await part(0, 3)) > 62, (await list())[0]);
    await pull("high", 0, -40);
    check(
      "往上拉，墙变高",
      /high=0\.[89]|high=1/.test((await list())[0]) || (await list())[0].includes("="),
      (await list())[0],
    );
    await run(() => demo.select("stone-wall~5"));
    await p.waitForTimeout(500);
    const was = (await list())[1];
    check("墙的尽头能接着画，不能转", !!(await grip("more")) && !(await grip("turn")));
    await pull("more", 90, -10);
    const now = (await list())[1];
    check("接着往下画，前面的不动", now.startsWith(was) && now.length > was.length, now);
    /* 划过就看看 */
    await run(() => {
      demo.select("cottage~5");
      demo.openBook("card", "roof");
    });
    await p.waitForTimeout(700);
    await p.locator(".col").first().click();
    await p.waitForTimeout(500);
    const before = await text(p),
      shown = () =>
        run(() => JSON.stringify(demo.now.want.paint.strokes) === JSON.stringify(demo.doc.paint.strokes));
    await p.locator(".picker .dots button").nth(4).hover();
    await p.waitForTimeout(500);
    check("划过颜色，画面先换上，还没存", !(await shown()) && (await text(p)) === before);
    await p.mouse.move(400, 400);
    await p.waitForTimeout(500);
    check("移开就复原", await shown());
    await p.locator(".picker .dots button").nth(4).click();
    await p.waitForTimeout(200);
    check("点了才算", (await text(p)) !== before && (await shown()));
  },
  /* 高的东西：放下就看得见，抓着树冠能拖，按钮不被别的东西压住，中途能反悔 */
  async () => {
    const p = await open({ width: 1280, height: 720, calm: true }),
      run = (f, a) => p.evaluate(f, a),
      list = async () => (await text(p)).split(";"),
      /** 圆钮、按钮、托盘上的格子，正中间点下去点到的是不是自己 */
      hidden = () =>
        run(() =>
          [...document.querySelectorAll(".grip, #handle button, #bench button")]
            .filter((e) => !e.hidden && e.offsetParent && getComputedStyle(e).visibility !== "hidden")
            .flatMap((e) => {
              const r = e.getBoundingClientRect(),
                top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return e.contains(top) ? [] : [e.textContent.trim() || e.className];
            })
            .join(" "),
        ),
      near = [
        [0.95, 0.95, 1.95],
        [0.55, 0.06, 0.35],
      ];
    await run(([a, b]) => demo.lens.look(a, b, true), near);
    await run(() => demo.set("scene.ball", false));
    await p.click(".start");
    await p.waitForTimeout(700);
    check("贴着草皮进编辑，镜头退到看得见整块地", (await run(() => demo.lens.spot.dist)) > 4.5);
    await run(() => demo.set("paint.strokes", "@round-tree~0~4~70 20,120"));
    await done(p);
    const yields = () => run(() => demo.things.list.some((b) => b.yields));
    check("造景里，挡在镜头跟前的树不躲", !(await yields()));

    const [x, y] = await spot(p, 0.2, 1.15, 1.2),
      from = (await list())[0];
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x - 130, y, { steps: 8 });
    await p.waitForTimeout(80);
    await p.mouse.up();
    await done(p);
    const [ax, az] = from.split(" ")[1].split(",").map(Number),
      [bx, bz] = (await list())[0].split(" ")[1].split(",").map(Number);
    check("按住树冠也拖得动", Math.hypot(bx - ax, bz - az) > 20, (await list())[0]);
    check("挪的远近和光标差不多", Math.hypot(bx - ax, bz - az) < 160, [bx - ax, bz - az].join());

    /* 拖着圆钮按 Esc */
    const still = await text(p),
      steps = await run(() => demo.depth());
    for (const k of ["size", "turn", "high"]) {
      const [u, v] = await run((k) => {
        const r = document.querySelector(".grip." + k).getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      }, k);
      await p.mouse.move(u, v);
      await p.mouse.down();
      await p.mouse.move(u + 40, v - 40, { steps: 5 });
      await p.keyboard.press("Escape");
      await p.mouse.move(u + 70, v - 70, { steps: 3 });
      await p.mouse.up();
      await p.waitForTimeout(200);
      check(
        `拖着“${{ size: "缩放", turn: "旋转", high: "高度" }[k]}”按 Esc：回到原样`,
        (await text(p)) === still,
      );
    }
    check(
      "反悔不算一步，还选着它",
      (await run(() => demo.depth() + "|" + demo.chosen.main)) === steps + "|round-tree~4",
    );

    /* 按着 ⌥ 拖出一件，中途不要了 */
    const [u, v] = await spot(p, bx / 100, 1.15, bz / 100);
    await p.keyboard.down("Alt");
    await p.mouse.move(u, v);
    await p.mouse.down();
    await p.mouse.move(u + 90, v, { steps: 6 });
    /* 手里拖着的时候撤销，什么也不发生 */
    await p.keyboard.press("Meta+z");
    await p.keyboard.press("Escape");
    await p.mouse.up();
    await p.keyboard.up("Alt");
    await p.waitForTimeout(250);
    check(
      "⌥ 拖到一半按 Esc：不多一件，选中的还是原来那件",
      (await text(p)) === still && (await run(() => demo.chosen.main)) === "round-tree~4",
    );

    /* 遮挡：几种高矮，几种窗口 */
    for (const [w, h] of [
      [1280, 720],
      [1200, 560],
      [920, 700],
    ]) {
      await p.setViewportSize({ width: w, height: h });
      for (const s of ["round-tree~0~4~70 20,0", "bell-tower~0~4~70 -30,-40"]) {
        await run((s) => {
          demo.select(undefined);
          demo.set("paint.strokes", "@" + s);
        }, s);
        await back(p, [
          [1.9, 2.7, 6],
          [0, 0.4, 0],
        ]);
        await p.waitForTimeout(250);
        const [i, , n, , q] = s.split(/[~ ]/).concat(s.split(" ")[1]),
          [px, pz] = q.split(",").map((t) => t / 100);
        await p.mouse.click(...(await spot(p, px, 0.7, pz)));
        await p.waitForTimeout(700);
        const open = await hidden();
        await run(() => demo.closeBook());
        await p.waitForTimeout(500);
        check(
          `${w}×${h} ${i}~${n}：按钮、圆钮、托盘互相不压`,
          !open && !(await hidden()),
          open + "｜" + (await hidden()),
        );
      }
    }
    /* 面板在下面的窗口：点一下先给按钮，不自己开卡 */
    await p.setViewportSize({ width: 760, height: 800 });
    await p.waitForTimeout(400);
    await run(() => demo.select(undefined));
    await p.mouse.click(...(await spot(p, -0.3, 0.7, -0.4)));
    await p.waitForTimeout(500);
    check(
      "窄窗口点一下，先出按钮，不翻参数卡",
      await run(
        () =>
          getComputedStyle(document.querySelector("#handle")).opacity === "1" &&
          document.body.classList.contains("folded"),
      ),
    );
  },
);
