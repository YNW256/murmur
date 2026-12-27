/**
 * 小草：不开浏览器。长在哪只看地方和处境，同样的处境永远是同样的几丛；东西挪走、挪回来，和一直没动过一样；
 * 水里、别的东西底下、地块外面都不长；刷出来的一步步画和一口气算结果一样，草给它让开。
 */
import { bladesOf, skinOf } from "./leafage.mjs";
import { bundle } from "./node.mjs";
globalThis.matchMedia ??= () => ({ matches: false });
globalThis.document ??= {
  createElement: () => ({ style: {}, getContext: () => null }),
  documentElement: { style: { setProperty() {} } },
};
const E = await bundle(`
  export { ASSETS } from "ROOT/src/assets";
  export { Land } from "ROOT/src/engine/land";
  export { placeAll, feetOf, waterIn } from "ROOT/src/engine/things/placing";
  export { fullField } from "ROOT/src/engine/ground/field";
  export { defaults } from "ROOT/src/engine/params";
  export { createHerbSower, fringesOf, changedFringes } from "ROOT/src/engine/grass/herbs/sow";
  export { Herbs } from "ROOT/src/engine/grass/herbs/herbs";
  export { herbGeometry } from "ROOT/src/engine/grass/herbs/shape";
  export { herbed, Herbage, herbBoxes } from "ROOT/src/engine/paint/herbage";
  export { decode, encode } from "ROOT/src/engine/paint/strokes";
  export { createCover } from "ROOT/src/engine/paint/cover";
  export { layingGrass } from "ROOT/src/engine/grass/layout";
  export { drain } from "ROOT/src/engine/motion/slices";
`);
const { defaults } = E;
let passed = 0;
const failed = [];
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  console.log(ok ? "  过  " : "没过  ", name, detail);
};
const land = new E.Land();
land.set({ bevel: 0.34, depth: 0.13, corner: 0.26 });
const world = {
    height: (x, z) => land.height(x, z),
    inside: (x, z) => land.inside(x, z) > 0,
    edge: (x, z) => land.inside(x, z),
    hang: 0.27,
  },
  /** 照着一串笔画摆好，返回要交给草场的那一份 */
  inputOf = (text, kit = {}, set = defaults.herbs) => {
    const list = E.placeAll(E.decode(text), kit, world, "herbs-test"),
      wet = E.waterIn(list, world, "herbs-test");
    return {
      set,
      fringes: list.flatMap((p) => E.fringesOf(p.laid)),
      feet: E.feetOf(list),
      field: E.fullField(defaults.ground),
      leaves: defaults.ground,
      drawn: E.herbed(text),
      inside: (x, z) => Math.min(land.inside(x, z), -0.03 - (wet?.at(x, z)?.d ?? -9)),
      wet,
    };
  },
  all = (i) => {
    const s = E.createHerbSower(i);
    return [...s.busy].flatMap((k) => s.tile(k));
  },
  say = (l) =>
    l
      .map((s) => [s.id, s.kind, s.x, s.z, s.size, s.yaw, ...s.ink].map((v) => +v.toFixed(6)).join())
      .sort()
      .join(";"),
  stone = (x, z, own = "") => `@boulder~20~3~42${own} ${x},${z}`;

