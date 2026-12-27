/**
 * 草坡的草一片只打一次光（meadow/once.ts）：和逐像素打光比着差不多；提前一帧备好的，和当场画的一样，
 * 镜头转、推、猛地一甩，太阳快走，摸草、滚球的时候，都不缺草、不拖影、不一格一格地变。
 */
import { check, open, suite } from "./kit.mjs";
import { freeze } from "./clock.mjs";

/** 开一页，把钟接过来，铺成草坡（或者换上一处小景），等两份着色器都编好 */
const start = async (scene, size = {}) => {
    const p = await open({ width: 720, height: 450, bare: true, ...size });
    await freeze(p);
    await p.evaluate(async (scene) => {
      const s = demo.scenes.find((s) => s.name === scene),
        d = structuredClone(s?.doc ?? demo.origin);
      if (!s) d.area.size = "meadow";
      /* 各飞各的，两张图里对不上 */
      Object.assign(d.life, { fall: 0, smoke: 0, bugs: 0, fish: 0 });
      demo.load(d);
      window.home = () => (s ? demo.pose(...s.look, true) : demo.look("远望", true));
      home();
      await tick.settle();
      home();
      await tick.dressed();
      const M = demo.meadow,
        draw = M.once.draw.bind(M.once);
      window.drew = { ahead: 0, now: 0 };
      M.once.draw = (i, ahead) => (drew[ahead ? "ahead" : "now"]++, draw(i, ahead));
      const [W, H] = [360, 225],
        x = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true });
      window.shot = () => (x.drawImage(demo.stage.canvas, 0, 0, W, H), x.getImageData(0, 0, W, H).data);
      /** 平均差几级；差得最多的一小块（12 格宽）平均差几级：缺一片草、多一道边，看它 */
      window.apart = (a, b) => {
        let all = 0,
          worst = 0;
        const B = 12,
          cells = new Float64Array(Math.ceil(W / B) * Math.ceil(H / B));
        for (let y = 0; y < H; y++)
          for (let i = 0; i < W; i++) {
            const k = (y * W + i) * 4,
              v = (Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2])) / 3;
            all += v;
            cells[Math.floor(y / B) * Math.ceil(W / B) + Math.floor(i / B)] += v / (B * B);
          }
        for (const c of cells) worst = Math.max(worst, c);
        return [all / (W * H), worst];
      };
      /**
       * 同一段动作连着走两遍，每遍都从同一刻起：一遍照常，用上一帧备好的；一遍每帧当场画。一帧一帧比，差的只该是六十分之一秒的风。
       * act 收到第几帧；ready 是走之前先摆好；plain 是第二遍全部逐像素打光
       */
      window.roll = async (n, act, ready, plain) => {
        __eyes.open = true;
        const run = async (lazy) => {
            await ready?.();
            await tick.settle();
            if (plain && !lazy) M.close = [Infinity, Infinity];
            demo.still();
            Object.assign(drew, { ahead: 0, now: 0 });
            const out = [];
            for (let i = 0; i < n; i++) {
              M.shy = lazy ? 0 : 9;
              act?.(i);
              demo.stage.requestRender();
              await tick.step(() => out.push(shot()));
            }
            M.shy = 0;
            return { out, drew: { ...drew } };
          },
          own = M.close,
          a = await run(true),
          b = await run(false),
          d = a.out.map((f, i) => apart(f, b.out[i]));
        M.close = own;
        __eyes.open = false;
        return {
          all: Math.max(...d.map((o) => o[0])),
          worst: Math.max(...d.map((o) => o[1])),
          ahead: a.drew.ahead,
          now: a.drew.now,
          other: b.drew.ahead,
        };
      };
    }, scene);
    return p;
  },
  say = ({ all, worst, ahead }) =>
    `平均差 ${all.toFixed(2)} 级，最差的一小块 ${worst.toFixed(1)} 级` +
    (ahead === undefined ? "" : `，提前备了 ${ahead} 帧`),
  /** 两遍真的不一样地走过：一遍多半是提前备的，一遍一帧也不是 */
  close = (o, all, worst, ahead = 0) => o.all < all && o.worst < worst && (o.ahead ?? 0) >= ahead && !o.other;

