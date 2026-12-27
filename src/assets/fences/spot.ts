import type { Site } from "../../engine/things/types";

/** 点着放的东西：自己身上的 (x, z) 落在场上哪里 */
export const onSite =
  (site: Site, s: number) =>
  (x: number, z: number): { x: number; z: number } => {
    const [ox, oz] = site.points[0],
      c = Math.cos(site.yaw),
      q = Math.sin(site.yaw);
    return { x: ox + (x * c + z * q) * s, z: oz + (-x * q + z * c) * s };
  };
/** 点着放的都有几个样子轮着来 */
export const VARIANTS = 6;
/** 会整套换样子的（vary.ts），同一副里再有这几个小差别就够了 */
export const FEW = 3;
