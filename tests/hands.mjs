/**
 * 摆放的手感：每一下变化都要连着，不能有一帧是半成品。看动画的事不靠截图，直接逐帧问画面里有多少个面：
 *   拖着滑块调房子，面数一掉一回就是闪；
 *   点一下放下，手里那座和地上那座交接时面数不能断，也不能从巴掌大长起；
 *   换颜色，一块都不许动，颜色要一点点走过去。
 */
import { check, drawer, fingers, open, settle, spot, suite } from "./kit.mjs";

const enter = async (p) => {
    await p.evaluate(() => demo.enterMode("build"));
    await p.waitForTimeout(1500);
  },
  slot = async (p, group) => {
    await drawer(p, group);
    await p.waitForTimeout(450);
  },
  pick = async (p, group, id) => {
    if (
      !(await p.evaluate(
        (g) => demo.shelf.slot === g && !!document.querySelector("#bench .bubble.on"),
        group,
      ))
    )
      await slot(p, group);
    await p.click(`#bench .bubble.on [data-id="${id}"]`);
    await p.waitForTimeout(500);
  },
  /** 从现在起，每画完一帧就把 look 说的那几个数记下来 */
  watch = (p, look) =>
    p.evaluate((look) => {
      const f = eval(look),
        list = (window.seen = []);
      window.stopWatch?.();
      const render = demo.stage.render;
      demo.stage.render = function () {
        render.call(this);
        list.push(f());
      };
      window.stopWatch = () => delete demo.stage.render;
    }, look),
  seen = (p) => p.evaluate(() => (stopWatch(), window.seen)),
  /** 忽然掉下去、过一会儿又回来，算一次 */
  dips = (l) =>
    l.filter((v, i) => i && v < l[i - 1] * 0.9 && l.slice(i + 1, i + 9).some((q) => q > v * 1.08)).length;

