/**
 * 木头和绳子的面：每个面离边多远算得对不对，接缝会不会当成边；没写木纹坐标的有没有补上；旧痕图接不接得上；
 * 木头相接的暗贴得对不对；绳子一股一股接得上；看得出是木头的都有“木纹”“磨旧”，拉动时网格不重造。不开浏览器
 */
import { bundle } from "./node.mjs";
const {
  ASSETS,
  T,
  Solid,
  GRAIN,
  ink,
  lay,
  limb,
  planed,
  plank,
  tucked,
  drain,
  painted,
  rope,
  hoop,
  turn,
  STRANDS,
} = await bundle(`
export * as T from "three";
export { ASSETS } from "ROOT/src/assets";
export { Solid, ink } from "ROOT/src/engine/kit/clay";
export { limb, plank } from "ROOT/src/engine/kit/limb";
export { GRAIN, planed } from "ROOT/src/engine/kit/grain";
export { tucked } from "ROOT/src/engine/kit/tuck";
export { rope, hoop, LAY as lay, STRANDS } from "ROOT/src/engine/kit/rope";
export { turn } from "ROOT/src/assets/props/turn";
export { painted } from "ROOT/src/engine/material/patina";
export { drain } from "ROOT/src/engine/motion/slices";
`);
let passed = 0;
const failed = [];
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  if (!ok) console.log("没过  ", name, detail);
};
const v = (x, y, z) => new T.Vector3(x, y, z),
  /** 照着色器那样拆开 */
  open = (z) => {
    const cut = (from, many) => Math.floor(Math.fround(z) / from) % many,
      [s, t] = [cut(64, 16), cut(1024, 32)];
    return {
      seed: cut(1, 64),
      s: s > 14 ? undefined : s / 7 - 1,
      t: t > 30 ? undefined : t / 15 - 1,
      wide: GRAIN.WIDE[0] * GRAIN.WIDE[1] ** cut(32768, 16),
      long: GRAIN.LONG[0] * GRAIN.LONG[1] ** cut(524288, 32),
    };
  },
  faces = (s) => {
    const a = planed(s);
    return Array.from({ length: a.length / 3 }, (_, i) => ({
      ...open(a[i * 3 + 2]),
      u: a[i * 3],
      v: a[i * 3 + 1],
      edge: s.look[i * 3 + 2] > 0,
      p: s.pos.slice(i * 3, i * 3 + 3),
      n: s.nor.slice(i * 3, i * 3 + 3),
    }));
  };

