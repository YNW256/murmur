/** 简介：头一回打开自己出来，四页能翻，窗里跟着换；技术那一页的线框、分级、读数都是真的；关上以后自己的一切照旧 */
import { check, open, settle, suite } from "./kit.mjs";

const at = (p, f, a) => p.evaluate(f, a),
  wait = (p, ms) => p.waitForTimeout(ms),
  until = (p, f, a, ms = 9000) =>
    p
      .waitForFunction(f, a, { timeout: ms })
      .then(() => true)
      .catch(() => false),
  shown = (p) => at(p, () => demo.about.on),
  strokes = (p) => at(p, () => demo.now.want.paint.strokes),
  title = (p) =>
    at(p, () => {
      const e = document.querySelector("#about .page.on :is(h1, h2)");
      return e.querySelector("svg")?.ariaLabel ?? e.textContent;
    }),
  mine = (p) => at(p, () => JSON.stringify(demo.doc)),
  page = (p, n) => at(p, (n) => document.querySelectorAll("#about .marks button")[n].click(), n),
  pick = (p, id) => at(p, (id) => document.querySelector(`#about .page.on [data-id="${id}"]`).click(), id),
  /** 窗里换好了 */ arrived = (p) =>
    until(p, () => !demo.pending.on && document.querySelector("#about .acts b")),
  /** 自己的那一处，和关上以后不该变的每一样 */
  state = (p) =>
    at(p, () => ({
      doc: JSON.stringify(demo.doc),
      view: demo.lens.view
        .flat()
        .map((v) => v.toFixed(2))
        .join(),
      hour: demo.clock.hour.toFixed(2),
      flow: JSON.stringify([demo.flow.on, demo.flow.minutes, demo.flow.speed, demo.flow.held]),
      strokes: demo.now.want.paint.strokes,
      air: JSON.stringify([demo.now.want.weather, demo.now.want.look, demo.now.want.day]),
      device: localStorage["murmur.device"],
      mode: demo.mode.now,
      depth: demo.depth(),
    })),
  /** 收干净了没有 */
  clean = (p) =>
    at(
      p,
      () =>
        !demo.stage.over &&
        !demo.meadow.tint &&
        demo.stage.renderer.info.autoReset &&
        !document.querySelector("#about .split.on"),
    ),
  /** 纸上有没有哪一块被切掉、折行、压到底下的按钮 */
  tidy = (p) =>
    at(p, () => {
      const q = (s) => document.querySelector(s),
        box = (e) => e.getBoundingClientRect(),
        leaf = box(q("#about .leaf")),
        foot = box(q("#about footer")),
        pane = box(q("#about .pane")),
        acts = box(q("#about .acts")),
        page = q("#about .page.on"),
        row = page.querySelector(".shots"),
        slides = row && row.scrollWidth > row.clientWidth + 1,
        /* 能横着滑的那一排，右边露出半张是故意的 */
        parts = [
          ...page.querySelectorAll(
            "h1, h1 em, h2, p, .tech button, .tech b, [data-id], [data-id] span, .total",
          ),
        ].filter((e) => box(e).width && !(slides && row.contains(e) && !e.matches(".total"))),
        one = [...page.querySelectorAll("h1 em, h2, b, .total span, [data-id] span"), q("#about .enter")];
      return {
        across: parts.every((e) => box(e).left >= leaf.left && box(e).right <= leaf.right - 4),
        down: parts.every((e) => box(e).bottom <= foot.top + 1),
        foot: foot.bottom <= innerHeight && box(q("#about .enter")).right <= leaf.right,
        acts:
          !acts.width ||
          (acts.left >= pane.left &&
            acts.right <= pane.right &&
            q("#about .acts").scrollWidth <= Math.ceil(acts.width) + 1),
        lines: one
          .filter((e) => box(e).width)
          .every((e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            const l = [...r.getClientRects()].map((c) => c.top + c.height / 2);
            return Math.max(...l) - Math.min(...l) < box(e).height * 0.6;
          }),
      };
    });

