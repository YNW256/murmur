/** 镜头绕着转的时候，挡在跟前的树先缩回土里，转过去了再长出来。不然满屏都是一棵树的里面 */
import * as T from "three";

const V = new T.Vector3(),
  W = new T.Vector3();
/**
 * 挡着没有。eye 是镜头，aim 是正看着的那一点，crown 是罩住树冠的球。
 * now 是它已经让开了：要离得更远一点才回来，免得在边上一伸一缩
 */
export const inWay = (eye: T.Vector3, aim: T.Vector3, crown: T.Sphere, now: boolean) => {
  const { center: c, radius: r } = crown,
    far = eye.distanceTo(c),
    k = now ? 1.18 : 1;
  if (far > 9) return false;
  /* 看的就是这棵：凑近看叶子没关系，真钻进去了才让 */
  if (Math.hypot(aim.x - c.x, aim.z - c.z) < r * 0.9) return far < r * 0.8 * k;
  if (far < (r * 1.6 + 0.1) * k) return true;
  /* 站在镜头和看的地方中间，又大到能遮住小半个画面。越靠中间，越小的也算 */
  V.copy(aim).sub(eye);
  const length = V.length(),
    t = W.copy(c).sub(eye).dot(V.normalize());
  if (t < 0 || t > length * 0.8) return false;
  const wide = r / t,
    off = W.addScaledVector(V, -t).length() / r / k;
  return (wide > 0.26 / k && off < 0.85) || (wide > 0.19 / k && off < 0.6);
};
