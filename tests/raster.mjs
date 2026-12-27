/**
 * 不开浏览器看“换的那一下”：把 Things 真的跑起来，钟一帧一帧推，每一帧把场上的面投到一张小图上，
 * 量哪些地方被盖住了。给 tests/roofs.mjs 用
 */
import { bundle } from "./node.mjs";

/* 网页才有的几样，给个空的 */
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.document ??= { documentElement: { style: { setProperty() {} } } };
globalThis.requestAnimationFrame ??= () => 0;
let clock = 5000;
performance.now = () => clock;

export const { ASSETS, Things, T, met, needsOf } = await bundle(`
export { ASSETS } from "ROOT/src/assets";
export { Things } from "ROOT/src/engine/things/things";
export { met, needsOf } from "ROOT/src/engine/things/types";
export * as T from "three";
`);
export const usual = (a) => Object.fromEntries(a.knobs.map((k) => [k.key, k.at]));
/** 一件摆好的东西，和 things/placing.ts 摆出来的一样 */
export const placed = (a, v, seed = 5, id = `${a.id}~${seed}`, points = [[0, 0]]) => {
  const values = { ...usual(a), ...v },
    laid = a.lay({ points, r: a.span, yaw: 0, seed }, values, FLAT);
  return { id, asset: a.id, pieces: [...a.pieces(values), ...(laid.own ?? [])], laid };
};
const FLAT = { height: () => 0, inside: () => true };
/** 空的舞台，只有钟和镜头 */
export const theatre = (detail = 1) => {
  const stage = {
      scene: new T.Group(),
      movers: [],
      framing: [],
      camera: new T.PerspectiveCamera(50, 1.5, 0.1, 100),
      sun: { shadow: {} },
      until: () => Infinity,
      requestRender() {},
    },
    { camera } = stage;
  camera.position.set(0, 3, 9);
  camera.lookAt(0, 0.5, 0);
  camera.updateMatrixWorld();
  const things = new Things(stage, FLAT);
  things.force = detail;
  const step = (ms = 1000 / 60) => {
    clock += ms;
    for (const f of stage.movers) f(ms / 1000);
    for (const f of stage.framing) f();
  };
  return {
    things,
    step,
    /** 等它停稳 */
    rest() {
      for (let i = 0; i < 400 && things.busy; i++) step();
      step();
    },
  };
};
/**
 * 从一个方向看过去的深浅图。axes 是图的横、竖、朝着眼睛的三根轴（0、1、2 是 x、y、z，负的反过来），
 * box 是横竖各从哪到哪。给了 what（一个空的数组），就把每一格最外面那一面是什么料也写进去，叶子是 -1；
 * only 是只投这一种料，也可以给一个判断
 */
export const view = (group, { across, up, out, box, wide = 110, what, only }) => {
  const [x0, x1, y0, y1] = box,
    k = wide / (x1 - x0),
    tall = Math.ceil((y1 - y0) * k),
    far = new Float32Array(wide * tall).fill(-1e9);
  let P = new Float64Array(0);
  for (const m of group.children) {
    if (!m.count || m.visible === false) continue;
    const pos = m.geometry.attributes.position.array,
      ix = m.geometry.index.array,
      stuff = m.geometry.attributes.aLook?.array,
      n = pos.length / 3,
      M = m.instanceMatrix.array;
    if (P.length < pos.length) P = new Float64Array(pos.length);
    for (let i = 0; i < m.count; i++) {
      const o = i * 16;
      for (let v = 0; v < n; v++) {
        const [a, b, c] = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]],
          q = [0, 1, 2].map((r) => M[o + r] * a + M[o + 4 + r] * b + M[o + 8 + r] * c + M[o + 12 + r]);
        P[v * 3] = (across(q) - x0) * k;
        P[v * 3 + 1] = (up(q) - y0) * k;
        P[v * 3 + 2] = out(q);
      }
      for (let t = 0; t < ix.length; t += 3) {
        if (only && !(typeof only === "function" ? only(stuff?.[ix[t] * 3]) : stuff?.[ix[t] * 3] === only))
          continue;
        const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3],
          [ax, ay, bx, by, cx, cy] = [P[a], P[a + 1], P[b], P[b + 1], P[c], P[c + 1]],
          area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(area) < 1e-9) continue;
        const l = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
          r = Math.min(wide - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)),
          d = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
          e = Math.min(tall - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
        for (let y = d; y <= e; y++)
          for (let x = l; x <= r; x++) {
            const px = x + 0.5,
              py = y + 0.5,
              u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area,
              v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area,
              w = 1 - u - v;
            if (u < 0 || v < 0 || w < 0) continue;
            const z = u * P[a + 2] + v * P[b + 2] + w * P[c + 2],
              j = y * wide + x;
            if (z <= far[j]) continue;
            far[j] = z;
            if (what) what[j] = stuff ? stuff[ix[t] * 3] : -1;
          }
      }
    }
  }
  return far;
};
