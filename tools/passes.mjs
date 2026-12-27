/**
 * 一帧花在哪：把画一帧拆开，每一遍、每一种东西各要多少毫秒，一处小景一张表。
 *   node tools/passes.mjs 湖心的桥 m-dusk 草坡 树林
 *   node tools/passes.mjs 全部            二十处小景加草坡、树林，只看总数和各遍（一处约三秒）
 *   node tools/passes.mjs 湖心的桥 --细    再拆主画面：草、摆件、地面、水、天各要多少，是点多、像素多，还是叠得厚
 * 选项：
 *   --转      镜头一直在绕着看。不写就是镜头停着、风在吹、水在流
 *   --清晰 1  像素比，默认 1.5
 *   --尺寸 402x714  换个窗口大小量，比如手机竖着拿（像素比另用 --清晰 给）。小于 600 宽的按触屏手机开
 *   --做 "demo.set('x.y', 1)"   摆好以后先跑一句，比较改了什么省多少
 *   --试 改法.json              几种改法轮流量，只比主画面：{ "名字": "() => passes.reshade(/leaf-tile/, [['原文', '换成']])" }
 *   --整帧                     和 --试 一起用：比整帧，影子、倒影也算在里面。改画质旋钮用这个
 *   --比 旧=a.html,新=b.html     几个网页轮流量，比哪个快：整帧、只画主画面。改之前改之后分两次量，机器忙闲不一样，不准
 *   --存 数.json                把数字也存下来
 * PAGE 指到别的网页（比如留着的旧版本），默认 dist/index.html。画面默认 1440×860。
 * 场景也能写第几到第几处：0-14
 *
 * 怎么量的：时间冻住，一帧正好走六十分之一秒，风、水、影子、倒影都照平常那样更新，所以每次跑的是同样的几帧。
 *   总    连着画十几帧，等显卡全干完，除以帧数。和 tests/speed.mjs 差在那边时间不走，影子一次都不用重画
 *   各遍  不画这一遍，总数少多少。没有用显卡自己的计时器：这种显卡（苹果）前一遍还在涂颜色，后一遍已经在算点了，
 *         计时器把重叠的都算进去，一帧 18 毫秒能报出 120。少画一遍省多少，才是调优真正能拿到的
 *   细表  像素：把这一样的着色器换成“涂一个颜色”省多少；形状：大家都只涂一个颜色时，藏掉它省多少（算点、铺三角形）
 *         藏掉：整个不画省多少。比前两样加起来少，是因为它后面的东西露出来了，要补画
 *         算点：画面缩到百分之一、像素几乎不花钱时，藏掉它省多少
 *         叠几层：整屏平均，盖住的也算
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { shut, takeSlot } from "./slot.mjs";
import { blindfold, eyes } from "./eyes.mjs";
import { freeze } from "../tests/clock.mjs";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test");
const names = [],
  opt = {};
for (let l = process.argv.slice(2), i = 0; i < l.length; i++)
  if (["--细", "--转", "--整帧"].includes(l[i])) opt[l[i].slice(2)] = true;
  else if (l[i].startsWith("--")) opt[l[i].slice(2)] = l[++i];
  else names.push(l[i]);
if (!names.length) {
  console.log(
    fs
      .readFileSync(fileURLToPath(import.meta.url), "utf8")
      .split("*/")[0]
      .slice(4),
  );
  process.exit(2);
}

