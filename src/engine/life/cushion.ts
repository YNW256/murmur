import * as T from "three";
import type { Block } from "../things/types";
import type { Cloths, Sheet } from "./cloth";
import type { Sway, Unit } from "./sway";

const C = new T.Vector3(),
  D = new T.Vector3(),
  F = new T.Vector3(),
  clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** 一堆火：火苗、石圈多大、球从哪几个方向滚得出去（弧度，0 朝 +z），这一次挑了哪一边，卡住多久了 */
type Hearth = { u: Unit; ring: number; ways?: number[]; r?: number; way?: number; stuck: number };
const /** 送球出去多快，米每秒；使多大劲，米每二次方秒 */ OFF = 0.5,
  SHOVE = 3.4,
  smooth = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  /** 转过去差多少，-π 到 π */ turnTo = (a: number, b: number) =>
    Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** 球这一小步碰着了什么软的 */
export type Touched = {
  /** 托着它：吊床兜着、压在伞盖上 */ held: boolean;
  /** 是蘑菇：这一下弹得多猛，米每秒 */ bounce: number;
  /** 压在火上，正往外送：再慢也不能当成停了 */ urged: boolean;
};
/**
 * 球碰上软的东西。硬的东西撞上就弹开（touch/play.ts 的 bump），软的不一样：先陷进去，
 * 陷得越深顶得越狠，再被送回来。布凹下去、伞盖压扁，都是照着球这一刻陷了多深来的，所以永远贴着。
 */
