import * as T from "three";
import { shared } from "../material/shared";
import type { Stage } from "../stage";

/** 着色器里分远近要用的几样。草坡的草画两遍（once.ts），前后隔着一帧，两遍得照着同一刻算，不然交界处会漏掉几片 */
export const sightUniforms = () => ({
  /** xy 从多远到多远，草从逐像素打光换成一片只打一次；zw 手在哪 */ uMeadowClose: {
    value: new T.Vector4(1e9, 1e9, 1e9, 1e9),
  },
  uMeadowLod: { value: new T.Vector4(5.2, 12, 23, 0) },
  uMeadowEye: { value: new T.Vector3() },
  /** xy 球在哪，z 有没有球 */ uMeadowBall: { value: new T.Vector3() },
  uMeadowThick: { value: 1 },
});
export type SightUniforms = ReturnType<typeof sightUniforms>;
const KEYS = ["uMeadowClose", "uMeadowLod", "uMeadowEye", "uMeadowBall"] as const;
export const copySight = (to: SightUniforms, from: SightUniforms) => {
  for (const k of KEYS) (to[k].value as T.Vector4).copy(from[k].value as T.Vector4);
  to.uMeadowThick.value = from.uMeadowThick.value;
};
/** 镜头这一刻转了多少、挪了多少。替下一帧挑格子的时候要多挑一圈：照这一帧动得多快，猜下一帧还会动这么多 */
export class Glance {
  private way = new T.Quaternion();
  private at = new T.Vector3();
  private lens = new T.Matrix4();
  /** 还能多转多少（弧度）、多挪几米，草也不会缺 */ turn = 0;
  move = 0;
  /** 照着 cam 挑了一回。last 是上一帧的镜头，还连着动就多留一圈 */
  take(cam: T.PerspectiveCamera, last?: Glance) {
    const [turn, move] = last ? last.gap(cam) : [0, 0];
    this.way.copy(cam.quaternion);
    this.at.copy(cam.position);
    this.lens.copy(cam.projectionMatrix);
    this.turn = Math.min(0.14, turn * 1.6);
    this.move = Math.min(0.8, move * 1.6);
  }
  /** 到 cam 转了多少、挪了多少 */
  private gap(cam: T.PerspectiveCamera): [number, number] {
    /* 几乎没转的时候，点积的误差开完方有万分之几 */
    const turn = this.way.angleTo(cam.quaternion);
    return [turn < 1e-3 ? 0 : turn, this.at.distanceTo(cam.position)];
  }
  /** 镜头到了 cam，当时挑的还够用 */
  fits(cam: T.PerspectiveCamera) {
    if (!this.lens.equals(cam.projectionMatrix)) return false;
    const [turn, move] = this.gap(cam);
    return turn <= this.turn && move <= this.move;
  }
}
/** 光和颜色这一刻是什么样，记成一排数。隔一帧差得多了（换景、跳时辰），提前备好的那份就不能用 */
export const lightNow = ({ sun, sky, renderer }: Stage, to: number[]) => {
  let k = 0;
  const put = (v: number, w = 1) => (to[k++] = v * w),
    all = (v: T.Color | T.Vector2 | T.Vector3 | T.Vector4, w = 1) => {
      for (const n of v.toArray()) put(n, w);
    },
    u = shared;
  all(sun.color, sun.intensity);
  all(sky.color, sky.intensity);
  all(sky.groundColor, sky.intensity);
  put(sun.position.x / (sun.position.length() || 1));
  put(sun.position.z / (sun.position.length() || 1));
  put(renderer.toneMappingExposure);
  for (const c of [u.uSkyTop, u.uSkyMid, u.uSkyLow, u.uMoodBright, u.uMistInk]) all(c.value);
  for (const c of [u.uMood, u.uMoodDark, u.uShadeInk, u.uMeadowSize]) all(c.value);
  for (const c of u.uMeadowInk.value) all(c, 4);
  for (const c of [u.uMeadowMass, u.uMeld, u.uGrade, u.uDusk]) all(c.value);
  for (const c of [u.uMist, u.uSeason, u.uWet, u.uLampK, u.uCloudAt, u.uTreeAt, u.uFootAt]) put(c.value.x);
  for (const c of [u.uSeason, u.uPaintAt, u.uRules]) put(c.value.y);
  for (const c of [u.uCloudAt, u.uTreeAt, u.uRules]) put(c.value.z);
  for (const c of [u.uAir, u.uRim, u.uGlowInk, u.uMeadowLod]) put(c.value.w);
  put(u.uRoots.value);
  put(u.uThingDark.value);
  to.length = k;
};
/** 差得看得出来了 */
export const lightJumped = (a: number[], b: number[]) =>
  a.length !== b.length || a.some((v, i) => Math.abs(v - b[i]) > 0.03 * Math.max(1, Math.abs(v)));