await suite(
  { title: "简介", together: 2 },
  async () => {
    const p = await open({ width: 1440, height: 860, fresh: true });
    check("头一回打开，简介自己出来", (await shown(p)) && (await title(p)) === "Murmur", await title(p));
    check(
      "界面都还没上来",
      await at(p, () => getComputedStyle(document.querySelector("#dock")).visibility === "hidden"),
    );
    /* 停着不动，过几秒轻轻提一句，几秒后自己淡掉 */
    const hint = () => at(p, () => +getComputedStyle(document.querySelector("#about .nudge")).opacity);
    check("刚打开，还没提", (await hint()) === 0);
    await until(p, () => +getComputedStyle(document.querySelector("#about .nudge")).opacity > 0.98);
    check("停了几秒，冒出“摸摸看？”", (await hint()) > 0.98);
    await until(p, () => +getComputedStyle(document.querySelector("#about .nudge")).opacity < 0.02);
    check("过一会儿自己淡掉", (await hint()) < 0.02);
    /* 窗里是真的草地 */
    const pane = await p.locator("#about .pane").boundingBox();
    await p.mouse.move(pane.x + 200, pane.y + 500);
    await p.mouse.move(pane.x + 420, pane.y + 540, { steps: 12 });
    check("窗里的草摸得到", await at(p, () => demo.toy.hand.seen));
    await wait(p, 11000);
    check("摸过以后就不再提", (await hint()) === 0);
    const view = await at(p, () => String(demo.lens.view));
    await p.mouse.move(200, 400);
    await p.mouse.down();
    await p.mouse.move(420, 480, { steps: 6 });
    await p.mouse.up();
    check("在纸上拖，镜头不动", (await at(p, () => String(demo.lens.view))) === view);
    const before = await mine(p);
    for (const [i, name] of ["场景", "摆件", "技术"].entries()) {
      await p.keyboard.press("ArrowRight");
      check(`翻到第 ${i + 2} 页，字当场就换`, (await title(p)) === name, await title(p));
      await wait(p, 900);
    }
    check("最后一页，右边的箭头不能再按", await p.locator("#about .arrow").nth(1).isDisabled());
    await page(p, 1);
    check(
      "场景：推荐六处，一共多少是数出来的",
      await at(p, () => {
        const shelves = [...document.querySelectorAll("#about .scenes [data-id] span")].map(
          (e) => e.textContent,
        );
        return (
          String(shelves) === "石圈,长屋,集市,平安夜,湖边,秋天" &&
          +document.querySelector("#about .scenes .total b").textContent === demo.scenes.length
        );
      }),
    );
    check(
      "大图都在",
      await at(p, () =>
        [...document.querySelectorAll("#about .shots img")].every((i) => i.src.length > 4000),
      ),
    );
    await arrived(p);
    await pick(p, "m-fair");
    check(
      "点了一张，窗里没换好之前不先报名字",
      !(await at(p, () => document.querySelector("#about .acts b"))),
    );
    await arrived(p);
    const fair = await strokes(p);
    check(
      "换好了，名字也对",
      (await at(p, () => document.querySelector("#about .acts b").textContent)) === "傍晚的集市" &&
        fair === (await at(p, () => demo.scenes.find((s) => s.id === "m-fair").doc.paint.strokes)),
    );
    await p.click("#about .acts .another");
    await arrived(p);
    const other = await strokes(p);
    check("场景能换个样子", other !== fair && !!other);
    await page(p, 2);
    await arrived(p);
    check(
      "摆件：每一类推荐一样，一共多少是数出来的",
      await at(p, () => {
        const l = document.querySelectorAll("#about .things [data-id]");
        return (
          l.length === 12 &&
          new Set([...l].map((e) => e.textContent)).size === 12 &&
          +document.querySelector("#about .things .total b").textContent > 200
        );
      }),
    );
    const was = await strokes(p);
    check(
      "不去动它，自己也换样子",
      /^@cottage/.test(was) &&
        (await until(p, (was) => demo.now.want.paint.strokes !== was, was)) &&
        /^@cottage/.test(await strokes(p)),
    );
    await pick(p, "campfire");
    await arrived(p);
    check("点哪样，窗里就是哪样", /^@campfire/.test(await strokes(p)), await strokes(p));
    for (const id of ["flagstones", "cherry-tree"]) {
      await pick(p, id);
      await arrived(p);
      await wait(p, 1500);
      const far = await at(p, () => demo.lens.spot.dist);
      check(`${id}：镜头停在跟前，没飞走`, far > 1.5 && far < 13, far.toFixed(1));
    }
    check("翻来翻去，自己的数值一点没动", (await mine(p)) === before);
    await p.keyboard.press("b");
    check("简介开着，别的快捷键不管用", (await at(p, () => demo.mode.now)) === "play");
    await p.keyboard.press("Escape");
    await wait(p, 1600);
    await settle(p);
    check(
      "按 Esc 关上，界面回来",
      !(await shown(p)) && (await p.locator("#dock").isVisible()) && (await p.locator("#quick").isVisible()),
    );
    check("关上以后还是自己的草地", (await strokes(p)) === "");
    check("镜头的中心回到正中", await at(p, () => Math.abs(demo.stage.camera.view.offsetX) < 1));
    await p.click("#tools .help");
    await wait(p, 400);
    await p.click("#howto .intro");
    await wait(p, 1000);
    check("从操作卡里还能打开", await shown(p));
    await page(p, 1);
    await pick(p, "longhouse");
    await arrived(p);
    const house = await strokes(p);
    await p.click("#about .acts .main");
    await wait(p, 1500);
    check(
      "打开场景：留下来了，还能撤销",
      !(await shown(p)) && (await strokes(p)) === house && (await at(p, () => demo.depth())) === 1,
    );
  },
  async () => {
    /* 自己摆过一处，是傍晚，镜头也挪过：看完简介，一样都不能变 */
    const p = await open({ width: 1280, height: 800 });
    await at(p, () => {
      const d = demo.clone(demo.scenes.find((s) => s.id === "cottage").doc);
      d.day.time = 17.4;
      d.weather.rain = 0.3;
      demo.load(d);
      demo.pose([2.4, 1.9, 4.2], [0.2, 0.4, 0], true);
    });
    await settle(p);
    await wait(p, 600);
    const home = await state(p);
    for (const [name, go] of [
      ["线框", "wire"],
      ["远近分级", "level"],
      ["实时数据", "data"],
      ["昼夜", "light"],
      ["天气", "air"],
    ]) {
      await at(p, () => demo.openAbout());
      await wait(p, 900);
      await page(p, 3);
      await pick(p, go);
      await until(p, () => !demo.pending.on);
      if (go === "wire") {
        check("线框：线出来了", await until(p, () => document.querySelector("#about .split.on")));
        /* 等它自己扫完那一遍 */
        await wait(p, 3000);
        const knob = await p.locator("#about .split i").boundingBox(),
          y = knob.y + 20;
        await p.mouse.move(knob.x + 22, y);
        await p.mouse.down();
        const [x0, y0] = [knob.x + 22, y];
        await p.mouse.move(x0 - 120, y0, { steps: 5 });
        await p.mouse.up();
        await wait(p, 200);
        const line = await at(p, () => document.querySelector("#about .split").getAttribute("aria-valuenow"));
        await wait(p, 700);
        check(
          "线框：拖到哪停在哪",
          (await at(p, () => document.querySelector("#about .split").getAttribute("aria-valuenow"))) === line,
        );
        await p.locator("#about .split").focus();
        await p.keyboard.press("ArrowRight");
        check(
          "线框：停在线上，方向键挪线，不翻页",
          +(await at(p, () => document.querySelector("#about .split").getAttribute("aria-valuenow"))) ===
            +line + 5 && (await title(p)) === "技术",
        );
        /* 右半边是纸，左半边是画：比一比两边的颜色 */
        const [left, right] = await at(p, () => {
          demo.stage.render();
          const c = document.createElement("canvas"),
            r = document.querySelector("#about .pane").getBoundingClientRect(),
            /* 画布只有窗那么大，不是整屏 */
            q = demo.stage.canvas.getBoundingClientRect(),
            k = demo.stage.canvas.width / q.width,
            x = c.getContext("2d");
          c.width = c.height = 20;
          const take = (u) => {
            x.drawImage(
              demo.stage.canvas,
              (r.left - q.left + r.width * u) * k,
              (r.top - q.top + r.height * 0.06) * k,
              40,
              10,
              0,
              0,
              20,
              20,
            );
            const d = x.getImageData(0, 0, 20, 20).data;
            return [d[0], d[1], d[2]];
          };
          return [take(0.02), take(0.9)];
        });
        check("线框：右边是纸，左边是画", right[0] > 225 && left[0] < 200, `${left} | ${right}`);
      }
      if (go === "level") {
        check("分级：涂上颜色了", await until(p, () => demo.meadow.tint === 1 && demo.xray.shown === 1));
        const read = () =>
            at(p, () => [
              demo.xray.tally().reduce((a, b) => a + b),
              document.querySelector("#about .acts .num").textContent,
            ]),
          [a] = await read();
        await wait(p, 5000);
        const [b, text] = await read();
        check("分级：镜头走着，面数跟着变", a > 1e4 && Math.abs(a - b) > a * 0.02, `${a} → ${b}`);
        check("分级：写的就是数出来的", Math.abs(parseFloat(text) * 1e4 - b) < b * 0.05, `${text} ${b}`);
      }
      if (go === "data") {
        await until(p, () => +document.querySelector("#about .data .big").textContent > 0);
        await wait(p, 700);
        const [fps, tris, now] = await at(p, () => [
          +document.querySelector("#about .data .big").textContent,
          [...document.querySelectorAll("#about .data .num")][1].textContent,
          demo.gauge.now,
        ]);
        check("读数：和性能浮窗是同一份", Math.abs(fps - now.fps) < 6 && /万$/.test(tris), `${fps} ${tris}`);
      }
      if (go === "light") {
        const h = await at(p, () => demo.clock.hour);
        check("昼夜：钟点自己走", await until(p, (h) => Math.abs(demo.clock.hour - h) > 1, h));
      }
      if (go === "air") check("天气：先下雨", await until(p, () => demo.now.want.weather.rain > 0.3));
      await at(p, () => document.querySelector("#about .enter").click());
      await wait(p, 1800);
      await settle(p);
      await until(p, (h) => demo.clock.hour.toFixed(2) === h, home.hour);
      const now = await state(p),
        off = Object.keys(home).filter((k) => home[k] !== now[k]);
      check(
        `看完${name}关上：自己的场景、镜头、钟点、天气都没变`,
        !off.length,
        off
          .map((k) => `${k} ${home[k]} → ${now[k]}`)
          .join("  ")
          .slice(0, 300),
      );
      check(`看完${name}关上：收干净了`, await clean(p));
    }
    /* 时间自己走着的：看完回来，从刚才那一刻接着走，场景里记的几点开始也不动 */
    await at(p, () => Object.assign(demo.flow, { on: true, minutes: 2 }));
    await until(p, () => demo.clock.hour > 18.4 && demo.clock.hour < 23, undefined, 20000);
    const late = await at(p, () => ((demo.flow.minutes = 16), demo.clock.hour));
    await at(p, () => demo.openAbout());
    await page(p, 3);
    await pick(p, "light");
    await until(p, () => demo.flow.minutes < 1);
    await wait(p, 2500);
    await at(p, () => document.querySelector("#about .enter").click());
    await wait(p, 1200);
    await until(p, () => !demo.pending.on && !demo.clock.walking);
    await settle(p);
    const [then, kept, flowing] = await at(p, () => [
      demo.clock.hour,
      demo.doc.day.time,
      demo.flow.on && demo.flow.minutes === 16,
    ]);
    check(
      "时间自己走着：回来还是刚才那一刻，接着走",
      Math.abs(then - late) < 0.5 && flowing,
      `${late.toFixed(2)} → ${then.toFixed(2)}`,
    );
    check("场景里记的几点开始没动", kept === 17.4, String(kept));
    await at(p, () => Object.assign(demo.flow, { on: false }));
    await wait(p, 900);
    /* 翻走也要收干净 */
    await at(p, () => demo.openAbout());
    await page(p, 3);
    await pick(p, "level");
    await until(p, () => demo.meadow.tint === 1);
    await page(p, 2);
    await wait(p, 600);
    check("从技术翻走：线框、颜色都收了", await clean(p));
    /*
     * 开了又关，借的还了、造的扔了：显存回到开之前。
     * 窗里隔几秒自己换一样，旧的退场、新的上台都会动显存：量的前后都没在换才算数，不然重量
     */
    let low, high, after, quiet;
    for (let i = 0; i < 14 && !quiet; i++) {
      await until(p, () => demo.settled(), undefined, 15000);
      [low, high, after, quiet] = await at(p, async () => {
        const { stage, xray } = demo,
          mb = () => stage.ledger.meshes / 1048576,
          wait = (ms) => new Promise((r) => setTimeout(r, ms)),
          of = demo.now.want,
          still = () => demo.settled() && demo.now.want === of;
        /* 后台也在一份一份地备料，会往显存里添东西：先叫它歇着，不然量到的是两件事 */
        demo.rehearsal.free = () => false;
        /* 上一处退场的网格是陆续还的：还在变小就不算数，等它还完 */
        await wait(300);
        const was = mb();
        await wait(500);
        stage.render();
        const from = still() && Math.abs(mb() - was) < 0.02,
          low = mb();
        xray.open("wire");
        for (let i = 0; i < 200 && !xray.ready; i++) {
          stage.requestRender();
          await wait(30);
        }
        xray.shown = 1;
        stage.render();
        const high = mb();
        xray.close();
        stage.render();
        return [low, high, mb(), from && still()];
      });
    }
    check(
      "线框关掉，显存还回去",
      high > low + 0.5 && after < low + 0.6,
      `${low.toFixed(1)} → ${high.toFixed(1)} → ${after.toFixed(1)}`,
    );
    /* 一共多少种：点了去看全部，自己的那一处还在 */
    const doc = await mine(p);
    await at(p, () => document.querySelector("#about .things .total").click());
    await until(p, () => demo.mode.now === "build");
    await settle(p);
    check(
      "点“共多少种摆件”：到了造景，自己的那一处还在",
      (await mine(p)) === doc && (await strokes(p)) === home.strokes,
    );
    await at(p, () => demo.openAbout());
    await page(p, 1);
    await wait(p, 300);
    await at(p, () => document.querySelector("#about .scenes .total").click());
    check(
      "点“共多少种预设场景”：翻开预设",
      await until(p, () => document.body.dataset.book === "album" && !demo.about.on),
    );
    check("自己的那一处还在", (await mine(p)) === doc);
  },
  async () => {
    const p = await open({ width: 1440, height: 860, fresh: true });
    await page(p, 2);
    await pick(p, "campfire");
    await arrived(p);
    await p.click("#about .acts .main");
    await wait(p, 1400);
    check(
      "拿去摆：到了造景，手里就是它",
      (await at(p, () => demo.mode.now)) === "build" &&
        (await at(p, () => demo.shelf.pick[demo.shelf.slot])) === "campfire",
    );
    await p.reload();
    await wait(p, 2200);
    /* 这一页每次都当作头一回，所以只看记没记 */
    check("看过就记住了", await at(p, () => localStorage.getItem("murmur.about") === "true"));
    check("再打开就不出来了", !(await shown(p)));
    /* 这回一次都没看过就从里面打开：窗的大小要现量 */
    await at(p, () => demo.openAbout());
    await wait(p, 1200);
    const eye = await at(p, () => demo.lens.view.flat());
    check(
      "从里面打开，镜头有个准地方",
      eye.every((v) => Number.isFinite(v) && Math.abs(v) < 60),
      eye.join(),
    );
    /* 停在这一页，下一页的先备着：台上不能动，翻过去几帧就换上 */
    await settle(p);
    await until(p, () => demo.isSpare());
    check(
      "备着下一页的时候，窗里还是这一页的",
      (await strokes(p)) === (await at(p, () => demo.doc.paint.strokes)),
    );
    const frames = await at(p, async () => {
      document.querySelectorAll("#about .marks button")[1].click();
      let n = 0;
      while (demo.pending.on && n < 200) {
        n++;
        await new Promise((r) => requestAnimationFrame(r));
      }
      return n;
    });
    /* 单独跑二十来帧；同时跑几组会到四五十。没备好的话要一百多帧 */
    check("备好了再翻，很快就换上", frames < 70, String(frames));
  },
  async () => {
    for (const [width, height] of [
      [402, 714],
      [375, 553],
      [430, 820],
      [780, 340],
      [768, 1024],
      [1100, 640],
      [1280, 800],
      [1920, 1080],
    ]) {
      const phone = Math.min(width, height) < 500,
        p = await open({ width, height, fresh: true, ...(phone && { hasTouch: true, isMobile: true }) });
      for (let i = 0; i < 4; i++) {
        await page(p, i);
        await wait(p, 700);
        await until(p, () => !demo.pending.on);
        await wait(p, 300);
        const t = await tidy(p);
        check(
          `${width}×${height} 第 ${i + 1} 页：不切、不折、不压`,
          Object.values(t).every(Boolean),
          JSON.stringify(t),
        );
      }
      for (const id of ["level", "data", "light", "air"]) {
        await pick(p, id);
        await wait(p, 500);
        const t = await tidy(p);
        check(
          `${width}×${height} 技术 ${id}：读数放得下`,
          Object.values(t).every(Boolean),
          JSON.stringify(t),
        );
      }
      if (width === 402) {
        await p.locator("#about .enter").tap();
        await wait(p, 1500);
        check("手机上点“进入”", !(await shown(p)) && (await p.locator("#dock").isVisible()));
      }
      await p.close();
    }
  },
);
