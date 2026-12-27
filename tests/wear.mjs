/**
 * 石头的磨损和石脚：不开浏览器，直接造出来查。有没有裂口、拖滑块时网格动不动、滑块的数存进矩阵再拆开对不对、
 * 远近是不是同一处花纹、挪动时花纹变不变、旧痕图接不接得上
 */
import { bundle } from "./node.mjs";
const RAW = {
  boulder: "stones/boulder",
  "standing-stone": "stones/standing",
  "flat-stone": "stones/slab",
  "stone-lantern": "props/lanterns",
  "stone-bridge": "water/stone-bridge",
};
const { ASSETS, wearing, wearOn, drain, decode, kitDefaults, painted, partsOf, shapes, ...raw } =
  await bundle(`
export { ASSETS, kitDefaults } from "ROOT/src/assets";
export { partsOf } from "ROOT/src/engine/things/parts";
export { shapes } from "ROOT/src/engine/things/shapes";
export { wearing, wearOn } from "ROOT/src/engine/kit/wear";
export { painted } from "ROOT/src/engine/material/patina";
export { drain } from "ROOT/src/engine/motion/slices";
export { decode } from "ROOT/src/engine/paint/strokes";
${Object.entries(RAW)
  .map(([, f], i) => `export * as raw${i} from "ROOT/src/assets/${f}";`)
  .join("\n")}`);
/** 还没磨过的那几样 */
const plain = new Map(
  Object.keys(RAW).map((id, i) => [id, Object.values(raw["raw" + i]).find((a) => a?.id === id)]),
);

let passed = 0;
const failed = [];
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  if (!ok) console.log("没过  ", name, detail);
};
const world = { height: () => 0, inside: () => true },
  assetOf = (id) => ASSETS.find((a) => a.id === id),
  usual = (a) => Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
  line = [
    [-1, 0],
    [-0.3, 0.1],
    [0.4, 0],
    [1.1, -0.2],
  ],
  /** 默认摆一件，用到的每种零件 */
  piecesOf = (a, change = {}, seed = 2) => {
    const v = { ...usual(a), ...change },
      site = { points: a.place === "line" ? line : [[0, 0]], r: a.span, yaw: 0.7, seed },
      laid = a.lay(site, v, world),
      all = [...a.pieces(v), ...(laid.own ?? [])];
    return [...new Set(laid.puts.map((p) => p.piece))].map((i) => all[i]);
  },
  /* 嵌在地里的石板（laid，0.375）和地一样平，不算 */ isStone = (s, t) => s.look[s.idx[t] * 3] < 0.3;

/** 裂口：每条边都该有反方向的另一条。落单的边连成圈，圈多大就是口子多大，平方毫米 */
const holes = (s) => {
  const key = (i) => [0, 1, 2].map((k) => Math.round(s.pos[i * 3 + k] * 2e4)).join(),
    many = new Map();
  for (let t = 0; t < s.idx.length; t += 3) {
    if (!isStone(s, t)) continue;
    const k = [0, 1, 2].map((q) => key(s.idx[t + q]));
    if (new Set(k).size < 3) continue;
    k.forEach((a, q) => many.set(a + "|" + k[(q + 1) % 3], (many.get(a + "|" + k[(q + 1) % 3]) ?? 0) + 1));
  }
  const next = new Map();
  for (const [e, n] of many) {
    const [a, b] = e.split("|");
    for (let i = n - (many.get(b + "|" + a) ?? 0); i > 0; i--) next.set(a, [...(next.get(a) ?? []), b]);
  }
  const at = (k) => k.split(",").map((v) => v / 20),
    out = [];
  for (const [from, to] of next)
    while (to.length) {
      const loop = [];
      for (let k = from; k !== undefined; k = next.get(k)?.pop()) {
        loop.push(at(k));
        if (loop.length > 1 && k === from) break;
      }
      const sum = [0, 0, 0],
        o = loop[0];
      for (let i = 1; i + 1 < loop.length; i++) {
        const [a, b] = [loop[i], loop[i + 1]].map((p) => p.map((v, k) => v - o[k]));
        sum[0] += a[1] * b[2] - a[2] * b[1];
        sum[1] += a[2] * b[0] - a[0] * b[2];
        sum[2] += a[0] * b[1] - a[1] * b[0];
      }
      out.push(Math.hypot(...sum) / 2);
    }
  return out.sort((a, b) => b - a);
};
for (const [id, bare] of plain) {
  const a = assetOf(id),
    was = piecesOf(bare);
  piecesOf(a).forEach((p, i) => {
    /* 石灯笼出门前还添了青苔 */
    if (!was[i]) return;
    for (const d of [0, 1, 2]) {
      /* 埋在土里的底本来就是空的，没磨的那一份也有 */
      const had = holes(was[i].make(d).solid).filter((v) => v > 6).length,
        now = holes(p.make(d).solid).filter((v) => v > 6);
      check(
        `${a.name} 第 ${d} 级没有裂口`,
        now.length <= had,
        `${p.key.slice(0, 40)}：${now.slice(0, 4).map((v) => v.toFixed(1))}`,
      );
    }
  });
}

