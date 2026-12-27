/**
 * 石头漏不漏缝：看不见的面常常省掉不画，省错了，从低处就能一眼看穿到后面的天。
 * 不开浏览器：把每块石头从四周、从低到高投到小图上，每一格最靠前的那个面要是背着我们的，就是漏了。
 */
import { bundle } from "./node.mjs";
const { ASSETS } = await bundle(`export { ASSETS } from "ROOT/src/assets";`);
const W = 150,
  H = 110,
  only = process.argv[2],
  depth = new Float32Array(W * H),
  back = new Uint8Array(W * H);
/** 一个方向看过去，漏了几格 */
const leaks = (pos, idx, yaw, pitch, r, tall) => {
  depth.fill(Infinity);
  back.fill(0);
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)],
    k = Math.min(W / (2.1 * r), H / (tall + 2 * r * Math.abs(sp) + 0.02)),
    P = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]],
      a = x * cy - z * sy,
      b = x * sy + z * cy;
    P[i] = W / 2 + a * k;
    P[i + 1] = H - 4 - (y * cp - b * sp + r * Math.abs(sp)) * k;
    P[i + 2] = -(y * sp + b * cp);
  }
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3],
      [ax, ay, bx, by, cx, cy2] = [P[a], P[a + 1], P[b], P[b + 1], P[c], P[c + 1]],
      area = (bx - ax) * (cy2 - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-4) continue;
    /* 屏幕上 y 朝下，正对着我们的面是负的 */
    const away = area > 0 ? 1 : 0;
    for (
      let y = Math.max(0, Math.ceil(Math.min(ay, by, cy2) - 0.5));
      y <= Math.min(H - 1, Math.max(ay, by, cy2) - 0.5);
      y++
    )
      for (
        let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5));
        x <= Math.min(W - 1, Math.max(ax, bx, cx) - 0.5);
        x++
      ) {
        const [px, py] = [x + 0.5, y + 0.5],
          u = ((bx - px) * (cy2 - py) - (by - py) * (cx - px)) / area,
          v = ((cx - px) * (ay - py) - (cy2 - py) * (ax - px)) / area,
          w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const z = u * P[a + 2] + v * P[b + 2] + w * P[c + 2],
          at = y * W + x,
          high = u * pos[a + 1] + v * pos[b + 1] + w * pos[c + 1];
        if (z < depth[at] - 1e-5) {
          depth[at] = z;
          /* 眼睛总在地面以上：往上看的时候，一米半以外要从地底下看过来的，地会挡住 */
          back[at] = high > Math.max(0.02, tall * 0.06, -Math.tan(pitch) * 1.5) ? away : 0;
        }
      }
  }
  let n = 0;
  for (const b of back) n += b;
  return n;
};
/** 摆好的一件：每块石头挪到它的位置上，拼成一整个 */
const FLAT = { height: () => 0, inside: () => true };
const whole = (a, v, seed, made) => {
  const pieces = a.pieces(v),
    laid = a.lay({ points: [[0, 0]], r: a.span, yaw: 0, seed }, v, FLAT),
    all = [...pieces, ...(laid.own ?? [])],
    pos = [],
    idx = [];
  for (const put of laid.puts) {
    const p = all[put.piece];
    let one = made.get(p.key);
    if (!one) made.set(p.key, (one = p.make(1).solid));
    if (!one?.idx?.length) continue;
    const from = pos.length / 3,
      e = put.m.elements,
      /* 镜像着摆的，正反面要翻过来 */ flip = put.m.determinant() < 0;
    for (let q = 0; q < one.pos.length; q += 3) {
      const [x, y, z] = [one.pos[q], one.pos[q + 1], one.pos[q + 2]];
      pos.push(
        e[0] * x + e[4] * y + e[8] * z + e[12],
        e[1] * x + e[5] * y + e[9] * z + e[13],
        e[2] * x + e[6] * y + e[10] * z + e[14],
      );
    }
    for (let t = 0; t < one.idx.length; t += 3)
      idx.push(from + one.idx[t], from + one.idx[t + (flip ? 2 : 1)], from + one.idx[t + (flip ? 1 : 2)]);
  }
  return { pos, idx };
};
let bad = 0,
  seen = 0;
for (const a of ASSETS.filter((a) => a.group === "stone" && (!only || a.id === only))) {
  const usual = Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
    form = a.knobs.find((k) => k.key === "form"),
    looks = form ? form.options.map((o) => ({ ...usual, form: o[0] })) : [usual];
  let worst = { n: 0 };
  for (const v of looks) {
    const made = new Map();
    for (let seed = 1; seed <= (form ? 4 : 8); seed++) {
      const { pos, idx } = whole(a, v, seed, made);
      let r = 0,
        tall = 0;
      for (let q = 0; q < pos.length; q += 3) {
        r = Math.max(r, Math.hypot(pos[q], pos[q + 2]));
        tall = Math.max(tall, pos[q + 1]);
      }
      for (let t = 0; t < 8; t++)
        for (const pitch of [-0.12, 0.06, 0.3]) {
          const n = leaks(pos, idx, (t / 8) * Math.PI * 2, pitch, r, tall);
          seen++;
          if (n > worst.n) worst = { n, form: v.form, seed, turn: t * 45, pitch };
        }
    }
  }
  /* 磨薄的边、棱上的细线，看不出来，不算 */
  if (worst.n > 24) {
    bad++;
    console.log(
      `没过   ${a.name}：漏了 ${worst.n} 格（${worst.form ?? "平常"}，种子 ${worst.seed}，转 ${worst.turn} 度，俯仰 ${worst.pitch}）`,
    );
  }
}
console.log(`石头漏缝：看了 ${seen} 眼${bad ? `，${bad} 样没过` : "，都不漏"}`);
process.exit(bad ? 1 : 0);
