import * as T from "three";

/** 备几张。显卡手上最多压着两三帧的活，四张轮一圈，轮到的那张它早就放下了 */
const MANY = 4;
/**
 * 欠着的行数超过这么多，就整张一次传完。three 一行传一次，而 Safari 每传一次都要停下来等：
 * 换场景时几十样东西一起在长，一帧几十行，光是传就要四十毫秒；整张一起传不到一毫秒
 */
const FEW = 2;
type Seat = {
  map: T.DataTexture;
  /** 还欠它哪几行 */ owes: Set<number>;
  /** 要传整张：没传过，或者整张都改了 */ blank: boolean;
};
/**
 * 每一帧都在改的小图：同样大的备四张，轮着用，每次改的都是显卡已经放下的那一张。
 *
 * 只备一张的话，改它的时候显卡多半正拿着它画上一帧。Safari 会停下来等显卡放手再改，脚本和显卡就没法同时干活：
 * 东西在晃的场景里，一帧白等三到四毫秒（手机上更多）。Chrome 不等，所以在 Chrome 里量不出来。
 */
export class Carousel {
  private readonly seats: Seat[];
  private at = 0;
  /** 眼前这张传上去了没有。还没传就接着改它，不用换 */ private gone = false;
  /** slot 是着色器读的那个位置，data 是大家共用的那份数，一格四个。给 Uint16Array 就是半精度的，格子之间化开 */
  constructor(
    private slot: { value: unknown },
    data: Float32Array | Uint16Array,
    private wide: number,
    tall: number,
  ) {
    this.seats = Array.from({ length: MANY }, () => {
      const half = data instanceof Uint16Array,
        map = new T.DataTexture(
          data as T.TypedArray,
          wide,
          tall,
          T.RGBAFormat,
          half ? T.HalfFloatType : T.FloatType,
        ),
        seat: Seat = { map, owes: new Set(), blank: true };
      if (half) map.minFilter = map.magFilter = T.LinearFilter;
      map.onUpdate = () => {
        this.gone = true;
        seat.blank = false;
        seat.owes.clear();
      };
      return seat;
    });
    this.send();
  }
  /** 数改好了，传上去。rows 是改了哪几行，不写就是整张 */
  send(rows?: Iterable<number>) {
    const list = rows && [...rows];
    for (const s of this.seats)
      if (list) for (const y of list) s.owes.add(y);
      else s.blank = true;
    if (this.gone) this.at = (this.at + 1) % MANY;
    this.gone = false;
    const { map, owes, blank } = this.seats[this.at];
    map.clearUpdateRanges();
    if (!blank && owes.size <= FEW)
      for (const y of owes) map.addUpdateRange(y * this.wide * 4, this.wide * 4);
    map.needsUpdate = true;
    this.slot.value = map;
  }
  /** 这一阵改完了：只留眼前这一张，别的先还给显卡。再要改的时候整张重传 */
  rest() {
    for (const [i, s] of this.seats.entries())
      if (i !== this.at) {
        s.map.dispose();
        s.blank = true;
      }
  }
  /** 不用了，还给显卡 */
  drop() {
    for (const { map } of this.seats) map.dispose();
  }
}
