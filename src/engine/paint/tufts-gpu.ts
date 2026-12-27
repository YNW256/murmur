import * as T from "three";
import { shared } from "../material/shared";
import { tuftTile } from "./tufts";

let sent = false;
/** 把“运气”那张图交给显卡。第一次要用时才做 */
export const sendTufts = () => {
  if (sent) return;
  sent = true;
  const { size, data } = tuftTile(),
    t = new T.DataTexture(data, size, size, T.RGFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  shared.uPaintTuft.value = t;
};