/* ---------- 长在哪 ---------- */
{
  const one = all(inputOf(stone(0, 0)));
  check("圆石脚边长了一圈", one.length > 25 && one.length < 140, one.length);
  check("同样的处境，两次一模一样", say(one) === say(all(inputOf(stone(0, 0)))));
  check("编号不重", new Set(one.map((s) => s.id)).size === one.length);
  check("宽叶、圆叶都有", new Set(one.map((s) => s.kind)).size > 1);
  const far = (s) => Math.hypot(s.x, s.z),
    broad = one.filter((s) => !s.kind).sort((a, b) => far(a) - far(b)),
    mean = (l) => l.reduce((n, s) => n + s.size, 0) / l.length,
    half = broad.length >> 1;
  check("挨着的高，往外的矮", mean(broad.slice(0, half)) > mean(broad.slice(half)), broad.length);
  const both = all(inputOf([stone(-40, 0), stone(40, 0)].join(";")));
  check("两块挨着，连成一片也不重", new Set(both.map((s) => s.id)).size === both.length, both.length);
  const away = all(inputOf([stone(-40, 0), stone(140, 0)].join(";"))).filter((s) => s.x < -0.5),
    here = both.filter((s) => s.x < -0.5);
  check("那一块挪远了，这一块另一头的不变", say(away) === say(here), here.length);
}
{
  /* 站在路上、水边、地块边沿 */
  const road = "@flagstones~0~1~34 -200,0 200,0",
    i = inputOf([road, stone(0, 10)].join(";")),
    l = all(i).filter((s) => !s.up && s.id < 2 * 8192 * 8192),
    gap = (f, x, z) => {
      const c = Math.cos(f.yaw ?? 0),
        s = Math.sin(f.yaw ?? 0),
        [dx, dz] = [x - f.x, z - f.z];
      return (Math.hypot((dx * c - dz * s) / f.rx, (dx * s + dz * c) / f.rz) - 1) * Math.min(f.rx, f.rz);
    };
  check(
    "站在路上：不长在路面上，也不长在石头底下",
    l.length > 20 && l.every((s) => i.feet.every((f) => f.clear === 0 || gap(f, s.x, s.z) > 0.01)),
    l.length,
  );
  const pond = inputOf(["@pond~0~1~70 0,0", stone(60, 20)].join(";")),
    wet = all(pond);
  check(
    "水边：水里一丛都没有",
    wet.length > 20 && wet.every((s) => (pond.wet.at(s.x, s.z)?.d ?? -1) < 0),
    wet.length,
  );
  const rim = all(inputOf(stone(255, 40)));
  check(
    "地块边上：伸到外面去的不长",
    rim.length > 5 && rim.every((s) => land.inside(s.x, s.z) > 0),
    rim.length,
  );
}
{
  const n = (own) => all(inputOf(stone(0, 0, "~" + own))),
    of = (l, k) => l.filter((s) => s.kind === k).length;
  check("调到零就不长", !n("herbs=0").length);
  check("选“不长”就不长", !n("herbLook=none").length);
  check("调到两倍更密", n("herbs=2").length > n("herbs=0.6").length * 1.4);
  check("只要圆叶", of(n("herbLook=round"), 0) === 0 && of(n("herbLook=round"), 1) > 10);
  check("多半是宽叶", of(n("herbLook=broad"), 0) > of(n("herbLook=mix"), 0));
  check("带小花", of(n("herbLook=bloom"), 2) > 5, of(n("herbLook=bloom"), 2));
  const quiet = { ...defaults.herbs, many: 0 };
  check("全局调到零，一丛都没有", !all(inputOf(stone(0, 0), {}, quiet)).length);
  const lone = all(inputOf(stone(0, 0), {}, { ...defaults.herbs, follow: 0 })),
    red = all(inputOf(stone(0, 0, "~herb=%23ff0000"), {}, { ...defaults.herbs, follow: 0 }));
  check("单独换了颜色", red.every((s) => s.ink[1] < 0.02) && lone.every((s) => s.ink[1] > 0.2));
  let bare = 0,
    sown = 0;
  for (const a of E.ASSETS)
    if (a.sown) a.knobs.filter((k) => k.zone === "base").length >= 4 ? sown++ : bare++;
  check("每样都是同样的四个数", !bare && sown > 60, sown);
}