/* 六个滑块只跟着每一块的矩阵走：怎么拉，零件都还是那几个，网格不用重造 */
const SLIDERS = ["wear", "flake", "nick", "hatch", "glint", "mud"];
for (const a of ASSETS) {
  if (!a.knobs.some((k) => k.key === "glint")) continue;
  const keys = (change) =>
    piecesOf(a, change)
      .map((p) => p.key)
      .join();
  check(
    `${a.name}：拉石面的滑块，不重造网格`,
    keys({}) === keys({ wear: 1.5, flake: 2, nick: 2, hatch: 1, glint: 1 }),
  );
}
/* 存进去的两个数，照着色器那样拆开，还是原来的六个，加上木头的两个 */
{
  const f = Math.fround,
    cut = (v, from, many) => Math.floor(Math.floor(f(v)) / from) % many,
    open = ([a, b]) => {
      const wood = cut(a, 2048, 32) + 32 * cut(b, 4194304, 4);
      return [
        f(a) % 1,
        cut(a, 1, 32) / 20,
        cut(a, 32, 64) / 20,
        cut(b, 1, 64) / 20,
        cut(b, 64, 32) / 20,
        cut(b, 2048, 32) / 20,
        cut(b, 65536, 64) / 20,
        (wood % 11) / 5,
        Math.floor(wood / 11) / 5,
      ];
    };
  let far = 0,
    lucks = 0;
  for (let i = 0; i <= 40; i++) {
    const at = (k, most) => Math.min(most, ((i * k) % 41) * 0.05),
      o = {
        wear: at(1, 1.5),
        flake: 0.5 + at(3, 1.5),
        nick: at(7, 2),
        hatch: at(11, 1),
        glint: at(5, 1),
        mud: at(13, 2),
        grainy: (i % 11) / 5,
        rubbed: ((i * 7) % 11) / 5,
      },
      [luck, ...got] = open(wearOn(i / 41, o, o));
    Object.keys(o).forEach((k, j) => (far = Math.max(far, Math.abs(got[j] - o[k]))));
    lucks = Math.max(lucks, Math.abs(luck - i / 41));
  }
  check(
    "石头六个、木头两个滑块存进矩阵，拆开还是原来的数",
    far < 1e-4 && lucks < 0.03,
    `差 ${far}，运气差 ${lucks}`,
  );
}
/* 旧痕图：画两次一样；首尾接得上；四样都画上了 */
{
  const [{ px, size }] = drain(painted()),
    [again] = drain(painted()),
    step = [0, 0, 0, 0],
    seam = [0, 0, 0, 0],
    off = [0, 0, 0, 0];
  let same = true;
  for (let i = 0; i < px.length; i++) if (px[i] !== again.px[i]) same = false;
  for (let y = 0; y < size; y++)
    for (let c = 0; c < 4; c++) {
      const at = (x) => px[(y * size + x) * 4 + c];
      seam[c] += Math.abs(at(0) - at(size - 1)) / size;
      for (const x of [100, 300, 500, 700]) step[c] += Math.abs(at(x) - at(x + 1)) / size / 4;
      for (const x of [50, 350, 650, 950]) off[c] += Math.abs(at(x) - 128) / size / 4;
    }
  check("旧痕图：画两次一样", same);
  check(
    "旧痕图：首尾接得上",
    seam.every((v, c) => v < step[c] * 2 + 1),
    `${seam.map((v) => v.toFixed(1))} 对 ${step.map((v) => v.toFixed(1))}`,
  );
  check(
    "旧痕图：小片、碎边、排线、缺口都画上了",
    off[0] > 15 && off[1] > 25 && off[2] > 15 && off[3] > 0.5,
    off.map((v) => v.toFixed(1)).join(),
  );
}

/* 看得出是石头的，都要有这一组参数 */
for (const a of ASSETS) {
  let stone = 0,
    all = 0;
  for (const p of piecesOf(a)) {
    const { solid: s } = p.make(2);
    for (let t = 0; t < s.idx.length; t += 3) {
      const [o, b, c] = [0, 1, 2].map((q) => s.pos.slice(s.idx[t + q] * 3, s.idx[t + q] * 3 + 3)),
        [u, w] = [b, c].map((p) => p.map((v, k) => v - o[k])),
        big = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
      all += big;
      if (isStone(s, t)) stone += big;
    }
  }
  /* 拼花和碎石子每颗只有两三厘米，磨不出碎面；自己写明不磨的（rock: false）也一样 */
  if (stone > all * 0.15 && a.rock !== false && !/mosaic|gravel/.test(a.id))
    check(
      `${a.name} 有“石面”这一组`,
      a.knobs.filter((k) => k.zone === "surface").length >= 5,
      `石头占 ${Math.round((stone / all) * 100)}%`,
    );
}

