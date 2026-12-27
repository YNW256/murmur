import * as T from "three";
import { shared } from "../material/shared";
import type { Sheet } from "./cloth";
import type { Life } from "./life";
import { BODY, type Kind, type Unit } from "./sway";

/** 光标不直接碰的：门、撑着伞盖的杆子、拴气球的绳，火苗另外算（fire.ts） */
const APART = new Set<Kind>(["door", "stalk", "strand", "flame"]),
  /** 再远就看不清了，不用管，米 */ FAR = 17,
  RAY = new T.Ray(),
  A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** 手：光标划过、点一下，视线最先碰到的那件东西怎么动 */
export class Hand {
  /** 光标这会儿在哪、上一帧在哪，划得多快（米每秒，按手底下那件东西的远近算），正按着哪块布 */
  readonly finger = {
    x: 0,
    y: 0,
    on: false,
    speed: 0,
    at: 0,
    /** 碰着的那件离镜头多远。没碰着就是最远 */ far: FAR,
    px: 0,
    py: 0,
    sheet: undefined as Sheet | undefined,
  };
  /** 布上的雪刚抖过，到这时候才再抖 */ private dusted = 0;
  constructor(private life: Life) {}
  /** 每一帧：手慢下来、离开了，布跟着松 */
  tick(dt: number, much: number) {
    const { finger, life } = this;
    if (finger.on && (!life.n.hand || life.handsOff)) finger.on = false;
    if (!finger.on) this.lift();
    if (!finger.speed) return;
    if (performance.now() - finger.at > 40) finger.speed *= Math.exp(-dt * 9);
    if (finger.speed < 0.02) finger.speed = 0;
    const p = finger.sheet?.press;
    if (p) this.bear(Math.sign(p.to) * Math.min(1.4, much));
  }
  /** 这一帧用完了，记住光标在哪 */
  done() {
    this.finger.px = this.finger.x;
    this.finger.py = this.finger.y;
  }
  /** 全松开 */
  still() {
    this.finger.on = false;
    this.finger.sheet = undefined;
  }
  /** 光标在屏幕上的一点，换成从镜头往外看的方向 */
  aim(x: number, y: number, v: T.Vector3) {
    const { camera, box } = this.life.o.stage;
    return v
      .set(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
  }
  /** 往 A 的方向看，最先碰到谁。返回一件会动的零件，或者一块布和布上的哪一点 */
  private seek(): { far: number; unit?: Unit; sheet?: Sheet; u: number; v: number } | undefined {
    const { camera } = this.life.o.stage;
    let best: Unit | undefined,
      part: Unit | undefined,
      partAt = 0,
      least = FAR;
    for (const u of this.life.sway.units.values()) {
      if (APART.has(u.kind) || u.half.y < (BODY.has(u.kind) && u.kind !== "boat" ? 0.05 : 0.004)) continue;
      /* 换到把枝叶看成单位球的坐标里，求交就一行 */
      const { mid, half } = u,
        slack = u.kind === "hang" ? 0.04 : BODY.has(u.kind) ? 0 : 0.03;
      B.copy(camera.position).sub(mid);
      if (B.length() - half.length() > least + 0.5) continue;
      C.set(half.x * 0.9 + slack, half.y * 0.95 + slack, half.z * 0.9 + slack);
      B.divide(C);
      C.set(A.x / C.x, A.y / C.y, A.z / C.z);
      const a = C.dot(C),
        b = B.dot(C),
        d = b * b - a * (B.dot(B) - 1);
      if (d < 0) continue;
      const t = (-b - Math.sqrt(d)) / a;
      /* 轮子、唱片、挂着的吊椅和鸟笼，让整件那个大概的轮廓罩在里头：指着它就算它的 */
      if (t > 0 && (u.kind === "hang" || (u.on && !BODY.has(u.kind))) && (!part || t < partAt))
        [part, partAt] = [u, t];
      if (t > 0 && t < least) {
        least = t;
        best = u;
      }
    }
    if (part && best && best !== part && (part.on ? part.on === best : part.owner === best.owner))
      [best, least] = [part, partAt];
    /* 布是薄薄一片，照着它真正的样子找 */
    let sheet: Sheet | undefined,
      on = { u: 0, v: 0 };
    RAY.set(camera.position, A);
    for (const s of this.life.cloths.all) {
      const mine = best && best.owner === s.owner;
      if (!RAY.intersectsSphere(s.ball) || s.ball.center.distanceTo(camera.position) - s.ball.radius > least)
        continue;
      const q = s.hit(RAY);
      /* 同一件东西上，布比那个大概的轮廓准 */
      if (!q || (q.far >= least && !mine) || (sheet && mine && q.far >= least)) continue;
      least = q.far;
      sheet = s;
      on = q;
      best = undefined;
    }
    return best || sheet ? { far: least, unit: best, sheet, ...on } : undefined;
  }
  /** 点了一下：按一把就松手 */
  private poke(x: number, y: number) {
    const much = Math.min(1.5, this.life.n.life.shake),
      { stage } = this.life.o;
    this.aim(x, y, A);
    const q = this.seek(),
      flat = Math.hypot(A.x, A.z) || 1,
      /* 往里推 */
      [dx, dz] = [A.x / flat, A.z / flat];
    RAY.set(stage.camera.position, A);
    for (const u of this.life.fire.list)
      if (
        RAY.distanceToPoint(B.set(u.x, u.y + u.room * 0.45, u.z)) < u.room * 0.6 &&
        (!q || B.distanceTo(RAY.origin) < q.far + 0.3)
      ) {
        this.life.sway.kick(u, dx * 7 * much, dz * 7 * much);
        this.life.sway.squash(u, 5 * much);
        this.life.fire.spit(u, 3, 0, 0);
        return stage.requestRender();
      }
    if (!q) return;
    const { unit: u, sheet: s } = q;
    if (s) {
      const spot = s.spot(q.u, q.v),
        into = A.dot(s.world(B.copy(spot.face))) > 0 ? 1 : -1;
      this.life.cloths.shove(s, q.u, q.v, into * 1.35 * (s.how.give ?? 1) * s.give * much, 0.17);
      if (s.hang) {
        this.life.sway.kick(s.hang, dx * 1.1 * much, dz * 1.1 * much);
        if (s.side) this.life.o.stir(dx * 0.7 * much, dz * 0.7 * much);
      }
    } else if (u) {
      const push = (k: number, shiver = 0) => this.life.sway.kick(u, dx * k * much, dz * k * much, shiver);
      B.copy(stage.camera.position)
        .addScaledVector(A, q.far)
        .sub(C.set(u.x, u.y, u.z));
      if (u.kind === "rod") push(1.7);
      else if (u.kind === "cap") {
        push(1.4);
        this.life.sway.squash(u, 5.5 * much);
      } else if (u.kind === "float") {
        push(0.34);
        this.life.sway.squash(u, 0.7 * much);
      } else if (u.kind === "boat") {
        push(0.32);
        this.life.sway.squash(u, 0.1 * much);
      } else if (u.kind === "tip") {
        /* 点哪头，哪头往下沉 */
        const flat = Math.hypot(u.axis.x, u.axis.z) || 1;
        this.life.sway.twirl(u, -Math.sign(B.x * u.axis.z - B.z * u.axis.x || 1) * (3 / flat) * much);
      } else if (u.kind === "wheel" || u.kind === "disc" || u.kind === "vane")
        this.life.sway.twirl(u, (C.crossVectors(B, A).dot(u.axis) < 0 ? -1 : 1) * 6 * much);
      else {
        push((u.kind === "hang" ? 1.5 : u.kind === "rock" ? 0.6 : 0.9) * u.habit.give, 0.7 * u.habit.rustle);
        this.life.shed(u, 0.4, dx, dz);
      }
    }
    stage.requestRender();
  }
  /**
   * 光标划过：视线最先碰到谁，谁就动。枝叶晃，布凹下去，伞盖颤，轮子转。
   * 一件一件各有各的动法，劲儿都照着手划得多快来
   */
  private sweep(x0: number, y0: number, x1: number, y1: number, dt: number) {
    const { stage } = this.life.o,
      { camera } = stage,
      much = this.life.n.life.shake,
      { finger } = this;
    this.aim(x1, y1, A);
    const on = this.seek(),
      least = (finger.far = on?.far ?? FAR),
      sheet = on?.sheet,
      best = on?.unit;
    if (finger.sheet && finger.sheet !== sheet) this.lift();
    if (!on) return;
    this.aim(x0, y0, B);
    /* 光标在它那么远的地方走了几米 */
    C.copy(A).sub(B).multiplyScalar(least);
    const speed = C.length() / Math.max(0.004, dt);
    finger.speed += (Math.min(speed, 6) - finger.speed) * (1 - Math.exp(-dt * 30));
    const force = clamp((speed - 0.5) / 4),
      /* 往上划的那一份算成往里推 */
      f = camera.matrixWorld.elements,
      x = C.x - f[8] * C.y * 0.6,
      z = C.z - f[10] * C.y * 0.6;
    if (sheet) return this.smoothe(sheet, on, least, x, z, dt, much);
    const u = best!;
    if (u.kind === "wheel" || u.kind === "disc" || u.kind === "vane" || u.kind === "tip")
      return this.spinBy(u, least, dt, much);
    if (u.kind === "rod") {
      /* 蒲棒：手推着它走，松开以后自己荡 */
      const k = (13 + 15 * force) * much;
      this.life.sway.kick(u, x * k, z * k);
      return stage.requestRender();
    }
    if (u.kind === "cap") {
      /* 伞盖：往手去的那边一歪，压扁一点，再颤回来 */
      const k = (15 + 26 * force) * much;
      this.life.sway.kick(u, x * k, z * k);
      this.life.sway.squash(u, C.length() * (8 + 9 * force) * much);
      return stage.requestRender();
    }
    if (u.kind === "float" || u.kind === "boat") {
      const k = (u.kind === "float" ? 0.95 : 0.75) * (0.5 + force) * much;
      this.life.sway.kick(u, x * k, z * k);
      this.life.sway.squash(u, C.length() * (u.kind === "float" ? 1.3 : 0.12) * (0.4 + force) * much);
      return stage.requestRender();
    }
    const { wood } = u.habit;
    if (wood) {
      if (speed < 0.12) return;
      /* 先是碰着的那几簇让开，再带着整个树冠，最后一点点传到杆子上。碰得越高，力臂越长 */
      B.copy(camera.position).addScaledVector(A, least);
      const high = clamp((B.y - u.y) / Math.max(0.2, u.top - u.y)),
        k = 1.15 * much * u.habit.give * (0.3 + force) * (0.35 + 0.65 * high);
      /* 碰上一簇，杆子就震一下：它颤得比树冠快，两下就停，所以和树冠不踩在一个点子上 */
      if (this.pat(u, B, x, z, C.y, clamp(speed / 3), much)) {
        const l = Math.hypot(x, z) || 1,
          jolt = 0.24 * clamp(speed / 3) * high * high * much;
        this.life.sway.bump(u, (x / l) * jolt, (z / l) * jolt);
      }
      this.life.sway.kick(u, x * k, z * k, clamp(0.12 + force * 1.2) * u.habit.rustle * Math.min(1.4, much));
      if (speed < 0.7) return stage.requestRender();
    }
    if (speed < 0.7) return;
    const hang = u.kind === "hang",
      /* 挂着的越大越沉：灯笼一拨就荡开，吊椅只晃一晃 */
      swing = hang ? 6 / (1 + 4 * Math.max(0, u.half.y - 0.15)) : 0.95,
      /* 吊桥又长又薄，手一晃就过去了，一共碰不着几下：每一下多使点劲，不然只动两毫米，看不出来 */
      k = (u.light < 1 ? swing * 7 : swing) * much * u.habit.give * (0.4 + force);
    /* 秆子站着的照着触摸的场倒，不在这里推，只让叶子沙沙一下 */
    if (!wood)
      this.life.sway.kick(
        u,
        u.habit.stem ? 0 : x * k,
        u.habit.stem ? 0 : z * k,
        clamp(force * 1.2) * u.habit.rustle * Math.min(1.4, much),
      );
    /* 从叶子里划过去，中间的蒲棒也挨着了 */
    for (const r of u.load)
      if (r.kind === "rod") this.life.sway.kick(r, x * (3 + 5 * force) * much, z * (3 + 5 * force) * much);
    if (u.cool <= this.life.time && force > 0.12) {
      u.cool = this.life.time + 0.22;
      const l = Math.hypot(x, z) || 1;
      this.life.shed(u, force * 0.55, x / l, z / l);
    }
    stage.requestRender();
  }
  /** 上一下拍在哪、什么时候、记在第几格 */
  private patted = { i: 0, at: new T.Vector3(1e9, 0, 0), t: -9 };
  /**
   * 手（或者球）碰着树冠的 at 这一点：那一圈叶子往 (x, z) 让，into 是还往里压着的方向。
   * 挨得太近、太快的几下算一下，返回这一下算不算
   */
  pat(u: Unit, at: T.Vector3, x: number, z: number, y: number, hard: number, much: number, into = A) {
    const p = this.patted,
      wide = clamp(Math.min(u.half.x, u.half.y, u.half.z) * 0.5, 0.12, 0.42),
      now = shared.uSwayGo.value.y;
    if (at.distanceTo(p.at) < wide * 0.45 && now - p.t < 0.22) return false;
    p.at.copy(at);
    p.t = now;
    p.i = (p.i + 1) % 8;
    const l = Math.hypot(x, y, z) || 1,
      far = (0.025 + 0.075 * hard) * Math.min(1, wide * 4) * Math.min(1.5, much) * u.give;
    shared.uPatAt.value[p.i].set(at.x, at.y, at.z, now);
    shared.uPatGo.value[p.i].set(
      (x / l) * far + into.x * far * 0.35,
      (y / l) * far * 0.5,
      (z / l) * far + into.z * far * 0.35,
      1 / (wide * wide),
    );
    return true;
  }
  /** 手在布上抹过去：按到哪哪里凹，走得快凹得深，带起的那一下从那里荡开。(x, z) 是手走了多少米 */
  private smoothe(
    s: Sheet,
    on: { u: number; v: number },
    far: number,
    x: number,
    z: number,
    dt: number,
    much: number,
  ) {
    const finger = this.finger,
      spot = s.spot(on.u, on.v),
      face = s.world(B.copy(spot.face)),
      into = A.dot(face) > 0 ? 1 : -1,
      /* 离得远，手也跟着大一点，和摸草一样 */
      hand = clamp(far / 2.1, 0.85, 2.4),
      wide = s.how.light
        ? 10 * Math.max(s.hu, s.hv) * s.size
        : Math.min(0.15 * hand, 4.6 * Math.min(s.hu, s.hv) * s.size);
    finger.sheet = s;
    s.press = { u: on.u, v: on.v, to: 0, r: wide, most: 0 };
    s.press.most = 0.3 * Math.min(s.hu, s.hv) * 10 * s.size;
    this.bear(into * much);
    const v = ((face.x * x + face.z * z) / Math.max(0.004, dt)) * 0.4 + into * finger.speed * 0.22;
    this.life.cloths.shove(
      s,
      on.u,
      on.v,
      clamp(v, -1.6, 1.6) * Math.min(0.5, dt * 14) * (s.how.give ?? 1) * s.give * much,
      wide * 1.4,
    );
    if (finger.speed > 0.9 && this.life.time > this.dusted) {
      this.dusted = this.life.time + 0.12;
      spot.at.applyMatrix4(s.m);
      this.life.flurry(spot.at.x, spot.at.y, spot.at.z, wide * 0.6, clamp(finger.speed / 4) * 0.6, s.owner);
    }
    if (s.hang) {
      const k = 3.2 * (0.4 + clamp((finger.speed - 0.5) / 4)) * much;
      this.life.sway.kick(s.hang, x * k, z * k);
      if (s.side)
        this.life.o.stir((x / Math.max(0.004, dt)) * 0.1 * much, (z / Math.max(0.004, dt)) * 0.1 * much);
    }
    this.life.o.stage.requestRender();
  }
  /** 手这会儿按得多深。停着不动也压着浅浅一点，和草一样 */
  private bear(way: number) {
    const s = this.finger.sheet;
    if (!s?.press) return;
    /* 小块的布凹不了那么深，不然皱成一团 */
    s.press.to =
      way *
      Math.min(
        s.press.most * s.give,
        (0.014 + 0.11 * clamp(this.finger.speed / 2.8)) * (s.how.give ?? 1) * s.give,
      );
    this.life.cloths.wake(s);
  }
  /** 手离开了布 */
  private lift() {
    const s = this.finger.sheet;
    this.finger.sheet = undefined;
    if (!s) return;
    s.press = undefined;
    if (s.d) this.life.cloths.wake(s);
    this.life.o.stage.requestRender();
  }
  /** 拨轮子、唱片、箭头：手贴着它走多快，它就跟着转多快，再快也不会越拨越疯 */
  private spinBy(u: Unit, far: number, dt: number, much: number) {
    const p = B.copy(this.life.o.stage.camera.position)
        .addScaledVector(A, far)
        .sub(new T.Vector3(u.x, u.y, u.z)),
      e = u.axis,
      arm = p.addScaledVector(e, -p.dot(e)),
      r = Math.max(0.05, arm.length()),
      go = arm.cross(C).dot(e) / dt / (r * r),
      most = { wheel: 15, disc: 9, vane: 9, tip: 3.2 }[u.kind as "wheel"] * Math.min(1.5, much),
      want = clamp(go * (u.kind === "tip" ? 0.7 : 1), -most, most);
    if (Math.abs(want) < 0.25 || (want * u.spin > 0 && Math.abs(want) < Math.abs(u.spin))) return;
    this.life.sway.twirl(
      u,
      (want - u.spin) * (1 - Math.exp(-dt * (u.kind === "tip" ? 9 : 26))) * Math.min(1.3, u.give),
    );
    this.life.o.stage.requestRender();
  }
  listen() {
    const { canvas } = this.life.o.stage,
      last = { x: 0, y: 0, t: 0 };
    canvas.addEventListener("pointermove", (e) => {
      const gap = (e.timeStamp - last.t) / 1000,
        /* 停了一会儿再动的头一下：不知道走了多久，按慢慢地动算 */ dt = Math.min(gap, 0.12),
        finger = this.finger;
      let { x, y } = last;
      Object.assign(last, { x: e.clientX, y: e.clientY, t: e.timeStamp });
      finger.on = false;
      if (
        ((e.buttons || e.pointerType === "touch") && e.pointerId !== this.life.o.palm()) ||
        !(this.life.sway.units.size || this.life.cloths.all.length)
      )
        return this.lift();
      const n = this.life.ask();
      if (!n.hand || this.life.handsOff || n.life.shake <= 0) return this.lift();
      if (gap > 0.12) [x, y] = [e.clientX, e.clientY];
      if (!finger.at || e.timeStamp - finger.at > 200)
        Object.assign(finger, { px: e.clientX, py: e.clientY });
      Object.assign(finger, { x: e.clientX, y: e.clientY, on: true, at: e.timeStamp });
      this.sweep(x, y, e.clientX, e.clientY, dt);
      if (this.life.fire.list.length) this.life.o.stage.requestRender();
    });
    const down = { x: 0, y: 0, t: -1e9 };
    canvas.addEventListener("pointerleave", () => {
      this.finger.on = false;
      this.lift();
    });
    canvas.addEventListener("pointerdown", (e) => {
      this.finger.on = false;
      this.lift();
      Object.assign(down, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    });
    /* 点一下也算碰它。拖过、按久了的不算 */
    canvas.addEventListener("pointerup", (e) => {
      if (e.button || e.timeStamp - down.t > 350 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6)
        return;
      const n = this.life.ask();
      if (n.hand && !this.life.handsOff && n.life.shake > 0 && !this.life.o.onBall(e.clientX, e.clientY))
        this.poke(e.clientX, e.clientY);
    });
  }
}