export class Cushion {
  private sheets: Sheet[] = [];
  private caps: Unit[] = [];
  private tips: Unit[] = [];
  private fires: Hearth[] = [];
  /** 场上硬的东西，由 touch/play.ts 给：火要把球往没挡着的那边送 */ solids: Block[] = [];
  /** 球挨着的那几块布 */ private on = new Set<Sheet>();
  constructor(
    private cloths: Cloths,
    private sway: Sway,
  ) {}
  /** 场上换了东西 */
  settle() {
    this.sheets = this.cloths.all.filter((s) => s.how.firm);
    this.caps = [...this.sway.units.values()].filter((u) => u.kind === "cap");
    this.tips = [...this.sway.units.values()].filter((u) => u.kind === "tip");
    this.fires = [...this.sway.units.values()]
      .filter((u) => u.kind === "flame")
      .map((u) => {
        const ring = this.solids.find((b) => b.t === "slab" && Math.hypot(b.x - u.x, b.z - u.z) < 0.05);
        return { u, ring: ring?.t === "slab" ? Math.max(ring.rx, ring.rz) : u.half.x + 0.12, stuck: 0 };
      });
    for (const s of this.on) if (!this.sheets.includes(s)) this.on.delete(s);
  }
  /** 附近有没有软的。有的话这一帧要多分几步走 */
  near(p: T.Vector3, r: number, far: number) {
    const reach = r + far + 0.05;
    return (
      this.on.size > 0 ||
      this.sheets.some((s) => p.distanceTo(s.ball.center) < s.ball.radius + reach) ||
      this.caps.some((u) => p.distanceTo(u.mid) < u.half.length() + reach) ||
      this.fires.some(({ u, ring }) => Math.hypot(p.x - u.x, p.z - u.z) < ring + reach) ||
      this.tips.some((u) => p.distanceTo(u.mid) < u.room + 0.2 + reach)
    );
  }
  /** 球拿走了：布都弹回来 */
  gone() {
    for (const s of this.on) this.off(s);
  }
  private off(s: Sheet) {
    s.side = 0;
    s.body = undefined;
    if (s.hang) {
      s.hang.ridden = false;
      this.sway.wake(s.hang);
    }
    this.on.delete(s);
    if (s.d) this.cloths.wake(s);
  }
  /** 球在里头停稳了：兜着它的床也停下 */
  cradle() {
    for (const { hang } of this.on)
      if (hang) {
        hang.vx = hang.vz = 0;
        this.sway.wake(hang);
      }
  }
  /** 走一小步：照着陷进去多深，改 p 和 v。grip 是手里拿着球 */
  step(p: T.Vector3, v: T.Vector3, r: number, h: number, grip: boolean): Touched {
    const out: Touched = { held: false, bounce: 0, urged: false };
    for (const s of this.sheets) this.lean(s, p, v, r, h, grip, out);
    for (const u of this.caps) this.dome(u, p, v, r, h, grip, out);
    for (const u of this.tips) this.plank(u, p, v, r, h, grip, out);
    if (!grip) for (const f of this.fires) out.urged = this.hearth(f, p, v, r, h) || out.urged;
    else for (const f of this.fires) f.way = undefined;
    return out;
  }
  /** 球是不是压在火上：离得多近、多低，0 到 1 */
  private over({ u, ring }: Hearth, x: number, y: number, z: number, r: number) {
    const d = Math.hypot(x - u.x, z - u.z);
    return clamp((ring + r * 0.72 - d) / (r * 0.3)) * clamp((u.y + ring * 0.36 + r * 1.7 - y) / (r * 0.5));
  }
  /** 火生到球底下来了：停着的球也该让开 */
  scorched(b: { x: number; y: number; z: number; r: number }) {
    return this.fires.some((f) => this.over(f, b.x, b.y, b.z, b.r) > 0);
  }
  /** 从火堆往外，哪几个方向球滚得出去：旁边坐人的圆木、墙、树都要绕开 */
  private waysOut({ u, ring }: Hearth, r: number) {
    const room = Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2 - Math.PI;
        let least = 1;
        for (let d = ring; d < ring + r * 3; d += r * 0.4) {
          const [x, z] = [u.x + Math.sin(a) * d, u.z + Math.cos(a) * d];
          for (const b of this.solids) {
            const wide = b.t === "slab" ? Math.max(b.rx, b.rz) : b.r;
            if (Math.hypot(b.x - u.x, b.z - u.z) < 0.05) continue;
            least = Math.min(least, Math.hypot(b.x - x, b.z - z) - wide - r);
          }
        }
        return { a, least };
      }),
      most = Math.max(...room.map((q) => q.least));
    /* 四面都堵着的，挑最宽的那一处 */
    return room.filter((q) => q.least >= Math.min(0.02, most - 1e-6)).map((q) => q.a);
  }
  /**
   * 球压在火上：火不让它待着。慢慢滚过来的、直接搁上去的，都匀匀地送到石圈外面，从没挡着的那边下去；
   * 冲得快的照样从火里滚过去，只往外偏一点。
   * 送的时候是往一个速度上靠，不是一直加劲，所以不会越滚越快飞出去，也不会来回抖
   */
  private hearth(f: Hearth, p: T.Vector3, v: T.Vector3, r: number, h: number) {
    const k = this.over(f, p.x, p.y, p.z, r);
    if (k <= 0) {
      f.way = undefined;
      f.stuck = 0;
      return false;
    }
    const { u } = f,
      [dx, dz] = [p.x - u.x, p.z - u.z],
      d = Math.hypot(dx, dz),
      go = Math.hypot(v.x, v.z);
    /* 让圆木、石头夹住了，推不动就算了，不跟它较劲 */
    f.stuck = go < 0.06 ? f.stuck + h : 0;
    if (f.stuck > 0.9) return false;
    if (!f.ways || f.r !== r) [f.ways, f.r] = [this.waysOut(f, r), r];
    /* 正好在火心上，就顺着它本来滚的方向 */
    const a = d > 0.02 ? Math.atan2(dx, dz) : go > 0.02 ? Math.atan2(v.x, v.z) : (f.way ?? f.ways[0]);
    /* 往哪边送，看它再滚一小会儿会到哪：冲过了火心的接着往前，还没冲进来的退回去。慢下来以后就不再改主意 */
    if (f.way === undefined || go > 0.8) {
      const to = Math.atan2(dx + v.x * 0.25, dz + v.z * 0.25);
      f.way = f.ways.reduce((m, w) => (Math.abs(turnTo(to, w)) < Math.abs(turnTo(to, m)) ? w : m), f.ways[0]);
    }
    const [ox, oz] = [Math.sin(a), Math.cos(a)],
      turn = turnTo(a, f.way),
      off = clamp(Math.abs(turn) / 0.6),
      /* 对着口子才往外送；没对着，先在石圈里头绕过去，不往旁边的圆木上顶 */
      out = 1 - off + off * clamp((f.ring * 0.72 - d) / (f.ring * 0.3), -0.8, 0.3),
      side = Math.sign(turn) * clamp(Math.abs(turn) / 0.4),
      slow = 1 - smooth(0.8, 1.5, go),
      ax = ((ox * out + oz * side) * OFF - v.x) * 8,
      az = ((oz * out - ox * side) * OFF - v.z) * 8,
      l = Math.hypot(ax, az),
      ease = (l > SHOVE ? SHOVE / l : 1) * k * slow * h,
      /* 冲过去的 */ past = clamp(1 - d / (u.half.x + r * 0.7)) * 4,
      fast = SHOVE * Math.min(1, past) * k * (1 - slow) * h;
    v.x += ax * ease + ox * fast;
    v.z += az * ease + oz * fast;
    return true;
  }
  private lean(s: Sheet, p: T.Vector3, v: T.Vector3, r: number, h: number, grip: boolean, out: Touched) {
    if (p.distanceTo(s.ball.center) > s.ball.radius + r * 1.6) {
      if (this.on.has(s)) this.off(s);
      s.past = false;
      return;
    }
    const c = s.local(p, C),
      spot = s.nearest(c),
      R = r / s.size,
      along = D.copy(c).sub(spot.at).dot(spot.face),
      off = Math.sqrt(Math.max(0, D.lengthSq() - along * along)),
      far = D.length();
    if (s.past) {
      if (far > R * 1.25) s.past = false;
      else return;
    }
    if (!s.side) {
      if (far > R * 1.12) return;
      s.side = along < 0 ? -1 : 1;
      this.on.add(s);
    }
    const { side } = s,
      firm = s.how.firm ?? 0,
      give = Math.max(0.3, s.give),
      pen = off < R ? Math.sqrt(R * R - off * off) - side * along : -1;
    if (pen < -R * 0.3 || off > R * 1.2) return this.off(s);
    const u = s.hang,
      across = u && s.spot(spot.u, 0.9).at.sub(s.spot(spot.u, 0.1).at).normalize();
    /* 吊床正中间朝正上：布上有皱，照着皱纹的朝向顶，球会歪在一边停下 */
    if (across) spot.face.addScaledVector(across, -s.spot(spot.u, 0.5).face.dot(across)).normalize();
    const way = s.world(F.copy(spot.face)).multiplyScalar(side),
      vn = v.dot(way);
    s.body = { at: (s.body?.at ?? new T.Vector3()).copy(c), r: R * 1.05, go: (vn * side) / s.size };
    if (pen <= 0) return;
    this.cloths.wake(s);
    /* 钻过去了：薄衣服从球身上滑下来 */
    if (pen > R * 1.9) {
      this.off(s);
      s.past = true;
      return;
    }
    if (grip) {
      /* 手里拿着球往布上顶：顶进去一截就顶不动了，薄的随便穿 */
      const most = (0.13 * give) / Math.max(0.2, firm) / s.size;
      if (pen > most) p.addScaledVector(way, (pen - most) * s.size);
      return;
    }
    const om = (23 * Math.sqrt(firm)) / Math.sqrt(give),
      /* 靠着绳子、杆子的地方绷得硬 */
      stiff = 1 / Math.max(0.22, spot.free),
      /* 吊床兜着球，绳子一伸一缩吃掉不少劲，不会把球又弹出去 */
      damp = s.hang ? 0.42 : 0.12,
      push = Math.max(0, om * om * stiff * pen * s.size - 2 * damp * om * Math.sqrt(stiff) * vn) * h;
    v.addScaledVector(way, push);
    p.addScaledVector(way, push * h * 0.5);
    /* 蹭着布走，慢慢就停了 */
    const drag = Math.exp(
        -h * ((s.how.perch ? 0.8 : 1.1) + (s.how.perch ? 2 : 3) * Math.exp(-((v.length() / 0.16) ** 2))),
      ),
      vn2 = v.dot(way);
    v.addScaledVector(way, -vn2).multiplyScalar(drag).addScaledVector(way, vn2);
    if (way.y > 0.4) out.held = true;
    if (!u || !across) return;
    /*
     * 吊床：布比球轻得多，球荡到哪，床就跟到哪。球自己是个摆，床总垂在它正下方，
     * 所以这里直接让床去追球，不各算各的：各算各的会互相推，越荡越高
     */
    const [sn, cs] = [Math.sin(u.yaw), Math.cos(u.yaw)];
    if (side < 0) {
      /* 从底下、从旁边顶上来的：整张床让它顶得荡开 */
      const k = (-(way.x * sn + way.z * cs) * push * 1.6) / Math.max(0.1, u.y - p.y);
      u.vx += k * sn;
      u.vz += k * cs;
      u.ridden = false;
      return this.sway.wake(u);
    }
    s.world(across);
    /* 布裹着球：球在床里往边上滚，两边兜起来的布把它往中间送 */
    const long = clamp((spot.v - 0.5) * 2, -1, 1) * Math.min(1, pen / (R * 0.12)),
      slip =
        v.dot(across) -
        (u.vx * sn + u.vz * cs) * Math.max(0.1, u.y - p.y) * Math.sign(across.x * sn + across.z * cs),
      tuck = (-long * 30 - slip * 17 * Math.min(1, pen / (R * 0.12))) * h;
    v.addScaledVector(across, tuck);
    const aside = (p.x - u.x) * sn + (p.z - u.z) * cs,
      down = Math.max(0.1, u.y - p.y),
      to = clamp(Math.atan2(aside, down), -0.75, 0.75),
      /* 球荡得多快，床就荡多快。只追位置会慢一拍，球从前头的布边里冒出来 */
      lead = ((v.x * sn + v.z * cs) * down + aside * v.y) / (aside * aside + down * down),
      is = u.dx * sn + u.dz * cs,
      next = lead + (to - is) * 25;
    u.ridden = true;
    u.vx = next * sn;
    u.vz = next * cs;
    u.dx = (is + next * h) * sn;
    u.dz = (is + next * h) * cs;
    this.sway.wake(u);
  }
  /** 蘑菇伞：半个鼓鼓的软盖子 */
  private dome(u: Unit, p: T.Vector3, v: T.Vector3, r: number, h: number, grip: boolean, out: Touched) {
    const R = u.own.max.x,
      dome = u.own.max.y,
      dx = p.x - u.x,
      dy = p.y - u.y,
      dz = p.z - u.z,
      flat = Math.hypot(dx, dz);
    if (flat > R + r || dy > dome + r || dy < u.own.min.y - r) return;
    const a = R + r,
      b = (dy > 0 ? dome : -u.own.min.y) + r,
      g = Math.sqrt((flat / a) ** 2 + (dy / b) ** 2);
    if (g >= 1 || g < 1e-3) return;
    F.set(dx / (a * a), dy / (b * b), dz / (a * a)).multiplyScalar(1 / g);
    const steep = F.length(),
      pen = (1 - g) / steep;
    F.divideScalar(steep);
    const vn = v.dot(F),
      give = Math.max(0.3, u.give);
    if (grip) {
      p.addScaledVector(F, pen);
      if (vn < -0.05) this.sway.kick(u, F.x * vn * h * 26, F.z * vn * h * 26);
      return;
    }
    const top = F.y > 0.35,
      om = (top ? 50 : 38) / Math.sqrt(give),
      most = dome * 0.5,
      stiff = pen > most ? 1 + (pen / most - 1) * 6 : 1,
      push = Math.max(0, om * om * stiff * pen - 2 * (top ? 0.012 : 0.13) * om * vn) * h;
    v.addScaledVector(F, push);
    p.addScaledVector(F, push * h * 0.5);
    /* 压扁多少，就看球陷了多深；球走了自己弹回来 */
    const q = clamp((top ? pen : pen * 0.35) / dome, 0, 0.55);
    if (q > u.q) {
      u.q = q;
      u.vq = Math.max(0, -vn) / dome;
    }
    /* 压在哪边往哪边歪；从旁边撞的往另一边倒 */
    if (top) this.sway.kick(u, (dx / R) * push * 1.5, (dz / R) * push * 1.5);
    else this.sway.kick(u, -F.x * push * 2.4, -F.z * push * 2.4);
    if (top) out.bounce = Math.max(out.bounce, Math.abs(vn));
  }
  /** 跷跷板：球压着哪头哪头沉，自己顺着往低处滚 */
  private plank(u: Unit, p: T.Vector3, v: T.Vector3, r: number, h: number, grip: boolean, out: Touched) {
    const a = u.slope + u.turn,
      e = u.axis,
      /* 板子自己的三个方向：长、厚、宽 */
      flat = Math.hypot(e.x, e.z) || 1,
      hx = e.z / flat,
      hz = -e.x / flat,
      [c, s] = [Math.cos(a), Math.sin(a)],
      dx = p.x - u.x,
      dy = p.y - u.y,
      dz = p.z - u.z,
      long = dx * hx + dz * hz,
      x = long * c + dy * s,
      y = dy * c - long * s,
      z = (dx * e.x + dz * e.z) / flat,
      thick = -u.own.min.y,
      wide = u.own.max.z,
      hit = (qx: number, qy: number, qz: number, fat: number) => {
        const [ex, ey, ez] = [x - qx, y - qy, z - qz],
          l = Math.hypot(ex, ey, ez);
        if (l >= r + fat || l < 1e-5) return;
        const [nx, ny, nz] = [ex / l, ey / l, ez / l],
          pen = r + fat - l;
        /* 换回世界里 */
        F.set(
          (nx * c - ny * s) * hx + (nz * e.x) / flat,
          nx * s + ny * c,
          (nx * c - ny * s) * hz + (nz * e.z) / flat,
        );
        if (grip) {
          p.addScaledVector(F, pen);
          u.spin -= ny * pen * qx * 60 * h;
          this.sway.wake(u);
          return;
        }
        const vn = v.dot(F) - u.spin * qx * ny,
          push = Math.max(0, 55 * 55 * pen - 2 * 0.34 * 55 * vn) * h;
        v.addScaledVector(F, push);
        p.addScaledVector(F, push * h * 0.5);
        this.sway.twirl(u, -push * ny * qx * 4.2);
        if (ny > 0.6) {
          out.held = true;
          /* 板子窄，球自己往正中靠，不会一歪就掉下去 */
          const vz = (v.x * e.x + v.z * e.z) / flat,
            fix = (-z * 55 - vz * 7) * h;
          v.x += (e.x / flat) * fix;
          v.z += (e.z / flat) * fix;
          v.multiplyScalar(Math.exp(-h * 0.45));
        }
      };
    hit(clamp(x, -u.room, u.room), clamp(y, -thick, thick), clamp(z, -wide, wide), 0);
    /* 把手 */
    const grab = u.own.max.y - 0.014;
    if (grab > thick + 0.04)
      for (const k of [-0.6, 0.6]) hit(k * u.room, grab, clamp(z, -wide * 0.3, wide * 0.3), 0.014);
  }
  /**
   * 拎着球往上放：光标指着吊床、蘑菇、跷跷板，球就抬到那一点上空。返回球心该在哪。
   * was 是球现在在哪：已经抬起来的，光标压在球身上也算，不会一抖一抖地上上下下
   */
  perch(ray: T.Ray, r: number, was?: T.Vector3): T.Vector3 | undefined {
    let best: T.Vector3 | undefined,
      least = Infinity;
    const take = (far: number, x: number, y: number, z: number) => {
      if (far <= 0 || far >= least) return;
      least = far;
      best = new T.Vector3(x, y, z);
    };
    for (const s of this.sheets) {
      if (!s.how.perch || !ray.intersectsSphere(s.ball)) continue;
      const q = s.hit(ray);
      if (!q) continue;
      /* 往中间收一点，松手才落得进去 */
      const at = s.spot(0.5 + (q.u - 0.5) * 0.7, 0.5 + (q.v - 0.5) * 0.5).at.applyMatrix4(s.m);
      take(q.far, at.x, at.y + r + 0.17 * s.size, at.z);
    }
    for (const u of this.caps) {
      const [R, h] = [u.own.max.x * 1.05, u.own.max.y * 1.05],
        o = C.copy(ray.origin)
          .sub(D.set(u.x, u.y, u.z))
          .divide(F.set(R, h, R)),
        d = D.copy(ray.direction).divide(F),
        [a, b] = [d.dot(d), o.dot(d)],
        k = b * b - a * (o.dot(o) - 1);
      if (k < 0) continue;
      const t = (-b - Math.sqrt(k)) / a,
        [x, z] = [(o.x + d.x * t) * R, (o.z + d.z * t) * R];
      take(t, u.x + x * 0.35, u.y + h + r + 0.24, u.z + z * 0.35);
    }
    for (const u of this.tips) {
      const a = u.slope + u.turn,
        flat = Math.hypot(u.axis.x, u.axis.z) || 1,
        [hx, hz] = [u.axis.z / flat, -u.axis.x / flat],
        n = D.set(-Math.sin(a) * hx, Math.cos(a), -Math.sin(a) * hz),
        t = C.set(u.x, u.y, u.z).sub(ray.origin).dot(n) / ray.direction.dot(n),
        p = ray.at(t, C),
        long = (p.x - u.x) * hx + (p.z - u.z) * hz,
        side = ((p.x - u.x) * u.axis.x + (p.z - u.z) * u.axis.z) / flat;
      if (Math.abs(long) > u.room * 1.05 || Math.abs(side) > u.own.max.z + 0.05) continue;
      const on = clamp(long, -0.82 * u.room, 0.82 * u.room);
      take(t, u.x + hx * on, u.y + Math.abs(Math.sin(a) * on) + r + 0.12, u.z + hz * on);
    }
    if (!best && was && ray.distanceToPoint(was) < r * 1.15) return was;
    return best;
  }
}
