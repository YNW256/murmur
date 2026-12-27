/** 让摆着的东西活起来：把球、手、风、水、地面接到 engine/life 上 */
import * as T from "three";
import { Life } from "../engine/life/life";
import { toU, toV } from "../engine/plot";
import type { Field } from "../engine/ground/field";
import type { Doc } from "../engine/params";
import { coverOf } from "./order";
import { lamplight, land, mood, now, stage, things, touch, toy, waters } from "./world";

/** 哪里长着草、多高。草换过才重新问一次 */
let asked: Doc | undefined, field: Field | undefined;
const grassAt = (x: number, z: number) => {
  const d = now.laid;
  if (!d) return 0;
  if (d !== asked) {
    asked = d;
    field = coverOf(d);
  }
  const u = toU(x),
    v = toV(z);
  /* 落在草尖下面一点，看着是搁在草上，不是浮着 */
  return field!.material(u, v).grass ? d.settings.height * 0.55 * field!.lift(u, v) : 0.008;
};
const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
/** 从 from 这么高往下看，最先碰到哪一件的哪里 */
const below = (x: number, z: number, from: number, skip?: string) => {
  ray.origin.set(x, from, z);
  return things.under(ray, skip)?.at.y;
};

export const life = new Life({
  stage,
  things,
  now: () => {
    const d = now.here;
    return {
      life: d.life,
      grass: (now.laid ?? d).settings,
      kit: d.kit,
      blowing: d.scene.wind,
      hand: d.touch.hand && !toy.asleep,
      autumn: d.look.autumn,
      snow: d.look.snow,
    };
  },
  /* 早上七点以后出来，太阳落山前回去；下了雪就不来 */
  day: () => {
    const h = now.hour,
      k = Math.min(1, Math.max(0, Math.min((h - 6.6) / 0.9, (17.9 - h) / 0.9)));
    return (
      k *
      k *
      (3 - 2 * k) *
      (1 - mood.air.night) *
      Math.max(0, 1 - now.here.look.snow * 2.5 - now.here.weather.snow * 2.5 - now.here.weather.rain * 2)
    );
  },
  ball: () => {
    const b = toy.ball;
    return b.visible && !toy.leaving
      ? { x: b.position.x, y: b.position.y, z: b.position.z, r: b.scale.x, vx: toy.speed.x, vz: toy.speed.z }
      : undefined;
  },
  hand: () => {
    const h = toy.hand;
    return h.on > 0.1 ? { x: h.x, y: land.height(h.x, h.z) + 0.2, z: h.z, r: 0.2 } : undefined;
  },
  /* 冻上了就没有鱼影，也不起涟漪 */
  water: () => ({ basin: waters.basin, going: waters.going && waters.frozen < 0.5 }),
  afloat: (x, z, size, ink, leaf) => waters.adrift!.add(x, z, size, ink, leaf),
  push: (s) => {
    if (!waters.solid(s.ax, s.az)) waters.swell!.push(s);
  },
  plant: (l) => waters.swell!.plant(l),
  rush: (s) => {
    if (waters.frozen < 1) waters.swell!.rush(s);
  },
  onBall: (x, y) => toy.ball.visible && toy.over(x, y),
  palm: () => toy.palm,
  stir: (x, z) => toy.stir(x, z),
  stand: (some) => touch.stand(some),
  land: (x, z, from, skip) => {
    if (land.inside(x, z) < 0) return undefined;
    const wet = waters.at(x, z),
      ground = wet && wet.d > 0 ? wet.level + 0.004 : land.height(x, z) + grassAt(x, z);
    const on = below(x, z, from, skip);
    return on === undefined ? ground : Math.max(ground, on + 0.008);
  },
  top: (x, z, from) => below(x, z, from),
  floor: (x, z) => land.rest(x, z),
});
/* 水认得谁在动它：球、手、风 */
waters.guests = () => {
  const b = toy.ball,
    { hand: h, speed: v } = toy,
    d = now.here,
    s = (now.laid ?? d).settings,
    a = (s.windDirection * Math.PI) / 180,
    /* 平常的风，叶子一秒漂一厘米多 */
    k = d.scene.wind ? s.wind * 0.1 : 0;
  let hand: { x: number; z: number } | undefined;
  if (h.seen && h.on > 0.3) {
    /* 手是按草的半高算的，挪到水面上 */
    const e = stage.camera.position,
      high = s.height * 0.55 + 0.02,
      t = high / Math.max(0.1, e.y - high);
    hand = { x: h.x + (h.x - e.x) * t, z: h.z + (h.z - e.z) * t };
    /* 光标先碰着了船、荷叶：手在它身上，不在它背后的水里 */
    const w = waters.at(hand.x, hand.z);
    if (w && Math.hypot(hand.x - e.x, w.level - e.y, hand.z - e.z) > life.hand.finger.far + 0.05)
      hand = undefined;
  }
  return {
    ball:
      b.visible && !toy.leaving
        ? { x: b.position.x, y: b.position.y, z: b.position.z, r: b.scale.x, vx: v.x, vy: v.y, vz: v.z }
        : undefined,
    hand,
    autumn: d.look.autumn,
    push: [Math.cos(a) * k, Math.sin(a) * k],
  };
};
waters.onWave = (x, z, k) => life.heave(x, z, k);
waters.posed = (i) => life.sway.posed(i);
waters.swell!.onRough = (on) => life.sway.float(on);
life.fish.wave = (x, z, size) => {
  waters.swell!.drop(x, z, size * 0.3, 0.42);
  life.heave(x, z, size);
};
waters.mirror!.more.push(toy.ball, mood.stars.mesh);
toy.onHit = (b, speed, nx, nz) => life.hit(b, speed, nx, nz);
toy.yields = (b) => life.passes(b);
toy.cushion = life.cushion;
toy.tall = (ray) => life.tall(ray);
lamplight.glow = (l) => life.fire.glow(l);
things.onChange = () => {
  toy.setBlocks(things.blocks);
  life.settle();
};
/* 从手里放下来的，碰到地的那一下：草往外一让，枝叶一颤 */
things.onLand = (id, foot, size) => {
  const r = Math.max(
    0.1,
    ...(things.placed(id)?.laid.feet ?? []).slice(0, 1).map((f) => Math.max(f.rx, f.rz)),
  );
  toy.thump(foot.x, foot.z, r * 1.5 + 0.12, Math.min(1, 0.35 + size * 0.7));
  life.settled(id);
};
