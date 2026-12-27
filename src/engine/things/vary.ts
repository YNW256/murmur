/**
 * 每件各有各的样子。
 *
 * 一样东西备几副样子（looks，平常八副），种子决定穿哪一副：高矮胖瘦、几块板、什么颜色、新旧、里面装什么，一起换。
 * 同一副样子的几十件共用一份网格，所以场上再多，显存也只多出这几副。
 * 哪个数能换、换多远，由每样东西自己在旋钮上写（roam）；成套的（styles）写上 wild 就也会抽到。
 * 自己动手调过的数不会再被换掉：调的是这一件，就照这一件的；调的是同款，就围着调好的那个数走。
 */
import type { Asset, Knob, Values } from "./types";

/** 平常备几副 */
const LOOKS = 8;
/** kit 里的总开关：0 是每件都一样，1 是照各自写的换 */
export const VARY = "all:vary";

const mash = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** 自己带一个骰子：kit/clay.ts 里那个连着整套造型的代码 */
const luck = (seed: number) => {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) >>> 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const salts = new Map<string, number>();
const saltOf = (id: string) => {
  let s = salts.get(id);
  if (s === undefined) salts.set(id, (s = mash(id)));
  return s;
};
/** 第几号种子穿第几副。挨着的号码一定不同 */
export const lookIndex = (a: Asset, seed: number) => {
  const n = Math.max(1, a.looks ?? LOOKS),
    step = [5, 3, 7, 11].find((k) => n % k) ?? 1;
  return ((Math.abs(Math.round(seed)) % 100000) * step + (saltOf(a.id) % n)) % n;
};
/** 洗好的牌，每个旋钮一副。拖着东西时每一帧都要问，记下来就不用重洗 */
const decks = new Map<string, number[]>();
/**
 * 发牌：几副样子里，这个旋钮的几档轮着分，谁也不和谁撞。只备六副八副的，光靠掷骰子，常常六副里三副是同一种屋顶。
 * 每个旋钮各洗各的牌，所以不会“宽的总是红的”。返回第 look 副拿到第几张。deal 是洗牌的号：觉得哪两样凑在一起
 * 不好看，换个号重洗
 */
const cardOf = (a: Asset, key: string, look: number, n: number) => {
  const name = `${a.id}:${key}`,
    slot = `${name}:${a.deal}:${n}`;
  let cards = decks.get(slot);
  if (!cards) {
    cards = Array.from({ length: n }, (_, i) => i);
    if (a.deal === undefined) {
      const r = luck(mash(`${name}:${n}`)),
        order = cards.map((i) => [r(), i] as const).sort((p, q) => p[0] - q[0]);
      order.forEach(([, i], at) => (cards![i] = at));
    } else {
      const r = luck(mash(name) + a.deal * 7919);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
    }
    decks.set(slot, cards);
  }
  return cards[look];
};
const near = (k: Extract<Knob, { t: "num" }>, v: number) =>
  Math.min(k.max, Math.max(k.min, k.min + Math.round((v - k.min) / k.step) * k.step));
const weighed = <V>(list: readonly (readonly [V, number])[], q: number) => {
  let left = q * list.reduce((a, [, w]) => a + w, 0);
  for (const [v, w] of list) if ((left -= w) < 0) return v;
  return list[list.length - 1][0];
};

/**
 * 写了 cast 的：n 副样子把 0 到 1 平分成 n 格，每副拿一格，次序由名字洗。
 * 掷骰子的话，六副里常有三副抽到同一种；发牌就一定样样都轮到
 */
const dealt = (a: Asset, look: number, name: string) => {
  const n = Math.max(1, a.looks ?? LOOKS),
    r = luck((saltOf(a.id) ^ mash(name)) >>> 0),
    order = Array.from({ length: n }, (_, k) => k);
  for (let k = n - 1; k > 0; k--) {
    const j = Math.floor(r() * (k + 1));
    [order[k], order[j]] = [order[j], order[k]];
  }
  return (order[look] + 0.2 + 0.6 * r()) / n;
};

/** cur 是照现在的设置该有的数；set 说哪个数是自己动手调过的，own 是只给这一件调的 */
export const varied = (
  a: Asset,
  cur: Values,
  { set, own, seed, much }: { set(key: string): boolean; own?: Values; seed: number; much: number },
): Values => {
  if (much <= 0) return cur;
  const look = lookIndex(a, seed),
    many = Math.max(1, a.looks ?? LOOKS),
    dealing = a.dealt || a.deal !== undefined,
    roll = luck(saltOf(a.id) + look * 7919 + 1),
    out = { ...cur },
    fixed = (key: string) => own?.[key] !== undefined;
  /* 先抽一套成套的。这一套里有哪个数被动过，就不抽了，免得盖掉 */
  const wild = (a.styles ?? []).filter((s) => s.wild),
    first = roll(),
    draw = a.dealt ? (cardOf(a, "style", look, many) + first) / many : first;
  if (wild.length && roll() < much) {
    const s = weighed([[undefined, a.plain ?? 1] as const, ...wild.map((q) => [q, q.wild!] as const)], draw);
    if (s && !Object.keys(s.values).some((key) => set(key) || fixed(key))) Object.assign(out, s.values);
  }
  /* 写好了角色的：这一副先照着穿，没写到的数再各自换 */
  const part = a.cast?.[look % a.cast.length] ?? {};
  /* 几个旋钮要一起换的（叶子的深浅三色），名字一样的 tie 用同一个骰子 */
  const ties = new Map<string, number>();
  for (const k of a.knobs) {
    for (let i = 0; i < 3 * (k.gone ?? 0); i++) roll();
    const dice = k.late ? luck(mash(`${a.id}:${k.key}`) + look * 7919) : roll,
      q = [dice(), dice(), dice()];
    /* 发牌的：骰子只管落在自己那一档里的哪儿 */
    if (dealing) q[0] = (cardOf(a, k.tie ?? k.key, look, many) + q[0]) / many;
    if (k.tie) {
      const t = ties.get(k.tie) ?? q[0];
      ties.set(k.tie, t);
      q[0] = t;
    }
    if (part[k.key] !== undefined && !fixed(k.key) && !set(k.key)) {
      const to = part[k.key],
        at = out[k.key];
      if (k.t === "num") out[k.key] = near(k, (at as number) + ((to as number) - (at as number)) * much);
      else if (q[2] < much) out[k.key] = to;
      continue;
    }
    if (k.roam === undefined || fixed(k.key)) continue;
    /* 样子备得少的，发牌 */
    if (a.cast) q[0] = q[1] = dealt(a, look, k.tie ?? k.key);
    if (k.t === "num") {
      const [lo, hi] = typeof k.roam === "number" ? [k.at - k.roam, k.at + k.roam] : k.roam,
        /* 两个骰子平均：多半在中间，偶尔走到边上。发牌的本来就匀，高的矮的各占一份 */
        t = k.tie || a.dealt ? q[0] : a.deal === undefined ? (q[0] + q[1]) / 2 : q[0] * 0.8 + q[1] * 0.2;
      out[k.key] = near(k, (out[k.key] as number) + (lo + (hi - lo) * t - k.at) * much);
    } else if (set(k.key) || q[2] >= much) continue;
    /* 成套的已经换过这一样，就听成套的 */ else if (out[k.key] !== cur[k.key]) continue;
    else if (k.t === "tog") out[k.key] = q[0] < k.roam;
    else out[k.key] = k.roam[Math.floor(q[0] * k.roam.length)] ?? cur[k.key];
  }
  return out;
};