/* ---------- 在网页里跑的 ---------- */
const setup = () => {
  const { stage, cast, lamplight, flies } = demo,
    { renderer: r } = stage,
    gl = r.getContext(),
    px = new Uint8Array(4),
    flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px),
    clock = window.__now,
    later = window.setTimeout.bind(window),
    rest = (ms) => new Promise((f) => later(f, ms)),
    mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
  /** 这一遍叫什么 */
  const LAST = "上屏";
  const nameOf = (scene, cam) => {
    const to = r.getRenderTarget();
    if (scene === stage.scene) return cam === stage.camera ? "主画面" : "倒影";
    if (stage.wings?.includes(scene)) return "草·打光";
    if (to && to === cast.map) return to.viewport.y ? "摆件影子·远" : "摆件影子·近";
    if (to && to === lamplight.roof) return "灯·挡光";
    if (to && to === lamplight.map) return scene === lamplight.pools ? "灯·光照" : "萤火虫";
    if (to && to === flies.map) return "萤火虫";
    /* 最后上屏的那一下不能省：省了，读画面时就不用等前面的画完 */
    if (scene === stage.after.scene) return to ? "虚化和光束" : LAST;
    return "触摸、水波、积雪";
  };
  const draw = r.render,
    dark = r.shadowMap.render,
    { info } = r;
  info.autoReset = false;
  /** 这几遍不画 */ let skip = new Set(),
    /** 各画了几次、多少面 */ seen = {};
  const count = (name, f) => {
    const { calls, triangles } = info.render;
    f();
    const o = (seen[name] ??= { times: 0, calls: 0, tris: 0 });
    o.times++;
    o.calls += info.render.calls - calls;
    o.tris += info.render.triangles - triangles;
  };
  r.render = function (scene, cam) {
    const name = nameOf(scene, cam);
    if (!skip.has(name)) count(name, () => draw.call(this, scene, cam));
  };
  r.shadowMap.render = function (lights, scene, cam) {
    const s = lights[0]?.shadow;
    if (!s || !(s.autoUpdate || s.needsUpdate)) return dark.call(this, lights, scene, cam);
    if (!skip.has("草花影子")) count("草花影子", () => dark.call(this, lights, scene, cam));
  };
  const spin = { on: false, a: 0, from: undefined };
  /** 走一帧，照平常那样：该动的动，该重画的重画 */
  const frame = () => {
    if (spin.on) {
      const [f, t] = spin.from,
        a = (spin.a += 0.005),
        [x, z] = [f[0] - t[0], f[2] - t[2]],
        [c, s] = [Math.cos(a), Math.sin(a)];
      demo.lens.look([t[0] + x * c + z * s, f[1], t[2] - x * s + z * c], t, true);
    }
    stage.requestRender();
    void tick.step();
  };
  /** 轮流量，各取中位数。tries：[名字, 准备（返回怎么收拾；上面带着 one 的，就照它的画法画）]，one 是做一次 */
  const race = async (tries, one, n, rounds) => {
    const got = tries.map(() => []);
    for (const [, f] of tries) {
      const back = f?.();
      (back?.one ?? one)();
      back?.();
    }
    for (let k = 0; k < rounds; k++)
      for (const [i, [, f]] of tries.entries()) {
        const back = f?.(),
          act = back?.one ?? one;
        act();
        flush();
        const t = clock();
        for (let j = 0; j < n; j++) act();
        flush();
        got[i].push((clock() - t) / n);
        back?.();
        if (i % 4 === 3) await rest(1);
      }
    return Object.fromEntries(tries.map(([name], i) => [name, mid(got[i])]));
  };
  const kinds = {
    草: /^leaf-(tile|tile-far|blade|edge)$/,
    小草花灌木: /^leaf-/,
    "摆件·硬": /^things-(solid|cloth|wheel)$/,
    "摆件·叶": /^things-(crown|crown-far|sail|lawn)$/,
    地面: /^(plot-ground|meadow-floor|backing|soil)$/,
    水: /^(pool|fall|ice)/,
    天: /^sky$/,
  };
  const kindOf = (m) => Object.keys(kinds).find((k) => kinds[k].test(m.name)) ?? "别的";
  const swaps = new WeakMap();
  /** 顶点照旧，像素只涂一个颜色 */
  const flat = (m) => {
    if (!swaps.has(m))
      swaps.set(
        m,
        new m.constructor({
          name: m.name + "-flat",
          vertexShader: m.vertexShader,
          fragmentShader: "void main() { gl_FragColor = vec4(0.5, 0.6, 0.4, 1.0); }",
          uniforms: m.uniforms,
          defines: { ...m.defines },
          side: m.side,
          vertexColors: m.vertexColors,
          lights: m.lights,
          transparent: m.transparent,
          depthWrite: m.depthWrite,
          depthTest: m.depthTest,
        }),
      );
    const q = swaps.get(m);
    q.uniforms = m.uniforms;
    return q;
  };
  /** 每盖一次加一 */
  const layer = (m, all) => {
    const q = flat(m).clone();
    q.uniforms = m.uniforms;
    q.fragmentShader = "void main() { gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); }";
    Object.assign(q, { transparent: true, blending: 5, blendSrc: 201, blendDst: 201, blendEquation: 100 });
    if (all) q.depthTest = false;
    return q;
  };
  const both =
    (...l) =>
    () => {
      const back = l.map((f) => f());
      return () => back.reverse().forEach((f) => f());
    };
  const hide = (l) => () => {
      for (const o of l) o.visible = false;
      return () => l.forEach((o) => (o.visible = true));
    },
    paint = (l, of) => () => {
      const was = l.map((o) => o.material);
      for (const o of l) o.material = of(o.material);
      return () => l.forEach((o, i) => (o.material = was[i]));
    };
  window.passes = {
    async run(n = 10, rounds = 5) {
      for (let i = 0; i < 4; i++) frame();
      seen = {};
      for (let i = 0; i < 16; i++) frame();
      const met = structuredClone(seen),
        names = Object.keys(met).filter((k) => k !== LAST),
        t = await race(
          [
            ["总", undefined],
            ...names.map((k) => [
              k,
              () => {
                skip = new Set([k]);
                return () => (skip = new Set());
              },
            ]),
          ],
          frame,
          n,
          rounds,
        );
      /* 只算 JS：几帧就停，显卡还没堵上 */
      const js = [];
      for (let k = 0; k < 9; k++) {
        flush();
        const at = clock();
        frame();
        js.push(clock() - at);
      }
      return {
        total: t.总,
        js: mid(js),
        passes: names.map((name) => ({
          name,
          ms: t.总 - t[name],
          often: met[name].times / 16,
          calls: Math.round(met[name].calls / met[name].times),
          tris: Math.round(met[name].tris / met[name].times),
        })),
      };
    },
    /** 主画面拆成一样一样 */
    async detail(n = 10, rounds = 5) {
      frame();
      const by = {};
      stage.scene.traverseVisible((o) => {
        if ((o.isMesh || o.isPoints || o.isLine) && o.material.name && o.layers.mask & 1)
          (by[kindOf(o.material)] ??= []).push(o);
      });
      const list = Object.keys(by),
        all = Object.values(by).flat(),
        ratio = r.getPixelRatio(),
        /** 只画主画面这一遍 */ one = () => {
          draw.call(r, stage.scene, stage.camera);
        },
        full = await race(
          [
            ["原样", undefined],
            ["平", paint(all, flat)],
            ...list.flatMap((k) => [
              ["藏" + k, hide(by[k])],
              ["平" + k, paint(by[k], flat)],
              ["形" + k, both(paint(all, flat), hide(by[k]))],
            ]),
          ],
          one,
          n,
          rounds,
        );
      r.setPixelRatio(ratio / 2);
      const half = await race([["原样", undefined]], one, n, rounds);
      /* 画面缩到只剩百分之一：像素几乎不花钱，剩下的就是算点 */
      r.setPixelRatio(ratio / 10);
      const tiny = await race(
        [
          ["原样", undefined],
          ["平", paint(all, flat)],
          ["空", hide(all)],
          ...list.map((k) => ["藏" + k, hide(by[k])]),
        ],
        one,
        n,
        rounds,
      );
      r.setPixelRatio(ratio);
      /* 叠几层：每盖一次加一，取平均 */
      const [W, H] = [360, 215],
        map = new stage.speck.constructor(W, H, { type: 1016 }),
        buf = new Uint16Array(W * H * 4),
        plain = (h) => ((h >> 10) & 31 ? 2 ** (((h >> 10) & 31) - 15) * (1 + (h & 1023) / 1024) : 0),
        layers = (l, deep) => {
          const { background } = stage.scene,
            rest = all.filter((o) => !l.includes(o)),
            back = both(
              hide(rest),
              paint(l, (m) => layer(m, deep)),
            )();
          stage.scene.background = null;
          r.setRenderTarget(map);
          r.setClearColor(0, 0);
          r.clear();
          draw.call(r, stage.scene, stage.camera);
          r.readRenderTargetPixels(map, 0, 0, W, H, buf);
          r.setRenderTarget(null);
          stage.scene.background = background;
          back();
          let s = 0;
          for (let i = 0; i < buf.length; i += 4) s += plain(buf[i]);
          return s / (W * H);
        },
        /* 摆件合成一批画的（things/crowd.ts）自己记着多少个面 */
        trisOf = ({ geometry: g, isInstancedMesh, count, tris }) =>
          tris ??
          (Math.min(g.drawRange.count, g.index ? g.index.count : g.attributes.position.count) / 3) *
            (isInstancedMesh ? count : Number.isFinite(g.instanceCount) ? g.instanceCount : 1);
      const out = {
        whole: full.原样,
        half: half.原样,
        flat: full.平,
        tiny: tiny.原样,
        tinyFlat: tiny.平,
        idle: tiny.空,
        layers: layers(all, true),
        drawn: layers(all, false),
        parts: list.map((k) => ({
          name: k,
          hide: full.原样 - full["藏" + k],
          pixels: full.原样 - full["平" + k],
          shape: full.平 - full["形" + k],
          points: tiny.原样 - tiny["藏" + k],
          layers: layers(by[k], true),
          calls: by[k].length,
          tris: Math.round(by[k].reduce((s, o) => s + trisOf(o), 0)),
        })),
      };
      map.dispose();
      return out;
    },
    /** 换一段着色器看省多少：叫 name 的材质，把每一对 [原文, 换成] 换掉。返回怎么还原 */
    reshade(name, pairs) {
      const l = [];
      stage.scene.traverse((o) => o.material?.name && name.test(o.material.name) && l.push(o));
      return paint(l, (m) => {
        const key = JSON.stringify(pairs),
          had = (m.tried ??= new Map());
        if (!had.has(key)) {
          const cut = (code) =>
              pairs.reduce((c, [a, b]) => {
                if (c.includes(a)) hit.add(a);
                return c.replaceAll(a, b);
              }, code),
            hit = new Set(),
            q = new m.constructor({
              name: m.name + "-try",
              vertexShader: cut(m.vertexShader),
              fragmentShader: cut(m.fragmentShader),
              uniforms: m.uniforms,
              defines: { ...m.defines },
              side: m.side,
              vertexColors: m.vertexColors,
              lights: m.lights,
              transparent: m.transparent,
              depthWrite: m.depthWrite,
              depthTest: m.depthTest,
            });
          for (const [a] of pairs)
            if (!hit.has(a)) console.error("着色器里没有这一段：" + m.name + " " + a.slice(0, 80));
          had.set(key, q);
        }
        return had.get(key);
      })();
    },
    /** 挑中的那几样只涂一个颜色。test 收到物体和材质名 */
    plain(test) {
      const l = [];
      stage.scene.traverseVisible((o) => o.material?.name && test(o, o.material.name) && l.push(o));
      return paint(l, flat)();
    },
    /** 比几种改法。只比主画面这一遍：原来的大小，和缩到只剩算点。whole 是比整帧 */
    async trial(tries, whole, n = 10, rounds = 7) {
      frame();
      const list = [["原样", undefined], ...Object.entries(tries).map(([k, f]) => [k, (0, eval)(f)])];
      if (whole) {
        const t = await race(list, frame, n, rounds);
        return list.map(([k]) => [k, t[k]]);
      }
      const one = () => draw.call(r, stage.scene, stage.camera),
        ratio = r.getPixelRatio(),
        full = await race(list, one, n, rounds);
      r.setPixelRatio(ratio / 10);
      const tiny = await race(list, one, n, rounds);
      r.setPixelRatio(ratio);
      return list.map(([k]) => [k, full[k], tiny[k]]);
    },
    /** 量一小会儿就停，好和别的网页轮着来 */
    lap(main, n = 10) {
      const one = main ? () => draw.call(r, stage.scene, stage.camera) : frame;
      for (let i = 0; i < 2; i++) one();
      flush();
      const t = clock();
      for (let i = 0; i < n; i++) one();
      flush();
      return (clock() - t) / n;
    },
    spin(on) {
      Object.assign(spin, { on, a: 0, from: demo.lens.view });
    },
    ratio(v) {
      r.setPixelRatio(v);
    },
  };
};
const place = async (p, name) => {
  await p.evaluate(async (name) => {
    const s = demo.scenes.find((s) => s.id === name || s.name === name);
    if (s) {
      demo.load(s.doc);
      demo.pose(s.look[0], s.look[1], true);
    } else if (["草坡", "树林", "小块"].includes(name)) {
      const d = structuredClone(demo.origin);
      if (name !== "小块") d.area.size = "meadow";
      if (name === "树林") Object.assign(d.area, { woods: 1, rocks: 1, far: 60 });
      demo.load(d);
      demo.look(name === "小块" ? "近看" : "远望", true);
    } else throw Error("没有这处小景：" + name + "。有：" + demo.scenes.map((s) => s.name).join("、"));
    await tick.settle();
    if (s) demo.pose(s.look[0], s.look[1], true);
    await tick.pass(400);
    await tick.dressed();
  }, name);
};
const n2 = (v) => v.toFixed(2).padStart(6),
  wide = (s, w) =>
    s + " ".repeat(Math.max(0, w - [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 2 : 1), 0))),
  wan = (v) => (v / 1e4).toFixed(1).padStart(6) + " 万面";

