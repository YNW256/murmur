import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { PlantSet } from "../params";
import { hash } from "../random";
import { petalGeometry as blade } from "./petal";

function pigment(
  g: T.BufferGeometry,
  base: T.ColorRepresentation,
  tip: T.ColorRepresentation = base,
  strength = 0.8,
) {
  g.computeBoundingBox();
  const b = new T.Color(base),
    bright = new T.Color(tip),
    color = new T.Color();
  const p = g.attributes.position,
    colors: number[] = [];
  const max = Math.max(0.001, g.boundingBox!.max.x);
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, Math.min(1, p.getX(i) / max));
    color.copy(b).lerp(bright, Math.min(1, t * t * (3 - 2 * t) * strength));
    colors.push(color.r, color.g, color.b);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.deleteAttribute("uv");
  return g;
}
function merge(parts: T.BufferGeometry[]) {
  const result = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  result.computeBoundingBox();
  result.computeBoundingSphere();
  return result;
}

/** 远看的那一份，一片叶子、一瓣花分几段 */
const FEW = 4;
/** 一朵花：弯一点的茎、五片基部长叶、五瓣花。rough 是远看用的，面少七成，轮廓一样 */
export function flowerGeometry(s: PlantSet, kind: "white" | "pink" | "yellow", rough = false) {
  const parts: T.BufferGeometry[] = [];
  const salt = { white: 17, pink: 29, yellow: 47 }[kind];
  const r = (i: number) => hash(i, salt, s.seed);
  const stem = new T.CubicBezierCurve3(
    new T.Vector3(),
    new T.Vector3(-0.045, 0.3, 0.01),
    new T.Vector3(0.12, 0.68, 0.01),
    new T.Vector3(0.1, 1, -0.04),
  );
  parts.push(pigment(new T.TubeGeometry(stem, rough ? 3 : 7, 0.011, rough ? 3 : 5, false), s.leaf));
  for (let i = 0; i < 5; i++) {
    const y = s.leafBaseHeight * (0.3 + i * 0.175);
    const variation = (r(i) - 0.5) * s.leafVariation;
    const length = 0.43 * (1 + variation * 0.7);
    const age = (i / 4) * 0.16;
    const base = new T.Color(s.leaf).lerp(new T.Color(s.leafLight), age);
    const leaf = pigment(
      blade(
        length,
        length * (0.27 + variation * 0.1),
        0.15 + i * 0.018 + variation * 0.2,
        0.04 + r(i + 6) * 0.035,
        variation * 0.16,
        (r(i + 12) - 0.5) * s.leafVariation * 0.06,
        0.8,
        rough ? FEW : undefined,
      ),
      base,
      s.leafLight,
      s.leafGradient,
    );
    leaf
      .scale(s.leafSize, s.leafSize, s.leafSize)
      .rotateY(i * 2.4 + 0.45 + variation * 0.8)
      .translate(...stem.getPoint(y).toArray());
    parts.push(leaf);
  }
  const headStart = parts.length;
  const headRotation = new T.Quaternion().setFromEuler(new T.Euler(0.1, 0.2, -0.16));
  const head = new T.Matrix4().compose(
    stem.getPoint(1),
    headRotation,
    new T.Vector3().setScalar(s.flowerSize),
  );
  const petalBase = new T.Color(s[kind]).lerp(new T.Color(s.yellow), 0.08);
  const petalTip = new T.Color(s[kind]).lerp(new T.Color("#fff9e9"), 0.18);
  for (let i = 0; i < 5; i++) {
    const petal = pigment(
      blade(
        0.27,
        0.12 * s.petalWidth,
        s.petalCup * 0.19,
        0.012,
        (r(i + 21) - 0.5) * 0.016,
        0,
        0.5,
        rough ? FEW : undefined,
      ),
      petalBase,
      petalTip,
    );
    petal
      .scale(1 + Math.sin(i * 2.7) * 0.055, 1, 1)
      .translate(0.024, 0, 0)
      .rotateY((i * Math.PI * 2) / 5)
      .applyMatrix4(head);
    parts.push(petal);
  }
  const centre = pigment(
    new T.SphereGeometry(0.067, rough ? 6 : 10, rough ? 3 : 6).scale(1, 0.36, 1),
    s.yellow,
  );
  centre.translate(0, 0.014, 0).applyMatrix4(head);
  parts.push(centre);
  /* 记下哪些点属于花头：它会微微转向镜头，茎不动 */
  parts.forEach((part, i) =>
    part.setAttribute(
      "aHead",
      new T.Float32BufferAttribute(
        new Float32Array(part.attributes.position.count).fill(i >= headStart ? 1 : 0),
        1,
      ),
    ),
  );
  return {
    geometry: merge(parts),
    head: { pivot: stem.getPoint(1), normal: new T.Vector3(0, 1, 0).applyQuaternion(headRotation) },
  };
}

/** 一丛圆叶小草：外面的叶子躺平，里面的嫩叶抬起来 */
export function foliageGeometry(s: PlantSet, rough = false) {
  const parts: T.BufferGeometry[] = [];
  for (let i = 0; i < 11; i++) {
    const r = (salt: number) => hash(i, salt, s.seed);
    const young = i / 10,
      variation = (r(61) - 0.5) * s.leafVariation;
    const length = (0.7 - young * 0.22) * (1 + variation * 0.5);
    const leaf = pigment(
      blade(
        length,
        length * (0.3 + variation * 0.08),
        0.16 + young * 0.37 + variation * 0.13,
        0.055,
        variation * 0.2,
        (r(62) - 0.5) * s.leafVariation * 0.07,
        0.72,
        rough ? FEW : undefined,
      ),
      new T.Color(s.leaf).lerp(new T.Color(s.leafLight), young * 0.22),
      s.leafLight,
      s.leafGradient,
    );
    leaf.rotateY(i * 2.4 + variation * 0.7).translate(0, 0.025 + young * 0.07, 0);
    parts.push(leaf);
  }
  return merge(parts);
}
