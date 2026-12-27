import type { ClumpSet, GrassSet, GroundSet, PaintSet, PlantSet } from "./params";
import type { Field } from "./ground/field";
import { avoidFor, type Avoid } from "./grass/avoid";
import { buildGrass, createSower, type GrassInput, type Sower } from "./grass/grass";
import { layingGrass, type Blade } from "./grass/layout";
import type { Land } from "./land";
import { ContactShade } from "./plants/contact-shade";
import { buildPlants, type Plants } from "./plants/plants";
import { drain } from "./motion/slices";
import type { Stage } from "./stage";
import type { Foot } from "./things/types";

export type SowInput = {
  settings: GrassSet;
  leaves: GroundSet;
  cover: Field;
  plants: PlantSet;
  clump: ClumpSet;
  /** 摆着的东西的脚：长在草里的灌木，草要像让花那样让它 */ feet: Foot[];
  /** 草长在哪由它认：一样就不用再问一遍，见 layout.ts 的 ASKS */ key: string;
};
/** 中间那块地上长的东西。只管造新的；旧的怎么退场，由外面安排 */
export class Garden {
  grass?: ReturnType<typeof buildGrass>;
  plants?: Plants;
  readonly contact = new ContactShade();
  /** 提前种好的花：换一处景时先在这里备着，真换的时候直接拿来用 */
  private early?: { key: string; made: Plants };
  /** 上一次问整块地的草长在哪，记着。换景时是提前问的 */
  private asked?: { key: string; list: Blade[] };
  private plantKey = "";
  private avoidKey = "";
  constructor(
    private stage: Stage,
    private land: Land,
  ) {}
  /** 植物的样子和位置由哪些数决定 */
  private keyOf(
    s: PlantSet,
    ground: GroundSet,
    grass: GrassSet,
    { base, strokes, scatter }: PaintSet,
    feet: Foot[],
  ) {
    const { flowers, foliage, shadows, ...a } = s,
      { avoidance, avoidRadius, avoidStrength, avoidShorten, ...b } = a,
      { headFacing, headAngle, baseShadow, baseShadowRadius, ...shape } = b,
      { seed, height, heightPatchStrength, heightPatchScale, edgeWidth } = grass,
      { wind, windDirection, windLength, windWidth, windGust, windTurbulence } = grass;
    return JSON.stringify([
      shape,
      ground,
      [base === "bare", strokes, scatter],
      feet,
      [seed, height, heightPatchStrength, heightPatchScale, edgeWidth],
      [wind, windDirection, windLength, windWidth, windGust, windTurbulence],
    ]);
  }
  /** 种花。形状没变就只改显示和投影的开关；造了新的就返回旧的那套 */
  plant(
    s: PlantSet,
    ground: GroundSet,
    grass: GrassSet,
    paint: PaintSet,
    feet: Foot[] = [],
  ): Plants | undefined {
    const key = this.keyOf(s, ground, grass, paint, feet);
    let old: Plants | undefined;
    if (key !== this.plantKey) {
      this.plantKey = key;
      old = this.plants;
      const { early } = this;
      this.early = undefined;
      if (early?.key === key) {
        this.plants = early.made;
        this.plants.toggle(s);
      } else {
        early?.made.dispose();
        this.plants = buildPlants(s, ground, grass, paint, this.land, feet);
      }
      for (const b of this.plants.batches) this.stage.scene.add(b.mesh);
    } else this.plants!.toggle(s);
    this.contact.update(this.plants!.layout, s);
    return old;
  }
  /** 花、灌木挪了位置，草就要跟着重新让开：这时才需要重种草 */
  crowded(s: PlantSet, feet: Foot[]) {
    return JSON.stringify(avoidFor(s, this.plants!.layout, feet)) !== this.avoidKey;
  }
  private inputOf(i: Omit<SowInput, "key">, avoid: Avoid): GrassInput {
    return { ...i, avoid, land: this.land };
  }
  private *asking({ key, settings, cover }: SowInput): Generator<void, Blade[]> {
    if (this.asked?.key !== key) this.asked = { key, list: yield* layingGrass(settings, cover) };
    return this.asked.list;
  }
  /** 种草，返回旧的那套 */
  sow(i: SowInput) {
    const old = this.grass,
      avoid = avoidFor(i.plants, this.plants!.layout, i.feet);
    this.avoidKey = JSON.stringify(avoid);
    this.grass = buildGrass({ ...this.inputOf(i, avoid), asked: drain(this.asking(i)) });
    for (const b of this.grass.batches) this.stage.scene.add(b.mesh);
    return old;
  }
  /** 趁还没换，先把花种好、草问好，一小段一小段来。land 是换过以后的地 */
  *prepare(
    i: SowInput,
    ground: GroundSet,
    paint: PaintSet,
    feet: Foot[],
    land: Land,
  ): Generator<void, unknown> {
    const key = this.keyOf(i.plants, ground, i.settings, paint, feet);
    if (key !== this.plantKey && this.early?.key !== key) {
      this.early?.made.dispose();
      this.early = { key, made: buildPlants(i.plants, ground, i.settings, paint, land, feet) };
      yield;
    }
    yield* this.asking(i);
    return undefined;
  }
  /** 笔刷用：照现在的花怎么摆，一格一格地问草该长成什么样 */
  sower(i: Omit<SowInput, "key">): Sower {
    return createSower(this.inputOf(i, avoidFor(i.plants, this.plants!.layout, i.feet)));
  }
  /** 笔刷已经一棵棵改好了，就当是照这套数造出来的，下次不用重造 */
  adopt(s: PlantSet, ground: GroundSet, grass: GrassSet, paint: PaintSet, feet: Foot[] = []) {
    this.plantKey = this.keyOf(s, ground, grass, paint, feet);
    this.avoidKey = JSON.stringify(avoidFor(s, this.plants!.layout, feet));
  }
}