/* 一块板：每个大面的四个角都在边上，半宽半长差不到一成半 */
{
  const all = faces(plank({ size: [0.6, 0.04, 0.12], seed: 5 })),
    top = all.filter((f) => !f.edge && f.n[1] > 0.9);
  check(
    "木板朝上的面，四角都在边上",
    top.length === 4 && top.every((f) => Math.abs(f.s) === 1 && Math.abs(f.t) === 1),
  );
  check(
    "木板的半宽半长量得对",
    top.every((f) => Math.abs(f.wide / 0.05 - 1) < 0.25 && Math.abs(f.long / 0.29 - 1) < 0.15),
    JSON.stringify(top[0]),
  );
  const rims = all.filter((f) => f.edge && f.s !== undefined);
  check("浅边知道自己哪边窄", rims.length > 20 && rims.every((f) => Math.abs(f.s) === 1 && f.wide < 0.01));
}
/* 一根桩分三截接上去：中间的接缝不算头，两端才算；左右是一瓣一瓣的，算边 */
{
  const post = new Solid();
  turn(
    {
      steps: [0, 0.2, 0.4, 0.6].map((y) => ({ r: 0.06, y, edge: 0 })),
      sides: 8,
      rib: 0.003,
      wobble: 0,
      face: () => ink("#b08050"),
      edge: () => ink("#d0a070"),
      stuff: "wood",
      stave: true,
      seed: 1,
    },
    post,
  );
  const all = faces(post).filter((f) => !f.edge),
    /* 离哪一头最近，米。中间那一截上下都是接缝，没有头 */
    gap = (f) => (f.t === undefined ? Infinity : f.long * (1 - Math.abs(f.t)));
  check(
    "一截截接起来的桩，只有两端是头",
    all.every((f) => gap(f) < 0.001 === (f.p[1] < 0.001 || f.p[1] > 0.599)),
    all.map((f) => `${f.p[1].toFixed(1)}:${gap(f).toFixed(2)}`).join(" "),
  );
  check(
    "一瓣一瓣的，左右是边",
    all.every((f) => Math.abs(f.s) === 1),
  );
}
/* 圆木头绕一圈回来，左右没有边 */
check(
  "树枝绕一圈，左右没有边",
  faces(limb({ path: [v(0, 0, 0), v(0, 0.3, 0), v(0, 0.6, 0)], radius: () => 0.05, around: 10 })).every(
    (f) => f.s === undefined,
  ),
);
/* 木纹坐标没写的、写成几成的，都换成米 */
for (const [name, at] of [
  ["没写坐标", () => [0, 0]],
  ["坐标不是米", (x, y) => [x / 0.2, y * 3]],
]) {
  const s = new Solid(),
    ids = [
      [0, 0],
      [0.2, 0],
      [0.2, 0.8],
      [0, 0.8],
    ].map(([x, y]) => s.put({ p: [x, y, 0], n: [0, 0, 1], ink: ink("#b08050"), skin: at(x, y) }, "wood"));
  s.quad(...ids);
  const f = faces(s),
    size = (k) => Math.max(...f.map((q) => q[k])) - Math.min(...f.map((q) => q[k]));
  check(
    `${name}的面，木纹照真的大小铺`,
    size("v") > 0.75 && size("v") < 0.9 && size("u") < 0.25,
    `${size("u")} ${size("v")}`,
  );
}

/* 两块板交叉搭着：接触的地方贴了一圈，都在板面上，颜色只深不浅，木纹坐标和板面接着 */
{
  const make = () => {
      const s = new Solid();
      plank({ size: [0.6, 0.03, 0.14], seed: 2 }, s);
      s.add(
        plank({ size: [0.4, 0.03, 0.08], seed: 3 }),
        new T.Matrix4().makeRotationY(1.57).setPosition(0, 0.029, 0),
      );
      return s;
    },
    bare = make(),
    s = drain(tucked(make())),
    again = drain(tucked(make())),
    n = bare.pos.length / 3,
    mine = Array.from({ length: s.pos.length / 3 - n }, (_, i) => i + n);
  check("木头相接的地方贴了一圈暗", s.settled === n && mine.length >= 8, mine.length);
  check("贴两次一样", s.pos.join() === again.pos.join());
  const top = mine.filter((i) => s.nor[i * 3 + 1] > 0.9 && s.pos[i * 3 + 1] < 0.02);
  check(
    "贴在板面上，不浮起来",
    top.length > 0 && top.every((i) => Math.abs(s.pos[i * 3 + 1] - 0.0153) < 0.002),
  );
  check(
    "挨着的一侧暗，外沿和原来一样",
    top.some((i) => s.look[i * 3 + 1] < 0.8) && top.some((i) => s.look[i * 3 + 1] > 0.95),
  );
  const f = faces(s);
  check(
    "细条不当成新的面，没有自己的边",
    mine.every((i) => f[i].s === undefined && f[i].t === undefined),
  );
  check(
    "细条的木纹接着板面的",
    top.every((i) => Math.abs(f[i].v - f[i].p[0]) < 0.002),
  );
}

