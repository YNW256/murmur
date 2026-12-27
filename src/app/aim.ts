import * as T from "three";
import { PLOT } from "../engine/plot";
import { land, stage } from "./world";

const ray = new T.Raycaster(),
  plane = new T.Plane(new T.Vector3(0, 1, 0), 0),
  hit = new T.Vector3();
const aimed = (x: number, y: number) => {
  const r = stage.box;
  ray.setFromCamera(
    new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2),
    stage.camera,
  );
  return ray.ray;
};
/** 屏幕这一点压着地上的哪里。指着天、或者离地块太远就没有 */
export const groundAt = (x: number, y: number) => {
  if (aimed(x, y).direction.y > -0.015) return undefined;
  plane.constant = 0;
  /* 有坡：先按平地算，再照那一点的高低多试几次，就落到坡面上了 */
  for (let i = 0; i < 6; i++) {
    if (!ray.ray.intersectPlane(plane, hit)) return undefined;
    if (!land.wide) break;
    plane.constant = -land.height(hit.x, hit.z);
  }
  const far = land.wide
    ? Math.hypot(hit.x, hit.z) - land.wide.reach + 1
    : Math.max(Math.abs(hit.x) - PLOT.width / 2, Math.abs(hit.z) - PLOT.depth / 2) - 0.6;
  return far > 0 ? undefined : { x: hit.x, z: hit.z };
};
/** 抓住一件东西的哪一点，拖的时候在哪个面上走 */
export type Grip = T.Plane;
/**
 * 按在屋顶、树冠上时，光标后面是天，不压着地。所以不问地，问“按到的那一点”：
 * 过那一点放一张平的面，光标在面上走多远，东西就挪多远。看得太平、甚至往上看时，把面朝镜头掀起来一点，
 * 不然光标动一丁点，东西就飞出去老远
 */
export const gripAt = (x: number, y: number, at: T.Vector3): Grip => {
  const { direction: d } = aimed(x, y),
    back = new T.Vector3(-d.x, 0, -d.z).normalize(),
    up = new T.Vector3(0, 1, 0);
  for (let k = 0; ; k += 0.08) {
    const n = up.clone().addScaledVector(back, k).normalize();
    if (-d.dot(n) >= 0.34 || k > 6) return new T.Plane().setFromNormalAndCoplanarPoint(n, at);
  }
};
/** 光标在那张面上的哪里，只要左右前后 */
export const dragTo = (x: number, y: number, grip: Grip) => {
  if (!aimed(x, y).intersectPlane(grip, hit)) return undefined;
  if (land.wide && Math.hypot(hit.x, hit.z) > land.wide.reach - 1) return undefined;
  return { x: hit.x, z: hit.z };
};
/** 左右占 rx、前后占 rz 米的一件东西，最靠边能放在哪：四个角都要踩在草上 */
export const inland = (p: { x: number; z: number }, rx: number, rz: number) => {
  if (land.wide) return p;
  const w = Math.max(0, PLOT.width / 2 - rx - 0.06),
    d = Math.max(0, PLOT.depth / 2 - rz - 0.06);
  return { x: Math.min(w, Math.max(-w, p.x)), z: Math.min(d, Math.max(-d, p.z)) };
};