const free = await takeSlot({ alone: true });
const b = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu"],
});
let code = 0;
try {
  const open = async (file) => {
    const [width, height] = (opt.尺寸 ?? "1440x860").split("x").map(Number),
      phone = width < 600,
      p = await b.newPage({
        viewport: { width, height },
        deviceScaleFactor: phone ? 3 : 2,
        ...(phone && { hasTouch: true, isMobile: true }),
      });
    p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
    p.on("console", (m) => m.type() === "error" && console.log("控制台", m.text().slice(0, 600)));
    await p.addInitScript(() => {
      window.__now = performance.now.bind(performance);
    });
    await blindfold(p);
    await p.goto(pathToFileURL(path.resolve(file)).href);
    await p.waitForFunction(() => window.demo, null, { timeout: 15000 });
    await p.waitForTimeout(1500);
    await freeze(p);
    await p.evaluate(setup);
    return p;
  };
  const rivals = opt.比?.split(",").map((q) => q.split("=")),
    pages = [];
  for (const [, file] of rivals ?? [["", process.env.PAGE ?? path.join(root, "dist/index.html")]])
    pages.push(await open(file));
  const [p] = pages;
  const all = await p.evaluate(() => demo.scenes.map((s) => s.name)),
    todo = names.flatMap((n) => {
      const some = n.match(/^(\d+)-(\d+)$/);
      return some ? all.slice(+some[1], +some[2] + 1) : n === "全部" ? [...all, "草坡", "树林"] : n;
    }),
    kept = {};
  for (const name of todo) {
    if (rivals) {
      const got = rivals.map(() => [[], []]);
      for (const q of pages) {
        await place(q, name);
        await eyes(q, true);
        await q.evaluate(
          (ratio) => {
            demo.stage.onFrame = undefined;
            passes.ratio(ratio);
          },
          +(opt.清晰 ?? 1.5),
        );
      }
      for (let k = 0; k < 7; k++)
        for (const main of [0, 1])
          for (const [i, q] of pages.entries())
            got[i][main].push(await q.evaluate((m) => passes.lap(m), main));
      for (const q of pages) await eyes(q, false);
      const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1],
        t = got.map((l) => l.map(mid));
      kept[name] = Object.fromEntries(rivals.map(([n], i) => [n, t[i]]));
      console.log(
        `${wide(name, 14)} 整帧 ${rivals.map(([n], i) => `${n} ${t[i][0].toFixed(1)}`).join("  ")}；主画面 ${rivals.map(([n], i) => `${n} ${t[i][1].toFixed(1)}`).join("  ")}`,
      );
      continue;
    }
    await place(p, name);
    if (opt.做) await p.evaluate((f) => (0, eval)(f), opt.做).then(() => p.evaluate(() => tick.pass(400)));
    await eyes(p, true);
    /* 自动降清晰度会把数字搅乱：量的时候钉住 */
    if (opt.试) {
      const got = await p.evaluate(
        ([t, ratio, whole]) => {
          demo.stage.onFrame = undefined;
          passes.ratio(ratio);
          return passes.trial(t, whole);
        },
        [JSON.parse(fs.readFileSync(opt.试, "utf8")), +(opt.清晰 ?? 1.5), !!opt.整帧],
      );
      await eyes(p, false);
      kept[name] = got;
      console.log(
        opt.整帧
          ? `\n${name}  整帧，毫秒（省多少）`
          : `\n${name}  主画面单独画，毫秒：平常大小（省多少），只算点（省多少）`,
      );
      for (const [k, a, b] of got)
        if (opt.整帧) console.log(`  ${wide(k, 30)}${n2(a)}（${(got[0][1] - a).toFixed(2)}）`);
        else
          console.log(
            `  ${wide(k, 30)}${n2(a)}（${(got[0][1] - a).toFixed(2)}） ${n2(b)}（${(got[0][2] - b).toFixed(2)}）`,
          );
      continue;
    }
    const got = await p.evaluate(
      async ([ratio, turn, deep]) => {
        demo.stage.onFrame = undefined;
        passes.ratio(ratio);
        if (turn) passes.spin(true);
        const out = await passes.run(deep ? 10 : 8, deep ? 5 : 3);
        passes.spin(false);
        if (deep) out.detail = await passes.detail();
        return out;
      },
      [+(opt.清晰 ?? 1.5), !!opt.转, !!opt.细],
    );
    await eyes(p, false);
    kept[name] = got;
    console.log(`\n${name}  一帧 ${got.total.toFixed(1)} 毫秒（其中 JS ${got.js.toFixed(1)}）`);
    for (const q of got.passes.sort((a, b) => b.ms - a.ms))
      console.log(
        `  ${wide(q.name, 18)}${n2(q.ms)}  每帧 ${q.often.toFixed(2)} 次，一次 ${q.calls} 次绘制 ${wan(q.tris)}`,
      );
    if (got.detail) {
      const d = got.detail;
      console.log(
        `  主画面单独画 ${d.whole.toFixed(1)}：长宽都减半 ${d.half.toFixed(1)}，缩到百分之一 ${d.tiny.toFixed(1)}，全涂一个颜色 ${d.flat.toFixed(1)}，又缩又涂平 ${d.tinyFlat.toFixed(1)}，什么都不画 ${d.idle.toFixed(1)}；一共叠 ${d.layers.toFixed(1)} 层，按现在的先后要画 ${d.drawn.toFixed(1)} 层`,
      );
      console.log(`    ${wide("", 14)}  像素   算点   形状   藏掉   叠几层`);
      for (const q of d.parts.sort((a, b) => b.pixels + b.shape - a.pixels - a.shape))
        console.log(
          `    ${wide(q.name, 14)}${n2(q.pixels)} ${n2(q.points)} ${n2(q.shape)} ${n2(q.hide)} ${n2(q.layers)}   ${q.calls} 次绘制 ${wan(q.tris)}`,
        );
    }
  }
  if (opt.存) fs.writeFileSync(opt.存, JSON.stringify(kept, null, 1));
} catch (e) {
  code = 1;
  console.error("没量成：" + String(e.message ?? e).slice(0, 600));
} finally {
  await shut(b);
  free();
}
process.exit(code);