/* 绳子：首尾相接的，股也接得上；面数有数 */
{
  const ring = rope({
      path: (t) => v(Math.cos(t * 6.2832) * 0.2, 0, Math.sin(t * 6.2832) * 0.2),
      r: 0.015,
      colour: "#ecd0a2",
      detail: 0,
      closed: true,
    }),
    far = Math.max(...ring.skin.filter((_, i) => i % 3 === 1)),
    turns = (far * STRANDS) / lay;
  check("绳圈首尾的股接得上", Math.abs(turns - Math.round(turns)) < 1e-4, turns);
  const fat = [];
  for (let i = 0; i < ring.pos.length; i += 3)
    fat.push(Math.hypot(Math.hypot(ring.pos[i], ring.pos[i + 2]) - 0.2, ring.pos[i + 1]));
  check("凑近看，绳子跟着股一鼓一鼓", Math.max(...fat) / Math.min(...fat) > 1.2);
  const long = rope({ path: [v(0, 0, 0), v(6, 0, 0)], r: 0.008, colour: "#ecd0a2", detail: 0 });
  check("很长的绳子不靠堆面", long.idx.length / 3 < 200, long.idx.length / 3);
  check(
    "箍在柱子上的，上下压出一圈暗；打在绳上的结没有",
    hoop({ R: 0.05, r: 0.008, colour: "#ecd0a2", seed: 1, detail: 0 }).idx.length >
      hoop({ R: 0.012, r: 0.008, colour: "#ecd0a2", seed: 1, detail: 0 }).idx.length,
  );
}

/* 旧痕图：画两次一样，首尾接得上，四样都画上了 */
{
  const { px, size, tall } = drain(painted())[1],
    again = drain(painted())[1].px,
    at = (x, y, c) => px[(y * size + x) * 4 + c];
  check(
    "木头的旧痕图画两次一样",
    px.every((q, i) => q === again[i]),
  );
  for (const c of [0, 1, 2, 3]) {
    let [seam, step, off] = [0, 0, 0];
    for (let y = 0; y < tall; y++) {
      seam += Math.abs(at(0, y, c) - at(size - 1, y, c)) / tall;
      for (const x of [100, 300, 500, 700]) {
        step += Math.abs(at(x, y, c) - at(x + 1, y, c)) / tall / 4;
        off += Math.abs(at(x, y, c) - 128) / tall / 4;
      }
    }
    check(
      `木头的旧痕图第 ${c + 1} 样：左右接得上`,
      seam < step * 2.5 + 2,
      `${seam.toFixed(1)} 对 ${step.toFixed(1)}`,
    );
    check(`木头的旧痕图第 ${c + 1} 样画上了`, off > 1, off.toFixed(1));
  }
}

/* 看得出是木头的，都有这一组参数；拉动时零件不变 */
const world = { height: () => 0, inside: () => true },
  line = [
    [-1, 0],
    [-0.3, 0.1],
    [0.4, 0],
    [1.1, -0.2],
  ];
for (const a of ASSETS) {
  const usual = Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
    laid = (change = {}) => {
      const w = { ...usual, ...change },
        l = a.lay({ points: a.place === "line" ? line : [[0, 0]], r: a.span, yaw: 0.7, seed: 2 }, w, world);
      return { l, all: [...a.pieces(w), ...(l.own ?? [])] };
    },
    { l, all } = laid(),
    has = a.knobs.some((k) => k.key === "grainy");
  let [wood, whole] = [0, 0];
  for (const i of new Set(l.puts.map((p) => p.piece))) {
    const { solid: s } = all[i].make(2);
    for (let t = 0; t < s.idx.length; t += 3) {
      const [o, b, c] = [0, 1, 2].map((q) => v(...s.pos.slice(s.idx[t + q] * 3, s.idx[t + q] * 3 + 3))),
        big = b.sub(o).cross(c.sub(o)).length(),
        kind = s.look[s.idx[t] * 3];
      whole += big;
      if (kind > 0.7 && kind < 1.25) wood += big;
    }
  }
  if (wood > whole * 0.35)
    check(`${a.name}：看得出是木头，该有“木纹”`, has, `${Math.round((100 * wood) / whole)}%`);
  if (!has) continue;
  const was = laid({ grainy: 0, ...(a.group === "tree" ? {} : { rubbed: 2 }) });
  check(
    `${a.name}：拉木头的滑块，不重造网格`,
    was.all.map((p) => p.key).join() === all.map((p) => p.key).join(),
  );
  check(
    `${a.name}：滑块的数写进了每一块`,
    was.l.puts.every((p, i) => String(p.skin) !== String(l.puts[i].skin)),
  );
}
console.log(`木头和绳子：过了 ${passed} 项${failed.length ? `，${failed.length} 项没过` : ""}`);
process.exit(failed.length ? 1 : 0);