/* ---------- 远近三级 ---------- */
for (const [kind, name] of [
  [0, "宽叶"],
  [1, "圆叶"],
  [2, "带小花的"],
]) {
  /** 每片叶子、花瓣的点。of 是读哪一组：站的地方，还是退到下一级时该站的地方 */
  const spots = (level, of) => {
      const { attributes: a, index } = E.herbGeometry(kind, level),
        used = new Set(index.array);
      return [...used]
        .filter((i) => a.aPart.getY(i) === 0 || a.aPart.getY(i) === 2)
        .map((i) => [
          [a.aPart.getX(i), a.aPart.getY(i), a.aPart.getZ(i) % 2, a.aPart.getW(i)].join(),
          a[of].getX(i),
          Math.abs(a[of].getY(i)),
        ]);
    },
    far = spots(2, "position"),
    mid = spots(1, "aTo"),
    left = far.filter(
      ([p, x, y]) => !mid.some(([q, u, v]) => p === q && Math.hypot(x - u, y - v) < 1e-6),
    ).length;
  /* 从前最远那一级的头有半片叶子宽，像剪平的纸片 */
  const end = Math.max(...far.filter(([, x]) => x > 0.97).map(([, , y]) => y));
  check(
    `${name}：远处的头也是圆的`,
    far.every(([p]) => far.some(([q, x]) => q === p && x > 0.98)) && end < 0.35,
    end,
  );
  check(`${name}：几步外的退到头，正好是远处的样子`, !left, left);
}

/* ---------- 挪走、长回来 ---------- */
{
  let clock = 1000;
  const real = performance.now;
  performance.now = () => clock;
  const stage = { scene: { add() {} }, framing: [], staples: [], spares: [], requestRender() {} },
    make = () => new E.Herbs({ ...stage, framing: [], staples: [], spares: [] }, land),
    herbs = make(),
    /** 全都算走进了镜头 */ wake = (h) => {
      for (const p of h.plots.values()) p.asked = true;
    },
    go = (h, i, o) => {
      h.sow(i, o);
      wake(h);
      if (!o?.boxes) h.sow(i, o);
    },
    rest = (h) => {
      for (let k = 0; k < 90; k++) h.tick((clock += 16));
    },
    a = inputOf(stone(-50, 0)),
    b = inputOf(stone(30, 10)),
    fresh = (i) => {
      const h = make();
      go(h, i, { still: true });
      return say(h.list);
    };
  go(herbs, a, {});
  check("刚长出来的在动", herbs.busy);
  rest(herbs);
  check("长完就停", !herbs.busy && say(herbs.list) === fresh(a), herbs.list.length);
  const boxes = E.changedFringes(a.fringes, b.fringes);
  go(herbs, b, { boxes });
  /* 走到一半又挪回去 */
  for (let k = 0; k < 8; k++) herbs.tick((clock += 16));
  const seen = [];
  for (const p of herbs.plots.values()) for (const h of p.held.values()) seen.push(herbs.grown(h, clock));
  check(
    "半路上有的正缩、有的正长，都不是一下子没的",
    seen.some((g) => g > 0.05 && g < 0.95),
    seen.length,
  );
  go(herbs, a, { boxes });
  rest(herbs);
  check("挪走又挪回来，和没动过一样", say(herbs.list) === fresh(a));
  go(herbs, b, { boxes });
  rest(herbs);
  check("挪到新地方，和直接摆在那儿一样", say(herbs.list) === fresh(b));
  go(herbs, inputOf(""), { boxes: E.changedFringes(b.fringes, []) });
  rest(herbs);
  check("拿走了就一丛不剩", !herbs.list.length && !herbs.any);
  performance.now = real;
}

