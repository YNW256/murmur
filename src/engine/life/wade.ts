import type { Stem, Stir } from "../water/swell";
import type { Placed } from "../things/things";
import type { Foot } from "../things/types";
import type { Life } from "./life";
import { sinking, slight, type Unit } from "./sway";

const /** 沿水面动得比这还慢，就带不起波，米每秒 */ LEAST = 0.02;
export const /** 风大到几成，站在水里、漂在水上的才晃得出圈来。平常的风，阵风来时也就 0.33 */ GALE = 0.42;

/** 脚边实的那一圈有 foot 这么大：推多大一圈，鼓起来的地方才正好贴着圈外 */
const wider = (foot: number) => (foot ? foot * 1.04 + 0.012 : 0);

/**
 * 水里会晃的东西怎么带动水：晃得多快，就推多大一把。船、荷叶、立着的秆子都是这一套，不看是哪一样。
 *   浮着的  叶子往哪边歪，水就从哪边挤出去；船的波从它的水线上推出去，见 water/brim.ts
 *   站着的  秆子从根上弯，一来一回，脚边各送出一圈。照着触摸的场倒的那些，倒得多快只有显卡知道，交给 water/swell.ts 去读
 */
export class Wade {
  private wet: Unit[] = [];
  /** 站着的秆子，手离得近不近要用 */ private stems: { x: number; z: number; r: number }[] = [];
  constructor(private life: Life) {}
  /** 场上换了东西：重新看谁在水里。返回照着触摸的场倒的那些 */
  settle(units: Iterable<Unit>, list: Placed[]): Stem[] {
    const { basin } = this.life.o.water(),
      feet = new Map(list.map((p) => [p.id, p.laid.feet])),
      stems: Stem[] = [];
    this.wet = [];
    this.stems = [];
    for (const u of units) {
      const w = basin?.at(u.x, u.z);
      u.wet = !!w && w.d > 0;
      if (!u.wet) continue;
      this.wet.push(u);
      const mine = feet.get(u.owner) ?? [];
      if (u.kind === "boat") this.hull(u, mine);
      /* 脚边有一圈算是实的（一丛香蒲、一块石头），波进不去：要推在圈外头 */
      u.foot = mine.reduce(
        (m, f) => (Math.hypot(f.x - u.x, f.z - u.z) < Math.min(f.rx, f.rz) ? Math.max(m, f.rx, f.rz) : m),
        0,
      );
      if (u.kind !== "root" || !u.habit.stem) continue;
      const wide = Math.min(u.half.x, u.half.z);
      this.stems.push({ x: u.x, z: u.z, r: wide });
      /* 一丛叶子脚边粗，一根荷梗细 */
      stems.push({
        x: u.x,
        z: u.z,
        r: Math.max(Math.min(0.075, 0.03 + wide * 0.16), wider(u.foot)),
        k: Math.min(1.2, 0.5 + wide * 1.8) * u.give,
      });
    }
    return stems;
  }
  /** 船身贴着水有多长多宽：照它的脚印量。脚印没压着船身正中的，是搭在外头的桨，不算。叶子没有脚印，就是它自己 */
  private hull(u: Unit, feet: Foot[]) {
    const [c, s] = [Math.cos(u.yaw), Math.sin(u.yaw)],
      k = u.own;
    u.hull = { L: (k.max.x - k.min.x) / 2, B: (k.max.z - k.min.z) / 2 };
    let [L, B] = [0, 0];
    for (const f of feet) {
      const a = (f.x - u.x) * c - (f.z - u.z) * s,
        b = (f.x - u.x) * s + (f.z - u.z) * c;
      if (Math.abs(b) >= f.rz) continue;
      L = Math.max(L, Math.abs(a) + f.rx);
      B = Math.max(B, Math.abs(b) + f.rz);
    }
    if (L && B) u.hull = { L, B };
  }
  get some() {
    return this.wet.length > 0;
  }
  /** (x, z) 那边有手或球，够得着哪根秆子 */
  near(x: number, z: number, r: number) {
    return this.stems.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < (r + s.r) ** 2);
  }
  /** 走一步：正在晃的，各推水一把 */
  tick(dt: number, push: (s: Stir) => void) {
    for (const u of this.wet) {
      if (u.kind === "boat") this.float(u, dt, push);
      else if (u.kind === "rod" || (u.kind === "root" && !u.habit.stem)) this.stand(u, dt, push);
    }
    if (this.life.gale > 0) this.blow(dt, push);
  }
  private float(u: Unit, dt: number, push: (s: Stir) => void) {
    if (!u.vx && !u.vz && !u.vq && !u.spin) return;
    const c = Math.cos(u.yaw),
      s = Math.sin(u.yaw),
      { L, B } = u.hull,
      /** 船舷往下压得多快，换成这一步推多大一把 */
      much = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - LEAST) * dt * 11,
      line = (x: number, z: number, dx: number, dz: number, r: number, k: number) => {
        if (k) push({ ax: x - dx, az: z - dz, bx: x + dx, bz: z + dz, r, k });
      };
    if (slight(u)) {
      /* 小叶子：一头压下去，一头翘起来 */
      const R = Math.max(L, B),
        v = Math.hypot(u.vx, u.vz),
        k = much(v * R);
      if (k) push({ ax: u.x, az: u.z, bx: u.x + u.vx, bz: u.z + u.vz, r: R * 0.8, k: k * 1.2, lean: true });
      if (u.vq) line(u.x, u.z, 0, 0, R, much(u.vq * 1.5));
      return;
    }
    /* 船：波从船舷碰着水的那一道推出去，见 water/brim.ts 的 rock。这里只说一声这儿有动静，图好跟过来 */
    if (
      Math.abs(sinking(u, u.x + s * B, u.z + c * B)) + Math.abs(sinking(u, u.x + c * L, u.z - s * L)) >
      LEAST * 2
    )
      line(u.x, u.z, 0, 0, B * 0.5, 0.002);
  }
  private stand(u: Unit, dt: number, push: (s: Stir) => void) {
    const v = Math.hypot(u.vx, u.vz),
      thin = u.kind === "rod",
      k = Math.max(0, v - 0.12) * dt * (thin ? 1.5 : 0.8);
    if (k <= 0) return;
    const r = Math.max(wider(u.foot), thin ? 0.04 : Math.min(0.1, 0.05 + Math.min(u.half.x, u.half.z) * 0.1));
    push({ ax: u.x, az: u.z, bx: u.x, bz: u.z, r, k: Math.min(0.2, k) });
  }
  /** 大风：一阵吹过来，看得见的几样各晃出一两圈。微风里一圈也没有 */
  private blow(dt: number, push: (s: Stir) => void) {
    const { life } = this,
      [wx, wz] = life.way;
    for (const u of this.wet) {
      const g = life.gust(u.x, u.z) - GALE;
      if (g <= 0 || life.luck() > dt * Math.min(1.3, 0.4 + g * 5)) continue;
      if (!life.sees(u.x, u.y, u.z, 0.3)) continue;
      const small = u.kind !== "boat",
        r = small ? Math.max(0.045, wider(u.foot)) : Math.min(0.12, Math.max(u.half.x, u.half.z) * 0.8);
      push({ ax: u.x, az: u.z, bx: u.x + wx * r, bz: u.z + wz * r, r, k: Math.min(0.3, 0.08 + g * 0.5) });
    }
  }
}