/* 近处、中间两级网格，每个面上查的是图上同一处：换级时花纹不跳 */
for (const id of ["boulder", "standing-stone", "stacked-stone", "stone-wall"]) {
  let same = 0,
    all = 0;
  for (const p of piecesOf(assetOf(id))) {
    const faces = [0, 1].map((d) => {
      const { solid: s } = p.make(d),
        at = new Map();
      for (let i = 0; i < s.look.length; i += 3) {
        if (s.look[i] > 0.5 || s.skin[i + 2] % 1 < 0.25) continue;
        const k = `${Math.floor(s.skin[i + 2])}|${[0, 1, 2].map((j) => Math.round(s.nor[i + j] * 4))}`,
          m = at.get(k) ?? [0, 0, 0];
        for (let j = 0; j < 2; j++) m[j] += s.skin[i + j];
        m[2]++;
        at.set(k, m);
      }
      return at;
    });
    for (const [who, m] of faces[0]) {
      const q = faces[1].get(who);
      all++;
      if (q && Math.hypot(...[0, 1].map((k) => m[k] / m[2] - q[k] / q[2])) < 0.04) same++;
    }
  }
  check(`${id}：近处和中间两级是同一处花纹`, all > 9 && same > all * 0.85, `${same} / ${all}`);
}

/* 同样的石头、同样的数，造两次一模一样 */
{
  const [a, b] = [0, 1].map(() => {
    const { solid } = piecesOf(assetOf("boulder"))[0].make(0);
    return JSON.stringify([solid.pos, solid.nor, solid.ink, solid.skin, solid.look, solid.glow, solid.idx]);
  });
  check("造两次一模一样", a === b);
}
/* 不是石头的，一个点也不动 */
{
  const { solid } = piecesOf(assetOf("round-tree"))[0].make(0);
  check("别的料原样留着", drain(wearing(solid, 0)) === solid);
}
/* 每块的运气：同一种零件摆几块各不相同；同一块挪动、转、放大，都不变 */
{
  const a = assetOf("boulder"),
    /* 脚边的叶子放大了会多长几簇，只看石头 */
    lay = (seed, x = 0, yaw = 0, r = a.span) =>
      a
        .lay({ points: [[x, 0]], r, yaw, seed }, usual(a), world)
        .puts.slice(0, 3)
        .map((p) => p.skin[0]);
  check("挪动、转、放大，花纹不变", JSON.stringify(lay(5)) === JSON.stringify(lay(5, 1.3, 2, a.span * 1.7)));
  const lucks = Array.from({ length: 10 }, (_, i) => lay(i * 12 + 3)[0].toFixed(3));
  check("同一种网格摆十块，花纹各不相同", new Set(lucks).size === 10, lucks.join(" "));
}
/* 坡上的石头：低的那一侧也埋在土里；平地上一点不沉 */
for (const a of ASSETS.filter((a) => a.group === "stone")) {
  const v = usual(a),
    hang = (tilt) => {
      const ground = { height: (x, z) => tilt * x, inside: () => true };
      let [sunk, bare] = [0, 0];
      for (const seed of [2, 5, 8]) {
        const laid = a.lay({ points: [[0.3, 0]], r: a.span * 1.2, yaw: 0.7, seed }, v, ground),
          p = { id: "t", asset: a.id, pieces: [...a.pieces(v), ...(laid.own ?? [])], laid };
        for (const q of laid.puts) shapes.make(shapes.of(p.pieces[q.piece]), 2);
        partsOf(p, ground, 0).forEach(({ m, kind, put }) => {
          if (put.lie) return;
          const { elements: e } = put.m;
          sunk = Math.max(sunk, e[13] + tilt * e[12] - m.elements[13]);
          const pos = kind.levels[2].solid?.attributes.position;
          if (!pos || kind.sole.some((s) => s.clone().applyMatrix4(put.m).y > 0)) return;
          for (const s of kind.sole) {
            const at = s.clone().applyMatrix4(m);
            bare = Math.max(bare, at.y - tilt * at.x);
          }
        });
      }
      return { sunk, bare };
    };
  const [flat, steep] = [hang(0), hang(0.35)];
  check(`${a.name}：平地上一点不沉`, flat.sunk < 1e-6, flat.sunk);
  check(`${a.name}：陡坡上不露底`, steep.bare < 1e-4, steep.bare);
}
console.log(`石头磨损：过了 ${passed} 项${failed.length ? `，${failed.length} 项没过` : ""}`);
if (failed.length) process.exitCode = 1;