await suite(
  { title: "摆放的手感", together: 1 },
  async () => {
    const p = await open({ width: 1280, height: 800, calm: true });
    for (const [id, knob, from, to] of [
      ["cottage", "wide", 1.2, 1.9],
      ["castle", "wide", 0.8, 1.4],
      ["long-house", "pitch", 30, 55],
      ["plum-tree", "tall", 1, 1.6],
    ]) {
      await p.evaluate((id) => demo.set("paint.strokes", `@${id}~20~5~90 -10,-20`), id);
      await p.waitForTimeout(1500);
      await settle(p);
      await watch(p, "() => demo.things.triangles");
      const looks = await p.evaluate(
        async ([id, knob, from, to]) => {
          const all = new Set(),
            shapes = () =>
              [...demo.things.bodies.values()]
                .find((q) => !q.id.startsWith("wild-"))
                .bits.filter((q) => q.gone === Infinity)
                .map((q) => q.kind.piece.key)
                .sort()
                .join();
          for (let i = 0; i <= 40; i++) {
            demo.set(`kit.${id}:${knob}`, Math.round((from + ((to - from) * i) / 40) * 100) / 100, false);
            await new Promise(requestAnimationFrame);
            all.add(shapes());
          }
          return all.size;
        },
        [id, knob, from, to],
      );
      await settle(p);
      const l = await seen(p),
        last = await p.evaluate(() => {
          const t = demo.things,
            [id] = t.standing,
            { laid, pieces } = t.placed(id),
            want = new Set(laid.puts.map((q) => pieces[q.piece].key));
          return t.bodies.get(id).bits.every((q) => want.has(q.kind.piece.key));
        });
      /* 每帧都在变的时候，半成品会一直是半成品，看不出一掉一回：所以还要和头尾两张完整的比 */
      const poor = l.filter((v) => v < Math.min(l[0], l.at(-1)) * 0.85).length;
      check(
        `拖着调 ${id}，一帧都不闪`,
        l.length > 20 && !dips(l) && !poor,
        `${l.length} 帧里闪了 ${dips(l)} 次，缺零件的 ${poor} 帧`,
      );
      check(`${id} 跟着滑块一格格变，停下来是最新的样子`, looks > 5 && last, looks);
    }
    /* 石面的滑块只换每一块身上的两个数：零件一个不换，每一格都当场跟上 */
    await p.evaluate(() => demo.set("paint.strokes", "@castle~20~5~90 -10,-20"));
    await p.waitForTimeout(1500);
    await settle(p);
    const [kinds, coats] = await p.evaluate(async () => {
      const bits = () =>
          [...demo.things.bodies.values()]
            .find((q) => !q.id.startsWith("wild-"))
            .bits.filter((q) => q.gone === Infinity),
        shapes = new Set(),
        skins = new Set();
      for (let i = 0; i <= 30; i++) {
        demo.set("kit.castle:wear", Math.round(i * 5) / 100, false);
        await new Promise(requestAnimationFrame);
        shapes.add(
          bits()
            .map((q) => q.kind.no + "," + q.no)
            .join(),
        );
        skins.add(
          bits()
            .map((q) => q.skin.join())
            .join(),
        );
      }
      return [shapes.size, skins.size];
    });
    check(
      "拉“磨损”：零件一个不换，每一格都跟着变",
      kinds === 1 && coats === 31,
      `${kinds} 种零件，${coats} 种石面`,
    );
  },
  async () => {
    const p = await open({ width: 1280, height: 800, calm: true });
    await enter(p);
    /* 高多少、宽多少：直接读画面里那些实例 */
    const look = `() => {
      const t = demo.things, b = [...t.bodies.values()].find((q) => !q.id.startsWith("wild-")), hand = demo.ghost.triangles;
      const now = performance.now(), q = b?.pose, on = b && b.bits.length ? 1 : 0;
      return { all: t.triangles + hand, on, small: b ? b.bits.filter((k) => k.born > -1e8).length : 0, how: q?.how ?? "" };
    }`;
    await pick(p, "build", "cottage");
    const [x, y] = await spot(p, -0.2, 0, -0.1);
    await p.mouse.move(x - 40, y - 10);
    await p.mouse.move(x, y, { steps: 4 });
    await p.waitForTimeout(700);
    await watch(p, look);
    await p.waitForTimeout(80);
    await p.mouse.down();
    await p.waitForTimeout(60);
    await p.mouse.up();
    await p.waitForTimeout(900);
    const l = await seen(p),
      whole = await p.evaluate(() => demo.things.triangles);
    check(
      "点一下放下：手里的和地上的接得上，中间一帧都没空着",
      l.length > 20 && l.every((q) => q.all > whole * 0.95) && !dips(l.map((q) => q.all)),
      `${l.length} 帧，最少 ${Math.min(...l.map((q) => q.all))} / ${whole}`,
    );
    check(
      "整座落下来，不从小长大，瓦不重铺",
      l.some((q) => q.how === "drop") && l.every((q) => !q.on || !q.small),
      [...new Set(l.map((q) => q.how))].join(),
    );
    /* 撤销再重做、换一处小景的，还是从小长大 */
    await p.keyboard.press("Meta+z");
    await p.waitForTimeout(900);
    await watch(p, look);
    await p.keyboard.press("Meta+Shift+z");
    await p.waitForTimeout(500);
    check(
      "重做回来的，照旧从小长大",
      (await seen(p)).some((q) => q.small > 0 && q.how !== "drop"),
    );
  },
  async () => {
    const p = await open({ width: 390, height: 844, isMobile: true, hasTouch: true, calm: true });
    await enter(p);
    await drawer(p, "tree");
    await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('#bench .bubble.on [data-id="round-tree"]').click());
    await p.waitForTimeout(700);
    const f = await fingers(p);
    await watch(
      p,
      '() => { const b = [...demo.things.bodies.values()].find((q) => !q.id.startsWith("wild-")); return b?.pose?.small ?? null; }',
    );
    await f.tap(...(await spot(p, 0, 0, 0)));
    await p.waitForTimeout(900);
    const l = await seen(p);
    check(
      "手机上点一下：从手指底下落下来",
      l.includes(true) &&
        (await p.evaluate(() => demo.things.standing.filter((id) => !id.startsWith("wild-")).length)) === 1,
    );
  },
  async () => {
    const p = await open({ width: 1280, height: 800, calm: true });
    await p.evaluate(() => demo.set("paint.strokes", "@cottage~20~5~90 -40,-20;@bench~0~3~50 90,60"));
    await p.waitForTimeout(1500);
    await settle(p);
    /* 屋顶上第一片瓦现在什么颜色、整座的每一块在哪 */
    const look = `() => {
      const b = [...demo.things.bodies.values()].find((q) => !q.id.startsWith("wild-")), live = b.bits.filter((q) => q.gone === Infinity),
        tile = live.find((q) => q.kind.piece.key.startsWith("tile|")),
        c = tile.kind.levels[tile.detail]?.solid.attributes.color.array ?? [0, 0, 0];
      return { at: live.map((q) => q.spot).sort().join(" "), n: demo.things.triangles, r: c[0], b: c[2], late: live.some((q) => q.born > -1e8 && performance.now() < q.born + 600), pose: !!b.pose };
    }`;
    await watch(p, look);
    const start = await p.evaluate(() => {
      const d = structuredClone(demo.doc);
      Object.assign(d.kit, {
        "cottage:roof": "#a99ccd",
        "cottage:wall": "#fbf2f1",
        "cottage:wood": "#a88983",
        "bench:base": "#a88983",
      });
      demo.load(d);
      return seen.length;
    });
    await p.waitForTimeout(1200);
    const l = await seen(p),
      hues = [...new Set(l.map((q) => q.b.toFixed(3)))].length,
      first = l.findIndex((q, i) => i > start && Math.abs(q.b - l[0].b) > 0.004) - start;
    check(
      "换配色：形状一动不动，瓦不重铺",
      new Set(l.map((q) => q.at)).size === 1 &&
        new Set(l.map((q) => q.n)).size === 1 &&
        !l.some((q) => q.late || q.pose),
      `${new Set(l.map((q) => q.at)).size} 种摆法`,
    );
    check("颜色从旧的一点点染过去", hues > 8 && l.at(-1).b > l[0].b + 0.1, `${hues} 种颜色`);
    check("点下去马上就开始变", first >= 0 && first < 14, `第 ${first} 帧`);
    /* 拖着调一个颜色 */
    await settle(p);
    await watch(p, look);
    await p.evaluate(async () => {
      for (let i = 0; i <= 30; i++) {
        demo.set("kit.cottage:roof", "#" + (0xa0 - i * 3).toString(16) + "9ccd", false);
        await new Promise(requestAnimationFrame);
      }
    });
    await p.waitForTimeout(500);
    const d = await seen(p);
    check(
      "拖着调颜色，跟着手变，形状不动",
      [...new Set(d.map((q) => q.r.toFixed(3)))].length > 8 && new Set(d.map((q) => q.at)).size === 1,
      [...new Set(d.map((q) => q.r.toFixed(3)))].length,
    );
  },
  async () => {
    const p = await open({ width: 1440, height: 900, calm: true });
    await enter(p);
    const bubble = () => p.evaluate(() => !!document.querySelector("#bench .bubble.on"));
    await slot(p, "build");
    check("点一类，样子那一片打开", await bubble());
    await p.click('#bench .bubble.on [data-id="cottage"]');
    await p.waitForTimeout(600);
    check("挑好就让开", !(await bubble()));
    await slot(p, "build");
    const top = await p.evaluate(() => {
      const r = document.querySelector("#bench .bubble.on").getBoundingClientRect();
      return [r.x + r.width / 2, r.y];
    });
    await p.mouse.move(top[0], top[1] + 30);
    await p.mouse.move(top[0], top[1] - 14, { steps: 3 });
    await p.waitForTimeout(80);
    check("擦个边不算走开", await bubble());
    await p.mouse.move(top[0], top[1] - 120, { steps: 4 });
    await p.waitForTimeout(80);
    check("往地上走，它自己收", !(await bubble()));

    /* 选中一座，按钮不压着它；细调的时候也不压着 */
    await p.evaluate(() => demo.set("paint.strokes", "@cottage~20~5~90 0,-20"));
    await p.waitForTimeout(1400);
    await slot(p, "hand");
    await p.mouse.click(...(await spot(p, 0, 0.35, -0.2)));
    await p.waitForTimeout(600);
    const clash = () =>
      p.evaluate(() => {
        const r = document.querySelector("#handle .bar3").getBoundingClientRect(),
          c = demo.stage.canvas.getBoundingClientRect(),
          pts = demo.things.outline(demo.things.standing[0]).map((q) => {
            const v = q.clone().project(demo.stage.camera);
            return [c.left + ((v.x + 1) / 2) * c.width, c.top + ((1 - v.y) / 2) * c.height];
          }),
          [x0, x1] = [Math.min(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[0]))],
          [y0, y1] = [Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[1]))];
        return { on: r.width > 0, over: r.left < x1 && r.right > x0 && r.top < y1 && r.bottom > y0 };
      });
    const a = await clash();
    check("选中以后，按钮不盖着房子", a.on && !a.over);
    await p.click("#handle button:nth-of-type(3)");
    await p.waitForTimeout(1500);
    check("细调的时候也不盖着", !(await clash()).over);
    await p.close();

    for (const [w, h, panel] of [
      [643, 806, false],
      [820, 800, false],
      [1100, 700, true],
      [1180, 760, true],
    ]) {
      const q = await open({ width: w, height: h, calm: true });
      await enter(q);
      if (panel) await q.evaluate(() => demo.fold(false));
      await q.waitForTimeout(900);
      const out = [];
      for (const g of ["tree", "plant", "build"]) {
        await slot(q, g);
        const [l, r, edge] = await q.evaluate(() => {
          const b = document.querySelector("#bench .bubble.on").getBoundingClientRect();
          return [
            b.left,
            b.right,
            document.body.dataset.mode === "side"
              ? document.querySelector("#book").getBoundingClientRect().left
              : innerWidth,
          ];
        });
        if (l < 0 || r > edge) out.push(`${g} ${Math.round(l)}–${Math.round(r)}/${Math.round(edge)}`);
      }
      check(`${w} 宽${panel ? "、面板开着" : ""}，样子那一片都在画面里`, !out.length, out.join("；"));
      await q.close();
    }
  },
);
