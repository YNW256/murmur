import * as T from "three";
import { hash, valueNoise } from "../../engine/random";
import { replay, separateLeaves, type Leaf } from "./clearance";

/** 密叶灌木的一套数，都是几倍。前两行是种子：一份管长法，一份管哪片叶子深、哪片浅 */
export type Mound = {
  seed: number;
  dye: number;
  /** 多密、叶子多大、多宽、铺多开、枝条多高 */ full: number;
  leaf: number;
  plump: number;
  spread: number;
  stem: number;
  /** 叶子互相躲开几成 */ apart: number;
  /** 成片深浅、逐片深浅，色相差多少度 */ vary: number;
  speck: number;
  hue: number;
  light: string;
  main: string;
  deep: string;
};
/** 叶色：成片的变化为主，每片叶子再差一点点 */
const dyed = (base: T.Color, tip: T.Color, at: T.Vector3, id: number, m: Mound) => {
  const patch =
      (valueNoise(at.x / PATCH + 7, at.z / PATCH + 11, m.dye) * 0.65 +
        valueNoise(at.x / PATCH + 3, at.y / PATCH + 5, m.dye + 11) * 0.35) *
        2 -
      1,
    leaf = hash(id, 347, m.dye) * 2 - 1,
    hue = ((patch + leaf * m.speck * 0.3) * m.hue) / 360,
    brightness = Math.pow(2, (patch * m.vary + leaf * m.speck) * 0.45);
  for (const c of [base, tip]) c.offsetHSL(hue, 0, 0).multiplyScalar(brightness);
};
/** 深浅成片，一片多大 */
const PATCH = 0.55;

