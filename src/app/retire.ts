import type { InstancedMesh } from "three";

/** 退场的东西：网格要等上面的草缩完才能拿掉，整套都空了再释放 */
const owners = new Map<InstancedMesh, { left: number; free: () => void }>();

/** 等两帧再释放：新的已经画过，着色器程序就不会被扔掉重编 */
export const later = (free: () => void) => {
  requestAnimationFrame(() => requestAnimationFrame(free));
};
export const retire = (meshes: InstancedMesh[], free: () => void) => {
  if (!meshes.length) return later(free);
  const o = { left: meshes.length, free: () => later(free) };
  for (const m of meshes) owners.set(m, o);
};
/** 这个网格空了 */
export const gone = (m: InstancedMesh) => {
  const o = owners.get(m);
  if (!o) return;
  owners.delete(m);
  m.removeFromParent();
  if (--o.left <= 0) o.free();
};