await suite(
  { title: "一片草只打一次光", together: 2 },
  async () => {
    const p = await start("草坡");
    check("两份着色器都换上了", await p.evaluate(() => demo.meadow.two));
    for (const [name, set] of Object.entries({
      默认光: {},
      黄昏: { "day.plain": false, "day.time": 17.8 },
      夜里: { "day.plain": false, "day.time": 21.6 },
      入秋: { "day.plain": true, "look.autumn": 0.8 },
      积雪: { "look.autumn": 0, "look.snow": 0.7 },
    })) {
      const d = await p.evaluate(async (set) => {
        for (const [k, v] of Object.entries(set)) demo.set(k, v);
        await tick.settle();
        await tick.dressed();
        __eyes.open = true;
        const own = demo.meadow.close,
          grab = () => (demo.still(), demo.still(), shot()),
          a = grab();
        demo.meadow.close = [Infinity, Infinity];
        const b = grab();
        demo.meadow.close = own;
        const again = apart(a, grab());
        __eyes.open = false;
        const [all, worst] = apart(a, b);
        return { all, worst, again: again[0] };
      }, set);
      /* 雪天差在露着绿的那几片草上：雪边软了一点，白和绿本来就差得多，数就大。整片看不出来 */
      const [all, worst] = name === "积雪" ? [1.5, 12] : [0.7, 4];
      check(`${name}：和逐像素打光差不多`, d.all > 0 && close(d, all, worst), say(d));
      check(`${name}：再画一次一模一样`, d.again === 0, d.again);
    }
    const [snowy, plain] = await p.evaluate(async () => {
      const near = () => demo.meadow.views[0].sight.uMeadowClose.value.x,
        a = near();
      demo.set("look.snow", 0);
      await tick.settle();
      demo.still();
      demo.still();
      return [a, near()];
    });
    check(
      "积了雪，跟前逐像素的那一圈大得多",
      snowy > plain * 2,
      `${plain.toFixed(1)} → ${snowy.toFixed(1)} 米`,
    );
  },
  async () => {
    const p = await start("草坡"),
      go = (f, ...a) => p.evaluate(f, ...a);
    /* 停着，只有风 */
    const still = await go(async () => {
      Object.assign(drew, { ahead: 0, now: 0 });
      for (let i = 0; i < 40; i++) {
        demo.stage.requestRender();
        await tick.step();
      }
      return { ...drew };
    });
    check("镜头停着：每一帧都是提前备好的", still.ahead >= 39 && still.now <= 1, JSON.stringify(still));
    const spin = await go(async () => {
      Object.assign(drew, { ahead: 0, now: 0 });
      const { from: f, to: t } = (([from, to]) => ({ from, to }))(demo.lens.view);
      window.turnTo = (a, k = 1) => {
        const [x, z] = [f[0] - t[0], f[2] - t[2]],
          [c, s] = [Math.cos(a), Math.sin(a)];
        demo.lens.look([t[0] + (x * c + z * s) * k, f[1] * k, t[2] + (z * c - x * s) * k], t, true);
      };
      for (let i = 0; i < 40; i++) {
        turnTo(i * 0.012);
        demo.stage.requestRender();
        await tick.step();
      }
      return { ...drew };
    });
    check("镜头转着：除了头一两帧，也都是提前备好的", spin.ahead >= 36, JSON.stringify(spin));
    for (const [name, act, all, worst, ahead] of [
      ["停着吹风", "() => {}", 0.3, 2, 22],
      ["慢慢转", "(i) => turnTo(i * 0.012)", 0.5, 3, 20],
      ["转得快", "(i) => turnTo(i * 0.05)", 0.9, 5, 20],
      ["推近再拉远", "(i) => turnTo(0, 1 - 0.5 * Math.sin((i / 24) * Math.PI))", 1.2, 5, 20],
      ["一甩头", "(i) => turnTo(i < 12 ? 0 : 1.6)", 0.4, 3, 20],
      ["一顿一顿地转", "(i) => turnTo(Math.floor(i / 3) * 0.04)", 0.4, 3, 6],
      /* 手边一米内的草逐像素打光，手一走又换回来：交界跟着手跑，两头不能都不画 */
      [
        "手划过去",
        "(i) => Object.assign(demo.toy.hand, { seen: true, x: -2 + i * 0.2, z: -1.5 })",
        0.4,
        3,
        20,
      ],
    ]) {
      const d = await go(([n, act]) => roll(n, (0, eval)(act), home), [24, act]);
      check(`${name}：和当场画的一样，不缺草、不拖影`, close(d, all, worst, ahead), say(d));
    }
    const sun = await go(() =>
      /* 一秒走一个多钟头，比界面上最快的还快 */
      roll(
        30,
        (i) => demo.set("day.time", 16.6 + i * 0.02),
        () => (home(), demo.set("day.plain", false), demo.set("day.time", 16.6)),
      ),
    );
    check("太阳快走：草的光跟得上", close(sun, 0.5, 3, 20), say(sun));
  },
  async () => {
    /* 系统里开着“减少动态”的，改时辰没有过渡，一帧就到 */
    const p = await start("草坡", { reducedMotion: "reduce" }),
      cut = await p.evaluate(async () => {
        demo.set("day.plain", false);
        const go = () =>
          roll(
            14,
            (i) => i === 7 && demo.set("day.time", 21),
            () => (demo.set("scene.wind", true), demo.set("day.time", 13)),
            true,
          );
        /* 头一回入夜，星星、萤火虫要晚几帧才露面：先走一遍 */
        await go();
        return go();
      });
    /* 那一帧提前备好的不能用，当场重画 */
    check(
      "时辰一下子跳走：不留上一刻的光",
      close(cut, 0.7, 5) && cut.now > 0,
      say(cut) + `，当场画了 ${cut.now} 帧`,
    );
  },
  async () => {
    /* 手机大小、摆满东西的一处：影子、脚下的暗、灯都在 */
    const p = await start("黄昏的院子", { width: 402, height: 714 }),
      d = await p.evaluate(async () => {
        demo.origin.scene.ball = demo.doc.scene.ball = false;
        demo.toy.show(false);
        await tick.settle();
        return roll(24);
      });
    check("院子里：和当场画的一样", close(d, 0.4, 3, 20), say(d));
    const end = await p.evaluate(async () => {
      demo.set("scene.wind", false);
      await tick.settle();
      demo.stage.rolling = false;
      __eyes.open = true;
      demo.stage.requestRender();
      let is;
      await tick.step(() => (is = shot()));
      demo.stage.render();
      const [all, worst] = apart(is, shot());
      __eyes.open = false;
      return { all, worst };
    });
    check("停下来的最后一帧，是当场画的", close(end, 0.1, 1), say(end));
  },
);
