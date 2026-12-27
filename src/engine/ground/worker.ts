/** 后台线程：画地面、算大草地的地图。画完把整张图传回去，不卡主画面 */
import type { GroundSet } from "../params";
import { PLOT_WINDOW } from "../plot";
import { bakeMap, type MapJob } from "../meadow/terrain";
import { createCover, type Cover } from "../paint/cover";
import { paintGround, patchGround, type Rect } from "./paint";

export type WorkerJob = { id: number } & (
  | { kind: "paint"; surface: GroundSet; cover: Cover }
  /* 只重画一小块，笔刷用 */
  | { kind: "patch"; surface: GroundSet; cover: Cover; rect: Rect }
  | { kind: "map"; job: MapJob }
);
export type WorkerDone = { id: number } & (
  | { kind: "paint"; image: ImageBitmap }
  | { kind: "patch"; rect: Rect; pixels: ImageData }
  | { kind: "map"; data: Uint16Array }
);
const canvas = new OffscreenCanvas(1, 1),
  send = postMessage as unknown as (done: WorkerDone, move: Transferable[]) => void;

onmessage = ({ data: m }: MessageEvent<WorkerJob>) => {
  if (m.kind === "map") {
    const data = bakeMap(m.job);
    send({ id: m.id, kind: "map", data }, [data.buffer]);
  } else if (m.kind === "patch") {
    const pixels = patchGround(m.surface, createCover(m.surface, m.cover), m.rect);
    send({ id: m.id, kind: "patch", rect: m.rect, pixels }, [pixels.data.buffer]);
  } else {
    paintGround(canvas, m.surface, createCover(m.surface, m.cover), PLOT_WINDOW);
    const image = canvas.transferToImageBitmap();
    send({ id: m.id, kind: "paint", image }, [image]);
  }
};
