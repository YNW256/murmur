/** 打包时当成文字读进来 */
declare module "*.txt" {
  const s: string;
  export default s;
}
/** 网页一开头就叫起来的后台线程（ui/page.html），画地面用，见 engine/ground/ground.ts */
interface Window {
  painter?: Worker;
  /** 几包小图，分开放的版本才有，见 ui/pictures.ts */
  packs?: { had: Record<string, string>; ready: Promise<unknown> };
  /** 开场那张纸，见 ui/first/first.ts */ first?: import("./ui/first/first").First;
}
/** Safari 的触控板捏合，标准里没有 */
interface GestureEvent extends UIEvent {
  readonly scale: number;
  readonly clientX: number;
  readonly clientY: number;
}
interface HTMLElementEventMap {
  gesturestart: GestureEvent;
  gesturechange: GestureEvent;
}
