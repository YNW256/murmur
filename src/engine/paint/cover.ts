import type { GroundSet } from "../params";
import { underFeet } from "../things/feet";
import type { Foot } from "../things/types";
import { FRAME, PLOT, STUDY } from "../plot";
import { bareField, createField, fullField, type Field } from "../ground/field";
import { herbed, type Herbage } from "./herbage";
import { Mask, trace } from "./mask";
import { decode } from "./strokes";
import { apronOf, luckAt, marginOf, whoAt } from "./tufts";

/** 哪里长草：先有个底，再加上画的。后台线程和主线程都从这几样算出同一个结果 */
export type Cover = {
  /** full 铺满，patch 自然的一片，bare 空地 */ base: "full" | "patch" | "bare";
  strokes: string;
  /** 画出来的边有多碎 */ ragged: number;
  /** 长高、割短差几倍（以 2 为底） */ lift: number;
  /** 画浅、画深差多少色调 */ tint: number;
  /** 画得稀时，一撮草放大几倍 */ tuft: number;
  /** 画得稀时，几成的草脚下垫着绿 */ apron: number;
  /** 摆在上面的东西占了哪些地方 */ feet?: Foot[];
};
/** 中间那块地的遮罩，一格两厘米半，四边多留一点 */
export const plotMask = () =>
  new Mask(Math.round((PLOT.width + 0.2) / 0.025), Math.round((PLOT.depth + 0.2) / 0.025), 0.025);
/** 最近用过的几张。多画一笔就从上一张接着画，撤销就直接拿出来 */
const drawers: { text: string; mask: Mask }[] = [];
/** 这串笔画对应的遮罩。拿到以后不要改它 */
export const traced = (text: string): Mask => {
  const at = drawers.findIndex((d) => d.text === text);
  if (at >= 0) {
    const [d] = drawers.splice(at, 1);
    drawers.unshift(d);
    return d.mask;
  }
  /* 前面几笔已经画过的，挑最长的那一张接着画 */
  const goesOn = (b: string) => text.startsWith(b) && /[ ;]/.test(text[b.length]),
    near = drawers.reduce((a, b) => (goesOn(b.text) && b.text.length > a.text.length ? b : a), {
      text: "",
      mask: undefined as Mask | undefined,
    }),
    had = decode(near.text),
    mask = near.mask?.copy() ?? plotMask();
  decode(text).forEach((s, n) => trace(mask, s, had[n]?.points.length ?? 0));
  drawers.unshift({ text, mask });
  drawers.length = Math.min(drawers.length, 16);
  return mask;
};

/** 画过以后的色场。画过的地方改用笔的边界，再加上同一种碎边；没画过的原样不动 */
export const underField = (g: GroundSet, base: Cover["base"]) =>
  ({ full: fullField, patch: createField, bare: bareField })[base](g);
export const createCover = (g: GroundSet, c: Cover): Field => {
  const under = underField(g, c.base);
  return underFeet(
    c.strokes ? cover(under, traced(c.strokes), g, c, herbed(c.strokes)) : under,
    c.feet ?? [],
    g.edgeWidth,
  );
};
/** 在底上盖一张遮罩 */
export const cover = (
  under: Field,
  mask: Mask,
  g: GroundSet,
  c: Omit<Cover, "base" | "strokes">,
  herbs?: Herbage,
): Field => {
  const ragged = g.edgeWidth * c.ragged * 2,
    X = (u: number) => (u / FRAME.width - 0.5) * STUDY.width,
    Z = (v: number) => (v / FRAME.height - 0.5) * STUDY.depth;
  /* 画满的那些笔画完，这里怎么样 */
  const solid = (u: number, v: number) => {
      const was = under.material(u, v),
        distance = mask.edgeAt(X(u), Z(v), was.distance);
      if (distance === was.distance) return was;
      const signed = distance + under.broken(u, v) * ragged;
      return { grass: signed >= 0, signed, distance };
    },
    /* 画得稀的地方：这一点的运气够不够。不稀就没有 */
    sifted = (grass: boolean, u: number, v: number) => {
      if (!mask.sparse) return undefined;
      const [lo, hi] = mask.limitsAt(X(u), Z(v));
      if (grass ? hi > 0.995 : lo < 0.005) return undefined;
      const dense = grass ? hi : lo;
      return { dense, margin: marginOf(dense, luckAt(X(u), Z(v), c.tuft)) };
    };
  return {
    ...under,
    material(u, v) {
      const now = solid(u, v),
        { margin } = sifted(now.grass, u, v) ?? {};
      if (margin === undefined) return now;
      const signed = now.grass ? Math.min(now.signed, margin) : Math.max(now.signed, margin);
      return { grass: signed >= 0, signed, distance: signed };
    },
    green(u, v) {
      const { grass } = solid(u, v),
        thin = sifted(grass, u, v);
      return thin ? apronOf(thin.dense, thin.margin, whoAt(X(u), Z(v), c.tuft), c.apron) : grass;
    },
    tone: (u, v) => under.tone(u, v) + mask.toneAt(X(u), Z(v)) * c.tint,
    lift: (u, v) => 2 ** (mask.heightAt(X(u), Z(v)) * c.lift) * (1 - 0.6 * (herbs?.dense(X(u), Z(v)) ?? 0)),
    /* 小草刷得越密，草让得越多；剩下几根矮的夹在里面，边上才接得自然 */
    ...(herbs ? { thin: (u, v) => 1 - 0.92 * Math.min(1, herbs.dense(X(u), Z(v)) * 1.15) } : {}),
  };
};