/* ---------- 刷出来的 ---------- */
{
  const text =
      "h30/40/70 -40,0 10,2 10,-2 10,3 10,0;v20 40,40;o18/80/50 0,60 8,0 8,2;s16 -20,0 0,20;e14/70/100 10,60",
    strokes = E.decode(text);
  check("四种笔读回来不走样", E.encode(strokes) === text);
  const live = new E.Herbage();
  for (const s of strokes) s.points.forEach((_, n) => live.add(s, n));
  const whole = E.herbed(text),
    dump = (h) => JSON.stringify([...h.spots].sort((a, b) => a[0] - b[0]));
  check("一步步画，和一口气算的一样", dump(live) === dump(whole), whole.spots.size);
  const shorter = text.split(";").slice(0, 3).join(";");
  E.herbed(shorter);
  E.herbed(text);
  check(
    "接着前面几笔算，也一样",
    dump(E.herbed(text)) === dump(live) && dump(E.herbed(shorter)) !== dump(live),
  );
  const path = E.herbed("h40 0,0;s16 0,0"),
    mid = [...path.spots.values()].length,
    grass = [...E.herbed("h40 0,0").spots.values()].length;
  check("泥土把小草收走", mid < grass, `${grass} → ${mid}`);
  const drawn = all(inputOf("h40/60/100 0,0"));
  check("刷了就长", drawn.length > 15 && drawn.every((s) => Math.hypot(s.x, s.z) < 0.45), drawn.length);
  check("点一下，再小的笔也长一丛", all(inputOf("v4 33,21")).length >= 1);

  const spec = { ...defaults.paint, base: "full" },
    blades = (strokes) =>
      E.drain(E.layingGrass(defaults.settings, E.createCover(defaults.ground, { ...spec, strokes }))),
    in_ = (l) => l.filter((b) => Math.hypot(b.x, b.z) < 0.3).length,
    before = blades(""),
    after = blades("h50/90/100 0,0"),
    out = (l) =>
      JSON.stringify(l.filter((b) => Math.hypot(b.x, b.z) > 0.72).map((b) => [b.id, b.x, b.size, b.tone]));
  check("刷了小草的地方，草让开", in_(after) < in_(before) * 0.3, `${in_(before)} → ${in_(after)}`);
  check("别处的草一根没动", out(before) === out(after));
  check(
    "没刷小草，草场里连问都不问",
    !("thin" in E.createCover(defaults.ground, { ...spec, strokes: "g30 0,0" })),
  );
  check("没变的那几笔不重问", E.herbBoxes(shorter, text).length === 2 && !E.herbBoxes(text, text).length);
}

/* ---------- 不从布上、墙上穿出来 ---------- */
{
  /** 穿过了面、又露出一截来的叶子占几成 */
  const pierced = (id, own = "", seeds = [1, 2, 3, 4, 7, 11]) => {
    let all = 0,
      out = 0;
    for (const seed of seeds) {
      const [p] = E.placeAll(E.decode(`@${id}~25~${seed}~80${own} 0,0`), {}, world, "herbs-test"),
        skin = skinOf(
          p.laid.puts.map((q) => {
            const { solid } = p.pieces[q.piece].make(1),
              m = [...q.m.elements];
            m[13] += world.height(0, 0);
            return { pos: solid.pos, idx: solid.idx, m };
          }),
        );
      for (const h of allOf(p))
        for (const b of bladesOf(h)) {
          all++;
          const last = b.findLastIndex((q, i) => i && skin(b[i - 1], q));
          if (last > 0 && last < b.length - 1) out++;
        }
    }
    return all ? out / all : 0;
  };
  const allOf = (p) =>
      all({
        set: defaults.herbs,
        fringes: E.fringesOf(p.laid),
        feet: p.laid.feet,
        field: E.fullField(defaults.ground),
        leaves: defaults.ground,
        inside: () => 1,
      }),
    say2 = (v) => (v * 100).toFixed(1) + "%";
  for (const [name, own] of [
    ["平常的", ""],
    ["门帘放下的", "~open=0"],
    ["门帘全掀开的", "~open=1"],
    ["又宽又深的", "~wide=1.8,deep=1.8"],
    ["又小又高的", "~wide=0.6,deep=0.5,tall=1.4"],
  ]) {
    const k = pierced("tent", own);
    check(`帐篷（${name}）：草不从布上穿出来`, k < 0.03, say2(k));
  }
  for (const id of [
    "hammock",
    "rowboat",
    "market-stall",
    "pavilion",
    "tea-house",
    "yurt",
    "greenhouse",
    "gatehouse",
    "clothesline",
    "little-stage",
  ]) {
    const k = pierced(id);
    check(`${id}：草不从里头穿出来`, k < 0.1, say2(k));
  }
}
console.log(`小草：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
