import * as T from "three";
import type { Around, Life } from "./life";
import type { Unit } from "./sway";

const RAY = new T.Ray(),
  A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** 火：让着手、让着球，溅火星，照在地上的光跟着晃 */
export class Fire {
  /** 场上的火苗 */ list: Unit[] = [];
  /** 让球压着的火苗 */ private under = new Set<Unit>();
  constructor(private life: Life) {}
  /** 火苗：手靠近就往旁边让、矮下去；球带起的风一扫，跟着倒过去；穿过火堆，溅起火星 */
  lick(
    u: Unit,
    ball: ReturnType<Around["ball"]>,
    much: number,
    wx: number,
    wz: number,
    dt: number,
    near: (v: number) => number,
  ) {
    if (!this.life.sees(u.x, u.y + u.room * 0.5, u.z, u.room)) return;
    const h = u.room,
      g = this.life.gust(u.x, u.z),
      { finger } = this.life.hand,
      { camera, box } = this.life.o.stage;
    let [x, z, q] = [wx * g * 1.3, wz * g * 1.3, 0];
    if (finger.on && much > 0) {
      this.life.hand.aim(finger.x, finger.y, A);
      RAY.set(camera.position, A);
      B.set(u.x, u.y + h * 0.45, u.z);
      const far = B.distanceTo(camera.position),
        hand = clamp(far / 2.1, 0.85, 2.4);
      RAY.closestPointToPoint(B, C);
      B.sub(C);
      const d = B.length(),
        k = clamp(1 - d / (0.13 * hand + h * 0.55)) ** 0.8;
      if (k > 0) {
        const e = camera.matrixWorld.elements,
          /* 正对着火心时，往手去的那边倒 */
          l = Math.hypot(B.x, B.z),
          side = l > 0.02 ? 1 : l / 0.02,
          run = clamp((finger.x - finger.px) / Math.max(1, box.height * 0.03), -1, 1);
        x += ((B.x / (l || 1)) * side * 0.62 + e[0] * run * 0.35) * k * much;
        z += ((B.z / (l || 1)) * side * 0.62 + e[2] * run * 0.35) * k * much;
        q = 0.42 * k * k * Math.min(1.3, much);
        const go =
          ((Math.hypot(finger.x - finger.px, finger.y - finger.py) / box.height) * far) / Math.max(dt, 0.004);
        if (go > 1.8 && k > 0.35 && u.cool <= this.life.time) {
          u.cool = this.life.time + 0.3;
          this.spit(u, Math.min(3, Math.round(go * 0.6)), e[0] * run * 0.5, e[2] * run * 0.5);
        }
      }
    }
    if (ball && much > 0) {
      const dx = ball.x - u.x,
        dz = ball.z - u.z,
        d = Math.hypot(dx, dz),
        go = Math.hypot(ball.vx, ball.vz),
        k = clamp(1 - (d - ball.r) / 0.42) * clamp(1.6 - (ball.y - u.y) / (h + ball.r));
      if (k > 0) {
        x += clamp(ball.vx * 0.32, -0.8, 0.8) * k * much;
        z += clamp(ball.vz * 0.32, -0.8, 0.8) * k * much;
        if (d < ball.r + 0.1) {
          q = Math.max(q, 0.5 * clamp(1 - (d - 0.08) / (ball.r + 0.02)));
          x -= (dx / (d || 1)) * 0.3 * k;
          z -= (dz / (d || 1)) * 0.3 * k;
        }
        /* 球一上石圈，火星从四边挤出来几点；球一走，火苗窜回来，又带起几点 */
        const pressed = d < ball.r + (this.under.has(u) ? 0.24 : 0.17) && ball.y - u.y > ball.r;
        if (pressed !== this.under.has(u)) {
          if (pressed) this.under.add(u);
          else this.under.delete(u);
          this.spit(
            u,
            d < ball.r + 0.05 ? 6 : 4,
            (pressed ? -0.6 : 0.2) * ball.vx,
            (pressed ? -0.6 : 0.2) * ball.vz,
          );
          u.cool = this.life.time + 0.2;
        }
        if (go > 0.35 && d < ball.r + 0.16 && u.cool <= this.life.time) {
          u.cool = this.life.time + 0.11;
          this.spit(u, Math.round(2 + Math.min(5, go * 2.4)), ball.vx * 0.35, ball.vz * 0.35);
        }
      } else this.under.delete(u);
    }
    this.life.sway.lean(u, near(x), near(z));
    this.life.sway.press(u, near(q));
  }
  /** 溅起 n 点火星 */
  spit(u: Unit, n: number, x: number, z: number) {
    const r = this.life.luck;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283,
        q = r.of(0.15, 0.5);
      this.life.sparks.add(
        u.x + Math.cos(a) * 0.07,
        u.y + u.room * r.of(0.1, 0.5),
        u.z + Math.sin(a) * 0.07,
        Math.cos(a) * q + x,
        r.of(0.5, 1.5),
        Math.sin(a) * q + z,
        r.of(0.5, 1.15),
        i * 0.018,
      );
    }
  }
  /** 这盏灯要是火：火苗歪了、矮了，照在地上的光也跟着挪、跟着暗。没动就没有 */
  glow(l: { x: number; z: number; flame?: boolean }): { x: number; z: number; k: number } | undefined {
    if (!l.flame) return undefined;
    const u = this.list.find((f) => Math.hypot(f.x - l.x, f.z - l.z) < 0.12);
    if (!u || !(u.dx || u.dz || u.q)) return undefined;
    return { x: u.dx * u.room * 0.45, z: u.dz * u.room * 0.45, k: 1 - 0.55 * clamp(u.q, -0.4, 0.8) };
  }
}