/** 勺子形的宽叶：根部细，肩膀圆 */
function spoonLeaf(
  length: number,
  halfWidth: number,
  rise: number,
  curl: number,
  sweep: number,
  root: T.Color,
  tip: T.Color,
  /** 沿长分几节，远处少几节 */ rows: number,
) {
  const positions = [0, 0, 0],
    colors = [root.r, root.g, root.b],
    indices: number[] = [];
  const c = new T.Color();
  for (let row = 1; row < rows; row++) {
    const t = row / rows;
    const profile =
      t < 0.62 ? Math.pow(t / 0.62, 0.65) : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.62) / 0.38, 2)));
    for (const across of [-1, 0, 1]) {
      positions.push(
        length * t,
        rise * t + curl * Math.sin(Math.PI * t) + across * across * length * 0.035 * profile,
        across * halfWidth * profile * (1 + across * 0.045) + sweep * t * t,
      );
      c.copy(root).lerp(tip, T.MathUtils.smoothstep(t, 0, 1) * (1 - 0.06 * across * across));
      colors.push(c.r, c.g, c.b);
    }
  }
  const end = positions.length / 3;
  positions.push(length, rise, sweep);
  colors.push(tip.r, tip.g, tip.b);
  indices.push(0, 2, 1, 0, 3, 2);
  for (let row = 0; row < rows - 2; row++) {
    for (let col = 0; col < 2; col++) {
      const a = 1 + row * 3 + col,
        b = a + 3;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  indices.push(end - 3, end - 2, end, end - 2, end - 1, end);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** 最细那一级，一片叶子沿长分几节 */
export const FINE = 10;
/** 最近几丛的叶子怎么互相躲开的 */
const picked = new Map<string, number[]>();
/** 一簇簇叶子叠成一团，枝条藏在里面。叶子、枝条分开给，每片叶子记着自己属于哪一簇 */
export function moundParts(m: Mound, rows = FINE) {
  const { twigs, foliage } = sprouted(m, rows),
    key = JSON.stringify(m);
  let picks = picked.get(key);
  if (picks) replay(foliage, m.apart, picks);
  else {
    const fine = rows === FINE ? undefined : sprouted(m, FINE);
    picks = separateLeaves((fine ?? { foliage }).foliage, m.apart);
    if (fine) {
      for (const { geometry } of [...fine.twigs, ...fine.foliage]) geometry.dispose();
      replay(foliage, m.apart, picks);
    }
    if (picked.size > 40) picked.clear();
    picked.set(key, picks);
  }
  return { twigs, foliage };
}
/** 一段枝条，四节，每节一圈五个点。end 是它梢头的那一簇叶子长在哪，主干没有 */
export type Twig = { geometry: T.BufferGeometry; end?: T.Vector3 };
/** 叶子还没互相躲开的样子 */
function sprouted(m: Mound, rows: number) {
  const twigs: Twig[] = [];
  const foliage: Leaf[] = [];
  const main = new T.Color(m.main),
    light = new T.Color(m.light),
    dark = new T.Color(m.deep);
  const lift = 0.3 * m.stem;
  const up = new T.Vector3(0, 1, 0),
    orientation = new T.Quaternion();
  const tiers = [
    { count: 5, radius: 0.34, height: 0.24, up: 0.72 },
    { count: 8, radius: 0.4, height: 0.43, up: 0.82 },
    { count: 7, radius: 0.29, height: 0.63, up: 0.92 },
    { count: 3, radius: 0.1, height: 0.76, up: 0.98 },
  ];
  function branch(from: T.Vector3, to: T.Vector3, thickness: number, bears = true) {
    const middle = from.clone().lerp(to, 0.48);
    middle.y += 0.045;
    const g = new T.TubeGeometry(new T.QuadraticBezierCurve3(from, middle, to), 4, thickness, 4, false);
    const colors = new Float32Array(g.attributes.position.count * 3);
    const color = dark.clone().lerp(main, 0.25);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    g.deleteAttribute("uv");
    twigs.push({ geometry: g, end: bears ? to : undefined });
  }
  branch(new T.Vector3(0, 0.004, 0), new T.Vector3(0, lift + 0.68, 0), 0.017, false);
  tiers.forEach((tier, layer) => {
    const count = Math.max(2, Math.round(tier.count * m.full));
    for (let i = 0; i < count; i++) {
      const r = (salt: number) => hash(layer * 100 + i, salt, m.seed);
      const yaw = (i / count) * Math.PI * 2 + layer * 2.4 + (r(0) - 0.5) * 0.36;
      const lobe = Math.sin(yaw * 3 + 0.6) * 0.11;
      const radius = tier.radius * m.spread * (0.88 + r(1) * 0.22 + lobe);
      const at = new T.Vector3(
        Math.cos(yaw) * radius,
        lift + tier.height + (r(2) - 0.5) * 0.08 + lobe * 0.22,
        Math.sin(yaw) * radius * 0.92,
      );
      branch(new T.Vector3(0, lift + tier.height * 0.64, 0), at, 0.006);
      const side = Math.sqrt(1 - tier.up * tier.up);
      orientation.setFromUnitVectors(up, new T.Vector3(Math.cos(yaw) * side, tier.up, Math.sin(yaw) * side));
      const leafCount = r(3) > 0.3 ? 5 : 4;
      for (let j = 0; j < leafCount; j++) {
        const n = (salt: number) => hash(layer * 1000 + i * 8 + j, salt, m.seed);
        const length = (0.245 + n(4) * 0.09) * m.leaf * (layer === 3 ? 0.87 : 1);
        const tone = layer / 3;
        const base = dark.clone().lerp(main, 0.48 + tone * 0.42);
        const tip = main.clone().lerp(light, 0.18 + tone * 0.61);
        dyed(base, tip, at, layer * 1000 + i * 8 + j, m);
        const g = spoonLeaf(
          length,
          length * (0.43 + n(6) * 0.09) * m.plump,
          length * (0.06 + n(7) * 0.15),
          length * (0.09 + n(8) * 0.06),
          length * (n(9) - 0.5) * 0.18,
          base,
          tip,
          rows,
        );
        const heading = (j / leafCount) * Math.PI * 2 + yaw + r(10) * 2 + (n(10) - 0.5) * 0.3;
        const leafOrientation = orientation
          .clone()
          .multiply(new T.Quaternion().setFromAxisAngle(up, heading));
        g.applyQuaternion(leafOrientation).translate(at.x, at.y, at.z);
        foliage.push({ geometry: g, root: at, orientation: leafOrientation });
      }
    }
  });
  return { twigs, foliage };
}
